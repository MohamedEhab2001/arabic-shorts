# Optional film actions

These modules use absolute time and no shared actor state. Import only the controls
needed by a trusted project renderer. Keep drawings, grip profiles, actions and
shot lists in the external project. Other styles keep their existing render paths.

## Author an extraction

```js
import {container} from '/sdk/containers.mjs';
import {extract} from '/sdk/extract.mjs';

const asset = container({
  size:[90,64], opening:[0,-32], hinge:Math.PI,
  travel:[0,0], latch:[0,42]
});
const read = extract({
  asset, size:[64,40], duration:3, latchLength:42,
  reach:[-10,-58,Math.PI], grasp:[-18,-34,Math.PI],
  exit:[0,-90,0], socket:[-80,-126,-Math.PI]
});
const {open, unlock, hand, held, prop} = read(1.9);
```

Positions use [x,y,radians], positive y down, in the container's local drawing
units. The insertion preset uses an overhead grip and a hinged lid viewed from the
front. The lid projects to a line midway. Supply a vertical exit that clears the
rim, accounting for the full diagonal during rotation. The grip is the wrist
relative to the object. Draw the back, the full-size object, and the front lip.
When held, draw the object only once, between fingers and thumb. Draw the
occluding pocket after the hand during insertion. Use matchArm and check miss
before accepting a pose. If unreachable, change the blocking or shoulder track.
For drawers use container.sample for translation and author the reach separately.

## Controls

- curves.mjs accepts [seconds,value,handles] keys. Outgoing handles are normalized
  [x1,y1,x2,y2] or 'hold'. poses.mjs blends matching numeric maps.
- hand.mjs offers six starting poses and optional corrective offsets. Supply five
  digit chains, rest/closed angles and local artwork per character.
- spaces.mjs matches a planar two-bone arm and preserves pose on reparenting.
- acting.mjs layers delayed motion and area-preserving squash. performance-face.mjs
  samples eyelids and gaze independently of mouth controls.
- shots.mjs edits integer source frames. film.mjs selects the highest available tier
  from the caller's validated list. The edit never depends on the device budget.
- bake-cache.mjs hashes ordered source bytes, settings and the selected tier.
  Store packets per project. Include every dependency affecting the simulation.
  Reject stale packets and fall back to a fresh simulation. Rebuild the bundle
  after editing a bundled source. Never load untrusted projects.

## Optional Blender pass

Use propPass(group, matrices, {width,height,fps,span}) from prop-pass.mjs with
a rigid Three.js group in metres and a sampled Matrix4 per output frame. Its
origin is the centre of an orthographic shot. Span is the larger viewport
dimension in metres. Save the result as JSON and run in a separate process
with an unused output directory.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/prop_pass.py -- pass.json frames
```

This generates transparent numbered PNGs. The adapter converts Y-up to Z-up.
It preserves triangles, base colors and roughness. It does not export skinned
actors, texture maps, cameras or the whole scene. Tested with Blender 4.3.2.
Blender is optional. No automatic calibration or uploading is performed.

## Digit controls

Import handPoseNames, handPose, shapeHand and contactFinger from /sdk/hand.mjs.
The 30 entries are blendable normalized controls, not raster images. Bind each
control to local rotations and silhouette corrections for the selected character.
The thumb and index can be retargeted independently. In finger-local coordinates
pass contactFinger a three-segment binding, a target point, the angle of the
distal segment in radians and a bend side (+1 or -1). Check miss before drawing
the returned points. Move the wrist if a target is unreachable. This is a
contact constraint for authored anchors, not automatic mesh collision detection.
