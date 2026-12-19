import base64
import contextlib
import hashlib
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from tools.environment import assets


# A complete one-pixel PNG, created locally in a temporary fixture.
PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk"
    "+A8AAQUBAScY42YAAAAASUVORK5CYII=")
SHA = hashlib.sha256(PNG).hexdigest()


class EnvironmentAssets(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name).resolve()
        self.manifest = self.root / "textures.json"
        self.cache = self.root / "cache"
        self.texture = self.root / "maps" / "خشب.png"
        self.texture.parent.mkdir()
        self.texture.write_bytes(PNG)
        self.row = {"id": "cedar", "file": "maps/خشب.png", "license": "CC0-1.0",
                    "source": "https://textures.example/materials/cedar", "sha256": SHA}
        self.write(self.row)

    def write(self, *entries):
        self.manifest.write_text(json.dumps({"version": 1, "textures": entries},
                                            ensure_ascii=False), encoding="utf-8")

    def test_offline_import_then_verify_without_sources(self):
        self.write(self.row, dict(self.row, id="beam"))
        with patch("socket.create_connection", side_effect=AssertionError("unexpected network")):
            paths = assets.import_assets(self.manifest, self.cache)
            self.assertEqual(paths, assets.import_assets(self.manifest, self.cache))
            self.assertEqual(paths["cedar"], paths["beam"])
            self.assertEqual(paths["cedar"].name, SHA + ".png")
            self.assertEqual(paths["cedar"].read_bytes(), PNG)
            self.assertEqual(len(list(self.cache.glob("*.png"))), 1)
            lock, = self.cache.glob("manifest-*.json")
            self.assertEqual(assets.load_manifest(lock), assets.load_manifest(self.manifest))
            self.texture.unlink()
            self.assertEqual(paths, assets.verify_assets(self.manifest, self.cache))
            self.assertEqual(paths, assets.verify_assets(lock, self.cache))

    def test_invalid_schema_source_and_license(self):
        for field, cases in {
            "id": ["", "../x", "wood metal", "stone.html", 123],
            "sha256": ["", "1" * 63, "g" * 64, SHA.upper()],
            "license": ["", "CC-BY-4.0", "unknown", "CC0"],
            "source": ["", "http://example.org/a", "file:///tmp/a", "https://host",
                       "https://user:password@example.org/a", "https://x/a?token=a",
                       "https://x/a\nb", "javascript:alert(1)"],
        }.items():
            for bad in cases:
                with self.subTest(field=field, bad=bad), self.assertRaises(ValueError):
                    self.write(dict(self.row, **{field: bad}))
                    assets.import_assets(self.manifest, self.cache)
        for entries in [[], [self.row, self.row], [dict(self.row, cmd="run")], [None]]:
            self.write(*entries)
            with self.assertRaises(ValueError):
                assets.load_manifest(self.manifest)
        self.manifest.write_text('{"version":1,"version":1,"textures":[]}', encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "Duplicate manifest key"):
            assets.load_manifest(self.manifest)
        self.assertFalse(self.cache.exists())

    def test_reject_paths_and_remote_files(self):
        for name in ["../escape.png", "/tmp/a.png", "nested/../../escape.png", "C:/assets/a.png",
                     "remote\\asset.png", "https://example.org/file.png", "a.svg", "x/./a.png",
                     "x//a.png", "x\x00.png", "x.py"]:
            with self.subTest(name=name), self.assertRaises(ValueError):
                self.write(dict(self.row, file=name))
                assets.import_assets(self.manifest, self.cache)

    def test_reject_linked_sources_cache_and_blobs(self):
        alias = self.root / "alias"
        try:
            alias.symlink_to(self.texture.parent, target_is_directory=True)
        except (OSError, NotImplementedError):
            self.skipTest("Symlinks unavailable")
        self.write(dict(self.row, file="alias/" + self.texture.name))
        with self.assertRaises(ValueError):
            assets.import_assets(self.manifest, self.cache)
        self.write(self.row)
        with self.assertRaises(ValueError):
            assets.import_assets(self.manifest, alias / "store")
        paths = assets.import_assets(self.manifest, self.cache)
        paths["cedar"].unlink()
        paths["cedar"].symlink_to(self.texture)
        for operation in [assets.verify_assets, assets.import_assets]:
            with self.assertRaises(ValueError):
                operation(self.manifest, self.cache)
        self.assertEqual(self.texture.read_bytes(), PNG)

    def test_preflight_whole_manifest_and_magic(self):
        self.write(self.row, dict(self.row, id="broken", sha256="0"*64))
        with self.assertRaisesRegex(ValueError, "sha256 mismatch"):
            assets.import_assets(self.manifest, self.cache)
        self.assertEqual(list(self.cache.iterdir()), [])
        self.texture.write_bytes(b"wrong type")
        self.write(dict(self.row, sha256=hashlib.sha256(b"wrong type").hexdigest()))
        with self.assertRaisesRegex(ValueError, "signature"):
            assets.import_assets(self.manifest, self.cache)
        with patch.object(assets, "_TEXTURE_LIMIT", 2), self.assertRaises(ValueError):
            assets.import_assets(self.manifest, self.cache)

    def test_reject_cache_and_provenance_tampering(self):
        with self.assertRaises(ValueError):
            assets.verify_assets(self.manifest, self.cache)
        self.assertFalse(self.cache.exists())
        paths = assets.import_assets(self.manifest, self.cache)
        self.write(dict(self.row, source="https://example.com/other-page"))
        with self.assertRaises(ValueError):
            assets.verify_assets(self.manifest, self.cache)
        self.write(self.row)
        paths["cedar"].write_bytes(PNG + b"!")
        for operation in [assets.verify_assets, assets.import_assets]:
            with self.assertRaisesRegex(ValueError, "sha256 mismatch"):
                operation(self.manifest, self.cache)
        paths["cedar"].write_bytes(PNG)
        lock, = self.cache.glob("manifest-*.json")
        lock.write_text("{}", encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "provenance"):
            assets.verify_assets(self.manifest, self.cache)

    def test_cli(self):
        for action in ["import", "verify"]:
            out = io.StringIO()
            with contextlib.redirect_stdout(out):
                assets.main([action, str(self.manifest), str(self.cache)])
            self.assertEqual(json.loads(out.getvalue()), {"cedar": str(self.cache / (SHA + ".png"))})
        self.texture.unlink()
        with contextlib.redirect_stderr(io.StringIO()), self.assertRaises(SystemExit) as error:
            assets.main(["import", str(self.manifest), str(self.cache)])
        self.assertEqual(error.exception.code, 2)
