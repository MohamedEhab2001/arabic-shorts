import assert from 'node:assert/strict'
import * as D from '../sdk/direction/index.mjs'
const straight={from:[0,1,5],to:[0,1,0],fov:45}
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,[x,y])
assert.deepEqual(D.screen(straight,straight.to),{x:.5,y:.5,depth:5,visible:true})
assert.ok(D.screen(straight,[1,1,0]).x>.5)
assert.throws(()=>D.screen(straight,[0,1,7]))
assert.throws(()=>D.camera(straight,0))
console.log('01 world camera')
let width=0
for(const mm of [24,28,35,50,70,85,100]){
 const v=D.lens(straight.from,straight.to,mm)
 const x=D.screen(v,[.3,1,0]).x
 assert.ok(x>width);width=x
 near(D.distanceFor(1,mm)*2*Math.tan(v.fov*Math.PI/360),1)
}
assert.throws(()=>D.lens([0,1,3],[0,0,0],-5))
console.log('02 calibrated film gate and seven focal lengths')
const formats=[16/9,1,9/16]
for(const aspect of formats){
 const v=D.compose([1,1,0],{height:1.3,x:.38,y:.34,azimuth:27,elevation:12,aspect})
 const [q]=D.composition(v,[{id:'eyes',at:[1,1,0]}],{aspect})
 near(q.x,.38);near(q.y,.34);assert.ok(q.safe)
}
assert.throws(()=>D.safeArea(1,{left:.7,right:.4}))
console.log('03 off-axis framing and safe areas in three formats')
const lead={at:[0,0,0],size:1.95,width:.7,eyes:1.62,look:1}
for(const aspect of formats)for(const size of [.9,1.75,2.3])for(const kind of ['full','medium','close']){
 const sub={...lead,size,eyes:size*.83}
 const view=D.frameActor(sub,{kind,aspect})
 const checks=D.composition(view,[size,sub.eyes,...kind==='full'?[0]:[]].map(y=>({at:[0,y,0]})),{aspect})
 assert.ok(checks.every(q=>q.safe&&q.x<.5))
}
console.log('04 performers, headroom, lead room and feet')
for(const move of D.moves){
 for(let i=0;i<=24;i++){
  const v=D.motion(straight,move,i/24)
  assert.deepEqual(v,D.motion(straight,move,i/24))
  D.camera(v)
 }
}
const pillar=[{id:'column',min:[-.3,0,1.8],max:[.3,3,2]}]
const fixed=D.protect(straight,D.motion(straight,'push',1,{amount:4}),pillar)
assert.equal(fixed.hit,'column');assert.ok(fixed.view.from[2]>2.1)
assert.equal(D.obstruction([0,4,3],[0,4,0],pillar),null)
assert.throws(()=>D.motion(straight,'push',1,{amount:6}))
console.log('05 ten moves, static camera and swept collisions')
const portrait=D.lens([0,1,4],[0,1,0],85)
near(D.focus(portrait,[0,1,0],[0,1,2],.5).optics.distance,8/3)
assert.throws(()=>D.focus(portrait,.01))
console.log('06 axial focus and inverse-distance rack')
const duo=[{...lead,at:[-.62,0,0]},{...lead,at:[.62,0,0],look:-1}]
for(const s of [-1,1])for(const i of [0,1])for(const k of ['two','shoulder','medium','close']){
 const v=D.dialogue(duo,i,k,{side:s})
 assert.ok(v.from[2]*s>0)
 assert.ok(D.screen(v,[duo[i].at[0],1.62,0]).visible)
}
console.log('07 matching dialogue coverage on both sides')
const cut=(i,subject,side=1)=>({view:D.dialogue(duo,subject,'shoulder',{side}),subject,source:i*24,frames:24})
assert.deepEqual(D.continuity(duo,[cut(0,0),cut(1,1)]),[])
const contact={id:'prop',at:[0,1.4,.1],owner:'a'}
const faulty=D.continuity(duo,[{...cut(0,1),matchOut:contact},{...cut(2,1,-1),matchIn:{...contact,owner:'b'}}])
for(const code of ['action','axis','clock'])assert.ok(faulty.some(x=>x.code===code))
assert.equal(D.continuity(duo,[cut(0,1),cut(1,1)])[0].code,'jump-cut')
console.log('08 action, line of sight, clock and jump cuts')
const scene={actors:duo.map((a,i)=>({...a,id:'p'+i})),frames:96,
 beats:['entry','line','reaction','answer'].map((action,i)=>({action,speaker:'p'+(i%2),frames:24}))}
const automatic=await D.planShots(scene)
assert.equal(automatic.shots[2].kind,'close')
assert.equal(automatic.shots[2].subject,1)
let calls=0
const director=async brief=>{calls++;return {shots:[{kind:'two',subject:brief.allowed.subjects[0],frames:96}]}}
const saved=JSON.parse(JSON.stringify(await D.planShots(scene,{mode:'ai',director})))
for(let i=95;i>=0;i--)assert.equal(D.viewAt(saved,i).local,i)
assert.equal(calls,1)
assert.throws(()=>D.compilePlan(scene,'ai',{shots:[{kind:'two',subject:'p0',frames:37}]}))
assert.throws(()=>D.compilePlan(scene,'ai',{shots:[{kind:'two',subject:'p9',frames:96}]}))
assert.throws(()=>D.viewAt(saved,96))
const manual=D.compilePlan(scene,'manual',{shots:[{kind:'two',subject:'p0',view:straight,frames:96}]})
assert.deepEqual(D.viewAt(manual,37).view,straight)
console.log('09 manual, local decisions, single AI request and deterministic replay')
const example=JSON.parse((await import('node:fs')).readFileSync(new URL('../tools/direction/example.json',import.meta.url)))
const plan=D.compilePlan(example,'automatic')
const result=D.validatePlan(plan)
assert.ok(result.passed,JSON.stringify(result.issues.slice(0,3)))
const damaged=structuredClone(plan)
damaged.shots[0].source=1
assert.throws(()=>D.validatePlan(damaged))
assert.ok(!D.validatePlan(plan,{solids:pillar}).passed)
assert.ok(!D.validatePlan(plan,{landmarks:()=>[{id:'hand',at:[10,1,0]}]}).passed)
console.log('10 replay checks and deliberate failures')
import {validPNG,lossless} from '../tools/environment/png.mjs'
const testPNG=lossless(Buffer.alloc(480),10,12)
assert.ok(validPNG(testPNG,10,12))
testPNG[46]^=1
assert.ok(!validPNG(testPNG,10,12))
