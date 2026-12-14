"""Smoke test the Lite compiler through the real WebGL renderer."""
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import numpy as np
from PIL import Image

import shorts


class PocketCity(unittest.TestCase):
    def test_phone_opens(self):
        folder, ep = shorts.load_episode(shorts.ROOT / "channels/men-gowwa/episodes/whatsapp")
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            with patch.object(shorts, "render_paths", return_value=(out, out / "work", "pilot")):
                shorts.build_variant(folder, ep, "egy", True, "mock", 15, stills="0,1.6,4")
            frames = []
            for path in sorted((out / "stills_egy").glob("*.png")):
                with Image.open(path) as im:
                    self.assertEqual(im.size, (1080, 1920))
                    frames.append(np.asarray(im.convert("RGB"), dtype=float)[650:1250])
            self.assertEqual(len(frames), 3)
            for a, b in zip(frames, frames[1:]):
                self.assertGreater(np.abs(a - b).mean(), 10)
