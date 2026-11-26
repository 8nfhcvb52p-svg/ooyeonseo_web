import test from 'node:test'
import assert from 'node:assert/strict'
import { HumanCollider, SnowWorld } from '../src/snow-physics.ts'
import { BreathFog, mouthFromLandmarks } from '../src/snow-fog.ts'

function mask(solid: (x: number, y: number) => boolean) {
  const width = 160, height = 120, data = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data[y * width + x] = solid(x / (width - 1), y / (height - 1)) ? 255 : 0
  return { width, height, data }
}

test('HumanSeg collision follows mirrored silhouettes and preserves background gaps', () => {
  const collider = new HumanCollider(640, 480)
  collider.update(mask((x, y) => x > .6 && y > .3), { x: 1, y: 1 })
  assert.equal(collider.active, true)
  assert.ok(collider.sample(120, 300) < 0)
  assert.ok(collider.sample(520, 300) > 0)
  collider.update(mask((x, y) => y > .4 && !(x > .4 && x < .6 && y > .6 && y < .8)), { x: 1, y: 1 })
  assert.ok(collider.sample(320, 330) > 0, 'air between arms stays open')
  assert.ok(collider.sample(160, 330) < 0)
  const normal = collider.normal(160, 190)
  assert.ok(normal.y < -.9)
  collider.clear()
  assert.equal(collider.active, false)
  assert.ok(collider.sample(160, 330) > 1000)
})

test('clouds drift and emit only after index contact enters, with a finite snowfall', () => {
  const world = new SnowWorld(800, 600, () => .5)
  const cloud = world.clouds[2], firstX = cloud.x
  world.step(1 / 120)
  assert.notEqual(cloud.x, firstX)
  assert.equal(world.particles.length, 0)
  assert.equal(world.touch(1, cloud), true)
  for (let i = 0; i < 180; i++) { world.touch(1, cloud); world.step(1 / 120) }
  assert.equal(world.pokes, 1)
  assert.ok(world.particles.length > 30)
  world.release(1)
  assert.equal(world.touch(1, cloud), true)
  assert.equal(world.pokes, 2)
  for (let i = 0; i < 1500; i++) world.step(1 / 120)
  assert.ok(cloud.until < world.time)
  world.clear()
  assert.equal(world.particles.length, 0)
  assert.equal(world.snowing, false)
})

test('gravity lands snow on a body, friction holds it, and removing support releases it', () => {
  const world = new SnowWorld(640, 480, () => .5)
  world.collider.update(mask((x, y) => x > .15 && x < .85 && y > .55), { x: 1, y: 1 })
  const flake = world.spawn(320, 140, 3)!
  for (let i = 0; i < 600; i++) world.step(1 / 120)
  assert.equal(flake.supported, true)
  assert.ok(Math.abs(world.collider.sample(flake.x, flake.y) - flake.radius) < .01)
  assert.ok(Math.abs(flake.vx) < .1 && Math.abs(flake.vy) < .1)
  const restingY = flake.y
  world.collider.clear()
  for (let i = 0; i < 120; i++) world.step(1 / 120)
  assert.equal(flake.supported, false)
  assert.ok(flake.y > restingY + 20)
})

test('snow slides down a steep contour and builds multiple layers on a flat shoulder', () => {
  const slope = new SnowWorld(400, 400, () => .5)
  slope.collider.update(mask((x, y) => y > .05 + 1.1 * x), { x: 1, y: 1 })
  const flake = slope.spawn(260, 130, 3)!
  for (let i = 0; i < 600; i++) slope.step(1 / 120)
  assert.ok(flake.x < 220, `flake should slide, x=${flake.x}`)
  let seed = 7
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 }
  const pile = new SnowWorld(400, 400, random)
  pile.collider.update(mask((x, y) => x > .1 && x < .9 && y > .6), { x: 1, y: 1 })
  for (let i = 0; i < 1200; i++) {
    if (i < 600 && i % 8 === 0) pile.spawn(190 + random() * 20, 150, 3)
    pile.step(1 / 120)
  }
  assert.ok(pile.settled > 50)
  assert.ok(Math.min(...pile.particles.map(p => p.y)) < 225, 'snow must stack above the body boundary')
  assert.ok(pile.particles.every(p => Number.isFinite(p.x + p.y + p.vx + p.vy)))
  assert.ok(pile.particles.every(p => pile.collider.sample(p.x, p.y) >= p.radius - .05))
})

test('mouth aperture comes from real lip landmarks and accounts for video aspect', () => {
  const landmarks = Array.from({ length: 478 }, () => ({ x: .5, y: .5 }))
  landmarks[61] = { x: .45, y: .5 }; landmarks[291] = { x: .55, y: .5 }
  landmarks[13] = { x: .5, y: .49 }; landmarks[14] = { x: .5, y: .51 }
  assert.ok(mouthFromLandmarks(landmarks, 16 / 9)!.openness < .16)
  landmarks[14].y = .56
  const open = mouthFromLandmarks(landmarks, 16 / 9)!
  assert.ok(open.openness > .3)
  assert.ok(Math.abs(open.y - .525) < 1e-6)
  assert.equal(mouthFromLandmarks([], 1), null)
})

test('breath fog spreads, index strokes erase a continuous path, and condensation fades', () => {
  const fog = new BreathFog(640, 480)
  const point = { x: 320, y: 280 }
  fog.breathe(point, 40, .9); fog.step(1 / 30)
  const at = (x: number, y: number) => fog.density[Math.floor(y / 480 * fog.rows) * fog.columns + Math.floor(x / 640 * fog.columns)]
  assert.ok(at(320, 270) > .5)
  fog.erase({ x: 285, y: 270 }, { x: 355, y: 270 }, 15)
  for (let x = 290; x <= 350; x += 5) assert.ok(at(x, 270) < .01)
  assert.ok(at(320, 235) > .1, 'the rest of the fog must remain')
  for (let i = 0; i < 1800; i++) fog.step(1 / 30)
  assert.equal(fog.active, false)
  assert.ok(fog.pixels.every(value => value === 0))
})
