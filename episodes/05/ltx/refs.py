import json,subprocess,shutil,sys
from pathlib import Path

HERE=Path(__file__).resolve().parent
EP=HERE.parent
SHOTS=json.loads((HERE/'shots.json').read_text(encoding='utf-8'))

def render(godot,base,check=False):
    project=base/'stage'
    target=base/'refs'
    project.mkdir(parents=True,exist_ok=True)
    target.mkdir(parents=True,exist_ok=True)
    for src,dst in [(EP/'main.gd','tota.gd'),(EP.parent/'04/main.gd','luck.gd'),
                    (EP.parent/'03/bike/main.gd','district.gd'),(HERE/'refs.gd','main.gd')]:
        shutil.copyfile(src,project/dst)
    for src in [EP/'cut.json',HERE/'shots.json',EP.parent/'03/art.gd',EP.parent/'03/main.tscn',EP.parents[1]/'godot/shared/NotoSansArabic-Bold.ttf']:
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
    def run(args,marker=''):
        cp=subprocess.run([godot,'--path',project,'--audio-driver','Dummy',*args],capture_output=True,timeout=600)
        log=(cp.stdout+cp.stderr).decode('utf-8','replace')
        if cp.returncode or 'SCRIPT ERROR:' in log or marker not in log:
            raise RuntimeError(log[-3000:])
    run(['--headless','--import'])
    run((['--headless'] if check else ['--disable-vsync'])+['--quit-after','600','--',str(target)]+(['check'] if check else []),'REFS_OK')
    if not check:
        for s in SHOTS:
            for i in range(24*s['seconds']+1):
                if not (target/s['id']/f'{i:04}.png').is_file():raise RuntimeError('Reference render incomplete')
    print('Reference frames validated',flush=True)

if __name__=='__main__':render(sys.argv[1],Path(sys.argv[2]).resolve(),'--check' in sys.argv)
