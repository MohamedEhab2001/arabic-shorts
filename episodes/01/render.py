"""Run from the checkout with Python 3.12, Godot 4.8 and FFmpeg."""
import argparse, json, os, shutil, subprocess, sys
from sound import here, out, build, seconds
sys.stdout.reconfigure(errors="replace")
cli=argparse.ArgumentParser()
cli.add_argument('--check',action='store_true')
cli.add_argument('--godot',default=os.getenv('GODOT_BIN','godot'))
args=cli.parse_args()
godot=shutil.which(args.godot.strip('"'))
if not godot or not shutil.which('ffmpeg'):
    sys.exit('Need FFmpeg on PATH and Godot 4.8 on PATH or in GODOT_BIN.')
project=out/'project'
frames=out/'frames'
assets=here.parents[1]/'godot'
for directory in [project,project/'models',frames]:
    directory.mkdir(parents=True,exist_ok=True)
for file in ['Hoba.glb','Hoba.glb.import','hoba.gd','hoba.tscn']:
    shutil.copy2(assets/'hoba'/file,project/file)
shutil.copy2(assets/'cast/models/Amm.glb',project/'models/Amm.glb')
for file in ['NotoSansArabic-Bold.ttf','seller.gd','clock_shop.gd','performance.gd','coverage.gd']:
    shutil.copy2(assets/'shared'/file,project/file)
for file in ['episode.gd','episode.tscn','cuts.json']:
    shutil.copy2(here/file,project/file)
(project/'project.godot').write_text('''config_version=5
[application]
config/name="Hoba 01"
run/main_scene="res://episode.tscn"
[display]
window/size/viewport_width=1080
window/size/viewport_height=1920
window/size/window_width_override=450
window/size/window_height_override=800
window/stretch/mode="viewport"
[rendering]
renderer/rendering_method="forward_plus"
anti_aliasing/quality/msaa_3d=2
''')
(project/'speech.json').write_text(json.dumps(build()),encoding='utf8')
def run(*args,limit=None,verify=True):
    result=subprocess.run([godot,'--path',project,*args],stdout=subprocess.PIPE if verify else None,
                          stderr=subprocess.STDOUT,timeout=limit,check=False)
    if verify:
        log=result.stdout.decode(errors='replace')
        print(log,flush=True)
        if 'SCRIPT ERROR' in log or 'ERROR:' in log or 'EP01_OK 1296' not in log:
            sys.exit('Scene validation failed')
    result.check_returncode()
run('--headless','--import',verify=False,limit=300)
run('--headless','--quit-after','120','--','--check',limit=240)
if args.check: sys.exit()
for f in frames.glob('[0-9][0-9][0-9][0-9][0-9].png'):f.unlink()
run('--audio-driver','Dummy','--disable-vsync',verify=False)
if sum(1 for i in range(seconds*24) if (frames/('%05d.png'%i)).exists())!=seconds*24:
    sys.exit('Incomplete capture')
movie=out/'Hoba-01.mp4'
subprocess.run(['ffmpeg','-y','-loglevel','error','-framerate','24','-i',frames/'%05d.png','-i',out/'mix.wav',
                '-c:v','libx264','-pix_fmt','yuv420p','-crf','16','-c:a','aac','-b:a','160k','-movflags','+faststart',movie],check=True)
print(movie)
