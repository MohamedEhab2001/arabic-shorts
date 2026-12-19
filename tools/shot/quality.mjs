// Standalone preflight for a resolved manifest, or a checked timeline for delivery.
import fs from 'node:fs'
import path from 'node:path'
import {sampler} from './export.mjs'
import {qualityGate,requirePass} from '../../sdk/quality/gate.mjs'

const [source,output,timeline]=process.argv.slice(2)
if(!source||!output)throw Error('Expected resolved shot and new quality report paths')
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
const data=read(source),frames=Math.round(data.duration*data.fps)
const speech=data.speech?read(path.resolve(path.dirname(source),data.speech)):[]
const gate=qualityGate({frames}),actors=[]
let cut=0
function inspect(model,pose,player,errors){
  const volumes={},pairs=[]
  for(const item of player.items){
    const {width,height}=data.objects[item.id]
    if(!(width>0&&height>0&&item.scale>0))continue
    // Manifest loads use a bottom pivot and width is the lateral grip offset.
    // Scope swept props to the active cut to avoid bridging camera changes.
    const key='prop/'+cut+'/'+item.id,r=Math.min(width,height/2)*item.scale
    const at=d=>[item.x+Math.sin(item.tilt)*d,item.y-Math.cos(item.tilt)*d,item.depth]
    volumes[key]={a:at(r),b:at(height*item.scale-r),r}
    for(const side of [-1,1])pairs.push({a:side+'/shoulder',b:key})
    if(item.up!=null&&data.objects[item.id].contact){
      for(const a of ['torso','-1/upper','1/upper','-1/fore','1/fore'])pairs.push({a,b:key})
    }
  }
  actors.push({id:player.actor,model,pose,volumes,pairs,issues:errors.map(code=>({code}))})
}
const sample=sampler(data,speech,inspect)
const fd=timeline?fs.openSync(timeline,'wx'):null
try{
  for(let i=0;i<frames;i++){
    while(i/data.fps>=data.clips[cut].end)cut++
    actors.length=0
    const row=sample(i)
    gate.frame(i,actors)
    if(fd!==null)fs.writeFileSync(fd,JSON.stringify(row)+'\n')
  }
}finally{
  if(fd!==null)fs.closeSync(fd)
}
const report=gate.report()
fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n',{flag:'wx'})
requirePass(report)
