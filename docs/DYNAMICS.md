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
