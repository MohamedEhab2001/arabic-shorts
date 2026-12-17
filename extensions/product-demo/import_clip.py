"""Bake a silent local recording into seekable frames under the ignored cache."""
import argparse
import json
import math
from pathlib import Path
import re
import subprocess
import tempfile


def bake(source, name, start, duration, fps, root):
    if not re.fullmatch(r"[a-z][a-z0-9-]{0,63}", name):
        raise ValueError("Expected a lowercase clip slug")
    if not (math.isfinite(start) and start >= 0 and 0 < duration <= 60 and 1 <= fps <= 60):
        raise ValueError("Invalid start, duration (0–60 seconds) or fps (1–60)")
    if not source.is_file() or source.suffix.lower() not in {".mov", ".mp4", ".webm", ".mkv"}:
        raise ValueError("Choose a local MP4, MOV, WebM or MKV")
    base = root / "cache" / "product-demo"
    if base.resolve() != base.absolute():
        raise ValueError("Linked cache directory")
    base.mkdir(parents=True, exist_ok=True)
    target = base / name
    if target.exists() or target.is_symlink():
        raise ValueError("Clip already exists, choose a fresh slug")
    with tempfile.TemporaryDirectory(dir=base) as tmp:
        frames = Path(tmp) / "frames"
        frames.mkdir()
        subprocess.run([
            "ffmpeg", "-nostdin", "-v", "error", "-xerror", "-protocol_whitelist", "file",
            "-f", "mov" if source.suffix.lower() in {".mp4", ".mov"} else "matroska",
            "-ss", str(start), "-i", str(source.resolve()), "-t", str(duration),
            "-map", "0:v:0", "-an", "-vf",
            f"fps={fps},scale=1920:1920:force_original_aspect_ratio=decrease:force_divisible_by=2",
            "-q:v", "2", "-start_number", "0", str(frames / "%05d.jpg")
        ], check=True)
        count = len(list(frames.glob("*.jpg")))
        if not count:
            raise ValueError("No frames in that interval")
        result = dict(count=count, fps=fps)
        (frames / "clip.json").write_text(json.dumps(result), encoding="utf8")
        frames.rename(target)
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("name")
    parser.add_argument("--start", type=float, default=0)
    parser.add_argument("--duration", type=float, default=10)
    parser.add_argument("--fps", type=int, default=24)
    args = parser.parse_args()
    print(bake(args.source, args.name, args.start, args.duration, args.fps,
               Path(__file__).resolve().parents[2]))
