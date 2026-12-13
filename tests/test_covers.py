import unittest
from tempfile import TemporaryDirectory
from pathlib import Path

from tools import covers


class CoverTests(unittest.TestCase):
    def test_optional_and_invalid_art(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            self.assertIsNone(covers.render(root, {}, root, "legacy"))
            for lines in ([], ["a", " "], ["a", "b\nc"], "ab"):
                with self.assertRaisesRegex(ValueError, "cover.lines"):
                    covers.render(root, {"cover": {"lines": lines}}, root, "bad")
            with self.assertRaisesRegex(ValueError, "cover.webp"):
                covers.render(root, {"cover": {"lines": ["a", "b"]}}, root, "missing")
