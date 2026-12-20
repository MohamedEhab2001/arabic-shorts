# Three MPFB actors | shared Toon B motion test

From the repository root on Windows, Python 3.10+ and Godot 4.8.
If godot is on PATH omit the first line or set it to your actual console executable.

    $env:GODOT_BIN = "C:\Tools\Godot\Godot_v4.8-stable_win64_console.exe"
    python godot/cast/render.py --preview
    python godot/cast/render.py

Preview needs no FFmpeg. 0 shows the group. Keys 1, 2 and 3 isolate an actor.
Space pauses and R rewinds. Alternatively import godot/cast/project.godot and press F5.
The scene is built at runtime. No Blender add-on or separate asset download is required.

The second command needs FFmpeg with libx264 on PATH. It writes renders/Cast-B.mp4
(1920x1080, 24 fps, 10 seconds, silent), nine close-up PNGs, 240 source frames
and checks.json. Existing captures with these names are overwritten.
Use python godot/cast/render.py --check to run headless verification only.

| Time | Beat |
|---|---|
| 0–2.4 s | Six alternating steps, ankle targets solved per skeleton |
| 2.4–4.3 s | Right hand gesture and synthetic mouth sequence |
| 4.3–5.6 s | Raised hands, eyes widen, jaw opens |
| 5.6–10 s | Left hand approaches, curls around handle, lifts, returns and releases |

One timeline in cast.gd runs on three real skinned meshes. Each uses a 52-bone
MPFB Mixamo-compatible rig and 12 face keys. The motion is procedural, not baked
into the GLBs. The grip follows a wrist offset, with staged finger curls. No physics
or automatic collision correction. The four mouth shapes are a timing test, not
speech recognition or audio lip sync. Body motion, grip, toon outlines and clothing
should be inspected in the capture before deciding whether to continue.
The target deltas in checks.json describe the bone solver only. They do not
measure skin contact or intersections. The orthographic camera is shared.
Style B uses toon materials, inverted hull outlines, enlarged heads and stylized eyes.

## Editing and provenance

Open models/*.glb in Blender for meshes, bones and shape keys. These exports
are baked geometry and do not retain MPFB generator sliders. The look test
is separate from godot/alley and makes no changes to the engine.
Generated with [MPFB 2.0.8](https://github.com/makehumancommunity/mpfb2/releases/tag/v2.0.8)
under Blender 4.3.2. Source assets are CC0. The add-on itself is not bundled.

- [MakeHuman system assets](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html) high-poly eyes, eyebrow004, shoes02, male_casualsuit05/03/01, short04/03.
- [Hair01](https://static.makehumancommunity.org/assets/assetpacks/hair01.html) Cortu short messy hair.
- [Glasses01](https://static.makehumancommunity.org/assets/assetpacks/glasses01.html) Spamrakuen TBM glasses frames 01.
- [Face units](https://static.makehumancommunity.org/assets/assetpacks/faceunits01.html) and [visemes](https://static.makehumancommunity.org/assets/assetpacks/visemes02.html) from the CC0 functional packs.

MPFB male presets (age, weight, muscle, height sliders) were Nour (.38,.34,.44,.53),
Amm (.8,.89,.37,.31), Ziad (.4,.48,.36,.70). The seller wears a teal shirt
and trousers, the hero wears a yellow field jacket and messy locks, the friend
a purple hooded top and glasses. Customizations include face proportions,
hand-authored moustache geometry, eye material zones and flat garment colors.
