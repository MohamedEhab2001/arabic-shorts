"""An extracted customer copy, isolated from seller profiles, runs all five extension kinds."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import zipfile
from PIL import Image, ImageChops
from tools import channels, product


class RenderExtensions(unittest.TestCase):
    def test_customer(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            with zipfile.ZipFile(product.export()["archive"]) as z:
                z.extractall(root)
            (root/"node_modules").symlink_to(channels.ROOT/"node_modules",target_is_directory=True)

            def cli(*args):
                return json.loads(subprocess.check_output([sys.executable,"shorts.py",*args],cwd=root))

            for kind, name in (("character","cube-eye"), ("component","score"), ("animation","orbit"),
                               ("style","studio"), ("font","headline")):
                extra = ["--file","assets/fonts/Cairo.ttf"] if kind=="font" else []
                cli("extension","create",kind,name,*extra)
                self.assertEqual(cli("extension","validate",name)["kind"],kind)
                preview = cli("extension","preview",name)
                with Image.open(preview["stills"][0]) as a, Image.open(preview["stills"][1]) as b:
                    self.assertEqual(a.size,(1080,1920))
                    if kind not in ("style","font"):
                        self.assertTrue(ImageChops.difference(a.convert("RGB"),b.convert("RGB")).getbbox())
            self.assertIn("cube-eye",cli("channel","options")["presenters"])
            self.assertIn("studio",cli("channel","options")["styles"])
