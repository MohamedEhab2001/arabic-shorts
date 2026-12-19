import {safe,support} from './contact.mjs'
import {transfer,stride,anticipate,paths,follow,locked} from './movement.mjs'
import {direct,body,dialogue} from './acting.mjs'
import {pose} from '../kinematics/integrity.mjs'
export {contacts,safe} from './contact.mjs'
export {arc,accent} from './movement.mjs'

const neutral={confidence:.5,tension:.2,energy:.65,reaction:.5,exaggeration:1,walk:1,gestures:1,courage:.5,hesitation:.24}
const styles={neutral,confident:{confidence:.95,tension:.08,energy:.8,walk:1.2,courage:.94,reaction:.85,hesitation:.09},
  nervous:{confidence:.14,tension:.85,energy:.54,walk:.6,courage:.17,hesitation:.75,gestures:.72}}
export function personality(style='neutral',overrides={}){
  if(!Object.hasOwn(styles,style))throw Error('acting style')
  const result={...neutral,...styles[style],...overrides}
  for(const [name,v] of Object.entries(result)){
    if(!Object.hasOwn(neutral,name)||!Number.isFinite(v)||v<0||v>(['walk','exaggeration','gestures'].includes(name)?1.5:1))throw Error('trait '+name)
  }
  return result
}
export function poseFrame(frame,first=0,cadence='ones'){
  if(![frame,first].every(Number.isSafeInteger)||first<0||frame<first||!['ones','twos'].includes(cadence))throw Error('actor clock')
  return cadence==='twos'?frame-(frame-first)%2:frame
}
// Keep hip counter-rotation continuous as the forward leg approaches full extension.
function pelvis(m,base,a){
  if(!a.move||!a.rig?.pelvisYaw)return a
  const slack=Math.min(...pose(m,base).limbs.map(({leg:l})=>
    m.thigh+m.shin-Math.hypot(...l.tip.map((x,i)=>x-l.root[i]))))
  const weight=Math.min(1,Math.max(0,(slack-.08)/(m.hip*.15)))
  const from=base.rig?.pelvisYaw??0
  return {...a,rig:{...a.rig,pelvisYaw:from+weight*(a.rig.pelvisYaw-from)}}
}
function climb(m,a,c){
  if(c.kind!=='stairs'||!a.feet||locked(a)||support(a,c))return a
  const length=m.thigh+m.shin
  const slack=Object.entries(a.feet).map(([side,[x,y,z]])=>
    Math.sqrt(Math.max(0,(.994*length)**2-(x-side*m.hip)**2-z*z))-(y-(m.pelvisY??146)))
  const raise=Math.max(0,Math.min(...slack,a.drop??0,(c.down?.063:.13)*length))*c.intensity
  return {...a,drop:(a.drop??0)-raise,feet:Object.fromEntries(Object.entries(a.feet).map(([s,[x,y,z]])=>[s,[x,y+raise,z]]))}
}
export function perform(m,action,cue={}){
  const c={time:action.time??0,duration:1,intensity:1,kind:action.move??'react',...cue,
    traits:personality(cue.style,cue.profile)}
  if(![c.time,c.duration,c.intensity].every(Number.isFinite)||c.duration<=0||c.intensity<0||c.intensity>1)throw Error('acting cue')
  if(c.intensity===0)return action
  if(c.target&&(!Array.isArray(c.target)||c.target.length!==2||!c.target.every(Number.isFinite)))throw Error('look target')
  let next=climb(m,action,c)
  next=transfer(m,next,c)
  next=stride(m,next,c)
  next=anticipate(m,next,c)
  next=paths(m,next,c)
  next=follow(m,next,c)
  next=direct(next,c)
  next=body(m,next,c)
  next=dialogue(m,next,c)
  next=pelvis(m,action,next)
  // During an explicit support or a handoff the authored chain is authoritative.
  if(safe(m,action,next,c))return next
  const stable={...action,face:next.face,look:next.look,follow:next.follow,dynamic:true}
  const upper={...stable,hands:next.hands}
  return safe(m,action,upper,c)?upper:stable
}
