"""The same role can pick up changed artwork without a script or cache reset."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from PIL import Image, ImageDraw


class RigArtwork(unittest.TestCase):
    def test_repaint_registered_head(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            package = root / 'candidate'
            cli = [sys.executable, 'shorts.py']
            subprocess.check_output(cli + ['rig', 'init', package], timeout=30)
            front = package / 'views/front.json'
            layer = dict(color='assets/fill.png', line='assets/ink.png', width=128, pivot=[32, 64])
            front.write_text(json.dumps(dict(yaw=0, layers={'head': layer})), encoding='utf8')
            lines = Image.new('RGBA', (64, 64))
            ImageDraw.Draw(lines).rectangle((34, 8, 57, 56), fill='blue')
            lines.save(package / layer['line'])
            model = dict(id='original', floor=410, hip=24, span=49, height=1, thigh=115,
                         shin=114, arm=98, fore=96)
            role = dict(actor='lead', x=80, y=146, scale=.24)
            data = dict(version=1, width=160, height=160, fps=5, duration=.4,
                        actors={'lead': model}, clips=[dict(start=0, end=.4, players=[role])])
            source = root / 'shot.json'
            source.write_text(json.dumps(data), encoding='utf8')
            for color, expected in [('magenta', (255, 0, 255)), ('lime', (0, 255, 0))]:
                fill = Image.new('RGBA', lines.size)
                ImageDraw.Draw(fill).rectangle((2, 2, 61, 61), fill=color)
                fill.save(package / layer['color'])
                movie = root / (color + '.mp4')
                cmd = cli + ['shot', source, '--cast', f'lead={package}', '--output', movie,
                             '--strict', '--cache', root / 'cache']
                report = json.loads(subprocess.check_output(cmd, timeout=90))
                self.assertEqual(report['cache'], 'miss')
                raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', movie,
                    '-frames:v', '1', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'], timeout=30)
                frame = Image.frombytes('RGB', (160, 160), raw)
                for x, target in [(72, expected), (87, (0, 0, 255))]:
                    pixel = frame.getpixel((x, 29))
                    self.assertLess(max(abs(a-b) for a, b in zip(pixel, target)), 40, pixel)
