# Lighting studies and local render measurements

This optional Blender tool operates on an artist-supplied scene with an active camera. It has no role in the default browser renderer. Run from the project root and use trusted local scenes. Use a fresh report filename each time.

```sh
blender -b --disable-autoexec study.blend --python-exit-code 1 -P tools/lookdev/bench.py -- --output out/study.json
```

The default renders the current frame three times with the active engine, lights, camera, samples and resolution. The input scene is never saved. Blender can write through compositor output nodes. Disable those in the study scene when measuring rendering alone.

- Select a frame with `--frame 24`. Set `--repeat 5` to measure five renders of that frame.
- Set `--png out/still.png` to save the last result. This output path must be unused.
- Select `--engine cycles-cpu` for a CPU baseline. Use `--no-denoise` for builds without OpenImageDenoise. This flag only affects Cycles.
- Select `--engine eevee` for an EEVEE experiment. A working graphics context is required even in background mode. The script tries both EEVEE engine identifiers and fails if unavailable. Device remains `unverified` unless Cycles runs in CPU mode. A successful render alone cannot establish hardware acceleration.
- `--samples 8` changes the sample count only on engines exposing this setting.

The report includes Blender version, render engine, configured canvas after scaling, frame, sample setting, wall times and median in seconds. Timings include shader compilation during render and exclude launching Blender, loading the scene, optional still export, audio and encoding. Keep the first result when estimating cold starts. Measure representative frames and camera angles on the target computer before estimating throughput.

## Optional lighting override

```sh
blender -b --disable-autoexec study.blend --python-exit-code 1 -P tools/lookdev/bench.py -- --look tools/lookdev/example.json --engine cycles-cpu --no-denoise --output out/lit.json --png out/lit.png
```

Copy the example to private project storage. All fields are required. Version 1 uses scene-linear RGB in [0, 1]. Each directional light has a nonzero travel vector in Z-up world axes, components in [-1, 1], energy in [0, 100] and angular size in degrees [0, 180]. Bounce simulates ground fill using a directional light. The fog box uses world center and positive dimensions in scene units. Set density to zero to disable it. Grade selects AgX or Standard and exposure in stops [-10, 10].

Applying a look hides original light objects for rendering. Emissive surfaces, environment and any original volumes remain active. Use a clean scene without existing fog when studying a new volume. The report records a SHA-256 digest of the supplied look. Do not include client designs or render results in shared product exports.

## Reusable relief study

For a static camera, prepare one full-frame straight-alpha RGBA PNG of the subject and optionally its individual RGBA layers. The background stays in your Blender set. Use a perspective camera looking along +Y, with Z up and square pixels. Keep project artwork outside the product.

Install SciPy in the local Python environment for the depth preparation command only. Run these commands from the project root, replacing the input names with your own. Supply layers in back-to-front order. A single plate also works. Adjust metres per pixel for the subject at the chosen distance.

```sh
python3 tools/lookdev/depth.py shape.npy back.png torso.png front.png --metres-per-pixel 0.0015
blender -b --disable-autoexec room.blend --python-exit-code 1 -P tools/lookdev/bench.py -- --plate actor.png --depth shape.npy --plane-y 0 --step 4 --engine cycles-cpu --no-denoise --repeat 2 --output out/cpu.json --png out/still.png
```

Use the same set and plate with --engine eevee and a new output path to compare. Adjust grid resolution with --step in source pixels. Always inspect the result. The method creates a shallow relief in camera space. It cannot infer the hidden side of an actor, make a free camera orbit possible or guarantee contact. Rebuild for a changed pose or camera. The default browser path and renderer dependencies stay unchanged.
