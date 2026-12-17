"""Probe opt-in timeline tiers on the actual renderer, then optionally export."""
import argparse
import json
from pathlib import Path
import subprocess

CAPTURE = Path(__file__).resolve().parents[1] / "engine/capture.js"
TIERS = ("light", "standard", "advanced", "cinematic", "ultra")


def choose(reports, limit):
    usable = [r for r in reports if "p95" in r and r["p95"] <= limit]
    if not usable:
        raise ValueError("No tier completed inside the selected frame budget")
    return max(usable, key=lambda r: TIERS.index(r["tier"]))["tier"]


def run(timeline, directory, tier, workers, count, encoder):
    key = f"{tier}-w{workers}"
    report = directory / (key + (".probe.json" if count else ".json"))
    target = directory / (key + ".mp4")
    args = ["node", str(CAPTURE), str(timeline), str(target), "--performance", tier,
            "--workers", str(workers), "--report", str(report), "--encoder", encoder]
    if count:
        args.extend(["--probe", str(count)])
    subprocess.run(args, check=True)
    return json.loads(report.read_text(encoding="utf8"))


def recommend(trials):
    # Prefer the smaller pool when total draw time is within 5 percent.
    def duration(r):
        return r["elapsedMs"] - r["setupMs"]
    fastest = min(map(duration, trials))
    return min(r["workers"] for r in trials if duration(r) <= fastest * 1.05)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("timeline", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--budget-ms", type=float, default=500)
    parser.add_argument("--workers", type=int, choices=range(5), default=0, help="0 benchmarks 1 to 4 pages")
    parser.add_argument("--samples", type=int, choices=range(5,121), default=15)
    parser.add_argument("--encoder", choices=["cpu", "auto", "nvenc"], default="cpu")
    parser.add_argument("--render", choices=["all", "best"])
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=False)
    reports = []
    for tier in TIERS:
        try:
            reports.append(run(args.timeline, args.output, tier, 1, args.samples, "cpu"))
        except subprocess.CalledProcessError:
            reports.append({"tier": tier, "failed": True})
    best = choose(reports, args.budget_ms)
    trials = [r for r in reports if r["tier"] == best]
    workers = args.workers
    if not workers:
        for pages in range(2, 5):
            try:
                trials.append(run(args.timeline, args.output, best, pages, args.samples, "cpu"))
            except subprocess.CalledProcessError:
                break
        workers = recommend(trials)
    print("Selected", best, workers, flush=True)
    result = dict(selected=best, workers=workers, trials=trials, probes=reports, budgetMs=args.budget_ms)
    (args.output / "selection.json").write_text(json.dumps(result, indent=2), encoding="utf8")
    if args.render:
        targets = [best] if args.render == "best" else [r["tier"] for r in reports if "p95" in r]
        for tier in targets:
            run(args.timeline, args.output, tier, workers, 0, args.encoder)


if __name__ == "__main__":
    main()
