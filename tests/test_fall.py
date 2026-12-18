import subprocess
import unittest


class Fall(unittest.TestCase):
    def test_support_and_recovery(self):
        subprocess.run(['node', 'tests/fall.mjs'], check=True, timeout=30)
