// Frozen pre-optimization implementation for numerical and pixel parity checks.
export interface Point { x: number; y: number }
export interface FingerContact extends Point { id: number }
export const FINGERTIPS = [4, 8, 12, 16, 20] as const

/** The same centered object-fit: cover transform used by the camera shader. */
export function cameraCover(videoWidth: number, videoHeight: number, width: number, height: number) {
  const ratio = (width / height) / (videoWidth / videoHeight)
  return { x: Math.min(1, ratio), y: Math.min(1, 1 / ratio) }
}

export function cameraToSurface(point: Point, cover: Point): Point {
  return { x: ((1 - point.x) - .5) / cover.x + .5, y: (point.y - .5) / cover.y + .5 }
}

/** Match wrists by distance, independently of MediaPipe's result order/handedness. */
export class FingerTracker {
  private previous: { id: number; wrist: Point }[] = []
  private nextId = 0

  update(hands: Point[][]): FingerContact[] {
    const valid = hands.slice(0, 2).filter(hand => hand.length >= 21)
    const pairs = valid.flatMap((hand, index) => this.previous.map(previous => ({
      index, previous, distance: Math.hypot(hand[0].x - previous.wrist.x, hand[0].y - previous.wrist.y),
    }))).sort((a, b) => a.distance - b.distance)
    const matched = new Map<number, number>()
    const used = new Set<number>()
    for (const pair of pairs) {
      if (pair.distance > .3 || matched.has(pair.index) || used.has(pair.previous.id)) continue
      matched.set(pair.index, pair.previous.id); used.add(pair.previous.id)
    }
    this.previous = valid.map((hand, index) => ({ id: matched.get(index) ?? this.nextId++, wrist: hand[0] }))
    return valid.flatMap((hand, index) => FINGERTIPS.map((tip, finger) => ({ ...hand[tip], id: this.previous[index].id * 5 + finger })))
  }

  clear() { this.previous = [] }
}

/** Fixed-step 2D wave equation. The shared height field carries interference and wakes. */
export class WaterSurface {
  readonly width: number
  readonly height: number
  readonly heights: Float32Array
  private velocities: Float32Array

  constructor(width: number, height: number) {
    const scale = 320 / Math.max(width, height)
    this.width = Math.max(24, Math.round(width * scale))
    this.height = Math.max(24, Math.round(height * scale))
    this.heights = new Float32Array(this.width * this.height)
    this.velocities = new Float32Array(this.heights.length)
  }

  disturb(from: Point, to: Point, strength: number) {
    const x0 = from.x * (this.width - 1), y0 = from.y * (this.height - 1)
    const x1 = to.x * (this.width - 1), y1 = to.y * (this.height - 1)
    const distance = Math.hypot(x1 - x0, y1 - y0)
    const steps = Math.min(100, Math.max(1, Math.ceil(distance / 1.5)))
    const radius = 2.7
    for (let step = 1; step <= steps; step++) {
      const x = x0 + (x1 - x0) * step / steps, y = y0 + (y1 - y0) * step / steps
      for (let row = Math.max(1, Math.floor(y - radius * 3)); row <= Math.min(this.height - 2, y + radius * 3); row++) {
        for (let col = Math.max(1, Math.floor(x - radius * 3)); col <= Math.min(this.width - 2, x + radius * 3); col++) {
          const d = ((col - x) ** 2 + (row - y) ** 2) / (radius * radius)
          // A depression with raised sides makes a fingertip part the water.
          const impulse = (Math.exp(-d * .45) * .32 - Math.exp(-d * 1.6)) * strength
          const index = row * this.width + col
          this.heights[index] = Math.max(-4, Math.min(4, this.heights[index] + impulse))
        }
      }
    }
  }

  step() {
    const w = this.width, h = this.height, values = this.heights, velocity = this.velocities
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x
        const laplacian = values[i - 1] + values[i + 1] + values[i - w] + values[i + w] - 4 * values[i]
        // Absorb waves near the boundary rather than reflecting a hard rectangular edge.
        const edge = Math.min(x, y, w - 1 - x, h - 1 - y)
        velocity[i] = (velocity[i] + laplacian * .22) * (edge < 10 ? .86 + edge * .013 : .99)
      }
    }
    for (let i = 0; i < values.length; i++) values[i] += velocity[i]
  }

  clear() { this.heights.fill(0); this.velocities.fill(0) }
}
