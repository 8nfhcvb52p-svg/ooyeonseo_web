import test from 'node:test'
import assert from 'node:assert/strict'
import { FACE_OVAL, RubberFaceModel, rubberWarp } from '../src/rubber-face-model.ts'
import type { Landmark, MagicHand } from '../src/magic-world.ts'

const face = (): Landmark[] => {
  const points = Array.from({ length: 478 }, () => ({ x: 400, y: 300 }))
  FACE_OVAL.forEach((index, i) => { const a = i / FACE_OVAL.length * Math.PI * 2; points[index] = { x: 400 + Math.sin(a) * 130, y: 300 - Math.cos(a) * 170 } })
  return points
}
const hand = (x = 400, y = 300, pinch = true, id = 1): MagicHand => ({ x, y, pinch, id })
const setup = () => { const model = new RubberFaceModel(); model.setFace(face(), p => p); model.step(0); return model }
function tick(model: RubberFaceModel, seconds: number, hands: MagicHand[] = []) {
  for (let i = 0; i < seconds * 120; i++) { model.setFace(face(), p => p); model.setHands(hands); model.step(1 / 120) }
}

test('travelling rubber field pins its center and stays smooth without inverted cells on long pulls', () => {
  const anchor = { x: 0, y: 0 }, offset = { x: 450, y: 130 }, radius = 65
  const pin = rubberWarp(0, 0, anchor, offset, radius)
  assert.ok(Math.hypot(pin.x - offset.x, pin.y - offset.y) < .00001)
  for (let x = -180; x < 650; x += 10) for (let y = -160; y < 300; y += 10) {
    const p = rubberWarp(x, y, anchor, offset, radius), px = rubberWarp(x + .01, y, anchor, offset, radius), py = rubberWarp(x, y + .01, anchor, offset, radius)
    const jacobian = (px.x - p.x) * (py.y - p.y) - (px.y - p.y) * (py.x - p.x)
    assert.ok(jacobian > 0, `material folds at ${x},${y}`)
  }
  assert.ok(Math.hypot(...Object.values(rubberWarp(-500, -500, anchor, offset, radius))) > 700)
})

test('only a fresh pinch on the visible face starts a grab; the grabbed material tracks the hand', () => {
  const model = setup()
  model.setHands([hand(400, 300, false)]); model.step(.01); assert.equal(model.grabbed, false)
  model.setHands([hand(50, 50)]); model.setHands([hand()]); assert.equal(model.grabbed, false)
  model.setHands([hand(400, 300, false)]); model.setHands([hand()]); assert.equal(model.grabbed, true)
  tick(model, .15, [hand(600, 340)])
  assert.ok(Math.abs(model.positions[0] - 600) < .05); assert.ok(Math.abs(model.positions[1] - 340) < .05)
})

test('release overshoots elastically and converges to the undeformed face', () => {
  const model = setup(); model.setHands([hand()]); tick(model, .1, [hand(600, 300)])
  model.setHands([]); assert.equal(model.grabbed, false)
  let overshot = false
  for (let i = 0; i < 200; i++) { tick(model, 1 / 120); if (model.positions[0] < 399) overshot = true }
  assert.ok(overshot); assert.ok(model.stretch < .01)
  assert.deepEqual(model.positions, model.rest)
})

test('lost hands release within 250ms, a short face occlusion keeps its mask, and stale faces clear', () => {
  const model = setup(); model.setHands([hand()]); tick(model, .1, [hand(500, 300)])
  for (let i = 0; i < 7; i++) { model.setFace(null, p => p); model.step(.05) }
  assert.equal(model.grabbed, false); assert.equal(model.visible, true)
  for (let i = 0; i < 7; i++) model.step(.05)
  assert.equal(model.visible, false); assert.equal(model.stretch, 0)
})

test('a returning face can be grabbed again without a discontinuity', () => {
  const model = setup(); model.setHands([hand()]); tick(model, .1, [hand(530, 300)])
  tick(model, .05)
  const point = { x: model.positions[0], y: model.positions[1] }
  model.setHands([hand(point.x, point.y)]); assert.equal(model.grabbed, true)
  const before = model.positions.slice(); model.step(0)
  const difference = model.positions.reduce((max, value, i) => Math.max(max, Math.abs(value - before[i])), 0)
  assert.ok(difference < .01)
})

test('reset clears deformation and face identity', () => {
  const model = setup(); model.setHands([hand()]); tick(model, .1, [hand(550, 330)])
  model.reset(); assert.equal(model.visible, false); assert.equal(model.grabbed, false); assert.equal(model.stretch, 0)
  model.setFace(face(), p => p); model.step(0); assert.deepEqual(model.positions, model.rest)
})


test('reset requires an open hand before a held pinch may grab the face again', () => {
  const model = setup(); model.setHands([hand()]); assert.equal(model.grabbed, true)
  model.reset(); model.setFace(face(), p => p); model.step(0)
  model.setHands([hand()]); assert.equal(model.grabbed, false)
  model.setHands([hand(400, 300, false)]); model.setHands([hand()]); assert.equal(model.grabbed, true)
})
