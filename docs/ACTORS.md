# Actors in mixed scenes

## Boundaries and audit

The existing CLI resolves an explicit profile, builds narration and writes a timeline.
Studio owns per-channel asset revisions. Browser styles draw from absolute time.
Legacy presenters are 200-unit character functions. The existing kitchen has
a prop-specific hand offset. Neither API should need a new field to keep working.

Keep authoring data under the selected channel. Resolve signed-off asset revisions
before synthesis. The browser receives render data, never paths to other profiles,
voice credentials or writable catalogues. Keep pose calculation independent of
Canvas, WebGL, file I/O and any individual presenter. A layer calling a platform
adapter may depend on the domain. The domain must run in Node without a browser.
Use the explicit product allowlist. The operator's private assets stay out of it.

Regression gates include the unit and browser suites, repeated out-of-order
seeks, channel collisions, malformed input, unreachable contacts, unavailable
providers, and a packed build. Review performance using identical workloads
on a single machine. Keep animation cost separate from speech and encoding.

## First scene

Use a channel set to `mixed-scene`. Follow the normal onboarding and pilot review.
Create a request such as `{"version":1,"id":"guide","colors":{"cloth":"#156161"},"sizes":{"head":78}}`.
Run `python shorts.py studio CHANNEL actor-register request.json`. Save the returned
id and revision together. Use that object in the actor field below. Re-register
after changes. Existing episodes retain their previous revision. Back up the
channel's hidden .studio/actors store with its episodes.

```json
{
  "id":"intro","mode":"actor","actor":{"id":"guide","revision":"REPLACE_WITH_RETURNED_SHA256"},
  "say":{"egy":"إيه اللي في إيدي؟"},
  "action":{"turn":[[0,-0.3],[1,0.5]],"props":[
    {"width":100,"height":64,"depth":4,"hand":"left","angle":-0.2}
  ]},
  "world3d":{"sky":"#ffe7b9","zoom":[[0,1],[3,1.05]],"set":[
    {"shape":"box","width":2000,"height":2600,"depth":30,"x":540,"y":960,"z":-300,"color":"#90a497"}
  ]}
}
```

Use `actor-import` instead of `actor-register` for art. Add an absolute folder
and either `"layers":{"head":"head.png","torso":"coat.webp"}` or
`"sheet":"front.png"` to the same request. Files are local PNG/WebP.
Use transparent, front-facing T-poses. Override individual normalized
[x0,y0,x1,y1] cuts from tools/studio/rig_import.py, relative to the alpha
bounds. A shared limb image is reused on both sides. Inspect joints and
override layers where needed. Mouth and eyes are normalized centers.
Use `actor-show` with the returned reference to inspect the stored metadata.
This version does not infer an anatomical rig from arbitrary photographs.

A trusted character extension selected in the channel identity with visibility
`selected` may also draw a face or costume. Reference its ID in action.facePlugin
or action.costumePlugin. Keep scene.presenter false to avoid a second host.
The draw callback receives part, seconds and pose. The face is centered at the
origin with radius 100 and gets mouth. The costume origin is the shoulder
midpoint with +y down. This permits procedural clothing and expression layers.
Keep private art in extensions outside the customer export.

A character can also set action.limbPlugin to a selected character extension.
The draw callback receives part (leg, arm, surface, grip), joints, pose,
colors, seconds and time. Coordinates are actor-local with the ankle line
at zero. Return true for each part drawn. The built-in renderer supplies
the remaining parts. Arm and leg joints contain root, joint, end and side.
A surface receives prop, center and angle. Draw surface decorations after
the props, then draw grips. In a custom compositing pass, world3d.transparent
preserves the destination underneath the actor stage. Draw the background
every frame before calling drawActor with transparency enabled.

## Motion and contacts

All times are scene seconds. Author scalar values or [time,value] pairs for
x, y, scale, travel, smile, turn, gaze, tilt and surprise. Angles use radians.
For a stationary stance omit travel and supply weightShift in [-1,1].
Positive values shift the pelvis toward screen right. The feet stay on the
ground and the knees flex into depth. Held arms use a projected two-link
chain with depth and wristDepth measured along the viewing axis. This is a
frontal character rig. A free camera orbit needs a separate 3D skeleton.
Travel is horizontal displacement in local design pixels. Turn is a face
control, not a full 3D skeleton. Props are in the actor's frame with the feet
at the origin. Supply positive width, height and depth, optional mass,
hand, pickup/release seconds, and x, y and angle tracks. Shape can be box,
sphere, cylinder, profile (radius-height pairs), or mesh (triangle coordinates).
Omit world3d for flat schematic props. The renderer uses an orthographic camera.

Grip selection uses dimensions and authored mass. Optional handle [u,v],
grip (pinch, power, handle, support, pair) and anchors [[u,v],...] control
irregular shapes. Pair takes two contacts. Plan a reachable path and avoid
overlapping assignments including 0.32 s of easing. The preflight samples
keys and interval subdivisions. Runtime guards still apply. Released objects
hold their local pose until a new authored action. No ballistic simulation
or automatic collision-aware grasp planning is implied.

## Local speech and authoring

Select piper at voice onboarding. Install the optional piper-tts dependency
and supply a licensed .onnx voice and adjacent .onnx.json. Set the path via
--piper-model or SHORTS_PIPER_CHANNEL (uppercase slug, hyphens become
underscores). SHORTS_LOCAL_TTS_ONLY=1 rejects cloud synthesis in the build
and audition paths. This setting does not isolate unrelated asset downloads.
Each non-default channel gets a new audio cache. Review previous recordings
before regenerating paid speech. An ElevenLabs voice may cap input with
max_chars. The cap counts all characters even on possible cache hits.

For a no-spend estimate run
`python -m tools.voice_compare CHANNEL script.txt VOICE_A VOICE_B --max-chars 400`.
Use two distinct voice IDs. The estimate is a text count, not a price.
Only an explicit --authorize-paid-output NEW_DIRECTORY triggers both auditions.
Keep ELEVENLABS_API_KEY outside the repo. Use the same delivery and script.
Listen for Egyptian pronunciation, timing, consistency and clipping before selection.
Mouth cues sample the voice envelope. Use action.sync gain, offset in seconds,
open and wide for manual corrections. This is not phoneme alignment.

`python shorts.py studio CHANNEL draft-local request.json` accepts
`{"lines":["سؤال","إجابة"]}` offline, or `{"model":"installed-model","brief":"موضوع الحلقة"}`
with an installed loopback chat server on port 11434 (optional port override).
Supply the pinned actor to obtain actor scenes. The service must return a
JSON object containing lines in the first message content. Only the text is
used. Review facts and timing before adding these scenes to an episode.

## Measure locally

Install dependencies per README. Run `npm ci` and `npx playwright install chromium`.
Run `python tools/actor_lab.py results.json --require-gpu` from the project root.
Use a fresh output name. Without the flag, software WebGL is allowed.
The device string indicates the browser backend, not guaranteed PCI identity.
Auto picks advanced on recognized hardware with sufficient texture limits and
light otherwise. SHORTS_ACTOR_TIER selects light, advanced or cinematic.
SHORTS_REQUIRE_GPU=1 enforces hardware for 3D actor shots.
The fixture in sdk/actor-lab.json is a compiled timeline for testing only.
Three warmups precede 60 draws with readback per tier. Measure whole exports
separately using the episode usage report. Never compare drawing FPS directly
to encoded playback FPS.
