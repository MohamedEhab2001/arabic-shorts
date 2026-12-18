"""End-to-end delivery of two local cuts. No account, network, TTS or GPU."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
import wave

from PIL import Image

from tools.shot.delivery import shot_times


class FinishBackend(unittest.TestCase):
    def test_nonintegral_cut_uses_frame_start(self):
        clips = [dict(start=0, end=.25), dict(start=.25, end=1)]
        frames = [dict(frame=i, seconds=1+i) for i in range(6)]
        costs = shot_times(clips, 6, 6, frames)
        self.assertEqual([(c['frames'], c['render_seconds']) for c in costs],
                         [(2, 3), (4, 18)])
        with self.assertRaises(ValueError):
            shot_times(clips, 6, 6, frames[:-1])
        frames[1]['seconds'] = float('nan')
        with self.assertRaises(ValueError):
            shot_times(clips, 6, 6, frames)

    def test_duplicate_guard_precedes_blender(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            shot = dict(version=1, actors={}, width=160, height=90, duration=1, fps=3,
                        clips=[dict(start=0, end=1, players=[])])
            (root / "shot.json").write_text(json.dumps(shot), encoding='utf8')
            movie = root / 'shot.mp4'
            movie.write_bytes(b"reserved")
            result = subprocess.run([sys.executable, 'shorts.py', 'make', root,
                                     '--backend', 'blender'], capture_output=True,
                                    text=True, timeout=30)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn('unused .mp4', result.stderr)
            self.assertEqual(movie.read_bytes(), b"reserved")

    @unittest.skipUnless(shutil.which(os.getenv("BLENDER_PATH") or "blender"),
                         'Optional Blender missing')
    def test_two_shots_audio_caption_archive(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            frames = root / 'input'
            frames.mkdir()
            for i in range(4):
                Image.new('RGB', (90, 160), 'red' if i < 2 else 'blue').save(frames / f'{i:06d}.png')
            with wave.open(str(root / 'cue.wav'), 'wb') as wav:
                wav.setparams((1, 2, 8000, 0, 'NONE', ''))
                wav.writeframes((b'\x00\x20' * 10 + b'\x00\xe0' * 10) * 160)
            speech = [dict(t=0, d=.4, offscreen=True, subs=[[0, "Story"]])]
            (root / 'lines.json').write_text(json.dumps(speech), encoding='utf8')
            shot = dict(version=1, actors={}, width=90, height=160, fps=10, duration=.4,
                        clips=[dict(start=i/5, end=(i+1)/5, players=[]) for i in range(2)],
                        audio='cue.wav', speech='lines.json', captions=True)
            source = root / "one.json"
            source.write_text(json.dumps(shot), encoding="utf8")
            look = root / 'look.json'
            look.write_text(json.dumps(dict(effects=dict(vignette=.15))), encoding='utf8')
            movie, archive = root / 'cut.mp4', root / 'archive'
            run = subprocess.check_output([sys.executable, 'shorts.py', 'make', source,
                '--backend', 'blender', '--frames', frames, '--output', movie,
                '--archive', archive, '--lookdev', look], timeout=120)
            report = json.loads(run)
            self.assertEqual(report, json.loads(movie.with_suffix('.usage.json').read_text('utf8')))
            self.assertEqual([s['frames'] for s in report['shots']], [2, 2])
            self.assertTrue(all(s['render_seconds'] > 0 for s in report['shots']))
            self.assertEqual(len(list((archive / 'exr').glob('*.exr'))), 4)
            self.assertEqual((archive/'png'/'000000.png').read_bytes()[24], 16)
            info = json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams',
                              '-of','json', movie], timeout=30))
            video, audio = info['streams']
            self.assertEqual((video['width'],video['height'],video['pix_fmt'],video['codec_name'],
                              video['r_frame_rate'],int(video['nb_frames']),audio['codec_name']),
                             (1080,1920,'yuv420p','h264','30/1',12,'aac'))
