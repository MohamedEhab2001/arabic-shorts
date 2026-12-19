"""Exercise cut replay, frame seeking and the actual WebGL focus pass."""
from pathlib import Path
import os
import tempfile
import subprocess
import unittest
from PIL import Image, ImageDraw, ImageChops


class Direction(unittest.TestCase):
    def test_play(self):
        root = Path(__file__).resolve().parents[1]
        with tempfile.TemporaryDirectory() as d:
            p = Path(d)
            img = Image.new('RGBA', (76, 210))
            ImageDraw.Draw(img).ellipse((1, 1, 73, 209), fill='orange')
            img.save(p/'plate.png')
            subprocess.run(['node', 'tests/direction-player.mjs', d], check=True, cwd=root,
                           env=dict(os.environ, SHORTS_SOFTWARE_GL="1"), timeout=100)
            with Image.open(p/'0.png') as start, Image.open(p/'1.png') as end:
                self.assertEqual(start.size, (480, 270))
                self.assertIsNotNone(ImageChops.difference(start.convert('RGB'),end.convert('RGB')).getbbox())
