"""Exercise the public painter, including the final arm and hand composite."""
import subprocess
import unittest


class HandPixels(unittest.TestCase):
    def test_composited_hand(self):
        subprocess.run(['node', 'tests/hand-pixels.mjs'], check=True, timeout=60)
