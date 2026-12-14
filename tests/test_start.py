import argparse
import contextlib
import io
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

from tools import channels, character, start, usage

ROOT = channels.ROOT
EXAMPLE = ROOT / "examples/men-gowwa.brief.json"


class FirstRun(unittest.TestCase):
    def test_no_arguments_noninteractive(self):
        proc = subprocess.run([sys.executable, "shorts.py"], cwd=ROOT, input="", text=True,
                              capture_output=True, check=True)
        self.assertEqual(json.loads(proc.stdout)["current"], "mode")

    def test_weighted_and_unknown(self):
        brief = channels.read(EXAMPLE)
        report = start.plan(brief)
        self.assertEqual(report["covered_after_setup_percent"], 75)
        self.assertIsNone(report["forecast"]["saved_percent"])
        brief["requirements"] = {"video":2, "unknown":1, "shot:missing":1}
        self.assertEqual(start.plan(brief)["percent"]["review"], 25)
        self.assertEqual(start.plan(brief)["percent"]["build"], 25)
        for invalid in ([], ["video","video"], {"video":False}, {"video":-1}, {"video":0}):
            with self.assertRaises(ValueError):
                start.plan({**brief,"requirements":invalid})

    def test_detect_installed_style_features(self):
        self.assertNotIn("shot:quiz", start.features("canvas-demo","guide"))
        self.assertIn("shot:quiz", start.features("ink-pop","guide"))
        self.assertIn("component:number.counter", start.features("canvas-demo","guide"))
        self.assertNotIn("character", start.features("ink-pop","none"))
        self.assertNotIn("component:number.counter", start.features("ink-pop","guide"))

    def test_net_savings_setup_and_losses(self):
        data = dict(episodes=3, standalone_per_episode=1000, engine_per_episode=600, setup_tokens=800)
        self.assertEqual(start.estimate(data)["saved_tokens"],400)
        self.assertEqual(start.estimate(data)["first_positive_episode"],3)
        data["episodes"]=1
        self.assertEqual(start.estimate(data)["saved_percent"],-40)
        data["engine_per_episode"]=1010
        self.assertIsNone(start.estimate(data)["first_positive_episode"])
        data["episodes"]=0
        with self.assertRaises(ValueError):
            start.estimate(data)

    def test_interactive_dry_run(self):
        args = argparse.Namespace(cmd="start", questions=False, brief=None, apply=False)
        answers = ["تجربة", "trial", "حكاية", "الكل", "ink-pop", "guide", "music، video", "n", "n"]
        with patch("builtins.input",side_effect=answers), patch.object(sys.stdin, "isatty",return_value=True), \
                contextlib.redirect_stdout(io.StringIO()), patch.object(channels,"create") as create:
            report = start.run(args)
            self.assertEqual(report["weight"],2)
            create.assert_not_called()

    def test_fresh_directory_and_character_round_trip(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(channels, "ROOT", Path(tmp)):
            root = Path(tmp)
            shutil.copytree(ROOT/"styles/ink-pop",root/"styles/ink-pop")
            args = argparse.Namespace(cmd="start", brief=str(EXAMPLE), apply=True, new_slug="fresh")
            plan = start.run(args)
            folder = root/plan["created"]
            self.assertEqual(channels.read(folder/"brief.json")["slug"], "fresh")
            with self.assertRaises(FileExistsError):
                start.run(args)
            file = root/"look.json"
            file.write_text('{"shirt":"#129abc","hair":"bald"}')
            edit = argparse.Namespace(**dict.fromkeys(character.DEFAULTS), action="set", slug="fresh", file=file)
            character.run(edit)
            ep = channels.load(folder/"episodes/intro")
            identity = channels.settings(ep)["identity"]
            self.assertEqual(identity["character"]["hair"], "bald")
            self.assertEqual(identity["character"]["glasses"], "square")
            self.assertEqual(ep["variants"]["egy"]["voice"], "Orus")
            before = (folder/"channel.json").read_bytes()
            file.write_text('{"shirt":"oops"}')
            with self.assertRaises(ValueError):
                character.run(edit)
            self.assertEqual((folder/"channel.json").read_bytes(),before)
            pair = dict(episode_sha256=usage.fingerprint(ep,"egy",30,None), same_brief_and_quality=True,
                        engine=dict(model="a",total_tokens=10), standalone=dict(model="a",total_tokens=100))
            logs=folder/"episodes/intro/authoring.egy.json"
            logs.write_text(json.dumps(pair))
            query=argparse.Namespace(cmd="plan",brief=str(EXAMPLE),benchmark=logs.parent,variant="egy",fps=None)
            self.assertEqual(start.run(query)["benchmark"]["saved_percent"],90)
            query.fps=10
            self.assertEqual(start.run(query)["benchmark"]["status"],"stale_usage")

    def test_look_fields(self):
        for value in ({"hair":"other"}, {"frames":"red"}, {"motion":False}, {"unknown":"x"}):
            with self.assertRaises(ValueError):
                character.validate(value)
        character.validate({"expression":"curious"},scene=True)
        with self.assertRaises(ValueError):
            character.validate({"skin":"#ffb676"},scene=True)
