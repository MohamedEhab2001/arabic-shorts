# Portable character packages

The standalone shot renderer accepts a humanoid model per role. All three render paths consume the same resolved measurements, hand contacts, expression cues and sampled motion. Existing inline models and channel commands keep their behavior. See [SHOT.md](SHOT.md) for the renderer requirements and a minimal shot.

## Try a new character

From the engine directory, save the example from SHOT.md as project/shot.json. Create a new package outside the engine, customize the dimensions and colors, and check it before rendering.

```sh
python3 shorts.py rig init project/characters/guest
python3 shorts.py rig check project/characters/guest
python3 shorts.py shot project/shot.json --cast lead=project/characters/guest --output preview.mp4
```

The role name must already exist in the shot. Repeat --cast for additional roles. Alternatively, a role can point to a package under the shot folder as in `"actors":{"lead":{"package":"characters/guest"}}`. Relative paths are rooted at the shot for this form, and at the current working directory for --cast. The resolved model is used in temporary render data. The original shot stays unchanged.

A package contains data only. An artist can provide a custom painter explicitly with --art. Trusted painters may read the prepared model from model.rig. Keep client names, voices, purchases, licensed images and the cache in private directories. The default illustration supports movement and is useful for fitting a new model. A bespoke character needs artwork for its own silhouette and clothing.

## Files

