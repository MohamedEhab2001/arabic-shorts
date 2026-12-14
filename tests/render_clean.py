"""Check the Clean Illustration shell without narration or a channel dependency."""
import json
from pathlib import Path
import subprocess
import tempfile
import unittest

from PIL import Image
from tools import channels, onboarding


class CleanIllustration(unittest.TestCase):
    def test_ink_title_and_caption(self):
        visual = dict(style="clean-illustration", font="Alexandria", ink="#102A43",
                      accent="#FF8A24", background="#FFF5E4")
        onboarding.validate("test", {}, "visual", visual, "light")
        profile = onboarding.profile(dict(visual=visual, discovery={"name":"من جوّه"},
            character={"presenter":"none"}, voice=dict(provider="gemini", voice="Orus",
            speed=1, dialect="Egyptian Arabic", delivery="natural")))
        scene = dict(start=0, end=2, headline="إزاي ده بيشتغل؟", elements=[],
                     captions=[dict(start=0, end=2, html="بص هنا")])
        timeline = dict(profile, scenes=[scene], duration=2)
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            tl = folder / "scene.json"
            tl.write_text(json.dumps(timeline))
            subprocess.run(["node", "engine/capture.js", str(tl), str(folder/"out.mp4"),
                            "--stills", "0.5"], cwd=channels.ROOT, check=True)
            with Image.open(folder/"still_0.50.png") as im:
                self.assertEqual(im.getpixel((5,5))[:3], (255,245,228))
                self.assertEqual(im.getpixel((540,238))[:3], (255,138,36))
                for y in (160,416,1550):
                    strip = im.crop((60,y-70,1020,y+70)).convert("RGB")
                    self.assertIn((16,42,67), [rgb for _, rgb in strip.getcolors(65536)])
