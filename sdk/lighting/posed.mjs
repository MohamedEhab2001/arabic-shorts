// Project live painter poses through the same camera as exported shot actors.
// All local positions have already been rotated by the skeleton's facing.
import {projectActor} from './shot.mjs'
import {centers} from '../rig/skeleton.mjs'
import {placement} from '../rig/gear.mjs'
import {attach,plus} from '../kinematics/integrity.mjs'
import {projectHand} from '../kinematics/digits.mjs'

export function projectPose(m,p,a,x,y,k,M,extras=[],options={}){
  const scale=Math.hypot(M.a,M.b)
  if(![x,y,k,M.a,M.b,M.c,M.d,M.e,M.f,scale].every(Number.isFinite)||
      k<=0||scale<=0||Math.abs(M.a*M.d-M.b*M.c)<1e-10)throw Error('Invalid projection')
  const origin=[x+k*(a.shift??0)*p.dir.c,y+k*(p.offset-m.floor)]
  const world=([u,v,z=0])=>[origin[0]+k*u,origin[1]+k*v,k*z]
  const screen=v=>{
    const [u,w,z]=world(v)
    return [M.a*u+M.c*w+M.e,M.b*u+M.d*w+M.f,scale*z]
  }
  const {neck,pelvis}=centers(m,p)
  const head=options.head??[neck[0],p.chest[1]-(m.headOffset??2.25*m.span),neck[2]+.24*m.span]
  const points={head:world(head),chest:world(p.chest),pelvis:world(pelvis)}
  const detail=[]
  function segment(start,end,r){
    if(r>0&&Number.isFinite(r))detail.push({a:screen(start),b:screen(end),r:r*scale*k})
  }
  for(const limb of p.limbs){
    const tag=limb.side===1?'L.':'R.'
    for(const part of ['arm','leg'])for(const joint of ['root','joint','tip']){
      points[tag+part+'.'+joint]=world(limb[part][joint])
    }
    const h=limb.hand
    if(!h)continue
    const joint=v=>plus(limb.arm.tip,projectHand(h,v))
    for(const digit of h.joints){
      const xyz=digit.points.map(joint)
      for(const [i,point] of xyz.entries()){
        points[tag+digit.name+'.'+i]=world(point)
        if(i)segment(xyz[i-1],point,digit.radius*h.spec.scale)
      }
    }
    if(h.object)segment(joint(h.object.a),joint(h.object.b),h.object.radius*h.spec.scale)
  }
  const items=[]
  for(const extra of extras){
    const item=extra.item
    const dimensions=extra.dimensions??item?.dimensions
    if(!item||!(dimensions?.width>0&&dimensions.height>0))continue
    const anchor=item.world??world([item.x,item.y,item.depth??item.z??extra.z??0])
    if(![...anchor,dimensions.width,dimensions.height,item.tilt??0,item.scale??1].every(Number.isFinite)
       ||anchor.length<2||(item.scale??1)<=0)throw Error('Invalid prop projection')
    items.push({...item,world:anchor,dimensions})
  }
  for(const item of m.gear?.length?attach(m,p):[]){
    const gear=item.gear
    const place=placement(p,item)
    const custom=options.gear?.[gear.id]??gear.dimensions
    const anchor=gear.anchor
    // Gear dimensions describe a centered drawing, prop dimensions use a
    // bottom pivot and half-width. Convert once, before camera projection.
    const relative=item.mount?[1.4*place.width,1.72]:anchor==='wrist'?[.54,.35]:
      gear.motion==='cloth'?[1.72,.82]:null
    if(!custom&&!relative)continue
    const width=custom?.width??relative?.[0]*m.span
    const height=custom?.height??relative?.[1]*m.span
    const [u,v,z]=custom?.at??place.at,angle=custom?.angle??place.angle
    if(!(width>0&&height>0)||![u,v,z,width,height,angle].every(Number.isFinite))throw Error('Invalid gear projection')
    const cy=v+(custom?.offsetY??(gear.motion==='cloth'?-.45*m.span:0))
    const centerDepth=item.mount&&place.far?Math.min(z,-m.span):z
    items.push({dimensions:{width:width/2,height},tilt:angle,
      world:world([u-Math.sin(angle)*height/2,cy+Math.cos(angle)*height/2,centerDepth])})
  }
  const projection=projectActor(m,{x,y,scale:k,points,items},M)
  projection.forms.push(...detail)
  return projection
}
