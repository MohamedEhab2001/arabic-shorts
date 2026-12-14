"""Check the offline tools with the same Chromium dependency as the renderer."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from tools import channels, character

ROOT = channels.ROOT


class OfflineTools(unittest.TestCase):
    def test_editor_export_and_plan(self):
        with tempfile.TemporaryDirectory() as tmp:
            from unittest.mock import patch
            from tools import authoring
            with patch.object(channels, "ROOT", Path(tmp)):
                for name in ("styles", "assets"):
                    (Path(tmp)/name).symlink_to(ROOT/name)
                preview = authoring.preview("test", {"mode":"light","approved":{"discovery":{"name":"قناة"}}}, "local")
            editor = Path(tmp)/"design.html"
            report = Path(tmp)/"report.html"
            editor.write_text(character.editor({"hair":"curls"}, "#ffbb12"))
            subprocess.check_output([sys.executable,"shorts.py","plan","examples/men-gowwa.brief.json",
                                     "--html",str(report)],cwd=ROOT)
            js = """
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined});
  try {
    const page=await browser.newPage({viewport:{width:390,height:840}});
    page.setDefaultTimeout(5000);
    await page.context().setOffline(true);
    await page.goto(process.argv[3]);
    await page.waitForSelector("article canvas");
    assert.equal(await page.locator("article").count(),3);
    await page.locator("select").first().selectOption("Cairo");
    assert.match(await page.locator("pre").first().textContent(),/Cairo/);
    await page.evaluate(()=>{
      window.usedFonts=[];
      const draw=CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText=function(...args){
        window.usedFonts.push([args[0],this.font]);
        return draw.apply(this,args);
      };
    });
    await page.locator("select").first().selectOption("Alexandria");
    assert.match(await page.evaluate(()=>window.usedFonts.find(([label])=>label==="قناة")[1]),/(bold|700) 80px Alexandria/);
    assert.match(await page.locator("pre").first().textContent(),/Alexandria/);
    assert.ok(await page.evaluate(()=>[...document.fonts].some(f=>f.family==="Alexandria" && f.status==="loaded")));
    assert.match(await page.locator("canvas").first().evaluate(c=>c.getContext("2d").font),/(bold|700) 47px Cairo/);
    await page.goto(process.argv[1]);
    await page.click('#full');
    await page.click('[value="square"]');
    const download=page.waitForEvent('download');
    await page.click('#save');
    const path=await (await download).path();
    const design=JSON.parse(require('fs').readFileSync(path,'utf8'));
    assert.equal(design.hair,'curls');
    assert.equal(design.glasses,'square');
    await page.goto(process.argv[2]);
    assert.equal(await page.textContent('#score'),'75%');
    for(const [key,value] of Object.entries({episodes:3,setup_tokens:800,
          standalone_per_episode:1000,engine_per_episode:600}))
      await page.fill('#'+key,String(value));
    assert.match(await page.textContent('#result'),/13.33/);
    process.stdout.write(JSON.stringify(design));
  } finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
"""
            values = json.loads(subprocess.check_output(["node","-e",js,editor.as_uri(),report.as_uri(),Path(preview["open"]).as_uri()],cwd=ROOT))
            character.validate(values)


class Pilot(unittest.TestCase):
    def test_review_real_mp4_before_production(self):
        import numpy as np
        from unittest.mock import patch
        import shorts
        from tools import onboarding as ob
        from test_onboarding import ANSWERS
        with tempfile.TemporaryDirectory() as tmp, patch.object(channels, "ROOT", Path(tmp)), \
                patch.object(shorts, "ROOT", Path(tmp)):
            root = Path(tmp)
            for name in ("styles", "engine", "assets", "node_modules"):
                (root / name).symlink_to(ROOT / name)
            key = "review"
            folder = ob.path(key).parent / "episodes" / "trial"
            folder.mkdir(parents=True)
            channels.write_profile(ob.path(key), dict(ob.initial(), mode="light"))
            for step, value in ANSWERS.items():
                proposal = dict(value, font="Alexandria", logo="later") if step == "visual" else value.copy()
                draft = ob.change(key, ob.read(key), "propose", step, proposal)
                ob.change(key, ob.read(key), "approve", step, revision=draft["revision"])
            starter = channels.read(ROOT / "styles/ink-pop/starter.json")
            starter["lite"] = starter["lite"][:1]
            channels.write_profile(folder / "episode.json", dict(starter, id="trial", channel=key))
            ep = channels.load(folder)
            signal = .35 * np.sin(np.arange(shorts.SR) * (2 * np.pi * 360 / shorts.SR))
            with patch.object(shorts, "scene_audio", return_value=[signal]) as voice:
                with self.assertRaises(ValueError):
                    shorts.build_variant(folder, ep, "egy", False, "mock", 3)
                voice.assert_not_called()
                shorts.build_variant(folder, ep, "egy", False, "mock", 3, pilot=True)
            data = ob.read(key)
            with self.assertRaises(ValueError):
                ob.guard(ep)
            ob.change(key, data, "approve", "pilot", revision=ob.token(key, data))
            ob.guard(ep)
