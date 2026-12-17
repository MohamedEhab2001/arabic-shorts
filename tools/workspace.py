"""Scoped local snapshots independent of Git. Never overwrite an existing snapshot."""
from pathlib import Path
import os
import shutil
import tempfile
import uuid

from tools import channels


def safe(path):
    if path.resolve() != path.absolute():
        raise ValueError("Linked directories are not supported")
    if not path.is_dir():
        raise ValueError(f"Missing directory: {path}")
    for p in path.rglob("*"):
        if p.is_symlink() or not (p.is_file() or p.is_dir()):
            raise ValueError(f"Unsupported entry: {p}")


def snapshot(scope, name, restore=None):
    target = channels.data_root() / scope / channels.slug(name)
    base = channels.data_root() / ".snapshots" / scope / name
    if base.resolve() != base.absolute() or target.resolve() != target.absolute():
        raise ValueError("Invalid snapshot path")
    base.mkdir(parents=True, exist_ok=True)
    source = base / channels.slug(restore) if restore else None
    if source:
        safe(source)
    saved = None
    if target.exists() or not source:
        safe(target)
        saved = "s-" + uuid.uuid4().hex[:16]
        with tempfile.TemporaryDirectory(dir=base) as temp:
            copy = Path(temp)/"copy"
            shutil.copytree(target, copy)
            copy.rename(base/saved)
    if source:
        target.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=target.parent) as temp:
            copy, old = Path(temp)/"copy", Path(temp)/"old"
            shutil.copytree(source, copy)
            if target.exists():
                target.rename(old)
            try:
                os.rename(copy, target)
            except OSError:
                if old.exists():
                    old.rename(target)
                raise
    return {"scope":scope, "name":name, "backup":saved, "restored":restore}


def register(sub):
    for action in ("backup","rollback"):
        cmd = sub.add_parser(action)
        cmd.add_argument("scope", choices=("extensions","channels"))
        cmd.add_argument("name")
        if action=="rollback":
            cmd.add_argument("snapshot")


def run(args):
    return snapshot(args.scope, args.name, getattr(args,"snapshot",None))
