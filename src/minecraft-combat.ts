import { cameraCover } from './water-surface.ts'
import type { HumanMask } from './snow-physics.ts'

export const SWING_SECONDS = 6 / 20
export const HURT_SECONDS = 10 / 20
export const MAX_HITS = 5
export const DEATH_SECONDS = 1.4
export const MASK_MAX_AGE = .45
export interface Aim { x: number; y: number }

/** Java's default six-tick swing, using the same nonlinear phase functions. */
export function swordSwing(progress: number) {
  const t = Math.max(0, Math.min(1, progress)), root = Math.sqrt(t)
  const arc = Math.sin(root * Math.PI), twist = Math.sin(t * t * Math.PI)
  return {
    x: -.4 * arc, y: .2 * Math.sin(root * Math.PI * 2), z: -.2 * Math.sin(t * Math.PI),
    yaw: 45 - 20 * twist, roll: -20 * arc, pitch: -80 * arc,
  }
}

/** Inverse of the mirrored object-fit: cover video transform, in normalized units. */
export function personAt(mask: HumanMask | undefined, point: Aim, viewport: Aim, video: Aim): boolean {
  if (!mask || mask.width < 2 || mask.height < 2 || mask.data.length !== mask.width * mask.height || point.x < 0 || point.x > 1 || point.y < 0 || point.y > 1) return false
  const cover = cameraCover(video.x, video.y, viewport.x, viewport.y)
  const x = 1 - ((point.x - .5) * cover.x + .5), y = (point.y - .5) * cover.y + .5
  const column = Math.max(0, Math.min(mask.width - 1, Math.floor(x * mask.width)))
  const row = Math.max(0, Math.min(mask.height - 1, Math.floor(y * mask.height)))
  return mask.data[row * mask.width + column] >= 140
}

export class MinecraftCombat {
  attacks = 0
  hits = 0
  mask?: HumanMask
  maskAt = -Infinity
  swingAt = -Infinity
  hurtAt = -Infinity
  deathAt = Infinity
  aim: Aim = { x: .5, y: .5 }
  viewport: Aim = { x: 1280, y: 720 }
  video: Aim = { x: 1280, y: 720 }
  get health() { return Math.max(0, 20 - this.hits * 4) }
  get defeated() { return this.hits >= MAX_HITS }
  get crackStage() { return this.hits ? Math.min(9, this.hits * 2 - 1) : -1 }
  deathProgress(now: number) { return this.defeated ? Math.max(0, Math.min(1, (now - this.deathAt - .15) / DEATH_SECONDS)) : 0 }
  life(now: number): 'alive' | 'dying' | 'dead' { return !this.defeated ? 'alive' : this.deathProgress(now) < 1 ? 'dying' : 'dead' }
  setMask(mask: HumanMask, now: number) { this.mask = mask; this.maskAt = now }
  hasMask(now: number) { return !!this.mask && now - this.maskAt <= MASK_MAX_AGE }
  targeted(now: number) { return !this.defeated && this.hasMask(now) && personAt(this.mask, { x: .5, y: .5 }, this.viewport, this.video) }
  progress(now: number) { return Math.min(1, Math.max(0, (now - this.swingAt) / SWING_SECONDS)) }
  hurt(now: number) { return this.hasMask(now) && now - this.hurtAt < HURT_SECONDS ? .3 : 0 }
  attack(now: number, aim: Aim) {
    this.attacks++
    // Vanilla does not restart a swing during its first half.
    if (now - this.swingAt >= SWING_SECONDS / 2) { this.swingAt = now; this.aim = aim }
    const hit = this.targeted(now)
    if (hit) { this.hits++; this.hurtAt = now; if (this.defeated) this.deathAt = now }
    return hit
  }
  revive() { this.swingAt = -Infinity; this.hurtAt = -Infinity; this.deathAt = Infinity; this.attacks = 0; this.hits = 0 }
  reset() { this.revive(); this.mask = undefined; this.maskAt = -Infinity; this.swingAt = -Infinity; this.hurtAt = -Infinity; this.attacks = 0; this.hits = 0 }
}
