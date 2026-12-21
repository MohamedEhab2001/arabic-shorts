"""Reproduce the locked cut without any synthesis or cloud calls."""
import argparse, hashlib, json, os, shutil, subprocess, sys
from pathlib import Path
here=Path(__file__).resolve().parent
out=here/'renders'
project=out/'project'
p=argparse.ArgumentParser()
p.add_argument('--unlock')
p.add_argument('--key-file',type=Path,default=Path.home()/'Downloads'/'Tota-05.txt')
p.add_argument('--godot', default=os.getenv('GODOT_BIN','godot'))
p.add_argument('--part',type=int,choices=range(8))
g=p.add_mutually_exclusive_group()
for flag in ['check','proof','preview','stills']:
    g.add_argument('--'+flag,action='store_true')
a=p.parse_args()
godot=shutil.which(a.godot.strip('"'))
if not godot:sys.exit('Set GODOT_BIN to Godot 4.8.')
small=a.preview or a.proof
fps=24 if small else 48
w,h=(432,768) if small else (1080,1920)
frames=out/('draft' if small else 'frames')
for d in [project,frames]:d.mkdir(exist_ok=True,parents=True)
prev=here.parent/'03'
shutil.copyfile(here.parent/'04/main.gd',project/'luck.gd')
for file in [here/'main.gd', here/'cut.json',prev/'art.gd',prev/'main.tscn',here.parents[1]/'godot/shared/NotoSansArabic-Bold.ttf']:
    shutil.copyfile(file,project/file.name)
shutil.copyfile(prev/'bike/main.gd',project/'district.gd')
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
lights_and_shadows/directional_shadow/size={1024 if small else 4096}
''',encoding='utf-8')
def run(*args):
    r=subprocess.run([godot,'--audio-driver','Dummy','--path',project,*args],capture_output=True)
    log=(r.stdout+r.stderr).decode(errors='replace')
    if r.returncode or 'SCRIPT ERROR:' in log or 'ERROR:' in log or ('--import' not in args and 'TOTA_OK' not in log):
        print(log.encode('ascii','replace').decode()[-3000:])
        sys.exit('Godot capture failed')
    if '--import' not in args: print(log.strip()[-200:])
count=round(json.loads((here/'cut.json').read_text(encoding='utf-8'))['length']*fps)
run('--headless','--import')
run('--headless','--quit-after','200','--','check','48','-1')
if a.check:sys.exit()
if not (a.proof or a.stills):
    if not shutil.which('ffmpeg'):sys.exit('FFmpeg required on PATH')
    package=(here/'soundtrack.enc').read_bytes()
    track=out/(hashlib.sha256(package).hexdigest()[:16]+'.ogg')
    if not track.exists():
        key=a.unlock or os.getenv('HOBA_05_KEY')
        if not key and a.key_file.is_file():
            key=a.key_file.read_text(encoding='utf-8-sig').splitlines()[0].strip()
        if not key:sys.exit('Save Tota-05.txt in Downloads or supply --key-file PATH once.')
        sys.path.insert(0,str(out/'packages'))
        try:import cryptography.fernet
        except ImportError:
            subprocess.run([sys.executable,'-m','pip','install','--only-binary=:all:','--target',out/'packages','cryptography>=42,<51'],check=True)
        from cryptography.fernet import Fernet,InvalidToken
        try:track.write_bytes(Fernet(key.encode()).decrypt(package))
        except (ValueError,InvalidToken):sys.exit('Wrong episode key.')
mode='stills' if a.stills else 'draft' if small else 'frames'
for f in frames.glob('still*.jpg' if a.stills else '?????.jpg'):f.unlink()
run('--disable-vsync','--quit-after',str(count+200),'--',mode,str(fps),str(a.part if a.proof and a.part!=None else -1))
if a.proof or a.stills:sys.exit()
if any(not (frames/f'{n:05}.jpg').exists() for n in range(count)):sys.exit('Missing frames')
movie=out/('Tota-preview.mp4' if small else 'Tota-05.mp4')
subprocess.run(['ffmpeg','-y','-loglevel','error','-framerate',str(fps),'-i',frames/'%05d.jpg','-i',track,
    '-t',str(count/fps),'-c:v','libx264','-crf','15','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-movflags','+faststart',movie],check=True)
print(movie)
