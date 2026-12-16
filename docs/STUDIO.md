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
