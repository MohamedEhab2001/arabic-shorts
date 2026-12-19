import {clearance} from '../kinematics/skeleton.mjs'
import {distance} from '../kinematics/integrity.mjs'

function shape({a,b,r}){
 if(![a,b].every(x=>Array.isArray(x)&&x.length===3&&x.every(Number.isFinite))||
    !Number.isFinite(r)||r<0)throw TypeError('Invalid contact volume')
}
const point=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
const lerp=(a,b,t)=>({a:point(a.a,b.a,t),b:point(a.b,b.b,t),r:a.r+(b.r-a.r)*t})
const speed=(a,b)=>Math.max(distance(a.a,b.a),distance(a.b,b.b))+Math.abs(a.r-b.r)
// Sweep two linearly moving capsules. A speed bound lets us skip intervals
// that cannot touch. Unresolved near-tangencies get flagged for review.
export function sweep(a,b,c=a,d=b,pad=0){
 for(const v of [a,b,c,d])shape(v)
 if(!Number.isFinite(pad)||pad<0)throw RangeError('Invalid contact margin')
 const travel=speed(a,c)+speed(b,d)
 let gap=Infinity,at=0,uncertain=false
 function sample(t){
   const x=lerp(a,c,t),y=lerp(b,d,t)
   const g=clearance(x.a,x.b,x.r,y.a,y.b,y.r)-pad
   if(g<gap){gap=g;at=t}
   return g
 }
 function visit(lo,hi,depth){
   const t=(lo+hi)/2,mid=sample(t)
   if(mid<0||mid>=travel*(hi-lo)/2||gap<0)return
   if(depth===10){uncertain=true;return}
   visit(lo,t,depth+1);visit(t,hi,depth+1)
 }
 sample(0);sample(1)
 if(travel>0&&gap>=0)visit(0,1,0)
 return {gap,at,status:gap<0?'overlap':uncertain?'review':'clear'}
}
// Volumes must be in the same camera-local space as pose(). Author explicit
// pairs for contact (collar on chest, hand on handle, etc.) rather than
// globally disabling an entire limb.
export function volumesFor(model,p){
 const s=model.span,hip=[0,model.pelvisY??146,0],v={torso:{a:p.chest,b:hip,r:s*.54}}
 for(const {arm,leg,side} of p.limbs){
   for(const [key,a,b,r] of [['upper',arm.root,arm.joint,.10*model.arm],['fore',arm.joint,arm.tip,.083*model.fore],
      ['thigh',leg.root,leg.joint,.11*model.thigh],['shin',leg.joint,leg.tip,.08*model.shin],
      ['shoulder',arm.root,arm.root,.23*s]])v[side+'/'+key]={a,b,r}
 }
 return v
}
export function intersections(volumes,pairs,previous=null){
 const issues=[]
 for(const {a,b,pad=0,allow=0} of pairs){
   if(a===b||!Object.hasOwn(volumes,a)||!Object.hasOwn(volumes,b)||!Number.isFinite(allow)||allow<0)throw Error('Invalid collision pair')
   const u=volumes[a],v=volumes[b]
   const hit=sweep(previous?.[a]??u,previous?.[b]??v,u,v,pad)
   if(hit.gap< -allow||hit.status==='review')issues.push({...hit,a,b,allow})
 }
 return issues
}
