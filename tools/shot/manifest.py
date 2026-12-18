"""Structural and cross-reference checks before starting any renderer."""
import json
import math
from pathlib import Path
from jsonschema import Draft202012Validator

HERE = Path(__file__).resolve().parent
SCHEMA = Draft202012Validator(json.loads((HERE / 'schema.json').read_text(encoding='utf8')))
MEDIA = ('audio', 'background', 'font', 'logo', 'speech')


def check_numbers(value):
    if isinstance(value, dict):
        for k, item in value.items():
            if k in ('__proto__', 'constructor', 'prototype'):
                raise ValueError(f'Reserved field {k}')
            check_numbers(item)
    elif isinstance(value, list):
        for item in value:
            check_numbers(item)
    elif isinstance(value, float) and not math.isfinite(value):
        raise ValueError('Non-finite number')


def validate(data):
    check_numbers(data)
    error = next(SCHEMA.iter_errors(data), None)
    if error:
        raise ValueError(f'{error.json_path} {error.message[:300]}')
    tracks = data.get('lights', {}).get('illustration', {}).get('tracks', {})
    limits = SCHEMA.schema['$defs']['illustration']['properties']
    for name, keys in tracks.items():
        bounds = limits[name]
        previous = -1
        for time, value in keys:
            if time <= previous or not bounds['minimum'] <= value <= bounds['maximum']:
                raise ValueError(f'Invalid lighting track {name} at {time}')
            previous = time
    count = data['duration'] * data['fps']
    if round(count) < 1 or abs(count - round(count)) > 1e-6:
        raise ValueError('Duration must span a whole number of frames')
    for field in ('width', 'height', 'fps'):
        data[field] = int(data[field])
    if data.get('captions') and not data.get('speech'):
        raise ValueError('Captions need timed speech')
    cursor = 0
    objects = data.get('objects', {})
    for clip in data['clips']:
        if clip['start'] != cursor or clip['end'] <= cursor:
            raise ValueError(f'Expected contiguous clip starting at {cursor}')
        cursor = clip['end']
        seen, used = set(), set()
        for player in clip['players']:
            name = player['actor']
            if name not in data['actors'] or name in seen:
                raise ValueError(f'Unknown or repeated actor {name}')
            if player.get('advance') and player.get('action') not in ('walk', 'run'):
                raise ValueError('Auto advance requires a walk or run')
            seen.add(name)
            if player.get('action') == 'lift' or 'target' in player:
                target = player.get('target')
                if target not in objects or target in used:
                    raise ValueError(f'Unknown or repeated target {target}')
                used.add(target)
        hands = set()
        for prop in clip.get('props', []):
            if prop['id'] not in objects or prop['id'] in used or prop['owner'] not in seen:
                raise ValueError(f"Invalid object assignment {prop['id']}")
            used.add(prop['id'])
            for grip in prop.get('grips', []):
                key = grip['actor'], grip['side']
                if key[0] not in seen or key in hands:
                    raise ValueError(f'Invalid hand assignment {key}')
                hands.add(key)
    if cursor != data['duration']:
        raise ValueError('Clip coverage mismatch')
    return data


def load(source, overrides=(), custom_art=False):
    from .rig import resolve_roles, require_features
    root = source.resolve().parent
    data = validate(resolve_roles(json.loads(source.read_text(encoding='utf8')), root, overrides))
    require_features(data, custom_art)
    for k in MEDIA:
        if k not in data:
            continue
        name = Path(data[k])
        path = (root / name).resolve()
        if name.is_absolute() or not path.is_relative_to(root) or not path.is_file():
            raise ValueError(f'Expected a local project file for {k}')
    return data
