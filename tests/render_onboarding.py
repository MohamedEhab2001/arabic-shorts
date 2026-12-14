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
            values = json.loads(subprocess.check_output(["node","-e",js,editor.as_uri(),report.as_uri()],cwd=ROOT))
            character.validate(values)
