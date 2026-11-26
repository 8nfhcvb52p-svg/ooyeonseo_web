import test from 'node:test'
import assert from 'node:assert/strict'
import { MagicWorld, PinchTracker, cameraPoint, faceHatPose } from '../src/magic-world.ts'
import type { Landmark, MagicHand } from '../src/magic-world.ts'

const head = { x: 500, y: 300, width: 200, angle: 0 }
const hand = (x = 500, y = 300, pinch = true, id = 1): MagicHand => ({ x, y, pinch, id })
function tick(world: MagicWorld, seconds: number, hands = world.hands) {
  for (let i = 0; i < Math.round(seconds * 120); i++) { world.setHands(hands); world.step(1 / 120) }
}
function setup(random = () => 0) { const world = new MagicWorld(1000, 700, random); world.setFace(head); return world }
function remove(world: MagicWorld) {
  world.setHands([hand()]); assert.equal(world.grab?.target, 'hat')
  for (let i = 0; i < 40 && world.hatMode !== 'removed'; i++) {
    world.setFace(head); tick(world, 1 / 120, [hand(750, 300)])
  }
  assert.equal(world.hatMode, 'removed')
  world.setHands([])
}
function reveal(world: MagicWorld) { remove(world); tick(world, 1.5, []); assert.equal(world.prize.phase, 'ready') }

test('hat pose uses mirrored cover coordinates, eye roll, forehead position and face size', () => {
  assert.deepEqual(cameraPoint({ x: .75, y: .5 }, 1000, 500, 1000, 500), { x: 250, y: 250 })
  assert.deepEqual(cameraPoint({ x: .5, y: .5 }, 300, 600, 1200, 600), { x: 150, y: 300 })
  const face: Landmark[] = Array.from({ length: 478 }, () => ({ x: .5, y: .5 }))
  face[33] = { x: .6, y: .4 }; face[263] = { x: .4, y: .5 }
  face[234] = { x: .65, y: .5 }; face[454] = { x: .35, y: .5 }
  face[10] = { x: .5, y: .3 }; face[152] = { x: .5, y: .7 }
  const project = (p: { x: number; y: number }) => cameraPoint(p, 1000, 500, 1000, 500)
  const pose = faceHatPose(face, project)!
  assert.ok(pose.angle > 0); assert.ok(pose.width > 440); assert.ok(pose.y < 150)
  assert.equal(faceHatPose([], project), null)
})

test('face motion, tilt and distance are smoothed; face loss hides the worn hat', () => {
  const world = setup(), target = { x: 600, y: 350, width: 300, angle: .4 }
  world.setFace(target); tick(world, 1 / 120)
  assert.ok(world.hat.x > 500 && world.hat.x < 550)
  assert.ok(world.hat.width > 200 && world.hat.width < 250)
  assert.ok(world.hat.angle > 0 && world.hat.angle < .1)
  for (let i = 0; i < 120; i++) { world.setFace(target); tick(world, 1 / 120) }
  assert.ok(Math.abs(world.hat.x - target.x) < .01)
  assert.ok(Math.abs(world.hat.angle - target.angle) < .01)
  tick(world, .4); assert.equal(world.hatVisible, false)
  world.setFace(target); assert.equal(world.hatVisible, true)
})

test('proximity and moving an already closed pinch onto the hat never grab it', () => {
  const world = setup()
  tick(world, .1, [hand(500, 300, false)]); assert.equal(world.grab, null)
  tick(world, .1, [hand(900, 300)]); assert.equal(world.grab, null)
  tick(world, .1, [hand()]); assert.equal(world.grab, null)
  world.setHands([hand(500, 300, false)]); world.setHands([hand()])
  assert.equal(world.grab?.target, 'hat'); assert.equal(world.hatMode, 'detached')
})

test('only the grabbing hand moves the hat; releasing freezes it and creates no duplicate', () => {
  const world = setup(); world.setHands([hand()])
  tick(world, .1, [hand(550, 280), hand(800, 500, true, 2)])
  assert.ok(world.hat.x > 540 && world.hat.x < 550)
  const pose = { ...world.hat }
  world.setHands([hand(900, 500, false)])
  world.setFace({ ...head, x: 250 }); tick(world, .2, [hand(900, 500, false)])
  assert.deepEqual(world.hat, pose); assert.equal(world.grab, null)
  assert.equal(world.hatMode, 'detached'); assert.equal(world.prize.phase, 'hidden')
})

test('removal needs sufficient upward or sideways distance; 300ms pause precedes emergence', () => {
  const world = setup(); world.setHands([hand()])
  for (let i = 0; i < 24; i++) { world.setFace(head); tick(world, 1 / 120, [hand(500, 500)]) }
  assert.equal(world.hatMode, 'detached', 'downward movement does not complete removal')
  world.setHands([])
  const other = setup(); remove(other)
  tick(other, .275, []); assert.equal(other.prize.phase, 'waiting')
  tick(other, .05, []); assert.equal(other.prize.phase, 'emerging')
  assert.equal(other.hatMode, 'removed'); assert.equal(other.hatVisible, true)
  other.setFace({ ...head, x: 100 }); tick(other, .1, [])
  assert.equal(other.hat.x > 600, true, 'removed hat is independent of the face')
})

