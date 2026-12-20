# Copper Lane – anime cast comparison

Use Python 3.10+, Godot 4.8 and FFmpeg with libx264 on PATH. From the repository root on Windows, set GODOT_BIN if needed.

    $env:GODOT_BIN = "C:\Tools\Godot\Godot_v4.8-stable_win64_console.exe"
    python godot/anime/render.py --check
    python godot/anime/render.py --preview
    python godot/anime/render.py --compare

Check and preview do not require FFmpeg. Preview controls are Space to pause, R to rewind, 0 for group and 1–3 for individual close-ups. You can also import project.godot and use F5.

The default run without flags captures only anime. The comparison command renders both projects, replacing their previous captures, then stacks MPFB above anime in godot/anime/renders/MPFB-vs-Anime.mp4 at 1920 × 2160. Each individual video is 1920 × 1080, 24 fps, 10 seconds, silent. Both folders also contain nine close-ups, checks.json and 240 PNGs. Allow several GB of free disk space.

## What is compared

Same Godot camera, lights, toon treatment and procedural timeline as ../cast. Six steps, a talking gesture with synthetic mouth cues, surprise, then reach, curl fingers, lift and return a cup. The table sits slightly closer for Nour and Ziad to accommodate arm reach. Each GLB has 67 joints and 12 face controls. Motion lives in cast.gd. Checks sample all 240 frames and measure ankle targets, wrist anchor, lift, finger rotation and face weights. A wrist offset drives the prop. Visually inspect finger contact, intersections and expressions. These checks do not evaluate collision or audio sync.

## Asset provenance

The three GLBs are custom derivatives of the [VRoid Project Base_Male VRM](https://handy.moe/3d/files/base-male.vrm) with embedded CC0 metadata. SHA256 ab9af434a229283c192546486f9e6eb9cd855bf7d8d45b5037ac211938cb903c.
The source was exported from VRoid Studio. All personalization and conversion for this test took place outside the editor. No editable .vroid, MToon runtime, VRM plugin or VRoid Studio installation is included or required.

We adjusted proportions, brows, skin tones, face keys, rig names and garment graphics. The actors share a short-sleeved shirt silhouette. Hair, moustache and glasses were refitted from the [MPFB test](../cast/README.md) using the CC0 MakeHuman system hair, Cortu short messy hair, Spamrakuen glasses and original moustache. This compares two character bases within Godot, not two authoring workflows end to end.
