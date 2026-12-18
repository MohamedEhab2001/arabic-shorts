import subprocess
import unittest
from tools.shot.rig import example, validate


class Mesh(unittest.TestCase):
    def test_geometry(self):
        subprocess.run(['node', 'tests/mesh.mjs'], check=True, timeout=60)

    def test_textures(self):
        subprocess.run(['node', 'tests/texture.mjs'], check=True, timeout=60)

    def test_profile(self):
        model = example()
        validate(model)
        style = model['appearance']['style']
        style.update(deform=True, fabric={'arm': [26, 18, 16], 'cuff': '#ba8032'})
        validate(model)
        for invalid in [{'arm': [1, 2]}, {'leg': [3, -1, 7]}, {'sleeve': 3},
                        {'unit': 0}, {'blend': 0}, {'trim': 'url(remote)'}]:
            style.update(fabric=invalid)
            with self.assertRaises(ValueError):
                validate(model)

    def test_export_png(self):
        import tempfile
        import json
        from pathlib import Path
        from PIL import Image, ImageDraw
        from tools.shot.rig import create, read
        from tools.shot.mesh import export
        with tempfile.TemporaryDirectory() as d:
            base = Path(d)
            f = base/'actor'
            b = example()
            b['views']['front']['layers'] = {'head': dict(color='assets/a.png', line='assets/b.png',
                                                           width=86, pivot=[22, 20])}
            create(f, b)
            art = Image.new('RGBA', (44, 40))
            ImageDraw.Draw(art).ellipse((3, 1, 40, 38), outline='black')
            art.save(f/'assets/b.png')
            ImageDraw.Draw(art).ellipse((3, 1, 40, 38), fill='red')
            art.save(f/'assets/a.png')
            bundle = read(f)
            result = export(bundle, base/'guides')
            self.assertEqual(result['surfaces'], 3)
            with Image.open(base/'guides/front-head.normal.png') as n:
                self.assertEqual(n.getpixel((0, 0))[3], 0)
                self.assertEqual(n.getpixel((22, 20))[3], 255)
            mesh = json.loads((base/'guides/front-head.json').read_text())
            self.assertGreater(len(mesh['triangles']), 10)
            self.assertEqual(len(mesh['vertices']),len(mesh['normals']))
            with self.assertRaises(ValueError):
                export(bundle, base/'guides')
