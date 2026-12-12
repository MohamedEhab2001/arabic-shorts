"""Offline regression tests. No Gemini key or browser required."""
import contextlib
import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

import numpy as np

import shorts

ROOT = shorts.ROOT
sys.path.insert(0, str(ROOT / 'tools'))
import episode_check
import originality


def episode(name="gibraltar"):
    return shorts.load_episode(ROOT / 'episodes' / name)[1]


class Episodes(unittest.TestCase):
    def test_library_and_editing_rules(self):
        for path in sorted((ROOT / "episodes").glob("*/episode.json")):
            with self.subTest(episode=path.parent.name):
                ep = json.loads(path.read_text())
                self.assertEqual(ep["id"], path.parent.name)
                self.assertFalse(ep.get("editorial", {}).get("override"))
                errors, _ = episode_check.check(path.parent, ep)
                self.assertEqual(errors, [])

    def test_guard_still_rejects_duplicate(self):
        e = episode()
        with patch.object(originality, "other_episodes", return_value=[("older", e)]):
            problems, _ = originality.check(".", e)
        self.assertTrue(any("shot order" in p for p in problems))
        self.assertTrue(any("wording" in p for p in problems))

    def test_bad_timing_and_duplicate_id_block_render(self):
        ep = episode()
        ep["scenes"][1]["id"] = ep["scenes"][0]["id"]
        ep["scenes"][0]["elements"][0]["in"] = 2
        problems, _ = episode_check.check(".", ep, originality=False)
        self.assertTrue(any("unique scene id" in p for p in problems))
        self.assertTrue(any("in < out" in p for p in problems))

    def test_javascript_syntax(self):
        for folder in ("engine", "tools"):
            for file in (ROOT / folder).glob("*.js"):
                subprocess.run(["node", "--check", str(file)], check=True)


class Sound(unittest.TestCase):
    def test_arabic_spelling_and_numbers(self):
        self.assertEqual(shorts._norm_ar("مِئَة إلى ٧٬٠٠٠"), ["ميه", "الي", "7000"])
        self.assertEqual(shorts._norm_ar("قناة السويس"), shorts._norm_ar("قناه السويس"))
        self.assertGreater(shorts.spoken_weights(["133", "متر"], "مية تلاتة وتلاتين متر".split())[0], 10)
        self.assertIn("&lt;", shorts.caption_html("3 < 5", "western"))
        self.assertIn("١٢٪", shorts.caption_html("12%", "eastern"))

    def test_pause_separates_caption_words(self):
        tone = np.ones(shorts.SR // 2, np.float32) * .3
        signal = np.concatenate([tone, np.zeros(shorts.SR // 4), tone])
        a, b = shorts.word_times(signal, ["شرق", "غرب"])
        self.assertAlmostEqual(a[1], .5, delta=.025)
        self.assertAlmostEqual(b[0], .75, delta=.025)

    def test_measured_times_follow_speed_up(self):
        scene = {"id": "s", "word_times": {"egy": [[0, .5], [.65, 1]]}}
        clip = np.zeros(int(shorts.SR * .9))
        args = (scene, "egy", clip, ["واحد", "اتنين"], [], shorts.SR)
        self.assertAlmostEqual(shorts.caption_times(*args)[1][0], .585)
        for bad in ([[0, .5]], [[0, .7], [.4, .8]], [[0, .4], [.5, 1.1]]):
            scene["word_times"]["egy"] = bad
            with self.assertRaises(ValueError):
                shorts.caption_times(*args)

    def test_gain_is_bounded_and_silence_survives(self):
        tone = np.ones(shorts.SR, np.float32)
        quiet, loud, silent = shorts.level_clips([tone * .03, tone * .6, tone * 0])
        self.assertTrue(.03 < quiet.max() <= .048)
        self.assertTrue(.37 <= loud.max() < .6)
        self.assertEqual(silent.max(), 0)

    def test_failed_transcription_is_retried_and_verified_cuts_cached(self):
        texts = ["هنا تبدأ الحكاية", "هناك تنتهي الرحلة"]
        e = {"variants": {"egy": {"voice": "test", "style": "test"}},
             "scenes": [{"id": str(i), "say": {"egy": text}} for i, text in enumerate(texts)]}
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "fake.wav"
            tone = np.ones(shorts.SR, np.float32) * .4
            shorts.write_wav(path, np.concatenate([tone, tone * 0, tone]))
            with patch.object(shorts, "tts", return_value=path), \
                    patch.object(shorts, "transcribe_clips", side_effect=[None, texts]) as transcribe, \
                    contextlib.redirect_stdout(io.StringIO()):
                for expected in (0, 1, 1):
                    clips = shorts.scene_audio(e, ".", "egy", False, "test", batch=True)
                    self.assertEqual(len(clips), 2)
                    self.assertEqual(len(list(Path(tmp).glob("*.json"))), expected)
                self.assertEqual(transcribe.call_count, 2)

    def test_cli_override_wins_over_episode(self):
        class StopAtVoice(Exception):
            pass
        for command, options, batch in [("make", ["--per-scene-tts"], False),
                                        ("make", [], True), ("build", [], True),
                                        ("stills", ["--per-scene-tts"], False)]:
            with self.subTest(command=command, options=options), tempfile.TemporaryDirectory() as tmp, \
                    patch.object(shorts, "ROOT", Path(tmp)), patch.object(shorts, "check_cmd", return_value=True), \
                    patch.object(sys, "argv", ["shorts.py", command, str(ROOT/"episodes/gibraltar"), *options]), \
                    patch.object(shorts, "scene_audio", side_effect=StopAtVoice) as audio:
                with self.assertRaises(StopAtVoice):
                    shorts.main()
                self.assertIs(audio.call_args.kwargs["batch"], batch)


class Exports(unittest.TestCase):
    def test_preview_is_independent_of_production(self):
        e = episode()
        e["scenes"] = [s for s in e["scenes"] if s["view"] == "map"]
        def fake_capture(args, **kwargs):
            target = Path(args[args.index("--stills-dir") + 1])
            (target / "still.png").write_bytes(b"png")
        with tempfile.TemporaryDirectory() as tmp, patch.object(shorts, "ROOT", Path(tmp)), \
                patch.object(shorts.subprocess, "run", side_effect=fake_capture):
            for placeholder in (False, True):
                out, work, stem = shorts.render_paths(e, "egy", placeholder)
                work.mkdir(parents=True)
                for ext in ("mp4", "srt"):
                    (out / f"{stem}.{ext}").touch()
                shorts.publish_files(".", e, "egy", placeholder)
                meta = json.loads((out / f"{stem}.youtube.json").read_text())
                for key in ("video", "subtitles", "thumbnail"):
                    self.assertEqual(Path(meta[key]).stem.split(".")[0], stem)
                    self.assertTrue((out / meta[key]).is_file())
            self.assertEqual(len(list(out.glob("*.youtube.json"))), 2)
            self.assertEqual(len(list(out.glob("work_*"))), 2)

    def test_photo_attribution_is_deduplicated(self):
        desc = shorts.description(episode("swimmers-cave"))
        self.assertEqual(desc.count('Photo: "WadiSuraSingleSwimmer.jpg"'), 1)
        self.assertIn("CC BY-SA 3.0", desc)
        self.assertIn("Natural Earth", desc)
