import type { Landmark, MagicHand, Point } from './magic-world.ts'

// MediaPipe's face oval, ordered around the forehead, jaw and temples.
export const FACE_OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109]
export const SECTORS = 160
export const RINGS = 36
const count = 1 + SECTORS * RINGS

export function smoothOval(points: Point[], t: number): Point {
  const index = Math.floor(t), f = t - index, n = points.length
  const a = points[(index - 1 + n) % n], b = points[index % n], c = points[(index + 1) % n], d = points[(index + 2) % n]
  const at = (key: 'x' | 'y') => .5 * (2 * b[key] + (-a[key] + c[key]) * f + (2 * a[key] - 5 * b[key] + 4 * c[key] - d[key]) * f * f + (-a[key] + 3 * b[key] - 3 * c[key] + d[key]) * f * f * f)
  return { x: at('x'), y: at('y') }
}

/** Integrate a travelling Gaussian velocity field. Unlike a single weighted
 * translation, the material stays smooth on the leading side of a long pull. */
export function rubberWarp(x: number, y: number, anchor: Point, offset: Point, radius: number): Point {
  const length = Math.hypot(offset.x, offset.y)
  if (length < .001) return { x, y }
  const steps = Math.min(80, Math.max(8, Math.ceil(length / radius * 10)))
  const dx = offset.x / steps, dy = offset.y / steps, scale = 1 / (2 * radius * radius)
  for (let i = 0; i < steps; i++) {
    const cx = anchor.x + dx * i, cy = anchor.y + dy * i
    const w = Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) * scale)
    const mx = x + dx * w * .5 - cx - dx * .5, my = y + dy * w * .5 - cy - dy * .5
    const weight = Math.exp(-(mx * mx + my * my) * scale)
    x += dx * weight; y += dy * weight
  }
  return { x, y }
}

interface Pull {
  triangle: [number, number, number]; weights: [number, number, number]
  offset: Point; velocity: Point; anchor: Point; radius: number
  hand: number | null; target: Point
}

export class RubberFaceModel {
  rest = new Float32Array(count * 2)
  positions = new Float32Array(count * 2)
  indices: Uint16Array
  oval: Point[] = []
  hands: MagicHand[] = []
  visible = false
  private pulls: Pull[] = []
  private requireOpen = false
  private previousPinches = new Set<number>()
  private faceAt = -Infinity
  private handsAt = -Infinity
  private time = 0
  private radius = 80
  get grabbed() { return this.pulls.some(pull => pull.hand !== null) }
  get stretch() { return this.pulls.reduce((max, pull) => Math.max(max, Math.hypot(pull.offset.x, pull.offset.y)), 0) }

  constructor() {
    const indices: number[] = []
    for (let s = 0; s < SECTORS; s++) indices.push(0, 1 + s, 1 + (s + 1) % SECTORS)
    for (let r = 1; r < RINGS; r++) for (let s = 0; s < SECTORS; s++) {
      const a = 1 + (r - 1) * SECTORS + s, b = 1 + (r - 1) * SECTORS + (s + 1) % SECTORS
      const c = a + SECTORS, d = b + SECTORS
      indices.push(a, c, b, b, c, d)
    }
    this.indices = new Uint16Array(indices)
  }

  setFace(face: Landmark[] | null, project: (p: Point) => Point) {
    if (!face || face.length < 455 || !FACE_OVAL.every(index => Number.isFinite(face[index]?.x + face[index]?.y))) {
      // Brief occlusion by the pinching hand must not uncover the original face.
      return
    }
    const next = FACE_OVAL.map(index => project(face[index]))
    const reset = !this.visible
    this.oval = next.map((p, i) => reset ? p : { x: this.oval[i].x + (p.x - this.oval[i].x) * .65, y: this.oval[i].y + (p.y - this.oval[i].y) * .65 })
    const center = this.oval.reduce((p, q) => ({ x: p.x + q.x / this.oval.length, y: p.y + q.y / this.oval.length }), { x: 0, y: 0 })
    const width = Math.hypot(next[8].x - next[26].x, next[8].y - next[26].y)
    if (width < 15) { this.release(); return }
    this.radius = Math.max(18, width * .29)
    this.rest[0] = center.x; this.rest[1] = center.y
    for (let s = 0; s < SECTORS; s++) {
      const edge = smoothOval(this.oval, s / SECTORS * this.oval.length)
      for (let r = 1; r <= RINGS; r++) {
        const i = (1 + (r - 1) * SECTORS + s) * 2, t = r / RINGS
        this.rest[i] = center.x + (edge.x - center.x) * t
        this.rest[i + 1] = center.y + (edge.y - center.y) * t
      }
    }
    this.visible = true; this.faceAt = this.time
    if (reset) this.positions.set(this.rest)
  }

