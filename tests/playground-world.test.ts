import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PlaygroundWorld } from '../server/playground-world.ts'
import { canWalk, RIDES, ridePose } from '../src/playground-shared.ts'
import type { RideId, ServerMessage } from '../src/playground-shared.ts'

function join(world: PlaygroundWorld, nickname = '구름이') {
  const messages: ServerMessage[] = []
  const id = world.connect(message => messages.push(structuredClone(message)))
  world.receive(id, { type: 'join', nickname })
  return { id, messages, player: world.connections.get(id)!.player! }
}
function advance(world: PlaygroundWorld, seconds: number, actionId?: string) {
  for (let i = 0; i < Math.ceil(seconds / .05); i++) {
    if (actionId) world.receive(actionId, { type: 'input', x: 0, z: 0, action: true })
    world.step(.05)
  }
}
function board(world: PlaygroundWorld, id: string, ride: RideId) {
  const p = world.connections.get(id)!.player!
  p.x = RIDES[ride].x; p.z = RIDES[ride].z + 3.5
  world.receive(id, { type: 'mount', ride })
}

test('join requires a nickname, sanitizes text, and assigns independent appearances and identities', () => {
  const world = new PlaygroundWorld(), blank = world.connect(() => {})
  world.receive(blank, { type: 'join', nickname: '  ' })
  assert.equal(world.state.players.length, 0)
  const a = join(world, '  <구름>\u0000  '), b = join(world, '구름')
  assert.equal(a.player.nickname, '구름')
  assert.notEqual(a.id, b.id)
  assert.notEqual(a.player.outfit, b.player.outfit)
  assert.equal(world.state.players.length, 2)
  world.receive(a.id, { type: 'join', nickname: '중복' })
  assert.equal(world.state.players.length, 2)
})

test('movement is normalized, rejects nonfinite input, and stops when input expires', () => {
  const world = new PlaygroundWorld(), { id, player } = join(world)
  player.x = 0; player.z = 0
  world.receive(id, { type: 'input', x: 100, z: 100, action: false }); world.step(.1)
  assert.ok(Math.abs(Math.hypot(player.x, player.z) - .44) < 1e-6)
  world.receive(id, { type: 'input', x: NaN, z: 0, action: true })
  assert.ok(Number.isFinite(player.x))
  advance(world, 1)
  const x = player.x, z = player.z; advance(world, 1)
  assert.equal(player.x, x); assert.equal(player.z, z); assert.equal(player.moving, false)
  assert.equal(canWalk(14, 0), false); assert.equal(canWalk(6, 6), false)
})

test('all six rides enforce proximity, capacity, unique seats, and release seats on disconnect', () => {
  for (const ride of Object.keys(RIDES) as RideId[]) {
    const world = new PlaygroundWorld(), a = join(world)
    world.receive(a.id, { type: 'mount', ride })
    assert.equal(a.player.ride, null)
    const riders = [a, ...Array.from({ length: RIDES[ride].seats }, () => join(world))]
    riders.forEach(rider => board(world, rider.id, ride))
    assert.equal(world.state.players.filter(p => p.ride === ride).length, RIDES[ride].seats)
    assert.equal(new Set(world.state.players.filter(p => p.ride === ride).map(p => p.seat)).size, RIDES[ride].seats)
    const waiting = riders.at(-1)!
    assert.equal(waiting.player.ride, null)
    world.disconnect(a.id); board(world, waiting.id, ride)
    assert.equal(waiting.player.ride, ride)
    world.receive(waiting.id, { type: 'leave' })
    assert.equal(waiting.player.ride, null)
    assert.equal(canWalk(waiting.player.x, waiting.player.z), true)
  }
})

test('slide climbs, descends, and automatically dismounts after its turn', () => {
  const world = new PlaygroundWorld(), a = join(world); board(world, a.id, 'slide')
  const start = ridePose(a.player, world.state); advance(world, 2)
  const top = ridePose(a.player, world.state)
  assert.ok(top.y > start.y + 2)
  advance(world, 3.7)
  assert.equal(a.player.ride, null)
  assert.ok(a.messages.some(msg => msg.type === 'notice' && msg.message.includes('슈웅')))
})

test('swing pumping increases amplitude and seesaw friends occupy opposite ends', () => {
  const world = new PlaygroundWorld(), a = join(world), b = join(world)
  board(world, a.id, 'swing'); const power = world.state.swingPower; advance(world, 2, a.id)
  assert.ok(world.state.swingPower > power)
  world.receive(a.id, { type: 'leave' }); board(world, a.id, 'seesaw'); board(world, b.id, 'seesaw')
  advance(world, .5, a.id)
  const pa = ridePose(a.player, world.state), pb = ridePose(b.player, world.state)
  assert.ok(pa.x < 6 && pb.x > 6)
  assert.ok(Math.abs(pa.y + pb.y - 2.3) < 1e-6)
})

test('roundabout accelerates, holding on preserves balance, releasing ejects safely', () => {
  const world = new PlaygroundWorld(), a = join(world)
  board(world, a.id, 'spinner'); const speed = world.state.spinnerSpeed
  advance(world, 10, a.id)
  assert.equal(a.player.ride, 'spinner'); assert.equal(a.player.balance, 1)
  assert.ok(world.state.spinnerSpeed > speed)
  advance(world, 12)
  assert.equal(a.player.ride, null)
  assert.ok(canWalk(a.player.x, a.player.z))
  assert.ok(a.messages.some(msg => msg.type === 'notice' && msg.message.includes('원심력')))
})

test('jungle gym has four separate climbing lanes, climbs while held, and descends on release', () => {
  const world = new PlaygroundWorld(), climbers = Array.from({ length: 4 }, () => join(world))
  for (const climber of climbers) board(world, climber.id, 'jungle')
  const a = climbers[0]!
  advance(world, 3, a.id)
  const climbed = ridePose(a.player, world.state)
  assert.ok(a.player.rideProgress > .6)
  assert.ok(climbed.y > 1.4)
  assert.equal(new Set(climbers.map(c => ridePose(c.player, world.state).x)).size, 4)
  assert.equal(climbers[1]!.player.rideProgress, 0)
  advance(world, 8, a.id)
  assert.equal(a.player.rideProgress, 1)
  advance(world, 10)
  assert.equal(a.player.rideProgress, 0)
  assert.equal(a.player.ride, 'jungle')
  assert.equal(canWalk(0, -10), false)
  world.receive(a.id, { type: 'leave' })
  assert.ok(canWalk(a.player.x, a.player.z))
})

test('spring horses have independent power and synchronized rider positions', () => {
  const world = new PlaygroundWorld(), a = join(world), b = join(world)
  board(world, a.id, 'spring'); board(world, b.id, 'spring')
  advance(world, 2, a.id)
  assert.ok(world.state.springPower[0]! > .3)
  assert.equal(world.state.springPower[1], .06)
  const pose = ridePose(a.player, world.state)
  assert.equal(a.player.x, pose.x); assert.equal(a.player.z, pose.z)
  assert.notEqual(pose.x, ridePose(b.player, world.state).x)
  advance(world, 6)
  assert.equal(world.state.springPower[0], .06)
  world.receive(a.id, { type: 'leave' })
  assert.equal(a.player.ride, null); assert.ok(canWalk(a.player.x, a.player.z))
})
