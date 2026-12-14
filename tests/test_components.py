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

from jsonschema import Draft202012Validator

import shorts
from tools import channels, components


class Registry(unittest.TestCase):
    def test_schema_and_renderer_agree(self):
        schema = components.schema()
        Draft202012Validator.check_schema(schema)
        validator = Draft202012Validator(schema)
        for definition in schema["oneOf"]:
            sample = definition["examples"][0]
            validator.validate(sample)
            validator.validate(components.compile_layer(sample))
            self.assertNotIn("enter", sample)
        script = """import {components, entrances} from './library/components.mjs';
        import motion from './engine/motion.js';
        console.log(JSON.stringify([Object.keys(components), Object.keys(entrances), Object.keys(motion.EASE)]));"""
        names, effects, curves = json.loads(subprocess.check_output(
            ["node", "--input-type=module", "-e", script], cwd=shorts.ROOT))
        self.assertCountEqual(names, components.CATALOG)
        self.assertCountEqual(effects, components.ENTRANCES)
        self.assertTrue(set(components.EASING).issubset(curves))

    def test_search_and_describe_cli(self):
        def query(*args):
            return json.loads(subprocess.check_output(
                [sys.executable, "shorts.py", "components", *args], cwd=shorts.ROOT))
        self.assertIn("water.fill", [r["name"] for r in query("search", "water animation")])
        self.assertEqual(query("search", "عداد")[0]["name"], "number.counter")
        self.assertEqual(query("describe", "water.fill"), components.definition("water.fill"))
        self.assertEqual(query("search", "zzzmissing"), [])

    def test_reject_errors_before_render(self):
        element = {"type": "component", "name": "water.fill", "props": {}}
        for bad in [{"name": "water.fil"}, {"props": {"from": -1}}, {"props": {"width": True}},
                    {"props": {"height": float("nan")}}, {"enter": "bad"}, {"in": .4, "out": .4},
                    {"props": {"colour": "blue"}}, {"name": "text.title"}, {"name": "__proto__"}]:
            with self.subTest(bad=bad), self.assertRaisesRegex(ValueError, r"scene one elements\[0\]"):
                components.compile_scenes([{"id": "one", "elements": [{**element, **bad}]}], True)
        with self.assertRaisesRegex(ValueError, "does not support"):
            components.compile_scenes([{"id": "one", "elements": [element]}], False)

    def test_empty_channels_bootstrap_and_no_overwrite(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(channels, "ROOT", Path(tmp)), \
                contextlib.redirect_stdout(io.StringIO()):
            root = Path(tmp)
            shutil.copytree(shorts.ROOT / "styles/canvas-demo", root / "styles/canvas-demo")
            args = argparse.Namespace(slug="new-one", style="canvas-demo", name="قناة")
            channels.create(args)
            folder = root / "channels/new-one/episodes/intro"
            ep = channels.load(folder)
            self.assertEqual(ep["channel"], "new-one")
            self.assertTrue(shorts.check_cmd(folder, ep, False, True))
            self.assertEqual(ep["scenes"][0]["elements"][1]["props"]["from"], .2)
            with self.assertRaises(FileExistsError):
                channels.create(args)
            for slug in ("../../other", "UPPER", "bad/slug"):
                args.slug = slug
                with self.assertRaises(ValueError):
                    channels.create(args)

    def test_invalid_component_stops_build_before_voice(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(shorts, "scene_audio") as tts, \
                patch.object(sys, "argv", ["shorts.py", "build", tmp]), contextlib.redirect_stderr(io.StringIO()) as err:
            episode = {"id": "demo", "channel": "demo", "scenes": [{"id": "intro",
                       "elements": [{"type": "component", "name": "water.fil", "props": {}}]}]}
            (Path(tmp) / "episode.json").write_text(json.dumps(episode))
            with self.assertRaises(SystemExit):
                shorts.main()
            self.assertIn("Try water.fill", err.getvalue())
            tts.assert_not_called()
