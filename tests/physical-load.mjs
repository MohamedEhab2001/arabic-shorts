import assert from 'node:assert/strict'
import {sampler} from '../tools/shot/export.mjs'
import {pose,contactError,distance} from '../sdk/kinematics/integrity.mjs'
import {contacts} from '../sdk/performance/contact.mjs'
import {bindLoad,director} from '../sdk/kinematics/director.mjs'
import {clearance} from '../sdk/kinematics/skeleton.mjs'

let samples=0,grips=0
for(const k of [.8,1,1.2]){
 const m={id:'test',span:49*k,arm:98*k,fore:96*k,thigh:115*k,shin:114*k,hip:24*k,
   floor:182+228*k,height:1,hand:{scale:k}}
 const raw={mass:.4,width:54*k,depth:12*k,inset:46*k,support:236*k,travel:120*k,
   height:145*k,layer:45,radius:4,shoulderGap:0}
 const bounds={top:26*k,left:-95*k,right:95*k,bottom:260*k,back:0,front:180*k}
 const load={...raw,contact:{margin:2*k,bounds}}
 const role={actor:'a',action:'lift',target:'box',x:320,y:480,scale:1.2}
 const run=obj=>director({a:m},{box:obj})(role)
 const old=run(raw)(2),safe=run(load)(2)
 assert.equal(old.object.depth,undefined)
 assert.equal(safe.object.y,load.height+bounds.top)
 assert.ok(safe.object.depth>raw.depth)
 assert.deepEqual(bindLoad(m,old.action,old.object,load),safe)
 const tube=({x,y,depth=raw.depth})=>({a:[x,y-load.height+load.width,depth],
   b:[x,y-load.width,depth],r:load.width})
 assert.ok(contacts(m,pose(m,old.action),[tube(old.object)])['body/0']<0)
 const shot={actors:{a:m},objects:{box:load},width:800,height:540,fps:24,duration:5,
   clips:[{start:0,end:5,players:[{...role,tracks:{yaw:[[0,-8],[2,8],[5,-8]]},
           performance:{kind:'lift',intensity:.55}}]}]}
 const original=structuredClone(shot),sample=sampler(shot)
 for(let i=0;i<120;i++){
  const [player]=sample(i).players,[box]=player.items
  const p=pose(m,player.action),v=tube(box),gaps=contacts(m,p,[v])
  assert.ok(box.y>=load.height+bounds.top-1e-6&&box.y<=bounds.bottom)
  assert.ok(box.depth-v.r>=bounds.back&&box.depth+v.r<=bounds.front)
  assert.ok(gaps['body/0']>=load.contact.margin-1e-6)
  for(const {side,arm,graspAt} of p.limbs){
   assert.ok(gaps[side+'/upper/1']>=load.contact.margin-1e-6)
   assert.ok(gaps[side+'/fore/1']>=-1e-6)
   assert.ok(clearance(arm.root,arm.root,.23*m.span,v.a,v.b,v.r)>=load.contact.margin-1e-6)
   assert.equal(!!graspAt,box.held)
   if(graspAt){
     const hit=contactError(p,side,graspAt)
     assert.ok(hit.passed&&hit.contactCount===5&&hit.residual<1e-6)
     const [x,y,z]=box.world
     const target=[x+side*load.width*player.scale,y-load.inset*player.scale,z]
     assert.ok(distance(player.points[side===1?'L.contact':'R.contact'],target)<1e-6)
     grips++
   }
  }
  samples++
 }
 assert.deepEqual(sample(42),sample(42))
 assert.deepEqual(shot,original)
 for(const bad of [{top:160*k,bottom:200*k},{front:60*k},{left:0,right:55*k},{front:NaN}]){
   assert.throws(()=>run({...load,contact:{bounds:bad}})(2),/load/)
 }
 assert.throws(()=>run({...load,contact:{bounds:{back:500*k}}})(2),/safe load grip/)
}
console.log('Physical lift passed',samples,'frames',grips,'five-finger contacts')
