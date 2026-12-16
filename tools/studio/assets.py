"""Content-addressed local asset catalogue. No remote fetches or code execution."""
import hashlib
import json
from pathlib import Path
from tools.channels import slug
from . import text, number

KINDS = {"prop", "environment", "material", "character", "document", "map", "effect",
         "sound", "animation", "camera"}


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
        entry = dict(metadata, id=name, anchors=anchors, sha256=digest, file=blob.name)
        with (root / (name + ".meta.json")).open("x", encoding="utf8") as stream:
            json.dump(entry, stream, ensure_ascii=False)
    results = []
    for path in sorted(root.glob("*.meta.json")):
        item = json.loads(path.read_text())
        if data.get("kind", item["kind"]) != item["kind"]:
            continue
        blob = root / item["file"]
        if blob.parent != root or blob.is_symlink() or hashlib.sha256(blob.read_bytes()).hexdigest() != item["sha256"]:
            raise ValueError("Asset changed on disk")
        results.append(dict(item, path=str(blob)))
    return results


ACTIONS = {"assets": catalog}
