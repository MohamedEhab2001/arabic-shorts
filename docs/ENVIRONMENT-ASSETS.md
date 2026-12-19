# Offline environment textures

Use this registry to pin the texture bytes and source information for a reproducible environment. It runs with the Python standard library. Import and verification both run offline. The registry never visits the source URL, downloads files or executes asset content.

## Prepare the source files

Save each texture locally. Review the source page and confirm the author released that asset under CC0 1.0. Keep the reviewed manifest with the project. The registry checks the license declaration and the file digest. It cannot authenticate the contributor or independently establish the license.

Put a UTF-8 JSON manifest beside the source directory. In this example, replace the sample source page and digest with the reviewed values for your own file.

```json
{
  "version": 1,
  "textures": [
    {
      "id": "cedar_color",
      "file": "maps/cedar.png",
      "source": "https://textures.example/materials/cedar",
      "license": "CC0-1.0",
      "sha256": "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
    }
  ]
}
```

Use a trusted checksum from the publisher when available. To calculate the digest of a reviewed local file, run this command from the project containing the manifest.

```sh
python3 -c 'import hashlib, pathlib; print(hashlib.sha256(pathlib.Path("maps/cedar.png").read_bytes()).hexdigest())'
```

Each texture needs a unique ID of up to 64 lowercase ASCII letters, digits, underscores or hyphens, starting with a letter. Use one entry per map. Give color, normal and roughness maps distinct IDs. Include the exact source page as an HTTPS URL without credentials, query strings or fragments. Keep the 64 hexadecimal SHA-256 digits lowercase. The only accepted license value is `CC0-1.0`.

Texture files must sit inside the manifest directory tree. Use relative paths with forward slashes. Symlinks, parent traversal and absolute texture paths are rejected. The supported extensions are `.png`, `.jpg`, `.jpeg` and `.webp`. The importer checks file signatures. A separate image decoder must still validate image contents before rendering. Each texture is limited to 64 MiB and the manifest to 1 MiB.

## Populate and verify a cache

From the engine root, replace the two paths with your manifest and cache paths.

```sh
python3 -m tools.environment.assets import project/textures.json project/texture-cache
python3 -m tools.environment.assets verify project/textures.json project/texture-cache
```

Both commands print a JSON object mapping texture IDs to verified local file paths. A failure exits with a nonzero code. Use those paths for material binding. These commands leave the environment and material assignments unchanged.

Import verifies each source against its declared hash, checks existing blobs and stages new files. It publishes the manifest record last. The cache uses hard links for atomic publication within the same directory and needs a filesystem that supports them. Repeated imports share identical blobs. Each reviewed set has a separate `manifest-<digest>.json` record beside its blobs.

Verification checks the canonical manifest record and rehashes each cached texture without reading the original images. This works after the original source directory has moved. Keep a trusted copy of the reviewed manifest outside the cache. An attacker able to replace both the trusted manifest and the cache could substitute new files.

A changed source, corrupt blob or altered provenance record stops verification. Restore a trusted backup or inspect the original files and import them into a fresh cache. For a deliberate texture change, review the new file, update its source and checksum, and import that manifest as a new set.

## Use from Python

```python
from tools.environment.assets import import_assets, verify_assets

manifest = "project/textures.json"
cache = "project/texture-cache"
import_assets(manifest, cache)
maps = verify_assets(manifest, cache)
cedar_path = maps["cedar_color"]
```

Both functions return a dictionary of `pathlib.Path` values. Handle `ValueError` and `OSError` at the caller boundary. To inspect the schema and provenance alone, call `load_manifest(path)`.
