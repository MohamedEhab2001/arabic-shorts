import io
import os
from pathlib import Path
import sqlite3
import tempfile
import unittest
from unittest.mock import patch

from tools import publisher as p


class Social(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        folder = Path(temp.name)
        self.path = folder / "a.mp4"
        self.path.write_bytes(b"fixture")
        self.db = p.ledger(folder / "test.sqlite3")
        self.addCleanup(self.db.close)
        env = patch.dict(os.environ, {"FB_PAGE_ID": "12", "FB_PAGE_TOKEN": "test",
                         "IG_USER_ID": "33", "IG_PAGE_TOKEN": "test",
                         "IG_VIDEO_URL": "https://cdn.example.org/a.mp4?secret=123",
                         "TIKTOK_OPEN_ID": "creator", "TIKTOK_TOKEN": "test"})
        env.start()
        self.addCleanup(env.stop)
        with patch.object(p, "inspect_video", return_value={"bytes": 7, "sha256": p.digest(self.path)}):
            self.plan = p.prepare({"id": "geo", "title": "مكان", "social": {"facebook": "بلد"}},
                                  "egy", self.path, "Intro\n\nCredits:\nMap credit\n\n#tag")

    def test_review(self):
        self.assertEqual(self.plan["destinations"]["facebook"]["caption"], "بلد\n\nMap credit")
        self.assertNotIn("secret", str(self.plan))
        old = p.payload_hash(self.plan)
        self.plan["destinations"]["facebook"]["caption"] = "edited"
        self.assertNotEqual(p.payload_hash(self.plan), old)
        self.path.write_bytes(b"new")
        with self.assertRaisesRegex(ValueError, "changed"):
            p.dispatch(self.db, self.plan, "facebook")

    @patch.object(p, "request")
    def test_facebook_duplicate(self, req):
        req.side_effect = [{"video_id": "9", "upload_url": "https://rupload.facebook.com/video"},
                           {"success": True}, {"success": True}]
        self.assertEqual(p.dispatch(self.db, self.plan, "facebook"), ("submitted", "9"))
        self.assertEqual(req.call_args.kwargs["body"]["video_state"], "PUBLISHED")
        for ep in ["geo", "another"]:
            with self.assertRaises(sqlite3.IntegrityError):
                p.dispatch(self.db, dict(self.plan, episode=ep), "facebook")
        self.assertEqual(req.call_count, 3)

    @patch.object(p, "request")
    def test_review_after_timeout(self, req):
        req.side_effect = [{"video_id": "9", "upload_url": "https://rupload.facebook.com/video"},
                           TimeoutError("private url")]
        with self.assertRaisesRegex(ValueError, "Unexpected"):
            p.dispatch(self.db, self.plan, "facebook")
        self.assertEqual(self.db.execute("SELECT state,ref FROM deliveries").fetchone(), ("review", "9"))
        with self.assertRaises(sqlite3.IntegrityError):
            p.dispatch(self.db, self.plan, "facebook")
        self.assertEqual(p.dispatch(self.db, self.plan, "facebook", receipt="55"), ("recorded", "55"))

    @patch.object(p, "request")
    @patch.object(p.urllib.request, "build_opener")
    @patch.object(p.time, "sleep")
    def test_instagram(self, sleep, opener, req):
        opener.return_value.open.side_effect = [io.BytesIO(b"wrong"), io.BytesIO(b"fixture")]
        with self.assertRaisesRegex(ValueError, "differs"):
            p.dispatch(self.db, self.plan, "instagram")
        req.assert_not_called()
        req.side_effect = [{"id": "71"}, {"status_code": "IN_PROGRESS"},
                           {"status_code": "FINISHED"}, {"id": "72"}]
        self.assertEqual(p.dispatch(self.db, self.plan, "instagram"), ("published", "72"))
        self.assertEqual(req.call_args.kwargs["body"], {"creation_id": "71"})

    @patch.object(p, "request")
    def test_tiktok_only_inbox(self, req):
        req.side_effect = [{"data": {"user": {"open_id": "creator"}}},
                           {"error": {"code": "ok"}, "data": {"publish_id": "ref",
                            "upload_url": "https://open-upload.tiktokapis.com/example"}}, {}]
        self.assertEqual(p.dispatch(self.db, self.plan, "tiktok"), ("inbox_submitted", "ref"))
        self.assertEqual(req.call_args_list[1].args[0], p.INBOX)
        self.assertEqual(req.call_args.kwargs["headers"]["Content-Range"], "bytes 0-6/7")

    @patch.object(p, "request")
    def test_wrong_account_and_missing_credentials(self, req):
        os.environ.pop("FB_PAGE_TOKEN")
        with self.assertRaisesRegex(ValueError, "Missing"):
            p.dispatch(self.db, self.plan, "facebook")
        os.environ["TIKTOK_OPEN_ID"] = "other"
        with self.assertRaisesRegex(ValueError, "Account changed"):
            p.dispatch(self.db, self.plan, "tiktok")
        req.assert_not_called()

    def test_upload_host(self):
        with self.assertRaises(ValueError):
            p.upload_url("https://rupload.facebook.com.example.org/x", "rupload.facebook.com")

    @patch.object(p.subprocess, "run")
    @patch.object(p.subprocess, "check_output")
    def test_reject_silent(self, probe, run):
        probe.return_value = b'{"streams":[{"codec_type":"video","codec_name":"h264","width":1080,"height":1920,"duration":"35"},{"codec_type":"audio","codec_name":"aac","duration":"35"}]}'
        run.return_value.stderr = "mean_volume: -91.0 dB"
        with self.assertRaisesRegex(ValueError, "Silent"):
            p.inspect_video(self.path)
