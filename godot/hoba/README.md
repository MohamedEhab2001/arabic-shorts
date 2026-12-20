# Hoba 01B • actor

![Blender render from Godot pose data](Hoba-01B.jpg)

Three Blender Cycles views of the exported GLB with body poses and face weights sampled from the Godot demo. Rendering in Godot uses its own toon materials.

## Windows

From the repository root with Python 3.10+ and Godot 4.8. Set GODOT_BIN only if godot is not already on PATH. Give the path to the actual executable on your machine.

    $env:GODOT_BIN = "C:\Tools\Godot\Godot_v4.8-stable_win64_console.exe"
    python godot/hoba/run.py --check
    python godot/hoba/run.py

Or import godot/hoba/project.godot and press F5. Space switches between full body and portrait. The silent demo walks, gesticulates, closes the left hand and cycles through the acting poses.

## Dialogue

Use a clean isolated voice recording. FFmpeg must be on PATH. The first command downloads the pinned official [Rhubarb 1.14.0](https://github.com/DanielSWolf/rhubarb-lip-sync/releases/tag/v1.14.0) Windows build into the ignored renders folder, checks the ZIP and runs offline recognition. Skip --install-rhubarb after setup, or supply --rhubarb PATH on any platform.

    python godot/hoba/run.py --install-rhubarb --audio "C:\audio\hoba.wav"
    python godot/hoba/run.py --audio "C:\audio\hoba.wav" --render
    python godot/hoba/run.py --render

The first command previews dialogue. The next two capture line.mp4 and body.mp4 respectively under godot/hoba/renders at 1920 × 1080, 24 fps. Capture requires a graphical session and FFmpeg with libx264. The PNG sequence is replaced between runs. Preview follows the audio clock, capture uses exact frame time. Recorded voice is never committed.

Rhubarb phonetic mode estimates mouth cues without an English transcript. Arabic articulation is approximate. Save an edited copy of the printed line.json and pass --cues PATH along with --audio to use it instead of recognizing again. Each mouthCues item requires start and end in seconds, plus value A–H or X. Use X for rest and A for closed lips. Cues must be ordered and non-overlapping.

## Using the character

Instance hoba.tscn in this project. To embed in a different project, copy Hoba.glb and its import settings, hoba.gd and hoba.tscn together, updating res:// paths in the scene for its new folder. Blender source lives outside the Godot project in [HobaRig.blend](../hoba-source/HobaRig.blend). All animation here runs in Godot, so a plain GLB viewer shows a bind pose.

    var hoba = preload("res://hoba.tscn").instantiate()
    add_child(hoba)
    hoba.speak(wav_path, cue_path, "Doubt", 0.7)

For deterministic scene direction, call load_cues(json_path, duration_seconds) once, then sample(time, mood, amount, speech_time, walk_time, gesture, grip) each frame. Use -1 for silence or standing. Walk time 0–2.4 covers six steps toward the origin. Gesture controls the right arm, grip curls the left fingers. Use a BoneAttachment3D for props and author contact per object. The satchel is hip-bound. Neither collision correction nor cloth simulation is included.

The 52-bone Mixamo-style MPFB skeleton includes both hands and fingers. The 19 relative face keys comprise Blink, Smirk, Shock, Doubt, Anger, Laugh, five matching upper-face controls, and viseme_A through viseme_H. The upper-face keys preserve brows during speech. This is a stylized surface face with no articulated oral cavity. For re-export use GLB with skin weights, vertex colors, relative shape keys and no morph normals. Keep meshes/ensure_tangents disabled because procedural parts are UV-free.

Body and rig made with [MPFB](https://static.makehumancommunity.org/mpfb/), male_casualsuit01 and shoes02 from [MakeHuman system assets](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html). Custom 01B head, facial controls, hood details, ankh and satchel. No Meshy assets or bundled third-party executables.
