"""Run with SHORTS_BAKE_TEST=1 on the optional offline workstation."""
import json
import os
from pathlib import Path
import tempfile
import unittest

import numpy as np

from tools.studio.bake import bake


@unittest.skipUnless(os.getenv("SHORTS_BAKE_TEST"), "requires Blender, SciPy and Rapier")
class BakeIntegration(unittest.TestCase):
    def test_motion_and_replay(self):
        with tempfile.TemporaryDirectory() as folder:
            home = Path(folder)
            for kind in ("liquid", "masonry"):
                config = dict(kind=kind, frames=48, level="light")
                first = bake(home, config)
                self.assertFalse(first["hit"])
                self.assertTrue(bake(home, config)["hit"])
                path = Path(first["video"])
                poses = np.array(json.loads((path.parent / "tracks.json").read_text()))
                self.assertTrue(np.isfinite(poses).all())
                self.assertEqual(len(poses), 48)
                if kind == "liquid":
                    self.assertGreater(poses[:, :, 2].min(), .12)
                    self.assertGreater(poses[-1, :, 0].max(), 1)
                    inside = ((abs(poses[:, :, 0]-.65) < .3) & (abs(poses[:, :, 1]) < .8)
                              & (poses[:, :, 2] < 1.2))
                    self.assertFalse(inside.any())
                else:
                    self.assertGreater((abs(poses[-1, 1:, 1]) > .3).sum(), 10)
                path.write_bytes(b"corrupt")
                with self.assertRaises(ValueError):
                    bake(home, config)
