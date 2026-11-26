import { cameraViewport, cameraHandPoint, hangingPlacement, jointBetween } from './marionette-motion.ts'
import type { Point, PuppetPose, TrackedPuppet } from './marionette-motion.ts'

export const COSTUMES = { ruby: ['#9d343c', '#70212a'], sage: ['#65806d', '#354f41'], blue: ['#55748c', '#304c64'] } as const
export type Costume = keyof typeof COSTUMES

export class MarionetteRenderer {
  private ctx: CanvasRenderingContext2D
  private width = 1000
  private height = 650
  private scale = 1
  costume: Costume = 'ruby'
  strings = true
  private canvas: HTMLCanvasElement
  constructor(canvas: HTMLCanvasElement) { this.canvas = canvas; this.ctx = canvas.getContext('2d')! }
  resize() {
    const rect = this.canvas.getBoundingClientRect(), ratio = Math.min(devicePixelRatio || 1, 2)
    this.canvas.width = Math.round(rect.width * ratio); this.canvas.height = Math.round(rect.height * ratio)
    this.width = rect.width; this.height = rect.height; this.scale = Math.min(this.width / (this.width < 500 ? 500 : 720), this.height / 575)
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  }
  private ellipse(x: number, y: number, rx: number, ry: number, color: string | CanvasGradient) {
    const c = this.ctx; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fillStyle = color; c.fill()
  }
  private wood(x: number, y: number, rx: number, ry: number) {
    const c = this.ctx, g = c.createLinearGradient(x - rx, y, x + rx, y)
    g.addColorStop(0, '#ad794c'); g.addColorStop(.28, '#efd0a0'); g.addColorStop(.65, '#d9ab73'); g.addColorStop(1, '#9d683e')
    this.ellipse(x, y, rx, ry, g)
    c.save(); c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.clip()
    c.strokeStyle = '#8f62362b'; c.lineWidth = .65
    for (let i = -rx; i < rx; i += 5) { c.beginPath(); c.moveTo(x + i, y - ry); c.bezierCurveTo(x + i + 7, y - ry / 2, x + i - 6, y + ry / 2, x + i + 2, y + ry); c.stroke() }
    c.restore()
  }
  private segment(a: Point, b: Point, radius: number, cloth = false) {
    const c = this.ctx, angle = Math.atan2(b.y - a.y, b.x - a.x), length = Math.hypot(b.x - a.x, b.y - a.y)
    c.save(); c.translate(a.x, a.y); c.rotate(angle - Math.PI / 2)
    if (cloth) {
      const colors = COSTUMES[this.costume], g = c.createLinearGradient(-radius, 0, radius, 0)
      g.addColorStop(0, colors[1]); g.addColorStop(.4, colors[0]); g.addColorStop(1, colors[1]); c.fillStyle = g
      c.beginPath(); c.roundRect(-radius, 0, radius * 2, length, radius * .7); c.fill()
    } else this.wood(0, length / 2, radius, length / 2 + 3)
    c.restore()
  }
  private joint(p: Point, radius = 7) {
    this.wood(p.x, p.y, radius, radius); this.ellipse(p.x, p.y, 2.3, 2.3, '#755235'); this.ellipse(p.x - .7, p.y - .7, .8, .8, '#f7e1bd')
  }
  draw(pose: PuppetPose, time: number) {
    const c = this.ctx; c.clearRect(0, 0, this.width, this.height)
    c.save(); c.translate(this.width / 2, this.height / 2); c.scale(this.scale, this.scale); c.translate(0, -275)
    // Soft pools of theatre light, and a shadow that rises with the puppet.
    const light = c.createRadialGradient(0, 310, 15, 0, 310, 285)
    light.addColorStop(0, '#fff9df80'); light.addColorStop(1, '#fff9df00'); this.ellipse(0, 310, 310, 275, light)
    this.ellipse(pose.x * .7, 506, 72 - pose.lift * .16, 8, '#6349330c')
    this.ellipse(pose.x * .7, 506, 43 - pose.lift * .12, 4, '#6349330d')
    // Floating dust is deterministic and unobtrusive.
    for (let i = 0; i < 19; i++) {
      const x = Math.sin(i * 61.7) * 270, y = ((i * 79 + time * (2 + i % 3)) % 490) + 20
      this.ellipse(x, y, i % 3 === 0 ? 1.2 : .65, i % 3 === 0 ? 1.2 : .65, '#aa8c5360')
    }
    this.drawPuppet(pose)
    c.restore()
  }
  drawCamera(puppets: TrackedPuppet[], videoWidth: number, videoHeight: number) {
    const c = this.ctx; c.clearRect(0, 0, this.width, this.height)
    const viewport = cameraViewport(this.width, this.height, videoWidth, videoHeight)
    for (const puppet of puppets) {
      const hand = puppet.hand.map(point => cameraHandPoint(point, viewport))
      const placement = hangingPlacement(puppet.hand, viewport)
      // Fingers and strings share the same mirrored, letterboxed camera coordinates.
      c.strokeStyle = '#ffe5ac'; c.lineWidth = 1.5; c.shadowColor = '#26170c'; c.shadowBlur = 3
      for (const chain of [[0,1,2,3,4], [0,5,6,7,8], [5,9,10,11,12], [9,13,14,15,16], [13,17,18,19,20], [0,17]]) {
        c.beginPath(); chain.forEach((index, i) => { const p = hand[index]; if (i) c.lineTo(p.x, p.y); else c.moveTo(p.x, p.y) }); c.stroke()
      }
      for (const i of [4, 8, 12, 16, 20]) this.ellipse(hand[i].x, hand[i].y, 3, 3, '#fff2ce')
      c.shadowBlur = 0
      c.save(); c.translate(placement.x, placement.y - 85 * placement.scale); c.scale(placement.scale, placement.scale)
      const anchors = [4, 8, 12, 16, 20].map(i => ({ x: (hand[i].x - placement.x) / placement.scale, y: (hand[i].y - placement.y) / placement.scale + 85 }))
      this.drawPuppet({ ...puppet.pose, x: 0, lift: 0 }, anchors)
      c.restore()
    }
  }
  private drawPuppet(pose: PuppetPose, anchors?: Point[]) {
    const c = this.ctx
    c.save(); c.translate(anchors ? 0 : pose.x * (this.width < 500 ? .6 : 1), 0)
    const y = 235 - pose.lift, tilt = pose.tilt
    const map = (x: number, offset: number): Point => ({ x: x * Math.cos(tilt) - offset * Math.sin(tilt), y: y + x * Math.sin(tilt) + offset * Math.cos(tilt) })
    const shoulderL = map(-28, 25), shoulderR = map(28, 25), hipL = map(-17, 112), hipR = map(17, 112)
    const handL = map(-65 - pose.leftArm * 40, 130 - pose.leftArm * 155), handR = map(65 + pose.rightArm * 40, 130 - pose.rightArm * 155)
    const footL = map(-25 - pose.leftLeg * 48, 229 - pose.leftLeg * 100), footR = map(25 + pose.rightLeg * 48, 229 - pose.rightLeg * 100)
    const elbowL = jointBetween(shoulderL, handL, 59, 57, 1), elbowR = jointBetween(shoulderR, handR, 59, 57, -1)
    const kneeL = jointBetween(hipL, footL, 64, 60, 1), kneeR = jointBetween(hipR, footR, 64, 60, -1)
    if (this.strings) {
      c.lineWidth = anchors ? 2 : .8; c.strokeStyle = anchors ? '#ffedbb' : '#90765380'; c.shadowColor = '#35200b'; c.shadowBlur = anchors ? 3 : 0
      for (const [i, p] of [map(0, -20), handL, footL, footR, handR].entries()) {
        const x = [0, -72, -22, 22, 72][i], anchor = anchors?.[i] ?? { x, y: 85 + x * tilt }; c.beginPath(); c.moveTo(anchor.x, anchor.y); c.lineTo(p.x, p.y); c.stroke()
        this.ellipse(anchor.x, anchor.y, 2, 2, '#83623f')
      }
    }
    c.shadowBlur = 0
    // The real hand replaces the wooden cross-bar in camera mode.
    if (!anchors) {
    // Wooden cross-bar above the strings.
    c.save(); c.translate(0, 82); c.rotate(tilt * .7)
    c.shadowColor = '#3a251a20'; c.shadowBlur = 9; c.shadowOffsetY = 4
    this.segment({ x: -83, y: 0 }, { x: 83, y: 0 }, 6)
    this.segment({ x: -8, y: -18 }, { x: 8, y: 19 }, 6)
    c.shadowBlur = 0; this.joint({ x: 0, y: 0 }, 4); c.restore()
    }
    // Limbs are built from separate wooden pieces with visible brass pivots.
    for (const [hip, knee, foot] of [[hipL, kneeL, footL], [hipR, kneeR, footR]]) {
      this.segment(hip, knee, 12, true); this.joint(knee, 9); this.segment(knee, foot, 9)
      c.save(); c.translate(foot.x, foot.y); c.rotate(tilt); this.ellipse(hip === hipL ? -5 : 5, 3, 17, 9, '#493b33'); this.ellipse(hip === hipL ? -7 : 7, 0, 13, 5, '#695344'); c.restore()
    }
    c.save(); c.translate(0, y); c.rotate(tilt)
    this.wood(0, 107, 24, 18)
    const colors = COSTUMES[this.costume], vest = c.createLinearGradient(-30, 0, 30, 0)
    vest.addColorStop(0, colors[1]); vest.addColorStop(.4, colors[0]); vest.addColorStop(1, colors[1]); c.fillStyle = vest
    c.beginPath(); c.moveTo(-25, 19); c.quadraticCurveTo(-36, 45, -25, 96); c.quadraticCurveTo(0, 111, 25, 96); c.quadraticCurveTo(36, 45, 25, 19); c.closePath(); c.fill()
    c.strokeStyle = '#edcca459'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, 28); c.lineTo(0, 99); c.stroke()
    for (let i = 0; i < 3; i++) { this.ellipse(6, 49 + i * 17, 2.2, 2.2, '#e6c799') }
    this.wood(0, 17, 10, 13)
    // Cream collar and tiny silk bow.
    c.fillStyle = '#eee2ca'; c.beginPath(); c.moveTo(-20, 20); c.lineTo(0, 27); c.lineTo(-11, 43); c.closePath(); c.fill()
    c.beginPath(); c.moveTo(20, 20); c.lineTo(0, 27); c.lineTo(11, 43); c.closePath(); c.fill()
    c.fillStyle = '#4c3b32'; c.beginPath(); c.moveTo(-13, 24); c.lineTo(0, 29); c.lineTo(-13, 34); c.closePath(); c.fill(); c.beginPath(); c.moveTo(13, 24); c.lineTo(0, 29); c.lineTo(13, 34); c.closePath(); c.fill()
    c.save(); c.translate(0, -18); c.rotate(pose.head * .24)
    this.wood(-30, 0, 6, 9); this.wood(30, 0, 6, 9); this.wood(0, -3, 30, 36)
    this.ellipse(-10, -6, 2.7, 4, '#3d322b'); this.ellipse(10, -6, 2.7, 4, '#3d322b')
    this.ellipse(-10.6, -7.1, .7, 1, '#fff3dc'); this.ellipse(9.4, -7.1, .7, 1, '#fff3dc')
    this.ellipse(-18, 6, 6, 3, '#bd6a5360'); this.ellipse(18, 6, 6, 3, '#bd6a5360'); this.wood(0, 3, 4, 6)
    c.strokeStyle = '#7d4c35'; c.lineWidth = 1.4; c.lineCap = 'round'; c.beginPath(); c.arc(0, 10, 9, .25, Math.PI - .25); c.stroke()
    // Little beret with a crooked tip.
    this.ellipse(0, -31, 32, 8, colors[1]); this.ellipse(-3, -39, 29, 13, colors[0]); c.strokeStyle = colors[1]; c.lineWidth = 4; c.beginPath(); c.moveTo(-6, -49); c.quadraticCurveTo(-5, -57, 1, -54); c.stroke()
    c.restore(); c.restore()
    for (const [shoulder, elbow, hand] of [[shoulderL, elbowL, handL], [shoulderR, elbowR, handR]]) {
      this.joint(shoulder, 10); this.segment(shoulder, elbow, 9); this.joint(elbow, 7); this.segment(elbow, hand, 7); this.wood(hand.x, hand.y, 8, 11)
    }
    c.restore()
  }
}
