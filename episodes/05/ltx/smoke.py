"""Exercise ComfyUI's actual input types without downloading or loading gated weights."""
import sys,shutil
from pathlib import Path
from graph import FILES,PROFILES,graph
from refs import SHOTS
from comfy import server,validate,api
from PIL import Image
root=Path(sys.argv[1]).resolve()
if (root/'models').exists() and any((root/'models').rglob('*.safetensors')):raise SystemExit('Use a disposable checkout only')
for f in FILES.values():
    p=root/'models'/f
    p.parent.mkdir(parents=True,exist_ok=True)
    p.touch(exist_ok=False)
for spec in SHOTS:
    Image.new('RGB',(576,1024)).save(root/'input'/(spec['id']+'.png'))
with server(root,'test') as url:
    info=api(url+'/object_info')
    for profile in PROFILES:
        for spec in SHOTS:
            validate(info,graph(spec,profile,'test'))
            print('SCHEMA_OK',profile,spec['id'])

