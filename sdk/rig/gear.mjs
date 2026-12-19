import {suspension} from '../kinematics/carrier.mjs'
import {bake} from '../kinematics/follow.mjs'
import {wrap,attach} from '../kinematics/integrity.mjs'

const motion={
  cloth:{frequency:2.85,damping:.66,gain:.24,limit:.44},
  bag:{frequency:2.1,damping:.55,gain:.22,limit:.48},
  hem:{frequency:3.6,damping:.73,gain:.2,limit:.43},
  jewel:{frequency:2.6,damping:.49,gain:.13,limit:.3}
}

export function inertia(model,samples,fps) {
  const channels={}
  for (const {motion:key,gain=1} of model.gear) {
    if (key && key!=='fixed') channels[key]={...motion[key],gain:motion[key].gain*gain}
  }
  if (!Object.keys(channels).length || samples.length<2) return null
  let previousSpeed
  const forces=samples.map(({x,y,scale,action:a},i)=>{
    const prev=samples[i-1]
    if (!prev) return 0
    const extent=scale*(model.thigh+model.shin)
    const turn=wrap((a.yaw??0)-(prev.action.yaw??0))
    const speed=(x-prev.x)*fps/extent
    const acceleration=(speed-(previousSpeed??speed))*fps
    const bounce=((y-prev.y)/scale+(a.drop??0)-(prev.action.drop??0))*fps/model.pelvisY
    previousSpeed=speed
    const force=.105*speed-.045*acceleration+.035*turn*fps/9+.23*bounce
    return Math.max(-2,Math.min(2,force))
  })
  const follow=bake(channels,t=>forces[Math.min(forces.length-1,Math.floor(t*fps))],samples.length/fps)
  return samples.map(({action},i)=>{
    const result={...action.follow}
    for (const [key,v] of Object.entries(follow(i/fps))) {
      const base=result[key]??0
      result[key]=Math.max(-1.25,Math.min(1.25,base+v))
    }
    return result
  })
}

export function placement(p,item) {
  let {gear,at,z,side}=item
  let angle=gear.motion && gear.motion!=='fixed' ? p.props.follow?.[gear.motion]??0 : 0
  if (gear.motion==='bag' || gear.motion==='cloth') angle-=p.props.gravityAngle??0
  if (gear.anchor==='neck' || gear.anchor==='chest') at=at.map((v,i)=>v+p.chest[i])
  if (gear.anchor==='wrist') {
    const {tip,joint}=p.limbs.find(l=>l.side===side).arm
    angle+=Math.atan2(joint[0]-tip[0],tip[1]-joint[1])
  }
  if(item.mount){
    const gearScale=item.mount.scale
    const bag=suspension(item,angle,22*gearScale,16*gearScale)
    return {id:gear.id,z,...bag}
  }
  return {id:gear.id,at,z,angle}
}

export function anchored(model,pose) {
  return attach(model,pose).map(item=>placement(pose,item))
}
