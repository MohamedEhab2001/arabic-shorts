import contextlib
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import numpy as np

import shorts
from tools import usage, elevenlabs


class Usage(unittest.TestCase):
    def test_savings_require_a_comparable_pair(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "pair.json"
            self.assertIsNone(usage.comparison(path, "id")["saved_percent"])
            data = {"episode_sha256": "id", "same_brief_and_quality": True,
                    "engine": {"model": "a", "total_tokens": 400},
                    "standalone": {"model": "a", "total_tokens": 1000}}

            def compare():
                path.write_text(json.dumps(data))
                return usage.comparison(path, "id")

            self.assertEqual(compare()["saved_percent"], 60)
            self.assertEqual(usage.comparison(path, "old")["status"], "stale_usage")
            data["engine"]["total_tokens"] = 1100
            self.assertEqual(compare()["saved_percent"], -10)
            data["standalone"]["total_tokens"] = 0
            self.assertIsNone(compare()["saved_tokens"])
            data["standalone"]["model"] = "b"
            self.assertEqual(compare()["status"], "model_mismatch")
            path.write_text("bad")
            self.assertEqual(usage.comparison(path, "id")["status"], "invalid_usage")

    def test_elevenlabs_cache_is_not_tokens(self):
        with tempfile.TemporaryDirectory() as folder, patch.object(elevenlabs, "request", return_value=b"mp3"), \
                patch.object(elevenlabs, "decode", return_value=np.ones(2)), \
                usage.collect({"id": "a"}, "egy", 30, "video", "elevenlabs") as report:
            elevenlabs.generate(["abc", "abc"], folder, 48000, {"id": "test"})
        self.assertEqual(report["speech"]["elevenlabs"], {"submitted_chars": 3, "cached_chars": 3})
        self.assertEqual(report["gemini_total_tokens"], 0)

    def test_gemini_retries_and_unknown_counts(self):
        response = {"candidates": [{"content": {"parts": [{"text": "ok"}]}}],
                    "usageMetadata": {"totalTokenCount": 23}}
        with patch.object(shorts, "_request", side_effect=[(429, {}), (200, response)]), \
                patch.object(shorts.time, "sleep"), usage.collect({"id": "x"}, "egy", 30, "video", "gemini") as data:
            shorts.transcribe_clips([np.zeros(100)])
        self.assertEqual(len(data["gemini_calls"]), 2)
        self.assertIsNone(data["gemini_total_tokens"])
        with usage.collect({"id": "x"}, "egy", 30, "video", "gemini") as other:
            usage.gemini("tts", "model", response)
            usage.gemini("transcribe", "model", response)
        self.assertEqual(other["gemini_total_tokens"], 46)

    def test_refresh_without_render_or_provider(self):
        folder, ep = shorts.load_episode(shorts.ROOT / "channels/demo/examples/intro")
        with tempfile.TemporaryDirectory() as tmp, contextlib.redirect_stdout(io.StringIO()):
            root = Path(tmp)
            (root / "animation.mjs").write_bytes((folder / "animation.mjs").read_bytes())
            digest = usage.fingerprint(ep, "egy", 24, (root / "animation.mjs").read_text())
            path = root / "intro.usage.json"
            usage.save(path, {"episode_sha256": digest, "variant": "egy", "fps": 24})
            (root / "authoring.egy.json").write_text(json.dumps({
                "episode_sha256": digest, "same_brief_and_quality": True,
                "engine": {"model": "a", "total_tokens": 600},
                "standalone": {"model": "a", "total_tokens": 900}}))
            usage.refresh(path, root, ep, "egy")
            self.assertEqual(json.loads(path.read_text())["authoring"]["saved_tokens"], 300)
            with self.assertRaises(ValueError):
                usage.refresh(path, root, dict(ep, title="edited"), "egy")
