from pathlib import Path
import subprocess
import unittest
from tools import product


class Kinematics(unittest.TestCase):
    def test_portable_profiles_and_contacts(self):
        root = Path(__file__).resolve().parents[1]
        subprocess.run(["node", "tests/kinematics.mjs"], cwd=root, check=True)
        public = set(product.files())
        for file in (root / "sdk/kinematics").glob("*.mjs"):
            self.assertIn(file.relative_to(root).as_posix(), public)
