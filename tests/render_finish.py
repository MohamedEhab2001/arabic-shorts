"""Independent finishing references. The fixed cell colors live in finish_reference.json."""
import json
import math
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

import numpy as np
from PIL import Image


BLENDER = shutil.which(os.getenv('BLENDER_PATH') or 'blender')
COMPOSITOR = Path(__file__).resolve().parents[1] / 'tools' / 'blender' / 'comp.py'
WIDTH, HEIGHT = 128, 72
MIN_PSNR = 38.0

# All three inputs are procedurally defined in display RGB. No channel artwork.
def still(name):
    y, x = np.mgrid[:HEIGHT, :WIDTH]
    if name == 'dawn':
        rgb = np.stack((60+2*y, 73+y, 137-y), axis=-1)
        rgb[(x-89)**2 + (y-31)**2 < 225] = (255, 248, 198)
        rgb[y >= 54 - abs(x-65)//4] = (99, 57, 54)
        rgb[y >= 55] = (25, 32, 44)
        grade = ('AgX', .55, 1.06, 1.008)
        effects = (.24, .005, .18, .35)
    elif name == 'arcade':
        rgb = np.stack((80+x, 109+x, 121+x), axis=-1)
        rgb[y >= 53] = (166, 116, 70)
        rgb[(x % 32 < 8) | (y < 8)] = (82, 37, 34)
        rgb[(x % 32 == 8) & (y >= 8)] = (255, 238, 173)
        rgb[(x-58)**2 + (y-28)**2 < 81] = (232, 147, 97)
        rgb[(abs(x-58) <= 7) & (y >= 36) & (y < 63)] = (19, 112, 105)
        grade = ('Standard', -.55, .85, 1.012)
        effects = (.06, .008, .36, .85)
    elif name == 'beacon':
        rgb = np.stack((20+y//2, 24+y//3, 73-y//2), axis=-1)
        rgb[(abs(x-36) < 6) & (y > 24)] = (155, 85, 42)
        rgb[(x-36)**2 + (y-25)**2 <= 100] = (255, 183, 42)
        rgb[(x-36)**2 + (y-25)**2 <= 36] = (255, 255, 255)
        rgb[(x > 75) & (x < 118) & (x % 10 < 3) & (abs(y-36) < 18)] = (95, 230, 252)
        grade = ('Standard', .4, 1.04, 1.002)
        effects = (.45, .012, .25, .6)
    else:
        raise ValueError(name)
    return Image.fromarray(rgb.astype(np.uint8)).convert('RGBA'), dict(
        seed=23, grade=dict(zip(('transform', 'exposure', 'saturation', 'contrast'), grade)),
        effects=dict(zip(('bloom', 'grain', 'vignette', 'ca'), effects)))


def render(work, image, look):
    frames = work / 'input'
    frames.mkdir()
    image.save(frames / '000000.png')
    path = work / 'look.json'
    path.write_text(json.dumps(look), encoding='utf8')
    output = work / 'finish'
    cmd = [BLENDER, '-b', '--factory-startup', '--disable-autoexec', '-t', '2',
           '--python-exit-code', '1', '-P', COMPOSITOR, '--', frames, output,
           '--look', path, '--fps', '30']
    result = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=90)
    if result.returncode:
        raise AssertionError(result.stdout[-2500:].decode(errors='replace'))
    return output


def cells(image):
    # Compare fixed 8x8 area means to tolerate minor inter-version grain differences.
    rgb = np.asarray(image.convert('RGB'), dtype=np.float64)
    return rgb.reshape(HEIGHT//8, 8, WIDTH//8, 8, 3).mean(axis=(1, 3))


def psnr(actual, reference):
    mse = float(np.mean((actual-reference)**2))
    return math.inf if mse == 0 else 10*math.log10(255**2 / mse)


@unittest.skipUnless(BLENDER, 'Optional Blender executable missing')
class FinishStills(unittest.TestCase):
    def test_reference_frames(self):
        data = json.loads(Path(__file__).with_name('finish_reference.json').read_text(encoding='utf8'))
        for name in ('dawn', 'arcade', 'beacon'):
            with self.subTest(shot=name), tempfile.TemporaryDirectory() as folder:
                image, look = still(name)
                reference = np.frombuffer(bytes.fromhex(' '.join(data['shots'][name])), dtype='u1')
                reference = reference.reshape(HEIGHT//8, WIDTH//8, 3).astype(float)
                self.assertLess(psnr(cells(image), reference), MIN_PSNR, 'An ungraded image must fail')
                output = render(Path(folder), image, look)
                path = output / 'png' / '000000.png'
                self.assertEqual(path.read_bytes()[24], 16, 'Expected a 16-bit display PNG')
                exr = output / 'exr' / '000000.exr'
                self.assertEqual(exr.read_bytes()[:4], b'\x76\x2f\x31\x01')
                with Image.open(path) as result:
                    self.assertEqual(result.size, image.size)
                    score = psnr(cells(result), reference)
                self.assertGreaterEqual(score, MIN_PSNR, f'{name} block PSNR {score:.2f} dB')
                print(f'{name} Blender reference {score:.2f} dB')
