# Tota Core Library • 275 assets

This standalone Godot 4.8 project builds the Core folder locally. The [catalog](catalog.json) lists all 275 assets. The [Arabic guide](GUIDE.md) covers rigs, camera framing, usage and credits. The project uses existing episode art and the existing retargeter without changing any episode or engine files.

## From a fresh checkout of godot

Use a full checkout, including episodes/03–05, godot/shared and tools/sound.py. Run these commands in the repository root using Python 3.12, preferably inside a virtual environment. Put Godot 4.8 on PATH or set GODOT_BIN to its executable. Close the Godot editor during the build.

    python -m pip install -r godot/library/requirements.txt
    python godot/library/build.py

The first build fetches 44 individual BVH tracks for 30 solo and 7 paired actions from the [pinned CMU mirror](https://github.com/una-dinosauria/cmu-mocap/tree/09a07f54f3bbb58797325f009282d0b2048a2871/data). It checks SHA-256 before local conversion. Three earlier motion clips come from episode 05. Original source tracks are temporary. For a local BVH cache use the same command with --bvh followed by its directory, either flat or organized as in the mirror. The generated Core directory is ignored by Git. Do not commit the downloaded or converted recordings.

## Offline alternative

With the original private ZIP, use the following instead of the two commands above. Python standard library and Godot 4.8 are enough. The installer verifies the archive fingerprint first.

    python godot/library/build.py --archive /path/to/Tota-Core-275.zip

## Verify and use

    python godot/library/build.py --check

A successful check prints PLAYBACK 185 FRAMES 23841 and CORE_OK 275. The test checks local catalog hashes, track bindings, playback transforms, four hand contact distances, scene contents, Arabic fonts and WAV imports. Source catalog hashes identify the original ZIP assets. Godot assigns fresh resource identifiers when rebuilding, so each local build writes its own checksums to Core/catalog.json. The builder never replaces an existing Core folder.

Open godot/library/project.godot after building. Open Core/Hoba.tscn or Core/Tota.tscn and select AnimationPlayer. Try Body_walk/walk or Face_wink/wink. In Core/Duo.tscn select Pair_handshake/handshake. Running the project executes checks and exits. Nothing is automatically injected into existing episodes.
