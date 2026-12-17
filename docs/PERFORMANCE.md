# Opt-in performance calibration

Use a timeline with performanceApi set to 1 and an extension implementing the contract below.
Keep SHORTS_PROJECT set to the external project. Use a fresh output directory per run.

```powershell
python -m tools.calibrate "$env:SHORTS_PROJECT\fixture\motion.json" "$env:SHORTS_PROJECT\out\trial" --samples 30 --budget-ms 500 --encoder auto --render best
```

Select all instead of best for all successful tiers. Omit --render to measure only.
The default budget allows a half second per sampled frame on one page, appropriate for
offline work. Increase it to prioritize fidelity on slower devices. The selection is the
highest tier whose sampled p95 fits that budget. Failed probes are recorded. No match
stops the job. Calibration covers the specified scene on the current device, not every
possible scene. It does not measure peak VRAM or guarantee sustained throughput.

The second pass probes the winning tier using up to four browser pages and prefers
the smallest pool within five percent of the fastest result. Pass --workers 1 through
4 to skip that pass. Sample times include drawing and browser screenshots, excluding
setup, warmup, audio and encoding. Results go to selection.json. Full exports also
write timing reports beside the videos. Compare the encoder field to check the path
actually used. CPU encoding is the default. Auto probes NVIDIA encoding with real
frames and falls back to libx264 if the probe fails. Explicit nvenc fails closed.
A failure during final encoding is reported. Rerun with --encoder cpu if necessary.

## Extension contract

`node engine/capture.js input.json output.mp4 --performance ultra --report run.json`
provides a performance profile on state.timeline.performance. Use its motion, detail,
samples, textureScale, shadow and particles values to drive authored controls.
Report the applied name under state.actorStage.device.tier with kind and device name.
Report only a tier actually implemented. Optional --require-gpu rejects software
devices for this path. The independent actor lab --tier setting is unchanged.

Use sdk/performance.mjs for deterministic two-link joints, follow-through and damped
settling. Drive all controls from absolute time, with no mutable state across frames.
The SDK does not infer rig geometry from flat artwork. Existing scenes keep their
original renderer, frame order and CPU encoding unless explicitly configured.
