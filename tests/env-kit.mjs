import assert from 'node:assert/strict'
import * as T from 'three'
import {buildScene,checkCamera} from '../sdk/environment/kit.mjs'
import {validateWorld} from '../sdk/environment/view.mjs'
import {stageMarks} from '../sdk/environment/marks.mjs'
import {sweepRoute} from '../sdk/physics/travel.mjs'
import {contactMotion} from '../sdk/physics/contact.mjs'
import {courtyard} from '../tools/environment/example.mjs'
const s=validateWorld(courtyard())
assert.deepEqual(s,courtyard())
assert.notDeepEqual(s,courtyard(42))
assert.throws(()=>courtyard(-1))
assert.throws(()=>checkCamera({from:[0,1,1],to:[0,0,1],fov:45}))
const mark={id:'solo',at:[0,0,0]}
assert.deepEqual(stageMarks(s,[mark]).get('solo').at,mark.at)
assert.throws(()=>stageMarks(s,[mark,mark]))
assert.throws(()=>stageMarks(s,[{...mark,at:[1.7,0,-1.4]}]))
assert.equal(sweepRoute([0,0,0],[0,0,-12],[.25,.25],1.6,s.solids).stop,'back')
const prop=contactMotion({half:[.1,.1,.1],boxes:s.solids,
 release:{position:[0,1,0],velocity:[0,0,-60]}})
assert.equal(prop.sample(.1).contacts[0].id,'back')
const c='#abc123'
validateWorld(buildScene(T,k=>{
 k.mesh([[0,0,0],[1,0,0],[0,1,0]],[[0,1,2]],c)
 k.ball(1,1,1,2,.1,.1,c)
 k.rod([0,1,2],[2,1,2],.05,c)
}))
for(const make of [
 k=>k.box(0,0,0,2,0,1,c),k=>k.ball(0,1,2,1,2,1,c,{rot:[NaN,1,0]}),
 k=>k.rod([1,2,3],[1,2,3],.2,c),k=>k.mesh([[0,0,0]],[[0,1,0]],c),
 k=>k.scatter(2,{x:[0,0],z:[0,0],spacing:1},()=>{}),
 k=>k.solid('bar',[2,1,0],[1,3,1]),k=>k.light(0,1,1,c,-1,3)
])assert.throws(()=>buildScene(T,k=>{k.box(0,0,0,1,1,1,c);make(k)}))
const bad=structuredClone(s)
bad.meshes[0].indices[0]=-1
assert.throws(()=>validateWorld(bad))
console.log('Deterministic set, placement, contact and geometry checks passed')
import {loadSet} from '../tools/environment/registry.mjs'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
const dir=mkdtempSync(join(tmpdir(),'stage-test-'))
try{
 const data=JSON.stringify(s),path=join(dir,'sets.json')
 const entry={id:'one',scene:{file:'one.json',sha256:createHash('sha256').update(data).digest('hex')},
   marks:[mark],cameras:{wide:s.camera},looks:['noon']}
 writeFileSync(join(dir,'one.json'),data)
 writeFileSync(path,JSON.stringify({version:1,sets:[entry]}))
 assert.deepEqual(loadSet(path,'one').world,s)
 assert.throws(()=>loadSet(path,'two'))
 writeFileSync(join(dir,'one.json'),data+' ')
 assert.throws(()=>loadSet(path,'one'),/mismatch/)
}finally{rmSync(dir,{recursive:true,force:true})}
