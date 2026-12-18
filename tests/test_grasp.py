from pathlib import Path
import subprocess
import unittest


class Grasp(unittest.TestCase):
    def test_grip_transitions_and_elbow_motion(self):
        root = Path(__file__).resolve().parents[1]
        subprocess.run(["node", "tests/grasp.mjs"], cwd=root, check=True)
