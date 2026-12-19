"""Master numbered PNG frames, cache render passes and retain high precision inputs."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
import numpy as np
from PIL import Image

PRESETS = {'draft':28,'preview':22,'production':17,'cinematic':14,'master':10}


def cached_layer(folder, inputs, draw):
    folder = Path(folder)
    folder.mkdir(exist_ok=True, parents=True)
    key = hashlib.sha256(json.dumps(inputs,sort_keys=True,allow_nan=False).encode()).hexdigest()
    path = folder/(key+'.png')
    try:
        with Image.open(path) as im:
            im.verify()
        with Image.open(path) as im:
            return im.copy()
    except (OSError, SyntaxError):
        img = draw()
        with tempfile.NamedTemporaryFile(dir=folder,delete=False) as tmp:
            temp = Path(tmp.name)
        try:
            img.save(temp,'PNG')
            temp.replace(path)
        finally:
            temp.unlink(missing_ok=True)
        return img


def archive(values,path):
    a = np.asarray(values,dtype='<f4')
    if a.ndim!=3 or a.shape[2]!=3 or not np.isfinite(a).all():
        raise ValueError('Expected finite RGB samples')
    h,w,_ = a.shape
    suffix = Path(path).suffix.lower()
    if suffix=='.png':
        raw = np.rint(np.clip(a,0,1)*65535).astype('<u2')
        fmt,opts='rgb48le',['-pix_fmt','rgb48be']
    elif suffix=='.exr':
        raw = a.transpose(2,0,1)[[1,2,0]]
        fmt,opts='gbrpf32le',['-c:v','exr']
    else:
        raise ValueError('Use PNG or EXR')
    subprocess.run(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt',fmt,
                    '-s',f'{w}x{h}','-i','pipe:0','-frames:v','1',*opts,'-threads','1',str(path)],
                   input=raw.tobytes(),check=True)


def encode(folder,output,fps=24,preset='production',audio=None,gpu=False):
    paths = sorted(Path(folder).glob('[0-9]'*6+'.png'))
    if not paths or not 1<=fps<=120:
        raise ValueError('Missing frames or invalid frame rate')
    for n,path in enumerate(paths):
        with Image.open(path) as im:
            if n==0:
                size=im.size
            if path.stem!=f'{n:06}' or im.size!=size or any(v%2 for v in size):
                raise ValueError('Supply consecutive frames of constant even size')
    args=['ffmpeg','-v','error','-xerror','-y','-framerate',str(fps),'-i',str(Path(folder)/'%06d.png')]
    if audio:
        args+=['-i',str(audio),'-map','0:v','-map','1:a:0','-af','apad','-c:a','aac','-ar','48000']
    q=str(PRESETS[preset])
    args+=['-c:v','h264_nvenc','-cq',q] if gpu else ['-c:v','libx264','-crf',q,'-threads','2']
    subprocess.run(args+['-t',str(len(paths)/fps),'-pix_fmt','yuv420p','-movflags','+faststart',str(output)],check=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder')
    parser.add_argument('output')
    parser.add_argument('--audio')
    parser.add_argument('--fps',type=int,default=24)
    parser.add_argument('--preset',choices=PRESETS,default='production')
    parser.add_argument('--gpu',action='store_true')
    encode(**vars(parser.parse_args()))
