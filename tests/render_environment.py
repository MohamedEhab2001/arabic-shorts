"""Exercise the packaged set builder and the local WebGL player."""
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from PIL import Image, ImageChops


class SetTest(unittest.TestCase):
    def test_render_same_view_with_different_lights(self):
        root = Path(__file__).resolve().parents[1]
        with tempfile.TemporaryDirectory() as path:
            src = Path(path) / "stage.json"
            def run(*args):
                subprocess.run(["node", *args], cwd=root, check=True, timeout=100,
                               env=dict(os.environ, SHORTS_SOFTWARE_GL="1"))
            run("tools/environment/example.mjs", src)
            plates = []
            for look in ("morning", "night"):
                out = src.with_name(look+".png")
                run("tools/environment/render.mjs", src, out, look)
                with Image.open(out) as im:
                    self.assertEqual(im.size, (1280, 720))
                    plates.append(im.convert("RGB").resize((50, 28)))
                    self.assertGreater(len(plates[-1].getcolors(1400)), 25)
            self.assertIsNotNone(ImageChops.difference(*plates).getbbox())
