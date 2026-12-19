import assert from 'node:assert/strict'
import {fall} from '../sdk/kinematics/fall.mjs'

const rig={arm:95,fore:94,span:50,hip:25,thigh:110,shin:110,
  pelvisY:145,floor:400,ankleHeight:36}
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,x+' vs '+y)
let runs=0
for(const actor of [rig,{...rig,thigh:133,shin:130,arm:101,fore:105,pelvisY:166},
  {...rig,thigh:105,shin:100,arm:106,fore:94,span:65,pelvisY:140}]){
 for(const scale of [.55,1,1.7])for(const direction of [-1,1]){
  const m=Object.fromEntries(Object.entries(actor).map(([k,v])=>[k,v*scale]))
  m.hand={scale}
  const at=t=>fall(m,t,{direction})
  const start=at(0).hip[1],end=at(.5).hip[1]
  let prev=start
  for(let i=26;i<=50;i++){
    const y=at(i/100).hip[1]
    assert.ok(y>prev)
    close(y,start+(end-start)*((i-12)/38)**2)
    prev=y
  }
  for(const [part,side,time] of [['knee',-1,.5],['palm',-1,.565],['knee',1,.59],['palm',1,.602],['toe',1,.77]]){
    const fixed=t=>at(t).plants.find(p=>p.part===part&&p.side===side)
    assert.equal(fixed(time-1e-6),undefined)
    close(fixed(time).world[0],fixed(1).world[0])
  }
  const angle=t=>at(t).angle*direction
  // The two palm impacts must not introduce an angular velocity jump.
  for(const t of [.565,.602]){
    const dt=1e-6
    assert.ok(Math.abs(angle(t+dt)+angle(t-dt)-2*angle(t))<1e-9)
  }
  assert.ok(Math.abs(angle(1)-angle(1-1e-5))<1e-7)
  runs++
 }
}
console.log('Ballistic trajectory, contact timing and settling passed for '+runs+' cases')
