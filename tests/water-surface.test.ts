import test from 'node:test'
import assert from 'node:assert/strict'
import { cameraCover, cameraToSurface, FingerTracker, FINGERTIPS, WaterSurface } from '../src/water-surface.ts'
import { WaterSurface as ReferenceSurface } from './fixtures/water-surface-reference.ts'

test('mirrored camera coordinates match cover crop on wide and portrait displays', () => {
  const cover = cameraCover(1280, 720, 1440, 900)
  assert.ok(Math.abs(cover.x - .9) < 1e-10)
  assert.equal(cover.y, 1)
  assert.deepEqual(cameraToSurface({ x: .5, y: .5 }, cover), { x: .5, y: .5 })
  const mirrored = cameraToSurface({ x: .2, y: .4 }, cover)
  assert.ok(Math.abs(mirrored.x - 5 / 6) < 1e-10)
  assert.equal(mirrored.y, .4)
  const portrait = cameraCover(1280, 720, 390, 844)
  assert.equal(portrait.y, 1)
  assert.ok(cameraToSurface({ x: .1, y: .5 }, portrait).x > 1)
})

test('all ten fingertips keep their identity when MediaPipe changes hand order', () => {
  const tracker = new FingerTracker()
  const hand = (x: number) => Array.from({ length: 21 }, (_, index) => ({ x: x + index * .001, y: .3 + index * .01 }))
  const left = hand(.2), right = hand(.7)
  const first = tracker.update([left, right])
  assert.equal(first.length, 10)
  assert.equal(new Set(first.map(tip => tip.id)).size, 10)
  for (let index = 0; index < 5; index++) assert.equal(first[index].x, left[FINGERTIPS[index]].x)
  const reordered = tracker.update([hand(.71), hand(.21)])
  assert.deepEqual(reordered.slice(0, 5).map(tip => tip.id), first.slice(5).map(tip => tip.id))
  assert.deepEqual(reordered.slice(5).map(tip => tip.id), first.slice(0, 5).map(tip => tip.id))
  assert.equal(tracker.update([hand(.22)]).length, 5)
  assert.deepEqual(tracker.update([]), [])
  const reacquired = tracker.update([left])
  assert.ok(reacquired.every(tip => !first.some(previous => previous.id === tip.id)))
})

test('moving fingers disturb their whole path and waves spread, interfere, and decay', () => {
  const surface = new WaterSurface(1000, 600)
  const point = { x: .5, y: .5 }
  surface.disturb(point, point, 1)
  const center = Math.round(.5 * (surface.height - 1)) * surface.width + Math.round(.5 * (surface.width - 1))
  assert.ok(surface.heights[center] < -.2)
  const far = center + 25
  assert.equal(surface.heights[far], 0)
  let propagated = 0
  for (let i = 0; i < 100; i++) { surface.step(); propagated = Math.max(propagated, Math.abs(surface.heights[far])) }
  assert.ok(propagated > .01)
  const energy = () => surface.heights.reduce((sum, value) => sum + value * value, 0)
  const earlyEnergy = energy()
  for (let i = 0; i < 1400; i++) surface.step()
  assert.ok(energy() < earlyEnergy * .01)
  surface.clear()
  surface.disturb({ x: .2, y: .5 }, { x: .8, y: .5 }, .5)
  assert.ok(surface.heights[center] < -.1)
  surface.disturb({ x: .5, y: .2 }, { x: .5, y: .8 }, .5)
  for (let i = 0; i < 120; i++) surface.step()
  assert.ok(surface.heights.every(Number.isFinite))
  surface.clear()
  assert.ok(surface.heights.every(value => value === 0))
  for (let i = 0; i < 10; i++) surface.step()
  assert.ok(surface.heights.every(value => value === 0))
})

test('optimized waves preserve the original field under ten moving fingers and edge contacts', () => {
  for (const [width, height] of [[1440, 1050], [390, 844]]) {
    const reference = new ReferenceSurface(width, height), optimized = new WaterSurface(width, height)
    let maxDifference = 0
    for (let frame = 0; frame < 240; frame++) {
      if (frame % 4 === 0) for (let finger = 0; finger < 10; finger++) {
        const from = { x: .08 + finger * .09 + Math.sin((frame - 4) / 37) * .025, y: .3 + Math.cos((frame - 4 + finger) / 43) * .1 }
        const to = { x: .08 + finger * .09 + Math.sin(frame / 37) * .025, y: .3 + Math.cos((frame + finger) / 43) * .1 }
        reference.disturb(from, to, .4); optimized.disturb(from, to, .4)
      }
      if (frame === 80) {
        reference.disturb({ x: 0, y: 0 }, { x: 1, y: 1 }, .85)
        optimized.disturb({ x: 0, y: 0 }, { x: 1, y: 1 }, .85)
      }
      reference.step(); optimized.step()
      for (let i = 0; i < reference.heights.length; i++) maxDifference = Math.max(maxDifference, Math.abs(reference.heights[i] - optimized.heights[i]))
    }
    assert.ok(maxDifference < 1e-6, `Field difference ${maxDifference} for ${width}×${height}`)
  }
})

test('a flat or explicitly cleared surface needs no simulation or texture updates', () => {
  const surface = new WaterSurface(1440, 1050)
  const initial = surface.version
  for (let i = 0; i < 1200; i++) surface.step()
  assert.equal(surface.active, false)
  assert.equal(surface.version, initial)
  surface.disturb({ x: .5, y: .5 }, { x: .55, y: .55 }, .4)
  assert.equal(surface.active, true)
  assert.ok(surface.version > initial)
  surface.clear()
  const cleared = surface.version
  for (let i = 0; i < 1200; i++) surface.step()
  assert.equal(surface.active, false)
  assert.equal(surface.version, cleared)
  assert.ok(surface.heights.every(value => value === 0))
})
