# Post-production

A shot v1 manifest can opt into final RGB processing with
`"post":{"look":"golden","strength":0.72,"paint":0.14,"grain":0.018,"vignette":0.18}`.
This runs before captions and branding. Omitted filters are off. Values are 0–1.
Available looks are golden, comedy, desert, mystery, moonlight, drama, magic and natural.
These are display RGB effects. Preserve linear sources separately for HDR.

For custom passes use Python with Pillow and NumPy, with all plates at the same resolution.

```python
from tools.shot import post as p
from tools.shot.master import cached_layer
bg = cached_layer(cache_dir, {"set": set_hash, "camera": camera_hash, "version": 1}, render_background)
stack = p.Stack(bg, depth=80)
stack.add("subject", p.wrap(bg, actor_rgba), depth=4, velocity=(8, 0))
stack.save("passes.npz")
lit = p.emission(stack.image, light_mask, receiver=stack.masks["subject"])
frame = p.shutter(lit, stack.motion, depth=stack.depth, protect=face_mask)
p.finish(p.grade(frame, "drama")).save("000000.png")
```

Supply RGBA plates far to near, positive depth (smaller is nearer), motion in pixels/frame
and L masks (white selects). Include all dependencies and renderer revision in cache keys.
Depth and velocity select the nearest opaque sample at the 50% alpha boundary.
Masks describe visible coverage. A flattened movie requires authored masks or fresh passes.
Use shadow with explicit caster and receiver masks, feet with pixel supports, and
atmosphere with seconds, seed and normalized origin for shafts, haze, dust, puff,
sparks, smoke, flame or water. These are screen-space effects. Use stabilize only with
a stationary mask and reset on cuts. It does not infer scene geometry or optical flow.

post_audio.mix takes a sample count and lists of voice and effect cues. Each cue has
a mono float signal at 48 kHz, optional time in seconds, db and pan (-1 to 1).
Returns stereo floats with optional room reflections, ducking and sample peak control.

Run `python -m tools.shot.master frames output.mp4 --fps 24 --preset production`.
Supply even-sized opaque PNGs numbered from 000000. Optional --audio accepts a mix.
Presets draft, preview, production, cinematic and master encode 8-bit 4:2:0 H.264.
Use --gpu only on an NVENC host. Errors propagate. For high precision, call
archive(rgb_float, path) before display conversion. PNG clips to 0–1 and stores 16-bit
samples, EXR retains float values. Widening an 8-bit source cannot recover details.
Run `PYTHONPATH=. python tests/render_post.py` in a source checkout with FFmpeg and ffprobe.
