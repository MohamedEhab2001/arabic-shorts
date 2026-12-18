"""Export reusable render guides without modifying the source character."""
import base64
import io
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from PIL import Image
from .rig import fingerprint


def build(data):
    cmd = ['node', str(Path(__file__).with_suffix('.mjs'))]
    result = subprocess.run(cmd, input=json.dumps(data).encode(), capture_output=True, timeout=90)
    if result.returncode:
        raise ValueError('Mesh export failed. Check opaque area, image complexity and limb dimensions.')
    return json.loads(result.stdout)


def export(bundle, target):
    if not target or target.exists():
        raise ValueError('Specify a new --output directory for mesh export')
    target.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=target.parent) as work:
        folder = Path(work)/'mesh'
        folder.mkdir()
        manifest = dict(version=1, digest=fingerprint(bundle), layers={})
        rig = build({key:bundle[key] for key in ('skeleton','appearance')})
        (folder/'limbs.json').write_text(json.dumps(rig), encoding='utf8')
        for view, spec in bundle['views'].items():
            for slot, layer in spec.get('layers', {}).items():
                key = view+'-'+slot
                uri = bundle['images'][layer['color']]
                with Image.open(io.BytesIO(base64.b64decode(uri.split(',')[1]))) as img:
                    alpha = img.convert('RGBA').getchannel('A')
                data = build(dict(mask=base64.b64encode(alpha.tobytes()).decode(),
                                  w=alpha.width, h=alpha.height))
                pixels = Image.frombytes('RGBA', alpha.size, base64.b64decode(data['pixels']))
                pixels.save(folder/(key+'.normal.png'))
                (folder/(key+'.json')).write_text(json.dumps(data['mesh']), encoding='utf8')
                manifest['layers'][key] = layer
        (folder/'manifest.json').write_text(json.dumps(manifest), encoding='utf8')
        folder.rename(target)
    return dict(output=str(target), digest=manifest['digest'], surfaces=2+len(manifest['layers']))
