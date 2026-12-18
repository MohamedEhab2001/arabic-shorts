"""Exercise opt-in artwork bending on two simultaneous actors in Light."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from PIL import Image, ImageDraw
from tools.shot.rig import create, example


class Textile(unittest.TestCase):
    def test_four_slots_and_legacy(self):
        with tempfile.TemporaryDirectory() as d:
            base = Path(d)
            actors, players = {}, []
            for i, name in enumerate(('fixed', 'bent')):
                data = example(name)
                if i:
                    data['appearance']['style']['deform'] = True
                layers = data['views']['side']['layers'] = {}
                for part in ('sleeve', 'forearm', 'thigh', 'shin'):
                    layers[part] = dict(width=32, pivot=[16, 6], color='assets/color.png',
                                        line='assets/line.png')
                create(base/name, data)
                Image.new('RGBA', (32, 110), 'magenta').save(base/name/'assets/color.png')
                lines = Image.new('RGBA', (32, 110))
                ImageDraw.Draw(lines).rectangle((6, 0, 11, 109), fill='lime')
                lines.save(base/name/'assets/line.png')
                actors[name] = {'package': name}
                players.append(dict(actor=name, x=160+i*320, y=476, scale=.7,
                                    tracks=dict(yaw=90, drop=70,
                                                hands={'-1': dict(fk=dict(bend=120, pitch=-45))})))
            spec = dict(version=1, width=640, height=512, fps=5, duration=.4,
                        actors=actors, clips=[dict(start=0, end=.4, players=players)])
            source = base/'test.json'
            source.write_text(json.dumps(spec), encoding='utf8')
            out = base/'test.mp4'
            subprocess.check_call([sys.executable, 'shorts.py', 'shot', source,
                                   '--strict', '--backend', 'light', '--output', out], timeout=90)
            rgb = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', out, '-frames:v', '1',
                                           '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'], timeout=30)
            frame = Image.frombytes('RGB', (640, 512), rgb)
            # Check both planes on both sides of the hip and compare the elbow and knee.
            for top, bottom in ((232, 326), (344, 438)):
                fill, ink = [], []
                for x in (0, 320):
                    tile = frame.crop((x, top, x+320, bottom))
                    rgb = tile.tobytes()
                    pixels = list(zip(rgb[::3], rgb[1::3], rgb[2::3]))
                    fill.append({j for j,(r,g,b) in enumerate(pixels) if min(r,b)-g > 100})
                    ink.append({j for j,(r,g,b) in enumerate(pixels) if g-max(r,b) > 75})
                self.assertGreater(min(map(len, fill)), 400)
                self.assertGreater(min(map(len, ink)), 80)
                self.assertGreater(len(fill[0] ^ fill[1]), 100)
