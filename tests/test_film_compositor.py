"""No customer artwork. Exercise data validation even without a local Blender."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

from PIL import Image
from tools.blender.comp import settings

BLENDER = shutil.which(os.getenv('BLENDER_PATH') or 'blender')
SCRIPT = Path(__file__).resolve().parents[1] / 'tools/blender/comp.py'


class FilmCompositor(unittest.TestCase):
    def test_validation(self):
        self.assertEqual(settings({})['transform'], 'Standard')
        self.assertEqual(settings(dict(grade=dict(transform='AgX')))['transform'], 'AgX')
        for look in (None, {'version': 3}, {'seed': True}, {'effects': {'bloom': -1}},
                     {'effects': {'grain': .3}}, {'effects': {'vignette': 1.1}},
                     {'effects': {'ca': 7}}, {'grade': {'saturation': float('nan')}},
                     {'grade': {'gamma': 0}}, {'grade': {'transform': 'unregistered'}}):
            with self.subTest(look=look), self.assertRaises(ValueError):
                settings(look)

    @unittest.skipUnless(BLENDER, 'Optional Blender executable missing')
    def test_master_and_seed_continuity(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            src = root / 'plates'
            src.mkdir()
            image = Image.new('RGBA', (96, 64), (180, 80, 80, 255))
            image.paste((70, 110, 250, 128), (20, 20, 40, 40))
            for i in range(2):
                image.save(src / f'{i:06}.png')
            look = root / 'look.json'
            look.write_text(json.dumps(dict(seed=17, effects=dict(grain=.07, vignette=.25))))
            def run(name, *extra):
                target = root / name
                report = subprocess.run([BLENDER, '-b', '--factory-startup', '--disable-autoexec',
                    '-t', '2', '--python-exit-code', '1', '-P', SCRIPT, '--', src, target,
                    '--look', look, *extra], timeout=90, capture_output=True)
                self.assertEqual(report.returncode, 0, (report.stdout + report.stderr)[-1600:])
                return target

            master = run('master')
            for i in range(2):
                png = master / 'png' / f'{i:06}.png'
                self.assertEqual(png.read_bytes()[24:26], bytes([16, 6]))
                with Image.open(png) as out:
                    self.assertEqual(out.getchannel('A').tobytes(), image.getchannel('A').tobytes())
                exr = (master / 'exr' / f'{i:06}.exr').read_bytes()[:4096]
                for name in (b'Source.R', b'Source.A', b'Finished.R', b'Finished.A'):
                    self.assertIn(name, exr)
            chunk = run('chunk', '--offset', '1', '--no-exr')
            self.assertFalse((chunk/'exr').exists())
            def pixels(directory, frame):
                with Image.open(directory / 'png' / f'{frame:06}.png') as out:
                    return out.tobytes()
            self.assertTrue(pixels(master, 0) != pixels(master, 1))
            self.assertTrue(pixels(master, 1) == pixels(chunk, 0))
