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
  private damping: Float64Array
  private raisedX = new Float64Array(20)
  private depressedX = new Float64Array(20)
  active = false
  version = 0

  constructor(width: number, height: number) {
    const scale = 320 / Math.max(width, height)
    this.width = Math.max(24, Math.round(width * scale))
    this.height = Math.max(24, Math.round(height * scale))
    this.heights = new Float32Array(this.width * this.height)
    this.velocities = new Float32Array(this.heights.length)
    this.damping = new Float64Array(this.heights.length)
    for (let y = 1; y < this.height - 1; y++) {
      for (let x = 1; x < this.width - 1; x++) {
        const edge = Math.min(x, y, this.width - 1 - x, this.height - 1 - y)
        this.damping[y * this.width + x] = edge < 10 ? .86 + edge * .013 : .99
      }
    }
  }

  disturb(from: Point, to: Point, strength: number) {
    const x0 = from.x * (this.width - 1), y0 = from.y * (this.height - 1)
    const x1 = to.x * (this.width - 1), y1 = to.y * (this.height - 1)
    const distance = Math.hypot(x1 - x0, y1 - y0)
    const steps = Math.min(100, Math.max(1, Math.ceil(distance / 1.5)))
    const radius = 2.7
    let changed = false
    for (let step = 1; step <= steps; step++) {
      const x = x0 + (x1 - x0) * step / steps, y = y0 + (y1 - y0) * step / steps
      const firstCol = Math.max(1, Math.floor(x - radius * 3))
      const lastCol = Math.min(this.width - 2, Math.floor(x + radius * 3))
      const firstRow = Math.max(1, Math.floor(y - radius * 3))
      const lastRow = Math.min(this.height - 2, Math.floor(y + radius * 3))
      if (firstCol > lastCol || firstRow > lastRow || strength === 0) continue
      changed = true
      // The exact same Gaussian is separable: exp(a + b) = exp(a) * exp(b).
      // Evaluate exponentials per row/column, rather than twice per affected cell.
      for (let col = firstCol; col <= lastCol; col++) {
        const d = (col - x) ** 2 / (radius * radius)
        this.raisedX[col - firstCol] = Math.exp(-d * .45)
        this.depressedX[col - firstCol] = Math.exp(-d * 1.6)
      }
      for (let row = firstRow; row <= lastRow; row++) {
        const d = (row - y) ** 2 / (radius * radius)
        const raisedY = Math.exp(-d * .45) * .32, depressedY = Math.exp(-d * 1.6)
        const offset = row * this.width
        for (let col = firstCol; col <= lastCol; col++) {
          // A depression with raised sides makes a fingertip part the water.
          const impulse = (this.raisedX[col - firstCol] * raisedY - this.depressedX[col - firstCol] * depressedY) * strength
          const index = offset + col
          this.heights[index] = Math.max(-4, Math.min(4, this.heights[index] + impulse))
        }
      }
    }
    if (changed) { this.active = true; this.version++ }
  }

  step() {
    if (!this.active) return
    const w = this.width, h = this.height, values = this.heights, velocity = this.velocities
    for (let y = 1; y < h - 1; y++) {
      const end = (y + 1) * w - 1
      for (let i = y * w + 1; i < end; i++) {
        const laplacian = values[i - 1] + values[i + 1] + values[i - w] + values[i + w] - 4 * values[i]
        // Absorb waves near the boundary rather than reflecting a hard rectangular edge.
        velocity[i] = (velocity[i] + laplacian * .22) * this.damping[i]
      }
    }
    for (let i = 0; i < values.length; i++) values[i] += velocity[i]
    this.version++
  }

  clear() {
    if (!this.active) return
    this.heights.fill(0); this.velocities.fill(0)
    this.active = false; this.version++
  }
}
