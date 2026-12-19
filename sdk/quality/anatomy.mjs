import {distance,sub,contactError,audit} from '../kinematics/integrity.mjs'
import {validateContact} from '../kinematics/digits.mjs'

export function bend({root,joint,tip}){
 const a=sub(joint,root),b=sub(tip,joint)
 const cos=a.reduce((s,x,i)=>s+x*b[i],0)/(Math.hypot(...a)*Math.hypot(...b))
 if(!Number.isFinite(cos))throw Error('Degenerate joint')
 return 180/Math.PI*Math.acos(Math.min(1,Math.max(-1,cos)))
}
export function anatomy(m,p,{kneeLimit=142.01,elbowLimit=151.01,retreatLimit=Infinity,direction=0}={}){
 const issues=audit(m,p).map(code=>({code})),measurements=[]
 if(![1,-1,0].includes(direction)||!(kneeLimit>0&&elbowLimit>0&&retreatLimit>=0))throw Error('Invalid anatomical limits')
 for(const {side,arm,leg,hand,graspAt} of p.limbs){
   const knee=bend(leg),elbow=bend(arm)
   const retreat=Math.max(0,(arm.root[0]-arm.joint[0])*direction)/m.arm
   const note=(code,value,limit)=>issues.push({code,side,value,limit})
   if(knee>kneeLimit)note('knee',knee,kneeLimit)
   if(elbow>elbowLimit)note('elbow',elbow,elbowLimit)
   if(retreat>retreatLimit)note('retreat',retreat,retreatLimit)
   if(hand.joints.length!==5||hand.joints.some((j,i)=>j.points.length!==hand.spec.lengths[i].length+1||
      j.points.slice(1).some((pt,k)=>!(Math.abs(distance(j.points[k],pt)-hand.spec.lengths[i][k])<1e-6))))note('digits',hand.joints.length,5)
   let grip=null
   if(graspAt||hand.object){
     const q=graspAt?contactError(p,side,graspAt):validateContact(hand,{required:5})
     grip=q.contactCount
     if(!q.passed)note('grip',grip,5)
   }
   measurements.push({side,knee,elbow,retreat,grip})
 }
 return {issues,measurements}
}
