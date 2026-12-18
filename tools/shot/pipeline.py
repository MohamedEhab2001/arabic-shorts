"""Coordinate a shot without changing existing episode or channel defaults."""
from dataclasses import replace
import json
import os
from pathlib import Path
import tempfile
import time
from PIL import __version__ as pillow_version

from . import cache
from .backends import command, resolve
from .finish import encode
from .manifest import HERE, load, MEDIA


def render(req):
    start = time.monotonic()
    if req.output.suffix.lower() != '.mp4' or req.output.exists():
        raise ValueError('Choose an unused .mp4 output path')
    if req.art and (not req.art.is_file() or req.art.suffix != '.mjs'):
        raise ValueError('Expected a trusted .mjs artwork module')
    req = replace(req, source=req.source.resolve(), art=req.art.resolve() if req.art else None)
    data = load(req.source,req.cast,req.art is not None)
    req.output.parent.mkdir(exist_ok=True, parents=True)

    def execute(current, versions):
        versions['pillow'] = pillow_version
        mode = current.backend
        key = cache.fingerprint(current,data,versions) if req.cache else None
        with tempfile.TemporaryDirectory(dir=req.output.parent) as temp:
            work = Path(temp).resolve()
            out = work/'render.mp4'
            details = cache.restore(req.cache,key,out) if key else None
            if details is None:
                source = req.source
                if any('rig' in item for item in data['actors'].values()):
                    # Isolate the resolved cast from the original script and relative media.
                    source = work/'resolved.json'
                    media = {k:str(req.source.parent/data[k]) for k in MEDIA if k in data}
                    source.write_text(json.dumps(data | media), encoding='utf8')
                try:
                    command(['node', HERE/'export.mjs',source,work/'timeline.jsonl'])
                except RuntimeError as exc:
                    raise ValueError(f'Motion export failed. {exc}') from exc
                command(['node', HERE/'browser.mjs',source,work,mode,*([req.art] if req.art else [])])
                details = {'frames':round(data['duration']*data['fps']), 'duration':data['duration']}
                if mode == 'cinematic':
                    command([os.getenv('BLENDER_PATH') or 'blender','-b','--factory-startup','--disable-autoexec',
                             '-t','4','--python-exit-code','1','-P',HERE/'blender.py','--',source,work])
                    details['blender'] = json.loads((work/'blender.json').read_text(encoding='utf8'))
                encode(current,data,work,out)
                if key:
                    cache.store(req.cache,key,out,details)
                state = 'miss' if key else 'off'
            else:
                state = 'hit'
            if req.output.exists():
                raise ValueError('Output already exists')
            os.replace(out,req.output)
            return dict(details, cache=state, output=str(req.output))

    report = resolve(req,execute)
    report['seconds'] = round(time.monotonic()-start,3)
    return report
