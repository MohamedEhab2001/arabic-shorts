const isAlpha = mask => mask instanceof Uint8Array || mask instanceof Uint8ClampedArray

// Compare the isolated target with the combined alpha of everything in front
// of it. Both masks must sample the same pixels, one byte per pixel.
export function coverage(targetMask, frontMask, threshold = 0.5) {
  if (!isAlpha(targetMask) || !isAlpha(frontMask)) throw TypeError('Expected unsigned byte alpha masks')
  if (targetMask.length !== frontMask.length) throw RangeError('Mask sizes differ')
  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 1) {
    throw RangeError('Visibility threshold must be in [0, 1]')
  }
  // Retain the full alpha product until the final division, including soft edges.
  let target = 0, hidden = 0
  for (let i = 0; i < targetMask.length; i++) {
    target += targetMask[i]
    hidden += targetMask[i] * frontMask[i]
  }
  const total = target * 255, remaining = total - hidden
  const visible = total ? remaining / total : 0
  return {
    ok: total > 0 && visible >= threshold,
    visible,
    occluded: total ? hidden / total : 0,
    targetArea: target / 255,
    visibleArea: remaining / (255 * 255),
    threshold
  }
}
