from importlib import import_module
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from tools.whisper_words import align

maps = import_module("styles.animated-maps.pipeline")


class RasterTests(unittest.TestCase):
    def test_raster_is_opt_in(self):
        with TemporaryDirectory() as tmp, patch.object(maps, "ROOT", Path(tmp)):
            folder = Path(tmp)/"assets/geo"
            folder.mkdir(parents=True)
            (folder/"test.jpg").touch()
            tile = dict(file="test.jpg", bbox=[-100,0,100,200], credit="NASA")
            for look in ("terrain", "satellite"):
                scene = dict(view="map", mapLook=look, mapRaster=tile)
                ep = {"scenes":[scene, dict(view="map")]}
                maps.expand_maps(ep, {})
                self.assertEqual(scene["mapPalette"]["raster"], tile)
                self.assertIn("NASA", maps.credits(ep))
                self.assertNotIn("mapPalette", ep["scenes"][1])
                for bad in (dict(file="../test.jpg"), dict(bbox=[2,0,1,3]), dict(credit="")):
                    with self.assertRaises(ValueError):
                        maps.expand_maps({"scenes":[{**scene, "mapRaster":{**tile, **bad}}]}, {})

    def test_whisper_alignment(self):
        data = {"segments":[{"words":[dict(word=" مَرّاكش",start=0,end=.9)]}]}
        self.assertEqual(align(["مراكش؟"], data), [[0,.9]])
        with self.assertRaises(ValueError):
            align(["الرباط"], data)
