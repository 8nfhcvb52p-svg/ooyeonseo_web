import type { Landmark, Point } from './magic-world.ts'

export type CoverPhase = 'idle' | 'covering' | 'covered' | 'uncovering'
const cross = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)

function hull(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y)
  const half = (list: Point[]) => {
    const result: Point[] = []
    for (const point of list) {
      while (result.length >= 2 && cross(result[result.length - 2], result[result.length - 1], point) <= 0) result.pop()
      result.push(point)
    }
    return result.slice(0, -1)
  }
  return [...half(sorted), ...half(sorted.reverse())]
}

function visibleArea(polygon: Point[]) {
  // Clip to the displayed camera crop, including palms partly outside the frame.
  for (const axis of ['x', 'y'] as const) for (const boundary of [0, 1]) {
    const input = polygon; polygon = []
    const inside = (point: Point) => boundary === 0 ? point[axis] >= 0 : point[axis] <= 1
    for (let i = 0; i < input.length; i++) {
      const a = input[i], b = input[(i + 1) % input.length]
      if (inside(a)) polygon.push(a)
      if (inside(a) !== inside(b)) {
        const t = (boundary - a[axis]) / (b[axis] - a[axis])
        polygon.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
      }
    }
  }
  return Math.abs(polygon.reduce((sum, a, i) => {
    const b = polygon[(i + 1) % polygon.length]
    return sum + a.x * b.y - b.x * a.y
  }, 0)) / 2
}

/** A nearby open palm must cover the middle of the actual camera viewport. */
export function palmCoversView(hands: Landmark[][], project: (point: Point) => Point = point => point, aspect = 1): boolean {
  return hands.some(hand => {
    if (hand.length < 21) return false
    const points = hand.map(project)
    if (points.some(point => !Number.isFinite(point.x + point.y))) return false
    const distance = (a: number, b: number) => Math.hypot(points[a].x - points[b].x, (points[a].y - points[b].y) * aspect)
    const palmWidth = distance(5, 17)
    if (palmWidth < .01 || distance(4, 8) < palmWidth * .55) return false
    const extended = [[8, 6], [12, 10], [16, 14], [20, 18]].filter(([tip, pip]) => distance(tip, 0) > distance(pip, 0) * 1.1).length
    if (extended < 3) return false
    const palm = hull([0, 1, 5, 9, 13, 17].map(index => points[index]))
    if (palm.length < 3 || palm.some((point, i) => cross(point, palm[(i + 1) % palm.length], { x: .5, y: .5 }) < 0)) return false
    return visibleArea(palm) >= .10
  })
}

/** Cover, then uncover: missing face/hand detections alone never initiate a restart. */
export class PalmCoverReset {
  phase: CoverPhase = 'idle'
  private startedAt = 0
  private lastPalmAt = 0
  private clearAt = 0
  private lastAt = -Infinity
  private samples = 0
  private cooldownUntil = 0

  update(palm: boolean, faceVisible: boolean, now: number): boolean {
    if (now - this.lastAt > 500 && this.phase !== 'covered') this.phase = 'idle'
    this.lastAt = now
    if (now < this.cooldownUntil) return false
    if (this.phase === 'idle') {
      if (palm) { this.phase = 'covering'; this.startedAt = now; this.lastPalmAt = now; this.samples = 1 }
    } else if (this.phase === 'covering') {
      if (palm) { this.lastPalmAt = now; this.samples++ }
      // At lens distance MediaPipe may lose the hand as well as the face.
      const occluded = !faceVisible && this.samples >= 2 && now - this.lastPalmAt < 700
      if (!palm && !occluded) this.phase = 'idle'
      else if (now - this.startedAt >= 220) this.phase = 'covered'
    } else if (palm || !faceVisible) {
      this.phase = 'covered'
    } else if (this.phase === 'covered') {
      this.phase = 'uncovering'; this.clearAt = now
    } else if (now - this.clearAt >= 250) {
      this.phase = 'idle'; this.cooldownUntil = now + 1200
      return true
    }
    return false
  }

  clear() { this.phase = 'idle'; this.lastAt = -Infinity; this.samples = 0; this.cooldownUntil = 0 }
}
