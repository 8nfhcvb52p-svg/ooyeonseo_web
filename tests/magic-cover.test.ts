import test from 'node:test'
import assert from 'node:assert/strict'
import { PalmCoverReset, palmCoversView } from '../src/magic-cover.ts'
import { openPalm } from './fixtures/magic-palm.ts'

test('nearby open palms cover the viewport in mirrored and portrait camera crops', () => {
  assert.equal(palmCoversView([openPalm()]), true)
  assert.equal(palmCoversView([openPalm()], point => ({ x: 1 - point.x, y: point.y }), 9 / 16), true)
  assert.equal(palmCoversView([openPalm()], point => ({ x: .5 + (point.x - .5) * 2.3, y: point.y }), 4 / 3), true)
  const rotated = openPalm().map(p => ({ x: 1 - p.y, y: p.x }))
  assert.equal(palmCoversView([rotated]), true)
})

test('small, peripheral, pinching, folded and incomplete hands do not cover the camera', () => {
  assert.equal(palmCoversView([openPalm().map(p => ({ x: .5 + (p.x - .5) * .35, y: .5 + (p.y - .5) * .35 }))]), false)
  assert.equal(palmCoversView([openPalm().map(p => ({ x: p.x + .8, y: p.y }))]), false)
  const pinch = openPalm(); pinch[4] = { ...pinch[8] }
  assert.equal(palmCoversView([pinch]), false)
  const folded = openPalm()
  for (const [tip, pip] of [[8, 6], [12, 10], [16, 14], [20, 18]]) folded[tip] = { ...folded[pip] }
  assert.equal(palmCoversView([folded]), false)
  assert.equal(palmCoversView([openPalm().slice(0, 10)]), false)
  assert.equal(palmCoversView([]), false)
  const invalid = openPalm(); invalid[0].x = NaN
  assert.equal(palmCoversView([invalid]), false)
})

test('cover approach is recognized while the entire close hand is still visible to the model', () => {
  const hand = openPalm()
  const positions: Record<number, [number, number]> = {
    0: [.5, .95], 1: [.27, .77], 4: [.16, .55],
    5: [.33, .5], 6: [.32, .32], 8: [.30, .12],
    9: [.45, .43], 10: [.45, .23], 12: [.45, .02],
    13: [.56, .46], 14: [.57, .27], 16: [.59, .07],
    17: [.67, .55], 18: [.69, .38], 20: [.72, .2],
  }
  for (const [index, [x, y]] of Object.entries(positions)) hand[Number(index)] = { x, y }
  assert.equal(palmCoversView([hand], p => p, 9 / 16), true)
})

test('face loss or normal hands alone never trigger a restart', () => {
  const gesture = new PalmCoverReset()
  for (let now = 0; now < 3000; now += 40) assert.equal(gesture.update(false, now > 1500, now), false)
  assert.equal(gesture.phase, 'idle')
})

test('cover must be held, and restarts only once after the palm is removed and the face returns', () => {
  const gesture = new PalmCoverReset()
  assert.equal(gesture.update(true, true, 0), false)
  assert.equal(gesture.phase, 'covering')
  for (let now = 40; now <= 400; now += 40) assert.equal(gesture.update(true, true, now), false)
  assert.equal(gesture.phase, 'covered')
  assert.equal(gesture.update(false, true, 440), false)
  assert.equal(gesture.phase, 'uncovering')
  assert.equal(gesture.update(false, true, 680), false)
  assert.equal(gesture.update(false, true, 720), true)
  for (let now = 760; now < 3000; now += 40) assert.equal(gesture.update(false, true, now), false)
})

test('fully covering the lens can lose both models; tracking loss while covered does not reset', () => {
  const gesture = new PalmCoverReset()
  gesture.update(true, true, 0); gesture.update(true, false, 40)
  for (let now = 80; now <= 1600; now += 40) assert.equal(gesture.update(false, false, now), false)
  assert.equal(gesture.phase, 'covered')
  gesture.update(false, true, 1640)
  assert.equal(gesture.update(false, true, 1920), true)
})

test('a quick wave cancels; recovers from dropped frames without counting them as uncovering', () => {
  const gesture = new PalmCoverReset()
  gesture.update(true, true, 0); gesture.update(true, true, 40)
  gesture.update(false, true, 80)
  assert.equal(gesture.phase, 'idle')
  gesture.update(true, true, 120); gesture.update(true, true, 1000)
  assert.equal(gesture.phase, 'covering', 'a long inference gap cannot complete the cover hold')
  for (let now = 1040; now <= 1280; now += 40) gesture.update(true, true, now)
  assert.equal(gesture.phase, 'covered')
  assert.equal(gesture.update(false, true, 3000), false)
  assert.equal(gesture.phase, 'uncovering')
  assert.equal(gesture.update(false, true, 4000), false)
  assert.equal(gesture.phase, 'idle', 'a gap in clear frames cancels release confirmation')
})

test('covering again during release cancels the release; cooldown prevents immediate duplicate resets', () => {
  const gesture = new PalmCoverReset()
  for (let now = 0; now <= 240; now += 40) gesture.update(true, true, now)
  gesture.update(false, true, 280); gesture.update(true, true, 480)
  assert.equal(gesture.phase, 'covered')
  gesture.update(false, true, 520)
  assert.equal(gesture.update(false, true, 800), true)
  for (let now = 840; now < 2000; now += 40) assert.equal(gesture.update(true, true, now), false)
  assert.equal(gesture.phase, 'idle')
  for (let now = 2000; now <= 2280; now += 40) gesture.update(true, true, now)
  gesture.update(false, true, 2320)
  assert.equal(gesture.update(false, true, 2600), true)
  gesture.clear(); assert.equal(gesture.phase, 'idle')
})
