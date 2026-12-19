"""Run as python -m tests.render_post or with PYTHONPATH=. python tests/render_post.py."""
import unittest
import json
from pathlib import Path
import subprocess
import tempfile
import numpy as np
from PIL import Image
from tools.shot.master import archive, encode, PRESETS


def probe(path):
    return json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',path]))['streams'][0]


class Mastering(unittest.TestCase):
    def test_archives_and_presets(self):
        with tempfile.TemporaryDirectory() as tmp:
            d=Path(tmp)
            a=np.linspace(0,1.5,96*64*3).reshape(64,96,3)
            archive(a,d/'full.exr')
            archive(a,d/'full.png')
            assert probe(d/'full.png')['pix_fmt']=='rgb48be'
            raw=subprocess.check_output(['ffmpeg','-v','error','-i',d/'full.exr','-f','rawvideo','-pix_fmt','gbrpf32le','-'])
            np.testing.assert_allclose(np.frombuffer(raw,'<f4').reshape(3,64,96),a.transpose(2,0,1)[[1,2,0]],atol=1e-5)
            for preset,w in zip(PRESETS,[128,1280,1920,3840,128]):
                for n in range(3):
                    Image.new('RGB',(w,9*w//16),(120,n*50,40)).save(d/f'{n:06}.png')
                encode(d,d/'test.mp4',preset=preset)
                data=probe(d/'test.mp4')
                assert int(data['nb_frames'])==3 and data['width']==w
                print(preset,w,data['duration'])


if __name__ == "__main__":
    unittest.main()
