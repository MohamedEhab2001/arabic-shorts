// Straight-alpha, display-referred sRGB. Convert to linear light before
// averaging samples, dividing by albedo or computing D65 tristimulus values.
const toLinear = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4
const linear = Float64Array.from({length:256}, (_, i) => toLinear(i / 255))
const delta = 6 / 29
const f = t => t > delta ** 3 ? Math.cbrt(t) : t / (3 * delta ** 2) + 4 / 29

function labFromLinear([r,g,b]){
  const x = f((.4124564*r + .3575761*g + .1804375*b) / .95047)
  const y = f(.2126729*r + .7151522*g + .0721750*b)
  const z = f((.0193339*r + .1191920*g + .9503041*b) / 1.08883)
  return [116*y-16, 500*(x-y), 200*(y-z)]
}

function triple(v){
  if(v?.length !== 3 || ![v[0],v[1],v[2]].every(Number.isFinite))
    throw TypeError('Expected three finite components')
  return [v[0],v[1],v[2]]
}

function rgb(v){
  return triple(v).map(c => {
    if(c < 0 || c > 255)throw RangeError('sRGB components must be in 0..255')
    return toLinear(c / 255)
  })
}

export function labD65(srgb){
  return labFromLinear(rgb(srgb))
}

export function deltaE76(first, second){
  const [l,a,b] = triple(first), [m,u,v] = triple(second)
  return Math.hypot(l-m, a-u, b-v)
}

const bytes = v => v instanceof Uint8Array || v instanceof Uint8ClampedArray

function rgba(image, width, height){
  if(!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1 ||
    image?.width !== width || image.height !== height || !bytes(image.data) ||
    image.data.length !== 4 * width * height)throw TypeError('Expected aligned 8-bit RGBA image')
  return image.data
}

// Select separate patches on the actor and a neighboring neutral surface.
// A byte mask is binary. An RGBA mask uses its alpha as fractional coverage.
// Count effective opaque pixels so a fringe alone cannot pass the sample gate.
function sample({image, mask, albedo}){
  const {width, height} = image
  const data = rgba(image, width, height)
  const binary = bytes(mask)
  if(binary && mask.length !== width * height)throw TypeError('Mask size mismatch')
  const weights = binary ? mask : rgba(mask, width, height)
  const color = albedo != null && (Array.isArray(albedo) || ArrayBuffer.isView(albedo)) ? rgb(albedo) : null
  const unlit = albedo != null && !color ? rgba(albedo, width, height) : null
  const raw = [0,0,0], corrected = [0,0,0]
  let count = 0, coverage = 0, dark = 0, x = 0, y = 0
  for(let i=0; i<width*height; i++){
    const j = 4*i
    const weight = binary ? Number(weights[i] !== 0) : weights[j+3]/255
    const alpha = weight * Math.min(data[j+3], unlit ? unlit[j+3] : 255) / 255
    if(!alpha)continue
    const base = unlit ? [linear[unlit[j]],linear[unlit[j+1]],linear[unlit[j+2]]] : color
    // Near-black reflectance cannot support an illuminant estimate.
    if(base && base.some(c => c < .001)){ dark++; continue }
    for(let c=0; c<3; c++){
      const light = linear[data[j+c]] * alpha
      raw[c] += light
      // Project both materials onto the same 18% gray reference. Retain
      // extended values so highlights cannot pass by clipping to white.
      corrected[c] += base ? .18 * light / base[c] : light
    }
    count++
    coverage += alpha
    x += (i % width + .5) * alpha
    y += (Math.floor(i / width) + .5) * alpha
  }
  const average = sum => coverage ? labFromLinear(sum.map(value => value/coverage)) : null
  return {count, coverage, dark, lab:average(corrected), rawLab:average(raw),
    center:coverage ? [x/coverage,y/coverage] : null}
}

export function matchLighting(actorPatch, surfacePatch, {minSamples=24, maxDistancePx}={}){
  if(!Number.isSafeInteger(minSamples) || minSamples < 1)throw RangeError('Invalid minimum sample count')
  const normalized = actorPatch.albedo != null
  if(normalized !== (surfacePatch.albedo != null))throw TypeError('Both patches require albedo for normalization')
  if(maxDistancePx != null && (!Number.isFinite(maxDistancePx) || maxDistancePx < 0 ||
     actorPatch.image.width !== surfacePatch.image.width || actorPatch.image.height !== surfacePatch.image.height))
    throw RangeError('Distance checks require a common frame and a nonnegative radius')
  const actor = sample(actorPatch), surface = sample(surfacePatch)
  const enough = actor.coverage >= minSamples && surface.coverage >= minSamples
  const distancePx = maxDistancePx != null && enough
    ? Math.hypot(actor.center[0]-surface.center[0], actor.center[1]-surface.center[1]) : null
  const deltaE = enough ? deltaE76(actor.lab, surface.lab) : null
  const rawDeltaE = enough ? deltaE76(actor.rawLab, surface.rawLab) : null
  const reason = !enough ? 'insufficient samples' :
    distancePx !== null && distancePx > maxDistancePx ? 'surface too far' :
    deltaE >= 10 ? 'lighting drift' : null
  return {passed:reason === null, reason, deltaE, rawDeltaE, normalized, distancePx, actor, surface}
}

export function assertMatch(actor, surface, options){
  const report = matchLighting(actor, surface, options)
  if(!report.passed)throw Error(report.reason + (report.deltaE === null ? '' : ' (Delta E76 ' + report.deltaE + ')'))
  return report
}

// Evaluate each actor separately. Never average away a failed pair.
export function matchPairs(pairs, options){
  if(!Array.isArray(pairs) || !pairs.length)throw TypeError('Expected matched pairs')
  const samples = pairs.map(({id, actor, surface}) => {
    if(typeof id !== 'string' || !id.trim())throw TypeError('Missing actor ID')
    return {id, ...matchLighting(actor, surface, options)}
  })
  return {passed:samples.every(p => p.passed), samples}
}
