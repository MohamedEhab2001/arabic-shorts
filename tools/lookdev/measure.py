"""Cross-platform launcher for one trusted benchmark. No scene or device defaults."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile


def blender_binary(requested=None):
    cmd = requested or os.environ.get("BLENDER_BIN", "blender")
    if shutil.which(cmd):
        return shutil.which(cmd)
    if not requested and "BLENDER_BIN" not in os.environ and os.name == "nt":
        root = Path(os.environ.get("ProgramFiles", "C:/Program Files")) / "Blender Foundation"
        choices = sorted(root.glob("Blender */blender.exe"), reverse=True)
        if choices:
            return str(choices[0])
    raise SystemExit("Set BLENDER_BIN to a Blender executable or provide --blender")


def run(args):
    scene = args.scene.resolve(strict=True)
    if scene.suffix.lower() != ".blend" or not scene.is_file():
        raise SystemExit("A trusted .blend scene is required")
    bench = Path(__file__).resolve().with_name("bench.py")
    args.out.mkdir(parents=True, exist_ok=True)
    folder = Path(tempfile.mkdtemp(prefix="run-", dir=args.out))
    cmd = [blender_binary(args.blender), "-b", "--factory-startup", "--disable-autoexec",
           str(scene), "--python-exit-code", "1", "-P", str(bench), "--"]
    probe = folder / "devices.json"
    subprocess.run([*cmd, "--list-devices", "--output", str(probe)], check=True)
    report = folder / "measurement.json"
    mode = "cycles-" + args.device
    job = [*cmd, "--engine", mode, "--repeat", str(args.repeat),
           "--target-seconds", str(args.target_seconds),
           "--output", str(report), "--png", str(folder / "frame.png")]
    if args.samples:
        job.extend(["--samples", str(args.samples)])
    if args.device == "gpu":
        job.extend(["--gpu-backend", args.backend])
        if args.match:
            job.extend(["--gpu-device", args.match])
    elif args.match or args.backend != "auto":
        raise SystemExit("Device selectors apply only to GPU measurements")
    print("Results directory", folder, flush=True)
    subprocess.run(job, check=True)
    data = json.loads(report.read_text(encoding="utf8"))
    if data["device"].lower() != args.device or len(data["seconds"]) != args.repeat:
        raise RuntimeError("Measurement does not satisfy the requested device and sample count")
    with scene.open("rb") as f:
        sha = hashlib.file_digest(f, "sha256").hexdigest()
    summary = {"sceneSha256": sha, "measurement": data}
    (folder / "result.json").write_text(json.dumps(summary, indent=2), encoding="utf8")
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("scene", type=Path)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--device", choices=("cpu", "gpu"), required=True)
    parser.add_argument("--backend", default="auto")
    parser.add_argument("--match")
    parser.add_argument("--blender")
    parser.add_argument("--samples", type=int)
    parser.add_argument("--repeat", type=int, default=3)
    parser.add_argument("--target-seconds", type=float, default=6)
    run(parser.parse_args())
