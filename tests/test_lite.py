import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import shorts
from tools import channels

PILOT = shorts.ROOT / "channels/men-gowwa/episodes/whatsapp"


class Lite(unittest.TestCase):
    def test_compiles_into_ordinary_scenes(self):
        ep = channels.load(PILOT)
        self.assertNotIn("lite", ep)
        self.assertEqual(len(ep["scenes"]), 16)
        self.assertEqual(ep["scenes"][12]["badge"], "8,000")
        self.assertEqual(ep["scenes"][12]["envelopes"], 80)
        self.assertEqual(ep["scenes"][14]["choices"], ["10,000", "100", "8,000"])
        self.assertEqual(ep["variants"]["egy"]["voice"], "Orus")
        self.assertEqual(channels.resolve({})["voices"]["egy"]["provider"], "elevenlabs")

    def test_recording_has_one_interval_per_word(self):
        ep = channels.load(PILOT)
        timing = ep["narration"]["egy"]
        starts = timing["scene_starts"]
        self.assertEqual(len(starts), len(ep["scenes"]))
        self.assertEqual(starts[0], 0)
        for scene, start, end in zip(ep["scenes"], starts, starts[1:] + [32.39]):
            times = timing["word_boundaries"][scene["id"]]
            self.assertEqual(len(times), len(scene["say"]["egy"].split()) + 1)
            self.assertLessEqual(start, times[0])
            self.assertLessEqual(times[-1], end)
            self.assertTrue(all(a < b for a, b in zip(times, times[1:])))

    def test_invalid_shots_and_unsupported_style(self):
        data = channels.read(PILOT / "episode.json")
        shot = data["lite"][0]
        with tempfile.TemporaryDirectory() as tmp:
            for overrides in ({"lite": []}, {"scenes": []}, {"channel": "map-and-story"},
                              *({"lite": [{**shot, **bad}]} for bad in
                                ({"shot": "quiz"}, {"shot": "send", "badge": "105"}, {"shot": "unknown"}, {"say": " "}, {"headline": 0},
                                 {"badge": "x"*27}, {"script": "alert()"}))):
                (Path(tmp) / "episode.json").write_text(json.dumps({**data, **overrides}))
                with self.subTest(overrides=overrides), self.assertRaises(ValueError):
                    channels.load(Path(tmp))

    def test_no_paid_failover(self):
        ep = channels.load(PILOT)
        with tempfile.TemporaryDirectory() as tmp, patch.object(
                shorts, "render_paths", return_value=(Path(tmp), Path(tmp), "test")), patch.object(
                shorts, "scene_audio", side_effect=RuntimeError("no Gemini key")) as gemini, patch.object(
                shorts.elevenlabs, "generate", side_effect=RuntimeError("explicit")) as eleven:
            with self.assertRaisesRegex(RuntimeError, "no Gemini key"):
                shorts.build_variant(PILOT, ep, "egy", False, "mock", 24)
            eleven.assert_not_called()
            with self.assertRaisesRegex(RuntimeError, "explicit"):
                shorts.build_variant(PILOT, ep, "egy", False, "mock", 24, provider="elevenlabs")
            gemini.assert_called_once()
            eleven.assert_called_once()
