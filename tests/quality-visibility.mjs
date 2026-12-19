import assert from 'node:assert/strict'
import {coverage} from '../sdk/quality/visibility.mjs'

const hand = Uint8Array.of(0, 255, 255, 0)
const door = Uint8ClampedArray.of(0, 255, 255, 255)
assert.deepEqual(coverage(hand, door), {
  ok: false, visible: 0, occluded: 1, targetArea: 2, visibleArea: 0, threshold: 0.5
})
const bag = Uint8Array.of(255, 255, 255, 255, 0)
const coat = Uint8Array.of(0, 0, 0, 255, 255)
assert.equal(coverage(bag, coat, 0.8).ok, false)
assert.deepEqual(coverage(bag, coat, 0.75), {
  ok: true, visible: 0.75, occluded: 0.25, targetArea: 4, visibleArea: 3, threshold: 0.75
})
const soft = coverage(Uint8ClampedArray.of(255, 128), Uint8Array.of(0, 128))
assert.equal(soft.visibleArea, (255 * 255 + 128 * 127) / (255 * 255))
assert.equal(soft.visible, (255 * 255 + 128 * 127) / (383 * 255))
assert.equal(soft.occluded, 128 * 128 / (383 * 255))
assert.equal(coverage(hand, new Uint8Array(4), 1).ok, true)
assert.equal(coverage(new Uint8Array(4), door, 0).ok, false)
assert.throws(() => coverage(hand, bag), RangeError)
assert.throws(() => coverage(hand, new Int8Array(4)), TypeError)
for (const t of [-1, 1.1, Infinity, NaN, '0.5']) assert.throws(() => coverage(hand, door, t), RangeError)
console.log('03 visibility: hand, door, bag, coat, soft alpha and invalid input')
