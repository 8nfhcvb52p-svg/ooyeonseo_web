import { randomUUID } from 'node:crypto'
import { RIDES, RIDE_IDS, canWalk, clamp, ridePose } from '../src/playground-shared.ts'
import type { ClientMessage, ParkState, Player, ServerMessage } from '../src/playground-shared.ts'

interface Connection { send: (message: ServerMessage) => void; player: Player | null; input: { x: number; z: number; action: boolean }; lastInput: number }
const choose = <T>(items: T[]) => items[Math.floor(Math.random() * items.length)]!

export class PlaygroundWorld {
  connections = new Map<string, Connection>()
  state: ParkState = { time: 0, players: [], swingPower: .25, seesawAngle: 0, spinnerAngle: 0, spinnerSpeed: .65, springPower: [.06, .06] }

  connect(send: Connection['send']) {
    const id = randomUUID()
    this.connections.set(id, { send, player: null, input: { x: 0, z: 0, action: false }, lastInput: 0 })
    return id
  }

  disconnect(id: string) { this.connections.delete(id); this.syncPlayers() }
  syncPlayers() { this.state.players = [...this.connections.values()].flatMap(c => c.player ? [c.player] : []) }

  receive(id: string, raw: unknown) {
    const c = this.connections.get(id)
    if (!c || !raw || typeof raw !== 'object') return
    const msg = raw as ClientMessage
    if (msg.type === 'join' && !c.player) {
      if (this.state.players.length >= 48) { c.send({ type: 'notice', message: '놀이터가 가득 찼어요. 잠시 뒤 다시 입장해주세요.' }); return }
      if (typeof msg.nickname !== 'string') return
      const nickname = Array.from(msg.nickname.normalize('NFKC').replace(/[\p{Cc}\p{Cf}<>]/gu, '').trim()).slice(0, 12).join('')
      if (!nickname) { c.send({ type: 'notice', message: '닉네임을 1~12자로 입력해주세요.' }); return }
      c.player = {
        id, nickname, x: (Math.random() - .5) * 3, z: 10.8, yaw: Math.PI, moving: false, ride: null, seat: -1, mountedAt: 0, balance: 1, rideProgress: 0,
        outfit: { skin: choose(['#f6d9ba', '#e7b892', '#ba835f', '#805a43']), hair: choose(['#554132', '#332c30', '#ae7852', '#e1bf7e']), shirt: choose(['#db886c', '#86a9ba', '#ac9bc5', '#87a47b', '#e2bc65', '#d58e9f']), pants: choose(['#596e79', '#887260', '#f2e6cf', '#717a60']), hat: Math.floor(Math.random() * 4), pattern: Math.floor(Math.random() * 3) },
      }
      this.syncPlayers()
      c.send({ type: 'welcome', id })
      c.send({ type: 'state', state: this.state })
      return
    }
    const p = c.player
    if (!p) return
    if (msg.type === 'input') {
      if (!Number.isFinite(msg.x) || !Number.isFinite(msg.z) || typeof msg.action !== 'boolean') return
      const length = Math.max(1, Math.hypot(msg.x, msg.z))
      c.input = { x: msg.x / length, z: msg.z / length, action: msg.action }
      c.lastInput = this.state.time
    } else if (msg.type === 'mount' && RIDE_IDS.includes(msg.ride) && !p.ride) {
      const ride = RIDES[msg.ride]
      if (Math.hypot(p.x - ride.x, p.z - ride.z) > ride.radius) { c.send({ type: 'notice', message: '놀이기구 가까이 다가가 주세요.' }); return }
      const occupied = new Set(this.state.players.filter(other => other.ride === msg.ride).map(other => other.seat))
      const seat = Array.from({ length: ride.seats }, (_, i) => i).find(i => !occupied.has(i))
      if (seat === undefined) { c.send({ type: 'notice', message: '모든 자리에 친구가 타고 있어요. 조금만 기다려주세요.' }); return }
      p.ride = msg.ride; p.seat = seat; p.mountedAt = this.state.time; p.balance = 1; p.rideProgress = 0; p.moving = false
      c.input = { x: 0, z: 0, action: false }
    } else if (msg.type === 'leave') this.dismount(c)
  }

