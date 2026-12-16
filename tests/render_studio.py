import json
from pathlib import Path
import subprocess
import tempfile
import unittest


class StudioFrames(unittest.TestCase):
    def frames(self, scenes):
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp)
            path = base / "timeline.json"
            data = [dict(s, id=str(i), start=i, end=i+1, captions=[]) for i,s in enumerate(scenes)]
            path.write_text(json.dumps(dict(style="studio", scenes=data, duration=len(data))))
            times = [f"{i+.35:.2f}" for i in range(len(scenes))]
            def render(order):
                subprocess.run(["node", "engine/capture.js", str(path), str(base/"v.mp4"),
                                "--stills", ",".join(order)],check=True)
                return [(base/f"still_{stamp}.png").read_bytes() for stamp in times]
            frames = render(times)
            self.assertEqual(len(set(frames)), len(times))
            self.assertEqual(frames,render(reversed(times)))

    def test_mix(self):
        self.frames([dict(mode="world",world=dict(shot="compare",camera=dict(dolly=[[0,0],[1,130]]))),
                     dict(mode="card",headline="ضوء")])
