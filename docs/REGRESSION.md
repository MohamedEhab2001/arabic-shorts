# Release checks

Keep each approved reference in a separate, versioned folder. Store PNGs as
actor/action/frame.png so failures identify the exact take and frame. Keep
customer images outside the engine. A reviewer name records an external review.
It is not authentication. Protect the reference and its index in source control.

    python -m tools.regression snapshot frames refs/v1
    python -m tools.regression check refs/v1 rerender reports/v1

This first check requires review. After a human reviews the frames, create a new
snapshot using --reviewer NAME. Do not automatically bless changed output.
The default comparison accepts at most three levels of premultiplied channel
variation per pixel. Use --tolerance 0 for bit-exact checks. Output contains an
HTML dashboard, a JSON verdict and marked images. Use a fresh output directory
for each build. Exit codes 0, 1 and 2 mean pass, failure and review (also CLI
usage errors), respectively. Require exit code zero on the release job.
Unexpected, missing, resized, altered and unreadable frames block approval.

Use exercise(model) from sdk/quality/stress.mjs on each resolved character.
Store each returned object as JSON and supply --rig PATH once per report to
check. The default 14 actions each sample 80 times, including both endpoints.
These checks cover joint geometry. For per-shot collision and occlusion checks
also run the shot renderer in strict mode. Pixel checks require a fresh render
from the same camera, art revision and renderer. Intentional art changes need
review. CPU measurements are available with python -m tools.benchmark_frames
IMAGE --width 1920 --frames 120. Resident memory samples use Linux procfs.
