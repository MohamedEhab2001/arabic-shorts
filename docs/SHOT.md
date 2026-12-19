# Character shots

The standalone shot command is optional. Existing channel modes, episode authoring and publishing are unchanged. Use Python 3.11+, the project requirements, Node 22+, npm ci, Playwright Chromium and FFmpeg with libx264. Install Blender 4.3 with Cycles only for cinematic export. Set CHROMIUM_PATH or BLENDER_PATH to override executable discovery.

Save this as shot.json in a private project folder. Files referenced by the manifest must stay under that folder. Artwork is a separate, explicitly trusted module.

```json
{
  "version": 1, "width": 640, "height": 360, "fps": 24, "duration": 2,
  "actors": {
    "lead": {
      "id": "example_actor", "floor": 410, "hip": 24, "span": 49,
      "height": 1, "thigh": 115, "shin": 114, "arm": 98, "fore": 96
    }
  },
  "clips": [{
    "start": 0, "end": 2,
    "players": [{
      "actor": "lead", "x": 180, "y": 315, "scale": 0.43,
      "action": "walk", "advance": true, "lockFeet": true
    }]
  }]
}
```

```sh
python3 shorts.py shot project/shot.json --output review.mp4
python3 shorts.py shot project/shot.json --backend advanced --cache .private-cache --output lit.mp4
python3 shorts.py shot project/shot.json --backend cinematic --strict --art artwork/index.mjs --output final.mp4
```

Choose a fresh output name. The default light path uses Canvas 2D. Advanced uses Three.js and WebGL2 for camera-space lighting, shadow, rim and atmosphere. Cinematic runs a background Blender process with a camera-facing relief mesh, finger and body controls, object positions, directional shading, and CPU Cycles. Camera moves are screen-space crops. The illustration and background are supplied plates. Free camera orbits and a skinned 3D character require additional assets. A successful WebGL probe does not guarantee hardware acceleration.

Auto tries cinematic, advanced, then light. An explicit tier can fall back to lower tiers unless --strict is set. The JSON result includes the actual backend, failures, versions, duration, cache status and wall time. The optional cache stores completed MP4s locally and verifies their hashes. Use a private directory. Changing the manifest, media, artwork modules, renderer, package lock, tier or tool versions invalidates a cached export. Give artwork a dedicated directory and keep it deterministic.

## Timeline

See tools/shot/schema.json for the versioned format. Clips are contiguous half-open intervals in seconds. Output frame n is sampled at n/fps. The optional view sets design width and height. Positive Y points down and Z toward the viewer. X and Y are the actor's ground position. Scale converts a model unit to a view unit. Camera x and y give the center in world coordinates. Zoom magnifies around it. A background plate covers the view or an optional backgroundSize centered on the view. The caller supplies sufficient overscan for camera moves. Lights use key, fill and rim multipliers (default 1) and angle in clockwise degrees from screen right (default 47).

Track values are constants or increasing [clipSeconds, value] pairs with smoothstep interpolation and clamped ends. Nested tracks can animate yaw, look, face, follow and rig fields. Offset and speed select local motion time. Walk and run support advance. A travel cue can be staged in place or with an authored x track. lockFeet bakes horizontal support corrections before seeking. It uses both ankles during double support and preserves momentum during flight. It does not solve vertical terrain or toe roll.

For a lift, set target to a registered object ID. The object defines mass, half-width (width), depth, inset, support, travel and layer. Set height and shoulderGap for top clearance. Weight overrides mass. Calibrate the grasp and support with the actual artwork. For a shared prop, specify its id, owner, local x/y and optionally layer z, depth, scale, tilt in radians and grips. Each grip has an actor, anatomical side (1 or -1), optional dx/dy in owner units and reach from 0 to 1. A wrapped grip places the sleeve behind the prop. Ownership defines the coordinate frame and draw order, so choose the layer order for the intended cut. The motion pass rejects unreachable contacts and invalid joint lengths. Verify painted silhouettes separately.

## Private adapters and delivery

