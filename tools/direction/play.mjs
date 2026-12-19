import {preview} from '../environment/render.mjs'
import {validatePlan,viewAt} from '../../sdk/direction/index.mjs'

// Consumer supplies rendered RGBA character poses keyed by source time.
// Give every distinct pose its own key. Only visible poses are drawn.
export async function play(world,plan,{width=1280,height=Math.round(width/plan.aspect),
 look=world.look,shadowSize=1536,landmarks,pose,write,from=0,to=plan.frames}={}){
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||height<=0||width<=0||
    Math.abs(height*plan.aspect-width)>1||![from,to].every(Number.isSafeInteger)||
    from<0||from>=to||to>plan.frames||typeof pose!=='function'||typeof write!=='function')
   throw Error('Invalid stage settings')
 const report=validatePlan(plan,{solids:world.solids,landmarks})
 if(!report.passed)throw Error('Stage blocked '+JSON.stringify(report.issues.slice(0,5)))
 const job=await preview(world,{width,height,shadowSize}),loaded=new Set()
 try{
  for(let frame=from;frame<to;frame++){
   const sample=viewAt(plan,frame)
   const angle=Math.atan2(sample.view.from[0]-sample.view.to[0],sample.view.from[2]-sample.view.to[2])*180/Math.PI
   const cast=[]
   for(const actor of plan.actors){
    const {key,png,height:h,width:w,offset=0,yaw=angle}=await pose(actor,sample)
    if(typeof key!=='string'||!key)throw Error('Missing pose key')
    const id=JSON.stringify([actor.id,key])
    if(!loaded.has(id)){
     await job.plate(id,png,{height:h,width:w})
     loaded.add(id)
    }
    const at=[...actor.at];at[1]+=offset
    cast.push({id,at,yaw})
   }
   await write(await job.frame(sample.view,look,cast),sample)
  }
 }finally{await job.close()}
 return {frames:to-from,poses:loaded.size}
}
