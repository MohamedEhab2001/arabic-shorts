// A production scene has a single continuous cast, with one or more camera beats.
import fs from 'node:fs'
import path from 'node:path'
import {preview} from '../environment/render.mjs'
import {sweepRoute} from '../../sdk/physics/travel.mjs'
import {planShots,viewAt,obstruction,screen} from '../../sdk/direction/index.mjs'
import {validPNG} from '../environment/png.mjs'
const [work,file]=process.argv.slice(2)
const read=name=>JSON.parse(fs.readFileSync(path.join(work,name+'.json'),'utf8'))
const scene=read('scene'),data=read('resolved'),world=JSON.parse(fs.readFileSync(file,'utf8'))
const {width,height,duration,fps}=data,frames=Math.round(duration*fps)
const actors=scene.marks,solids=world.solids
if(!world.meshes?.length||!solids?.length)throw Error('Set needs geometry and collision bounds')
const ids=data.clips[0].players.map(a=>a.actor)
if(actors.length!==ids.length||actors.some((a,i)=>a.id!==ids[i]))throw Error('Marks must follow performer order')
const plan=await planShots({actors,beats:scene.beats,aspect:width/height,frames,fps,solids})
const rows=fs.readFileSync(path.join(work,'timeline.jsonl'),'utf8').trim().split('\n').map(JSON.parse)
if(rows.length!==frames)throw Error('Missing poses')
const previous=new Map()
const samples=rows.map((row,i)=>{
 const view=structuredClone(viewAt(plan,i).view)
 const yaw=Math.atan2(view.from[0]-view.to[0],view.from[2]-view.to[2])*180/Math.PI
 const cast=actors.map(({id,at,size},j)=>{
  const p=row.players[j],start=rows[0].players[j],model=data.actors[id]
  if(p.actor!==id||!p.action.view||p.scale!==start.scale)throw Error('Expected constant-scale rigged performance')
  const units=size/((model.floor+model.span*3.5)*p.scale)
  const x=at[0]+(p.x-start.x)*units,y=at[1]-(p.y-start.y)*units,z=at[2]
  const last=previous.get(id)??[x,y,z]
  const base=Math.min(y,last[1])
  const hit=sweepRoute([last[0],base,last[2]],[x,base,z],[size*.14,size*.12],
    size+Math.abs(y-last[1]),solids)
  if(hit.stop)throw Error('Actor '+id+' intersects '+hit.stop+' at frame '+i)
  previous.set(id,[x,y,z])
  return {id,at:[x,y-size*.07,z],yaw}
 })
 if(actors.length===1){
  const dx=cast[0].at[0]-actors[0].at[0]
  view.from=[view.from[0]+dx,...view.from.slice(1)]
  view.to=[view.to[0]+dx,...view.to.slice(1)]
  if(obstruction(view.from,view.to,solids,.05))throw Error('Blocked tracking camera at '+i)
 }
 return {cast,view}
})
// Widen an entire shot once. Per-frame lens changes would pump during a reach.
const framing=[]
for(const shot of plan.shots){
 let expansion=1,corners=0
 for(let i=shot.source;i<shot.source+shot.frames;i++){
  const {cast,view}=samples[i],p=rows[i].players[shot.subject]
  const mark=actors[shot.subject],plane=cast[shot.subject],angle=plane.yaw*Math.PI/180
  const model=data.actors[p.actor],u=mark.size/((model.floor+model.span*3.5)*p.scale)
  for(const item of p.items){
   const obj=data.objects[item.id]
   if(!obj.artwork)continue
   const c=Math.cos(item.tilt),s=Math.sin(item.tilt)
   for(const x of [-obj.width,obj.width])for(const y of [-obj.height,0]){
    const dx=(item.world[0]-p.x+(x*c-y*s)*item.scale*p.scale)*u
    const dy=(item.world[1]-p.y+(x*s+y*c)*item.scale*p.scale)*u
    const at=[plane.at[0]+dx*Math.cos(angle),plane.at[1]+mark.size*.07-dy,plane.at[2]-dx*Math.sin(angle)]
    const point=screen(view,at,width/height)
    expansion=Math.max(expansion,Math.abs(point.x-.5)/.445,Math.abs(point.y-.5)/.405)
    corners++
   }
  }
 }
 if(expansion>1.8)throw Error('Reblock held prop for shot at '+shot.source)
 if(expansion>1)for(let i=shot.source;i<shot.source+shot.frames;i++){
  const v=samples[i].view
  v.fov=360/Math.PI*Math.atan(Math.tan(v.fov*Math.PI/360)*expansion)
  v.mm/=expansion
 }
 framing.push({source:shot.source,corners,expansion})
}
const job=await preview(world,{width,height,shadowSize:2048})
const out=path.join(work,'frames')
fs.mkdirSync(out)
let plates=0
try{
 for(const [i,{cast,view}] of samples.entries()){
  const name=String(i).padStart(6,'0')+'.png'
  for(const [j,{id,size}] of actors.entries()){
   const png=fs.readFileSync(path.join(work,'plate'+j,name))
   if(!validPNG(png,Math.max(width,height),Math.max(width,height)))throw Error('Invalid actor image '+name)
   if(i===0)await job.plate(id,png,{height:size*1.4})
   else await job.updatePlate(id,png)
   plates++
  }
  const image=await job.frame(view,data.lights.illustration.daylight,cast)
  fs.writeFileSync(path.join(out,name),image,{flag:'wx'})
 }
}finally{await job.close()}
fs.writeFileSync(path.join(work,'stage.json'),JSON.stringify({frames,plates,framing,solids:solids.length,
 lighting:data.lights.illustration.daylight,mode:plan.mode,shots:plan.shots}),{flag:'wx'})
