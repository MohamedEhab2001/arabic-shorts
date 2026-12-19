// Local, data-only environment preview. Only bundled modules are visible to the page.
import {chromium} from 'playwright'
import fs from 'node:fs'
import {lossless,validPNG} from './png.mjs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../../',import.meta.url))
const files=['/sdk/environment/focus.mjs','/sdk/environment/view.mjs','/sdk/environment/kit.mjs','/sdk/lighting/daylight.mjs',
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
    globalThis.plates=new Map()
    globalThis.stage=createStage(T,document.querySelector('canvas'),data,opts)
  },options)
  return {
   async plate(id,png,config){
    await page.evaluate(async ([id,src,c])=>{
     if(plates.has(id))throw Error('Duplicate plate')
     const im=new Image();im.src=src;await im.decode()
     const plane=stage.addActor(im,{...c,at:[0,0,0]})
     plane.visible=false;plates.set(id,{plane,height:c.height})
    },[id,'data:image/png;base64,'+png.toString('base64'),config])
   },
   async updatePlate(id,png){
    await page.evaluate(async ([id,src])=>{
     const entry=plates.get(id)
     if(!entry)throw Error('Unknown plate')
     const image=new Image();image.src=src;await image.decode()
     const map=entry.plane.material.map
     map.image=image;map.needsUpdate=true
    },[id,'data:image/png;base64,'+png.toString('base64')])
   },
   async add(png,config){
    await page.evaluate(async ([src,c])=>{
     const im=new Image();im.src=src;await im.decode();stage.addActor(im,c)
    },['data:image/png;base64,'+png.toString('base64'),config])
   },
   async frame(view=world.camera,look=world.look,cast=[]){
    const url=await page.evaluate(([c,p,cast])=>{
     for(const {plane} of plates.values())plane.visible=false
     for(const {id,at,yaw=0} of cast){
      const entry=plates.get(id)
      if(!entry||entry.plane.visible||!Array.isArray(at)||at.length!==3||
         !at.every(Number.isFinite)||!Number.isFinite(yaw))throw Error('Invalid cast placement')
      const {plane,height}=entry
      plane.visible=true;plane.position.set(...at);plane.position.y+=height/2
      plane.rotation.y=yaw*Math.PI/180
     }
     return stage.draw(c,p).toDataURL('image/png')
    },[view,look,cast])
    if(errors.length)throw Error(errors.join('\n'))
    const png=Buffer.from(url.split(',')[1],'base64')
    const {width=1280,height=720}=options
    if(validPNG(png,width,height))return png
    const bytes=await page.evaluate(()=>{
     const canvas=document.querySelector('canvas'),copy=document.createElement('canvas')
     copy.width=canvas.width;copy.height=canvas.height
     const ctx=copy.getContext('2d')
     ctx.drawImage(canvas,0,0)
     const raw=ctx.getImageData(0,0,copy.width,copy.height).data
     let binary=''
     for(let i=0;i<raw.length;i+=16384)binary+=String.fromCharCode(...raw.subarray(i,i+16384))
     return btoa(binary)
    })
    const repaired=lossless(Buffer.from(bytes,'base64'),width,height)
    if(!validPNG(repaired,width,height))throw Error('PNG integrity check failed')
    return repaired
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
