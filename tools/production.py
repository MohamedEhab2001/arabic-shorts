"""Opt-in policies for independent channels. No changes to unconfigured projects."""
from copy import deepcopy
import json
import os
from pathlib import Path
import tempfile

from . import channels
from .shot import Request
from .shot.backends import command
from .shot.finish import encode
from .shot.manifest import HERE, load, validate, MEDIA

PROFILES = {
    'maps': {'style': 'animated-maps'},
    'explainer': {},
    'cinematic': {'format': [1080, 1920, 30], 'look': 'golden', 'daylight': 'morning'}
}
CREATIVE = {'look', 'daylight'}


def policy(channel, episode=None, scene=None):
    folder = channels.data_root() / 'channels' / channels.slug(channel)
    path = folder / 'production.json'
    if folder.is_symlink() or path.is_symlink():
        raise ValueError('Linked production policy')
    if not path.exists():
        return None
    if path.resolve() != path.absolute():
        raise ValueError('Linked production policy')
    cfg = channels.read(path)
    name = cfg.get('profile')
    if cfg.get('channel') != channel or name not in PROFILES:
        raise ValueError('Wrong channel or profile')
    if set(cfg) - {'profile', 'channel', 'style', 'format', *CREATIVE}:
        raise ValueError('Unknown channel policy field')
    result = {'strict': True, **deepcopy(PROFILES[name]), **cfg}
    if name == 'maps' and result['style'] != 'animated-maps':
        raise ValueError('Map style is locked')
    if name != 'cinematic':
        channels.slug(result.get('style'))
    for layer in (episode, scene):
        if layer is not None:
            if not isinstance(layer, dict) or set(layer) - CREATIVE:
                raise ValueError('Only look and daylight can change per take')
            result.update(layer)
    return result


def guard(ep, style):
    cfg = policy(ep.get('channel', channels.DEFAULT))
    if not cfg:
        return
    if cfg['profile'] == 'cinematic':
        raise ValueError('Use shorts.py produce for cinematic delivery')
    if style is None:
        style = channels.settings(ep)['style']
    if cfg['style'] != style:
        raise ValueError('Style differs from channel production policy')


def prepare(data, config):
    if [data[k] for k in ('width','height','fps')] != config['format']:
        raise ValueError('Channel resolution and fps are locked')
    if 'background' in data or 'view' in data or len(data['clips']) != 1:
        raise ValueError('Use one directed 3D scene per take')
    clip = data['clips'][0]
    players = clip['players']
    if 'camera' in clip or not 1 <= len(players) <= 2:
        raise ValueError('Automatic direction needs one or two performers and no camera override')
    if any(p.get('speaker') for p in players):
        if not data.get('audio') or not data.get('speech'):
            raise ValueError('Dialogue needs aligned speech and audio')
    for player in players:
        actor = data['actors'][player['actor']]
        if not actor.get('rig'):
            raise ValueError('A validated character package is required')
        mode = player.get('action','pose')
        if mode in ('walk','run'):
            player['lockFeet'] = True
        if mode == 'lift' or 'target' in player:
            target = data['objects'][player['target']]
            if not all(target.get(k) for k in ('contact','width','height')):
                raise ValueError('Held load needs grip and collision geometry')
        player.setdefault('performance', {})
    for prop in clip.get('props',[]):
        obj = data['objects'][prop['id']]
        if not prop.get('grips') or not obj.get('width') or not obj.get('height'):
            raise ValueError('Held props need grip and collision geometry')
    data['lights'] = {'illustration': {'daylight': config['daylight']}}
    data['post'] = dict(look=config['look'], strength=.85, grain=.035, vignette=.16, paint=.08)
    return validate(data)


def bind_artwork(data, root):
    """Only local transparent PNG artwork can be bound to a prop."""
    import base64
    from PIL import Image
    for item in data.get('objects',{}).values():
        if 'artwork' not in item:
            continue
        src = Path(item['artwork'])
        path = (root / src).resolve()
        if src.is_absolute() or not path.is_relative_to(root) or path.suffix.lower() != '.png':
            raise ValueError('Prop artwork must stay in the scene')
        with Image.open(path) as img:
            if img.format != 'PNG' or img.mode != 'RGBA' or max(img.size)>4096 or not img.getchannel('A').getbbox():
                raise ValueError('Expected visible RGBA prop artwork')
        item['artwork'] = 'data:image/png;base64,' + base64.b64encode(path.read_bytes()).decode('ascii')


