import assert from 'node:assert/strict'
import {contactMotion} from '../sdk/physics/contact.mjs'
const near=(x,y,eps=1e-9)=>assert.ok(Math.abs(x-y)<eps, x+' != '+y)
const half=[.1,.2,.15],release={time:0,position:[0,5.2,0],velocity:[2,0,1]}
const spec={half,release,gravity:10,friction:0,restitution:.5}
const arc=contactMotion(spec)
const flight=arc.sample(.4)
assert.equal(flight.released,true)
assert.equal(arc.sample(0).held,false)
near(flight.position[1],4.4);near(flight.velocity[1],-4)
near(flight.position[0],.8);near(flight.position[2],.4)
near(flight.energy,arc.sample(0).energy)
const impact=arc.sample(1)
assert.equal(impact.contacts.length,1)
near(impact.position[1],.2);near(impact.velocity[1],5)
near(impact.contacts[0].time,1);near(impact.contacts[0].speed,10)
near(impact.contacts[0].impulse,15)
near(arc.sample(1.5).position[1],1.45)
const heavy=contactMotion({...spec,mass:5}).sample(1)
assert.deepEqual(heavy.velocity,impact.velocity)
near(heavy.contacts[0].impulse,75);near(heavy.energy,impact.energy*5)
const elastic=contactMotion({...spec,restitution:1})
for(let i=0;i<=160;i++) near(elastic.sample(i/8).energy,elastic.sample(0).energy)
console.log('Gravity, time of impact, restitution, energy and mass-scaled normal impulse passed')

const held=contactMotion({half,release:{time:1,hand:t=>({position:[t,1.2,0],velocity:[1,0,0]})}})
assert.equal(held.sample(.7).held,true)
assert.equal(held.sample(.7).released,false)
near(held.sample(.7).position[0],.7)
near(held.sample(1).position[0],1);near(held.sample(1.2).position[0],1.2)
assert.equal(held.sample(1).released,true)
assert.deepEqual(held.sample(1).velocity,[1,0,0])
const rest=held.sample(5)
assert.equal(rest.resting,true)
assert.equal(rest.support,'floor')
assert.deepEqual(rest.position,held.sample(5000).position)
assert.deepEqual(rest.contacts,held.sample(5000).contacts)
assert.ok(rest.contacts.length>1)
console.log('Hand tracking, continuous release, inherited velocity, settling and long holds passed')

const ledge={id:'ledge',min:[-2,0,-1],max:[.9,1,1]}
const slide=contactMotion({...spec,release:{position:[0,1.2,0],velocity:[2,0,0]},boxes:[ledge],restitution:0})
assert.equal(slide.sample(.25).support,'ledge')
assert.equal(slide.sample(.51).grounded,false)
near(slide.sample(.6).position[1],1.15)
near(slide.sample(1).contacts[0].time,.5+Math.sqrt(.2))
const ramp=contactMotion({...spec,friction:.2,release:{position:[0,.2,0],velocity:[3,0,4]}})
near(ramp.sample(1).velocity[0],1.8)
near(ramp.sample(1).velocity[2],2.4)
near(ramp.sample(3).position[0],3.75)
near(ramp.sample(3).position[2],5)
assert.equal(ramp.sample(3).resting,true)
const thin={id:'wall',min:[3,0,-2],max:[3.0001,3,2]}
const fast=contactMotion({...spec,boxes:[thin],release:{position:[0,1,0],velocity:[10000,0,0]}})
const bounced=fast.sample(.001)
near(bounced.contacts[0].time,2.9/10000)
near(bounced.position[0],2.9-5000*(.001-2.9/10000))
assert.deepEqual(bounced.contacts[0].normal,[-1,0,0])
const pane={id:'pane',min:[-1,0,1],max:[1,2,1.001]}
const depth=contactMotion({...spec,boxes:[pane],release:{position:[0,1,0],velocity:[0,0,200]}})
near(depth.sample(.01).velocity[2],-100)
assert.deepEqual(depth.sample(.01).contacts[0].normal,[0,0,-1])
const ceiling={id:'ceiling',min:[-2,3,-2],max:[2,3.01,2]}
const upward=contactMotion({...spec,boxes:[ceiling],release:{position:[0,1,0],velocity:[0,20,0]}})
assert.equal(upward.sample(.2).contacts[0].id,'ceiling')
assert.equal(upward.sample(.2).contacts[0].normal[1],-1)
console.log('Finite ledge, floor sliding, X/Z walls and ceiling continuous collision passed')

