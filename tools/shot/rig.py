"""Data-only character packages. A role and a character ID are independent."""
from pathlib import Path
import json
from jsonschema import Draft202012Validator
from .manifest import check_numbers

SCHEMA = Draft202012Validator(json.loads(Path(__file__).with_name('rig.schema.json').read_text(encoding='utf8')))
VIEWS = ('front','front34','side','back34','back')
PARTS = ('head','body','sleeve','forearm','hand','leg','shoe')
POSES = ('rest','open','point','fist','cylinder','flat','pinch','palm','shake','waist')
MOUTHS = ('rest','seal','tip','spread','tall','round','teeth','bite')


def example(name='actor'):
    return dict(
        character=dict(version=1,id=name,revision=1,capabilities=['turn','walk','run','grip','talk','gear']),
        skeleton=dict(span=49,hip=24,arm=98,fore=96,thigh=115,shin=114,pelvisY=146,ankleHeight=36,floor=410,height=1),
        appearance=dict(palette=dict(skin='#d99863',edge='#482c22',trim='#166866'),parts=list(PARTS),style={},overlap=.09),
        hands=dict(scale=1,poses=list(POSES)),
        expressions=dict(mouths=list(MOUTHS),presets={}),
        accessories=[],views={k:dict(yaw=i*45) for i,k in enumerate(VIEWS)})


def validate(bundle):
    check_numbers(bundle)
    error = next(SCHEMA.iter_errors(bundle), None)
    if error:
        raise ValueError(f'Character {error.json_path} {error.message[:220]}')
    for i, view in enumerate(VIEWS):
        if bundle['views'][view]['yaw'] != i*45:
            raise ValueError(f'Unexpected yaw for {view}')
    if not set(PARTS) <= set(bundle['appearance']['parts']):
        raise ValueError('Incomplete body parts')
    sk = bundle['skeleton']
    height = sk['floor'] - sk['ankleHeight'] - sk['pelvisY']
    if not abs(sk['thigh']-sk['shin']) < height <= sk['thigh']+sk['shin']+.01:
        raise ValueError('Unreachable standing height')
    caps = set(bundle['character']['capabilities'])
    if 'grip' in caps and set(bundle['hands']['poses']) != set(POSES):
        raise ValueError('Incomplete grip library')
    if 'talk' in caps and set(bundle['expressions']['mouths']) != set(MOUTHS):
        raise ValueError('Incomplete mouth library')
    if bundle['accessories'] and 'gear' not in caps:
        raise ValueError('Missing gear capability')
    ids = [g['id'] for g in bundle['accessories']]
    if len(set(ids)) != len(ids):
        raise ValueError('Duplicate accessory')
    return bundle


def create(folder, bundle):
    validate(bundle)
    folder.mkdir(parents=True, exist_ok=False)
    for name, value in bundle.items():
        if name == 'views':
            continue
        (folder/f'{name}.json').write_text(json.dumps(value, ensure_ascii=False, indent=2)+'\n', encoding='utf8')
    (folder/'views').mkdir()
    (folder/'assets').mkdir()
    for name, view in bundle['views'].items():
        (folder/'views'/f'{name}.json').write_text(json.dumps(view, indent=2)+'\n', encoding='utf8')


def local(root, relative):
    path = (root/relative).resolve()
    if Path(relative).is_absolute() or not path.is_relative_to(root):
        raise ValueError(f'Asset outside project: {relative}')
    return path


def read(folder):
    root = Path(folder).resolve(strict=True)

    def section(name):
        file = local(root, name+'.json')
        return json.loads(file.read_text(encoding='utf8'))

    bundle = {key:section(key) for key in SCHEMA.schema['required'] if key != 'views'}
    bundle['views'] = {key:section('views/'+key) for key in VIEWS}
    validate(bundle)
    images = textures(root, bundle)
    if images:
        bundle["images"] = images
    lock = local(root,'character.lock')
    if lock.exists() and lock.read_text(encoding='ascii').strip() != fingerprint(bundle):
        raise ValueError('Character changed since lock. Compare the art and issue a new revision.')
    return bundle


def model(bundle):
    info = bundle['character']
    return dict(id=info['id'], revision=info['revision'], **bundle['skeleton'],
                palette=bundle['appearance']['palette'],
                hand={k:v for k,v in bundle['hands'].items() if k!='poses'},
                gear=[dict(g, anchor='hip', position=g.get('position',[0,bundle['skeleton']['pelvisY'],0]))
                      if g['anchor']=='hem' else g for g in bundle['accessories']], rig=bundle)


