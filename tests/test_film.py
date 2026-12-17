from pathlib import Path
import subprocess
import unittest


class FilmTests(unittest.TestCase):
    def test_film_modules(self):
        subprocess.run(["node", "--test", "tests/film/film.test.mjs"],
                       cwd=Path(__file__).resolve().parents[1], check=True)

    def test_product_contains_controls_without_external_project(self):
        from tools.product import files
        package = set(files())
        for name in ("acting", "bake-cache", "containers", "curves", "extract",
                     "film", "hand", "performance-face", "poses", "prop-pass",
                     "shots", "spaces"):
            self.assertIn(f"sdk/{name}.mjs", package)
        self.assertIn("tools/prop_pass.py", package)
        self.assertFalse(any(path.startswith(("extensions/", "channels/")) for path in package))
