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
