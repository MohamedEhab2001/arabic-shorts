# 3D globe scenes

A scene with `"view": "globe"` is drawn on a real 3D Earth (Three.js, WebGL) instead of the flat map: the planet
turning in space, a fly down to a place, a hop from one place to another over the curve of the Earth, or a slow
tilted orbit around a place. The relief and sea depth come from free elevation data (see
[assets/terrain/ATTRIBUTION.md](../assets/terrain/ATTRIBUTION.md)); nothing is AI-generated.

Pins, labels, arrows, routes and highlights work the same as on the map, with the same `[lon, lat]`. Text cards,
flags, captions and illustrations sit on top as usual. Going from a globe scene to a map scene (or back) crossfades
for half a second.

## Camera, four ways

```jsonc
// 1. from space down to a place (good first scene)
{ "view": "globe", "fly_to": { "to": [32.4, 30.6], "width": 5.2, "tilt": 30 } }
//   optional: "from": [lon, lat] where the Earth starts (default 60 degrees west of "to"),
//             "spin": 0..1 how long it turns in space before diving (0.3), "approach": 0..1 when it arrives (0.85),
//             "heading": degrees, the direction the camera faces at the end (0 = north up)

// 2. from one place to another over the curve of the Earth
{ "view": "globe", "hop": { "from": [32.35, 30.6], "to": [-5.6, 36.0], "width": 10, "tilt": 25 } }

// 3. circle a place, tilted, so its mountains and coasts read in 3D
{ "view": "globe", "orbit": { "at": [33.97, 28.54], "width": 2.5, "tilt": 55, "from": -30, "turn": 50 } }

// 4. your own keys, like the map camera plus tilt (0 = straight down, up to 75) and heading
{ "view": "globe", "camera": [ { "t": 0, "center": [30, 25], "width": 180 },
                               { "t": 1, "center": [32.4, 30.6], "width": 6, "tilt": 40, "heading": 20 } ] }
```

`width` is degrees of longitude across the screen, like the map camera: about 180 shows the whole Earth, 5 shows
the Suez Canal end to end. Keys are joined with smooth curves that don't overshoot.

## Terrain for a new place

The whole-Earth texture (`assets/terrain/global.jpg`) is fine from space. For a close look, list a sharper
regional texture in the episode, and `shorts.py` builds it the first time the episode is rendered (it downloads
free elevation tiles into `cache/terrain/`, which needs internet once):

```json
"terrain": [ { "name": "egypt", "bbox": [18, 44, 16, 38] }, { "name": "suez", "bbox": [30.6, 34.2, 28.6, 32.2] } ]
```

`bbox` is `[lon_min, lon_max, lat_min, lat_max]`. The detail level is picked from the size (a box a few degrees
wide gets about 150 m per pixel). Up to three regional textures blend in as the camera gets close. You can also
build one by hand: `python3 tools/terrain.py region alps --bbox 5 16 43 48.5`. Textures already in the repo:
`global`, `egypt`, `suez`.

## Credits in the description

Every `shorts.py build` writes `out/<id>/<id>_<variant>.description.txt`: the episode's `description` (or its
title) and the data credits. When a video has a globe scene, the terrain credits from
`assets/terrain/CREDITS.txt` are added. Paste the file into the YouTube description as it is.

## Rendering

`engine/capture.js` starts Chromium with software WebGL (SwiftShader) when a timeline has a globe scene, so it
works on a server with no graphics card. Each globe frame costs more than a flat-map frame.

To check the globe without a browser (headless-gl, WebGL1, same `engine/globe3d.js` and Three.js):

```bash
npm i --no-save gl@8 jpeg-js
xvfb-run -a -s "-screen 0 1280x1024x24" node tools/globe-test.js episodes/suez out/globe-test
```

It renders the episode's globe scenes (only the globe and a red cross on each pin, not the cards or captions) to
`out/globe-test/globe-test.mp4` plus stills. With `ALL_TYPES=1` it adds a sample fly, hop and orbit.

## Limits

- The relief is shaded, not raised: mountains are drawn with light and shadow on the surface, so a very low,
  steep tilt shows a flat surface. Tilts up to about 55 look right.
- Land colours are an artistic rule (height + where the big deserts are + green along rivers), not real land-cover
  data. It suits Egypt and the Middle East; check other regions before using them.
- Three.js is pinned to 0.162.0, the last version that also runs on WebGL1, so the same code renders in the
  headless test.
