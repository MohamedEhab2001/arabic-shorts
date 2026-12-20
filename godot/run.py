"""Local apartment experiment. Run from any directory."""
import argparse
import json
import math
import os
from pathlib import Path
import subprocess
import sys
import time

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "out"


def run(*cmd):
    subprocess.run(cmd, cwd=ROOT, check=True)


def bake(mode):
    hybrid = mode == "Hybrid"
    poses = ROOT / ("GD/poses.json" if hybrid else "poses.json")
    poses.unlink(missing_ok=True)
    if hybrid:
        run(os.getenv("GODOT_BIN", "godot"), "--headless", "--path", "GD",
            "--fixed-fps", "120", "--quit-after", "1300", "--", "--bake")
    else:
        run("node", "native.mjs")
    track = json.loads(poses.read_text(encoding="utf-8"))
    if len(track) != 217 or any(len(frame) != 7 or any(
            len(p) != 7 or not all(map(math.isfinite, p)) for p in frame
    ) for frame in track):
        raise ValueError(f"Invalid motion in {poses}")
    print(f"{mode}: 217 samples, 7 bodies")
    return track


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=["Engine", "Hybrid"])
    parser.add_argument("action", choices=["check", "preview", "render"], default="check", nargs="?")
    parser.add_argument("--workers", type=int, default=4)
    parser.add_argument("--at", default="2,10.9,11.7,17")
    args = parser.parse_args()
    if args.workers < 1:
        parser.error("workers must be positive")
    mode = args.mode
    start = time.perf_counter()
    track = bake(mode)
    if args.action == "check":
        return
    OUT.mkdir(exist_ok=True)
    timeline = dict(style="mixed-scene", brand={}, fps=24, duration=20, digits="western",
                    cast={}, paths={}, animation=(ROOT / "flat.mjs").read_text(encoding="utf-8"),
                    track=track, scenes=[dict(id="apartment", start=0, end=20, mode="card",
                    captions=[], elements=[dict(type="custom", name="home", props={})])])
    data = OUT / f"{mode}.json"
    data.write_text(json.dumps(timeline), encoding="utf-8")
    raw = OUT / f"{mode}-raw.mp4"
    capture = ["node", "../engine/capture.js", data, raw, "--workers", str(args.workers), "--fps", "24"]
    if args.action == "preview":
        run(*capture, "--stills", args.at, "--stills-dir", OUT / mode)
        return
    run(sys.executable, "foley.py")
    run(*capture)
    video = OUT / f"{mode}.mp4"
    run("ffmpeg", "-loglevel", "error", "-y", "-i", raw, "-i", "sound.wav",
        "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", video)
    print(f"{video} ({time.perf_counter()-start:.2f}s)")


if __name__ == "__main__":
    main()
