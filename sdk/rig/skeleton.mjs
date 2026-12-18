// Actor-local Y points down, Z points towards the camera. All new dimensions
// are derived from the package, independent of the stage and output resolution.
import {skeleton} from '../kinematics/skeleton.mjs'
import {pose, audit, plus, mul} from '../kinematics/integrity.mjs'

export function structure(m) {
  const legs=m.thigh+m.shin, arms=m.arm+m.fore
  const standing=m.floor-m.pelvisY-m.ankleHeight
  if (!(standing>Math.abs(m.thigh-m.shin) && standing<=legs+.01)) {
    throw RangeError('Unreachable standing height')
  }
  const rest=skeleton(m)
  const issues=audit(m,pose(m))
  if (issues.length) throw RangeError('Invalid rest pose: '+issues.join(','))
  return {legs,arms,standing,rest}
}

export function fit(m,player,scale,y) {
  const ref=player.fit
  if (!ref) return {scale,y}
  if (ref.anchor==='shoulders') return {scale,y:y+(m.floor-ref.length)*scale}
  if (ref.anchor==='stride') return {scale:scale*ref.length/(m.thigh+m.shin),y}
  if (ref.anchor==='floor') return {scale:scale*ref.length/m.floor,y}
  throw RangeError('Unknown framing reference')
}

export function centers(m,p) {
  const [a,b]=p.limbs
  const pelvis=mul(plus(a.leg.root,b.leg.root),.5)
  const spine=p.rig?p.dir.rotate(p.rig.lumbar):plus(pelvis,mul(plus(p.chest,mul(pelvis,-1)),.46))
  const neck=p.rig?p.dir.rotate(p.rig.head):plus(p.chest,[0,-(m.neckLength??42),0])
  return {pelvis,spine,neck}
}
