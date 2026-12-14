"""Snapshot trusted episode-local animation code for every capture worker and thumbnail."""
from pathlib import Path
import re
import subprocess


def source_for(folder, episode):
    layers = [(s["id"], e) for s in episode["scenes"]
              for e in s.get("elements") or [] if e.get("type") == "custom"]
    if not layers:
        return None
    path = Path(folder) / "animation.mjs"
    if not path.is_file() or path.is_symlink():
        raise ValueError(f"Custom animation requires a local file at {path}")
    source = path.read_text(encoding="utf-8")
    check = subprocess.run(["node", "--input-type=module", "--check"], input=source,
                           text=True, capture_output=True)
    if check.returncode:
        raise ValueError(f"{path}: {check.stderr}")
    for scene, layer in layers:
        name = layer.get("name")
        if not isinstance(name, str) or not re.fullmatch(r"[A-Za-z_]\w*", name):
            raise ValueError(f"scene {scene}: invalid custom animation name")
        if not re.search(rf"(?m)^\s*export\s+function\s+{name}\s*\(", source):
            raise ValueError(f"scene {scene}: expected export function {name}(...) in {path}")
        if not isinstance(layer.get("props", {}), dict):
            raise ValueError(f"scene {scene}: custom animation props must be an object")
    return source