| File | Purpose |
| --- | --- |
| character.json | Stable ID, positive revision, schema version and declared capabilities |
| skeleton.json | Half shoulder span, half hip width, arm and forearm lengths, thigh and shin lengths, pelvis height in chest coordinates, sole offset, floor and intrinsic scale |
| appearance.json | Palette, style information, required parts and joint overlap as a fraction of limb width |
| hands.json | Hand scale, available poses and optional five rows of three finger segment lengths |
| expressions.json | Mouth shapes and named expression presets with numeric face controls |
| accessories.json | Unique attachments with placement, optional motion and gain |
| views/*.json | front, front34, side, back34 and back, with yaw 0, 45, 90, 135 and 180 degrees |
| assets/ | Optional paired color and outline PNGs |
| character.lock | Optional integrity digest for a reviewed package |

The combined validation schema is in tools/shot/rig.schema.json. Each top-level group corresponds to a file, except views, which contains one file for each orientation. Positive Y points down. The ground is floor units below the neutral chest. The ankle-to-hip distance must fit the leg lengths. Character height is the intrinsic performer scale. The shot scale sets the final size in world units per model unit.

## Art and motion

An optional view layer can use `"layers":{"body":{"color":"assets/body.png","line":"assets/body-ink.png","pivot":[65,20],"width":130}}`. Both planes are nonempty RGBA PNGs of equal dimensions, at most 4096 pixels on either axis. Register their common pivot in pixels from the upper left. Keep lighting off the base color. Layer names include head, body, sleeve, forearm, hand, thigh, shin and shoe. Thigh and shin must be supplied together. A missing layer uses the default painter. Provide a .left suffix for a distinct negative yaw variant. The opposite horizontal orientation is used when that variant is absent. Rear views are selected separately. A small angular margin prevents flicker and one frame blends adjacent registered views. The vector painter uses continuous angles.

The head and body are anchored at the chest, shoes at the ankle, hands at the wrist. Limb textures run downward from their proximal pivot. The default painter uses articulated fingers when holding an object or cued to gesture. Static head art cannot animate speech by itself. Use the vector head, or an explicit painter that draws the face. A custom painter is responsible for its own layer order, pivots, garment shape and speech.

On a player, optional fit uses an anchor and a positive reference length in design units. With shoulders, the ground position adjusts to keep the reference chest level. With stride, the scale adjusts to match the reference total leg length. With floor, it matches the reference floor distance. For example, `"fit":{"anchor":"stride","length":229}` lets two sets of legs use the same authored path. Enable lockFeet for horizontal support correction. A changed reach still needs a reachable target.

Use `"tracks":{"hands":{"1":{"shape":"point"}}}` for a free gesture. Supported names are rest, open, point, fist, cylinder, flat, pinch, palm, shake and waist. Bound contacts retain the five-finger solver around the local grip surface. Objects can specify handPose or a grip category. The current contact primitive approximates a handle. Check prop artwork and silhouettes separately for thin or unusual shapes.

A speaker can have timed mouth keys or a voice envelope. Optional words rows on a speech cue have text, start and end in seconds relative to that cue. Arabic letter groups supply an approximate mouth sequence when timed keys are absent. An offscreen cue does not animate visible mouths. In the absence of an authored gaze, a listener looks towards the current speaker. A custom emotion preset is selected by the player's emotion field.

Attachment anchors include wrist, hip, neck, chest and hem. Hem defaults to the pelvis. An optional motion channel is bag, cloth, hem, jewel or fixed. Damped motion is sampled in advance from body movement and the turn rate. Attachments sharing a channel follow its track. Actors are rendered from data, with contact checks before loading a renderer. The Blender pass receives the same guides as the Canvas and WebGL paths.

## Approval and regression

After visual review, run `python3 shorts.py rig lock project/characters/guest`. This command creates an exclusive digest of canonical package data and declared image contents. Subsequent checks and renders reject modified locked data. Create a separate revision to make changes, review it and lock it independently. The digest excludes custom painter code, external voice and scenery. The render cache additionally considers renderer code, trusted artwork modules, assets and the resolved cast. Keep visual references for custom painters separately. Geometry checks do not prove that a sleeve was painted correctly or that a door panel left the fingers visible. Recheck those rendered frames on an artwork change.

## Mesh deformation

For a new revision of a character, set `style.deform` to true in appearance.json. Leave the field out to retain the earlier painter. An example style for a human figure with a rolled cuff follows.

```json
{
  "deform": true,
  "fabric": {
    "arm": [27, 20, 16],
    "leg": [34, 26, 18],
    "sleeve": 0.82,
    "sleeveWidth": 36,
    "cuff": "#ffd580",
    "blend": 0.35,
    "roundness": 1.45
  }
}
```

The arm and leg arrays give full widths at the root, hinge and tip in model coordinates. The blend fraction is relative to the shorter bone on either side of the joint. A sleeve of zero selects an arm band. The vector cuff uses a fraction of upper arm length between 0.32 and 1. Use layered artwork for longer garments. Set garment, ink, trim, trimShadow, trimLight, seam and gaiter to hex colors as needed. The default painter derives widths from shoulder span if omitted. For a custom painter, call paintLimb from sdk/mesh/fabric.mjs for each leg, sleeve and forearm depth pass. Use the same posed limb object for these passes and sample a new pose each frame.

Limb segments share a single strip with a common row at the hinge. Skin weights vary smoothly across the joint. A tangent arc and an angle-driven outer contour compensate for shortening at tight bends. Torso width follows a bounded compression estimate. Folds follow the local rails and body tension. These are drawing controls. They do not calculate textile collisions or infer the anatomy of a flat portrait.

Registered sleeve, forearm, thigh and shin PNGs use piecewise affine mapping of paired color and ink images onto the same hinge. Author the resting segment down the image Y axis, pivot it at the proximal joint and extend the fill through the joint. Near-zero projected length falls back to the registered rigid drawing. Check the silhouette and depth order for arms pointing into the camera, tight folds and poses where two limbs overlap. Default vector limbs and registered PNGs can share a package. A third-party painter owns its drawing implementation.

### Exporting geometry

```sh
python3 shorts.py rig check project/characters/guest
python3 shorts.py rig mesh project/characters/guest --output project/guides/guest-r2
```

Use a new directory for each export. The manifest records the package digest. limbs.json holds rest vertices, triangle indices, normals and two normalized weights per point. Every registered color layer also yields a separate alpha-derived mesh and an RGBA normal map. The raster mesh preserves holes, islands and pixel edges. Mask alpha is thresholded at 128. A two-pass distance field approximates a rounded section with peak relief near one fifth of the local full width. The image guides use pixels and Y down. The procedural guides use model units. Normals face the camera along positive Z. Skinning guides are reusable inputs to lighting work. The export does not change the shader, require Blender or install a new rendering backend.

To check a new shape, compare the same pose and camera with deformation disabled and enabled. Include a 120-degree bend in the plane of the screen. Compare total triangle area against rest, inspect triangle orientation separately, and verify wrist and ankle placement. Genuine foreshortening changes projected area. Replay grips and inspect the rendered hand at the handle. A passing geometry check alone cannot approve the artwork.

## Wrist, grip and material continuity

The vector painter in both modes now leaves the end of the forearm open. The hand overlaps its two side rails. If you supply custom procedures, use `paintHand(context, model, pose, item)` from `sdk/mesh/hand.mjs` with the same arm widths as `paintLimb`. Paint a held prop once in its own layer. Use the existing contact plane ordering when the arm passes behind it. The visible pads and thumb are illustrated contours driven by the finger rig. The collision solver measures the three links of each digit against a local capsule. It cannot infer the full silhouette of arbitrary artwork.

For two-handed lifts, use `grip: "support"` on a broad load or `grip: "handle"` on a narrow handle. The approach and release interpolate the digit angles and the elbow follows the direction of the reach. The hand keeps its projected thickness in side views. The default wrist accessory offset compensates for perspective. Supply an explicit offset for a measured attachment.

The procedural cuff and sleeve use garment tones. Keep the wrist and interior seams clear in replacement line textures too. Pixels baked into a supplied PNG or painted by custom code are preserved. Test the final composite with `node tests/hand-pixels.mjs` from the repository and review custom art at both extremes of its turn.

## Forward fall

Import `fall` from `sdk/kinematics/index.mjs`. Use normalized time from 0 to 1 for one fall. The result is seekable. The toe acts as a pivot during the initial acceleration. The knees and palms engage at different times as shoulder and hip motion damp out. The actor finishes braced on the ground. This is a constrained sagittal motion for a flat floor. It does not simulate general collisions with arbitrary scenery.

The following call uses a renderer returned by `performer`. Coordinates in the solver are model units. The world origin is on the floor beneath the initial supporting ankle.

```js
function drawFall(c, render, model, x, floorY, scale, t, direction = 1) {
  const q = fall(model, t, {direction})
  c.save()
  try {
    c.translate(x + scale * q.hip[0], floorY + scale * q.hip[1])
    c.rotate(q.angle)
    c.scale(scale * q.direction, scale)
    render(c, ...q.origin, 1 / model.height, q.action)
  } finally {
    c.restore()
  }
}
```

For a new silhouette, measure the horizontal ankle-to-toe distance and the visible knee and palm offsets. Optional positive values in `appearance.style.fall` are `toe`, `kneeRadius` and `palmRadius`. Explicit function options take priority. The knee offset must be smaller than the ankle height. Use `q.plants` for the ground contacts. Custom shoes should apply `ankleRotation[side]` around the ankle. Cloth and bag painters can sample `gravityAngle` and `fallTime` from pose props. Confirm outline contact separately from the skeleton.

## Descending stairs

Use `stairs(model, seconds, {down:true, count, rise, run, period, yaw})` from
`sdk/kinematics/travel.mjs`. Set dimensions in model units and period in
seconds per step. The last period brings the trailing foot onto the landing.
For a profile use 90 degrees facing right or -90 facing left. Pass the
actual view to the solver for a near-profile shot. Place the actor at
`root` relative to the bottom floor and render the returned action directly.
Adding crouch or changing yaw afterwards invalidates the support calculation.
Use `plants` for foot shadows and apply the airborne shoe's `ankleRotation`
around the ankle. Choose a tread that fits the shoe and a stride within
the actor's reach. Verify unusually large shoes against the visible steps.

## Shared handoffs

In a shot with two actors gripping a shared prop, the shot sampler adjusts
the elbow pole around the shoulder-to-wrist axis during a low forward reach.
It keeps the receiving hand on its authored contact and moves the releasing
upper hand around the lower grip. Wrapped grips retain their own depth layers.
Stage the initial presentation far enough from the torso to read clearly in
projection. Check both sides of a transfer and the release at full speed.
The sampler does not move the prop track to compensate for an unreachable pose.

## Illustrated lighting

Opt in per shot by setting `lights.illustration`. Existing shots retain their
previous lighting when the field is absent. The following fragment moves the
source from the left to the right over four seconds. It also projects a shaft
of light onto the subject and the background.

```json
{
  "lights": {
    "illustration": {
      "azimuth": -60, "elevation": 23, "fill": 0.56, "key": 1.04,
      "color": [1, 0.87, 0.65], "shadow": [0.68, 0.77, 1],
      "softness": 0.3, "threshold": 0.22, "saturation": 0.85,
      "rim": 0.66, "rimWidth": 0.009, "rimColor": [1, 0.8, 0.48],
      "bounce": 0.17, "bounceColor": [1, 0.56, 0.32],
      "ao": 0.38, "contactRadius": 0.016, "texture": 0.12, "line": 0.5,
      "bands": [{"center": 0.54, "width": 0.42, "slope": -0.5,
                 "feather": 0.04, "window": true}],
      "rays": 0.1, "haze": 0.02, "dust": 65, "seed": 17,
      "tracks": {"azimuth": [[0, -60], [4, 60]]}
    }
  }
}
```

### Setting up another cast

The renderer lights each isolated drawing with posed limb and torso volumes.
The visible ankle positions control the soft floor marks. Object dimensions
come from the shot. For a lifted prop, supply the profile half-width and the
bottom-to-top height. Use the actor's actual dimensions and align custom
painting with the supplied joint coordinates. A very wide hat or an unusual
head shape may need a custom proxy. Check the side view, backlight and full
turn on the target artwork.

In a custom Canvas painter import `volumes`, `lightLayer`, `contacts`,
`projectPlate` and `atmosphere` from `sdk/lighting/index.mjs`. Transform joint
coordinates into canvas pixels. Build forms using `volumes(model, points,
scale, items)` or pass an array of capsules. A capsule has endpoints `a` and
`b` in screen XYZ, horizontal radius `r` and optional vertical radius `h`.
Positive Z faces the camera. Coincident endpoints give an ellipsoid.
`lightLayer(imageData, forms, look, normalMap)` updates straight RGB in place
and preserves alpha. An optional same-sized RGBA normal map overrides fitted
normals on its opaque pixels. Reproject a baked map with its deforming mesh
before supplying it. Keep independently drawn layers alive until composition.
Place contacts and projections on the plate, paint the subject in the
original layer order, then apply atmosphere once.

### Controls and limits

- Azimuth zero faces the camera. Positive azimuth moves right, positive
  elevation moves up. Light and tint colors are RGB triplets in [0, 1].
  Scalar tracks use increasing pairs of absolute seconds and values,
  linear interpolation and held endpoints. A full orbit can use 0 to 360.
- `softness` controls the width of the core shadow boundary. `saturation`
  controls the shadow tint. Rim width and contact radius are fractions of
  the shorter canvas side. `line` tints existing dark ink with nearby pigment.
  The brush pattern follows local form coordinates and uses the scene seed.
- Set bands use normalized screen widths. The center is measured at half
  the frame height. Slope is horizontal displacement per vertical pixel.
  Speed is frame widths per second. A band blocks the key unless `window`
  is true, in which case the opening passes light. Multiple bands multiply
  transmission. `plateShadow` controls their strength on the background.
  For a moving set compute the band coordinates from the same camera and
  prop transforms as the artwork. A flat background supplies no geometry.
- Light runs the common Canvas pass. Advanced adds a WebGL2 projected
  silhouette. Cinematic uses Blender for view-dependent falloff on the
  relief mesh, then composites the air pass over the focused image.
  These are screen-space approximations. Complex intersections, transparent
  materials and shadows between different actors need separate art direction.
  Use strict export for benchmarks so the selected backend is verifiable.

## Locomotion and acting

The shot player can layer performance on a registered biped. It reads segment lengths,
hip width, stride settings and hand anchors from the actor package. The feature is
opt-in. Without a player performance object and clip cadence, the original sampling
path remains active. There is no dependency on Blender, a neural model or a service.

A clip with a walking actor could look like this.

```json
{
  "start": 0, "end": 3, "cadence": "twos",
  "players": [{
    "actor": "lead", "x": 160, "y": 530, "scale": 0.65,
    "action": "walk", "advance": true, "lockFeet": true,
    "performance": {
      "kind": "walk", "style": "confident",
      "profile": {"walk": 1.08, "energy": 0.72},
      "target": [0.7, -0.15], "focusAt": 0.5
    }
  }]
}
```

Use `ones` for a fresh pose each frame. With `twos`, actors, shared props, grips
and actor-specific animation hold for two frames from the first frame of each
clip. Camera, shot clock, lighting clock, audio and captions continue at shot rate.
A cut restarts the hold. The focus vector is a normalized screen direction with
positive Y pointing down. Eye motion leads the head. Cue offsets are local seconds.
Use `beat` for anticipation, `impact` for follow-through and `trigger` for reactions.
Supply an existing motion or contact track for travel, lifts, falls and prop work.
The layer adds performance to that blocking. It cannot infer scenery from pictures.

Use the neutral, confident or nervous preset and override any profile values.
Confidence, tension, energy, reaction, courage and hesitation range from zero to
one. Larger reaction values shorten the response time. Walk amplitude, gestures
and exaggeration range from zero to 1.5. Names are lowercase. Use fear, anger,
surprise or sarcasm as the performance emotion. For timed speech use the player
speaker ID and set the performance kind to dialogue. Speaker gestures follow
speech energy and subtitle beats, listeners respond after a delay. Supply beats
in seconds within each line to override the accents. Existing mouth keys remain
in effect. The renderer must consume the follow channels for cloth, bag, hair,
hem or jewel animation to be visible.

Custom renderers can import `perform(model, action, cue)` from
`sdk/performance/index.mjs` before drawing a pose. Provide time and duration in
seconds. The function returns an action for the existing kinematics sampler.
Use `locked` for authored ground braces and `colliders` for optional capsule
proxies with endpoints a, b and radius r in rotated, actor-local design units.
Use the arcs option with a side key and three vectors named start, end and
offset for a free wrist. Explicit targets, planted hands and object grips take
priority. The contact guard rejects corrections that increase capsule penetration,
move supports or exceed reach. It can retain the original chain while keeping
face and accessory motion. Check existing intersections and occlusion with
`contacts` and rendered previews. Rigid proxies approximate cloth and do not
model folds, fabric contact, or visibility from every camera.
