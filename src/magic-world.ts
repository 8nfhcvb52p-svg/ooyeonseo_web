export interface Point { x: number; y: number }
export interface Landmark extends Point { z?: number }
export interface Pose extends Point { width: number; angle: number }
export interface MagicHand extends Point { id: number; pinch: boolean }
export type PrizeKind = 'flower' | 'dove'
export type PrizePhase = 'hidden' | 'waiting' | 'emerging' | 'ready' | 'flying' | 'gone'
interface Grab { id: number; target: 'hat' | 'prize'; offset: Point; since: number }
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
const follow = (a: number, b: number, dt: number, speed = 19) => a + (b - a) * (1 - Math.exp(-speed * dt))
export const angleDelta = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))

/** Same mirrored object-fit: cover mapping as the camera, including portrait crops. */
export function cameraPoint(point: Point, width: number, height: number, videoWidth: number, videoHeight: number): Point {
  const scale = Math.max(width / videoWidth, height / videoHeight)
  return { x: width / 2 + (.5 - point.x) * videoWidth * scale, y: height / 2 + (point.y - .5) * videoHeight * scale }
}

export function faceHatPose(face: Landmark[], project: (p: Point) => Point): Pose | null {
  if (face.length < 455) return null
  const eyes = [project(face[33]), project(face[263])].sort((a, b) => a.x - b.x)
  const forehead = project(face[10]), chin = project(face[152])
  const angle = Math.atan2(eyes[1].y - eyes[0].y, eyes[1].x - eyes[0].x)
  const width = Math.max(distance(project(face[234]), project(face[454])), distance(eyes[0], eyes[1]) * 1.75) * 1.48
  if (!Number.isFinite(width + angle + forehead.x + forehead.y) || width < 10) return null
  const lift = distance(forehead, chin) * .04
  return { x: forehead.x + Math.sin(angle) * lift, y: forehead.y - Math.cos(angle) * lift, width, angle }
}

interface TrackedHand { id: number; palm: Point; pinch: boolean }
/** Nearest-palm association avoids handing a grabbed prop to the other hand when result order swaps. */
export class PinchTracker {
  private tracks: TrackedHand[] = []
  private nextId = 1
  update(landmarks: Landmark[][], project: (p: Point) => Point, aspect: number): MagicHand[] {
    const valid = landmarks.filter(hand => hand.length >= 21).slice(0, 2)
    const palms = valid.map(hand => ({ x: (hand[0].x + hand[9].x) / 2, y: (hand[0].y + hand[9].y) / 2 }))
    const matches = new Map<number, TrackedHand>(), used = new Set<number>()
    const pairs = palms.flatMap((palm, index) => this.tracks.map(track => ({ index, track, distance: Math.hypot(palm.x - track.palm.x, (palm.y - track.palm.y) * aspect) }))).sort((a, b) => a.distance - b.distance)
    for (const pair of pairs) if (pair.distance < .24 && !matches.has(pair.index) && !used.has(pair.track.id)) {
      matches.set(pair.index, pair.track); used.add(pair.track.id)
    }
    this.tracks = []
    return valid.map((hand, index) => {
      const old = matches.get(index)
      const measure = (a: Landmark, b: Landmark) => Math.hypot(a.x - b.x, (a.y - b.y) * aspect, (a.z ?? 0) - (b.z ?? 0))
      const palmSize = Math.max(.015, measure(hand[0], hand[9]), measure(hand[5], hand[17]))
      const ratio = measure(hand[4], hand[8]) / palmSize
      const pinch = ratio < (old?.pinch ? .46 : .30)
      const id = old?.id ?? this.nextId++
      this.tracks.push({ id, palm: palms[index], pinch })
      return { ...project({ x: (hand[4].x + hand[8].x) / 2, y: (hand[4].y + hand[8].y) / 2 }), id, pinch }
    })
  }
  clear() { this.tracks = [] }
}

