# Tota reveal · 120 frames at 24 fps

Run from repository root with Godot 4.8 and FFmpeg installed.

    python episodes/05/reveal/render.py

Optional flags include --A, --B or --C for a single take and --check for a headless test. Set GODOT_BIN to the Godot executable if needed. Silent portrait renders go to episodes/05/renders/reveal/.

A uses the original poses. B uses the earlier CMU startle take and IK. Both hold the last pose after the original three seconds as the camera moves closer. C adds shot-specific 3D eyes, brows, mouth, timed eye darts, blinks, recoil, follow-up acting and sparks. Facial animation is directed by hand. All three share the camera move. The runner stages copies in a temporary directory.

D in the comparison is a prior Kling clip. No generation API is called. The separate montage plays its first 72 frames and then replays 24 frames at half speed. The clip is not bundled.
