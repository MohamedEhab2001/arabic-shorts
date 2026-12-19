import assert from 'node:assert/strict'
import {exercise} from '../sdk/quality/stress.mjs'
import {profiles} from './quality-cast.mjs'
import {qualityGate} from '../sdk/quality/gate.mjs'
for(const m of profiles){
 const report=exercise(m)
 assert.equal(report.checked,1120)
 assert.deepEqual(report.issues,[])
 const gate=qualityGate({frames:1})
 exercise(m,{frames:2,sequence:['walk'],visit({frame,pose}){
  if(frame)return
  pose.limbs[0].hand.joints.pop()
  gate.frame(0,[{id:m.id,model:m,pose}])
 }})
 const fail=gate.report()
 assert.equal(fail.passed,false)
 assert.ok(fail.issues.some(i=>i.code==='digits'&&i.frame===0))
}
assert.throws(()=>exercise(profiles[0],{frames:0}))
