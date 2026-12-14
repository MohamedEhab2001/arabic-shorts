import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
import zipfile

from tools import channels, components, extensions as ext, media, product, start, workspace


class LocalCopy(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        root = Path(tmp.name)
        for name in ("styles","sdk","assets"):
            (root/name).symlink_to(channels.ROOT/name)
        redirect = patch.object(channels, "ROOT", root)
        redirect.start()
        self.addCleanup(redirect.stop)

    def test_registry_and_scope(self):
        ext.create("character","cube-eye",None)
        self.assertIn("cube-eye",media.hosts())
        self.assertIn("character",start.features("clean-illustration","cube-eye"))
        ext.create("component","glow",None)
        self.assertIn("component:ext.glow",start.features("clean-illustration","none"))
        spec = components.compile_layer(dict(type="component", name="ext.glow", props={}))
        self.assertEqual(spec["props"]["size"],240)
        self.assertEqual(ext.selected({"style":"ink-pop"},[{"elements":[]}]),[])
        with self.assertRaises(ValueError):
            ext.create("character","cube-eye",None)
        for bad in ("../escape","guide","ink-pop","a/b"):
            with self.assertRaises(ValueError):
                ext.create("character",bad,None)
        p = ext.folder("glow")/"index.mjs"
        p.write_text("export function draw( {")
        with self.assertRaises(ValueError):
            ext.validate("glow")
        self.assertIn("cube-eye",media.hosts())

    def test_backup_and_reversible_restore(self):
        ext.create("animation","orbit",None)
        p = ext.folder("orbit")/"index.mjs"
        original = p.read_bytes()
        saved = workspace.snapshot("extensions","orbit")["backup"]
        p.write_text("broken")
        undo = workspace.snapshot("extensions","orbit",saved)["backup"]
        self.assertEqual(p.read_bytes(),original)
        workspace.snapshot("extensions","orbit",undo)
        self.assertEqual(p.read_text(),"broken")
        with self.assertRaises(ValueError):
            workspace.snapshot("extensions","orbit","../bad")
        (p.parent/"link").symlink_to(p)
        with self.assertRaises(ValueError):
            workspace.snapshot("extensions","orbit")

    def test_styles_are_browser_only(self):
        ext.create("style","my-style",None)
        self.assertIn("my-style",ext.styles())
        self.assertTrue(ext.validate("my-style"))
        path = ext.folder("my-style")/"style.json"
        path.write_text('{"api":1,"pipeline":true}')
        with self.assertRaises(ValueError):
            ext.style_dir("my-style")


class Product(unittest.TestCase):
    def test_export_is_allowlisted_and_boots(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for name in product.files():
                (root/name).parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(channels.ROOT/name, root/name)
            for name in (".env","channels/private/channel.json","extensions/test/extension.json",
                         "tools/private.py","out/log",".snapshots/channels/demo/data","assets/photos/private.jpg"):
                (root/name).parent.mkdir(parents=True,exist_ok=True)
                (root/name).write_text("SECRET_FIXTURE")
            with patch.object(channels,"ROOT",root):
                archive = product.export()["archive"]
                with zipfile.ZipFile(archive) as z:
                    for n in z.namelist():
                        self.assertNotIn(b"SECRET_FIXTURE",z.read(n))
                        self.assertNotIn(b"men-gowwa",z.read(n))
                        self.assertNotIn(b"map-and-story",z.read(n))
                    z.extractall(root/"customer")
                result = subprocess.check_output([sys.executable,"shorts.py"],cwd=root/"customer")
                self.assertEqual(json.loads(result)["current"],"mode")
                for name in ("channels","extensions"):
                    self.assertFalse(list((root/"customer"/name).iterdir()))
                (root/"tools/media.py").unlink()
                (root/"tools/media.py").symlink_to(root/".env")
                with self.assertRaises(ValueError):
                    product.export()
