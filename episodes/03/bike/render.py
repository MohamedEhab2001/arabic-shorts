"""Render the same six-second tracking shot with three art directions."""
import argparse, os, shutil, subprocess, sys
from pathlib import Path

root = Path(__file__).resolve().parent
out = root/'renders'
project = out/'project'
parser = argparse.ArgumentParser()
parser.add_argument('--godot', default=os.getenv('GODOT_BIN','godot'))
parser.add_argument('--style', choices=['A','B','C','all'], default='all')
parser.add_argument('--video',action='store_true')
parser.add_argument('--check',action='store_true')
parser.add_argument('--preview',action='store_true')
args = parser.parse_args()
godot = shutil.which(args.godot.strip('"'))
if not godot:
    sys.exit('Set GODOT_BIN to Godot 4.8')
project.mkdir(parents=True,exist_ok=True)
for f in [root/'main.gd',root.parent/'art.gd',root.parent/'main.tscn',
          root.parents[2]/'godot/shared/NotoSansArabic-Bold.ttf']:
    shutil.copyfile(f,project/f.name)
w,h,fps = (324,576,12) if args.preview else (1080,1920,48)
(project/'project.godot').write_text(f'''config_version=5
[application]
run/main_scene="res://main.tscn"
[display]
window/size/viewport_width={w}
window/size/viewport_height={h}
window/size/window_width_override=360
window/size/window_height_override=640
window/stretch/mode="viewport"
window/vsync/vsync_mode=0
[rendering]
renderer/rendering_method="gl_compatibility"
anti_aliasing/quality/msaa_3d=2
lights_and_shadows/directional_shadow/size={1024 if args.preview else 4096}
''')
def run(*options):
    r=subprocess.run([godot,'--audio-driver','Dummy','--path',project,*options],capture_output=True,text=True,errors='replace')
    print(r.stdout[-500:],r.stderr[:1500])
    if r.returncode or 'ERROR:' in r.stderr or 'SCRIPT ERROR' in r.stdout:
        sys.exit(1)
run('--headless','--import')
for style in ('ABC' if args.style=='all' else args.style):
    frames=out/style
    frames.mkdir(exist_ok=True)
    n = fps*6 if args.video or args.preview else 1
    run(*(['--headless'] if args.check else []),'--quit-after',str(n+12),'--',style,
        str(frames.resolve()),str(fps),str(n),str(int(args.check)))
    if args.check:
        continue
    if n>1 and not args.preview:
        subprocess.run(['ffmpeg','-y','-loglevel','error','-framerate',str(fps),'-i',frames/'%04d.jpg',
                        '-frames:v',str(n),'-c:v','libx264','-crf','16','-pix_fmt','yuv420p',
                        '-movflags','+faststart',out/(style+'.mp4')],check=True)
print(out)
