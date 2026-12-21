"""Single-command Godot capture. Only --record makes external TTS requests."""
import argparse, hashlib, os, shutil, subprocess, sys
from pathlib import Path
here=Path(__file__).resolve().parent
out=here/'renders'
project=out/'project'
frames=out/'frames'
p=argparse.ArgumentParser()
p.add_argument('--unlock',help='episode-only audio key, needed on first render')
p.add_argument('--godot',default=os.getenv('GODOT_BIN','godot'))
g=p.add_mutually_exclusive_group()
for mode in ('check','preview','stills','record'):
    g.add_argument('--'+mode,action='store_true')
args=p.parse_args()
for path in [project,frames]:path.mkdir(exist_ok=True,parents=True)
godot=shutil.which(args.godot.strip('"'))
if not godot:sys.exit('Godot 4.8 missing. Set GODOT_BIN to the Godot executable.')
for name in ('art.gd','town.gd','main.gd','main.tscn','captions.json'):
    shutil.copy2(here/name,project/name)
shutil.copy2(here.parents[1]/'godot/shared/NotoSansArabic-Bold.ttf',project/'NotoSansArabic-Bold.ttf')
(project/'project.godot').write_text('''config_version=5
[application]
run/main_scene="res://main.tscn"
[display]
window/size/viewport_width=1080
window/size/viewport_height=1920
window/size/window_width_override=450
window/size/window_height_override=800
window/stretch/mode="viewport"
[rendering]
renderer/rendering_method="gl_compatibility"
anti_aliasing/quality/msaa_3d=2
''')
def run(*args,check=False):
    proc=subprocess.run([godot,'--path',project,*args],stdout=subprocess.PIPE if check else None,stderr=subprocess.STDOUT)
    if check:
        log=proc.stdout.decode(errors='replace')
        print(log.encode('ascii','replace').decode(),flush=True)
        if 'HUNDRED_OK 4752' not in log or 'ERROR:' in log:sys.exit('Validation failed')
    proc.check_returncode()

run('--headless','--import')
run('--headless','--quit-after','140','--','--check',check=True)
if args.check:sys.exit()
seconds=12 if args.preview else 99
track=out/'Orus.ogg'
if args.record:
    import mix
    mix.build()
    track=out/'mix.wav'
elif not args.stills:
    package=(here/'soundtrack.enc').read_bytes()
    stamp=hashlib.sha256(package).hexdigest()[:12]
    track=out/('Orus-'+stamp+'.ogg')
    if not track.exists():
        key=args.unlock or os.getenv('HOBA_03_KEY')
        if not key:sys.exit('Use --unlock with the private episode key on first render.')
        if (out/"packages").is_dir():sys.path.insert(0,str(out/"packages"))
        try:import cryptography.fernet
        except ImportError:
            dest=out/'packages'
            subprocess.run([sys.executable,'-m','pip','install','--only-binary=:all:','--target',dest,'cryptography==50.0.0'],check=True)
            sys.path.insert(0,str(dest))
        from cryptography.fernet import Fernet,InvalidToken
        try:audio=Fernet(key.encode()).decrypt(package)
        except (ValueError,InvalidToken):sys.exit('Invalid episode key')
        track.write_bytes(audio)
if not args.stills and not shutil.which('ffmpeg'):sys.exit('FFmpeg missing from PATH')
pattern='still??.jpg' if args.stills else '[0-9][0-9][0-9][0-9][0-9].png'
for f in frames.glob(pattern):f.unlink()
run('--audio-driver','Dummy','--disable-vsync','--quit-after',str(48*seconds+150),'--',
    '--preview' if args.preview else '--stills' if args.stills else '--full')
if args.stills:
    if len(list(frames.glob(pattern)))!=40:sys.exit('Missing stills')
    print(frames)
    sys.exit()
if not all((frames/f'{n:05}.png').is_file() for n in range(seconds*48)):sys.exit('Incomplete frame capture')
movie=out/('Hoba-03-preview.mp4' if args.preview else 'Hoba-03.mp4')
subprocess.run(['ffmpeg','-y','-loglevel','error','-framerate','48','-i',frames/'%05d.png','-i',track,
    '-t',str(seconds),'-c:v','libx264','-crf','16','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-movflags','+faststart',movie],check=True)
print(movie)
