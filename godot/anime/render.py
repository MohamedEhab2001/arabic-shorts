"""VRoid / Godot 4.8 motion check, preview and deterministic 24 fps capture."""
import argparse
import json
import os
from pathlib import Path
import shutil
import struct
import subprocess
import sys

parser = argparse.ArgumentParser()
parser.add_argument('--godot', default=os.environ.get('GODOT_BIN', 'godot'))
parser.add_argument('--preview', action='store_true')
parser.add_argument('--check', action='store_true')
parser.add_argument('--compare', action='store_true', help='Render both casts and stack MPFB above anime')
args = parser.parse_args()
root = Path(__file__).resolve().parent
os.chdir(root)
binary = shutil.which(args.godot.strip('"'))
if not binary:
    sys.exit('Set GODOT_BIN to your Godot 4.8 console executable or use --godot PATH.')
out = root / 'renders'
out.mkdir(exist_ok=True)
(out / '.gdignore').touch()

def run(*cmd):
    subprocess.run([binary, '--path', str(root), '--audio-driver', 'Dummy', *cmd], check=True)

run('--headless', '--import')
report = out / 'checks.json'
report.unlink(missing_ok=True)
run('--headless', '--quit-after', '4', '--', '--check')
if not report.is_file() or len(json.loads(report.read_text(encoding='utf8'))) != 3:
    sys.exit('Motion report missing. Check import and script errors.')
if args.check:
    sys.exit()
if args.preview:
    run()
    sys.exit()
ffmpeg = shutil.which('ffmpeg')
if not ffmpeg:
    sys.exit('Install FFmpeg on PATH for video or use --preview.')
paths = [out/'frames'/f'{i:03}.png' for i in range(240)]
stills = [out/f'{name}-{t}.png' for name in ['Nour','Amm','Ziad'] for t in ['3.16','4.85','7.95']]
# Remove only files managed by this capture. Never count frames from an earlier run.
for path in paths + stills:
    path.unlink(missing_ok=True)
run('--', '--render')
for path in paths + stills:
    with path.open('rb') as image:
        header = image.read(24)
    if header[:8] != b'\x89PNG\r\n\x1a\n' or struct.unpack('>II', header[16:]) != (1920,1080):
        sys.exit('Unexpected image size or format: ' + str(path))
movie = out/'Cast-Anime.mp4'
subprocess.run([ffmpeg, '-v','error','-y','-framerate','24','-i',str(out/'frames'/'%03d.png'),
                '-frames:v','240','-c:v','libx264','-crf','16','-pix_fmt','yuv420p',
                '-movflags','+faststart',str(movie)],check=True)
print(movie)

if args.compare:
    base = root.parent / 'cast'
    subprocess.run([sys.executable, str(base / 'render.py'), '--godot', binary], check=True)
    comparison = out / 'MPFB-vs-Anime.mp4'
    subprocess.run([ffmpeg, '-v', 'error', '-y', '-i', str(base/'renders'/'Cast-B.mp4'),
                    '-i', str(movie), '-filter_complex', 'vstack=inputs=2:shortest=1',
                    '-frames:v', '240', '-c:v', 'libx264', '-crf', '16',
                    '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(comparison)], check=True)
    print(comparison)
