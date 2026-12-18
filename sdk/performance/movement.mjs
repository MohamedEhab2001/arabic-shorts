import {clamp} from '../kinematics/skeleton.mjs'
import {gait,pose,orient} from '../kinematics/integrity.mjs'
import {pinned,support} from './contact.mjs'
const {sin,cos,PI,exp}=Math
export const unit=x=>clamp(x,0,1)
export const smooth=x=>unit(x)**2*(3-2*unit(x))
export const pulse=(t,width)=>exp(-((t/width)**2))
export const locked=a=>Object.values(a.hands??{}).some(pinned)
export function tilt(a,values){
  const rig={...a.rig}
  for(const [k,v] of Object.entries(values))rig[k]=(rig[k]??0)+v
  return {...a,rig}
}
export function transfer(m,a,c){
  if(support(a,c))return a
  const {kind,time:t,intensity:k}=c
  const step=['walk','run','stairs','turn'].includes(kind)
  const phase=c.phase??(a.move?gait(a.time??t,a.move==='run',m).phase:t/(c.period??.65))
  const lift=kind==='lift'?unit(c.load??.45):0
  const effort=lift*(smooth(t/.5)-smooth((t-c.duration*.8)/.6))
  const stop=kind==='brake'?pulse(t-.19,.2):0
  const shift=step?-cos(2*PI*(phase-.185))*(kind==='run'?.36:1):0
  const crouch=['rise','sit','reach'].includes(kind)?pulse(t-c.duration*.37,.32*c.duration):0
  let next=tilt(a,{spine:k*(stop*16-effort*11+crouch*8),roll:shift*4*k,neck:k*(-stop*10+effort*6)})
  if(!a.feet&&!locked(a)){
    const length=m.thigh+m.shin
    next.drop=(a.drop??0)+k*length*(.072*stop+.065*effort+.026*crouch)
    if(step&&!a.move)next.shift=(a.shift??0)+k*m.hip*.3*shift
  }
  return next
}
export function freeArms(a,compute){
  const hands={...a.hands}
  for(const s of [-1,1]){
    const hand=hands[s]??{}
    if(!pinned(hand))hands[s]={...hand,...compute(s,hand)}
  }
  return {...a,hands}
}
export function stride(m,a,c){
  if(support(a,c)||!['walk','run','turn','brake','stairs'].includes(c.kind))return a
  const run=a.move==='run'||c.kind==='run'
  const {phase=c.time/(c.period??.61),traits={},intensity}=c
  const cycle=2*PI*(c.phase??(a.move?gait(a.time??c.time,run,m).phase:phase))
  const {confidence=.5,tension=.2,energy=.65,walk=1}=traits
  const drive=(a.drive??1)*(c.kind==='brake'?1-smooth(c.time/.54):1)
  const amp=intensity*drive, swing=sin(cycle+PI*(1-(m.locomotion?.[run?"run":"walk"]?.support??(run?.36:.62))))*amp
  const anticipation=sin(PI*unit(c.turnPhase??a.turnPhase??0))*intensity
  const attitude=confidence-.55-tension*.55
  const result=tilt(a,{
    spine:amp*((run?12:2)-attitude*12),neck:amp*(attitude*17-(run?9:1)),
    twist:-(run?13:9)*swing*walk+anticipation*20,
    pelvisYaw:swing*(run?5:7),roll:-anticipation*10
  })
  return freeArms(result,(s,h)=>{
    const f=(run?43:29)*walk*(.46+.82*energy)*s*swing
    const bend=run?80:22+tension*52
    const pitch=(run?-34:-14-tension*18)*drive+f
    return {kind:h.kind??(run||tension>.64?'hold':'rest'),fk:{
      pitch:pitch-8*(1-drive),bend:20+(bend-20)*drive+f*.17,
      abduct:s*(10+confidence*9+18*anticipation)
    }}
  })
}
// A negative preparation lobe, directional impulse and decaying return.
export function accent(seconds,pre=.24,settle=.54){
  if(!(pre>0&&settle>0))throw Error('accent timing')
  if(seconds<0)return -.46*sin(PI*unit(1+seconds/pre))**2
  const u=seconds/settle
  return sin(2.6*PI*u)*exp(-3.7*u)*(1-smooth(u-1))*1.82
}
export function anticipate(m,a,c){
  if(support(a,c)||['walk','run','stairs'].includes(c.kind))return a
  const timing={lift:.34,rise:.16,turn:.41,reach:.48,brake:.025,sit:.24,door:.3,give:.46,receive:.53}
  const beat=c.beat??c.duration*(timing[c.kind]??.24)
  const t=c.time-beat
  const v=accent(t,Math.min(.34,c.duration*.21),.61)*c.intensity
  const k=c.kind==='lift'?1+unit(c.load??0):1
  const face={...a.face,tilt:(a.face?.tilt??0)+v*.058}
  const next=tilt({...a,face},{spine:7*v*k,neck:-5*v,twist:3.5*v})
  if(!a.feet&&!locked(a)&&!a.move)next.drop=Math.max(0,(a.drop??0)+v*(m.thigh+m.shin)*.03)
  return next
}
export function arc(start,end,offset,u){
  const v=unit(u),ease=smooth(v)
  return start.map((x,i)=>x+(end[i]-x)*ease+offset[i]*sin(PI*v)**2)
}
export function paths(m,a,c){
  if(support(a,c))return a
  const phase=c.phase??(a.move?gait(a.time??c.time,a.move==='run',m).phase:0)
  const k=c.intensity*(a.drive??1)
  const next=freeArms(a,(s,h)=>{
    const path=c.arcs?.[s]
    if(path)return {fk:undefined,at:arc(path.start,path.end,path.offset,c.time/c.duration)}
    if(!a.move||!h.fk)return {}
    const u=(phase+(s===1?.5:0))%1
    return {fk:{...h.fk,abduct:h.fk.abduct+s*6*k*sin(PI*u)**2,bend:h.fk.bend+k*9*cos(2*PI*u)}}
  })
  if(!a.move||a.feet||a.blend!=null||a.turnPhase!=null)return next
  const p=pose(m,a),inverse=orient(-(a.yaw??0)),feet={}
  for(const {foot,leg,side} of p.limbs){
    if(foot.plant)continue
    const u=(foot.phase-p.gait.support)/(1-p.gait.support)
    const v=inverse.rotate(leg.tip)
    const height=Math.min(foot.lift*.24,m.shin*.075)*k
    feet[side]=arc(v,v,[side*height*.68,-height,height*cos(PI*u)],u)
  }
  if(Object.keys(feet).length)next.feet=feet
  return next
}
// Frequency, decay, amplitude and maximum additional rotation in radians.
// Absolute time also supports random access and rendering frames out of order.
const response={
  cloth:[2.6,3.9,.36,.62],bag:[1.9,3.5,.27,.48],hair:[4.4,6,.095,.23],
  hem:[3.4,4.7,.19,.42],jewel:[2.2,3.2,.14,.34]
}
export function follow(m,a,c){
  const follow={...a.follow}
  const t=c.time,run=a.move==='run',phase=c.phase??(a.move?gait(a.time??t,run,m).phase:t*.8)
  const velocity=(a.drive??1)*(a.move?(run?1:.54):c.kind==='stairs'?.32:.055)
  const force=c.impulse??({turn:-1.25,brake:1.4,lift:c.load??.4,fall:1.2,rise:.6,react:.54}[c.kind]??0)
  const age=Math.max(0,t-(c.impact??c.beat??(c.kind==='turn'?c.duration*.4:0)))
  for(const [name,[hz,decay,size,limit]] of Object.entries(response)){
    const lag=2*PI*hz*age
    const ring=force*sin(lag)*exp(-decay*age)
    const oscillation=sin(phase*2*PI-hz*.63)
    const drift=velocity*(.59*oscillation+(name==='cloth'?-.61:.08))
    const value=(follow[name]??0)+size*(drift+ring)*c.intensity
    follow[name]=clamp(value,-limit,limit)
  }
  return {...a,dynamic:true,follow}
}
