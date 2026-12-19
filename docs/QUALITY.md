# Shot quality checks

Use the same actor measurements, action clock, camera basis and object pivots as the final shot. Keep reference artwork and signatures in the project.

## Before rendering

```sh
python3 shorts.py make shot.json --backend blender --quality-check --output film.mp4
node tools/shot/quality.mjs resolved.json report.json
```

The first command requests preflight for Blender delivery. The second audits an already resolved manifest on CPU without Blender. Use new output paths. Both sample the authored timeline and fail on a critical issue. Read the JSON report for zero-based frame numbers, actor IDs, measured values and limits. A successful report covers only the sampled geometry and authored checks. It cannot certify every pixel of a custom painter.

## In a custom renderer

```js
import {qualityGate,requirePass} from './sdk/quality/gate.mjs'
const gate=qualityGate({frames:frameCount})
for(let i=0;i<frameCount;i++){
  const {tracks,cut}=sampleShot(i)
  gate.frame(i,tracks,{cut})
}
const report=gate.report()
saveReport(report)
requirePass(report)
```

Each track has a stable unique string `id`, a `model` and a solved `pose`. Supply an empty array for an empty frame. Start at zero and advance exactly one frame per call. Mark a cut on a camera change or coordinate basis reset. Record the report before calling requirePass. Incomplete runs and critical findings block delivery. Ambiguous near-tangencies require review.

* The anatomy check inspects arms, knees, leg lengths, wrists, finger segments and bound grips. Use `limits` to set kneeLimit and elbowLimit in degrees. Set direction to +1 or -1 in camera X for a retreatLimit expressed in upper arm lengths. Set shot-specific limits for stairs and handoffs.
* Add named `volumes` of the form `{a:[x,y,z],b:[x,y,z],r}` in the same space as the solved joints. A pair such as `{a:'1/shoulder',b:'parcel',pad:2}` in `pairs` checks a linearly interpolated sweep. A calibrated `allow` handles intentional contact. Only declare pairs that must remain separate. The manifest adapter checks the shoulders against dimensioned held loads. Custom layers need their own geometry.
* A `visibility` entry contains `id`, `target`, `front` and a minimum visible fraction `threshold`. Provide one byte of alpha per pixel for the isolated target and for all occluding layers, with identical crops. An empty target fails. A painter must supply the masks to test pixel visibility.
* Use `reference` and `compareReference` from sdk/quality/reference.mjs with signatures from a fixed camera and palette. Forward their returned findings or other named checks through the track's `issues` array. Reapprove reference images explicitly after an intentional design change.

## Repeatable capture

Use `--verify-frames` on engine/capture.js or set `SHORTS_VERIFY_FRAMES=1` for render jobs routed through that capture module. Two independent page contexts have to agree on the captured bytes. The verifier retries up to seven observations and keeps verified caches separate. This adds compute time. Use sdk/quality/replay.mjs with a fresh render callback, a pixel digest and explicit attempt limits for other canvas hosts. Byte agreement does not replace motion review.

Run `node tests/quality.mjs`, `npm test` and `npm run test:render` from a source checkout. Include the same camera, source time and crop on both sides of comparison clips. Review stills, sequential playback, reverse seeks and isolated hands at native resolution.
