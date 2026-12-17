"""Render a synthetic local clip twice without narration or external assets."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from PIL import Image

from tools import channels, extensions


class DemoRender(unittest.TestCase):
    def test_recording_seek_and_devices(self):
        base = channels.ROOT / "cache/product-demo"
        base.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=base, prefix="trial-") as d:
            folder = Path(d)
            video = folder / "screen.mp4"
            subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i",
                            "testsrc2=size=320x180:rate=10:duration=1", str(video)], check=True)
            slug = folder.name.replace("_", "-") + "-frames"
            subprocess.run([sys.executable, "extensions/product-demo/import_clip.py",
                            str(video), slug, "--fps", "10"], check=True)
            self.addCleanup(self.clean_frames, base / slug)
            scenes = [dict(id=device, start=i, end=i+1, captions=[], elements=[],
                           demo=dict(device=device, clip=slug, guide=True,
                                     targets=dict(a=[.2, .3], b=[.7, .6]),
                                     steps=[dict(at=0, target="a", drag=True),
                                            dict(at=.6, target="b", zoom=2, click=True)]))
                      for i, device in enumerate(("laptop", "phone", "browser"))]
            tl = folder / "timeline.json"
            tl.write_text(json.dumps(dict(style="product-demo", duration=3, scenes=scenes,
                brand=dict(name="Demo", accent="#2357FF"),
                theme=dict(background="#EFF3FF", ink="#182050", font="Cairo"),
                extensions=[extensions.validate("product-demo")])))
            times = ["0.20", "0.80", "1.40", "2.60"]

            def seek(order):
                subprocess.run(["node", "engine/capture.js", str(tl), str(folder/"test.mp4"),
                                "--stills", ",".join(order)], check=True)
                return [(folder / f"still_{t}.png").read_bytes() for t in times]

            first = seek(times)
            self.assertEqual(len(set(first)), 4)
            self.assertEqual(seek(reversed(times)), first)
            with Image.open(folder / "still_0.20.png") as img:
                self.assertEqual(img.size, (1080, 1920))
                self.assertGreater(len(img.crop((280,810,800,1100)).getcolors(100000)), 100)

    @staticmethod
    def clean_frames(path):
        import shutil
        shutil.rmtree(path, ignore_errors=True)
