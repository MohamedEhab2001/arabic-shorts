import ast
from pathlib import Path
import tempfile
import unittest

from tools import product, studio


class Production(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.home = Path(tmp.name).resolve()
        self.call = lambda action, **data: studio.handlers()[action](self.home, data)

    def tone(self):
        import wave
        import numpy as np
        path = self.home / "tone.wav"
        with wave.open(str(path), "wb") as out:
            out.setparams((1, 2, 48000, 0, "NONE", ""))
            out.writeframes((12000*np.sin(np.arange(48000)*.1)).astype("<i2").tobytes())
        return path

    def test_boundary(self):
        for path in Path("tools").rglob("*.py"):
            for node in ast.walk(ast.parse(path.read_text())):
                if isinstance(node, ast.ImportFrom):
                    self.assertNotEqual(node.module, "shorts", path)
                if isinstance(node, ast.Import):
                    self.assertNotIn("shorts", [n.name for n in node.names], path)
        files = list(product.files())
        self.assertEqual(len(files), len(set(files)))
        self.assertFalse(any(f.startswith("channels/") for f in files))

    def test_bake_plan(self):
        job = self.call("bake-plan", kind="liquid", level="light")["job"]
        self.assertEqual(job["width"], 480)
        for bad in [0, 240.1, 3.5, True]:
            with self.assertRaises(ValueError):
                self.call("bake-plan", kind="masonry", frames=bad)
        with self.assertRaises(ValueError):
            self.call("bake-plan", kind="../bad")

    def test_revisions(self):
        src = self.home / "one.json"
        args = dict(id="bird", kind="prop", file=str(src), license="own", source="local", tags=["Bird"])
        src.write_text("{}")
        a = self.call("assets", **args)[0]
        src.write_text("[]")
        b = self.call("assets", previous=1, **args)[-1]
        self.assertNotEqual(a["sha256"], b["sha256"])
        self.assertEqual(self.call("assets", tags=["bird"], revision="latest"), [b])
        self.assertEqual(self.call("assets", revision=1), [a])
        with self.assertRaises(ValueError):
            self.call("assets", previous=1, **args)
        self.assertEqual(studio.handlers()["assets"](self.home / "assets", {}), [])

    def test_motion(self):
        import subprocess
        subprocess.run(["node", "--input-type=module", "-e", """
        import {transform} from './sdk/motion.mjs';
        import assert from 'node:assert/strict';
        const ctx={globalAlpha:1, translate(){},rotate(){},scale(x){this.x=x}};
        transform(ctx,{entrance:'pop',scale:[[0,1],[1,2]]},1);
        assert.equal(ctx.x,2);
        transform(ctx,{entrance:'pop'},0);
        assert.equal(ctx.x,0);
        assert.throws(()=>transform(ctx,{duration:0},1));
        """], check=True)

    def test_director(self):
        self.call("configure", promise="a", audience="b", pillars=["test"])
        brief = dict(id="demo", title="t", pillar="test", variant="ar", autoCamera=True, loop=True,
                     hooks=[dict(line=line, image="cup", rating=3) for line in "abc"], hookSeconds=1,
                     beats=[dict(id="show", role="proof", source="lab", line="sample", seconds=7,
                                 options=[dict(image="cup", rating=5), dict(image="desk", rating=3)]),
                            dict(id="end", role="payoff", line="result", image="cup")])
        result = self.call("direct", **brief)
        self.assertEqual(result["shots"][1]["image"], "desk")
        self.assertEqual(result["shots"][1]["camera"], "close")
        self.assertEqual([i["reason"] for i in result["review"]], ["long hold"])
        brief["beats"][0]["options"][0]["source"] = "changed"
        with self.assertRaises(ValueError):
            self.call("direct", **brief)

    def test_mix(self):
        from tools.studio.mixer import layers
        import numpy as np
        self.call("assets", id="tone", file=str(self.tone()), kind="sound", license="own", source="test")
        track = dict(id="tone", beat=1, pan=-1, duck=True)
        base = np.zeros(72000)
        voice = base.copy()
        voice[48000:] = .2
        stereo = layers(self.home, base, voice, dict(tracks=[track]))
        self.assertFalse(stereo[:24000].any())
        self.assertFalse(stereo[:, 1].any())
        self.assertGreater(stereo[25000:43000, 0].std(), 3*stereo[-10000:, 0].std())
        with self.assertRaises(ValueError):
            layers(self.home, base, voice, dict(tracks=[dict(track, at=1)]))

    def test_qa(self):
        import subprocess
        path = self.home / "sample.mp4"
        for volume in [0, 1]:
            subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i",
                            "color=c=green:s=90x160:r=10:d=1", "-i", str(self.tone()),
                            "-af", f"volume={volume}", str(path)], check=True)
            layer = dict(rect=[.05, .1, .8, .15], start=0, end=.6, fontHeight=.01)
            result = self.call("inspect", video=str(path), layers=[layer, layer], safe=[.1, 0, 1, 1],
                               captions=[dict(start=0, end=1.2, text="a")])
            self.assertIn("layer overlap", result["blocks"])
            self.assertIn("outside safe area", result["blocks"])
            self.assertIn("caption timing or text", result["blocks"])
            self.assertEqual("silent audio" in result["blocks"], not volume)
            self.assertIn("small mobile text", result["review"])
        self.assertEqual(self.call("inspect", video=str(path), layers=[
            layer, dict(layer, start=.6, end=1)])["blocks"], [])

    def test_frame_cache(self):
        import subprocess
        subprocess.run(["node", "--input-type=module", "-e", """
        import {openCache} from './engine/frame-cache.js';
        import fs from 'node:fs';
        import assert from 'node:assert/strict';
        const a=process.argv[1]+'/a',b=process.argv[1]+'/b';
        const tl={style:'simulation',scenes:[{end:1},{end:2}]};
        const draw=async t=>Buffer.from(String(t));
        const c=openCache(a,tl,30);
        await c.frame(0,draw);
        await c.frame(1,draw);
        tl.scenes[1].headline='edit';
        const d=openCache(a,tl,30);
        await d.frame(0,draw);
        await d.frame(1,draw);
        assert.equal(d.stats.hits,1);
        assert.equal(d.stats.misses,1);
        for(const name of fs.readdirSync(a)) fs.writeFileSync(a+'/'+name,'bad');
        await d.frame(0,draw);
        assert.equal(d.stats.rejected,1);
        const other=openCache(b,tl,30);
        let first=true;
        await other.frame(0,t=>{if(first){first=false;throw Error('timeout')} return draw(t)});
        assert.equal(other.stats.retries,1);
        assert.equal(other.stats.hits,0);
        assert.equal(openCache(a,{...tl,identity:{}},30),null);
        assert.equal(openCache(a,{...tl,style:'other'},30),null);
        """, str(self.home)], check=True)

    def test_approved_modes(self):
        from tools.studio.director import choose_visual
        options = [dict(image="a", scene=dict(diagram={}), rating=1),
                   dict(image="b", simulation=dict(bodies=[]), rating=3)]
        self.assertEqual(choose_visual(dict(options=options), None, ["figure"])["image"], "a")
        self.assertEqual(choose_visual(dict(options=options), None, ["physics"])["image"], "b")
        with self.assertRaises(ValueError):
            choose_visual(dict(options=options), None, ["world"])

    def test_channel_boundaries(self):
        from unittest.mock import patch
        from tools import channels
        from tools.studio.assets import resolve
        with patch.object(channels, "ROOT", self.home):
            for name in ["alpha", "beta"]:
                root = self.home / "channels" / name
                root.mkdir(parents=True)
                (root / "channel.json").write_text("{}")
            a, b = studio.scope("alpha"), studio.scope("beta")
            request = dict(id="tone", kind="sound", file=str(self.tone()), source="local", license="own")
            studio.handlers()["assets"](a, request)
            with self.assertRaises(ValueError):
                resolve(b, dict(id="tone"))
            studio.handlers()["assets"](b, request)
            self.assertNotEqual(resolve(a, request)["path"], resolve(b, request)["path"])
            with self.assertRaises(ValueError):
                studio.scope("../alpha")
