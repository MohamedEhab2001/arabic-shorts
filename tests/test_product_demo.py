import importlib.util
from pathlib import Path
import subprocess
import tempfile
import unittest

from tools import channels, extensions, start


class ProductDemo(unittest.TestCase):
    def test_discovery_and_episode(self):
        ep = channels.load(extensions.folder("product-demo"))
        self.assertEqual(ep["_profile"]["extensions"], [extensions.validate("product-demo")])
        self.assertEqual(ep["scenes"][0]["demo"]["device"], "laptop")
        for style, count in [("product-demo", 6), ("clean-illustration", 0), ("animated-maps", 0)]:
            features = start.features(style, "none")
            self.assertEqual(sum(k.startswith("style:") for k in features), count)

    def test_import_bounds(self):
        module = importlib.util.spec_from_file_location("clip", extensions.folder("product-demo")/"import_clip.py")
        clip = importlib.util.module_from_spec(module)
        module.loader.exec_module(clip)
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = root / "screen.mp4"
            source.touch()
            for name, duration in (("../other", 1), ("test", 61), ("test", 0)):
                with self.assertRaises(ValueError):
                    clip.bake(source, name, 0, duration, 10, root)
            saved = root/"cache/product-demo/test"
            saved.mkdir(parents=True)
            with self.assertRaises(ValueError):
                clip.bake(source, "test", 0, 1, 10, root)

    def test_camera_and_input(self):
        subprocess.run(["node", "--input-type=module", "-e", """
          import assert from 'node:assert/strict';
          import {motion,validate,position} from './extensions/product-demo/renderer.mjs';
          const d={device:'phone',targets:{left:[0,0],right:[1,1]},
            steps:[{at:0,target:'left',drag:true},{at:1,target:'right',zoom:3,click:true}]};
          validate(d);
          const end=motion(d,1);
          assert.equal(end.x,1);
          assert.equal(end.dy,2);
          assert.equal(end.pulse,0);
          assert(motion(d,.8).drag);
          const card={at:"left",draggable:true};
          assert.deepEqual(position(d,card,end),[1,1]);
          assert.deepEqual(position(d,card,motion(d,0)),[0,0]);
          assert.deepEqual(position(d,card,motion(d,.8)),motion(d,.8).source);
          assert.equal(motion(d,0).x,0);
          assert.deepEqual(motion(d,1),end);
          for(const clip of ['../a','//www.example.com','a?x',''])
            assert.throws(()=>validate({...d,clip}));
          assert.throws(()=>validate({...d,targets:{}}));
          assert.throws(()=>validate({...d,steps:[d.steps[0],d.steps[0]]}));
        """], check=True, cwd=channels.ROOT)
