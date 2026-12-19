// Shared, channel-independent environments. All coordinates are Y up, in metres.
import {buildScene} from '../../sdk/environment/kit.mjs'
import {stageMarks} from '../../sdk/environment/marks.mjs'
import {periods} from '../../sdk/lighting/daylight.mjs'
import {build as yard,yardParts} from './yard.mjs'
import {build as temple,templeParts} from './temple.mjs'
import {build as river,riverParts} from './river.mjs'

export {yardParts,templeParts,riverParts}
const recipes={yard,temple,river}
export const setIds=Object.freeze(Object.keys(recipes))

export function pave(k){
 const palette=['#d6985f','#e0a367','#d8995e','#cf8e55','#e3a567','#d5975e','#dfa468']
 k.box(0,-.12,0,32,.16,26,'#895032',{group:'footing'})
 for(let r=-7;r<=5;r++)for(let i=-6;i<=6;i++){
   const tint=palette[Math.floor(k.rng()*palette.length)]
   k.box((i+(r%2)*.5)*1.32,-.054,.86*r,1.312,.108,.852,tint,{group:'paving'})
 }
}

export function buildSet(T,id,{seed=392,look='morning'}={}){
 if(!setIds.includes(id)||!periods.includes(look))throw RangeError('Unknown set or look')
 const world=buildScene(T,k=>{
   if(id!=='river')pave(k)
   recipes[id](k)
 },{seed,look})
 const marks=[
   {id:'center',at:[0,0,0],yaw:0},
   {id:'left',at:[-.685,0,.55],yaw:47},
   {id:'right',at:[.67,0,.48],yaw:-43}
 ]
 stageMarks(world,marks)
 const cameras={
   wide:structuredClone(world.camera),
   over_shoulder:{from:[-1.5,1.48,2.9],to:[.63,1.4,.41],fov:27},
   close:{from:[.04,1.56,3.1],to:[.67,1.54,.48],fov:16}
 }
 return {world,cameras,marks,looks:[...periods]}
}

// Parts include compact collision shapes. Painted ornament, foliage and
// lantern flames are deliberately excluded from travel bounds.
const parts={
 palm(k,x,z,id){
   yardParts(k).palm(x,z,3.5,.18,.27)
   k.solid(id,[x-.2,0,z-.2],[x+.47,3.5,z+.47])
 },
 ladder(k,x,z,id){
   yardParts(k).ladder([x,0,z],[x,2.32,z-.5],.48,9)
   k.solid(id,[x-.32,0,z-.55],[x+.32,2.32,z+.05])
 },
 jar(k,x,z,id){
   yardParts(k).jar(x,z,.93,'#a44528')
   k.solid(id,[x-.38,0,z-.35],[x+.38,.94,z+.35])
 },
 basket(k,x,z,id){
   yardParts(k).basket(x,z,.36)
   k.solid(id,[x-.36,0,z-.36],[x+.36,.38,z+.36])
 },
 sack(k,x,z,id){
   yardParts(k).sack(x,z,1.1,'#efb163')
   k.solid(id,[x-.47,0,z-.47],[x+.47,1.1,z+.47])
 },
 portal(k,x,z,id){yardParts(k).gateway(x,z,id)},
 silo(k,x,z,id){
   yardParts(k).silo(x,z,1.17,3.46,'#de9453',1)
   k.solid(id,[x-1.23,0,z-1.23],[x+1.23,3.46,z+1.23])
   k.solid(id+'-steps',[x-.18,0,z+.5],[x+1.02,3.71,z+2.2])
 },
 column(k,x,z,id){templeParts(k).colonnade(x,z,id)},
 brazier(k,x,z,id){templeParts(k).torch(x,z,id)},
 urn(k,x,z,id){
   templeParts(k).urn(x,z,1.1,'#aa3020')
   k.solid(id,[x-.26,0,z-.26],[x+.26,1.1,z+.26])
 },
 lantern(k,x,z,id){
   riverParts(k).lantern(x,0,z,1,0)
   k.solid(id,[x-.15,0,z-.15],[x+.15,.5,z+.15])
 }
}
export const partIds=Object.freeze(Object.keys(parts))
export function placePart(k,name,{x=0,z=0,id=name}={}){
 if(!partIds.includes(name)||![x,z].every(Number.isFinite))throw RangeError('Bad part or location')
 parts[name](k,x,z,id)
}
