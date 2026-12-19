import assert from 'node:assert/strict'
import {pose} from '../sdk/kinematics/integrity.mjs'
import {projectPose} from '../sdk/lighting/posed.mjs'
import {surface} from '../sdk/lighting/surface.mjs'
import {contactField} from '../sdk/lighting/contact.mjs'
import {lightLayer} from '../sdk/lighting/index.mjs'
const model={span:43,hip:23,arm:92,fore:92,thigh:104,shin:106,pelvisY:139,floor:383,ankleHeight:36,
 gear:[{id:'case',motion:'bag',anchor:'hip',side:-1}]}
const camera={a:1,b:0,c:0,d:1,e:0,f:0}
const item={item:{world:[40,80,15],tilt:.44},dimensions:{width:15,height:32}}
function render(yaw,options,M=camera){
 const action={yaw,follow:{bag:.12}}
 return projectPose(model,pose(model,action),action,130,225,.7,M,[item],options).forms
}
assert.deepEqual(render(-39),render(-39,{protectProps:false}))
assert.throws(()=>render(0,{protectProps:'true'}))
for(const M of [camera,{a:0,b:1,c:-1,d:0,e:300,f:0},{...camera,a:-1,e:250}]){
 const forms=render(-39,{protectProps:true},M)
 const faces=forms.filter(s=>s.face)
 assert.equal(faces.length,2)
 assert.ok(faces.some(s=>s.face.flat&&s.a[2]<0))
 assert.ok(faces.some(s=>!s.face.flat))
 const mask={width:300,height:300,data:new Uint8ClampedArray(300*300*4).fill(255)}
 const map=surface(mask,forms)
 for(const face of faces){
  const i=Math.floor(face.a[1])*mask.width+Math.floor(face.a[0])
  assert.equal(map.owner[i],forms.indexOf(face)+1)
  assert.ok(Number.isFinite(map.z[i]))
  assert.ok(Math.abs(map.nx[i])<.1&&Math.abs(map.ny[i])<.1)
 }
}
assert.equal(render(-90,{protectProps:true}).filter(f=>f.face?.flat).length,0)
console.log('Opt-in projection, near and far hip, held object, rotated and mirrored cameras passed')

const w=61,h=51,center=25*w+30
const picture=()=>({width:w,height:h,data:Uint8ClampedArray.from({length:w*h*4},(_,i)=>i%4===3?255:140)})
const rear={a:[25,17,85],b:[37,39,85],r:7,order:-15}
const panel={a:[30,25,-30],b:[30,25,-30],r:17,h:18,order:6,
 face:{flat:true,inv:[1/17,0,0,1/18],rx:17,ry:18,depth:33}}
const wrist={a:[36,25,60],b:[47,25,60],r:4,order:49}
const field=surface(picture(),[rear,panel,wrist])
assert.equal(field.owner[center],2)
assert.equal(field.owner[center+6],3)
const mask=picture()
mask.data[4*center+3]=0
const lit=lightLayer(mask,[rear,panel,wrist],{ao:1,azimuth:-60,elevation:35})
assert.equal(lit.data[4*center+3],0)
const depth=Float32Array.of(64,40,40,40,40,58,58),owners=Uint16Array.of(1,2,2,2,2,3,3)
const before=contactField(7,1,depth,owners,2)
const after=contactField(7,1,depth,owners,2,[rear,panel,wrist])
assert.ok(before[1]>0)
assert.equal(after[1],0)
assert.ok(after[4]>0)
const same=lightLayer(picture(),[panel],{ao:1})
assert.deepEqual(lightLayer(picture(),[panel],{ao:0}),same)
assert.deepEqual(lightLayer(picture(),[panel],{ao:1}),same)
console.log('Foreground ownership, rear rejection, real front contact, silhouette and stable RGB passed')
