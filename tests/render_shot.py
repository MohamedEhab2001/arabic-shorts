"""Real Light export and cache restore with no project artwork or Blender."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import wave

from PIL import Image


class ShotExport(unittest.TestCase):
    def test_light_video_audio_logo_and_cache(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            Image.new('RGB', (32, 32), 'magenta').save(root / 'mark.png')
            with wave.open(str(root / 'cue.wav'), 'wb') as wav:
                wav.setparams((1, 2, 8000, 0, 'NONE', ''))
                wav.writeframes((b'\x00\x20' * 10 + b'\x00\xe0' * 10) * 160)
            model = dict(id='a', floor=410, hip=24, span=49, height=1, thigh=115,
                         shin=114, arm=98, fore=96)
            player = dict(actor='a', x=[[0, 55], [.2, 105]], y=145, scale=.23)
            data = dict(version=1, width=160, height=160, fps=5, duration=.4,
                        actors={'a': model}, clips=[dict(start=0, end=.4, players=[player])],
                        audio='cue.wav', logo='mark.png')
            source = root / 'shot.json'
            source.write_text(json.dumps(data), encoding='utf8')
            for state in ('miss', 'hit'):
                movie = root / (state + '.mp4')
                cmd = [sys.executable, 'shorts.py', 'shot', source, '--backend', 'light',
                       '--strict', '--cache', root / 'cache', '--output', movie]
                report = json.loads(subprocess.check_output(cmd, timeout=90))
                self.assertEqual(report['backend'], 'light')
                self.assertEqual(report['cache'], state)
            self.assertEqual(movie.read_bytes(), (root / 'miss.mp4').read_bytes())
            decode = ['ffmpeg', '-v', 'error', '-i', movie]
            rgb = subprocess.check_output(decode + ['-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'])
            size = 160 * 160 * 3
            self.assertEqual(len(rgb), 2 * size)
            self.assertTrue(rgb[:size] != rgb[size:], 'Expected actor movement')
            self.assertTrue(any(min(r, b) - g > 80 for r, g, b in
                                zip(rgb[::3], rgb[1::3], rgb[2::3])), 'Missing magenta logo')
            pcm = subprocess.check_output(decode + ['-f', 's16le', '-'])
            self.assertTrue(any(pcm), 'Missing audio')
