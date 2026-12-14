import argparse
import contextlib
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from PIL import Image

from tools import channels, media


class Media(unittest.TestCase):
    def test_offline_catalog(self):
        for key, item in media.catalog().items():
            self.assertTrue((media.ROOT / item["path"]).is_file(), key)
        for word, key in (("واتساب", "logo:whatsapp"), ("مصر", "flag:eg"),
                          ("TikTok", "logo:tiktok"), ("Kuwait", "flag:kw")):
            args = argparse.Namespace(action="search", query=word, limit=1, kind=None)
            self.assertEqual(media.run(args)[0]["id"], key)

    def test_detect_and_suppress(self):
        profile = {"channel": "demo", "identity": {"auto_logos": ["logo:whatsapp"]}}
        scenes = [{"say": {"egy": "وواتساب كسب!"}}, {"headline": "واتساب", "media": []},
                  {"say": {"egy": "مهما حصل"}}, {"media": ["flag:eg"]}]
        media.prepare(scenes, profile)
        self.assertEqual(scenes[0]["media"][0]["id"], "logo:whatsapp")
        self.assertFalse(scenes[1]["media"])
        self.assertNotIn("media", scenes[2])
        timeline = {"scenes": scenes}
        media.attach(timeline, profile)
        self.assertEqual(set(timeline["media"]), {"logo:whatsapp", "flag:eg"})
        self.assertNotIn("auto_logos", timeline["identity"])

    def test_bad_assets_stop_before_voice(self):
        profile = {"channel": "demo", "identity": {"presenter": "guide"}}
        for spec in (["logo:bad-id"], ["local:../escape"], [{"id":"flag:eg", "size": -1}],
                     ["flag:eg", "logo:tiktok"], [{"id": "flag:eg", "at": "left"}]):
            with self.subTest(spec=spec), self.assertRaises(ValueError):
                media.prepare([{"media":spec}], profile)
        with self.assertRaises(ValueError):
            channels.resolve({"settings":{"identity":{"presenter":"missing"}}})

    def test_scoped_artwork(self):
        with tempfile.TemporaryDirectory() as temp, patch.object(media, "ROOT", Path(temp)):
            folder = Path(temp) / "channels" / "example"
            folder.mkdir(parents=True)
            (folder / "channel.json").write_text("{}")
            source = Path(temp) / "badge.png"
            Image.new("RGB", (16,16), "red").save(source)
            args = argparse.Namespace(action="add", id="local:badge", file=source, channel="example")
            self.assertIn("channels/example/media", media.run(args)["path"])
            with self.assertRaises(FileExistsError):
                media.run(args)
            with self.assertRaises(ValueError):
                media.asset(args.id, "another")

    def test_update_keeps_voices_and_rejects_invalid_edits(self):
        with tempfile.TemporaryDirectory() as temp, patch.object(channels, "ROOT", Path(temp)), \
                contextlib.redirect_stdout(io.StringIO()):
            path = Path(temp) / "channels" / "demo" / "channel.json"
            path.parent.mkdir(parents=True)
            old = {"brand": {"name":"demo"}, "voices":{"egy":{"provider":"gemini"}}}
            path.write_text(json.dumps(old))
            args = argparse.Namespace(action="set", slug="demo", presenter="bot")
            channels.run(args)
            saved = json.loads(path.read_text())
            self.assertEqual(saved["voices"], old["voices"])
            self.assertEqual(saved["identity"]["presenter"], "bot")
            args.accent = "bad"
            with self.assertRaises(ValueError):
                channels.run(args)
            self.assertEqual(json.loads(path.read_text()), saved)
