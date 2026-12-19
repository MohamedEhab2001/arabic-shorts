import assert from 'node:assert/strict'
import {mkdtempSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {verifyFrame} from '../engine/capture.js'
import {openCache} from '../engine/frame-cache.js'

// A one-byte variance counts as a disagreement, including on a late retry.
let calls = 0
const draw = samples => async index => {
  calls++
  return Buffer.from([32, 128, samples[index]])
}
assert.deepEqual(await verifyFrame(draw([3, 3]), .5), Buffer.from([32, 128, 3]))
assert.equal(calls, 2)
calls = 0
assert.deepEqual(await verifyFrame(draw([2, 3, 4, 3]), .75), Buffer.from([32, 128, 3]))
assert.equal(calls, 4)
calls = 0
await assert.rejects(verifyFrame(draw([0, 1, 2, 3, 4, 5, 6]), 1.25), /1.25s after 7/)
assert.equal(calls, 7)
await assert.rejects(verifyFrame(async () => Buffer.alloc(0), .5), /Invalid capture/)
await assert.rejects(verifyFrame(async () => { throw Error('missing asset') }, .3), /missing asset/)

const folder = mkdtempSync(join(tmpdir(), 'capture-check-'))
try {
  const timeline = {style:'simulation', scenes:[{start:0, end:1}]}
  const normal = openCache(folder, timeline, {fps:30})
  await normal.frame(.5, async () => Buffer.from('unverified'))
  const checked = openCache(folder, timeline, {fps:30, verified:true})
  await assert.rejects(checked.frame(.5, t => verifyFrame(draw([0,1,2,3,4,5,6]),t)), /reproduce/)
  const voted = await checked.frame(.5, t => verifyFrame(draw([1,2,2]),t))
  assert.deepEqual(voted, Buffer.from([32,128,2]))
  assert.deepEqual(await checked.frame(.5, () => assert.fail('expected cache hit')), voted)
  assert.deepEqual([checked.stats.misses, checked.stats.hits], [2,1])
} finally {
  rmSync(folder, {recursive:true, force:true})
}
console.log('08 independent byte agreement, bounded failure and cache separation')
