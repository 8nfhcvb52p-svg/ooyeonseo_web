import type { Point } from './water-surface.ts'

export interface Mouth extends Point { width: number; openness: number }

export function mouthFromLandmarks(points: Point[], aspect: number): Mouth | null {
  if (points.length < 292) return null
  const upper = points[13], lower = points[14], left = points[61], right = points[291]
  const width = Math.hypot((right.x - left.x) * aspect, right.y - left.y)
  return { x: (upper.x + lower.x) * .5, y: (upper.y + lower.y) * .5,
    width: Math.abs(right.x - left.x), openness: Math.hypot((upper.x - lower.x) * aspect, upper.y - lower.y) / Math.max(.005, width) }
}

/** A small humidity field; the camera shader uses it as a real blur mask. */
export class BreathFog {
  readonly columns: number
  readonly rows: number
  readonly density: Float32Array
  readonly pixels: Uint8Array
  version = 0
  active = false
  private scratch: Float32Array
  private width: number
  private height: number

  constructor(width: number, height: number) {
    this.width = width; this.height = height
    const scale = 240 / Math.max(width, height)
    this.columns = Math.max(24, Math.round(width * scale)); this.rows = Math.max(24, Math.round(height * scale))
    this.density = new Float32Array(this.columns * this.rows)
    this.pixels = new Uint8Array(this.density.length); this.scratch = new Float32Array(this.density.length)
  }

  breathe(point: Point, mouthWidth: number, amount: number) {
    const radius = Math.max(50, Math.min(145, mouthWidth * 2.8))
    const x0 = Math.max(0, Math.floor((point.x - radius * 1.8) / this.width * this.columns))
    const x1 = Math.min(this.columns - 1, Math.ceil((point.x + radius * 1.8) / this.width * this.columns))
    const y0 = Math.max(0, Math.floor((point.y - radius * 1.6) / this.height * this.rows))
    const y1 = Math.min(this.rows - 1, Math.ceil((point.y + radius) / this.height * this.rows))
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = (x / this.columns * this.width - point.x) / radius
      const dy = (y / this.rows * this.height - point.y + radius * .18) / (radius * .75)
      const weight = Math.exp(-(dx * dx + dy * dy) * 1.7)
      const i = y * this.columns + x
      this.density[i] = Math.min(.97, this.density[i] + weight * amount)
    }
    this.active = true; this.version++
  }

  erase(from: Point, to: Point, radius = 15) {
    if (!this.active) return
    const dx = to.x - from.x, dy = to.y - from.y, lengthSquared = dx * dx + dy * dy
    const x0 = Math.max(0, Math.floor((Math.min(from.x, to.x) - radius) / this.width * this.columns))
    const x1 = Math.min(this.columns - 1, Math.ceil((Math.max(from.x, to.x) + radius) / this.width * this.columns))
    const y0 = Math.max(0, Math.floor((Math.min(from.y, to.y) - radius) / this.height * this.rows))
    const y1 = Math.min(this.rows - 1, Math.ceil((Math.max(from.y, to.y) + radius) / this.height * this.rows))
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x / this.columns * this.width, py = y / this.rows * this.height
      const t = lengthSquared ? Math.max(0, Math.min(1, ((px - from.x) * dx + (py - from.y) * dy) / lengthSquared)) : 0
      const distance = Math.hypot(px - from.x - dx * t, py - from.y - dy * t)
      const wipe = Math.max(0, Math.min(1, (radius - distance) / (radius * .25)))
      this.density[y * this.columns + x] *= 1 - wipe
    }
    this.version++
  }

  step(dt: number) {
    if (!this.active) return
    const values = this.density, w = this.columns, h = this.rows
    const fade = Math.exp(-dt / 6.2), diffusion = Math.min(.2, dt * 1.6)
    let max = 0
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, center = values[i]
      const neighbors = values[y * w + Math.max(0, x - 1)] + values[y * w + Math.min(w - 1, x + 1)]
        + values[Math.max(0, y - 1) * w + x] + values[Math.min(h - 1, y + 1) * w + x]
      const next = Math.max(0, (center + diffusion * (neighbors - 4 * center)) * fade)
      this.scratch[i] = next; this.pixels[i] = Math.round(next * 255); max = Math.max(max, next)
    }
    values.set(this.scratch); this.version++
    if (max < 1 / 512) this.clear()
  }

  clear() { this.density.fill(0); this.scratch.fill(0); this.pixels.fill(0); this.active = false; this.version++ }
}
