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
            data['post'] = dict(look='moonlight', grain=.01, vignette=.25)
            source.write_text(json.dumps(data), encoding='utf8')
            cmd[-1] = decode[-1] = root / 'graded.mp4'
            result = json.loads(subprocess.check_output(cmd, timeout=90))
            self.assertEqual(result['cache'], 'miss')
            graded = subprocess.check_output(decode + ['-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'])
            self.assertEqual(len(graded), len(rgb))
            self.assertNotEqual(graded, rgb)

    def test_lighting_keeps_two_actors_and_tracks_key(self):
        from PIL import ImageChops, ImageStat
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            common = dict(floor=410, hip=24, span=49, height=1, thigh=115,
                          shin=114, arm=98, fore=96)
            actors = {name: dict(common, id=name) for name in ('a', 'b')}
            players = [dict(actor=name, x=x, y=204, scale=.29)
                       for name, x in [('a', 85), ('b', 235)]]
            shot = dict(version=1, width=320, height=240, fps=4, duration=.5,
                        actors=actors, clips=[dict(start=0, end=.5, players=players)],
                        lights=dict(illustration=dict(
                            tracks=dict(azimuth=[[0,-75],[.25,75]]),
                            line=.55, rim=.7, texture=.1, dust=9, haze=.02)))
            path = root / 'lighting.json'
            path.write_text(json.dumps(shot), encoding='utf8')
            movie = root / 'light.mp4'
            report = json.loads(subprocess.check_output([
                sys.executable, 'shorts.py', 'shot', path, '--backend',
                'light', '--strict', '--output', movie], timeout=90))
            self.assertEqual(report['backend'], 'light')
            raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', movie,
                                           '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'])
            size = 320*240*3
            self.assertEqual(len(raw), 2*size)
            frames = [Image.frombytes('RGB', (320,240), raw[i:i+size]) for i in (0,size)]
            for x in (85,235):
                box = (x-30,42,x+30,140)
                crops = [frame.crop(box) for frame in frames]
                for crop in crops:
                    self.assertGreater(ImageStat.Stat(crop.convert('L')).stddev[0], 16)
                change = ImageChops.difference(*crops)
                self.assertGreater(sum(ImageStat.Stat(change).mean), 4)
