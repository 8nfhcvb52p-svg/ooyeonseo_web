import type { Point } from './water-surface.ts'

export interface HumanMask { width: number; height: number; data: Uint8Array }
export interface Cloud extends Point { id: number; radius: number; until: number; cooldown: number; seed: number; emission: number }
export interface Snowflake extends Point { vx: number; vy: number; radius: number; phase: number; age: number; supported: boolean; maskVersion: number }

const ROOT_TWO = Math.SQRT2

/** Signed distance to the actual segmented silhouette, including arms and internal gaps. */
export class HumanCollider {
  readonly columns: number
  readonly rows: number
  readonly cell: number
  readonly field: Float32Array
  readonly person: Uint8Array
  active = false
  version = 0
  private outside: Float32Array
  private inside: Float32Array
  private width: number
  private height: number

  constructor(width: number, height: number) {
    this.width = width; this.height = height
    this.cell = Math.max(width, height) / 240
    this.columns = Math.ceil(width / this.cell) + 1; this.rows = Math.ceil(height / this.cell) + 1
    const count = this.columns * this.rows
    this.field = new Float32Array(count); this.person = new Uint8Array(count)
    this.outside = new Float32Array(count); this.inside = new Float32Array(count)
    this.clear()
  }

  update(mask: HumanMask, cover: Point) {
    const { width: mw, height: mh, data } = mask
    if (mw < 2 || mh < 2 || data.length !== mw * mh) { this.clear(); return }
    let foreground = 0
    const w = this.columns, h = this.rows
    for (let y = 0; y < h; y++) {
      const sy = Math.min(mh - 1, Math.max(0, ((y * this.cell / this.height - .5) * cover.y + .5) * (mh - 1)))
      const y0 = Math.floor(sy), y1 = Math.min(mh - 1, y0 + 1), fy = sy - y0
      for (let x = 0; x < w; x++) {
        const sx = Math.min(mw - 1, Math.max(0, (1 - ((x * this.cell / this.width - .5) * cover.x + .5)) * (mw - 1)))
        const x0 = Math.floor(sx), x1 = Math.min(mw - 1, x0 + 1), fx = sx - x0, i = y * w + x
        const top = data[y0 * mw + x0] * (1 - fx) + data[y0 * mw + x1] * fx
        const bottom = data[y1 * mw + x0] * (1 - fx) + data[y1 * mw + x1] * fx
        // Hysteresis prevents a low-confidence contour from shaking a resting snow pile.
        const solid = top * (1 - fy) + bottom * fy > (this.person[i] ? 112 : 142)
        this.person[i] = Number(solid); foreground += Number(solid)
        this.outside[i] = solid ? 0 : 1e6
        this.inside[i] = solid ? (x === 0 || y === 0 || x === w - 1 || y === h - 1 ? 1 : 1e6) : 0
      }
    }
    this.active = foreground > this.person.length * .003
    this.version++
    if (!this.active) { this.field.fill(10000); return }
    this.distanceTransform(this.outside); this.distanceTransform(this.inside)
    for (let i = 0; i < this.field.length; i++) {
      this.field[i] = (this.person[i] ? .5 - this.inside[i] : this.outside[i] - .5) * this.cell
    }
  }

  private distanceTransform(values: Float32Array) {
    const w = this.columns, h = this.rows
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x
      let distance = values[i]
      if (x) distance = Math.min(distance, values[i - 1] + 1)
      if (y) {
        distance = Math.min(distance, values[i - w] + 1)
        if (x) distance = Math.min(distance, values[i - w - 1] + ROOT_TWO)
        if (x < w - 1) distance = Math.min(distance, values[i - w + 1] + ROOT_TWO)
      }
      values[i] = distance
    }
    for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x
      let distance = values[i]
      if (x < w - 1) distance = Math.min(distance, values[i + 1] + 1)
      if (y < h - 1) {
        distance = Math.min(distance, values[i + w] + 1)
        if (x) distance = Math.min(distance, values[i + w - 1] + ROOT_TWO)
        if (x < w - 1) distance = Math.min(distance, values[i + w + 1] + ROOT_TWO)
      }
      values[i] = distance
    }
  }

  sample(x: number, y: number) {
    if (!this.active || x < 0 || y < 0 || x > this.width || y > this.height) return 10000
    const gx = x / this.cell, gy = y / this.cell, x0 = Math.floor(gx), y0 = Math.floor(gy)
    const x1 = Math.min(this.columns - 1, x0 + 1), y1 = Math.min(this.rows - 1, y0 + 1)
    const fx = gx - x0, fy = gy - y0, w = this.columns
    return (this.field[y0 * w + x0] * (1 - fx) + this.field[y0 * w + x1] * fx) * (1 - fy)
      + (this.field[y1 * w + x0] * (1 - fx) + this.field[y1 * w + x1] * fx) * fy
  }

  normal(x: number, y: number): Point {
    // Average the contour normal across a few mask cells, avoiding tiny raster ledges.
    const span = this.cell * 2.5
    const dx = this.sample(x + span, y) - this.sample(x - span, y)
    const dy = this.sample(x, y + span) - this.sample(x, y - span)
    const length = Math.hypot(dx, dy)
    return length > .001 ? { x: dx / length, y: dy / length } : { x: 0, y: -1 }
  }

  clear() { this.active = false; this.person.fill(0); this.field.fill(10000); this.version++ }
}

