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
