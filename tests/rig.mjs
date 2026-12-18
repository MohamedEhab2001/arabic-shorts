import assert from 'node:assert/strict'
import {structure,fit,centers} from '../sdk/rig/skeleton.mjs'
import {pose, audit} from '../sdk/kinematics/integrity.mjs'

const model={floor:410,pelvisY:146,ankleHeight:36,arm:98,fore:96,thigh:115,shin:114,hip:25,span:51}
for (const k of [.83,1,1.22]){
  const m=Object.fromEntries(Object.entries(model).map(([key,v])=>[key,v*k]))
  const s=structure(m)
  assert.ok(Math.abs(s.legs-229*k)<1e-7)
  assert.ok(Math.abs(fit(m,{fit:{anchor:'stride',length:229}},1,200).scale*k-1)<1e-7)
  const b=fit(m,{fit:{anchor:'shoulders',length:410}},1.5,700)
  assert.ok(Math.abs(b.y-b.scale*m.floor-85)<1e-7)
  for(let i=0;i<48;i++) {
    const p=pose(m,{move:i<24?'run':'walk',time:i/24,yaw:i*7.5})
    assert.deepEqual(audit(m,p),[])
    assert.ok(centers(m,p).pelvis[1]>p.chest[1])
  }
}
assert.throws(()=>structure({...model,floor:600}),/standing/)

import {angleTrack,bakeViews} from '../sdk/rig/views.mjs'
const turn=angleTrack([0,22,23,22,25,27,23,21,17,-45,-90,-135,179,-179])
assert.deepEqual(turn.map(v=>v.name),['front','front','front','front','front','front34','front34','front34','front','front34','side','back34','back','back'])
assert.equal(turn.filter(v=>v.previous).length,6)
assert.ok(turn[9].left && !turn[13].left)
assert.equal(bakeViews([{yaw:0,look:70}])[0].head.name,'front34')
assert.throws(()=>angleTrack([NaN]))

import {shapes,selectGrip,studyHand,applyHands} from '../sdk/rig/hands.mjs'
import {validateContact,projectHand} from '../sdk/kinematics/digits.mjs'
const m={...model,rig:{hands:{poses:shapes}}}
for(const s of [-1,1]){
  const poses=new Set()
  for(const name of shapes){
    const h=studyHand(m,s,name)
    assert.equal(h.joints.length,5)
    assert.ok(h.joints.every(d=>d.points.length===4))
    poses.add(JSON.stringify(h.digits.map(d=>projectHand(h,d.at(-1)))))
    if (name==='cylinder') assert.ok(validateContact(h,{required:5}).passed)
  }
  assert.equal(poses.size,10)
}
assert.equal(selectGrip({grip:'handle'}),'cylinder')
assert.equal(selectGrip({thickness:1,width:80}),'flat')
const a={hands:{1:{shape:'fist'}}}
applyHands(m,a,{},{}); assert.equal(a.hands[1].kind,'knock')
assert.throws(()=>studyHand(m,1,'absent'))

import {act,speechTrack,gaze} from '../sdk/rig/face.mjs'
const actor={rig:{expressions:{mouths:['tip','rest','seal','round','spread','teeth','bite','tall'],presets:{shock:{wide:1}}}}}
const rows=speechTrack([{t:0,d:1,r:'a',voice:{rate:100,env:Array(100).fill(.99)},words:[{start:0,end:.96,text:'موياستف'}]}])
assert.deepEqual(rows[0].voice.keys.map(k=>k[1]),['seal','round','spread','tall','teeth','tip','bite','rest'])
const sample=t=>{const action={};act(actor,action,{speaker:'a',emotion:'shock'},rows,t);return action.face}
assert.equal(sample(.08).viseme,'seal')
assert.equal(sample(.155).round,.94)
assert.equal(sample(.2).wide,1)
assert.equal(sample(1.5).open,0)
const people=[{speaker:'a',x:75},{speaker:'b',x:5,scale:1,action:{}}]
gaze(people,rows,.1)
assert.ok(people[1].action.face.gaze>0)
assert.throws(()=>speechTrack([{words:[{start:1,end:0,text:'a'}]}]))

import {inertia,anchored} from '../sdk/rig/gear.mjs'
const wearable={...model,gear:[{id:'c',anchor:'wrist',motion:'cloth'},{id:'b',anchor:'hip',motion:'bag'}]}
const samples=Array.from({length:120},(_,i)=>({x:Math.min(i,43)*15,y:300,scale:1,action:{yaw:i<44?90:130}}))
const track=inertia(wearable,samples,24)
assert.notEqual(track[48].bag,track[48].cloth)
assert.ok(Math.abs(track[50].bag)>.001 && Math.abs(track.at(-1).bag)<.0001)
assert.deepEqual(track,inertia(wearable,samples,24))
assert.equal(anchored(wearable,pose(wearable,{follow:track[48]}))[1].angle,track[48].bag)

// Inspect the painted anchor, including the attachment offset in the rotated
// bag's own coordinate system. Swinging must not move the end of the strap.
for(const scale of [.68,1,1.47]) for(const side of [-1,1]){
  const spec=Object.fromEntries(Object.entries(model).map(([key,value])=>[key,value*scale]))
  spec.gear=[{id:'crossbody',side,anchor:'hip',motion:'bag',position:[side*73*scale,146*scale,0]}]
  let last
  for(let yaw=-180;yaw<=180;yaw++){
    const [still]=anchored(spec,pose(spec,{yaw}))
    if(last)assert.ok(Math.hypot(...still.anchor.map((v,i)=>v-last[i]))<3.4*scale)
    last=still.anchor
    if(Math.abs(yaw)<=45)assert.ok(still.z>0)
    if(yaw===side*90)assert.ok(still.z<0)
    for(const angle of [-.42,.36]){
      const [bag]=anchored(spec,pose(spec,{yaw,follow:{bag:angle}}))
      assert.deepEqual(bag.anchor,still.anchor)
      assert.deepEqual(bag.root,still.root)
      const [dx,dy]=still.anchor.map((v,i)=>v-still.at[i])
      const x=bag.at[0]+dx*Math.cos(angle)-dy*Math.sin(angle)
      const y=bag.at[1]+dx*Math.sin(angle)+dy*Math.cos(angle)
      assert.ok(Math.hypot(x-bag.anchor[0],y-bag.anchor[1])<1e-7)
    }
  }
}
