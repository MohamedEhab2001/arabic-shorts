import json
from pathlib import Path
import subprocess
import tempfile
import unittest


class KitchenFrames(unittest.TestCase):
    def test_seek_and_switch_views(self):
        scenes = [dict(id=shot, world=dict(shot=shot), start=i, end=i+1,
                       elements=[], captions=[]) for i, shot in enumerate(("compare", "profile", "set"))]
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            data = root / "timeline.json"
            data.write_text(json.dumps(dict(duration=3, style="cartoon-world-3d", scenes=scenes)))
            subprocess.run(["node", "engine/capture.js", str(data), str(root / "out.mp4"),
                            "--stills", "1.90,0.40,2.50"], check=True)
            images = [(root / f"still_{stamp}.png").read_bytes() for stamp in ("0.40","1.90","2.50")]
            self.assertEqual(len(set(images)), 3)
            subprocess.run(["node", "engine/capture.js", str(data), str(root / "again.mp4"),
                            "--stills", "2.50,0.40,1.90"], check=True)
            self.assertEqual(images[0], (root / "still_0.40.png").read_bytes())
