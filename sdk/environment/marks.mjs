// Named stage positions are independent of the cast. A new rig can use a
// different envelope without regenerating the geometry or changing its hash.
import {sweepRoute} from '../physics/travel.mjs'
export function stageMarks(world,marks,{half=[.28,.2],height=1.9}={}){
 const result=new Map()
 for(const {id,at,yaw=0} of marks){
  if(typeof id!=='string'||!id.trim()||result.has(id)||!Number.isFinite(yaw))
   throw RangeError('Invalid stage mark')
  sweepRoute(at,at,half,height,world.solids)
  result.set(id,{at:[...at],yaw})
 }
 return result
}