export class SnowWorld {
  readonly particles: Snowflake[] = []
  readonly clouds: Cloud[]
  collider: HumanCollider
  time = 0
  pokes = 0
  private width: number
  private height: number
  private random: () => number
  private pool: Snowflake[] = []
  private heads: Int32Array
  private next = new Int32Array(1600)
  private hashColumns: number
  private occupied = new Map<number, Set<number>>()

  constructor(width: number, height: number, random = Math.random) {
    this.width = width; this.height = height; this.random = random
    this.collider = new HumanCollider(width, height)
    this.hashColumns = Math.ceil(width / 10) + 2
    this.heads = new Int32Array(this.hashColumns * (Math.ceil(height / 10) + 2))
    this.clouds = Array.from({ length: 5 }, (_, id) => ({ id, x: 0, y: 0, radius: Math.min(90, width * .105), until: 0, cooldown: 0, seed: id * 1.79, emission: 0 }))
    this.moveClouds()
  }

  private moveClouds() {
    const top = this.width < 700 ? 215 : this.height < 650 ? 140 : 260
    for (const cloud of this.clouds) {
      const base = (cloud.id + .5) / this.clouds.length
      cloud.x = this.width * base + Math.sin(this.time * .19 + cloud.seed) * this.width * .045
      cloud.y = top + (cloud.id % 2) * 68 + Math.sin(this.time * .32 + cloud.seed) * 12
    }
  }

  /** Only entering a cloud triggers it; holding a finger inside never repeats a poke. */
  touch(id: number, point: Point) {
    const previous = this.occupied.get(id) ?? new Set<number>(), current = new Set<number>()
    let poked = false
    for (const cloud of this.clouds) {
      const distance = ((point.x - cloud.x) / (cloud.radius * 1.05)) ** 2 + ((point.y - cloud.y) / (cloud.radius * .6)) ** 2
      if (distance > 1) continue
      current.add(cloud.id)
      if (!previous.has(cloud.id) && this.time >= cloud.cooldown) { this.poke(cloud.id); poked = true }
    }
    this.occupied.set(id, current)
    return poked
  }

  release(id: number) { this.occupied.delete(id) }

  poke(id: number) {
    const cloud = this.clouds[id]
    if (!cloud || this.time < cloud.cooldown) return
    cloud.until = Math.min(this.time + 11, Math.max(this.time + 7, cloud.until + 3))
    cloud.cooldown = this.time + .7; this.pokes++
  }

  get snowing() { return this.clouds.some(cloud => cloud.until > this.time) || this.particles.some(particle => !particle.supported) }
  get settled() { let count = 0; for (const particle of this.particles) if (particle.supported) count++; return count }

  spawn(x: number, y: number, radius = 1.5 + this.random() * 1.8) {
    if (this.particles.length >= 1600) return
    const particle = this.pool.pop() ?? {} as Snowflake
    particle.x = x; particle.y = y; particle.vx = (this.random() - .5) * 12; particle.vy = 8 + this.random() * 13
    particle.radius = radius; particle.phase = this.random() * Math.PI * 2
    particle.age = 0; particle.supported = false; particle.maskVersion = this.collider.version
    this.particles.push(particle)
    return particle
  }

