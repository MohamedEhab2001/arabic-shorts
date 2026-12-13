import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import numpy as np

import shorts
from tools import adeeb


class Narration(unittest.TestCase):
    def test_voice_lookup_and_cache(self):
        voices = json.dumps({"voices": [{"name": adeeb.VOICE, "voice_id": "sample"}]})
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, clear=True), \
                patch.object(adeeb, "request", side_effect=[voices, b"mp3"]) as api, \
                patch.object(adeeb, "decode", return_value=np.ones(100)):
            adeeb.generate(["اهلا", "اهلا"], tmp, 48000)
            self.assertEqual(api.call_count, 2)
            self.assertIn("/text-to-speech/sample?", api.call_args.args[0])
            self.assertEqual(api.call_args.args[1]["text"], "اهلا")

    def test_invalid_cuts(self):
        with patch.object(adeeb, "decode", return_value=np.ones(100)):
            for starts in ([0], [1, 2], [0, 0], [0, 10], [0, -1]):
                with self.assertRaises(ValueError):
                    adeeb.split_track("track", starts, 2, 10)

    def test_default_and_import(self):
        ep = {"id": "test", "target_seconds": 1, "scenes": [
            {"id": name, "say": {"egy": name}, "elements": [], "view": "scene"}
            for name in ("واحد", "اتنين")]}
        clip = np.ones(shorts.SR * 2, np.float32) * .1
        with tempfile.TemporaryDirectory() as tmp, patch.object(shorts, "ROOT", Path(tmp)), \
                patch.object(shorts.subprocess, "run"), patch.object(adeeb, "generate", return_value=[clip, clip]) as api, \
                patch.object(shorts, "atempo", return_value=clip) as tempo, \
                patch.object(adeeb, "decode", return_value=np.tile(clip, 2)):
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
