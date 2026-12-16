import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
import unittest


class SimulationRender(unittest.TestCase):
    def test_seek_and_isolation(self):
        cases=[dict(label="low",gravity=4.905),dict(label="high",gravity=9.81)]
        specs=[dict(kind="flight",cases=cases,speed=5),dict(kind="orbit"),dict(kind="flood",release=.1)]
        scenes=[dict(id=str(i),mode="simulation",start=i,end=i+1,simulation=spec) for i,spec in enumerate(specs)]
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            path=root/"timeline.json"
            times=["0.40","1.30","2.80","2.20"]
            def capture(style,order):
                path.write_text(json.dumps(dict(style=style,scenes=scenes,duration=4)))
                subprocess.run(["node","engine/capture.js",str(path),str(root/"out.mp4"),"--stills",",".join(order)],check=True)
                return [hashlib.sha256((root/f"still_{t}.png").read_bytes()).digest() for t in times]
            expected=capture("simulation",times)
            self.assertEqual(len(set(expected)),len(times))
            scenes.append(dict(id="other",mode="physics",start=3,end=4,physics=dict(bodies=[dict(x=400,y=700,r=48)])))
            self.assertEqual(expected,capture("mixed-scene",["3.40",*reversed(times)]))

    def test_incremental_equivalence(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source, video = root / "timeline.json", root / "clip.mp4"
            scenes = [dict(id=str(i), start=i, end=i+1, simulation=dict(kind="orbit", seed=i+1))
                      for i in range(2)]

            def render(cache=None):
                source.write_text(json.dumps(dict(style="simulation", scenes=scenes, duration=2)))
                options = ["--cache-dir", str(root / cache)] if cache else []
                report = subprocess.check_output([
                    "node", "engine/capture.js", str(source), str(video),
                    "--workers", "2", "--fps", "3", *options], text=True)
                digest = subprocess.check_output([
                    "ffmpeg", "-v", "error", "-i", str(video), "-f", "hash", "-"])
                hits = next((json.loads(line[6:])["hits"] for line in report.splitlines()
                             if line.startswith("cache ")), None)
                return digest, hits

            original, hits = render("channel-one")
            self.assertEqual(hits, 0)
            self.assertEqual(render("channel-one"), (original, 6))
            scenes[1]["headline"] = "edited"
            edited, hits = render("channel-one")
            self.assertEqual(hits, 3)
            self.assertNotEqual(original, edited)
            self.assertEqual(render(), (edited, None))
            self.assertEqual(render("channel-two"), (edited, 0))
