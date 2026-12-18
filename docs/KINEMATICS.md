# Optional character kinematics · API 1

The original mixed-scene skin, pose solver and browser renderer keep their existing defaults. Import the sampler explicitly from a trusted local module. This library has no Blender, network or artwork dependency. It does not replace the standard episode renderer.

```js
import {motionSampler} from './sdk/kinematics/index.mjs'
const model = {
  id:'example', revision:1, palette:{ink:'#203744'}, gear:[], height:1,
  hip:24, span:49, thigh:115, shin:114, floor:410, arm:98, fore:96
}
const sample = motionSampler({
  mode:'kinematics', version:1, model,
  cue:{actor:model.id, action:'climb', options:{down:true}}
})
const {joints, root, plants} = sample(1.25)
```

Use mode mixed-scene with skin and action to sample sdk/pose.mjs verbatim. Its planar output is distinct from the opt-in model above. Kinematics samples absolute seconds. Joints use design units relative to the shoulder origin, +X right, +Y down, +Z toward the viewer. Apply root translation and joints.offset, subtract floor, then scale for presentation. Body yaw uses degrees, wrist angles use radians. Rig defaults use 146 for pelvisY and 36 for ankleHeight. For uniform resizing change display scale. For new proportions supply measured lengths and retest the actual set. Stair defaults scale with leg length. Supply explicit rise and run for fixed scenery. Impossible reach should fail review.

The director supports climb, sit, travel, react and lift. Pass a named object for lift. Its width is the horizontal distance from center to each grip, height includes the silhouette, inset is measured from the base, support is the original base Y, travel is the requested rise and depth is the grip plane in model units. Layer controls draw order. Use calibrated mass (0–1), radius and optional shoulderGap. See tests/kinematics.mjs in the development checkout. An upper arm passing behind a held object uses a wrap binding, while a near-surface hand contact can keep the entire limb in front. These are drawing constraints, not general rigid body dynamics.

Use performer(model, paint) for trusted custom drawing. Supply head, body, leg, shoe, sleeve, forearm, hand and accessory callbacks, plus prop when used. Supply character artwork, wardrobe, audio and scene data in private project storage. A profile change requires a new revision. Customer bundles enumerate modules in tools/product.py and exclude project assets. Test with npm test and npm run test:render in a development checkout.