export class MagicWorld {
  hat: Pose = { x: 0, y: 0, width: 200, angle: 0 }
  face: Pose | null = null
  hatMode: 'waiting' | 'worn' | 'detached' | 'removed' = 'waiting'
  flip = 0
  prize: Pose & { kind: PrizeKind; phase: PrizePhase; progress: number; scale: number; opacity: number } = {
    x: 0, y: 0, width: 120, angle: 0, kind: 'flower', phase: 'hidden', progress: 0, scale: 1, opacity: 1,
  }
  hands: MagicHand[] = []
  grab: Grab | null = null
  time = 0
  private previousPinches = new Set<number>()
  private grabTarget: Point | null = null
  private removalAnchor: Pose | null = null
  private removedAt = 0
  private flightAt = 0
  private flightOrigin: Point = { x: 0, y: 0 }
  private flightDirection = 1
  private faceAt = -Infinity
  private handsAt = -Infinity
  private random: () => number
  width: number
  height: number

  constructor(width: number, height: number, random = Math.random) { this.width = width; this.height = height; this.random = random }
  get faceVisible() { return this.face !== null && this.time - this.faceAt < .35 }
  get hatVisible() { return this.hatMode !== 'waiting' && (this.hatMode !== 'worn' || this.faceVisible) }
  get holdProgress() { return this.grab?.target === 'prize' && this.prize.kind === 'dove' ? clamp(this.time - this.grab.since, 0, 1) : 0 }

  setFace(pose: Pose | null) {
    this.face = pose; this.faceAt = this.time
    if (pose && this.hatMode === 'waiting') { this.hat = { ...pose }; this.hatMode = 'worn' }
  }

  setHands(hands: MagicHand[]) {
    this.hands = hands; this.handsAt = this.time
    if (this.grab) {
      const hand = hands.find(hand => hand.id === this.grab!.id && hand.pinch)
      if (!hand) this.release()
      else this.grabTarget = { x: hand.x + this.grab.offset.x, y: hand.y + this.grab.offset.y }
    }
    if (!this.grab) for (const hand of hands) {
      if (!hand.pinch || this.previousPinches.has(hand.id)) continue
      const target = this.hitTest(hand)
      if (!target) continue
      const pose = target === 'hat' ? this.hat : this.prize
      this.grab = { id: hand.id, target, offset: { x: pose.x - hand.x, y: pose.y - hand.y }, since: this.time }
      this.grabTarget = { x: pose.x, y: pose.y }
      if (target === 'hat' && this.hatMode !== 'removed') {
        this.removalAnchor = this.faceVisible ? { ...this.face! } : this.removalAnchor
        this.hatMode = 'detached'
      }
      break
    }
    this.previousPinches = new Set(hands.filter(hand => hand.pinch).map(hand => hand.id))
  }

  hitTest(point: Point): 'hat' | 'prize' | null {
    if (this.prize.phase === 'ready' && distance(point, this.prize) < this.prize.width * .58) return 'prize'
    if (!this.hatVisible) return null
    const dx = point.x - this.hat.x, dy = point.y - this.hat.y
    const x = dx * Math.cos(this.hat.angle) + dy * Math.sin(this.hat.angle)
    const y = -dx * Math.sin(this.hat.angle) + dy * Math.cos(this.hat.angle)
    const bodyY = -.56 * this.hat.width * Math.cos(this.flip * Math.PI)
    return Math.abs(x) < this.hat.width * .56 && y > Math.min(bodyY, 0) - this.hat.width * .12 && y < Math.max(bodyY, 0) + this.hat.width * .12 ? 'hat' : null
  }

  private release() {
    // A release freezes at the last displayed position; no residual easing follows the hand.
    this.grab = null; this.grabTarget = null
  }

  clearHands() { this.setHands([]); this.previousPinches.clear() }

