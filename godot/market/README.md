# Copper Lane / Market study

| Nour | Ful cart | Sugarcane juice |
|---|---|---|
| ![Nour](refs/Nour-ref.png) | ![Cart](refs/Cart-ref.png) | ![Shop](refs/Shop-ref.png) |

Single-view Blender inputs used in Meshy. These are reference renders, not Godot captures.
Compare three static models from two production methods. Python 3.10+, Godot 4.8 and FFmpeg with libx264 on PATH. From the repository root in PowerShell, set GODOT_BIN if needed.

    $env:GODOT_BIN = "C:\Tools\Godot\Godot_v4.8-stable_win64_console.exe"
    python godot/market/import_meshy.py
    python godot/market/render.py --check
    python godot/market/render.py --preview --set blender
    python godot/market/render.py --preview --set meshy
    python godot/market/render.py

The full run overwrites managed frames and videos in godot/market/renders. It produces blender.mp4 and meshy.mp4 at 1920 × 1080, plus comparison.mp4 at 1920 × 2160 with Blender on top. 12 seconds each, 24 fps, silent. Allow several GB for the source PNGs. Preview keys 1–3 isolate each model, 0 returns to the sequence and Space pauses.

Three seconds for the group followed by one full orbit each for Nour, the ful cart and the juice stall. Both use the same lights, toon diffuse material settings, lens and camera path. Godot normalizes each asset by its bounding box height. Compare side and back geometry, the cart wheels, lettering and the raised hand. This tests appearance, not rigging or motion.

## Credits

Blender props built for this study. The lettering uses outlines from Noto Kufi Arabic. Nour is a posed snapshot from the [MPFB cast](../cast/README.md) at frame 75. For an animated Nour use that original rig. The input for each Meshy 6 Lite Image to 3D model was a single Blender render from this set. Textures were generated separately with the same reference. The comparison measures reconstruction of visible details and unseen surfaces, not creation from scratch.

The Meshy models were generated in the account workspace under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credit for redistribution and public videos: “Nour, ful cart and juice shop generated with [Meshy](https://www.meshy.ai/) from Copper Lane Blender references, CC BY 4.0. Scale and shading adjusted in Godot.”

## Local Meshy exports

If meshy/Nour.glb, meshy/Shop.glb and meshy/Cart.glb are already present, skip import_meshy.py. Otherwise use it once before rendering both sets. It proposes the three most recent Meshy GLBs in Downloads by modification time. Check the file names before confirming. If detection fails, select each file in the dialogs or provide three quoted paths in download order, Nour first, juice shop second and ful cart third. Original files are retained.

    python godot/market/import_meshy.py "C:\path\person.glb" "C:\path\juice.glb" "C:\path\cart.glb"

For Blender alone, run python godot/market/render.py --set blender. No Meshy files are required for this command.
