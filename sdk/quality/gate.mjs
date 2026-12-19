// A shot owns a sequential gate. Reset it on a cut to avoid sweeping across
// unrelated camera spaces. No pixels, poses or mutable artist data in reports.
import {anatomy} from './anatomy.mjs'
import {volumesFor,intersections} from './space.mjs'
import {coverage} from './visibility.mjs'

export function qualityGate({frames}){
 if(!Number.isSafeInteger(frames)||frames<1)throw RangeError('Expected a positive frame count')
 let next=0,previous=new Map(),samples=0
 const issues=[],checks={pairs:0,masks:0,grips:0,hands:0}
 const frame=(i,actors,{cut=false}={})=>{
   if(i!==next||i>=frames||!Array.isArray(actors))throw RangeError('Expected frame '+next+' and an actor list')
   const current=new Map(),found=[],counts={pairs:0,masks:0,grips:0,hands:0}
   for(const a of actors){
     const {id,model,pose,limits,volumes={},pairs=[],visibility=[]}=a
     if(typeof id!=='string'||!id.trim()||current.has(id))throw Error('Missing or duplicate track at frame '+i)
     const add=(issue,severity='critical')=>{
       if(typeof issue.code!=='string'||!issue.code)throw TypeError('Missing issue code')
       found.push({...structuredClone(issue),frame:i,actor:id,severity})
     }
     if(!Array.isArray(pose.limbs)||pose.limbs.length!==2||
        ![-1,1].every(side=>pose.limbs.some(v=>v.side===side&&v.hand&&v.arm&&v.leg))){
       add({code:'missing-limb'})
       current.set(id,null)
       continue
     }
     const result=anatomy(model,pose,limits)
     for(const issue of result.issues)add(issue)
     counts.hands+=result.measurements.length
     counts.grips+=result.measurements.filter(m=>m.grip!==null).length
     for(const issue of a.issues??[])add(issue)
     for(const {id:part,target,front,threshold} of visibility){
       counts.masks++
       const v=coverage(target,front,threshold)
       if(!v.ok)add({code:'occlusion',part,value:v.visible,limit:v.threshold})
     }
     const body=volumesFor(model,pose)
     for(const key of Object.keys(volumes))if(Object.hasOwn(body,key))throw Error('Reserved body volume '+key)
     const all={...body,...volumes}
     for(const hit of intersections(all,pairs,cut ? null : previous.get(id))){
       add({code:'intersection',...hit},hit.status==='review'?'review':'critical')
     }
     counts.pairs+=pairs.length
     current.set(id,structuredClone(all))
   }
   for(const k in counts)checks[k]+=counts[k]
   samples+=actors.length
   for(const issue of found)issues.push(issue)
   previous=current
   next++
 }
 function report(){
   const critical=issues.filter(i=>i.severity==='critical').length
   return {version:1,frames,checked:next,samples,checks:{...checks},critical,
     review:issues.length-critical,passed:next===frames&&critical===0,issues:structuredClone(issues)}
 }
 return {frame,report}
}

export function requirePass(r){
 if(r?.version!==1||!Number.isSafeInteger(r.frames)||r.frames<1||r.checked!==r.frames||
    !Array.isArray(r.issues)||r.review!==r.issues.length||r.issues.some(i=>i.severity!=='review')||
    r.critical!==0||r.passed!==true){
   const first=r?.issues?.find?.(i=>i.severity==='critical')
   throw Error('Quality gate blocked export'+(first?' at frame '+first.frame+' ('+first.actor+', '+first.code+')':''))
 }
 return r
}
