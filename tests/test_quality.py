import subprocess
import unittest
from pathlib import Path


class ProductionChecks(unittest.TestCase):
    def test_quality(self):
        subprocess.run(['node','tests/quality.mjs'],check=True,cwd=Path(__file__).resolve().parents[1])
