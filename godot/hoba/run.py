"""Prepare a private voice take, validate, preview or capture in Godot 4.8."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import urllib.request
import zipfile

root = Path(__file__).resolve().parent
out = root / 'renders'
p = argparse.ArgumentParser(description=__doc__)
p.add_argument('--godot', default=os.getenv('GODOT_BIN','godot'))
p.add_argument('--rhubarb', default=os.getenv('RHUBARB_BIN','rhubarb'))
p.add_argument('--audio', type=Path, help='isolated voice take, any FFmpeg input')
p.add_argument('--cues', type=Path, help='use edited Rhubarb JSON instead of regenerating')
p.add_argument('--check', action='store_true')
p.add_argument('--render', action='store_true')
p.add_argument('--install-rhubarb', action='store_true', help='download the pinned official Windows release locally')
args = p.parse_args()
out.mkdir(exist_ok=True)
(out/'.gdignore').touch()
release = 'Rhubarb-Lip-Sync-1.14.0-Windows'
local = out / release / 'rhubarb.exe'
if args.install_rhubarb and not local.exists():
    if sys.platform!='win32':
        sys.exit('Install Rhubarb for your OS and pass --rhubarb PATH')
    archive = out/(release+'.zip')
    urllib.request.urlretrieve('https://github.com/DanielSWolf/rhubarb-lip-sync/releases/download/v1.14.0/'+archive.name,archive)
    if hashlib.sha256(archive.read_bytes()).hexdigest()!='62fa416a8d5e382a3828ee4bef358ce520d0b4cabdeaea75a7ac266d098d1fe3':
        sys.exit('Unexpected Rhubarb archive. Nothing extracted.')
    with zipfile.ZipFile(archive) as z:
        z.extractall(out)
    archive.unlink()

def find(exe):
    binary = shutil.which(str(exe).strip('"'))
    if not binary:
        sys.exit('Executable missing: '+str(exe))
    return binary

engine = find(args.godot)
env = os.environ.copy()
env.pop('HOBA_LINE',None)
if args.cues and not args.audio:
    p.error('--cues needs --audio')
if args.audio:
    source = args.audio.resolve(strict=True)
    # Keep generated dialogue, paths and audio outside version control.
    take = out/('take-'+hashlib.sha256(source.read_bytes()).hexdigest()[:16])
    take.mkdir(exist_ok=True)
    wav = take/'line.wav'
    cues = take/'line.json'
    subprocess.run([find('ffmpeg'),'-v','error','-y','-i',str(source),'-vn','-ar','44100','-ac','1','-c:a','pcm_s16le',str(wav)],check=True)
    if args.cues:
        doc=json.loads(args.cues.read_text(encoding='utf-8-sig'))
    else:
        tool = find(local if local.exists() and args.rhubarb=='rhubarb' else args.rhubarb)
        result=subprocess.run([tool,'-r','phonetic','-f','json',str(wav)],stdout=subprocess.PIPE,check=True)
        doc=json.loads(result.stdout)
    cues.write_text(json.dumps({'mouthCues':doc['mouthCues']},indent=2),encoding='utf8')
    print('Timing file:',cues)
    env['HOBA_LINE']=str(take/'line')

def godot(*params, report=False):
    result=subprocess.run([engine,'--path',str(root),*params],stdout=subprocess.PIPE if report else None, env=env,check=True)
    if report:
        print(result.stdout.decode(errors='replace'))
        if b'HOBA_OK' not in result.stdout:
            sys.exit('No verification result. Check Godot output.')

godot('--headless','--import')
godot('--headless','--quit-after','5','--','--check',report=True)
if args.check:
    sys.exit()
if not args.render:
    godot()
    sys.exit()
ffmpeg=find('ffmpeg')
frames=out/'frames'
frames.mkdir(exist_ok=True)
for f in frames.glob('[0-9][0-9][0-9][0-9][0-9][0-9].png'):
    f.unlink()
godot('--audio-driver','Dummy','--','--capture',report=True)
movie=out/('line.mp4' if args.audio else 'body.mp4')
inputs=['-i',str(wav),'-c:a','aac','-b:a','160k'] if args.audio else []
subprocess.run([ffmpeg,'-v','error','-y','-framerate','24','-i',str(frames/'%06d.png'),*inputs,
                '-c:v','libx264','-pix_fmt','yuv420p','-crf','16','-movflags','+faststart',str(movie)],check=True)
print(movie)
