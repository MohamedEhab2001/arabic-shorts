"""Render the same camera across looks and seek back through the cache."""
from importlib import import_module
import json
from pathlib import Path
import subprocess
import tempfile
import unittest

from PIL import Image


class MapFrames(unittest.TestCase):
    def test_palette_is_local(self):
        scenes = [dict(id=str(i), view="map", start=i, end=i+1, elements=[],
                       captions=[], transition=0, mapLook=look,
                       camera=[dict(t=0, center=[46, 25], width=24)])
                  for i, look in enumerate(["classic", "night", "paper", "classic"])]
        timeline = dict(scenes=scenes, style="animated-maps", duration=4, drift=0)
        import_module("styles.animated-maps.pipeline").expand_maps(timeline, {})
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            data = root/"timeline.json"
            data.write_text(json.dumps(timeline))
            subprocess.run(["node", "engine/capture.js", str(data), str(root/"out.mp4"),
                            "--stills", "0.5,2.5,1.5,3.5"], check=True)
            samples = []
            for i in range(4):
                with Image.open(root/f"still_{i}.50.png") as im:
                    samples.append(im.convert("RGB").getpixel((540, 900)))
            self.assertEqual(samples[0], samples[3])
            self.assertEqual(len(set(samples)), 3)
