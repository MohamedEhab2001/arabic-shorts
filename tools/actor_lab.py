"""Reproduce the same camera, contact and lighting workload across devices."""
import argparse
import json
from pathlib import Path
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]


def benchmark(target, samples, strict):
    reports = []
    with tempfile.TemporaryDirectory() as tmp:
        report = Path(tmp) / "report.json"
        for tier in ("light", "advanced", "cinematic"):
            args = ["node", str(ROOT / "engine/capture.js"), str(ROOT / "sdk/actor-lab.json"),
                    str(Path(tmp) / "unused.mp4"), "--actor-benchmark", str(report),
                    "--tier", tier, "--samples", str(samples)]
            if strict:
                args.append("--require-gpu")
            subprocess.run(args, check=True)
            reports.append(json.loads(report.read_text(encoding="utf8")))
    with target.open("x", encoding="utf8") as output:
        json.dump({"test": "actor-lab-1", "reports": reports}, output, indent=2)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("target", type=Path)
    parser.add_argument("--samples", type=int, default=60)
    parser.add_argument("--require-gpu", action="store_true")
    args = parser.parse_args()
    benchmark(args.target, args.samples, args.require_gpu)
