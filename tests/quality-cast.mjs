export const profiles=[
 {id:'reed',hand:{scale:.86},revision:1,span:42,hip:21,arm:91,fore:84,thigh:133,shin:129,
  floor:437,pelvisY:142,ankleHeight:34,height:1.04,palette:{skin:'#ae6744',edge:'#773724',hair:'#241929',garment:'#27426e',trim:'#41c2b1'},
  gear:[{id:'satchel',side:1,anchor:'hip',motion:'bag'}]},
 {id:'ochre',hand:{scale:1.15},revision:1,span:60,hip:30,arm:111,fore:103,thigh:101,shin:98,
  floor:396,pelvisY:156,ankleHeight:42,height:.94,palette:{skin:'#f1bb88',edge:'#985639',hair:'#733829',garment:'#903d3e',trim:'#efab35'},
  gear:[{id:'pouch',side:-1,anchor:'hip',motion:'bag'}]}
]
import assert from 'node:assert/strict'
import {pose,attach,identity} from '../sdk/kinematics/integrity.mjs'
import {perform} from '../sdk/performance/index.mjs'
import {anatomy} from '../sdk/quality/anatomy.mjs'
import {fall} from '../sdk/kinematics/fall.mjs'
import {capsule} from '../sdk/kinematics/digits.mjs'

const actions=['walk','run','brake','turn','lift','reach','give','receive','door','react','listen','speak','sit','rise']
let count=0
for(const spec of profiles){
 const m=identity(spec),depth=new Set()
 for(const kind of actions)for(let i=0;i<48;i++){
   const time=i/24
   const yaw=kind==='turn'?time*180:kind==='walk'?90:kind==='run'?-90:15
   const action={yaw,time,move:['walk','run'].includes(kind)?kind:''}
   const cue={kind,time,duration:2,target:[.5,.38],volume:.5,load:.75}
   const p=pose(m,perform(m,action,cue))
   assert.deepEqual(anatomy(m,p).issues,[],m.id+' '+kind+' frame '+i)
   assert.equal(p.limbs[0].hand.spec.scale,m.hand.scale)
   const [gear]=attach(m,p)
   assert.equal(gear.side,m.gear[0].side)
   assert([...gear.at,...gear.mount.root].every(Number.isFinite))
   depth.add(gear.mount.far)
   count++
 }
 assert.equal(depth.size,2)
 for(const direction of [-1,1]){
   const s=m.hand.scale
   const object=capsule([0,-16*s,7*s],4.3*s,26*s)
   const grip={angle:0,object,graspAt:[direction*m.span,90,90]}
   const q=anatomy(m,pose(m,{hands:{[direction]:grip}}))
   assert.deepEqual(q.issues,[])
   assert.equal(q.measurements.find(t=>t.side===direction).grip,5)
   let plants=new Map()
   for(let i=0;i<=120;i++){
     const f=fall(m,i/120,{direction})
     assert(f.hip.every(Number.isFinite))
     // A lifted toe may land in a new place. Only compare continuous contacts.
     plants=new Map([...plants].filter(([k])=>f.plants.some(c=>c.part+c.side===k)))
     for(const {part,side,world} of f.plants){
       const k=part+side
       if(!plants.has(k))plants.set(k,world[0])
       assert(Math.abs(plants.get(k)-world[0])<1e-5)
     }
   }
   assert(plants.size>=5)
 }
}
console.log('09',count,'actor samples, two new proportions, mirrored attachments and grips, four falls')
