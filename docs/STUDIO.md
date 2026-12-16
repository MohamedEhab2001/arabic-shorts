# Studio workflows

Run from the engine root after installing dependencies and onboarding a channel. Substitute its directory name for demo. Use trusted local JSON. Commands print JSON. Private data lives in channels/<slug>/.studio and is excluded from product exports. Back it up separately. No command here sends network requests to social platforms or changes approved identity.

## Start a channel strategy

    echo '{"audience":"curious makers","promise":"one experiment per question","pillars":["optics"],"exclusions":["rumors"]}' > strategy.json
    python shorts.py studio demo configure strategy.json
    python shorts.py studio demo profile
    echo '{"rows":[{"platform":"youtube","post":"a","published":0,"observed":21610,"metrics":{"views":900,"percent":112}}]}' > sample.json
    python shorts.py studio demo ingest sample.json
    echo '{"platform":"youtube"}' > site.json
    python shorts.py studio demo windows site.json

Replace the entire strategy with the current revision number when editing. Optional string arrays include competitors, goals, motivations and storyRules. Use UTC epoch seconds for published and observed. Keep observations immutable and units consistent. Missing values stay unknown. Windows use readings at or just after 1, 6, 24, 72, 168 and 672 hours. Use a separate post ID per upload. Never combine platforms.

## Editorial workflow

Use python shorts.py studio demo ACTION request.json for each action. The following are input examples. Supply your own sources and verify them before production.

### research

    {"ideas":[{"title":"Light","pillar":"optics","ratings":{"fit":4,"curiosity":4,"visual":5,"novelty":3,"demand":2,"sharing":3,"payoff":4},"examples":[],"references":["lab notes"]}],"questions":["Why?"]}

For comparison, add examples with url, channel, format, language, ageHours, published, views and previous (prior observations with the same fields except url and previous). The score reflects editorial ratings, not a platform prediction.

### direct

    {"id":"light","title":"Light","variant":"en","pillar":"optics","hookSeconds":1,"hooks":[{"line":"Why?","image":"lens"},{"line":"How?","image":"screen"},{"line":"Look","image":"beam"}],"selected":"Why?","beats":[{"id":"test","line":"Move the lens","seconds":3,"role":"proof","source":"lab notes","camera":"wide","image":"lens","scene":{"mode":"figure","diagram":"lens"}},{"id":"end","line":"The image moves","seconds":2,"role":"payoff","camera":"close","image":"screen","scene":{"mode":"card","headline":"Focus"}}]}

Use the episode draft in the normal authoring workflow. Complete the opening visual, sources, copy, artwork and cover before checking. Shot times are estimates. Final sync comes from narration.

## Visual production

Select the mixed-scene style during onboarding. Scenes support card (headline), figure (diagram lift or lens), paper (paper object), world (world object as in cartoon-world-3d). Keep existing channel styles unchanged. Scene sounds accept kind tick, pop or ding, at in seconds and gain. Use sdk/motion.mjs for sampled tracks and arm geometry.

| Action | Request |
|---|---|
| assets | {"id":"cup","kind":"prop","file":"cup.png","license":"own","source":"original","anchors":{"rim":[0.5,0]}} or omit the request to check saved files |
| contacts | {"samples":[{"frame":1,"hand":[0,0],"target":[1,1]}]} |
| paper | {"title":"Lab","fact":"Observation","source":"Notebook","date":"Day one","disclosure":"Illustration"} |
| lens | {"focus":10,"distance":20} |
| inspect | {"video":"render.mp4","cuts":[2,4],"requireAudio":true} |
| compose | {"id":"feature","aspect":"wide","chapters":[{"title":"Intro","video":"intro.mp4"},{"title":"Test","video":"test.mp4"}]} |

Inspect checks frame changes and stream timing. Review hints manually. Compose accepts wide or vertical and requires audio per clip. It pads to fit and writes feature.mp4 and chapters.json to a new private subdirectory.

## Evaluate and deliver

- drops takes timeline with timed scenes and curve of {second,percent} points. Review the scene at the end of each decline. Attribution is descriptive.
- compare takes {"platform":"youtube","hours":24,"metric":"views","pairs":[["a","b"]],"hypothesis":"different opening"}. Differences are second minus first. Use disjoint matched posts.
- forecast takes the same input as windows. Compare the experimental 2.5 times six-hour views heuristic with prior 24-hour medians. No guarantee of reach.
- handoff takes episode (full object with channel), variant, video and cover paths. Review all four copies, cover and rights independently. Use normal publishing approvals.
- estimate takes {"currency":"USD","price":10,"budget":4,"items":[{"name":"render","units":3,"rate":0.1}]}. Supply real rates for all expenses. No billing occurs.
- python shorts.py product export builds a clean archive. Verify its SHA-256 and review asset redistribution rights before commercial use.

## Scene planning and preflight

Use a channel configured for mixed-scene. Existing styles retain their own scene contracts. Keep selected to pin an opening, or give every hook a rating from 0 to 5. Ties retain input order. The director uses supplied editorial judgements. It does not verify claims or generate research. Proof beats need source text. A payoff may name earlier proofIds. Inspect review for repeated visuals and estimated reading speed. wordsPerSecond defaults to 3 and maxSeconds caps the draft, before actual voice alignment. A beat may supply a sound name or an object with kind, at and optional gain.

The following beat fields compile directly to visuals. Select one per beat.

