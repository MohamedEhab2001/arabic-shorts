"""Content-addressed local asset catalogue. No remote fetches or code execution."""
import hashlib
import json
from pathlib import Path
from tools.channels import slug
from . import text, number

KINDS = {"prop", "environment", "material", "character", "document", "map", "effect",
         "sound", "animation", "camera"}


def tags(values):
    if not isinstance(values, list):
        raise ValueError("Expected tag list")
    return sorted({text(value).casefold() for value in values})


def resolve(home, reference):
    items = catalog(home, {"id": slug(reference["id"]), "revision": reference.get("revision", "latest")})
    if len(items) != 1:
        raise ValueError("Missing asset revision")
    return items[0]


def catalog(home, data):
    root = home / "assets"
    if root.is_symlink():
        raise ValueError("Unsafe asset store")
    root.mkdir(exist_ok=True)
    if "file" in data:
        source = Path(data["file"])
        name = slug(data["id"])
        ext = source.suffix.lower()
        if ext not in {".png", ".webp", ".jpg", ".wav", ".mp3", ".json", ".glb"} or data["kind"] not in KINDS:
            raise ValueError("Unsupported asset")
        anchors = {}
        for key, point in data.get("anchors", {}).items():
            x, y = point
            anchors[slug(key)] = [number(x, 0, 1), number(y, 0, 1)]
        metadata = {k: text(data[k]) for k in ("source", "license", "kind")}
        payload = source.read_bytes()
        digest = hashlib.sha256(payload).hexdigest()
        blob = root / (digest + ext)
        if blob.is_symlink():
            raise ValueError("Unsafe asset")
        if not blob.exists():
            with blob.open("xb") as stream:
                stream.write(payload)
        prior = catalog(home, {"id": name})
        if prior and (prior[-1]["kind"] != data["kind"] or data.get("previous") != prior[-1]["revision"]):
            raise ValueError("Stale or incompatible revision")
        version = len(prior) + 1
        suffix = "" if version == 1 else f".{version:08}"
        entry = dict(metadata, id=name, anchors=anchors, sha256=digest, file=blob.name,
                     tags=tags(data.get("tags", [])), revision=version)
        with (root / (name + suffix + ".meta.json")).open("x", encoding="utf8") as stream:
            json.dump(entry, stream, ensure_ascii=False)
    results = []
    for path in sorted(root.glob("*.meta.json")):
        if path.is_symlink():
            raise ValueError("Linked metadata")
        item = json.loads(path.read_text())
        item.setdefault("revision", 1)
        if data.get("id", item["id"]) != item["id"]:
            continue
        if not set(tags(data.get("tags", []))).issubset(item.get("tags", [])):
            continue
        if data.get("kind", item["kind"]) != item["kind"]:
            continue
        blob = root / item["file"]
        if Path(item["file"]).name != item["file"] or blob.stem != item["sha256"] or blob.parent != root or blob.is_symlink() or hashlib.sha256(blob.read_bytes()).hexdigest() != item["sha256"]:
            raise ValueError("Asset changed on disk")
        results.append(dict(item, path=str(blob)))
    results.sort(key=lambda entry: (entry["id"], entry["revision"]))
    revision = data.get("revision")
    if revision == "latest":
        return list({item["id"]: item for item in results}.values())
    return [item for item in results if revision is None or item["revision"] == revision]


ACTIONS = {"assets": catalog}
