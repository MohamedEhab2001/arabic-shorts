"""Verify the shipped ES modules and injected paint API in a clean browser."""
import os
from pathlib import Path
import subprocess
import unittest


class PortableRig(unittest.TestCase):
    def test_browser(self):
        subprocess.run(["node", "--input-type=module", "-e", r"""
import {chromium} from 'playwright'
import {readFile} from 'node:fs/promises'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
try {
  const page=await browser.newPage()
  await page.route('**/*',async route=>{
    const p=new URL(route.request().url()).pathname
    if(p==='/')return route.fulfill({contentType:'text/html',body:'<canvas></canvas>'})
    if(!/^[/]sdk[/](kinematics[/])?[a-z-]+[.]mjs$/.test(p))return route.abort()
    await route.fulfill({contentType:'text/javascript',body:await readFile('.'+p)})
  })
  await page.goto('http://fixture.invalid/')
  await page.evaluate(async()=>{
    const {performer,compileMotion}=await import('/sdk/kinematics/index.mjs')
    const actor={id:'rig',revision:1,gear:[],height:1,palette:{ink:'#123456'},
                 floor:410,hip:24,span:49,thigh:115,shin:114,arm:98,fore:96}
    const sample=compileMotion({version:1,model:actor,cue:{actor:'rig',action:'sit'}})
    const paint=Object.fromEntries(['head','body','leg','shoe','sleeve','forearm','hand','accessory']
      .map(slot=>[slot,()=>{}]))
    paint.body=(ctx,spec,p)=>{
      ctx.fillStyle=spec.palette.ink
      ctx.fillRect(-10,p.chest[1],20,35)
    }
    const draw=performer(actor,paint),ctx=document.querySelector('canvas').getContext('2d')
    const frames=[0,2,0].map(t=>{
      ctx.clearRect(0,0,300,150)
      const result=draw(ctx,150,144,.32,sample(t).action)
      if(result.issues.length||!ctx.getImageData(0,0,300,150).data.some(v=>v))throw Error('empty or invalid')
      return ctx.canvas.toDataURL()
    })
    if(frames[0]!==frames[2]||frames[0]===frames[1])throw Error('motion or seek failed')
  })
} finally {
  await browser.close()
}
"""], cwd=Path(__file__).resolve().parents[1], check=True, timeout=60)
