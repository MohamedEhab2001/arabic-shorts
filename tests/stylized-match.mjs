import assert from 'node:assert/strict'
import {labD65, deltaE76, matchLighting, assertMatch, matchPairs} from '../sdk/lighting/match.mjs'

function near(a,b,epsilon=1e-4){
  assert.ok(Math.abs(a-b) < epsilon, a + ' differs from ' + b)
}
// sRGB primaries, D65 2° reference white and both branches of the transfer curve.
for(const [rgb, expected] of [
  [[0,0,0],[0,0,0]], [[255,255,255],[100,0,0]],
  [[255,0,0],[53.24079,80.09246,67.2032]],
  [[0,255,0],[87.73472,-86.18272,83.17932]],
  [[0,0,255],[32.29701,79.18752,-107.86016]],
  [[10,10,10],[2.74175,0,0]], [[128,128,128],[53.58502,0,0]]
])labD65(rgb).forEach((v,i) => near(v,expected[i]))
assert.equal(deltaE76([25,4,-4],[25,10,4]),10)
assert.throws(() => labD65([260,0,0]))
assert.throws(() => deltaE76([0,0,0],[NaN,1,1]))

function patch(color, opacity=255){
  const data = new Uint8ClampedArray(8*8*4)
  for(let j=0; j<data.length; j+=4)data.set([...color,opacity],j)
  return {image:{width:8,height:8,data}, mask:new Uint8Array(64).fill(1)}
}
const gray = level => patch([level,level,level])
const actor = gray(100), surface = gray(124), shifted = gray(125)
assert.ok(assertMatch(actor,surface).deltaE < 10)
assert.ok(matchLighting(actor,shifted).deltaE > 10)
assert.throws(() => assertMatch(actor,shifted), /drift/)
assert.equal(matchPairs([
  {id:'left',actor,surface:actor},
  {id:'right',actor,surface:shifted}
]).passed, false)
assert.throws(() => matchPairs([]))

// A full-alpha but masked red background, transparent outliers, half coverage.
const isolated = gray(100)
isolated.mask.fill(0,32)
for(let i=32; i<64; i++)isolated.image.data.set([255,0,0,255],4*i)
isolated.image.data.set([0,255,0,0],0)
const result = assertMatch(isolated,actor)
assert.equal(result.actor.count,31)
near(result.deltaE,0)
const fringe = patch([100,100,100],16)
assert.equal(matchLighting(fringe,actor).deltaE,null)
assert.throws(() => assertMatch(fringe,actor), /insufficient/)
assert.throws(() => assertMatch({ ...actor, mask:new Uint8Array(2) },surface))
assert.throws(() => assertMatch(actor, surface, {minSamples:0}))
const upper = {...actor, mask:gray(0).image}
upper.mask.data.fill(0,4*32)
const lower = gray(100)
lower.mask.fill(0,0,32)
near(assertMatch(upper,lower,{maxDistancePx:4}).distancePx,4)
assert.throws(() => assertMatch(upper,lower,{maxDistancePx:3}), /too far/)

// The mean of black and white is 50% linear light, not middle sRGB.
const split = gray(255)
for(let i=0; i<32; i++)split.image.data.set([0,0,0,255],4*i)
near(matchLighting(split,actor).actor.lab[0],76.06926)

// Different unlit pigments under the same illumination should match after
// paired linear-light normalization, while the raw error remains observable.
const dyed = patch([174,109,52]), stone = gray(147)
dyed.albedo = [174,109,52]
stone.albedo = gray(147).image
const normalized = assertMatch(dyed,stone)
near(normalized.deltaE,0)
assert.ok(normalized.rawDeltaE > 10)
near(normalized.surface.lab[0],49.49611)
assert.throws(() => assertMatch(dyed,surface), /Both patches/)
assert.throws(() => assertMatch({...dyed,albedo:[0,20,20]},stone), /insufficient/)
assert.throws(() => assertMatch({...dyed,image:gray(200).image},stone), /drift/)
console.log('07 D65 Lab, exact Delta E76, mask coverage, proximity, paired albedo and per-actor drift')
