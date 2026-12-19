// Serve only the bundled modules, the explicit art directory and declared media.
// No listening port, external requests or implicit filesystem access from shot data.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {createInterface} from 'node:readline'
import {chromium} from 'playwright'

const here=path.dirname(fileURLToPath(import.meta.url))
const root=path.resolve(here,'../..')
const [source,work,mode,plugin]=process.argv.slice(2)
const data=JSON.parse(fs.readFileSync(source,'utf8'))
const media=new Map()
for (const k of ['background','logo','font']) {
  if (data[k]) media.set('/asset/'+k,path.resolve(path.dirname(source),data[k]))
}
function moduleFile(url) {
  if (url==='/three') return path.join(root,'node_modules/three/build/three.module.js')
  if (media.has(url)) return media.get(url)
  if (url==='/sdk/lighting/daylight.json') return path.join(root,'sdk/lighting/daylight.json')
  if (!url.endsWith('.mjs')) return null
  const dirs={'/engine/':here,'/sdk/':path.join(root,'sdk')}
  if (plugin) dirs['/art/']=path.dirname(path.resolve(plugin))
  for (const [prefix,base] of Object.entries(dirs)) {
    if (!url.startsWith(prefix)) continue
    const file=fs.realpathSync(path.resolve(base,url.slice(prefix.length)))
    if (file.startsWith(fs.realpathSync(base)+path.sep)) return file
  }
}
const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH||undefined, headless:true,
  args:mode==='advanced'?['--enable-unsafe-swiftshader']:['--disable-gpu']
})
try {
  const page=await browser.newPage({serviceWorkers:'block'})
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url())
    if (url.origin!=='https://shot.invalid') return route.abort()
    if (url.pathname==='/') return route.fulfill({contentType:'text/html',body:'<!doctype html>'})
    let file
    try { file=moduleFile(decodeURIComponent(url.pathname)) } catch {}
    if (!file) return route.abort()
    return route.fulfill({path:file,...(file.endsWith('.js')||file.endsWith('.mjs')?{contentType:'text/javascript'}:{})})
  })
  await page.goto('https://shot.invalid/')
  await page.evaluate(async ({data,mode,art})=>{
    const {setup}=await import('/engine/canvas.mjs')
    const adapter=art?await import('/art/'+encodeURIComponent(art)):null
    const advanced=mode==='advanced'?(await import('/engine/advanced.mjs')).makeAdvanced(await import('/three'),data.width,data.height):null
    if(mode==='stage'){
      const size=Math.max(data.width,data.height)
      const draw=await setup({...data,width:size,height:size},'cinematic',null,null)
      window.paint=row=>Object.fromEntries(row.players.map((a,i)=>{
        const span=(data.actors[a.actor].floor+data.actors[a.actor].span*3.5)*a.scale*1.4
        const camera={x:a.x,y:a.y-.45*span,zoom:size/span}
        const {subject}=draw({...row,players:[a],camera})
        return ['plate'+i,subject]
      }))
    }else window.paint=await setup(data,mode,adapter,advanced)
  },{data,mode,art:plugin?path.basename(plugin):null})
  const input=createInterface({input:fs.createReadStream(path.join(work,'timeline.jsonl')),crlfDelay:Infinity})
  for await (const line of input) {
    const row=JSON.parse(line)
    const result=await page.evaluate(row=>window.paint(row),row)
    for (const [dir,png] of Object.entries(result)) {
      const dest=path.join(work,dir)
      fs.mkdirSync(dest,{recursive:true})
      fs.writeFileSync(path.join(dest,String(row.frame).padStart(6,'0')+'.png'),Buffer.from(png.split(',')[1],'base64'))
    }
  }
} finally {
  await browser.close()
}
