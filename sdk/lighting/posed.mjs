// Project live painter poses through the same camera as exported shot actors.
// All local positions have already been rotated by the skeleton's facing.
import {projectActor} from './shot.mjs'
import {centers} from '../rig/skeleton.mjs'
import {placement} from '../rig/gear.mjs'
import {contactLayers} from '../kinematics/dynamics.mjs'
import {attach,plus,layers} from '../kinematics/integrity.mjs'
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
  const detail=[],detailSides=[]
  let side
  function segment(start,end,r){
    if(r>0&&Number.isFinite(r)){
      detail.push({a:screen(start),b:screen(end),r:r*scale*k})
      detailSides.push(side)
    }
  }
  for(const limb of p.limbs){
    side=limb.side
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
  const items=[],owners=[],gearItems=m.gear?.length?attach(m,p):[]
  if(options.protectProps!==undefined&&typeof options.protectProps!=='boolean')throw TypeError('Expected protectProps boolean')
  for(const extra of extras){
    const item=extra.item
    const dimensions=extra.dimensions??item?.dimensions
    if(!item||!(dimensions?.width>0&&dimensions.height>0))continue
    const anchor=item.world??world([item.x,item.y,item.depth??item.z??extra.z??0])
    if(![...anchor,dimensions.width,dimensions.height,item.tilt??0,item.scale??1].every(Number.isFinite)
       ||anchor.length<2||(item.scale??1)<=0)throw Error('Invalid prop projection')
    items.push({...item,world:anchor,dimensions})
    owners.push({z:extra.z??item.z??item.depth??anchor[2]??0})
  }
  for(const item of gearItems){
    const gear=item.gear
    const place=placement(p,item)
    const custom=options.gear?.[gear.id]??gear.dimensions
    const anchor=gear.anchor
    // Gear dimensions describe a centered drawing, prop dimensions use a
    // bottom pivot and half-width. Convert once, before camera projection.
    const relative=item.mount?[1.4*place.width,1.72]:anchor==='wrist'?[.54,.35]:
      gear.motion==='cloth'?[1.72,.82]:null
    if(!custom&&!relative)continue
    const flat=options.protectProps&&item.mount&&!place.far
    const width=custom?.width??(flat?1.76*place.width:relative?.[0])*m.span
    const height=custom?.height??(flat?1.8:relative?.[1])*m.span
    const [u,v,z]=custom?.at??place.at,angle=custom?.angle??place.angle
    if(!(width>0&&height>0)||![u,v,z,width,height,angle].every(Number.isFinite))throw Error('Invalid gear projection')
    const cy=v+(custom?.offsetY??(gear.motion==='cloth'?-.45*m.span:0))
    const centerDepth=item.mount&&place.far?Math.min(z,-m.span):z
    owners.push(item)
    items.push({dimensions:{width:width/2,height},tilt:angle,
      world:world([u-Math.sin(angle)*height/2,cy+Math.cos(angle)*height/2,centerDepth])})
  }
  const projection=projectActor(m,{x,y,scale:k,points,items},M)
  if(options.protectProps&&items.length){
    // Respect the same front/back order as the painter only when one side
    // of a comparison is a projected prop. All skeleton depths stay intact.
    const stack=contactLayers(layers(p,gearItems),a.contactPlanes)
    const order=(slot,side)=>stack.find(n=>n.slot===slot&&n.side===side)?.z
    const body=[order('body')]
    for(const s of [1,-1])for(const slot of ['leg','leg','sleeve','forearm','hand'])body.push(order(slot,s))
    body.push(order('head'))
    const index=projection.forms.length-items.length
    let hasFace=false
    for(const [i,item] of items.entries()){
      const owner=owners[i],form=projection.forms[index+i]
      form.order=owner.z
      if(!(owner.z>0)||owner.gear&&!owner.mount||owner.mount?.far)continue
      const angle=item.tilt??0,cs=Math.cos(angle),sn=Math.sin(angle)
      const extent=k*(item.scale??1)
      const u=extent*item.dimensions.width,v=extent*item.dimensions.height*.5
      // The local axes include reflection and shear. Compute their inverse
      // once here so a tilted panel casts no shade outside its own footprint.
      const ux=u*(M.a*cs+M.c*sn),uy=u*(M.b*cs+M.d*sn)
      const vx=v*(M.c*cs-M.a*sn),vy=v*(M.d*cs-M.b*sn)
      const det=ux*vy-vx*uy
      if(!Number.isFinite(det)||!det)throw Error('Invalid prop axes')
      form.face={flat:!!owner.mount,inv:[vy/det,-vx/det,-uy/det,ux/det],
        rx:Math.abs(ux)+Math.abs(vx),ry:Math.abs(uy)+Math.abs(vy),depth:Math.max(form.a[2],.72*m.span*scale*k)}
      hasFace=true
    }
    if(hasFace){
      body.forEach((z,i)=>{projection.forms[i].order=z})
      detail.forEach((v,i)=>{v.order=order('hand',detailSides[i])})
    }
  }
  projection.forms.push(...detail)
  return projection
}
