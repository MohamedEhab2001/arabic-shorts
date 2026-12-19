import assert from 'node:assert/strict'
import {approach,sweepRoute} from '../sdk/physics/travel.mjs'
import {anatomy} from '../sdk/quality/anatomy.mjs'
import {pose} from '../sdk/kinematics/integrity.mjs'
const wall={id:'jamb',min:[2,0,-.3],max:[2.001,4,.3]}
const over={id:'arch',min:[0,3,-2],max:[4,4,2]}
const past={id:'far',min:[4,0,-2],max:[5,4,2]}
const path=(a,b,boxes)=>sweepRoute(a,b,[.25,.25],2,boxes)
assert.equal(path([0,0,0],[9,0,0],[past,over,wall]).stop,'jamb')
assert.equal(path([0,0,0],[1e4,0,0],[wall]).to[0],1.75)
assert.equal(path([2.251,0,0],[5,0,0],[wall]).stop,null)
assert.equal(path([0,0,1],[4,0,1],[wall]).stop,null)
assert.equal(path([0,0,1],[4,0,-1],[wall]).stop,'jamb')
assert.throws(()=>path([2,0,0],[4,0,0],[wall]))
assert.throws(()=>path([NaN,0,0],[4,0,0],[wall]))
let n=0
for(const m of [{arm:98,fore:96,thigh:115,shin:114,span:49,floor:410,hip:24},
 {arm:90,fore:87,thigh:99,shin:93,span:42,floor:373,hip:19},
 {arm:104,fore:110,thigh:138,shin:122,span:60,floor:441,hip:31}]){
 for(const run of [true,false])for(const dir of [-1,1]){
  const route=approach(m,{from:[2-dir*2,0,0],to:[2+dir*2,0,0],unitsPerMetre:300,boxes:[wall],run})
  assert.equal(route.stop,wall.id)
  const at=route.sample(route.duration*.5)
  let prev=0
  for(let k=0;k<=120;k++){
    const t=route.duration*k/100,s=route.sample(t)
    const progress=dir*(s.position[0]-2)+2
    assert(progress>=prev-1e-9&&progress<2)
    assert.deepEqual(anatomy(m,pose(m,s.action)).issues,[])
    if(k>=100)assert(Math.hypot(...s.velocity)<1e-6)
    prev=progress;n++
  }
  assert.deepEqual(at,route.sample(route.duration*.5))
 }
}
console.log(n,'rig poses, 12 paths and swept solids passed')
