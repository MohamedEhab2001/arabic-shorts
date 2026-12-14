import argparse
import contextlib
import io
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

import shorts
from tools import channels, onboarding as ob

ANSWERS = {
    "discovery": dict(name="Test", idea="Everyday things", audience="Adults", goal="Explain"),
    "visual": dict(style="ink-pop", accent="#123abc", background="#ffbb77", font="Cairo", logo="none"),
    "character": dict(presenter="none"),
    "motion": dict(pace="quick", transitions="cuts"),
    "voice": dict(provider="gemini", voice="Orus", dialect="Egyptian", delivery="natural", speed=1.1),
    "content": dict(hook="question", storytelling="example", ending="answer"),
    "assessment": dict(requirements=["video", "brand", "script"]),
}


class Workflow(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        (self.root / "styles").symlink_to(channels.ROOT / "styles")
        redirect = patch.object(channels, "ROOT", self.root)
        redirect.start()
        self.addCleanup(redirect.stop)
        self.key = "test"
        info = ob.run(argparse.Namespace(action="begin", slug=self.key))
        self.assertEqual(info["current"], "mode")
        self.mode("light")

    def mode(self, mode):
        return ob.run(argparse.Namespace(action="mode", slug=self.key, mode=mode))

    def test_proposal_from_file(self):
        path = self.root / "discovery.json"
        path.write_text(json.dumps(ANSWERS["discovery"]))
        result = ob.run(argparse.Namespace(action="propose", slug=self.key,
                                           step="discovery", file=str(path)))
        self.assertEqual(result["proposal"]["answers"], ANSWERS["discovery"])
        self.assertEqual(result["current"], "discovery")

    def test_mode_and_migration(self):
        self.approve("discovery")
        channels.write_profile(ob.path(self.key), {"approved":{"discovery":ANSWERS["discovery"]}, "proposal":None})
        with self.assertRaisesRegex(ValueError, "Select a mode"):
            self.approve("visual")
        self.assertEqual(self.mode("light")["current"], "visual")
        generated = dict(ANSWERS["visual"], image_source="generated")
        with self.assertRaisesRegex(ValueError, "Light disables"):
            self.change("propose", "visual", value=generated)
        args = argparse.Namespace(action="preview", slug=self.key, source="generated")
        with self.assertRaisesRegex(ValueError, "Light disables"):
            ob.run(args)
        draft = self.change("propose", "visual", value=ANSWERS["visual"])
        self.assertEqual(self.mode("light")["revision"], draft["revision"])
        self.assertIsNone(self.mode("advanced")["proposal"])
        self.assertEqual(ob.run(args)["source"], "generated")
        draft = self.change("propose", "visual", value=generated)
        self.change("approve", "visual", revision=draft["revision"])
        with self.assertRaisesRegex(ValueError, "Revise visual"):
            self.mode("light")
        self.change("revise", "visual")
        self.assertEqual(self.mode("light")["image_sources"], ["local"])

    def change(self, action, step, **kw):
        return ob.change(self.key, ob.read(self.key), action, step, **kw)

    def approve(self, step):
        info = self.change("propose", step, value=ANSWERS[step].copy())
        if step == "assessment":
            self.assertIsNone(info["proposal"]["report"]["forecast"]["saved_tokens"])
        return self.change("approve", step, revision=info["revision"])

    def episode(self):
        folder = ob.path(self.key).parent / "episodes" / "demo"
        folder.mkdir(parents=True)
        starter = channels.read(self.root / "styles/ink-pop/starter.json")
        channels.write_profile(folder / "episode.json", dict(starter, id="demo", channel=self.key))
        return folder, channels.load(folder)

    def test_no_skips_or_stale_approval(self):
        with self.assertRaises(ValueError):
            self.approve("visual")
        first = self.change("propose", "discovery", value=ANSWERS["discovery"])
        self.change("propose", "discovery", value=dict(ANSWERS["discovery"], name="Changed"))
        with self.assertRaises(ValueError):
            self.change("approve", "discovery", revision=first["revision"])
        self.approve("discovery")
        with self.assertRaises(ValueError):
            self.change("propose", "visual", value=dict(ANSWERS["visual"], accent="bad"))
        self.approve("visual")
        with self.assertRaises(ValueError):
            self.change("propose", "character", value={"presenter":"guide"})
        info = self.change("propose", "character", value=dict(presenter="guide", visibility="selected",
                                                              character={"hair":"bald"}))
        self.assertEqual(info["proposal"]["answers"]["character"]["hair"], "bald")
        self.assertIn("shirt", info["proposal"]["answers"]["character"])

    def test_optional_logo(self):
        self.approve("discovery")
        visual = dict(ANSWERS["visual"])
        del visual["logo"]
        draft = self.change("propose", "visual", value=visual)
        self.assertNotIn("logo", draft["required"])
        self.assertEqual(draft["proposal"]["answers"]["logo"], "later")
        self.change("approve", "visual", revision=draft["revision"])
        for step in list(ANSWERS)[2:]:
            self.approve(step)
        folder, ep = self.episode()
        self.assertIsNone(ep["_profile"]["identity"]["logo"])
        file = ob.pilot_file(self.key, dict(episode="demo", variant="egy"))
        file.parent.mkdir(parents=True)
        file.write_bytes(b"demo")
        ob.record(ep, "egy", file, ob.guard(ep, True))
        self.change("approve", "pilot", revision=ob.token(self.key, ob.read(self.key)))
        ob.guard(ep)
        with self.assertRaises(ValueError):
            ob.attach_logo(self.key, ob.read(self.key), "local:missing")
        ob.guard(ep)
        info = ob.attach_logo(self.key, ob.read(self.key), "logo:whatsapp")
        self.assertEqual(info["current"], "pilot")
        self.assertEqual(len(info["approved"]), 7)
        updated = channels.load(folder)
        self.assertEqual(updated["_profile"]["identity"]["logo"], "logo:whatsapp")
        ob.guard(updated, True)
        with self.assertRaises(ValueError):
            ob.guard(updated)

    def test_no_logo_is_not_deferred(self):
        self.approve("discovery")
        self.approve("visual")
        with self.assertRaises(ValueError):
            ob.attach_logo(self.key, ob.read(self.key), "logo:whatsapp")

    def test_title_pair(self):
        self.approve("discovery")
        value = dict(ANSWERS["visual"], font="Alexandria")
        draft = self.change("propose", "visual", value=value)
        self.assertIn("Alexandria", draft["ink_pop_fonts"])
        self.assertEqual(ob.profile(dict(ANSWERS, visual=value))["theme"]["font"], "Alexandria")

    def test_gate_and_pilot_binding(self):
        for step in ANSWERS:
            self.approve(step)
        folder, ep = self.episode()
        self.assertEqual(ep["_profile"]["identity"]["presenter"], "none")
        self.assertEqual(ep["_profile"]["voices"]["egy"]["playback_speed"], 1.1)
        with self.assertRaises(ValueError):
            channels.load(folder, "demo")
        with self.assertRaises(ValueError):
            ob.guard(ep)
        revision = ob.guard(ep, True)
        file = ob.pilot_file(self.key, dict(episode="demo", variant="egy"))
        file.parent.mkdir(parents=True)
        file.write_bytes(b"first")
        ob.record(ep, "egy", file, revision)
        rev = ob.token(self.key, ob.read(self.key))
        file.write_bytes(b"edited")
        with self.assertRaises(ValueError):
            self.change("approve", "pilot", revision=rev)
        file.write_bytes(b"first")
        self.assertIsNone(self.change("approve", "pilot", revision=rev)["current"])
        ob.guard(ep)
        with self.assertRaises(ValueError):
            ob.guard(dict(ep, variants={}))
        self.change("revise", "visual")
        self.assertEqual(list(ob.read(self.key)["approved"]), ["discovery"])
        with self.assertRaises(ValueError):
            ob.guard(ep, True)

    def test_create_cannot_skip_workflow(self):
        with contextlib.redirect_stdout(io.StringIO()), patch.object(sys, "argv", [
                "shorts.py", "channel", "create", "fresh", "--style", "ink-pop"]):
            shorts.main()
        folder = self.root / "channels/fresh/episodes/intro"
        for cmd in ("make", "build", "publish", "distribute", "stills"):
            err = io.StringIO()
            with self.subTest(cmd=cmd), patch.object(sys, "argv", ["shorts.py", cmd, str(folder)]), \
                    contextlib.redirect_stderr(err), self.assertRaises(SystemExit):
                shorts.main()
            self.assertIn("Production locked", err.getvalue())
        ob.path("fresh").unlink()
        with self.assertRaises(ValueError):
            ob.guard(channels.load(folder))
