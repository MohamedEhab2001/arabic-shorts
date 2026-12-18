"""The optional Blender tool must keep ordinary users free of bpy imports."""
from pathlib import Path
import unittest

from tools.lookdev.spec import LIGHTS, read_look, validate

EXAMPLE = Path(__file__).resolve().parents[1] / "tools/lookdev/example.json"


class LookSpec(unittest.TestCase):
    def test_shape(self):
        doc = read_look(EXAMPLE)
        for name in doc:
            with self.subTest(missing=name), self.assertRaises(ValueError):
                validate({key: value for key, value in doc.items() if key != name})
        with self.assertRaises(ValueError):
            validate({**doc, "extra": 1})
        with self.assertRaises(ValueError):
            validate({**doc, "version": True})

    def test_physical_ranges(self):
        for name in LIGHTS:
            for field, value in (("energy", float("inf")), ("angleDegrees", -1),
                                 ("color", [0, True, 0]), ("color", [-.1, 0, .5]),
                                 ("direction", [0, 0, 0]), ("direction", [0, 0])):
                doc = read_look(EXAMPLE)
                doc[name][field] = value
                with self.subTest(name=name, field=field, value=value), self.assertRaises(ValueError):
                    validate(doc)
        for section, key, value in (("fog", "density", float("nan")),
                                    ("fog", "size", [0, 1, 1]),
                                    ("grade", "exposure", 11),
                                    ("grade", "transform", "unknown")):
            doc = read_look(EXAMPLE)
            doc[section][key] = value
            with self.subTest(key=key), self.assertRaises(ValueError):
                validate(doc)


class ReliefTests(unittest.TestCase):
    def test_allowlist(self):
        from tools.product import files
        entries = set(files())
        for name in ('bench.py', 'spec.py', 'depth.py', 'relief.py', 'example.json'):
            self.assertIn('tools/lookdev/' + name, entries)

    def test_layer_depth(self):
        from importlib.util import find_spec
        if find_spec('scipy') is None:
            self.skipTest('Optional SciPy')
        from tools.lookdev.depth import depth_field
        from PIL import Image
        import tempfile
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / 'a.png'
            Image.new('RGBA', (32, 32), 'white').save(p)
            layer = (p, .01, .3)
            a = depth_field([layer], .001)
            self.assertEqual(a.shape, (32, 32))
            self.assertGreater(a[16, 16], a[0, 0])
            with self.assertRaises(ValueError):
                depth_field([layer], float('nan'))
            with self.assertRaises(ValueError):
                depth_field([], .001)
