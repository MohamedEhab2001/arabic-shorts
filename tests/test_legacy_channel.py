"""Compatibility checks captured against 022e89f without TTS or network."""
import hashlib
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import shorts


class ExistingChannel(unittest.TestCase):
    def test_cairo_contract(self):
        folder, ep = shorts.load_episode(shorts.ROOT / "episodes/cairo-name")
        out, work, stem = shorts.render_paths(ep, "egy", False)
        self.assertEqual(out, shorts.ROOT / "out/cairo-name")
        self.assertEqual(work, out / "work_egy")
        self.assertEqual(stem, "cairo-name_egy")
        self.assertEqual(hashlib.sha256(shorts.description(ep).encode()).hexdigest(), "22f7e49aedecde8a995bd68858306d6ebe33bc90f3f090e4aeca897e85ae9938")
        with tempfile.TemporaryDirectory() as tmp, patch.object(shorts, "ROOT", Path(tmp)), \
                patch.object(shorts.subprocess, "run", return_value=shorts.subprocess.CompletedProcess([], 0)):
            shorts.build_variant(folder, ep, "egy", True, "unused", 30, stills="1")
            _, work, _ = shorts.render_paths(ep, "egy", True)
            tl = json.loads((work.parent / "preview_work_egy_placeholder/timeline.json").read_text())
        self.assertEqual(tl["duration"], 35.15)
        self.assertEqual(tl["scenes"][0]["elements"][-1]["text"], "حكاية رقم 9")
        self.assertEqual(tl["scenes"][-1]["elements"][-1]["text"], ep["series"]["next"])
        self.assertEqual(tl["animation"], (folder / "animation.mjs").read_text())
