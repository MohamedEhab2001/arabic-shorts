import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from PIL import Image
from tools import project


class ExternalRender(unittest.TestCase):
    def test_external_style(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = project.initialize(Path(tmp) / "my project")
            env = dict(os.environ, SHORTS_PROJECT=str(root))

            def run(*args):
                return json.loads(subprocess.check_output(
                    [sys.executable, "shorts.py", "extension", *args], cwd=project.ENGINE, env=env))

            run("create", "style", "isolated-preview")
            result = run("preview", "isolated-preview")
            for file in result["stills"]:
                self.assertIn(root, Path(file).resolve().parents)
                with Image.open(file) as frame:
                    self.assertEqual(frame.size, (1080, 1920))

    def test_actor_distinct_frames(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = project.initialize(Path(tmp) / "actor")
            subprocess.run(["node", "engine/capture.js", "sdk/actor-lab.json", str(root / "unused.mp4"),
                            "--tier", "light", "--stills", "1.0,0.2,1.0", "--stills-dir", str(root / "out")],
                           cwd=project.ENGINE, env=dict(os.environ, SHORTS_PROJECT=str(root)), check=True)
            first, second = sorted((root / "out").glob("*.png"))
            self.assertNotEqual(first.read_bytes(), second.read_bytes())
