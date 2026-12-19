import subprocess
import unittest
from pathlib import Path


class SetLibrary(unittest.TestCase):
    def test_build_load_and_reuse(self):
        subprocess.run(['node', 'tests/set-library.mjs'], check=True, timeout=120,
                       cwd=Path(__file__).resolve().parents[1])
