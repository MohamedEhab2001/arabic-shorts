import {gait} from '../kinematics/integrity.mjs'
import {ramp} from '../kinematics/dynamics.mjs'

const finite=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)
// Segment from foot centre to foot centre, Y up. Expand only obstacles
// intersecting the vertical support band. Touching an edge and walking
// parallel to it is safe. The envelope is conservative at convex corners.
export function sweepRoute(from,to,half,height,boxes){
 if(![from,to].every(finite)||from[1]!==to[1]||!Number.isFinite(height)||height<=0||
    !Array.isArray(half)||half.length!==2||half.some(x=>!(x>0&&Number.isFinite(x)))||
    !Array.isArray(boxes))throw RangeError('Invalid route dimensions')
 let fraction=1,stop=null
 const ids=new Set()
 for(const {id,min,max} of boxes){
   if(typeof id!=='string'||!id.length||ids.has(id)||![min,max].every(finite)||
      min.some((v,j)=>max[j]<=v))throw Error('Invalid solid')
   ids.add(id)
   if(min[1]>=from[1]+height||max[1]<=from[1])continue
   let a=-Infinity,b=Infinity
   for(const k of [0,2]){
     const x=from[k],v=to[k]-x,r=half[k/2]
     const lo=min[k]-r,hi=max[k]+r
     if(v===0){
       if(x<=lo||x>=hi){a=Infinity;break}
       continue
     }
     const u=(lo-x)/v,w=(hi-x)/v
     a=Math.max(a,Math.min(u,w))
     b=Math.min(b,Math.max(u,w))
   }
   if(a>=b||b<=0)continue
   if(a<0)throw RangeError('Overlapping start at '+id)
   if(a<fraction){fraction=a;stop=id}
 }
 return {fraction,stop,to:from.map((x,i)=>x+fraction*(to[i]-x))}
}

// The stride clock integrates speed, including braking. Re-evaluating a
// frame has no effect on another player or on subsequent seeks.
export function approach(model,{from,to,boxes=[],unitsPerMetre=1,run=false,
   half,height,brake=run?.48:.35}){
 const u=unitsPerMetre,L=model.thigh+model.shin
 if(![u,L,model.span,brake].every(v=>v>0&&Number.isFinite(v)))throw RangeError('Invalid traveller')
 const radius=Math.max(1.6*model.span,.45*L)/u
 const bound=half??[radius,radius]
 const hit=sweepRoute(from,to,bound,height??(model.floor+model.span*4)/u,boxes)
 from=[...from]
 const d=to.map((v,i)=>v-from[i]),length=Math.hypot(...d)
 const distance=length*hit.fraction,cruise=gait(0,run,model).speed/u
 if(!(cruise>0&&Number.isFinite(cruise))||!length)throw RangeError('Invalid stride or zero path')
 const yaw=Math.atan2(d[0],d[2])*180/Math.PI
 const span=Math.min(brake,2*distance/cruise)
 const start=Math.max(0,distance/cruise-.5*span)
 const duration=start+span
 function sample(t){
   if(!Number.isFinite(t)||t<0)throw RangeError('Invalid time')
   const b=span?Math.min(1,Math.max(0,(t-start)/span)):1
   const v=1-ramp(b)
   const travel=Math.min(distance,cruise*(Math.min(start,t)+span*(b-b**3+.5*b**4)))
   const position=t>=duration?[...hit.to]:from.map((x,j)=>x+d[j]*travel/length)
   const q=4*b*(1-b),clock=travel/cruise
   const action={move:run?'run':'walk',time:clock,drive:v,yaw,look:yaw,
     drop:L*((run?.11:.04)*q+.015*(1-v)),lean:L*((run?.105:.04)*v+.07*q),
     kneeOut:.1+.18*(1-v),dynamic:true,
     follow:{cloth:.69*v-.29*q,hem:.43*v-.11*q,bag:.18*v-.38*q}}
   return {position,velocity:d.map(a=>a*cruise*v/length),action,stopped:t>=duration}
 }
 return {sample,duration,distance,stop:hit.stop}
}
