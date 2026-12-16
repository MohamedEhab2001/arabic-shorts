"""Optional offline simulation. The standard renderer never loads these runtimes."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

from . import number

TOOLS = Path(__file__).resolve().parents[1]
LEVELS = {"light": (480, 40, .32), "advanced": (768, 64, .24), "cinematic": (1280, 96, .18)}


def hardware():
    cores = len(os.sched_getaffinity(0)) if hasattr(os, "sched_getaffinity") else os.cpu_count() or 1
    memory = None
    try:
        memory = os.sysconf("SC_PHYS_PAGES") * os.sysconf("SC_PAGE_SIZE")
        cap = Path("/sys/fs/cgroup/memory.max")
        if cap.exists() and cap.read_text().strip().isdigit():
            memory = min(memory, int(cap.read_text()))
    except (AttributeError, OSError, ValueError):
        pass
    return dict(cores=cores, memoryBytes=memory, blender=shutil.which("blender"),
                gpuDetected=bool(shutil.which("nvidia-smi")))


def plan(home, data):
    machine = hardware()
    level = data.get("level", "auto")
    if level == "auto":
        level = "advanced" if machine["cores"] >= 8 and (machine["memoryBytes"] or 0) >= 16*2**30 else "light"
    if level not in LEVELS or data["kind"] not in ("masonry", "liquid"):
        raise ValueError("Invalid bake preset")
    width, resolution, spacing = LEVELS[level]
    frames = number(data.get("frames", 48), 2, 240)
    if not isinstance(frames, int):
        raise ValueError("Integer frame count required")
    job = dict(kind=data["kind"], width=width, resolution=resolution, spacing=spacing, frames=frames,
               speed=number(data.get("speed", 9), 1, 15))
    return dict(machine=machine, level=level, job=job)


def run(command, cwd):
    try:
        return subprocess.check_output(command, cwd=cwd, timeout=900, stderr=subprocess.STDOUT)
    except subprocess.TimeoutExpired as exc:
        raise ValueError("Bake exceeded time limit") from exc
    except subprocess.CalledProcessError as exc:
        raise ValueError(exc.output.decode(errors="replace")[-500:]) from exc


def bake(home, data):
    report = plan(home, data)
    job = report["job"]
    blender = report["machine"]["blender"]
    if not blender:
        raise ValueError("Install Blender to bake")
    root = home / "bakes"
    if root.is_symlink():
        raise ValueError("Linked bake directory")
    root.mkdir(exist_ok=True)
    if job["kind"] == "liquid":
        solver = [sys.executable, str(TOOLS / "water.py")]
        version = run([sys.executable, "-c", "import numpy, scipy; print(numpy.__version__, scipy.__version__)"], home)
    else:
        solver = ["node", str(TOOLS / "rubble.mjs")]
        version = run(["node", "-e", "const r=require('@dimforge/rapier3d-compat');r.init().then(()=>console.log(r.version()))"], TOOLS)
    spec = json.dumps(job, sort_keys=True)
    key = hashlib.sha256(spec.encode() + version + run([blender, "-v"], home)
                         + Path(solver[1]).read_bytes() + (TOOLS / "liquid.py").read_bytes()
                         + Path(__file__).read_bytes()).hexdigest()
    dest = root / key
    clip = dest / "preview.mp4"
    if dest.is_symlink() or clip.is_symlink() or (dest / "sha256").is_symlink():
        raise ValueError("Linked cache")
    report.update(video=str(clip), hit=dest.exists())
    if dest.exists():
        if hashlib.sha256(clip.read_bytes()).hexdigest() != (dest / "sha256").read_text():
            raise ValueError("Corrupt bake")
        return report
    with tempfile.TemporaryDirectory(dir=root) as folder:
        work = Path(folder)
        (work / "job.json").write_text(spec)
        run(solver, work)
        run([blender, "-b", "-t", str(min(6, report["machine"]["cores"])), "--factory-startup",
             "--python-exit-code", "1", "--python", str(TOOLS / "liquid.py"), "--", "job.json"], work)
        if len(list(work.glob("frame_*.png"))) != job["frames"]:
            raise ValueError("Incomplete bake")
        run(["ffmpeg", "-v", "error", "-framerate", "24", "-i", "frame_%04d.png",
             "-pix_fmt", "yuv420p", "-crf", "17", "preview.mp4"], work)
        (work / "sha256").write_text(hashlib.sha256((work / "preview.mp4").read_bytes()).hexdigest())
        for frame in work.glob("frame_*.png"):
            frame.unlink()
        work.rename(dest)
    return report


ACTIONS = {"bake": bake, "bake-plan": plan}
