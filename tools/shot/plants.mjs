import {pose} from '../../sdk/kinematics/integrity.mjs'

// Bake one continuous clip in temporal order. Corrections are in world units,
// so a camera pan has no effect and samples can subsequently be read in any order.
export function plantTrack(model, samples) {
  const tolerance = (model.thigh + model.shin) * .001
  let previous = new Map()
  let correction = 0
  return samples.map(({action, x, scale}) => {
    if (!Number.isFinite(x) || !Number.isFinite(scale) || scale <= 0) {
      throw new RangeError('Expected a finite root and positive scale')
    }
    const p = pose(model, action)
    const root = x + (action.shift ?? 0) * p.dir.c * scale
    const current = new Map()
    let delta = 0, count = 0
    for (const {side, leg, foot} of p.limbs) {
      if (!foot.plant || foot.lift >= tolerance) continue
      const ankle = root + leg.tip[0] * scale
      current.set(side, ankle)
      if (previous.has(side)) {
        delta += previous.get(side) - ankle
        count++
      }
    }
    // Average simultaneous contacts. In flight carry the existing correction
    // forward and allow each new footfall to establish its own anchor.
    if (count) correction += delta / count
    previous = current
    return x + correction
  })
}
