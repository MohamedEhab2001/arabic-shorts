from pathlib import Path
from shutil import copyfile
import sys
root=Path(sys.argv[1])
ep=Path(__file__).resolve().parent
d=Path(".render/project")
d.mkdir(parents=True,exist_ok=True)
for folder in ['Estate','Camera','Light','Prop','Set']:
    (d.parent/'Core'/folder).mkdir(parents=True,exist_ok=True)
(d.parent/'frames').mkdir(exist_ok=True)
for name,path in {'main.tscn':'episodes/03/main.tscn','art.gd':'episodes/03/art.gd','district.gd':'episodes/03/bike/main.gd','luck.gd':'episodes/04/main.gd','tota.gd':'episodes/05/main.gd','motion.gd':'episodes/05/mocap/test.gd','motion.json':'episodes/05/mocap/motion.json','cut.json':'episodes/05/cut.json','library.gd':'godot/library/src/art.gd.txt','specs.json':'godot/library/src/props.json','project.godot':'godot/library/project.godot'}.items():
    copyfile(root/path,d/name)
for name in ['NotoSansArabic-Bold.ttf','clock_shop.gd','shop_props.gd','coverage.gd']:
    copyfile(root/'godot/shared'/name,d/name)
copyfile(ep.parents[1]/'godot/library/additions/estate/estate.gd.txt',d/'estate.gd')
copyfile(ep/'shots.gd.txt',d/'main.gd')
copyfile(ep/'timeline.json',d/'timeline.json')
with (d/'project.godot').open('a') as p:p.write('\n[display]\nwindow/size/viewport_width=576\nwindow/size/viewport_height=1024\n')
