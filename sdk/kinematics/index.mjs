// Opt-in motion API. Existing mixed-scene contracts stay in their original units.
import {skeleton as legacy} from '../pose.mjs'
import {identity,pose,audit,contactError} from './integrity.mjs'
import {director} from './director.mjs'
export {performer} from './profile.mjs'
export {director,pose,audit,contactError}
export {fall} from './fall.mjs'
export {strike} from './strike.mjs'
export {talk} from './speech.mjs'

export function compileMotion(spec){
  if(spec?.version!==1) throw new TypeError('Expected motion version 1')
  const {model,cue,objects={}}=structuredClone(spec)
  const actor=identity(model)
  for(const key of ['floor','hip','span','height','thigh','shin','arm','fore']){
    if(!Number.isFinite(actor[key])||actor[key]<=0) throw new TypeError('Invalid '+key)
  }
  const get=director({[actor.id]:actor},objects)(cue)
  return seconds=>{
    if(!Number.isFinite(seconds)||seconds<0) throw new RangeError('Expected absolute seconds')
    const sample=get(seconds)
    const joints=pose(actor,sample.action)
    const issues=audit(actor,joints)
    for(const limb of joints.limbs){
      if(limb.graspAt && !contactError(joints,limb.side,limb.graspAt).passed) issues.push('grip')
    }
    if(issues.length) throw new RangeError('Invalid motion at '+seconds+'s: '+issues.join(', '))
    return {...sample,joints}
  }
}

// Select the contract explicitly. Never reinterpret a 2D skin as a volume rig.
export function motionSampler(request){
  if(request.mode==='kinematics') return compileMotion(request)
  if(request.mode==='mixed-scene') return t=>legacy(request.skin,request.action,t)
  throw new TypeError('Unknown motion mode')
}
