import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import numpy as np
import shorts
from tools import channels, elevenlabs, publisher

DEMO = shorts.ROOT / "channels/demo/examples/intro"


class Profiles(unittest.TestCase):
    def test_every_existing_episode_defaults_to_original(self):
        for path in (shorts.ROOT / "episodes").glob("*/episode.json"):
            with self.subTest(path=path):
                _, ep = shorts.load_episode(path.parent)
                self.assertEqual(ep, shorts.load_episode(path.parent, "map-and-story")[1])
                config = channels.settings(ep)
                self.assertEqual(config["style"], "animated-maps")
                self.assertEqual(config["brand"]["name"], "خريطة وحكاية")
                self.assertEqual(config["voices"]["egy"]["speed"], 1.2)
                self.assertIn("Natural Earth", shorts.description(ep))
                self.assertEqual(shorts.render_paths(ep, "egy", False)[0], shorts.ROOT / "out" / ep["id"])

    def test_precedence_and_isolation(self):
        ep = {"channel": "demo", "settings": {"brand": {"name": "Custom"}, "fps": 60}}
        custom = channels.settings(ep)
        self.assertEqual(custom["brand"], {"name": "Custom", "accent": "#44ffba"})
        self.assertEqual(custom["fps"], 60)
        self.assertEqual(channels.resolve(ep, "map-and-story")["style"], "animated-maps")
        _, original = shorts.load_episode(DEMO)
        self.assertEqual(channels.settings(original)["fps"], 24)
        self.assertNotIn("Natural Earth", shorts.description(original))
        self.assertEqual(shorts.render_paths(original, "egy", False)[0],
                         shorts.ROOT / "out/_channels/demo/intro")
        self.assertIsNone(channels.pipeline(original))

    def test_invalid_before_voice(self):
        for settings in ({"style": "../escape"}, {"style": "missing"}, {"fps": 0},
                         {"voices": {"egy": {"speed": 0}}}, {"brand": {"accent": "oops"}}):
            with self.assertRaises(ValueError):
                channels.resolve({"settings": settings})
        with self.assertRaises(ValueError):
            channels.resolve({}, "../other")

    def test_custom_voice_and_cache(self):
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, clear=True), \
                patch.object(elevenlabs, "request", return_value=b"audio") as request, \
                patch.object(elevenlabs, "decode", return_value=np.ones(100)):
            for voice in ("speaker1", "speaker2", "speaker1"):
                elevenlabs.generate(["test"], tmp, 48000, {"id": voice, "model": "another"})
            self.assertEqual(request.call_count, 2)
            self.assertIn("speaker2?", request.call_args.args[0])
            self.assertEqual(request.call_args.args[1]["model_id"], "another")

    def test_scoped_ledger_and_no_credential_fallback(self):
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, {"FB_PAGE_ID": "12"}, clear=True):
            root = Path(tmp)
            old = publisher.journal_path(root, "map-and-story")
            self.assertEqual(old, root / ".publisher.sqlite3")
            self.assertNotEqual(old, publisher.journal_path(root, "demo"))
            _, ep = shorts.load_episode(DEMO)
            with patch.object(publisher, "inspect_video", return_value={}):
                plan = publisher.prepare(ep, "egy", root / "a.mp4", shorts.description(ep))
            self.assertEqual(plan["channel"], "demo")
            self.assertIsNone(plan["destinations"]["facebook"]["account"])
            self.assertEqual(publisher.credentials("demo", "facebook"), ["DEMO_FB_PAGE_ID", "DEMO_FB_PAGE_TOKEN"])
