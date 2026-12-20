# Apartment • Godot + Shorts Engine

A standalone 20-second experiment. All commands below run from the repository root.
The branch keeps the existing renderer. Jolt simulates the ball and six blocks.
The cast, apartment art and camera remain in flat.mjs. No channel or API keys are required.

## Quick start on Windows (PowerShell)

Install Godot 4.8 standard, Node 22+, Python 3.12 and FFmpeg. Use the console executable.
If godot is on PATH, omit GODOT_BIN. Otherwise adjust the example path.

```powershell
$env:GODOT_BIN = "C:\Tools\Godot\Godot_v4.8-stable_win64_console.exe"
python godot/run.py Hybrid check
python godot/run.py Engine check
```

Each check must print 217 samples and 7 bodies. It regenerates poses without rendering.
Open godot/GD/project.godot in the editor and press F5 for a simple 3D physics
preview. Press Space to restart. It starts right at the throw, without the animated
apartment or characters. Edit velocity in godot/setup.json and restart.
The native baseline expects a tower hit and stages the blocks with fixed impulses.

## Full scene (PowerShell)

```powershell
npm.cmd ci
npx.cmd playwright install chromium
python -m pip install numpy scipy
ffmpeg -version
python godot/run.py Hybrid preview --at 2,10.9,11.6,17
python godot/run.py Hybrid render
python godot/run.py Engine render
```

Look in godot/out for stills and Hybrid.mp4 or Engine.mp4. These are CPU renders.
Use --workers 2 on low-memory systems. Run one export at a time.
Outputs are overwritten. The raw camera pass can show brief occlusion near frames
278 and 406–407. The comparison video previously used held frames there.
This runner preserves the raw frames for debugging.

## Where to continue

* GD/play.gd builds colliders, runs at 120 Hz and exports poses every fifth tick.
  The editor preview uses the same bodies with simple display meshes.
* GD/poses.json and poses.json are generated arrays of [frame][body][x,y,z,qx,qy,qz,qw].
  Body 0 is the ball. The other six follow stack order. Metres, Y up.
* The initial sample is at 11 s on the timeline. Keep timing, dimensions and
  body counts fixed unless also changing native.mjs, flat.mjs and run.py.
* To move graphics into Godot, start with preview.tscn and the camera path in
  flat.mjs. The current export uses engine/capture.js and has no Godot GPU pass.
