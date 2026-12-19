# Channel production

The active project owns channels/<id>/production.json. A missing file keeps the existing native behaviour. Never infer another channel from a missing ID. Policies are resolved for each call. A maps policy pins animated-maps and an explainer policy names its existing style. Both retain the channel renderer, voice and brand configuration.

A cinematic channel uses a standalone policy file such as

    {"channel":"traveler","profile":"cinematic","format":[1080,1920,30]}

Cinematic defaults to vertical Full HD at 30 fps. Only channel configuration can set the format. The episode and scene objects in the scene manifest can override look and daylight, in that order. Unknown overrides block rendering. No fallback to a lower tier. Blender remains a separate optional offline workflow. The managed stage uses the shared WebGL environment, illustration shader and post pass.

Place a v1 shot.json containing a single continuous clip next to scene.json under channels/traveler. Every role must have a character package. Supply aligned audio and speech for dialogue. Registered heads need head.mid, head.tall and head.round layers to speak. Optional gear.<id> layers use the physical anchor and secondary motion of each named accessory. Share sets under assets/ with meshes and collision solids.

    {"channel":"traveler","set":"courtyard.json",
     "marks":[{"id":"lead","at":[0,0,0],"size":1.8,"eyes":1.55}],
     "beats":[{"speaker":"lead","action":"action","frames":30}],
     "episode":{"look":"natural"},"scene":{"daylight":"morning"}}

    node tools/environment/example.mjs assets/courtyard.json
    python3 shorts.py produce traveler channels/traveler/scene.json --output channels/traveler/take.mp4

Use paths relative to the current directory. For external projects set SHORTS_PROJECT and use absolute paths. The set name is relative to its assets folder. The beat lengths must sum to the frame count. Marks are in metres and match player order. The start of each player's track is its mark. Single-actor lateral motion is tracked. Use one or two performers at constant scale. Validate travel against stage bounds. Inspect the MP4 and the accompanying usage report before approving it. A zero check count denotes no coverage for that check. Object art, foreground visibility, anatomy aesthetics, voice identity, multi-scene editing and final approval still require editorial review. The policy covers managed production and native builds. Low-level diagnostic tools remain available and do not confer approval.

## Assemble cinematic takes

Run `python shorts.py sequence CHANNEL /path/to/channel/list.json --output /path/to/channel/review.mp4`.
The ordered list is `{"channel":"CHANNEL","takes":[{"scene":"one/scene.json","movie":"one.mp4"},{"scene":"two/scene.json","movie":"two.mp4"}]}`.
Paths inside the list are channel-relative. Keep each produce receipt beside its movie.
Use frame-trimmed lossless audio per shot with an exact 48 kHz sample count.
Sequence validates receipts, stream layout, frame counts, timestamps and keyframes at joins.
It copies H.264 picture and encodes concatenated source audio once. Use trusted unchanged
take folders. Receipts are consistency checks and do not authenticate the source files.
For a held object specify an optional scene-relative RGBA PNG in its artwork field.
Automatic framing allows room for the speaking subject's prop over the shot.
