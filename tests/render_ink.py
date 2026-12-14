"""Smoke test the Lite compiler through the 2D renderer."""
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import numpy as np
from PIL import Image

import shorts


class InkPop(unittest.TestCase):
    def test_distinct_shots(self):
        folder, ep = shorts.load_episode(shorts.ROOT / "channels/men-gowwa/episodes/whatsapp")
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            with patch.object(shorts, "render_paths", return_value=(out, out / "work", "pilot")):
                shorts.build_variant(folder, ep, "egy", True, "mock", 15, stills="0,2,5")
            frames = []
            for path in sorted((out / "stills_egy").glob("*.png")):
                with Image.open(path) as im:
                    self.assertEqual(im.size, (1080, 1920))
                    frames.append(np.asarray(im.convert("RGB"), dtype=float)[650:1250])
            self.assertEqual(len(frames), 3)
            for a, b in zip(frames, frames[1:]):
                self.assertGreater(np.abs(a - b).mean(), 10)

    def test_channel_overlay_across_styles(self):
        for channel, folder in (("men-gowwa", "channels/men-gowwa/episodes/whatsapp"),
                                ("demo", "channels/demo/examples/intro")):
            with self.subTest(channel=channel), tempfile.TemporaryDirectory() as tmp:
                path, ep = shorts.load_episode(shorts.ROOT / folder)
                if channel == "demo":
                    ep["_profile"]["identity"] = {"presenter":"bot"}
                    ep["scenes"][0]["media"] = ["flag:eg"]
                    shorts.media.prepare(ep["scenes"], ep["_profile"])
                out = Path(tmp)
                with patch.object(shorts, "render_paths", return_value=(out, out / "work", "sample")):
                    shorts.build_variant(path, ep, "egy", True, "mock", 15, stills="0.5")
                with Image.open(out / "stills_egy/still_0.50.png") as image:
                    pixels = np.asarray(image.convert("RGB")).astype(float)
                    self.assertGreater(pixels[65:245,65:245].std(), 35)
                    r,g,b = pixels[100:215,850:979].transpose(2,0,1)
                    mask = (g-r>80) & (g-b>40) if channel == "men-gowwa" else (r-g>90) & (r-b>90)
                    self.assertGreater(mask.sum(), 700)