  dismount(c: Connection, thrown = false) {
    const p = c.player
    if (!p?.ride) return
    const ride = RIDES[p.ride]
    if (p.ride === 'spinner') {
      const angle = this.state.spinnerAngle + p.seat * Math.PI / 3
      p.x = ride.x + Math.sin(angle) * 3.5; p.z = ride.z + Math.cos(angle) * 3.5
    } else { p.x = ride.x + (p.ride === 'slide' ? 1.9 : 0); p.z = ride.z + 3.6 }
    p.ride = null; p.seat = -1; p.moving = false; p.rideProgress = 0
    c.input = { x: 0, z: 0, action: false }
    if (thrown) c.send({ type: 'notice', message: '휘리릭! 원심력에 밀려났어요. 다시 타서 손잡이를 꽉 잡아봐요.' })
  }

  step(dt: number) {
    dt = clamp(dt, 0, .1)
    this.state.time += dt
    let swingPump = false, seesawPump = false, spinning = false
    const springPump = [false, false]
    for (const c of this.connections.values()) {
      const p = c.player
      if (!p) continue
      if (this.state.time - c.lastInput > .4) c.input = { x: 0, z: 0, action: false }
      const { x, z, action } = c.input
      if (!p.ride) {
        const nextX = p.x + x * dt * 4.4, nextZ = p.z + z * dt * 4.4
        const beforeX = p.x, beforeZ = p.z
        if (canWalk(nextX, p.z)) p.x = nextX
        if (canWalk(p.x, nextZ)) p.z = nextZ
        p.moving = Math.hypot(p.x - beforeX, p.z - beforeZ) > .001
        if (x || z) p.yaw = Math.atan2(x, z)
      } else {
        if (p.ride === 'swing' && action) swingPump = true
        if (p.ride === 'seesaw' && action) seesawPump = true
        if (p.ride === 'spring' && action) springPump[p.seat] = true
        if (p.ride === 'jungle') {
          const before = p.rideProgress
          p.rideProgress = clamp(p.rideProgress + dt * (action ? .24 : -.14), 0, 1)
          p.moving = Math.abs(before - p.rideProgress) > .0001
        }
        if (p.ride === 'slide' && this.state.time - p.mountedAt >= 5.5) { this.dismount(c); c.send({ type: 'notice', message: '슈웅! 한 번 더 타볼까요?' }); continue }
        if (p.ride === 'spinner') {
          spinning = true
          p.balance = clamp(p.balance + dt * (action ? .65 : -(.11 + this.state.spinnerSpeed * .085)), 0, 1)
          if (p.balance <= 0) { this.dismount(c, true); continue }
        }
      }
    }
    this.state.swingPower = clamp(this.state.swingPower + dt * (swingPump ? .3 : -.035), .25, .95)
    this.state.springPower = this.state.springPower.map((power, seat) => clamp(power + dt * (springPump[seat] ? .24 : -.09), .06, .42))
    const seesaw = this.state.players.filter(p => p.ride === 'seesaw')
    const target = seesaw.length === 1 ? (seesaw[0]!.seat === 0 ? -.3 : .3) : seesaw.length === 2 ? Math.sin(this.state.time * (seesawPump ? 2.8 : 1.6)) * .32 : 0
    this.state.seesawAngle += (target - this.state.seesawAngle) * Math.min(1, dt * 4)
    this.state.spinnerSpeed = clamp(this.state.spinnerSpeed + dt * (spinning ? .075 : -.22), .65, 2.6)
    this.state.spinnerAngle = (this.state.spinnerAngle + this.state.spinnerSpeed * dt) % (Math.PI * 2)
    for (const p of this.state.players) if (p.ride) { const pose = ridePose(p, this.state); p.x = pose.x; p.z = pose.z }
  }
}
