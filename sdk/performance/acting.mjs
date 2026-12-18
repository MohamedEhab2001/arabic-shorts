import {clamp} from '../kinematics/skeleton.mjs'
import {support} from './contact.mjs'
import {smooth,tilt,freeArms,pulse,locked,unit} from './movement.mjs'
import {expressions} from '../kinematics/expression.mjs'
export function direct(a,c){
  if(!c.target)return a
  const [x,y]=c.target, t=c.time-(c.focusAt??0)
  const eyes=smooth((t+.14)/.105),head=smooth((t+.035)/.24)
  const f=a.face??{}, blend=(v,u,q)=>(v??0)*(1-q)+u*q
  const face={...f,gaze:blend(f.gaze,clamp(x,-1,1),eyes),
    vertical:blend(f.vertical,clamp(y,-1,1),eyes),
    pitch:clamp((f.pitch??0)+12*y*head,-20,20)}
  const base=a.look??a.yaw??0
  const turn=clamp(base-(a.yaw??0)+x*head*(c.headTurn??13),-42,42)
  return {...a,look:(a.yaw??0)+turn,face}
}
// Spine, roll, neck, twist, knee compression, upper arm, bend, width, facial expression.
const shapes={
  fear:[-18,-7,12,-14,.095,12,92,24,'Worry'],
  anger:[19,4,-14,11,.041,-18,78,29,'Anger'],
  surprise:[-14,0,8,0,.06,22,77,58,'Alarm'],
  sarcasm:[-6,10,7,-15,.012,-14,78,23,'Smirk']
}
export function body(m,a,c){
  const preset=shapes[c.emotion]
  if(!preset)return a
  const [spine,roll,neck,twist,bend,angle,flex,width,expression]=preset
  const {courage=.5,reaction=.5,hesitation=.24,exaggeration=1}=c.traits??{}
  const t=c.time-(c.trigger??0)-.25*hesitation
  const fade=1-smooth((c.time-c.duration*.84)/(.16*c.duration))
  const q=unit(smooth(t/(.52-.35*reaction))*fade*(.84+.18*pulse(t-.34,.23))*c.intensity*exaggeration)
  const k=q*(c.emotion==='fear'?1.25-.65*courage:1)
  const face={...a.face}
  for(const [name,value] of Object.entries(expressions[expression])){
    if(face.speaking&&['open','round'].includes(name))continue
    face[name]=(face[name]??0)*(1-q)+value*q
  }
  face.tilt=(face.tilt??0)+k*roll*.014
  if(support(a,c))return {...a,face}
  const next=tilt({...a,face},{spine:k*spine,roll:k*roll,neck:k*neck,twist:k*twist})
  if(!a.feet&&!locked(a))next.drop=(a.drop??0)+bend*k*(m.shin+m.thigh)
  return freeArms(next,(s,h)=>{
    const u=k*(c.emotion==='sarcasm'&&s<0?.15:1)
    const base=h.fk??{pitch:-9,bend:23,abduct:s*9}
    const mix=(x,y)=>x+(y-x)*u
    return {kind:u>.4?(c.emotion==='anger'?'hold':'open'):h.kind??'rest',
      fk:{pitch:mix(base.pitch??0,angle),bend:mix(base.bend??0,flex),
          abduct:mix(base.abduct??0,s*width)}}
  })
}
// The audio envelope gates emphasis. Listener cues lag the phrase onset.
export function dialogue(m,a,c){
  if(c.kind!=='listen'&&c.kind!=='speak')return a
  const listening=c.kind==='listen', {gestures=1,reaction=.5}=c.traits??{}
  const t=c.time-(listening?.38-.27*reaction:0)
  const timing=c.beats??[.22,Math.min(c.duration*.67,1.04)]
  const accent=timing.reduce((q,b)=>Math.max(q,pulse(t-b,listening?.21:.185)),0)
  const energy=unit(c.volume??a.face?.energy??.65)
  const gain=c.intensity*gestures*smooth(t/.17)*(1-smooth((c.time-c.duration*.8)/(.2*c.duration)))
  const k=accent*gain*(listening?.78:.38+.62*energy)
  const s=c.side??1
  const face={...a.face,tilt:(a.face?.tilt??0)+s*(listening?-.088:.066)*k,
    brow:clamp((a.face?.brow??0)+k*(listening?6:3),-10,12)}
  if(support(a,c))return {...a,face}
  const next=tilt({...a,face},{neck:(listening?14:-6)*k,roll:4*k*s,spine:(listening?-6:10)*k,twist:s*8*k})
  return freeArms(next,(side,h)=>{
    const amount=(listening?.23:side===s?1:.36)*k
    return {kind:amount>.4?'open':h.kind??'rest',fk:{
      pitch:(h.fk?.pitch??-11)+36*amount,bend:(h.fk?.bend??25)+72*amount,
      abduct:(h.fk?.abduct??side*10)+side*23*amount}}
  })
}