test('random boundary gives equal flower/dove intervals; reveal follows the moving hat until ready', () => {
  for (const [value, expected] of [[0, 'flower'], [.49999, 'flower'], [.5, 'dove'], [.99999, 'dove']] as const) {
    let calls = 0
    const world = setup(() => { calls++; return value }); remove(world)
    tick(world, .5, []); assert.equal(world.prize.kind, expected)
    assert.equal(world.prize.phase, 'emerging'); assert.notEqual(world.hitTest(world.prize), 'prize')
    world.setHands([hand(world.hat.x, world.hat.y)])
    tick(world, .15, [hand(world.hat.x - 80, world.hat.y + 100)])
    assert.ok(Math.abs(world.prize.x - world.hat.x) < 1)
    tick(world, 1, []); assert.equal(world.prize.phase, 'ready'); assert.equal(calls, 1)
    const position = { x: world.prize.x, y: world.prize.y }
    world.setHands([hand(world.hat.x, world.hat.y)])
    tick(world, .2, [hand(world.hat.x - 150, world.hat.y + 100)])
    assert.deepEqual({ x: world.prize.x, y: world.prize.y }, position, 'fully emerged prize floats independently')
  }
})

test('a hand briefly occluding the face does not prevent completing hat removal', () => {
  const world = setup(); world.setHands([hand()]); world.setFace(null)
  tick(world, .2, [hand(750, 300)])
  assert.equal(world.hatMode, 'removed')
  assert.equal(world.faceVisible, false)
  assert.equal(world.hatVisible, true)
})

test('flower can be pinched, smoothly moved with tilt, released and grabbed again', () => {
  const world = setup(); reveal(world)
  const start = { ...world.prize }
  world.setHands([hand(start.x, start.y, false)]); tick(world, .1, [hand(start.x + 10, start.y, false)])
  assert.equal(world.prize.x, start.x)
  world.setHands([hand(start.x, start.y)])
  tick(world, .1, [hand(start.x - 160, start.y + 150)])
  assert.ok(world.prize.x < start.x - 100); assert.ok(world.prize.angle < 0)
  world.setHands([]); const released = { ...world.prize }; tick(world, .5, [hand(100, 100, false)])
  assert.deepEqual(world.prize, released)
  world.setHands([hand(released.x, released.y)])
  assert.equal(world.grab?.target, 'prize')
  tick(world, .2, [hand(released.x - 120, released.y)])
  assert.ok(world.prize.x < released.x - 100); assert.equal(world.prize.phase, 'ready')
})

test('dove needs one continuous second; releasing or losing tracking resets the timer', () => {
  const world = setup(() => .8); reveal(world)
  const point = { ...world.prize }
  world.setHands([hand(point.x, point.y)])
  tick(world, .8); assert.equal(world.prize.phase, 'ready')
  world.setHands([]); tick(world, .3, []); assert.equal(world.prize.phase, 'ready'); assert.equal(world.holdProgress, 0)
  world.setHands([hand(point.x, point.y)]); tick(world, .7)
  assert.equal(world.prize.phase, 'ready'); assert.ok(world.holdProgress < .72)
  for (let i = 0; i < 30; i++) world.step(1 / 120)
  assert.equal(world.grab, null, 'stale tracking releases the dove')
  assert.equal(world.prize.phase, 'ready')
  world.setHands([hand(world.prize.x, world.prize.y)]); tick(world, .975)
  assert.equal(world.prize.phase, 'ready'); tick(world, .05)
  assert.equal(world.prize.phase, 'flying'); assert.equal(world.grab, null)
  world.setHands([]); world.setHands([hand(world.prize.x, world.prize.y)])
  assert.equal(world.grab, null, 'flying dove cannot be grabbed again')
  const first = { ...world.prize }; tick(world, .3, [])
  assert.ok(world.prize.y < first.y); assert.ok(world.prize.scale < first.scale)
  tick(world, 4, []); assert.equal(world.prize.phase, 'gone')
})

function landmarks(center = .5, gap = .15): Landmark[] {
  const points = Array.from({ length: 21 }, () => ({ x: center, y: .6, z: 0 }))
  points[0].y = .8; points[9].y = .6; points[5].x -= .07; points[17].x += .07
  points[4] = { x: center - gap / 2, y: .5, z: 0 }; points[8] = { x: center + gap / 2, y: .5, z: 0 }
  return points
}

test('pinch detection has distance-relative thresholds and hysteresis; hand IDs survive reordering', () => {
  const tracker = new PinchTracker(), project = (p: { x: number; y: number }) => p
  const a = tracker.update([landmarks(.3, .04), landmarks(.7, .15)], project, 1)
  assert.equal(a[0].pinch, true); assert.equal(a[1].pinch, false)
  const b = tracker.update([landmarks(.7, .15), landmarks(.3, .075)], project, 1)
  assert.equal(b[1].id, a[0].id); assert.equal(b[0].id, a[1].id); assert.equal(b[1].pinch, true)
  assert.equal(tracker.update([landmarks(.3, .12)], project, 1)[0].pinch, false)
  assert.deepEqual(tracker.update([], project, 1), [])
})
