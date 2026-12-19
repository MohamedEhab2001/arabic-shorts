# Articulated animation in external styles

Import World, ActiveRig, fabric, separate, digits and bakeMotion from
`/sdk/dynamics.mjs` in a trusted extension. Only the extension opts in.
Select the tier as described in [Performance](PERFORMANCE.md).

Use one consistent coordinate system with positive Y downward. Choose a
fixed rate of fps times substeps. Apply motion targets, loads and fabric
anchors before each step, then resolve fold contacts. Keep snapshots separate
from mutable solver state. Index them by absolute frame so parallel captures
and out-of-order previews produce the same pose.

```js
const world = new World({hz:120, floor:0});
const rig = new ActiveRig(world);
rig.target("ankle", [0,-5,0], {pinned:true});
rig.target("knee", [12,-100,0]);
rig.connect("ankle","knee",96);
const poses = bakeMotion({
  frames:450, fps:30, substeps:4, warmup:120,
  step(t) {
    rig.target("knee", [12+5*Math.sin(t*3),-100,0]);
    world.step();
  },
  snapshot: () => rig.pose()
});
```

A joint's first call sets its mass and drive compliance. Later calls move
the target. A pinned point has zero inverse mass. Drive strength and distance
constraints share the position solver. Choose soft targets on moving limbs and
hard anchors for planted feet. Pose targets supply joint direction and acting.
The solver does not infer anatomy, limit every joint angle or model tissue.

Give each garment panel a rectangular topology, unit-square material coordinates
and a rest position function. Stretch, diagonal shear and second-neighbor
bending constraints have separate compliance. Attach selected vertices, then
use world.exclude for articulated capsule contacts and separate for particle
separation. This is discrete cloth contact. Thin panels can still pass through
each other between samples. Use smaller timesteps and tighter spacing if needed.

A hand receives five independently posed chains. Each has a local [x,y] origin,
segment lengths and an equal-length list of relative angles in radians. Split
foreground and rear contacts at the prop surface when compositing. A character
artist supplies grasp poses, contact offsets, depth and release timings.

## Solid obstacles, hand release and walking clearance

The contact and travel modules below use metres, Y up, and seconds in world space. Give each solid a unique ID and two opposite box corners. Keep these coordinates separate from the drawing rig, whose Y axis points down. The new modules work in Node and the browser without a Blender runtime.

```js
import {contactMotion} from './sdk/physics/contact.mjs'
import {approach} from './sdk/physics/travel.mjs'

const boxes=[{id:'counter',min:[1.4,0,-1],max:[2.6,.8,1]}]
const drop=contactMotion({mass:2,half:[.12,.1,.12],boxes,
  release:{time:0,position:[.9,1.6,0],velocity:[1.9,.1,0]},
  gravity:9.81,friction:.5,restitution:.2})
const travel=approach(model,{from:[0,0,0],to:[3,0,0],boxes,unitsPerMetre:330})
const parcel=drop.sample(1)
const {position,action}=travel.sample(1)
```

A release can inherit both position and velocity from a hand callback. Supply a pure function of absolute time returning those two fields. The solver sweeps an axis-aligned prop with fixed orientation against static boxes and the floor. Contacts carry impact time and impulse. The surface normal determines the rebound. Friction reduces lateral slip until rest or the end of a support. Rotating bodies, prop-to-prop stacks and deforming bags require separate models.

Approach plans a straight, level movement and brakes before the nearest solid. The returned action drives the rig in local design units. Position is the foot centre in world space. Set half to two positive horizontal half-extents and height to the full standing height in metres for costumes, carried goods and unusual shapes. Use another segment to turn or navigate around a wall. Use the stair solver for a change of floor height.

## Protecting a two-handed load

For a shot lift set the object's contact field to `{"margin":2,"bounds":{"left":-160,"right":160,"top":24,"bottom":260,"front":190}}`. Dimensions are camera-local rig units, Y down, positive Z facing the viewer. Width measures the distance from the centre to each grip. The pivot lies at the bottom. Omit individual bounds to leave those sides open. The solver adjusts the item first and then solves the two arm chains against their sockets. An unreachable or obstructed placement fails and requires restaging. Old scenes without a contact field keep their original timing and placement.
