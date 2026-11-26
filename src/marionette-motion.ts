export interface HandPoint { x: number; y: number; z?: number }
export interface PuppetPose { x: number; lift: number; tilt: number; head: number; leftArm: number; rightArm: number; leftLeg: number; rightLeg: number }
export const restPose = (): PuppetPose => ({ x: 0, lift: 0, tilt: 0, head: 0, leftArm: .18, rightArm: .18, leftLeg: .08, rightLeg: .08 })
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

/** Palm-relative distances make finger controls independent of hand size and camera distance. */
export function handToPose(hand: HandPoint[], aspect = 4 / 3, sensitivity = 1): PuppetPose | null {
  if (hand.length < 21 || hand.some(p => !Number.isFinite(p.x) || !Number.isFinite(p.y))) return null
  const distance = (a: HandPoint, b: HandPoint) => Math.hypot((a.x - b.x) * aspect, a.y - b.y)
  const palm = Math.max(.025, distance(hand[0], hand[9]))
  const curl = (tip: number, base: number) => clamp((1.65 - distance(hand[tip], hand[0]) / Math.max(palm, distance(hand[base], hand[0]))) / 1.05, 0, 1)
  const center = { x: (hand[0].x + hand[9].x) / 2, y: (hand[0].y + hand[9].y) / 2 }
  // Anatomical left follows the mirrored camera. A closed finger pulls its string up.
  return {
    x: clamp((.5 - center.x) * 580 * sensitivity, -215, 215),
    lift: clamp((.55 - center.y) * 245 * sensitivity, -55, 90),
    tilt: clamp((hand[5].y - hand[17].y) / palm * .55 * sensitivity, -.38, .38),
    head: clamp((hand[4].x - hand[2].x) / palm * aspect, -.65, .65),
    leftArm: clamp(curl(8, 5) * sensitivity, 0, 1), rightArm: clamp(curl(20, 17) * sensitivity, 0, 1), leftLeg: clamp(curl(12, 9) * sensitivity, 0, 1), rightLeg: clamp(curl(16, 13) * sensitivity, 0, 1),
  }
}

export function demoPose(time: number): PuppetPose {
  return { x: Math.sin(time * .63) * 48, lift: 12 + Math.sin(time * 1.8) * 17, tilt: Math.sin(time * .9) * .075,
    head: Math.sin(time * .8) * .2, leftArm: .35 + Math.sin(time * 1.3) * .28, rightArm: .35 + Math.sin(time * 1.3 + 2) * .28,
    leftLeg: .14 + Math.max(0, Math.sin(time * 1.8)) * .28, rightLeg: .14 + Math.max(0, -Math.sin(time * 1.8)) * .28 }
}

export function easePose(current: PuppetPose, target: PuppetPose, dt: number): PuppetPose {
  const alpha = 1 - Math.exp(-Math.max(0, Math.min(dt, .1)) * 10)
  const result = { ...current }
  for (const key of Object.keys(result) as (keyof PuppetPose)[]) result[key] += (target[key] - result[key]) * alpha
  return result
}

export interface Point { x: number; y: number }
/** Two rigid wooden segments, solved as a two-link inverse-kinematics chain. */
export function jointBetween(start: Point, end: Point, lengthA: number, lengthB: number, bend: number): Point {
  const dx = end.x - start.x, dy = end.y - start.y, raw = Math.hypot(dx, dy)
  const d = clamp(raw, Math.abs(lengthA - lengthB) + .001, lengthA + lengthB - .001)
  const angle = Math.atan2(dy, dx) + Math.acos(clamp((d * d + lengthA * lengthA - lengthB * lengthB) / (2 * d * lengthA), -1, 1)) * bend
  return { x: start.x + Math.cos(angle) * lengthA, y: start.y + Math.sin(angle) * lengthA }
}

/** Shared contain transform keeps the entire mirrored camera image and overlay aligned. */
export function cameraViewport(width: number, height: number, videoWidth: number, videoHeight: number) {
  const scale = Math.min(width / Math.max(1, videoWidth), height / Math.max(1, videoHeight))
  const w = videoWidth * scale, h = videoHeight * scale
  return { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h }
}
export function cameraHandPoint(point: HandPoint, viewport: ReturnType<typeof cameraViewport>): Point {
  return { x: viewport.x + (1 - point.x) * viewport.width, y: viewport.y + point.y * viewport.height }
}
export function hangingPlacement(hand: HandPoint[], viewport: ReturnType<typeof cameraViewport>) {
  // Place the head below the lowest part of the palm, with enough room for the feet.
  const palm = cameraHandPoint({ x: (hand[0].x + hand[9].x) / 2, y: Math.max(hand[0].y, hand[9].y) }, viewport)
  const available = Math.max(0, viewport.y + viewport.height - palm.y - 18)
  return { x: palm.x, y: palm.y + 10, scale: Math.max(.01, Math.min(.8, viewport.width / 800, available / 405)) }
}
export interface TrackedPuppet { id: number; hand: HandPoint[]; pose: PuppetPose; target: PuppetPose; lastSeen: number }

/** Match by palm location rather than detector array order so the two puppets stay independent. */
export class HandPuppets {
  tracks: TrackedPuppet[] = []
  private nextId = 0
  receive(hands: HandPoint[][], now: number, aspect: number, sensitivity: number) {
    this.tracks = this.tracks.filter(track => now - track.lastSeen < 700)
    const valid = hands.slice(0, 2).map(hand => ({ hand, pose: handToPose(hand, aspect, sensitivity) })).filter(value => value.pose !== null)
    const distance = (track: TrackedPuppet, hand: HandPoint[]) => Math.hypot(track.hand[9].x - hand[9].x, track.hand[9].y - hand[9].y)
    // Exhaustive assignment for two detections avoids greedy matching swaps.
    if (this.tracks.length === 2 && valid.length === 2) {
      const [a, b] = this.tracks, [c, d] = valid
      if (distance(a, d.hand) + distance(b, c.hand) < distance(a, c.hand) + distance(b, d.hand)) valid.reverse()
      this.tracks.forEach((track, index) => { track.hand = valid[index].hand; track.target = valid[index].pose!; track.lastSeen = now })
      return
    }
    const unmatched = new Set(this.tracks)
    // With one existing track, assign its nearest detection first.
    if (this.tracks.length === 1 && valid.length === 2 && distance(this.tracks[0], valid[1].hand) < distance(this.tracks[0], valid[0].hand)) valid.reverse()
    for (const { hand, pose } of valid) {
      const track = [...unmatched].sort((a, b) => distance(a, hand) - distance(b, hand))[0]
      if (track) { unmatched.delete(track); track.hand = hand; track.target = pose!; track.lastSeen = now }
      else this.tracks.push({ id: this.nextId++, hand, pose: restPose(), target: pose!, lastSeen: now })
    }
  }
  step(dt: number, now: number) {
    this.tracks = this.tracks.filter(track => now - track.lastSeen < 700)
    this.tracks.forEach(track => { track.pose = easePose(track.pose, track.target, dt) })
    return this.tracks
  }
  clear() { this.tracks = []; this.nextId = 0 }
}
