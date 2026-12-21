# Hoba & Mariam · Alexandria bakery ride

![Godot frame at 3 seconds](comparison.jpg)

Left to right, A Polished Blocky, B Cinematic Low Poly, C Stylized Diorama.
All three use the episode 03 characters, a six-second take, the same tracking camera, pedal timing, street layout and random seed. The differences are edge profiles, facets, foliage, palette, fog and lighting. The numbers are held at the original shot values for this visual study. There is no soundtrack.

From the repository root with Python 3 and Godot 4.8 on PATH (or set GODOT_BIN to the executable):

```powershell
python episodes/03/bike/render.py
```

Find each 1080 × 1920 still in `episodes/03/bike/renders/{A,B,C}/0000.jpg`. To make the three six-second MP4 files at 48 fps install FFmpeg with libx264 on PATH and run:

```powershell
python episodes/03/bike/render.py --video
```

Add `--style B` to render only B. The video option writes the frames into the same numbered directories and the MP4s beside those directories. The still at 3 seconds is frame 0144 in video mode. The lightweight `--preview` option writes only 324 × 576 JPEG sequences at 12 fps with reduced shadow resolution. Each mode reuses the frame filenames. Run one mode at a time.

The script stages an isolated Godot project in `renders/project` from this scene, the existing episode art and scene shell, and the shared Arabic font. The episode and engine are unchanged.
