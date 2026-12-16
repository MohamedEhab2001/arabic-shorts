import copy
import json
from importlib import import_module
from pathlib import Path
import tempfile
import unittest

from tools import channels, components, cues, product

maps = import_module("styles.animated-maps.pipeline")


class MapAssets(unittest.TestCase):
    def setUp(self):
        self.scene = dict(id="city", say={"egy": "دي الرِّياض؟"}, elements=[],
                          **maps.capabilities()["example"])

    def test_compiled_with_existing_loader(self):
        with tempfile.TemporaryDirectory() as d:
            ep = dict(id="demo", variants={"egy": {}}, scenes=[self.scene])
            path = Path(d) / "episode.json"
            path.write_text(json.dumps(ep))
            sc = channels.load(path.parent)["scenes"][0]
            self.assertEqual([32.4, 18], [k["width"] for k in sc["camera"]])
            self.assertEqual([e["type"] for e in sc["elements"]], ["highlight", "pin"])
            self.assertEqual(sc["mapPalette"], maps.looks()["night"])
            drawn = cues.apply(sc, "egy", [.15, .75], 3)
            self.assertEqual([e["in"] for e in drawn], [.25, .25])
            self.assertNotIn("in", sc["elements"][0])
            with self.assertRaisesRegex(ValueError, "animated-maps"):
                channels.load(path.parent, "demo")

    def test_legacy_and_overrides(self):
        ep = {"scenes": [{"view":"map"}, {"view":"scene"}]}
        original = copy.deepcopy(ep)
        maps.expand_maps(ep, {})
        self.assertEqual(original, ep)
        ep["scenes"].append({"view":"map", "mapLook":"classic"})
        maps.expand_maps(ep, {"mapLook":"paper"})
        self.assertEqual(ep["scenes"][0]["mapPalette"], maps.looks()["paper"])
        self.assertNotIn("mapPalette", ep["scenes"][1])
        self.assertNotIn("mapPalette", ep["scenes"][2])
        self.assertIn("styles/animated-maps/looks.json", list(product.files()))
        self.assertIn("tools/cues.py", list(product.files()))

    def test_reject_mistakes(self):
        for change in (dict(at=[24.7136, 46.6753]), dict(at=[500, 0]), dict(country="ZZZ"),
                       dict(move="spin"), dict(width=-1), dict(label="<img>")):
            sc = copy.deepcopy(self.scene)
            sc["mapFocus"].update(change)
            with self.subTest(change=change), self.assertRaises(ValueError):
                maps.expand_maps({"scenes":[sc]}, {})

    def test_shared_cues(self):
        item = dict(type="component", name="marker.pulse", props={}, onWord="دي")
        sc = dict(self.scene, elements=[components.compile_layer(item)])
        self.assertEqual(cues.apply(sc, "egy", [.2, 1], 2)[0]["in"], .1)
        with self.assertRaises(ValueError):
            components.compile_layer({**item, "in": .25})
        for text in ["فين؟", "دي دي"]:
            with self.assertRaises(ValueError):
                cues.index(dict(sc, caption={"egy":text}), "egy", "دي")
