"""Capability resolution is lazy. Light never probes Blender or WebGL."""
from dataclasses import replace
import os
import subprocess

from . import TIERS, dispatch
from .manifest import HERE


def command(argv, timeout=None):
    try:
        result = subprocess.run(list(map(str, argv)), capture_output=True, timeout=timeout)
    except (OSError, subprocess.TimeoutExpired) as exc:
        raise RuntimeError(f'{argv[0]}: {exc}') from exc
    if result.returncode:
        detail = (result.stderr or result.stdout).decode('utf8', 'replace')
        raise RuntimeError(f'{argv[0]} exited {result.returncode}: {detail[-1250:]}')
    return result.stdout.decode('utf8', 'replace').strip()


def probe(mode):
    versions = {}
    if mode == 'cinematic':
        versions['blender'] = command([os.getenv('BLENDER_PATH') or 'blender', '--version'], 30).splitlines()[0]
    versions['browser'] = command(['node', HERE/'probe.mjs', mode], 60)
    versions['node'] = command(['node', '--version'], 15)
    versions['ffmpeg'] = command(['ffmpeg', '-version'], 15).splitlines()[0]
    return versions


def resolve(req, execute, inspect=probe):
    top = 'cinematic' if req.backend == 'auto' else req.backend
    options = [top] if req.strict else reversed(TIERS[:TIERS.index(top)+1])
    failures = []
    for mode in options:
        try:
            versions = inspect(mode)
            driver = lambda current: execute(current, versions)
            result = dispatch(replace(req, backend=mode), {mode: driver})
            return dict(result, requested=req.backend, backend=mode, versions=versions,
                        fallback=failures)
        except RuntimeError as exc:
            failures.append(dict(backend=mode, reason=str(exc)))
    raise RuntimeError(str(failures))
