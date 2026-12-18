import subprocess
import unittest


class StairMotion(unittest.TestCase):
    def test_descent_support_and_knee_recovery(self):
        subprocess.run(['node', 'tests/stair-motion.mjs'], check=True, timeout=30)
