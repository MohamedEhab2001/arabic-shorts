// Local, data-only environment preview. Only bundled modules are visible to the page.
import {chromium} from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../../',import.meta.url))
const files=['/sdk/environment/view.mjs','/sdk/environment/kit.mjs','/sdk/lighting/daylight.mjs',
 '/sdk/lighting/daylight.json','/node_modules/three/build/three.module.js']
export async function preview(world,options={}){
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,
   args:process.env.SHORTS_SOFTWARE_GL==='1'?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]})
 try{
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(-1000))})
  await page.route('**/*',route=>{
    const url=new URL(route.request().url())
    if(url.origin!=='https://sets.invalid')return route.abort()
    if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><canvas></canvas>'})
    if(url.pathname==='/scene.json')return route.fulfill({contentType:'application/json',body:JSON.stringify(world)})
    if(!files.includes(url.pathname))return route.abort()
    return route.fulfill({path:path.join(root,url.pathname),contentType:url.pathname.endsWith('.json')?'application/json':'text/javascript'})
  })
  await page.goto('https://sets.invalid')
  await page.evaluate(async opts=>{
    const T=await import('/node_modules/three/build/three.module.js')
    const {createStage}=await import('/sdk/environment/view.mjs')
    const data=await (await fetch('/scene.json')).json()
    globalThis.stage=createStage(T,document.querySelector('canvas'),data,opts)
  },options)
  return {
   async add(png,config){
    await page.evaluate(async ([src,c])=>{
     const im=new Image();im.src=src;await im.decode();stage.addActor(im,c)
    },['data:image/png;base64,'+png.toString('base64'),config])
   },
   async frame(view=world.camera,look=world.look){
    const url=await page.evaluate(([c,p])=>stage.draw(c,p).toDataURL('image/png'),[view,look])
    if(errors.length)throw Error(errors.join('\n'))
    return Buffer.from(url.split(',')[1],'base64')
   },
   close:()=>browser.close()
  }
 }catch(e){await browser.close();throw e}
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const [src,dest,period]=process.argv.slice(2)
 if(!src||!dest?.endsWith('.png')||fs.existsSync(dest))throw Error('Provide a set JSON and an unused PNG path')
 const data=JSON.parse(fs.readFileSync(src,'utf8')),job=await preview(data)
 try{fs.writeFileSync(dest,await job.frame(data.camera,period),{flag:'wx'})}finally{await job.close()}
}
