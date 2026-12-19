import assert from 'node:assert/strict'
import {reference,compareReference,turns} from '../sdk/quality/reference.mjs'
const model={id:'example',revision:1,palette:{skin:'#ddd',cloth:'#259'},span:50,hip:24,arm:98,fore:96,
 thigh:115,shin:114,floor:410,pelvisY:146,ankleHeight:36,height:1,gear:[]}
const sig=yaw=>'img'+yaw
const ref=reference(model,sig)
assert.equal(ref.views.length,8)
assert.deepEqual(compareReference(ref,{...model,palette:{cloth:'#259',skin:'#ddd'}},sig),[])
assert.deepEqual(compareReference(ref,{...model,arm:87},a=>a===-90?'missing':sig(a)).map(i=>i.code),['identity','view'])
assert.throws(()=>reference(model,sig,[0,360]))
console.log('02 identity, view drift and mirror distinction')
import {pose} from '../sdk/kinematics/integrity.mjs'
import {sweep,volumesFor,intersections} from '../sdk/quality/space.mjs'
const ball=(x,y=0,z=0,r=3)=>({a:[x,y,z],b:[x,y,z],r})
assert.equal(sweep(ball(-70),ball(4),ball(120)).status,'overlap')
assert.equal(sweep(ball(-70),ball(4,0,11),ball(120)).status,'clear')
assert.throws(()=>sweep(ball(NaN),ball(1)))
const volumes=volumesFor(model,pose(model,{}))
const checks=[{a:'1/shoulder',b:'prop'},{a:'-1/fore',b:'cloth'}]
const collisions=intersections({...volumes,prop:volumes['1/upper'],cloth:volumes['-1/fore']},checks)
assert.equal(collisions.length,2)
assert.equal(intersections({...volumes,prop:ball(170),cloth:ball(-170)},checks).length,0)
console.log('03 separate depths, sleeve, prop and between-frame impact')
import './quality-visibility.mjs'
import {anatomy,bend} from '../sdk/quality/anatomy.mjs'
assert.equal(bend({root:[0,0,0],joint:[0,1,0],tip:[1,1,0]}),90)
const standing=pose(model,{drop:18})
assert.deepEqual(anatomy(model,standing).issues,[])
assert(anatomy(model,standing,{kneeLimit:10}).issues.some(i=>i.code==='knee'))
const broken=pose(model,{drop:18})
broken.limbs[0].hand.joints[3].points[1][1]+=1
assert(anatomy(model,broken).issues.some(i=>i.code==='digits'))
console.log('04 true 3D joint angles and independent digit measurements')
import {weightResponse} from '../sdk/performance/weight.mjs'
const signal={kind:'lift',time:.86,duration:4,load:.82,impact:.8}
assert(weightResponse(model,signal).compression>weightResponse(model,{...signal,load:.15}).compression)
assert.equal(weightResponse(model,{...signal,time:4}).effort,0)
assert.throws(()=>weightResponse(model,{...signal,gravity:0}))
console.log('05 compression, loading and rest')
import './quality-fall.mjs'
import {follow} from '../sdk/performance/movement.mjs'
import {anchored} from '../sdk/rig/gear.mjs'
const rig={...model,gear:[{id:'sat',motion:'bag',anchor:'hip',side:-1}]}
const sample=t=>follow(rig,{},{time:t,intensity:1,kind:'brake',duration:.6}).follow
assert.equal(sample(.07).ripple,0)
assert(sample(.18).ripple>.2)
assert.deepEqual(sample(.2),sample(.2))
const swaying=anchored(rig,pose(rig,{follow:sample(.11)}))[0]
const still=anchored(rig,pose(rig,{}))[0]
assert(swaying.anchor[1]<still.anchor[1])
assert(Math.abs(sample(2).ripple)<.06)
console.log('06 strap height, delayed trail and decay')
import './quality-light.mjs'
import {blockers} from '../sdk/lighting/ground.mjs'
import {projectors} from '../sdk/lighting/projection.mjs'
const sampleWindow=x=>projectors({bands:blockers([x],90,640)},640,480)
assert(sampleWindow(320)(320,240)<.3)
assert.equal(sampleWindow(480)(320,240),1)
assert.throws(()=>blockers([Infinity],10,400))
console.log('07 occluders move with their projected set')
import {repeatable} from '../sdk/quality/replay.mjs'
const policy={digest:v=>v,limit:4}
assert.equal((await repeatable(i=>['','bad','valid','valid'][i],policy)).attempts,3)
await assert.rejects(repeatable(i=>'unique-'+i,policy))
await assert.rejects(repeatable(i=>'blank',{...policy,accept:()=>false}))
await assert.rejects(repeatable(i=>'same',{...policy,minimum:1}))
console.log('08 reject non-repeatable output and invalid frames')
import './quality-capture.mjs'
import './quality-cast.mjs'
import {qualityGate,requirePass} from '../sdk/quality/gate.mjs'
const normal={id:model.id,model,pose:standing}
const gate=qualityGate({frames:2})
assert.throws(()=>gate.frame(1,[]))
assert.throws(()=>gate.frame(0,[normal,normal]))
assert.throws(()=>gate.frame(0,[{...normal,volumes:{torso:ball(0)}}]))
gate.frame(0,[normal])
assert.throws(()=>requirePass(gate.report()))
gate.frame(1,[normal])
assert.equal(requirePass(gate.report()).checks.hands,4)
assert.throws(()=>gate.frame(2,[]))
const defects=qualityGate({frames:3})
const hand=Uint8Array.of(255,255)
const shoulder=volumesFor(model,standing)['1/shoulder']
const prop=d=>({a:shoulder.a.map((v,i)=>i?v:v+d),b:shoulder.b.map((v,i)=>i?v:v+d),r:5})
const dressed=d=>({...normal,volumes:{parcel:prop(d)},pairs:[{a:'parcel',b:'1/shoulder'}]})
defects.frame(0,[dressed(-50)])
defects.frame(1,[{...dressed(50),visibility:[{id:'hand',target:hand,front:hand}]}])
defects.frame(2,[{...normal,pose:{...standing,limbs:standing.limbs.slice(1)}}])
const r=defects.report()
assert.deepEqual(r.issues.map(t=>t.code),['occlusion','intersection','missing-limb'])
assert.throws(()=>requirePass(r),/frame 1/)
assert.throws(()=>requirePass({...r,passed:true,critical:0}))
console.log('10 enforce complete audit, continuous sweep and visibility before delivery')
const cut=qualityGate({frames:2})
cut.frame(0,[dressed(-50)])
cut.frame(1,[dressed(50)],{cut:true})
requirePass(cut.report())

import './physical-walk.mjs'
import './physical-contact.mjs'
import './physical-load.mjs'

import './stylized-match.mjs'
import './stylized-day.mjs'
import './stylized-contact.mjs'
import './env-kit.mjs'
import './env-glb.mjs'
import './direction.mjs'
