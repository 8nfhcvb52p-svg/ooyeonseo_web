export type RideId = 'swing' | 'seesaw' | 'slide' | 'spinner' | 'jungle' | 'spring'
export const PARK_COLORS = { yellow: '#ffd21c', red: '#ee2537', blue: '#087bce', green: '#13a858' }
export const RIDES: Record<RideId, { name: string; x: number; z: number; seats: number; radius: number; color: string; tip: string }> = {
  swing: { name: '그네', x: -6, z: -5, seats: 2, radius: 4, color: PARK_COLORS.blue, tip: '발을 구르면 더 높이 올라가요.' },
  seesaw: { name: '시소', x: 6, z: -5, seats: 2, radius: 4, color: PARK_COLORS.green, tip: '친구와 양쪽에 앉아 번갈아 발을 굴러요.' },
  slide: { name: '미끄럼틀', x: -6, z: 6, seats: 1, radius: 4.5, color: PARK_COLORS.red, tip: '계단을 올라가 슈웅! 차례대로 타요.' },
  spinner: { name: '뺑뺑이', x: 6, z: 6, seats: 6, radius: 4, color: PARK_COLORS.yellow, tip: '꽉 잡기를 누르고 버텨요. 놓치면 바깥으로 밀려나요!' },
  jungle: { name: '정글짐', x: 0, z: -10, seats: 4, radius: 4, color: PARK_COLORS.blue, tip: '올라가기를 누르면 철봉을 잡고 올라가요. 놓으면 천천히 내려와요.' },
  spring: { name: '스프링 목마', x: 10.3, z: 0, seats: 2, radius: 3.5, color: PARK_COLORS.red, tip: '두 목마에 나란히 앉아 흔들흔들! 발을 구르면 더 크게 움직여요.' },
}
export const RIDE_IDS = Object.keys(RIDES) as RideId[]
export interface Outfit { skin: string; hair: string; shirt: string; pants: string; hat: number; pattern: number }
export interface Player {
  id: string; nickname: string; outfit: Outfit; x: number; z: number; yaw: number
  moving: boolean; ride: RideId | null; seat: number; mountedAt: number; balance: number; rideProgress: number
}
export interface ParkState { time: number; players: Player[]; swingPower: number; seesawAngle: number; spinnerAngle: number; spinnerSpeed: number; springPower: number[] }
export type ClientMessage = { type: 'join'; nickname: string } | { type: 'input'; x: number; z: number; action: boolean } | { type: 'mount'; ride: RideId } | { type: 'leave' }
export type ServerMessage = { type: 'welcome'; id: string } | { type: 'state'; state: ParkState } | { type: 'notice'; message: string }
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))

export function springMotion(state: ParkState, seat: number) {
  const power = state.springPower[seat] ?? .06
  const phase = state.time * 4.4 + seat * .85
  return { tilt: Math.sin(phase) * power, bounce: Math.cos(phase * 2) * power * .13 }
}

// Identical paths on the server and renderer keep seats and riders together.
export function ridePose(player: Player, state: ParkState) {
  const ride = RIDES[player.ride!]
  let x = ride.x, y = 0, z = ride.z, yaw = 0, tilt = 0
  if (player.ride === 'swing') {
    const angle = Math.sin(state.time * 1.8 + player.seat * .5) * state.swingPower
    x += player.seat === 0 ? -1.15 : 1.15
    y = 3.65 - Math.cos(angle) * 2.8
    z += Math.sin(angle) * 2.8
    tilt = angle
  } else if (player.ride === 'seesaw') {
    const side = player.seat === 0 ? -1 : 1
    x += side * 2.35 * Math.cos(state.seesawAngle)
    y = 1.15 + side * 2.35 * Math.sin(state.seesawAngle)
    yaw = side === -1 ? Math.PI / 2 : -Math.PI / 2
  } else if (player.ride === 'slide') {
    const t = clamp((state.time - player.mountedAt) / 5.5, 0, 1)
    if (t < .45) {
      const p = t / .45
      y = p * 2.9; z -= 2.5 - p * 1.6; yaw = 0
    } else {
      const p = (t - .45) / .55
      y = .18 + 2.72 * (1 - p) ** 1.5; z += -.9 + p * 4.3; yaw = 0
    }
  } else if (player.ride === 'spinner') {
    const angle = state.spinnerAngle + player.seat * Math.PI / 3
    const radius = 1.45 + (1 - player.balance) * .65
    x += Math.sin(angle) * radius; z += Math.cos(angle) * radius
    y = .45; yaw = angle + Math.PI
  } else if (player.ride === 'jungle') {
    x += (player.seat - 1.5) * 1.1
    z += 2.2; y = player.rideProgress * 2.25; yaw = Math.PI
  } else if (player.ride === 'spring') {
    const motion = springMotion(state, player.seat)
    x += player.seat === 0 ? -1.05 : 1.05
    y = .55 + motion.bounce + .75 * Math.cos(motion.tilt)
    z += .75 * Math.sin(motion.tilt); tilt = motion.tilt
  }
  return { x, y, z, yaw, tilt }
}

// Static solid footprints; pads and boarding areas remain walkable.
export function canWalk(x: number, z: number) {
  if (Math.abs(x) > 13.5 || Math.abs(z) > 13.5) return false
  if (Math.hypot(x - 6, z - 6) < 2.7) return false
  if (Math.abs(x + 6) < 1.25 && z > 3.1 && z < 9.4) return false
  if (Math.abs(x - 6) < 3 && Math.abs(z + 5) < .65) return false
  if (Math.abs(x) < 2.35 && Math.abs(z + 10) < 2.45) return false
  for (const sx of [9.25, 11.35]) if (Math.abs(x - sx) < .65 && Math.abs(z) < 1.1) return false
  for (const sx of [-8.65, -3.35]) if (Math.hypot(x - sx, z + 5) < .5) return false
  return true
}