def produce(channel, scene, output):
    root = (channels.data_root() / 'channels' / channels.slug(channel)).resolve()
    scene, output = scene.resolve(), output.resolve()
    if not scene.is_relative_to(root) or not output.is_relative_to(root):
        raise ValueError('Keep input and output in this channel')
    cfg = policy(channel)
    if not cfg or cfg['profile'] != 'cinematic':
        raise ValueError('Expected a cinematic production channel')
    spec = channels.read(scene)
    if spec.get('channel') != channel or set(spec) - {'channel','episode','scene','beats','marks','set'}:
        raise ValueError('Unexpected scene fields or channel')
    cfg = policy(channel,spec.get('episode'),spec.get('scene'))
    source = scene.with_name('shot.json')
    world = (channels.data_root()/'assets'/spec['set']).resolve()
    if (channels.data_root()/'assets').is_symlink() or not world.is_relative_to((channels.data_root()/'assets').resolve()) or world.suffix != '.json':
        raise ValueError('Expected shared set asset')
    report = output.with_suffix('.usage.json')
    if output.suffix != '.mp4' or output.exists() or report.exists() or source.is_symlink():
        raise ValueError('Use fresh output names and a local shot')
    if any(p.is_symlink() for p in source.parent.rglob("*")):
        raise ValueError("Linked scene asset")
    data = prepare(load(source), cfg)
    bind_artwork(data,source.parent)
    for field in MEDIA:
        if field in data:
            data[field] = str((source.parent/data[field]).resolve())
    if data.get('speech'):
        rows = json.loads(Path(data['speech']).read_text(encoding='utf8'))
        for p in data['clips'][0]['players']:
            if p.get('speaker') and not any(r.get('r') == p['speaker'] and not r.get('offscreen') and
                    0 <= r['t'] < data['duration'] and r['d'] > 0 and any(r['voice']['env']) for r in rows):
                raise ValueError('No active speech for performer')
    count = round(data['duration']*data['fps'])
    output.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as tmp:
        work = Path(tmp)
        for name, obj in [('resolved',data),('scene',spec)]:
            (work/(name+'.json')).write_text(json.dumps(obj),encoding='utf8')
        command(['node',HERE/'quality.mjs',work/'resolved.json',work/'quality.json',work/'timeline.jsonl'])
        qa = channels.read(work/'quality.json')
        if not qa['passed'] or qa['checked'] != count or qa['samples'] != count*len(data['clips'][0]['players']):
            raise ValueError('Incomplete motion evidence')
        clip = data['clips'][0]
        carrying = clip.get('props') or any('target' in p for p in clip['players'])
        if qa['checks']['hands'] != qa['samples']*2 or qa['critical']:
            raise ValueError('Missing hand checks or critical issue')
        if carrying and not (qa['checks']['grips'] and qa['checks']['pairs']):
            raise ValueError('No grip or collision evidence for held prop')
        command(['node',HERE/'browser.mjs',work/'resolved.json',work,'stage'])
        command(['node',HERE/'stage.mjs',work,world])
        evidence = channels.read(work/'stage.json')
        if evidence['frames'] != count or evidence['plates'] != qa['samples']:
            raise ValueError('Incomplete stage evidence')
        if evidence['mode'] != 'automatic' or not evidence['solids'] or evidence['lighting'] != cfg['daylight']:
            raise ValueError('Missing direction, bounds or light evidence')
        movie = work/'out.mp4'
        encode(Request(source,movie,backend='advanced',strict=True),data,work,movie)
        streams = json.loads(command(['ffprobe','-v','error','-count_frames','-show_streams','-of','json',movie]))['streams']
        v = streams[0]
        if int(v['nb_read_frames']) != count or [v['width'],v['height']] != cfg['format'][:2]:
            raise ValueError('Incomplete encoded video')
        if 'audio' in data and not any(s['codec_type']=='audio' for s in streams):
            raise ValueError('Missing audio track')
        result = dict(policy=cfg, quality=qa, stage=evidence, post=data['post'],
                      encoded=count, audio='audio' in data, backend='WebGL', fallback=[])
        with report.open('x',encoding='utf8') as out:
            json.dump(result,out,indent=2)
        try:
            os.link(movie,output)
        except Exception:
            report.unlink()
            raise
        return result
