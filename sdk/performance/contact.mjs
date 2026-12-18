// All capsule coordinates are in the same (rotated, actor-local) space as pose().
import {audit,pose,distance,plus} from '../kinematics/integrity.mjs'
import {clearance} from '../kinematics/skeleton.mjs'
export const pinned = h => !!(h?.object || h?.graspAt || h?.planted || h?.at || h?.fk?.goal)
export const support = (a,c) => !!(c.locked || a.gravityAngle!=null || c.fallTime!=null)
const gap = (a,b) => clearance(a.a,a.b,a.r,b.a,b.b,b.r)
export function contacts(m,p,props=[],padding=0){
  const chest={a:p.chest,b:[0,m.pelvisY??146,0],r:m.span*.58+padding}
  const surfaces=[chest,...props]
  for(const s of surfaces){
    if(![s.a,s.b].every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite))
       || !Number.isFinite(s.r)||s.r<0)throw Error('capsule')
  }
  const result={}
  for(const {arm,side} of p.limbs){
    const sleeve={a:arm.joint,b:arm.tip,r:.085*m.fore+padding}
    const shoulder={a:arm.root,b:arm.joint,r:.105*m.arm+padding}
    surfaces.forEach((s,i)=>{
      result[side+'/fore/'+i]=gap(sleeve,s)
      if(i)result[side+'/upper/'+i]=gap(shoulder,s)
    })
  }
  props.forEach((s,i)=>{result['body/'+i]=gap(chest,s)})
  return result
}
// Existing authored intersections are reported, never used as a reason to move a grip.
// Reject a correction if it introduces penetration or makes existing overlap worse.
export function safe(m,base,next,c={}){
  const before=pose(m,base), after=pose(m,next)
  if(audit(m,after).length)return false
  const opt=[c.colliders??[],c.padding??m.span*.025]
  const old=contacts(m,before,...opt), proposed=contacts(m,after,...opt)
  if(Object.keys(old).some(k=>proposed[k]<Math.min(0,old[k])-1e-6))return false
  for(const [i,l] of before.limbs.entries()){
    const b=after.limbs[i]
    const point=(p,a,v)=>plus(v,[(a.shift||0)*p.dir.c,p.offset,0])
    const delta=(v,w)=>distance(point(before,base,v),point(after,next,w))
    if((base.feet||l.foot.plant)&&delta(l.leg.tip,b.leg.tip)>1e-5)return false
    if(pinned(base.hands?.[l.side])&&delta(l.arm.tip,b.arm.tip)>1e-5)return false
  }
  return true
}
