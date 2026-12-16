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

    def test_rank(self):
        self.call("configure", **self.profile)
        metrics = dict(channel="a", language="ar", format="short", ageHours=6, views=40, published=1)
        example = dict(metrics, published=2, views=200, url="https://example.org",
                       previous=[metrics, dict(metrics, ageHours=72, views=999)])
        from tools.studio.research import WEIGHTS
        idea = dict(title="light", pillar="optics", references=["book"],
                    ratings=dict.fromkeys(WEIGHTS, 5), examples=[example])
        results = self.call("research", ideas=[dict(idea, tags=["gossip"]), idea])["ideas"]
        self.assertEqual(results[0]["evidence"][0]["multiple"], 5)
        self.assertFalse(results[1]["editorialReview"])
        self.assertEqual(results[0]["score"], 100)

    def test_director(self):
        self.call("configure", **self.profile)
        beat = dict(line="see", camera="wide", seconds=2, image="cup")
        brief = dict(id="shot", title="why", variant="en", pillar="optics", hookSeconds=1,
                     hooks=[dict(line=k, image=k) for k in "abc"], selected="a",
                     beats=[dict(beat, id="demo", role="proof", source="experiment"),
                            dict(beat, id="answer", role="payoff")])
        result = self.call("direct", **brief)
        self.assertEqual(result["shots"][-1]["start"], 3)
        self.assertEqual(result["episode"]["channel"], "one")
        brief["beats"].reverse()
        with self.assertRaises(ValueError):
            self.call("direct", **brief)

    def test_assets(self):
        source = self.root / "source.json"
        source.write_text("{}")
        entry = self.call("assets", id="cup", kind="prop", file=str(source),
                          license="own", source="drawn", anchors={"rim":[0.5,0]})[0]
        self.assertEqual(entry["anchors"]["rim"], [0.5,0])
        Path(entry["path"]).write_bytes(b"changed")
        with self.assertRaises(ValueError):
            self.call("assets")

    def test_ik(self):
        import subprocess
        subprocess.run(["node", "--input-type=module", "-e", """
        import {elbow, sample} from './sdk/motion.mjs';
        import assert from 'node:assert/strict';
        const p=elbow([0,0],[6,0],5,5);
        assert.deepEqual(p,[3,4]);
        assert.equal(sample([[0,0],[2,4]],1),2);
        assert.throws(()=>elbow([0,0],[20,0],5,5));
        """],check=True)

    def test_contact(self):
        data = [dict(frame=i, hand=[0, 0], target=[i,0]) for i in range(5)]
        self.assertEqual(self.call("contacts", samples=data)["misses"], [{"frame":4,"distance":4}])

    def test_movie(self):
        import subprocess
        video = str(self.root/"clip.mp4")
        subprocess.run(["ffmpeg","-v","error","-f","lavfi","-i","color=black:s=90x160:r=10:d=1",video],check=True)
        report = self.call("inspect", video=video)
        self.assertEqual(report["frames"], 10)
        self.assertIn("missing audio", report["blocks"])
        self.assertTrue(any(x["type"]=="hold" for x in report["review"]))

    def test_sound(self):
        import shorts
        track = shorts.element_sfx([dict(start=0,end=1,sounds=[dict(at=.4,kind="ding")])],shorts.SR)
        self.assertFalse(track[:int(.39*shorts.SR)].any())
        self.assertTrue(track.any())

    def test_source(self):
        with self.assertRaises(ValueError):
            self.call("paper", title="a", source=" ", fact="b", date="today", disclosure="illustration")

    def test_lens(self):
        self.assertEqual(self.call("lens",focus=10,distance=20)["magnification"],-1)
        self.assertEqual(self.call("lens",focus=10,distance=5)["type"],"virtual")
        self.assertIsNone(self.call("lens",focus=10,distance=10)["image"])

    def test_learning(self):
        scene = dict(start=0,end=4,id="open",captions=[dict(start=1,end=2,text="note")])
        curve = [dict(second=0,percent=99),dict(second=1,percent=62)]
        self.assertEqual(self.call("drops",timeline={"scenes":[scene]},curve=curve)[0]["caption"],"note")
        rows = [dict(platform="a",post=p,published=1,observed=21601,metrics={"views":v})
                for p,v in (("x",80),("y",120))]
        self.call("ingest",rows=rows)
        result = self.call("compare",platform="a",metric="views",pairs=[["x","y"],["m","n"]],
                           hours=6,hypothesis="variant")
        self.assertEqual(result["medianChange"],40)
        self.assertEqual(result["missing"],[["m","n"]])
        self.assertIsNone(self.call("forecast",platform="a")["x"]["baseline"])

    def test_compose(self):
        import subprocess
        path = self.root / "part.mp4"
        subprocess.run(["ffmpeg","-v","error","-f","lavfi","-i","color=blue:s=180x320:r=30:d=0.3",
                        "-f","lavfi","-i","sine=frequency=440:duration=0.3",str(path)],check=True)
        parts = [dict(title=k,video=str(path)) for k in ("I","II")]
        out = self.call("compose",id="film",aspect="wide",chapters=parts)
        self.assertGreater(out["chapters"][1]["start"],0)
        result = self.call("inspect",video=out["video"])
        self.assertEqual(result["dimensions"],[1920,1080])
        self.assertFalse(result["blocks"])

    def test_handoff(self):
        ep = dict(channel="one", variants=["en"], title="Demo", id="optics",
                  credits=["Studio"], social={"instagram":"Custom"})
        cover = self.root/"cover.jpg"
        cover.write_bytes(b"fixture")
        with patch("tools.publisher.inspect_video", return_value={"sha256":"abc"}), \
                patch("tools.channels.settings", return_value={"requiresCredits":True}), \
                patch("tools.channels.pipeline", return_value=None):
            data = dict(episode=ep, variant="en", video="demo.mp4", cover=str(cover))
            plan = self.call("handoff", **data)
            self.assertEqual(plan["versions"]["instagram"]["caption"], "Custom\n\nStudio")
            self.assertEqual(plan["versions"]["tiktok"]["delivery"], "inbox")
            self.assertNotIn("account", json.dumps(plan))
            ep["channel"]="two"
            with self.assertRaises(ValueError):
                self.call("handoff", **data)

    def test_estimate(self):
        data = dict(currency="USD", items=[dict(name="render", units=3, rate=.1)],
                    price=1, budget=.3)
        result = self.call("estimate", **data)
        self.assertTrue(result["withinBudget"])
        self.assertEqual(result["contribution"], "0.70")
        data["items"] *= 2
        with self.assertRaises(ValueError):
            self.call("estimate", **data)

    def test_export_coverage(self):
        from tools import product
        entries = set(product.files())
        self.assertIn("docs/STUDIO.md", entries)
        for module in studio.MODULES:
            self.assertIn(f"tools/studio/{module}.py", entries)
        self.assertFalse(any(".studio/" in p for p in entries))

    def test_director_compiles_visuals(self):
        self.call("configure", **self.profile)
        doc = dict(title="test", source="log", disclosure="mock", date="now", fact="a")
        proof = dict(role="proof", id="p", image="notes", line="a", document=doc, sound="pop")
        answer = dict(role="payoff", id="end", image="rays", line="b", scene={"diagram":"lens"})
        brief = dict(id="demo", variant="en", title="lab", pillar="optics", hookSeconds=1,
                     hooks=[dict(line=str(i), image="cup", rating=i) for i in range(3)],
                     beats=[proof,answer])
        plan = self.call("direct", **brief)
        self.assertEqual(plan["selected"],"2")
        scenes=plan["episode"]["scenes"]
        self.assertEqual([s["mode"] for s in scenes],["card","paper","figure"])
        self.assertEqual(scenes[1]["sounds"][0]["kind"],"pop")
        with self.assertRaises(ValueError):
            self.call("direct", **brief, maxSeconds=2)
        answer["proofIds"]=["missing"]
        with self.assertRaises(ValueError):
            self.call("direct", **brief)

    def test_stage(self):
        import subprocess
        subprocess.run(["node","tests/stage.mjs"],check=True)

    def test_physics(self):
        import subprocess
        subprocess.run(["node","tests/physics.mjs"],check=True)

    def test_timeline_requires_attribution(self):
        info=dict(date="2000",source="archive",fact="one")
        data=dict(info,layout="timeline",title="demo",disclosure="mock",events=[info,dict(info,date="2001")])
        self.assertEqual(len(self.call("paper", **data)["paper"]["events"]),2)
        data["events"][1]["source"]=" "
        with self.assertRaises(ValueError):
            self.call("paper",**data)

    def test_native_scene_preflight(self):
        from tools.studio.director import preflight
        shot = dict(start=0,end=1)
        def validate(scene):
            preflight([dict(scene,id="test")],[shot])
        validate(dict(mode="physics",physics=dict(bodies=[dict(x=500,y=800,r=40)])))
        with self.assertRaisesRegex(ValueError,"test:"):
            validate(dict(mode="physics",physics=dict(bodies=[])))
        with self.assertRaisesRegex(ValueError,"test:"):
            validate(dict(mode="stage",stage=dict(objects=[dict(id="a",shape="bad")])))
