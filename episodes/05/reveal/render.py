import os,tempfile,subprocess,shutil,sys
from pathlib import Path

HERE=Path(__file__).resolve().parent
EP=HERE.parent


def render(godot,base,mode,check):
    project=base/'stage'
    target=base/mode
    project.mkdir(parents=True,exist_ok=True)
    target.mkdir(parents=True,exist_ok=True)
    for src,dst in [(EP/'main.gd','tota.gd'),(EP.parent/'04/main.gd','luck.gd'),
                    (EP.parent/'03/bike/main.gd','district.gd'),(EP/'mocap/test.gd','motion.gd'),(HERE/'face.gd','main.gd')]:
        shutil.copyfile(src,project/dst)
    for src in [EP/'cut.json',EP/'mocap/motion.json',EP.parent/'03/art.gd',EP.parent/'03/main.tscn',EP.parents[1]/'godot/shared/NotoSansArabic-Bold.ttf']:
        shutil.copyfile(src,project/src.name)
    (project/'project.godot').write_text('''config_version=5
[application]
run/main_scene="res://main.tscn"
[display]
window/size/viewport_width=576
window/size/viewport_height=1024
window/size/window_width_override=360
window/size/window_height_override=640
window/stretch/mode="viewport"
window/vsync/vsync_mode=0
[rendering]
renderer/rendering_method="gl_compatibility"
anti_aliasing/quality/msaa_3d=2
''',encoding='utf-8')
    def execute(args):
        cp=subprocess.run([godot,'--path',project,'--audio-driver','Dummy',*args],capture_output=True,timeout=900)
        log=(cp.stdout+cp.stderr).decode('utf-8','replace')
        if cp.returncode or 'SCRIPT ERROR:' in log or ('--import' not in args and 'MOCAP_OK' not in log):
            raise RuntimeError(log[-3200:])
        print(log[-300:],flush=True)
    execute(['--headless','--import'])
    execute((['--headless'] if check else ['--disable-vsync'])+['--quit-after','500','--',str(target),mode]+(['check'] if check else []))
    if check:return
    assert len(list(target.glob('*.png')))==120
    out=EP/'renders'/'reveal'
    out.mkdir(exist_ok=True,parents=True)
    subprocess.run(['ffmpeg','-v','error','-y','-framerate','24','-i',target/'%04d.png','-c:v','libx264','-crf','14','-pix_fmt','yuv420p','-movflags','+faststart',out/(mode+'.mp4')],check=True)
    print(out/(mode+'.mp4'))

if __name__=='__main__':
    godot=os.environ.get('GODOT_BIN') or shutil.which('godot') or shutil.which('godot4') or r'E:\Godot\Godot_v4.8-stable_win64_console.exe'
    for mode in ('C','A','B'):
        if any('--'+m in sys.argv for m in 'ABC') and '--'+mode not in sys.argv:continue
        with tempfile.TemporaryDirectory() as tmp:
            render(godot,Path(tmp),mode,'--check' in sys.argv)