With no adapter, the output is an unskinned rig preview. A trusted ES module exports create(shot) returning a synchronous function (ctx, model, player, row). Draw in world units. Each player has action, sampled world points, x, y, scale and items. The item has local and world coordinates. A full artist adapter can use performer from /sdk/kinematics/profile.mjs, passing player.scale/model.height and the same action. Bundle relative .mjs imports beneath the adapter folder. The browser exposes /sdk/ for the engine modules. Keep private scripts, illustrations, records and voices outside the engine.

The optional audio file is trimmed or padded to the shot duration. Supply speech as a JSON array of timed rows with t, d, r (speaker), subs (relative seconds and text pairs) and voice with rate, env and optional keys as described by the kinematics speech sampler. Set speaker on each participating player. Offscreen rows never animate mouths. Enable captions and provide a licensed Arabic font with a RAQM-enabled Pillow build for Arabic. A transparent logo appears at top left. Centered labels stay in view coordinates independently of the camera. Export produces a local H.264 MP4 with AAC when audio is present. There is no external voice request or publication step.

See [character packages](CHARACTER-PACKAGES.md) for data-only casting, registered layers, gestures, validation and revision locks.

## Optional Blender finish

To finish a v1 character shot from the example above, install Blender 4.3 or
newer and point `BLENDER_PATH` at its executable if needed. The command below
uses the normal shot sampler and CPU Canvas artist, then sends assembled plates
to Blender for compositing. All inputs stay local.

```sh
python3 shorts.py make shot.json --backend blender --output cut.mp4 --archive cut-masters
```

The manifest supplies the original dimensions, sample rate, duration, audio,
speech and captions. A directory argument selects its `shot.json`. This
operation does not call TTS or prepare channel publishing files. The usual
`make episodes/<id>` command retains its existing behavior. Blender remains
optional for that command and for light shots.

* Use `--cast ROLE=DIRECTORY` and `--art trusted.mjs` for local character art.
  To finish a prerendered sequence instead, use `--frames DIR` with a matching
  manifest. Supply contiguous whole-scene PNGs from `000000.png`, one per
  source frame. Omit `--cast` and `--art`. A manifest with empty actors and
  empty player lists can provide just the clip boundaries and timed overlays.
* Use `--lookdev FILE` to pass a JSON look to the compositor. For example,
  `{"grade":{"transform":"Standard","contrast":1.04,"saturation":1.06},"effects":{"bloom":0.1,"grain":0.008,"vignette":0.13,"ca":0.4},"seed":17}`.
* The optional archive is a new directory with display-transformed 16-bit
  PNGs, scene-linear multilayer EXRs and frame timings in `blender.json`.
  Without it the compositor skips EXRs and releases its temporary PNGs.
  Captions, labels and logos go on top of the finished image during encoding.
* Final delivery uses H.264 CRF 17, YUV 4:2:0, 30 fps and AAC when a recording
  is provided. Portrait sources fit 1080 × 1920. Other sources fit
  1920 × 1080. Padding preserves proportions. Choose a fresh output filename.
  By default the movie and usage report use the manifest stem.
* In `cut.usage.json`, each `shots[].render_seconds` is the sum of measured
  Blender frame times for the clip containing those frame start times.
  `elapsed_seconds` includes preparation, browser drawing, startup and encoding.
  These are local timing measurements. No token comparison is inferred.

### Hip bags in character art

For a cross-body bag set `anchor` to `hip`, `motion` to `bag` and `side` to
−1 or 1 in the gear specification. The optional three-number `position`
sets the resting centre in actor coordinates. Use a consistent side and
lateral position. The built-in illustrator draws the strap and bag together.
For custom artwork call `suspension(item, angle, rise, inset)` from
`sdk/kinematics/carrier.mjs` on the attached item. Give the vertical rise
and inward inset of the strap fastening in design units, and swing in
radians. Draw the strap from `root` to `anchor`. Translate to `at`, rotate
by `angle` and apply `width` horizontally to the bag. Keep the coat artwork
free of a baked strap. A fixed hip accessory retains its previous placement.
