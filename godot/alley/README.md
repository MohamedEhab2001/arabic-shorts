# حارة النحاس | Cairo • one 3D shot, three looks

Standalone Godot project. The apartment demo in ../GD, the engine, and the channel
workflow are untouched. This is a still-frame art test. No AI reference images are
used as backdrops. The two original figures in cast.glb are static posed meshes,
without animation, skin weights or facial rigs. Street architecture, stalls and
lighting are staged by street.gd when you press Play. The editor viewport alone
will show an empty root until you press F5.

## Windows • from the repository root

Python 3.10+ (stdlib only), Godot 4.8 standard, desktop GPU with Forward+ support.
Use the console executable. If godot is on PATH, omit the first line. Otherwise
set the actual path, for example

    $env:GODOT_BIN = "C:\Tools\Godot\Godot_v4.8-stable_win64_console.exe"
    python godot/alley/render.py

The script checks hashes, imports, validates and opens a graphics window.
Leave the window visible until the three captures finish. On success compare.html
opens locally. You can also open that page yourself. Rerunning overwrites the
three PNGs and capture.json in godot/alley/renders. Copy them before a new test.

    python godot/alley/render.py --preview
    python godot/alley/render.py --check

Preview uses 1, 2 and 3 to change style without moving the camera. Check runs
without a display and never measures graphics quality. To open manually import
godot/alley/project.godot. The 450 × 800 window displays a 1080 × 1920 viewport.
If the wrong GPU is selected, assign the Godot executable to the high-performance
GPU in Windows graphics settings. See capture.json for the device Godot reports.

| Mode | Output | Variables |
|---|---|---|
| A | A-Low-Poly.png | Faceted surfaces, warm key, plaster and paving |
| B | B-Toon.png | Hard toon shading, character outlines, simpler walls |
| C | C-Twilight.png | Textures, purple dusk haze, rim, lamp and cube glow |

Identical geometry, camera, staging and 9:16 frame. Each capture waits 18 drawn
frames. Timings include warmup and PNG readback and do not predict animation
throughput. Judge silhouettes, finger clearance, eye focus, shadow readability,
and wall detail at phone size. This project does not replace a motion test.

## Assets

The checkout contains the exact assets. No web requests on a verified checkout.
prepare.py can restore missing or mismatched third-party assets from sources.json
and verifies SHA-256. Keep edits under other names. No changes to cast.glb.
The original hero and vendor are one custom low-poly mesh file with separate
material groups. Tabletop objects, crates and shelf use these CC0 packs by
Kay Lousberg. Source URLs with pinned revisions and hashes are in sources.json.

- [KayKit Dungeon Remastered](https://github.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0) — barrel, chest, coins, two bottles and candle shelf. See assets/Dungeon-Remastered.txt.
- [KayKit Restaurant Bits](https://github.com/KayKit-Game-Assets/KayKit-Restaurant-Bits-1.0) — kitchen table, tomatoes and onions. See assets/Restaurant-Bits.txt.
- Poly Haven [Clay Plaster](https://polyhaven.com/a/clay_plaster) and [Patterned Paving](https://polyhaven.com/a/patterned_paving), 1K diffuse, [CC0](https://polyhaven.com/license).
