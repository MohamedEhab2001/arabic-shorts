# Shared environment library

These three environments and their reusable parts belong to the engine. They are available to every channel without a character package. Both playback and the builder can run without Blender. Coordinates are in metres, Y up, with positive Z toward the default camera.

| ID | Environment | Meshes | Collision volumes |
| --- | --- | ---: | ---: |
| yard | Granary courtyard | 1,064 | 13 |
| temple | Temple gate | 1,238 | 10 |
| river | River landing | 716 | 8 |

## Build and open

Use Node 22.23 or newer and install the locked dependencies with `npm ci`. Run one command from the engine root. Give each build a fresh output directory whose parent already exists.

```sh
node library/sets/build.mjs locations
```

For editable Cycles scenes in the same build, install Blender 4.3 or later and run the following. Set BLENDER_BIN to its executable if it is outside PATH.

```sh
node library/sets/build.mjs editable --blender
```

Each directory contains sets.json, the runtime JSON assets, three portable GLBs and eleven individual GLBs under parts. The optional Blender pass adds three .blend files, reopens them and checks geometry counts, collision IDs, cameras and marks. Use the catalog to validate file digests before reuse.

Each environment exposes morning, noon, sunset and night lighting, wide, over_shoulder and close views, and three floor marks called left, center and right. These are starting positions. Check paths and framing for the current cast. Water, cloth, birds, flames, gates and vegetation are static geometry. Collision boxes cover authored interaction zones. Decorative surfaces such as leaves and painted details can extend beyond the boxes. The GLBs include a camera and collision metadata. The runtime sky, brush shader and blocking layout belong to the player and set catalog. See ENVIRONMENT.md for WebGL previews.

## Use the kit directly

The in-memory builder takes the caller's Three.js module. It returns named cameras as an object and staging marks as an array. The file loader instead returns Maps. Both paths share the same geometry at seed 392.

```js
import * as T from 'three'
import {buildSet,placePart,pave} from './library/sets/index.mjs'
import {buildScene} from './sdk/environment/kit.mjs'
import {loadSet} from './tools/environment/registry.mjs'

const daylight = buildSet(T,'yard',{look:'morning'})
const saved = loadSet('locations/sets.json','temple',{verifyExports:true})
const newSet = buildScene(T,k=>{
  pave(k)
  placePart(k,'column',{x:-2,z:-2,id:'left-pillar'})
  placePart(k,'column',{x:2,z:-2,id:'right-pillar'})
  placePart(k,'lantern',{x:1.5,z:-1})
  placePart(k,'basket',{x:-1,z:0})
})
```

Choose from palm, ladder, jar, basket, sack, portal, silo, column, brazier, urn and lantern. Provide a unique id for each instance. The silo also reserves the id followed by -steps. Every placed part emits travel bounds. The portal, brazier and lantern also emit local lights. The lower-level yardParts, templeParts and riverParts factories provide style-specific drawing helpers for custom sizes. Add explicit bounds when using those helpers directly.

## Add a location

Keep new, shareable environment geometry separate from the cast. Give the location a stable id, author its recipe with the kit, register it in index.mjs and include the source in the product archive. Define floor marks, collision volumes, camera references and a clear travel path. Rebuild twice from the same seed, load both catalogs and check lighting from every angle used in production. Extend tests/set-library.mjs with the reviewed inventory and collision expectations.