  setHands(hands: MagicHand[]) {
    this.hands = hands; this.handsAt = this.time
    for (const pull of this.pulls) if (pull.hand !== null) {
      const hand = hands.find(hand => hand.id === pull.hand && hand.pinch)
      if (!hand) pull.hand = null
      else pull.target = { x: hand.x, y: hand.y }
    }
    if (this.visible && this.time - this.faceAt < .3 && !this.requireOpen && !this.grabbed && this.pulls.length < 4) for (const hand of hands) {
      if (!hand.pinch || this.previousPinches.has(hand.id)) continue
      const hit = this.hit(hand)
      if (!hit) continue
      this.pulls.push({ ...hit, offset: { x: 0, y: 0 }, velocity: { x: 0, y: 0 }, anchor: { x: hand.x, y: hand.y }, target: { x: hand.x, y: hand.y }, radius: this.radius, hand: hand.id })
      break
    }
    this.previousPinches = new Set(hands.filter(hand => hand.pinch).map(hand => hand.id))
    if (!this.previousPinches.size) this.requireOpen = false
  }

  private hit(point: Point): Pick<Pull, 'triangle' | 'weights'> | null {
    for (let i = this.indices.length - 3; i >= 0; i -= 3) {
      const a = this.indices[i], b = this.indices[i + 1], c = this.indices[i + 2], p = this.positions
      const ax = p[a * 2], ay = p[a * 2 + 1], bx = p[b * 2], by = p[b * 2 + 1], cx = p[c * 2], cy = p[c * 2 + 1]
      const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
      if (Math.abs(det) < .00001) continue
      const u = ((by - cy) * (point.x - cx) + (cx - bx) * (point.y - cy)) / det
      const v = ((cy - ay) * (point.x - cx) + (ax - cx) * (point.y - cy)) / det
      if (u >= 0 && v >= 0 && u + v <= 1) return { triangle: [a, b, c], weights: [u, v, 1 - u - v] }
    }
    return null
  }

  release() { for (const pull of this.pulls) pull.hand = null }
  reset() {
    this.requireOpen = true
    this.pulls = []; this.previousPinches.clear(); this.hands = []; this.visible = false; this.oval = []
    this.faceAt = -Infinity; this.handsAt = -Infinity
  }

  step(dt: number) {
    dt = Math.max(0, Math.min(.05, dt)); this.time += dt
    if (this.time - this.handsAt > .25) { this.release(); this.hands = []; this.previousPinches.clear() }
    // Keep a short hold through hand occlusion; then remove both layers together.
    if (this.time - this.faceAt > .65) { this.visible = false; this.pulls = []; return }
    this.positions.set(this.rest)
    for (const pull of this.pulls) {
      const anchor = { x: 0, y: 0 }
      pull.triangle.forEach((index, i) => { anchor.x += this.positions[index * 2] * pull.weights[i]; anchor.y += this.positions[index * 2 + 1] * pull.weights[i] })
      pull.anchor = anchor
      if (pull.hand !== null) {
        pull.offset.x = pull.target.x - anchor.x; pull.offset.y = pull.target.y - anchor.y
        pull.velocity = { x: 0, y: 0 }
      } else {
        // Exact underdamped spring solution: stable at varying display frame rates.
        const damping = 8, frequency = 19, decay = Math.exp(-damping * dt), cos = Math.cos(frequency * dt), sin = Math.sin(frequency * dt)
        for (const axis of ['x', 'y'] as const) {
          const x = pull.offset[axis], v = pull.velocity[axis], b = (v + damping * x) / frequency
          pull.offset[axis] = decay * (x * cos + b * sin)
          pull.velocity[axis] = decay * (v * cos - (damping * b + frequency * x) * sin)
        }
      }
      for (let i = 0; i < this.positions.length; i += 2) {
        const p = rubberWarp(this.positions[i], this.positions[i + 1], anchor, pull.offset, pull.radius)
        this.positions[i] = p.x; this.positions[i + 1] = p.y
      }
    }
    this.pulls = this.pulls.filter(pull => pull.hand !== null || Math.hypot(pull.offset.x, pull.offset.y) + Math.hypot(pull.velocity.x, pull.velocity.y) > .12)
  }
}
