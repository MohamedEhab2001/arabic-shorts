import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import numpy as np

import shorts
from tools import elevenlabs


class Narration(unittest.TestCase):
    def test_voice_lookup_and_cache(self):
        voices = json.dumps({"voices": [{"name": "Hammam - Calm and Expressive", "voice_id": "sample"}]})
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, clear=True), \
                patch.object(elevenlabs, "request", side_effect=[voices, b"mp3"]) as api, \
                patch.object(elevenlabs, "decode", return_value=np.ones(100)):
            elevenlabs.generate(["اهلا", "اهلا"], tmp, 48000)
            self.assertEqual(api.call_count, 2)
            self.assertEqual(api.call_args_list[0].args[0], "/v2/voices?search=Hammam")
            self.assertEqual(api.call_args.args[1]["model_id"], "eleven_v3")
            self.assertIn("/text-to-speech/sample?", api.call_args.args[0])
            self.assertEqual(api.call_args.args[1]["text"], "اهلا")

    def test_saved_word_times_are_recording_specific(self):
        import hashlib
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "approved.mp3"
            path.write_bytes(b"approved")
            ep = {"scenes": [{"id": "intro"}], "narration": {"egy": {
                "sha256": hashlib.sha256(b"approved").hexdigest(),
                "scene_starts": [0], "word_boundaries": {"intro": [.12, .45]}}}}
            self.assertIsNone(shorts.saved_narration(ep, "msa", path))
            path.write_bytes(b"other")
            self.assertIsNone(shorts.saved_narration(ep, "egy", path))
            self.assertNotIn("word_times", ep["scenes"][0])
            path.write_bytes(b"approved")
            self.assertEqual(shorts.saved_narration(ep, "egy", path), [0])
            self.assertEqual(ep["scenes"][0]["word_times"]["egy"], [[.12, .45]])

    def test_invalid_cuts(self):
        with patch.object(elevenlabs, "decode", return_value=np.ones(100)):
            for starts in ([0], [1, 2], [0, 0], [0, 10], [0, -1]):
                with self.assertRaises(ValueError):
                    elevenlabs.split_track("track", starts, 2, 10)

    def test_default_and_import(self):
        ep = {"id": "test", "target_seconds": 1, "scenes": [
            {"id": name, "say": {"egy": name}, "elements": [], "view": "scene"}
            for name in ("واحد", "اتنين")]}
        clip = np.ones(shorts.SR * 2, np.float32) * .1
        with tempfile.TemporaryDirectory() as tmp, patch.object(shorts, "ROOT", Path(tmp)), \
                patch.object(shorts.subprocess, "run"), patch.object(elevenlabs, "generate", return_value=[clip, clip]) as api, \
                patch.object(shorts, "atempo", return_value=clip) as tempo, \
                patch.object(elevenlabs, "decode", return_value=np.tile(clip, 2)):
            def preview(**kwargs):
                shorts.build_variant(tmp, ep, "egy", False, "unused", 30, stills="0", **kwargs)
            preview()
            self.assertEqual([c.args[1] for c in tempo.call_args_list], [1.2, 1.2])
            preview(narration="final.mp3", scene_starts=[0, 1.75])
            api.assert_called_once()
            self.assertEqual(tempo.call_count, 2)
            timeline = json.loads((Path(tmp)/"out/test/preview_work_egy/timeline.json").read_text())
            self.assertEqual(timeline["duration"], 4)
            self.assertEqual(timeline["scenes"][1]["start"], 1.75)
