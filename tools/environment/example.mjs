import * as T from 'three'
import {buildScene} from '../../sdk/environment/kit.mjs'
import {exportGLB} from '../../sdk/environment/glb.mjs'
import {writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

export function courtyard(seed=7){
 return buildScene(T,k=>{
  k.box(0,-.1,0,20,.2,20,'#c9af81')
  k.box(0,1.6,-4,13,3.2,.35,'#dba979')
  k.solid('back',[-6.5,0,-4.175],[6.5,3.2,-3.825])
  for(const x of [-3,-1.7,1.7,3]){
   k.cyl(x,1.55,-1.4,.18,.23,3.1,'#e2c9a7')
   k.box(x,3.1,-1.4,.55,.17,.55,'#19525a')
   k.solid('column'+x,[x-.23,0,-1.63],[x+.23,3.1,-1.17])
  }
  k.box(0,3.36,-1.4,7,.35,.55,'#9e624e')
  k.scatter(10,{x:[-3.5,-1.9],z:[0,1.2],spacing:.33},(x,z)=>{
   k.lathe(x,0,z,[[.1,0],[.16,.23],[.09,.3],[.09,.35]],'#bd6141')
  })
  k.light(0,1.8,-2.6,'#ffac55',20,7)
 },{seed})
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const [file,seed]=process.argv.slice(2)
 if(!file||!/[.](json|glb)$/.test(file))throw Error('Expected destination.json or destination.glb and optional seed')
 const world=courtyard(seed===undefined?undefined:Number(seed))
 writeFileSync(file,file.endsWith('.json')?JSON.stringify(world):exportGLB(world),{flag:'wx'})
}
