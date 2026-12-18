"""Optional real Cycles smoke test. No project art or network dependencies."""
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

from PIL import Image, ImageDraw


@unittest.skipUnless(shutil.which('blender'), 'Optional Blender executable missing')
class BlenderShotTest(unittest.TestCase):
    def test_new_texture_and_cutaway(self):
        loader = Path(__file__).resolve().parents[1] / 'tools' / 'shot' / 'blender.py'
        with tempfile.TemporaryDirectory() as d:
            work = Path(d)
            (work / 'subject').mkdir()
            shot = dict(width=128, height=96, fps=3, duration=1, actors={},
                        view=[128, 96], lights={'angle': 47, 'rim': .5})
            source = work / 'shot.json'
            source.write_text(json.dumps(shot), encoding='utf8')
            rows = []
            for i, color in enumerate([(210, 38, 20), None, (14, 48, 213)]):
                image = Image.new('RGBA', (128, 96))
                if color:
                    pen = ImageDraw.Draw(image)
                    pen.rectangle((9, 12, 102, 70), fill=(*color, 255))
                    pen.line((9, 11, 102, 11), fill=(*color, 128))
                image.save(work / 'subject' / f'{i:06d}.png')
                rows.append(dict(players=[], frame=i, time=i/3,
                                 camera=dict(x=64, y=48, zoom=1)))
            (work / 'timeline.jsonl').write_text(
                ''.join(json.dumps(row)+'\n' for row in rows), encoding='utf8')
            run = subprocess.run(['blender', '-b', '--factory-startup', '--disable-autoexec',
                                  '-t', '2', '--python-exit-code', '1', '-P', str(loader),
                                  '--', str(source), str(work)], capture_output=True, timeout=90)
            self.assertEqual(run.returncode, 0, (run.stdout+run.stderr)[-2000:])
            report = json.loads((work / 'blender.json').read_text(encoding='utf8'))
            self.assertEqual((report['engine'], report['rendered'], report['empty']),
                             ('CYCLES', 2, 1))
            for i in range(3):
                png = f'{i:06d}.png'
                with Image.open(work / 'lit' / png) as out, Image.open(work / 'subject' / png) as src:
                    self.assertEqual(out.getchannel('A').tobytes(), src.getchannel('A').tobytes())
                    if i != 1:
                        pixel = out.getpixel((64, 41))
                        self.assertGreater(pixel[i], 160)
                        self.assertLess(pixel[2-i], 65)
                        self.assertNotEqual(pixel, out.getpixel((10, 14)))


if __name__ == '__main__':
    unittest.main()
