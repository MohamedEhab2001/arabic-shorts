from pathlib import Path
import subprocess
import unittest


class ShotMotion(unittest.TestCase):
    def test_sampled_poses_contacts_and_dialogue(self):
        root = Path(__file__).resolve().parents[1]
        subprocess.run(["node", "tests/shot_motion.mjs"], cwd=root, check=True)
