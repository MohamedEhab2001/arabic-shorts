import json
import subprocess
import tempfile
import unittest
from pathlib import Path

from PIL import Image
from tools.storytelling import compile_plan


class StoryFrames(unittest.TestCase):
    def test_random_access_and_thumbnail(self):
        scene = dict(id="a", headline="سؤال", elements=[], captions=[], start=0, end=4)
        tl = dict(scenes=[scene], duration=4, style="clean-illustration",
                  brand=dict(name="Demo", accent="#FF8A24"),
                  theme=dict(background="#FFF5E4", ink="#102A43", font="Cairo"))
        compile_plan(dict(scenes=[scene], storytelling=dict(hook="mystery-reveal",
            loop="seamless", thumbnail="banner", lines=["ليه؟", "إزاي؟"])), tl)
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp)
            (path/"t.json").write_text(json.dumps(tl))
            command = ["node", "engine/capture.js", str(path/"t.json"), str(path/"x.mp4")]
            subprocess.run(command + ["--stills", "3.98,1,0"], check=True)
            def frame(at):
                with Image.open(path/f"still_{at:.2f}.png") as im:
                    return im.convert("RGB")
            self.assertEqual(frame(3.98).tobytes(), frame(0).tobytes())
            self.assertEqual(frame(0).getpixel((5,5)), (255,138,36))
            self.assertEqual(frame(0).crop((86,320,994,500)).tobytes(),
                             frame(1).crop((86,320,994,500)).tobytes())
            self.assertEqual(frame(1).getpixel((5,5)), (255,245,228))
            subprocess.run(command + ["--thumbnail","--stills","0"], check=True)
            self.assertEqual(frame(0).getpixel((5,5)), (255,245,228))
            self.assertLess(frame(0).getpixel((50,420))[0], 50)
