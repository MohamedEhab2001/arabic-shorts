"""Offline CC0 texture registry. Source links are recorded as provenance only."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import tempfile
from urllib.parse import urlsplit

_MANIFEST_LIMIT = 1024 * 1024
_TEXTURE_LIMIT = 64 * 1024 * 1024
_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp"}
_FIELDS = {"id", "file", "source", "license", "sha256"}


def _unique(pairs):
    result = {}
    for name, value in pairs:
        if name in result:
            raise ValueError(f"Duplicate manifest key: {name}")
        result[name] = value
    return result


def _local(path):
    path = Path(path).absolute()
    if any(p.is_symlink() for p in (path, *path.parents)):
        raise ValueError(f"Linked asset path: {path}")
    return path


def _read(path, limit):
    path = _local(path)
    if not path.is_file():
        raise ValueError(f"Missing regular file: {path}")
    flags = os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_BINARY", 0)
    with os.fdopen(os.open(path, flags), "rb") as stream:
        info = os.fstat(stream.fileno())
        if not stat.S_ISREG(info.st_mode) or not 0 < info.st_size <= limit:
            raise ValueError(f"Invalid file or size: {path}")
        data = stream.read(limit + 1)
        if len(data) != info.st_size:
            raise ValueError(f"File changed while reading: {path}")
        return data


def _texture_name(name):
    parts = name.split("/")
    if (not name.isprintable() or any(ch in name for ch in '\\:*?"<>|')
            or any(not p or p in (".", "..") or p.endswith((" ", ".")) for p in parts)
            or any(re.fullmatch(r"(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])",
                                p.split(".")[0], re.I) for p in parts)
            or Path(name).suffix.lower() not in _EXTENSIONS):
        raise ValueError(f"Unsafe or unsupported texture file: {name}")


def _source(value):
    if not value.isprintable() or any(ch.isspace() or ch == "\\" for ch in value):
        raise ValueError("Invalid source URL")
    u = urlsplit(value)
    if (u.scheme != "https" or not u.hostname or u.username is not None
            or u.password is not None or u.port not in (None, 443)
            or any(not re.fullmatch(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?", label)
                   for label in u.hostname.split("."))
            or not u.path.strip("/") or u.query or u.fragment):
        raise ValueError("Expected a public HTTPS source page without tokens")


def load_manifest(path):
    """Return a validated v1 manifest without opening any referenced texture."""
    data = json.loads(_read(path, _MANIFEST_LIMIT).decode("utf-8"), object_pairs_hook=_unique)
    if (not isinstance(data, dict) or set(data) != {"version", "textures"}
            or type(data["version"]) is not int or data["version"] != 1
            or not isinstance(data["textures"], list) or not data["textures"]):
        raise ValueError("Expected a version 1 texture manifest")
    seen = set()
    for row in data["textures"]:
        if (not isinstance(row, dict) or set(row) != _FIELDS
                or any(not isinstance(s, str) for s in row.values())):
            raise ValueError("Expected id, file, source, license and sha256 strings")
        name = row["id"]
        if not re.fullmatch("[a-z][a-z0-9_-]{0,63}", name) or name in seen:
            raise ValueError(f"Invalid or duplicate texture id: {name}")
        seen.add(name)
        if row["license"] != "CC0-1.0":
            raise ValueError(f"{name}: require CC0-1.0")
        if not re.fullmatch("[0-9a-f]{64}", row["sha256"]):
            raise ValueError(f"{name}: invalid sha256")
        _source(row["source"])
        _texture_name(row["file"])
    return data


def _verify(path, row):
    data = _read(path, _TEXTURE_LIMIT)
    if hashlib.sha256(data).hexdigest() != row["sha256"]:
        raise ValueError(f"{row['id']}: sha256 mismatch")
    ext = Path(row["file"]).suffix.lower()
    valid = {".png": data.startswith(b"\x89PNG\r\n\x1a\n"),
             ".webp": data[:4] == b"RIFF" and data[8:12] == b"WEBP"}
    if not valid.get(ext, data.startswith(b"\xff\xd8\xff")):
        raise ValueError(f"{row['id']}: image signature does not match extension")
    return data


def _registry(manifest, cache, importing):
    manifest, cache = _local(manifest), _local(cache)
    data = load_manifest(manifest)
    record = (json.dumps(data, sort_keys=True, ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8")
    if len(record) > _MANIFEST_LIMIT:
        raise ValueError("Canonical manifest exceeds size limit")
    lock = cache / ("manifest-" + hashlib.sha256(record).hexdigest() + ".json")
    paths = {}
    for row in data["textures"]:
        ext = Path(row["file"]).suffix.lower()
        paths[row["id"]] = cache / (row["sha256"] + (".jpg" if ext == ".jpeg" else ext))

    if not importing:
        if _read(lock, _MANIFEST_LIMIT) != record:
            raise ValueError("Cached provenance changed")
        for row in data["textures"]:
            _verify(paths[row["id"]], row)
        return paths

    cache.mkdir(parents=True, exist_ok=True)
    if lock.is_symlink() or (lock.exists() and _read(lock, _MANIFEST_LIMIT) != record):
        raise ValueError("Invalid cache manifest")
    # Stage a complete verified set before publishing any new files. Publish the
    # provenance record last. A concurrent import may only add identical blobs.
    with tempfile.TemporaryDirectory(dir=cache) as temp:
        staged = {}
        for row in data["textures"]:
            payload = _verify(manifest.parent / row["file"], row)
            target = _local(paths[row["id"]])
            if target.exists():
                _verify(target, row)
            elif target not in staged:
                (Path(temp) / target.name).write_bytes(payload)
                staged[target] = row
        for target, row in staged.items():
            try:
                os.link(Path(temp) / target.name, target)
            except FileExistsError:
                _verify(target, row)
        (Path(temp) / lock.name).write_bytes(record)
        try:
            os.link(Path(temp) / lock.name, lock)
        except FileExistsError:
            if _read(lock, _MANIFEST_LIMIT) != record:
                raise ValueError("Cached provenance changed")
    return paths


def import_assets(manifest, cache):
    """Verify all local sources and existing entries, then cache by digest."""
    return _registry(manifest, cache, True)


def verify_assets(manifest, cache):
    """Verify cached bytes and provenance offline, even after source removal."""
    return _registry(manifest, cache, False)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("import", "verify"))
    parser.add_argument("manifest", type=Path)
    parser.add_argument("cache", type=Path)
    args = parser.parse_args(argv)
    try:
        operation = import_assets if args.command == "import" else verify_assets
        paths = operation(args.manifest, args.cache)
    except (OSError, ValueError) as exc:
        parser.error(str(exc))
    print(json.dumps({key: str(path) for key, path in paths.items()}, sort_keys=True))


if __name__ == "__main__":
    main()
