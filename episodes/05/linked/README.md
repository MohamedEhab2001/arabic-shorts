# Linked cut / حارة العجائب ٢

From the repository root use Godot 4.8 and Python 3.

    python3 episodes/05/linked/prepare.py .
    godot --headless --path .render/project --import
    godot --headless --path .render/project -- bake
    godot --headless --path .render/project -- check 0 2380
    godot --path .render/project --fixed-fps 24 --disable-vsync -- render 0 2380

The new scenes are in .render/Core/Egypt. The picture sequence goes to .render/frames at 24 fps. Render from a clean directory. The delivery captions and audio are added in post. The timeline contains caption cues, performance envelopes and shot boundaries. The offline edit.py assumes private inputs in the working directory (old.wav, newvoice, prod/Core/Sound and repo/episodes/05/cut.json). Never add these inputs or raw output to the public branch. Use a fresh recipient key before re-running encrypted transfers.
