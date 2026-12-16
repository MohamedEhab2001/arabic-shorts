import json
import subprocess
import unittest

from tools import product
from tools.studio.director import preflight, visuals


class SimulationTests(unittest.TestCase):
    def test_physical_invariants(self):
        subprocess.run(["node","tests/simulation.mjs"], check=True)

    def test_opt_in(self):
        old = visuals(None, dict(line="A",simulation={"bodies":[]}), 3)
        self.assertEqual(old["mode"], "physics")
        scene = visuals(None, dict(line="B",simulation={"kind":"orbit"}), 3)
        self.assertEqual(scene["mode"], "simulation")
        preflight([dict(scene,id="rings")],[dict(start=0,end=3)])
        with self.assertRaisesRegex(ValueError, "bad"):
            preflight([dict(scene,id="bad",simulation=dict(kind="unknown"))],[dict(start=0,end=3)])

    def test_export(self):
        files=set(product.files())
        self.assertIn("assets/geo/countries50.geojson", files)
        for filename in ["contract","art","math","planet","flight","flood","renderer"]:
            self.assertIn(f"styles/simulation/{filename}.mjs",files)
        spec=json.loads(product.package_file("styles/simulation/starter.json"))
        self.assertEqual(spec["scenes"][0]["simulation"]["kind"],"flight")