const stairs=[ledge,{id:'lower',min:[.9,0,-1],max:[2.1,.5,1]}]
const scene={half,release:{position:[-.1,1.2,0],velocity:[2,.1,0]},boxes:stairs,restitution:.15,friction:.05}
const prop=contactMotion(scene)
const samples=Array.from({length:121},(_,i)=>prop.sample(i/24))
assert.ok(samples.at(-1).contacts.some(e=>e.id==='lower'))
assert.equal(samples.at(-1).resting,true)
for(let i=samples.length-1;i>=0;i--){
 assert.deepEqual(prop.sample(i/24),samples[i])
 if(i)assert.ok(samples[i].energy<=samples[i-1].energy+1e-8)
 const [x,y,z]=samples[i].position
 assert.ok(y>=half[1]-1e-9)
 for(const b of stairs)if(x>b.min[0]-half[0]+1e-9&&x<b.max[0]+half[0]-1e-9)assert.ok(y>=b.max[1]+half[1]-1e-9)
}
const expected=prop.sample(4)
prop.sample(4).contacts[0].normal.fill(9)
prop.sample(4).position.fill(9)
scene.release.position[0]=99
stairs[1].min[1]=99
assert.deepEqual(prop.sample(4),expected)
for(const bad of [{gravity:NaN},{mass:0},{mass:Infinity},{restitution:1.2},{friction:-.1},
 {floor:Infinity},{half:[0,1,1]},{boxes:[thin,thin]},{boxes:[{id:'bad',min:[0,1,0],max:[1,1,1]}]},
 {release:{position:[0,-1,0]}},{release:{position:[3,1,0]},boxes:[thin]},
 {release:{position:[1,2,3],velocity:[0,0,NaN]}},{release:{position:[0,1,0],hand:()=>[0,2,0]}}])
 assert.throws(()=>contactMotion({...spec,...bad}))
for(const time of [-1,Infinity,NaN])assert.throws(()=>arc.sample(time))
console.log('Step sequence, nonincreasing energy, 121 reverse seeks, mutation isolation and finite input guards passed')

const micro=contactMotion({...spec,settleSpeed:0,restitution:.9})
near(micro.sample(1000).position[1],half[1])
const touching=contactMotion({...spec,floor:.1,release:{position:[0,.3,0],velocity:[0,-1,0]}})
near(touching.sample(.01).contacts[0].time,0)
console.log('Sub-resolution rebounds and roundoff at release surfaces passed')

// Reproducible sweep through different aspect ratios, masses and trajectories.
let seed=112358
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const obstacles=[
 {id:'step',min:[-2,0,-1],max:[1,1,1]},
 {id:'curb',min:[1,0,-1],max:[2,.4,1]},
 {id:'wall',min:[3,0,-3],max:[3.02,5,3]},
 {id:'wall2',min:[-3,0,-3],max:[-2.99,5,3]}
]
for(let n=0;n<2000;n++){
 const extent=Array.from({length:3},()=>.01+random()*.2)
 const initial={position:[random()*2-1,1.4+random()*3,random()*2-1],velocity:[random()*16-8,2*random()-1,2*random()-1]}
 const motion=contactMotion({half:extent,mass:.2+(n%10),boxes:obstacles,release:initial,friction:random()*.4,restitution:random()*.85})
 let previous=Infinity
 for(let i=0;i<=40;i++){
  const {energy,position}=motion.sample(i/12)
  assert.ok(energy<=previous+1e-7)
  previous=energy
  assert.ok(position[1]>=extent[1]-1e-8)
  for(const b of obstacles)assert.ok(position.some((x,j)=>x<=b.min[j]-extent[j]+1e-8||x>=b.max[j]+extent[j]-1e-8))
 }
}
console.log('82,000 seeded samples with no penetration or energy gain passed')
