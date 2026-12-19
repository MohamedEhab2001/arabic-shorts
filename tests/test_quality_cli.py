"""Resolved shot checks exercise real poses without requiring Blender."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


class CheckedDelivery(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.source = self.root / "shot.json"
        self.report = self.root / "shot.quality.json"
        model = dict(id="model", height=1, floor=410, arm=98, fore=96, span=49,
                     hip=24, thigh=115, shin=114)
        self.player = dict(actor="lead", x=150, y=160, scale=.25)
        self.clip = dict(start=0, end=1, players=[self.player])
        self.data = dict(version=1, width=320, height=180, fps=4, duration=1,
                         actors={"lead": model}, clips=[self.clip])

    def invoke(self, *args):
        self.source.write_text(json.dumps(self.data), encoding="utf8")
        return subprocess.run(args, cwd=Path(__file__).resolve().parents[1],
                              text=True, capture_output=True, timeout=30)

    def test_checked_timeline_matches_export(self):
        self.player["action"] = "walk"
        timeline, original = self.root / "new", self.root / "old"
        for script, paths in [("quality", [self.report, timeline]), ("export", [original])]:
            result = self.invoke("node", f"tools/shot/{script}.mjs", self.source, *paths)
            self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(timeline.read_bytes(), original.read_bytes())
        report = json.loads(self.report.read_text())
        self.assertTrue(report["passed"])
        self.assertEqual((report["checked"], report["checks"]["hands"]), (4, 8))

    def rejected(self):
        result = self.invoke(sys.executable, "shorts.py", "make", self.source,
                             "--backend", "blender", "--quality-check")
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("Quality gate blocked export", result.stderr)
        self.assertFalse(self.source.with_suffix(".mp4").exists())
        report = json.loads(self.report.read_text())
        self.assertEqual(report["checked"], 4)
        self.assertFalse(report["passed"])
        return report["issues"]

    def test_single_overflexed_elbow(self):
        fk = dict(limit=174, bend=[[0, 90], [.5, 170], [.75, 90]])
        self.player["tracks"] = {"hands": {"1": {"fk": fk}}}
        self.assertEqual([(i["frame"], i["code"]) for i in self.rejected()], [(2, "elbow")])

    def test_prop_crosses_shoulders_between_frames(self):
        self.data["objects"] = {"box": dict(width=12, height=24)}
        self.clip["props"] = [dict(id="box", owner="lead", y=12, depth=0,
                                   x=[[0, -120], [.25, 120]])]
        hits = self.rejected()
        self.assertEqual([(i["frame"], i["code"]) for i in hits], [(1, "intersection")] * 2)
