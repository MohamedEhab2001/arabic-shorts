# Camera direction and replay

Use Node 22.23 or newer, the locked dependencies and Playwright Chromium for rendering. Planning requires no browser, Blender or model account. The SDK takes metres, Y up, seconds for duration and integer frame indices for edits. A shot starts at its source frame and ends just before the next source frame. See SETS.md for the bundled reusable geometry.

## Generate an edit

Run from the project root. Write to a new output path each time.

```sh
node tools/direction/plan.mjs automatic tools/direction/example.json shot-plan.json
node tools/direction/plan.mjs brief tools/direction/example.json brief.json
node tools/direction/plan.mjs ai tools/direction/example.json ai-plan.json --proposal response.json
node tools/direction/plan.mjs manual tools/direction/example.json manual-plan.json --proposal decisions.json
```

The example has a guest, a guard and five timed beats. Replace its actors, script and beats with channel data. Each performer needs an id, foot position at, measured size and eyes above ground. Optional width, look direction, aspect, fps, side and shotCount customize framing and validation. Maintain a consistent order for the dialogue pair. The planner supports one performer or a pair at fixed marks. For additional characters or motion use the camera and timeline functions directly.

Automatic mode uses timed events such as entry, line, question, answer, action, reaction and reveal. A reaction can specify listener. In AI mode a model can choose framing, subject, movement and allocation of frames from script data. Give the brief to an authorized model and supply its JSON response as a proposal. A fragment of a proposal looks like this.

```json
{"shots":[{"subject":"guest","kind":"two","frames":32,"move":"lock","reason":"Show who is asking."}]}
```

The complete response must cover the source exactly. Each subject must appear in the scene. Use two, establish, full, medium, shoulder or close and lock, push or pull. Manual mode also accepts view, amount and aperture on a shot. A custom view needs from, to and fov. Use the lens function to add focal data for focus shots.

For automation pass --director followed by the path to your own trusted module in place of --proposal. The module default export is an async function receiving the brief and returning the proposal object. It runs once per plan. This executes local code with your permissions. Supply authorization, model selection and network policy in the adapter. No provider, credential or network request is configured by default. A malformed or unsafe proposal fails before output. Review the returned issues and adjust the proposal or stage marks. No model is invoked at render time.

## Play a saved plan

```js
import * as T from 'three'
import {readFileSync,writeFileSync} from 'node:fs'
import {buildSet} from './library/sets/index.mjs'
import {play} from './tools/direction/play.mjs'
const {world}=buildSet(T,'yard')
const plan=JSON.parse(readFileSync('shot-plan.json'))
await play(world,plan,{
  width:1280,
  pose(actor,sample){
    const back=sample.kind==='shoulder'&&sample.actor!==actor.id
    const key=back?'back':'front'
    return {key,height:actor.size,png:readFileSync(actor.id+'-'+key+'.png')}
  },
  write(bytes,sample){
    writeFileSync('shot-'+String(sample.index).padStart(4,'0')+'.png',bytes,{flag:'wx'})
  }
})
```

Supply your own transparent sprites with soles at the bottom edge, or give offset in metres for extra transparent padding. The example expects front and back art for both IDs. For moving expressions use a different key for each distinct pose and sample.index to keep the actor clock continuous. Use from and to for bounded replay. Each call holds the distinct plates used by its frame window. Chunk long sequences to control memory. Return a yaw override in degrees when an authored plane should stay fixed.

## Camera and quality limits

- sdk/direction/index.mjs uses a 36 mm long-edge film gate. compose and frameActor move the camera in 3D. Projection uses normalized top-left screen coordinates. Vertical framing reserves the lower quarter and a right margin. Customize safeArea for a particular delivery format.
- motion evaluates deterministic push, pull, track, pan, tilt, orbit, crane, reveal, handheld and whip moves. Pass absolute displacement from the start for a tracking move. Use protect over adjacent samples to stop at a collision boundary. It does not find a route around walls.
- focus evaluates optical-axis distance and interpolates focus in reciprocal metres. The browser pass samples the scene depth buffer and caps the approximate blur radius at 13 pixels. Characters use illustrated planes with cutout shadows. Supply other rig views for large rotations. A plane has one surface depth.
- validatePlan checks clocks, eyelines, the action axis, jump cuts, headroom, selected foot positions and camera sweeps against authored boxes. play runs it against the selected set. Provide a landmarks(frame) function returning an array of id and at objects for hands and props. Use continuity with matchOut and matchIn samples of the same instant to check ownership and transfer position. These checks supplement visual review. Small decorations and other actors can obscure a subject without crossing an authored box.
