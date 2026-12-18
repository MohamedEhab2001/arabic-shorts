"""Private, opt-in cache of completed renders. An entry is never trusted by name."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import tempfile

from .manifest import HERE, MEDIA


def digest(path):
    value = hashlib.sha256()
    with path.open('rb') as src:
        for block in iter(lambda: src.read(1024 * 1024), b''):
            value.update(block)
    return value.hexdigest()


def fingerprint(req, data, versions):
    root = HERE.parents[1]
    inputs = {'shot': digest(req.source), 'actors': data.get('actors')}
    for field in MEDIA:
        if field in data:
            inputs[field] = digest(req.source.resolve().parent / data[field])
    for group, folder in [('shot', HERE), ('sdk', root / 'sdk'), ('art', req.art.parent if req.art else None)]:
        if folder:
            for file in folder.rglob('*'):
                if file.is_file() and (file.suffix == '.mjs' or group == 'shot' and file.suffix in ('.py', '.json')):
                    inputs[group+'/'+file.relative_to(folder).as_posix()] = digest(file)
    inputs['dependencies'] = digest(root / 'package-lock.json')
    payload = [req.backend, req.art.name if req.art else None, versions, inputs]
    return hashlib.sha256(json.dumps(payload, sort_keys=True).encode()).hexdigest()


def restore(folder, key, target):
    try:
        record = json.loads((folder / (key+'.json')).read_text(encoding='utf8'))
        if record['key'] != key or not isinstance(record['details'], dict):
            return None
        shutil.copyfile(folder / (key+'.mp4'), target)
        if digest(target) == record['sha256']:
            return record['details']
    except (OSError, ValueError, TypeError, KeyError):
        pass
    target.unlink(missing_ok=True)
    return None


def store(folder, key, video, details):
    folder.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=folder) as temp:
        movie = Path(temp) / 'render.mp4'
        stamp = Path(temp) / 'info.json'
        shutil.copyfile(video, movie)
        record = dict(key=key, sha256=digest(movie), details=details)
        stamp.write_text(json.dumps(record), encoding='utf8')
        os.replace(movie, folder / (key+'.mp4'))
        os.replace(stamp, folder / (key+'.json'))