  step(dt: number) {
    this.time += dt; this.moveClouds()
    for (const cloud of this.clouds) if (cloud.until > this.time) {
      cloud.emission += dt * 40
      while (cloud.emission >= 1) {
        cloud.emission--
        this.spawn(cloud.x + (this.random() - .5) * cloud.radius * 1.5, cloud.y + cloud.radius * .32)
      }
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const particle = this.particles[i]
      particle.age += dt; particle.supported = false
      if (particle.age > 36 || particle.y > this.height + 25 || particle.x < -35 || particle.x > this.width + 35) {
        this.pool.push(particle); this.particles[i] = this.particles[this.particles.length - 1]; this.particles.pop(); continue
      }
      particle.vx += Math.sin(this.time * 1.35 + particle.phase) * 12 * dt
      particle.vx *= 1 / (1 + .7 * dt)
      particle.vy = (particle.vy + 95 * dt) / (1 + 1.35 * dt)
      particle.x += particle.vx * dt; particle.y += particle.vy * dt
      this.resolveBody(particle)
    }
    // A spatial hash limits pile contacts to neighboring flakes, not all pairs.
    if (!this.particles.some(particle => particle.supported)) return
    for (let iteration = 0; iteration < 2; iteration++) {
      this.heads.fill(-1)
      for (let i = 0; i < this.particles.length; i++) {
        const particle = this.particles[i]
        const col = Math.max(0, Math.min(this.hashColumns - 1, Math.floor(particle.x / 10) + 1))
        const row = Math.max(0, Math.min(this.heads.length / this.hashColumns - 1, Math.floor(particle.y / 10) + 1))
        const cell = row * this.hashColumns + col
        this.next[i] = this.heads[cell]; this.heads[cell] = i
      }
      for (let i = 0; i < this.particles.length; i++) {
        const a = this.particles[i]
        const col = Math.floor(a.x / 10) + 1, row = Math.floor(a.y / 10) + 1
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const cell = (row + dy) * this.hashColumns + col + dx
          if (col + dx < 0 || col + dx >= this.hashColumns || cell < 0 || cell >= this.heads.length) continue
          for (let j = this.heads[cell]; j !== -1; j = this.next[j]) {
            if (j <= i) continue
            const b = this.particles[j]
            if (!a.supported && !b.supported) continue
            this.resolvePair(a, b)
          }
        }
      }
      for (const particle of this.particles) this.resolveBody(particle)
    }
  }

  private resolveBody(particle: Snowflake) {
    const distance = this.collider.sample(particle.x, particle.y)
    if (distance >= particle.radius + .1) return
    const n = this.collider.normal(particle.x, particle.y)
    const penetration = Math.min(45, Math.max(0, particle.radius - distance))
    particle.x += n.x * penetration; particle.y += n.y * penetration
    const vn = particle.vx * n.x + particle.vy * n.y
    const tx = -n.y, ty = n.x
    let tangent = particle.vx * tx + particle.vy * ty
    if (vn < 0) {
      // Coulomb friction: tangent impulse is bounded by the normal collision impulse.
      const friction = -vn * .68
      tangent = Math.sign(tangent) * Math.max(0, Math.abs(tangent) - friction)
      const rebound = -vn > 12 ? -vn * .06 : 0
      particle.vx = tx * tangent + n.x * rebound; particle.vy = ty * tangent + n.y * rebound
    }
    if (n.y < -.12 && Math.abs(vn) < 18) particle.supported = true
    particle.maskVersion = this.collider.version
  }

  private resolvePair(a: Snowflake, b: Snowflake) {
    const dx = b.x - a.x, dy = b.y - a.y, radius = a.radius + b.radius
    const squared = dx * dx + dy * dy
    if (squared >= radius * radius) return
    const length = Math.sqrt(squared), nx = length > .001 ? dx / length : 1, ny = length > .001 ? dy / length : 0
    const push = (radius - length) * .5
    a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push
    const relative = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
    if (relative < 0) {
      const impulse = -relative * .51
      a.vx -= nx * impulse; a.vy -= ny * impulse; b.vx += nx * impulse; b.vy += ny * impulse
      const tangent = (b.vx - a.vx) * -ny + (b.vy - a.vy) * nx
      const friction = Math.max(-impulse * .55, Math.min(impulse * .55, -tangent * .5))
      a.vx += ny * friction; a.vy -= nx * friction; b.vx -= ny * friction; b.vy += nx * friction
    }
    if (a.supported && ny < -.15) b.supported = true
    if (b.supported && ny > .15) a.supported = true
  }

  clear() {
    this.pool.push(...this.particles); this.particles.length = 0; this.occupied.clear(); this.pokes = 0
    for (const cloud of this.clouds) { cloud.until = 0; cloud.emission = 0; cloud.cooldown = 0 }
  }
}
