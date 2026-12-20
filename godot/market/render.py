"""Render matched Godot turntables. Run from any directory."""
import argparse, os, shutil, subprocess, sys, time
from pathlib import Path

p = argparse.ArgumentParser()
p.add_argument('--godot', default=os.environ.get('GODOT_BIN','godot'))
p.add_argument('--set', choices=['blender','meshy','both'], default='both')
p.add_argument('--check', action='store_true')
p.add_argument('--preview', action='store_true')
args = p.parse_args()
root = Path(__file__).resolve().parent
os.chdir(root)
exe = shutil.which(args.godot.strip('"'))
if not exe:
    sys.exit('Set GODOT_BIN to your Godot 4.8 console executable.')
folders = ['blender','meshy'] if args.set == 'both' else [args.set]
out = root/'renders'
out.mkdir(exist_ok=True)
(out/'.gdignore').touch()
def run(*cmd):
    return subprocess.run(cmd, check=True)
def engine(*cmd):
    return run(exe,'--path',str(root),'--audio-driver','Dummy',*cmd)
def encode(inputs, name):
    run('ffmpeg','-y','-v','error',*inputs,'-frames:v','288','-c:v','libx264','-crf','16',
        '-pix_fmt','yuv420p','-movflags','+faststart',str(out/name))
    print(out/name)

engine('--headless','--import')
for folder in folders:
    flags = ['--','--'+folder]
    result = subprocess.run([exe,'--path',str(root),'--headless','--quit-after','4',*flags,'--check'],
                            stdout=subprocess.PIPE, check=True)
    print(result.stdout.decode(errors='replace'))
    if ('PASS '+folder).encode() not in result.stdout:
        sys.exit('Check failed for '+folder)
    if args.check:
        continue
    if args.preview:
        engine(*flags)
        continue
    if not shutil.which('ffmpeg'):
        sys.exit('Install FFmpeg or use --preview.')
    start = time.monotonic()
    frames = [out/folder/f'{i:03}.png' for i in range(288)]
    for f in frames:
        f.unlink(missing_ok=True)
    engine(*flags,'--render')
    if not all(f.is_file() and f.stat().st_size for f in frames):
        sys.exit('Incomplete frames in '+folder)
    print(folder, 'capture seconds', round(time.monotonic()-start,2))
    encode(['-framerate','24','-i',str(out/folder/'%03d.png')],folder+'.mp4')
if len(folders)==2 and not (args.preview or args.check):
    encode(['-i',str(out/'blender.mp4'),'-i',str(out/'meshy.mp4'),'-filter_complex','vstack=inputs=2:shortest=1'],'comparison.mp4')
