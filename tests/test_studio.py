import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from tools import channels, studio


class Studio(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name).resolve()
        mock = patch.object(channels, "ROOT", self.root)
        mock.start()
        self.addCleanup(mock.stop)
        for key in ("one", "two"):
            home = self.root / "channels" / key
            home.mkdir(parents=True)
            (home / "channel.json").write_text("{}")
        self.home = studio.scope("one")
        self.actions = studio.handlers()
        self.profile = dict(audience="builders", promise="show the cause",
                            pillars=["optics"], exclusions=["gossip"])

    def call(self, action, **data):
        return self.actions[action](self.home, data)

    def test_profile_isolation(self):
        self.assertEqual(self.call("configure", **self.profile)["revision"], 1)
        self.assertEqual(self.actions["profile"](studio.scope("two"))["revision"], 0)
        with self.assertRaises(ValueError):
            self.call("configure", **self.profile)
        with self.assertRaises(ValueError):
            studio.scope("../one")
        self.assertEqual(self.call("profile")["audience"], "builders")

    def test_snapshots(self):
        row = dict(platform="video", post="a", published=0, observed=21610,
                   metrics={"views": 900, "percent": 120, "shares": None})
        self.assertEqual(self.call("ingest", rows=[row, row])["inserted"], 1)
        with self.assertRaises(ValueError):
            self.call("ingest", rows=[dict(row, post="b"), dict(row, metrics={"views": 2})])
        history = self.call("windows", platform="video")
        self.assertEqual(list(history), ["a"])
        self.assertIsNone(history["a"]["1"])
        self.assertEqual(history["a"]["6"]["metrics"]["views"], 900)
        self.assertFalse(self.call("windows", platform="other"))
