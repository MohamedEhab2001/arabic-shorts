import {DIGIT_NAMES,makeHand,capsule} from '../kinematics/digits.mjs'

export const shapes=Object.freeze(['rest','open','point','fist','cylinder','flat','pinch','palm','shake','waist'])
const controls={
  rest:{kind:'rest'}, open:{kind:'open'}, point:{kind:'point'},
  fist:{kind:'knock',twist:-.25},
  cylinder:{kind:'hold'}, pinch:{kind:'pinch',twist:-.32},
  flat:{kind:'open',twist:.35,spread:.1,curls:[.08,.1,.12,.16,.7]},
  palm:{kind:'open',twist:1.12,spread:.41,curls:[.15,.21,.21,.24,.23]},
  shake:{kind:'open',twist:-.89,spread:.13,curls:[.24,.34,.39,.42,.04]},
  waist:{kind:'rest',twist:.25,spread:.36,curls:[.08,.18,.28,.39,.9]}
}

export function selectGrip(obj) {
  if (obj.handPose) return obj.handPose
  const map={power:'cylinder',handle:'cylinder',support:'palm',pair:'cylinder',pinch:'pinch'}
  if (Object.hasOwn(map,obj.grip)) return map[obj.grip]
  if (obj.thickness!=null && obj.thickness<.12*obj.width) return 'flat'
  return 'cylinder'
}

export function handPose(m,name) {
  if (!Object.hasOwn(controls,name) || (m.rig && !m.rig.hands.poses.includes(name))) {
    throw RangeError('Unsupported hand pose '+name)
  }
  const {curls,...spec}=controls[name]
  if (curls) spec.digits=Object.fromEntries(DIGIT_NAMES.map((id,i)=>[id,{curl:curls[i]}]))
  return {...spec,shape:name}
}

export function studyHand(m,side,name,angle=0,turn) {
  const preset=handPose(m,name)
  const object=name==='cylinder'?capsule([0,-16,7],4,24):undefined
  return makeHand(side,preset.kind,angle,{...preset,object,spec:m.hand,twist:turn??preset.twist})
}

// A bound grip uses the contact solver. Free poses use the authored curl envelope.
export function applyHands(m,a,objects,player) {
  if (!m.rig) return
  for (const [side,h] of Object.entries(a.hands??{})) {
    const shape=h.shape??(h.object && player.target?selectGrip(objects[player.target]):null)
    if (!shape) continue
    const preset=handPose(m,shape)
    a.hands[side]=h.object?{...h,shape}:{...preset,...h}
  }
}
