import copy
import json
from pathlib import Path
import subprocess
import unittest

from tools import storytelling as kit


class Toolkit(unittest.TestCase):
    def setUp(self):
        self.scenes = [dict(id=str(i), start=i*7, end=i*7+7, elements=[],
                            captions=[dict(start=i*7+2.7, end=i*7+6)]) for i in range(3)]
        self.tl = dict(scenes=self.scenes, duration=21)
        self.ep = dict(scenes=self.scenes)

    def test_disabled(self):
        before = copy.deepcopy(self.tl)
        self.assertIsNone(kit.compile_plan(self.ep, self.tl))
        self.assertEqual(self.tl, before)

    def test_beat_alignment_and_manual_override(self):
        self.scenes[1]["storyCut"] = "none"
        before = copy.deepcopy(self.scenes)
        self.ep["storytelling"] = dict(story="myth-proof-truth", pacing="dynamic",
                                        interrupts="auto", loop="seamless")
        result = kit.compile_plan(self.ep, self.tl)
        cuts = self.tl["storytelling"]["cuts"]
        self.assertEqual(self.scenes, before)
        self.assertEqual(result["beats"], ["myth", "proof", "truth"])
        self.assertEqual(cuts[0]["pulses"][0], 2.7)
        self.assertEqual(cuts[1], dict(cut="none", pulses=[]))
        self.assertEqual(cuts[-1]["cut"], "reveal")
        self.assertIn("repeated-layout", result["warnings"][1]["review"])
        self.assertIn("caption-gap", result["warnings"][0]["review"])
        self.assertIn("long-scene", result["warnings"][0]["review"])

    def test_fail_closed(self):
        self.scenes[-1]["captions"][-1]["end"] = 21
        for config in [None, {"lines":["a","b"]}, {"hook":"other"}, {"story":[]},
                       {"thumbnail":"card"}, {"loop":"seamless"}, {"unknown":1}]:
            with self.subTest(config=config), self.assertRaises(ValueError):
                kit.compile_plan(dict(self.ep, storytelling=config), self.tl)

    def test_discovery(self):
        def run(*args):
            return json.loads(subprocess.check_output(["python3", "shorts.py", *args]))
        self.assertIn("punch-in", run("hooks", "list"))
        self.assertIn("zoom", run("transitions", "describe", "zoom"))
        self.assertIn("card", run("thumbnails", "list"))
        result = run("suggest", "--script", "episodes/ecuador/episode.json")
        kit.validate(dict(self.ep, storytelling=result["storytelling"]))
        self.assertEqual(result["outline"], ["question","discovery","answer"])
