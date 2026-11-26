import type { HumanMask } from './snow-physics.ts'

interface Level { width: number; height: number; color: Float32Array; weight: Float32Array }

/** Keep observed background, never the person. A push/pull pyramid fills unseen
 * regions from surrounding background without copying human pixels into them. */
export class MinecraftBackground {
  width = 0
  height = 0
  private clean = new Uint8ClampedArray(0)
  private known = new Uint8Array(0)
  pixels = new Uint8ClampedArray(0)

  clear() { this.width = 0; this.height = 0; this.clean = new Uint8ClampedArray(0); this.known = new Uint8Array(0); this.pixels = new Uint8ClampedArray(0) }

  update(mask: HumanMask, frame: Uint8ClampedArray): Uint8ClampedArray {
    const { width, height, data } = mask, count = width * height
    if (frame.length !== count * 4 || data.length !== count) throw new Error('Background and HumanSeg dimensions differ')
    if (width !== this.width || height !== this.height) {
      this.clear(); this.width = width; this.height = height
      this.clean = new Uint8ClampedArray(count * 4); this.known = new Uint8Array(count); this.pixels = new Uint8ClampedArray(count * 4)
    }
    // Dilate conservatively: mixed hair/skin boundary pixels are not clean background.
    const matte = new Uint8Array(count)
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      let confidence = 0
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const sx = x + dx, sy = y + dy
        if (sx >= 0 && sy >= 0 && sx < width && sy < height) confidence = Math.max(confidence, data[sy * width + sx])
      }
      const i = y * width + x
      matte[i] = Math.min(255, Math.max(0, (confidence - 50) / 80 * 255))
      if (confidence < 50) { this.clean.set(frame.subarray(i * 4, i * 4 + 4), i * 4); this.known[i] = 1 }
    }
    const base: Level = { width, height, color: new Float32Array(count * 3), weight: new Float32Array(count) }
    let knownCount = 0
    for (let i = 0; i < count; i++) if (this.known[i]) {
      base.weight[i] = 1; knownCount++
      for (let c = 0; c < 3; c++) base.color[i * 3 + c] = this.clean[i * 4 + c]
    }
    // If the person fills the whole lens, retain a neutral room tone rather than skin.
    if (!knownCount) for (let i = 0; i < count; i++) {
      base.weight[i] = 1; base.color.set([112, 117, 109], i * 3)
    }
    const levels = [base]
    while (levels.at(-1)!.width > 1 || levels.at(-1)!.height > 1) {
      const parent = levels.at(-1)!, w = Math.ceil(parent.width / 2), h = Math.ceil(parent.height / 2)
      const level: Level = { width: w, height: h, color: new Float32Array(w * h * 3), weight: new Float32Array(w * h) }
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x
        let total = 0
        for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
          const sx = x * 2 + dx, sy = y * 2 + dy
          if (sx >= parent.width || sy >= parent.height) continue
          const source = sy * parent.width + sx, weight = parent.weight[source]
          total += weight
          for (let c = 0; c < 3; c++) level.color[i * 3 + c] += parent.color[source * 3 + c] * weight
        }
        level.weight[i] = total / 4
        if (total) for (let c = 0; c < 3; c++) level.color[i * 3 + c] /= total
      }
      levels.push(level)
    }
    for (let l = levels.length - 2; l >= 0; l--) {
      const level = levels[l], parent = levels[l + 1]
      for (let y = 0; y < level.height; y++) for (let x = 0; x < level.width; x++) {
        const i = y * level.width + x
        if (level.weight[i] > 0) continue
        const px = Math.max(0, Math.min(parent.width - 1, (x + .5) / 2 - .5)), py = Math.max(0, Math.min(parent.height - 1, (y + .5) / 2 - .5))
        const x0 = Math.floor(px), y0 = Math.floor(py), x1 = Math.min(parent.width - 1, x0 + 1), y1 = Math.min(parent.height - 1, y0 + 1)
        const fx = px - x0, fy = py - y0
        for (let c = 0; c < 3; c++) {
          const top = parent.color[(y0 * parent.width + x0) * 3 + c] * (1 - fx) + parent.color[(y0 * parent.width + x1) * 3 + c] * fx
          const bottom = parent.color[(y1 * parent.width + x0) * 3 + c] * (1 - fx) + parent.color[(y1 * parent.width + x1) * 3 + c] * fx
          level.color[i * 3 + c] = top * (1 - fy) + bottom * fy
        }
      }
    }
    for (let i = 0; i < count; i++) {
      for (let c = 0; c < 3; c++) this.pixels[i * 4 + c] = base.color[i * 3 + c]
      this.pixels[i * 4 + 3] = matte[i]
    }
    return this.pixels
  }
}