  step(dt: number) {
    dt = clamp(dt, 0, .05); this.time += dt
    if (this.time - this.handsAt > .22) this.clearHands()
    if (this.hatMode === 'worn' && this.face && this.faceVisible) {
      this.hat.x = follow(this.hat.x, this.face.x, dt)
      this.hat.y = follow(this.hat.y, this.face.y, dt)
      this.hat.width = follow(this.hat.width, this.face.width, dt, 12)
      this.hat.angle += angleDelta(this.hat.angle, this.face.angle) * (1 - Math.exp(-16 * dt))
    }
    if (this.grab && this.grabTarget) {
      const pose = this.grab.target === 'hat' ? this.hat : this.prize, oldX = pose.x
      // Keep the visible part of a dragged prop reachable within the camera frame.
      const margin = pose.width * .24
      pose.x = follow(pose.x, clamp(this.grabTarget.x, margin, this.width - margin), dt, 25)
      pose.y = follow(pose.y, clamp(this.grabTarget.y, margin, this.height - margin), dt, 25)
      if (this.grab.target === 'prize') pose.angle = follow(pose.angle, clamp((pose.x - oldX) / Math.max(dt, .001) * .0007, -.30, .30), dt, 9)
      const anchor = this.faceVisible ? this.face : this.removalAnchor
      if (this.grab.target === 'hat' && this.hatMode === 'detached' && anchor) {
        const dx = this.hat.x - anchor.x, dy = this.hat.y - anchor.y
        if ((Math.abs(dx) > this.hat.width * .62 || dy < -this.hat.width * .42) && Math.hypot(dx, dy) > this.hat.width * .64) this.removeHat()
      }
      if (this.grab.target === 'prize' && this.prize.kind === 'dove' && this.time - this.grab.since >= 1) this.fly()
    }
    if (this.hatMode === 'removed') {
      this.flip = clamp((this.time - this.removedAt) / .48, 0, 1)
      this.hat.angle = follow(this.hat.angle, 0, dt, 7)
      const elapsed = this.time - this.removedAt - .3
      if (this.prize.phase === 'waiting' && elapsed >= 0) this.prize.phase = 'emerging'
      if (this.prize.phase === 'emerging') {
        this.prize.progress = clamp(elapsed / 1.15, 0, 1)
        const t = this.prize.progress, ease = 1 - Math.pow(1 - t, 3)
        const localY = this.hat.width * (.38 - .86 * ease)
        this.prize.x = this.hat.x - Math.sin(this.hat.angle) * localY
        this.prize.y = this.hat.y + Math.cos(this.hat.angle) * localY
        this.prize.width = this.hat.width * .57; this.prize.angle = this.hat.angle
        if (t === 1) this.prize.phase = 'ready'
      }
    }
    if (this.prize.phase === 'flying') {
      const t = this.time - this.flightAt, travel = 120 * t + 155 * t * t
      this.prize.x = this.flightOrigin.x + this.flightDirection * travel
      this.prize.y = this.flightOrigin.y - travel * .9 + Math.sin(t * 12) * 9
      this.prize.angle = this.flightDirection * -.13 + Math.sin(t * 10) * .05
      this.prize.scale = Math.max(.2, 1 - t * .20)
      this.prize.opacity = clamp(1 - Math.max(0, t - 1.1) * .6, 0, 1)
      const radius = this.prize.width * this.prize.scale
      if (this.prize.x < -radius || this.prize.x > this.width + radius || this.prize.y < -radius || this.prize.opacity === 0) this.prize.phase = 'gone'
    }
  }

  private removeHat() {
    this.hatMode = 'removed'; this.removedAt = this.time
    this.prize.kind = this.random() < .5 ? 'flower' : 'dove'; this.prize.phase = 'waiting'
  }
  private fly() {
    this.prize.phase = 'flying'; this.flightAt = this.time; this.flightOrigin = { x: this.prize.x, y: this.prize.y }
    this.flightDirection = this.prize.x > this.width / 2 ? -1 : 1
    this.release()
  }

  resize(width: number, height: number) {
    const sx = width / this.width, sy = height / this.height
    for (const pose of [this.hat, this.prize]) { pose.x *= sx; pose.y *= sy; pose.width *= Math.min(sx, sy) }
    this.width = width; this.height = height; this.face = null; this.clearHands()
    if (this.prize.phase === 'flying') { this.flightOrigin.x *= sx; this.flightOrigin.y *= sy }
  }
}