- document accepts the paper request. layout can be press, file or timeline. For timeline supply events in display order with date, fact and source for each of 2–4 entries. Date labels and sources are author supplied. Verify them and check readability at phone size. Label illustrative reconstructions in disclosure.
- objects is an array of up to 32 opaque ball, ring, box, cone or cylinder primitives. Each has a unique id and shape. Optional parent names an earlier pivot. size is three positive half-extents in local units for the base geometry. color uses #RRGGBB. Set metal to true for the stylized reflective shader. position and rotation (radians) are arrays of X, Y, Z values. Each value may be a scalar or a sequence of [seconds, value] keyframes. track accepts pan, height and dolly. The assembly uses the existing CPU surface. Shadows are projected approximations. A parent moves and rotates its children without scaling them.
- simulation specifies gravity (pixels/s², positive down), restitution (0–1), vectors and 1–12 bodies with x, y, r, optional vx, vy in pixels/s, mass and color. Bounds are x=80..1000, y=490..1390. At most 60 s per simulation. Use moderate speeds and separated initial bodies. This solver uses 240 Hz steps and frictionless circle impulses. It is intended for illustrations. It does not solve rotational dynamics, deformable bodies or general 3D collisions.

Direct invokes Node preflight for stage poses and physics before returning a plan. Review the final synchronized render separately. Author-controlled timing can change after narration. For an example, use docs/collision.json with a strategy containing the motion pillar. The example uses no real archive material.

## Optional production features

Use trusted assets and requests on a local workstation. A channel's .studio folder owns
its assets, frames and bakes. Never copy those folders into the product archive. This
separates channel workflows within one operator account. It does not sandbox untrusted users.

### Simulation previews

    echo '{"kind":"masonry","frames":48,"level":"light","speed":9}' > shot.json
    python shorts.py studio demo bake-plan shot.json
    python shorts.py studio demo bake shot.json

Use kind liquid for the tank. The plan is dependency-free beyond the base engine.
Baking needs Blender (tested with 4.3.2), FFmpeg and one optional solver.
Install scipy in the engine Python environment for water. For masonry install
@dimforge/rapier3d-compat@0.21.0 with npm install --no-save --package-lock=false.
The small integration test runs with SHORTS_BAKE_TEST=1 npm test.
Both use CPU Cycles, four samples and a generated backdrop. Auto picks advanced
at eight visible cores and 16 GiB, otherwise light. GPU detection checks nvidia-smi
availability only. Set light, advanced or cinematic for 480x270, 768x432 or
1280x720 at 24 fps for 2–240 frames. Inspect tracks.json alongside the silent
preview. Repeated requests reuse a verified MP4. Remove a corrupt bake directory
before retrying. The 900 second timeout applies per subprocess.

These are dedicated offline shots. The masonry scene is a dry stack of 100 blocks,
with speed in metres per second. The tank uses particle density relaxation and
a fixed box collider. No bonded fracture, two-way fluid coupling, high-precision
engineering validation or automatic portrait insertion is provided.

### Revisions, motion, directing and sound

- The assets action accepts tags and filters by id, kind, tags and revision. Supply
  previous equal to the last revision to append a new one. Pin the integer revision
  for repeatable work. The latest filter selects the last matching revision per id.
- A mixed-scene custom layer can include motion such as
  {"entrance":"pop","duration":0.4,"anchor":[540,960],"x":[[0,0],[2,130]]}.
  Tracks use scene seconds, pixels and radians. Other tracks are y, rotation, scale
  and opacity. The rise preset slides in vertically.
- In direct, supply options on a beat instead of a fixed visual. Each option
  has image, rating (0–5), an optional camera and a normal visual payload.
  Set modes to the permitted list. A fresh composition wins before author rating.
  autoCamera selects shot sizes and drives default stage dollies. Other cameras
  are planning metadata. maxHold and loop add review hints.
- Register a licensed WAV or MP3 as a sound asset. Add the following to an episode
  to layer a cue 0.5 seconds into a voiced render. Beat zero is the start.
  Use at for seconds instead of beat. Pan ranges from -1 to 1. Duck reduces the
  track when speech is active. The existing final normalization still applies.

      "audioLayers":{"bpm":120,"tracks":[{"id":"chime","revision":1,"beat":1,"db":-6,"pan":0.3,"duck":true}]}

### Inspection and incremental renders

    {"video":"render.mp4","safe":[0.05,0.08,0.9,0.87],"layers":[{"rect":[0.1,0.3,0.7,0.1],"start":0,"end":1,"fontHeight":0.04}],"captions":[{"start":0,"end":1,"text":"Hello"}]}

Use inspect to measure decoded video and audio. A silent track blocks review.
Supply timed rectangles and caption text for layout checks. Safe bounds are
left, top, right and bottom. Rectangles are x, y, width, height in unit fractions.
Mark intentional overlaps with overlay true. Layout checks use supplied geometry,
not OCR. Use the returned blocks as the release checklist.

Set renderCache true on plain simulation episodes. The low-level equivalent is
--cache-dir with an operator-owned directory unique to that channel. Each captured
JPEG has a checksum. Changed global inputs invalidate all frames. A local edit
leaves other scenes reusable if their times and global inputs stay fixed. Replays
still launch Chromium and encode a new MP4. The default limit is 512 MiB per
channel. Stills, thumbnails, other styles, identity/media overlays, extensions,
custom elements and storytelling bypass this path. Keep caches local and clear them
after system font or graphics driver changes. The cache is disposable.
