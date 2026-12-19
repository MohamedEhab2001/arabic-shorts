// Deterministic rig sampling. Renderers can supply a callback for selected poses.
import {identity,pose} from '../kinematics/integrity.mjs'
import {perform} from '../performance/index.mjs'
import {anatomy} from './anatomy.mjs'

export const actions=['walk','run','brake','turn','lift','reach','give','receive','door','react','listen','speak','sit','rise']
export function exercise(input,{frames=80,visit,sequence=actions}={}){
 if(!Number.isInteger(frames)||frames<2||!sequence.length)throw RangeError('Missing samples')
 const m=identity(input)
 let checked=0
 const issues=[]
 for(const kind of sequence){
  if(!actions.includes(kind))throw Error('Unknown action '+kind)
  for(let frame=0;frame<frames;frame++){
   const time=2*frame/(frames-1)
   const yaw=kind==='turn'?time*180:kind==='walk'?90:kind==='run'?-90:15
   const cue={kind,time,duration:2,target:[.5,.38],volume:.5,load:.75}
   const action=perform(m,{yaw,time,move:['walk','run'].includes(kind)?kind:''},cue)
   const p=pose(m,action)
   const result=anatomy(m,p)
   for(const issue of result.issues)issues.push({...issue,actor:m.id,kind,frame})
   visit?.({actor:m,kind,frame,action,pose:p,result})
   checked++
  }
 }
 return {id:m.id,checked,issues}
}
