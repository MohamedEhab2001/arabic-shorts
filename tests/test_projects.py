import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch
import zipfile

import shorts
from tools import channels, extensions, media, onboarding, product, project, voice_compare, voice_policy
from tools.studio import actors, local_ai, scope


class Projects(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.a, self.b = [project.initialize(Path(temp.name) / n) for n in ("first space", "second")]
        env = patch.dict(os.environ, SHORTS_PROJECT=str(self.a))
        env.start()
        self.addCleanup(env.stop)
        for root in (self.a, self.b):
            path = root / "channels/shared"
            path.mkdir()
            (path / "channel.json").write_text(json.dumps({
                "style": "mixed-scene", "brand": {"name": root.name}
            }))

    def test_same_names_distinct_actors_and_outputs(self):
        ref = actors.register(scope("shared"), {"version": 1, "id": "guide"})
        self.assertEqual(channels.resolve({"channel": "shared"})["brand"]["name"], self.a.name)
        with patch.dict(os.environ, SHORTS_PROJECT=str(self.b)):
            self.assertEqual(channels.resolve({"channel": "shared"})["brand"]["name"], self.b.name)
            with self.assertRaises(ValueError):
                actors.load(scope("shared"), ref)
            output, work, _ = shorts.render_paths({"channel": "shared", "id": "test"}, "egy", False)
            self.assertIn(self.b, output.parents)
            self.assertIn(self.b, work.parents)
            self.assertIn(self.b, voice_policy.cache(channels.data_root(), {"channel":"shared"}, "tts").parents)
        self.assertEqual(actors.load(scope("shared"), ref)["version"], 1)

    def test_import_and_no_implicit_approval(self):
        with self.assertRaises(ValueError):
            channels.resolve({"channel": "demo"})
        project.import_item(self.a, "channels", "demo")
        channels.resolve({"channel": "demo"})
        with self.assertRaises(ValueError):
            onboarding.guard({"channel": "demo"})
        for name in ("demo", "../shared"):
            with self.assertRaises(ValueError):
                project.import_item(self.a, "channels", name)
        with self.assertRaises(ValueError):
            channels.load(self.b / "episodes/demo")

    def test_invalid_root_or_marker_fails_closed(self):
        for path in ("", "relative", str(project.ENGINE), str(self.b / "channels")):
            with patch.dict(os.environ, SHORTS_PROJECT=path), self.assertRaises(ValueError):
                channels.data_root()
        with self.assertRaises(ValueError):
            project.initialize(self.a)
        (self.a / project.MARKER).write_text('{"version":2}')
        with self.assertRaises(ValueError):
            extensions.folder("custom")

    def test_linked_folders_are_rejected(self):
        path = self.a / "extensions"
        path.rmdir()
        try:
            path.symlink_to(self.b / "extensions", target_is_directory=True)
        except OSError:
            self.skipTest("No symlink privilege")
        with self.assertRaises(ValueError):
            channels.data_root()

    def test_capture_scope(self):
        logo = self.a / "channels/shared/media/logo.png"
        logo.parent.mkdir()
        logo.write_bytes(b"sample")
        media.asset("local:logo", "shared")
        subprocess.run(["node", "-e", """
            const assert = require('node:assert/strict');
            const logo = 'channels/shared/media/logo.png';
            const resolve = require('./engine/project.js').resources(process.cwd(),
                {channel:'shared',media:{logo:{path:logo}}});
            assert(resolve('/' + logo));
            assert(resolve('/styles/mixed-scene/render.html'));
            for (const path of ['/channels/shared/channel.json','/channels/demo/channel.json',
                 '/%2e%2e/shorts.py','/%ZZ','/.git/config','/engine/../shorts.py',
                 '/extensions/other/index.mjs','/out/draft.mp4']) assert.equal(resolve(path),null);
        """], cwd=project.ENGINE, check=True)

    def test_product_contains_tools_without_projects(self):
        with zipfile.ZipFile(product.export()["archive"]) as package:
            self.assertIn("engine/project.js", package.namelist())
            self.assertIn("tools/project.py", package.namelist())
            for name in package.namelist():
                if name.startswith(("channels/", "extensions/")):
                    self.assertTrue(name.endswith("/"))

    def test_local_draft_and_actor_validation(self):
        ref = actors.register(scope("shared"), {"version": 1, "id": "guide"})
        draft = local_ai.draft(scope("shared"), {"actor": ref, "lines": ["hello"]})
        self.assertTrue(draft["review_required"])
        profile = channels.resolve({"channel": "shared"})
        self.assertIn(ref["revision"], actors.compile_skins(profile, draft["scenes"]))
        draft["scenes"][0]["action"] = {"facePlugin": "undeclared"}
        with self.assertRaises(ValueError):
            actors.compile_skins(profile, draft["scenes"])
        with self.assertRaises(ValueError):
            local_ai.draft(scope("shared"), {"lines": ["<script>"]})

    def test_no_cloud_spend(self):
        with patch.dict(os.environ, SHORTS_LOCAL_TTS_ONLY="1"):
            with self.assertRaises(ValueError):
                voice_policy.select("gemini", None, "shared")
            with self.assertRaises(ValueError):
                voice_policy.select("piper", None, "shared")
            self.assertTrue(voice_compare.compare("shared", "ok", ["one", "two"], 4)["dry_run"])
            with self.assertRaises(ValueError):
                voice_compare.compare("shared", "ok", ["one", "two"], 3)

    def test_gpu_classification(self):
        subprocess.run(["node", "--input-type=module", "-e", """
            import assert from 'node:assert/strict';
            import {classify} from './sdk/device.mjs';
            for (const name of ['ANGLE (Microsoft Basic Render Driver)', 'SwiftShader', 'llvmpipe'])
                assert.equal(classify(name, 8192).kind,'software');
            assert.equal(classify('NVIDIA RTX',8192).kind, 'hardware');
            assert.equal(classify('unrecognized',8192).kind, 'unknown');
            assert.throws(()=>classify('NVIDIA',1024,'cinematic'));
        """], cwd=project.ENGINE, check=True)

    def test_art_layer_and_revision_integrity(self):
        from PIL import Image
        from tools.studio.rig_import import import_actor
        Image.new("RGBA", (48, 48), "#123456").save(self.a / "layer.png")
        home = scope("shared")
        ref = import_actor(home, dict(version=1, id="guide", folder=str(self.a), layers={"head":"layer.png"}))
        self.assertEqual(actors.inspect(home, ref)["layers"], ["head"])
        actors.location(home, ref["id"], ref["revision"]).write_bytes(b"{}")
        with self.assertRaises(ValueError):
            actors.load(home, ref)

    def test_external_profile_requires_channel(self):
        with self.assertRaises(ValueError):
            channels.resolve({})
        path = self.a / "channels/shared/episodes/first"
        path.mkdir(parents=True)
        (path / "episode.json").write_text('{"channel":"another"}')
        with self.assertRaisesRegex(ValueError, "own channel"):
            channels.load(path)
