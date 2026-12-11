# Motion: easing, character life, lip sync, depth

Everything is a pure function of time, so `renderAt(t)` can still draw any frame on its own.

## Easing (`engine/motion.js`, `window.MOTION`)
Curves use GSAP's names (`power2.inOut`, `expo.out`, `back.out`, `elastic.out`, `sine.inOut`...), plus:
- `spring(t, {freq, damping})`: 0→1 with a natural overshoot. Cards, pins, years and flags now enter with it.
- `popIn(k)` / `popOut(left)`: enter with a spring, leave with a quick ease-in shrink (no linear fades).
- `settle(since, {amp, freq, decay})`: a wobble that dies out after a stop (follow-through).
- `keys(t, [{t, v, ease}])`, `stagger(p, i, n)`, `noise/fbm` (smooth deterministic noise), `drift(t)` (light hand-held camera).

GSAP itself is free for commercial use under its "Standard no-charge" licence, but it is built for real-time playback.
The renderer draws frame `t` from scratch in the browser and in the Node preview, so these small pure curves fit better
and add no dependency.

Map scenes: the camera keeps its eased moves and gets a light drift (`"drift": 0` in the timeline turns it off).
Flags in a `flags` row arrive one after another. Counters land with a small bump. The year card swings in and settles.

## Character life (`engine/characters.js`)
On by default for every figure:
- **Breathing**: the chest rises and the shoulders lift a little; faster while digging, walking or cheering (`breath: 0` turns it off).
- **Blinking**: eyelids close fast and open slower, every 2.5–5 s, sometimes twice.
- **Follow-through**: robes, coat tails, the tarboosh tassel and turban tails trail behind movement and swing on after a stop.
  Driven by `vel` (screen px/s while moving), `since` + `stopVel` (after a stop) and the pose's own lean changes.
- **Pose blending**: `from: {pose, t, blend}` eases from one pose into another instead of snapping.

## Lip sync
A figure with `lipsync: true` opens its mouth with the voice's loudness; the mouth is wider on hiss/"ee" sounds and rounder on vowels.
`shorts.py` writes the voice track and passes it to `capture.js --voice`, which analyses it (`engine/voice.js`) and puts the result in the
timeline. The 1956 speaker uses a general talking motion by default, because the voice is the narrator's, not his (`"lipsync": true` on the illus element makes him follow the voice). Use lip sync for a character only when the voice is that character's own line. With `--placeholder` there is no voice,
so mouths fall back to the old talking motion.

## Depth (illustrated scenes)
`dig`, `opening` and `speech` now have a slow camera (push-in and pan) with layers at different depths: the sky barely moves,
the action plane moves with the camera, and a soft, blurred foreground moves fastest. The generic `stage` scene can do the same:

```json
{"type": "illus", "name": "stage", "set": "palace_hall",
 "camera": [{"p": 0, "x": 0, "y": 0, "z": 1}, {"p": 1, "x": 40, "z": 1.1, "ease": "sine.inOut"}],
 "depth": {"set": 0.4, "actors": 1, "front": 1.5},
 "actors": [{"cast": "khedive_1870s", "x": 1200, "y": 1250, "flip": -1, "pose": "talk",
             "move": {"to": [700, 1250], "from_p": 0.05, "to_p": 0.35}}]}
```
Actors with `move` now walk (`pose_moving`, default `walk`), slow down, stop with their clothes swinging on, and blend into their pose.

## Motion blur
`python3 shorts.py build episodes/suez --motion-blur 3` draws 3 moments inside each frame (half-frame shutter) and blends them.
Off by default because rendering takes 3× longer. Preview: `node tools/preview-scenes.js plan.json out.mp4 --blur 3`.
