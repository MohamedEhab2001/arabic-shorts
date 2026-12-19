import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {buildSet,setIds,partIds,placePart} from '../library/sets/index.mjs'
import {exportLibrary} from '../library/sets/build.mjs'
import {buildScene} from '../sdk/environment/kit.mjs'
import {loadSet} from '../tools/environment/registry.mjs'
import {sweepRoute} from '../sdk/physics/travel.mjs'

const counts={yard:[1064,76274,13],temple:[1238,78458,10],river:[716,63170,8]}
const folder=mkdtempSync(join(tmpdir(),'set-test-'))
const root=join(folder,'export')
try{
 const catalog=exportLibrary(root)
 assert.throws(()=>exportLibrary(root),{code:'EEXIST'})
 assert.deepEqual(catalog.sets.map(item=>item.id),Object.keys(counts))
 assert.deepEqual(catalog.parts.map(item=>item.id),partIds)
 for(const id of setIds){
   const {world,marks,cameras,looks}=loadSet(join(root,'sets.json'),id,{verifyExports:true})
   const {meshes,solids,lights}=world
   assert.deepEqual([meshes.length,meshes.reduce((n,m)=>n+m.indices.length/3,0),solids.length],counts[id])
   assert.equal(lights.length,2)
   assert.deepEqual([...cameras.keys()],['wide','over_shoulder','close'])
   assert.deepEqual(looks,['morning','noon','sunset','night'])
   assert.deepEqual([...marks.keys()],['center','left','right'])
   assert.equal(sweepRoute(marks.get('left').at,marks.get('right').at,[.25,.23],1.95,solids).stop,null)
   assert.equal(JSON.stringify(buildSet(T,id).world)===JSON.stringify(world),true)
 }
 for(const {id,glb,solids} of catalog.parts){
   const file=readFileSync(join(root,glb.file))
   assert.equal(createHash('sha256').update(file).digest('hex'),glb.sha256)
   const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(file).buffer,'')
   assert.ok(solids.length&&solids[0].id===id)
   assert.deepEqual(scene.userData.solids,solids)
 }
 const example=buildScene(T,k=>{
   placePart(k,'column',{x:-3,z:1,id:'west'})
   placePart(k,'column',{x:3,z:1,id:'east'})
   placePart(k,'lantern',{x:2,z:3})
 })
 assert.equal(example.lights.length,1)
 assert.equal(sweepRoute([0,0,1],[5,0,1],[.2,.2],1.9,example.solids).stop,'east')
 assert.throws(()=>placePart({},'constructor'))
 assert.throws(()=>buildSet(T,'__proto__'))
 assert.throws(()=>buildSet(T,'yard',{look:'unavailable'}))
 console.log('Verified three deterministic sets and eleven independent props')
}finally{rmSync(folder,{recursive:true,force:true})}