def resolve_roles(data, root, overrides):
    actors = data.get('actors') if isinstance(data,dict) else None
    if not isinstance(actors,dict):
        raise ValueError('Expected an actors mapping')
    edits = {}
    for token in overrides:
        role, sep, path = token.partition('=')
        if not sep or not path or role not in actors or role in edits:
            raise ValueError(f'Expected unique existing ROLE=DIRECTORY, got {token}')
        edits[role] = Path(path).resolve()
    for role, item in actors.items():
        if role in edits:
            actors[role] = model(read(edits[role]))
        elif isinstance(item, dict) and 'package' in item:
            if set(item) != {'package'} or not isinstance(item['package'], str):
                raise ValueError(f'Invalid package reference for {role}')
            actors[role] = model(read(local(root,item['package'])))
        elif isinstance(item,dict) and 'rig' in item:
            validate(item['rig'])
            if any(v.get('layers') for v in item['rig']['views'].values()):
                raise ValueError('Use a package directory to load image layers')
            if model(item['rig']) != item:
                raise ValueError(f'Inconsistent character for {role}')
    return data


def run(args):
    if args.operation=='init':
        create(args.directory, example(args.name or args.directory.name))
    bundle = read(args.directory)
    if args.operation=='mesh':
        from .mesh import export
        return export(bundle, args.output)
    lock = args.directory/'character.lock'
    if args.operation=='lock':
        with lock.open('x',encoding='ascii') as target:
            target.write(fingerprint(bundle)+'\n')
    return dict(directory=str(args.directory), **bundle['character'], digest=fingerprint(bundle),
                locked=lock.is_file(), views=len(bundle['views']), images=len(bundle.get('images',{})))


def textures(root, bundle):
    """Read transparent, registered ink and color planes into a portable data URI."""
    import base64
    from PIL import Image
    files = {}
    for view in bundle['views'].values():
        for slot, layer in view.get('layers', {}).items():
            base = slot.removesuffix('.left')
            accessories = {'gear.'+a['id'] for a in bundle['accessories']}
            if base not in accessories and base not in ('head.mid','head.tall','head.round','head','body','sleeve','forearm','hand','thigh','shin','shoe') or layer['color'] == layer['line']:
                raise ValueError(f'Invalid artwork pair for {slot}')
            dimensions = []
            for channel in ('color','line'):
                name = layer[channel]
                path = local(root,name)
                if not path.is_relative_to((root/'assets').resolve()) or path.suffix.lower() != '.png':
                    raise ValueError('Expected a PNG inside assets/')
                with Image.open(path) as img:
                    if img.format != 'PNG' or img.mode != 'RGBA' or max(img.size)>4096:
                        raise ValueError(f'Expected RGBA artwork up to 4096 pixels: {name}')
                    if not img.getchannel('A').getbbox():
                        raise ValueError(f'Empty artwork: {name}')
                    dimensions.append(img.size)
                if name not in files:
                    files[name] = 'data:image/png;base64,'+base64.b64encode(path.read_bytes()).decode('ascii')
            if dimensions[0] != dimensions[1]:
                raise ValueError(f'Mismatched artwork for {slot}')
            if not all(0<=v<=edge for v,edge in zip(layer['pivot'], dimensions[0])):
                raise ValueError(f'Invalid pivot for {slot}')
        for suffix in ('','.left'):
            if ('thigh'+suffix in view.get('layers',{})) != ('shin'+suffix in view.get('layers',{})):
                raise ValueError('A leg needs both thigh and shin')
    return files


def require_features(data, custom_art=False):
    for clip in data['clips']:
        grips = {g['actor'] for item in clip.get('props',[]) for g in item.get('grips',[])}
        for p in clip['players']:
            role = p['actor']
            bundle = data['actors'][role].get('rig')
            if not bundle:
                continue
            need = set()
            mode = p.get('action')
            if mode in ('walk','run'):
                need.add(mode)
            if mode == 'travel':
                need.update(('walk','run','turn'))
            if mode == 'lift' or role in grips:
                need.add('grip')
            if p.get('speaker'):
                need.add('talk')
                slots = {slot for v in bundle['views'].values() for slot in v.get('layers',{})}
                if not custom_art and slots & {'head','head.left'}:
                    for view in bundle['views'].values():
                        layers = view.get('layers',{})
                        if 'head.left' in layers or ('head' in layers and not {'head.mid','head.tall','head.round'} <= set(layers)):
                            raise ValueError('A static head cannot speak. Use the vector head or a trusted face painter.')
            if p.get('tracks',{}).get('yaw'):
                need.add('turn')
            missing = need - set(bundle['character']['capabilities'])
            if missing:
                raise ValueError(f'{role} missing capabilities {sorted(missing)}')


def fingerprint(bundle):
    import hashlib
    encoded = json.dumps(bundle,sort_keys=True,ensure_ascii=False,separators=(',',':')).encode()
    return hashlib.sha256(encoded).hexdigest()
