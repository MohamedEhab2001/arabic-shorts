"""Immutable actor definitions. Storage is always relative to the studio scope."""
import hashlib
import json
import re
import tempfile
import subprocess
from pathlib import Path

from tools.channels import slug
from . import number


def digest(data):
    return hashlib.sha256(data).hexdigest()


def canonical(value):
    return json.dumps(value, sort_keys=True, separators=(',', ':'), allow_nan=False).encode()


def pair(point, low=0, high=1):
    if not isinstance(point, list) or len(point) != 2:
        raise ValueError("Expected a coordinate pair")
    return [number(v, low, high) for v in point]


def definition(data):
    if data.get("version") != 1 or type(data["version"]) != int:
        raise ValueError("Unsupported actor version")
    colors = dict(skin="#fff1d6", cloth="#146957", ink="#211e24", accent="#d45933")
    for name, value in data.get("colors", {}).items():
        if name not in colors or not re.fullmatch(r"#[0-9a-fA-F]{6}", str(value)):
            raise ValueError("Invalid actor palette")
        colors[name] = value
    sizes = dict(upper=104, lower=100, thigh=135, shin=130, shoulders=54, head=74)
    for name, value in data.get("sizes", {}).items():
        if name not in sizes:
            raise ValueError("Unknown measurement")
        sizes[name] = number(value, 12, 220)
    return dict(version=1, colors=colors, sizes=sizes)


def location(home, name, revision):
    root = home / "actors" / slug(name)
    if root.resolve() != root.absolute() or not re.fullmatch("[0-9a-f]{64}", str(revision)):
        raise ValueError("Invalid actor store or revision")
    path = root / (revision + ".json")
    if path.is_symlink():
        raise ValueError("Linked actor")
    return path


def save(home, name, actor):
    body = canonical(actor)
    revision = digest(body)
    path = location(home, name, revision)
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=path.parent) as folder:
        tmp = Path(folder) / "actor"
        tmp.write_bytes(body)
        tmp.replace(path)
    return dict(id=name, revision=revision)


def load(home, ref):
    path = location(home, ref["id"], ref["revision"])
    if not path.is_file():
        raise ValueError("Missing channel actor revision")
    body = path.read_bytes()
    if digest(body) != ref["revision"]:
        raise ValueError("Actor revision changed")
    return json.loads(body)


def register(home, data):
    return save(home, data["id"], definition(data))


def inspect(home, ref):
    actor = load(home, ref)
    return {**actor, "layers": list(actor.get("layers", {}))}


ACTIONS = {"actor-register": register, "actor-show": inspect}


def compile_skins(profile, scenes):
    """Resolve once before voice spend. Inline credentials and paths are never accepted."""
    from . import scope
    skins = {}
    for scene in scenes:
        if scene.get("mode") != "actor":
            continue
        if profile["style"] != "mixed-scene":
            raise ValueError("Actors require mixed-scene")
        available = {item["id"] for item in profile.get("extensions", []) if item["kind"] == "character"}
        for key in ("facePlugin", "costumePlugin", "limbPlugin"):
            name = scene.get("action", {}).get(key)
            if name is not None and name not in available:
                raise ValueError("Select the character extension in the channel identity")
        ref = scene.get("actor")
        if not isinstance(ref, dict) or set(ref) != {"id", "revision"}:
            raise ValueError("Use a pinned actor id and revision")
        actor = load(scope(profile["channel"]), ref)
        skins[ref['revision']] = actor
    if skins:
        request = {"skins": {k: {"sizes": v["sizes"]} for k,v in skins.items()},
                   "scenes": [s for s in scenes if s.get("mode") == "actor"]}
        check = Path(__file__).resolve().parents[2] / "sdk/actor-check.mjs"
        result = subprocess.run(["node", str(check)], input=canonical(request), capture_output=True, timeout=20)
        if result.returncode:
            raise ValueError("Invalid actor scene: " + result.stderr.decode(errors="replace")[:500])
    return skins
