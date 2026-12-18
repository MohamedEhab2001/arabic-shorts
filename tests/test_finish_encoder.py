"""PNG master delivery with the same CLI used by the shot renderer."""
import json
from pathlib import Path
import subprocess
import tempfile
import unittest


class FinishEncoder(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(prefix="clip's مصري ")
        self.addCleanup(temp.cleanup)
        self.home = Path(temp.name)
        self.job = dict(frames=str(self.home), output=str(self.home / 'final.mp4'), count=3, fps=6)
        self.ffmpeg('-f', 'lavfi', '-i', 'color=0x162c52:s=160x90:r=6:d=0.5',
                    '-pix_fmt', 'rgb48be', '-threads', '1', '-start_number', '0', '%06d.png')

    def ffmpeg(self, *args):
        return subprocess.check_output(['ffmpeg', '-v', 'error', '-nostdin', *args], cwd=self.home)

    def encode(self, error=None):
        file = self.home / 'job.json'
        file.write_text(json.dumps(self.job), encoding='utf8')
        proc = subprocess.run(['node', 'engine/encoder.js', file], capture_output=True,
                              encoding='utf8', timeout=35)
        if error:
            self.assertNotEqual(proc.returncode, 0)
            self.assertIn(error, proc.stderr)
            return
        self.assertEqual(proc.returncode, 0, proc.stderr)
        report = json.loads(proc.stdout)
        self.assertEqual((report['frames'], report['crf']), (15, 17))
        return json.loads(subprocess.check_output([
            'ffprobe', '-v', 'error', '-show_streams', '-of', 'json', self.job['output']]))['streams']

    def test_arabic_caption_and_short_audio(self):
        audio = self.home / 'sound.wav'
        self.ffmpeg('-f', 'lavfi', '-i', 'sine=frequency=200:duration=0.15', audio)
        subtitle = self.home / "text's.srt"
        subtitle.write_text('1\n00:00:00,000 --> 00:00:00,250\nأين المفتاح؟\n', encoding='utf8')
        self.job.update(subtitles=str(subtitle), audio=str(audio))
        video, sound = self.encode()
        self.assertEqual((video['codec_name'], video['width'], video['height'], video['pix_fmt'],
                          video['r_frame_rate'], video['nb_frames']),
                         ('h264', 1920, 1080, 'yuv420p', '30/1', '15'))
        self.assertEqual(sound['codec_name'], 'aac')
        self.assertAlmostEqual(float(sound['duration']), .5, delta=.025)
        # The caption visibly appears and disappears on an otherwise flat background.
        def lower_strip(t):
            return self.ffmpeg('-ss', str(t), '-i', 'final.mp4', '-vf', 'crop=960:220:480:860',
                               '-frames:v', '1', '-pix_fmt', 'gray', '-f', 'rawvideo', '-')
        self.assertGreater(sum(v > 185 for v in lower_strip(.1)), 75)
        self.assertLess(max(lower_strip(.4)), 125)
        previous = Path(self.job['output']).read_bytes()
        self.encode(error='unused')
        self.assertEqual(Path(self.job['output']).read_bytes(), previous)

    def test_overlay_and_portrait_fit(self):
        overlay = self.home / 'labels'
        overlay.mkdir()
        self.ffmpeg('-f', 'lavfi', '-i', 'color=red@0.6:s=160x90:r=6:d=0.5,format=rgba',
                    '-threads', '1', '-start_number', '0', overlay / '%06d.png')
        self.job.update(overlay=str(overlay), width=180, height=320)
        video, = self.encode()
        self.assertEqual((video['width'], video['height']), (180, 320))
        first = self.ffmpeg('-i', 'final.mp4', '-frames:v', '1',
                            '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-')
        self.assertLess(max(first[:180 * 3]), 12)
        center = first[(160 * 180 + 90) * 3:][:3]
        self.assertAlmostEqual(center[0], 161, delta=12)
        self.assertLess(center[2], 55)

    def test_reject_partial_and_low_precision_sequences(self):
        (self.home / '000001.png').unlink()
        self.encode(error='000001.png')
        self.ffmpeg('-f', 'lavfi', '-i', 'color=blue:s=160x90',
                    '-frames:v', '1', '-threads', '1', '000001.png')
        self.encode(error='16-bit')
        self.assertFalse(Path(self.job['output']).exists())
