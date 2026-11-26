import type { MagicWorld, Pose, PrizeKind } from './magic-world.ts'

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill()
}
function star(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.beginPath(); ctx.moveTo(x, y - size); ctx.quadraticCurveTo(x + size * .17, y - size * .17, x + size, y)
  ctx.quadraticCurveTo(x + size * .17, y + size * .17, x, y + size)
  ctx.quadraticCurveTo(x - size * .17, y + size * .17, x - size, y)
  ctx.quadraticCurveTo(x - size * .17, y - size * .17, x, y - size); ctx.fill()
}

/** Vector artwork stays crisp on camera at any distance without network image dependencies. */
export function drawHat(ctx: CanvasRenderingContext2D, pose: Pose, flip = 0, frontOnly = false) {
  ctx.save(); ctx.translate(pose.x, pose.y); ctx.rotate(pose.angle); ctx.scale(pose.width, pose.width)
  const end = -.56 * Math.cos(flip * Math.PI)
  if (!frontOnly) {
    ctx.shadowColor = '#08091470'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8
    ellipse(ctx, 0, 0, .50, .105, '#343443')
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0
    const fabric = ctx.createLinearGradient(-.34, 0, .34, 0)
    fabric.addColorStop(0, '#151521'); fabric.addColorStop(.22, '#373747'); fabric.addColorStop(.49, '#262633'); fabric.addColorStop(.84, '#14141e'); fabric.addColorStop(1, '#414153')
    ctx.beginPath(); ctx.moveTo(-.34, 0); ctx.lineTo(-.29, end)
    ctx.bezierCurveTo(-.12, end - .045, .12, end - .045, .29, end); ctx.lineTo(.34, 0)
    ctx.bezierCurveTo(.18, .045, -.18, .045, -.34, 0); ctx.fillStyle = fabric; ctx.fill()
    ellipse(ctx, 0, end, .29, .055, '#343442')
    ctx.strokeStyle = '#77778955'; ctx.lineWidth = .005
    ctx.beginPath(); ctx.ellipse(0, end, .29, .055, 0, Math.PI, Math.PI * 2); ctx.stroke()
    const sign = end < 0 ? -1 : 1
    ctx.beginPath(); ctx.moveTo(-.337, sign * .015); ctx.lineTo(-.329, sign * .115)
    ctx.quadraticCurveTo(0, sign * .16, .329, sign * .115); ctx.lineTo(.337, sign * .015)
    ctx.quadraticCurveTo(0, sign * .065, -.337, sign * .015); ctx.fillStyle = '#9272cb'; ctx.fill()
    ctx.strokeStyle = '#d2b5ec'; ctx.lineWidth = .005; ctx.beginPath(); ctx.moveTo(-.327, sign * .112); ctx.quadraticCurveTo(0, sign * .157, .327, sign * .112); ctx.stroke()
    ctx.fillStyle = '#e6c58f'; star(ctx, .17, sign * .079, .028)
    if (flip > .25) {
      ctx.globalAlpha = Math.min(1, (flip - .25) * 2)
      ellipse(ctx, 0, 0, .475, .087, '#59516b'); ellipse(ctx, 0, -.006, .405, .063, '#080912')
      ctx.globalAlpha = 1
    }
  } else if (flip > .5) {
    ctx.beginPath(); ctx.ellipse(0, 0, .48, .09, 0, 0, Math.PI)
    ctx.strokeStyle = '#797083'; ctx.lineWidth = .025; ctx.stroke()
    ctx.beginPath(); ctx.ellipse(0, .009, .48, .085, 0, 0, Math.PI)
    ctx.strokeStyle = '#272331'; ctx.lineWidth = .024; ctx.stroke()
  }
  ctx.restore()
}

export function drawPrize(ctx: CanvasRenderingContext2D, pose: Pose, kind: PrizeKind, time: number, flying = false) {
  ctx.save(); ctx.translate(pose.x, pose.y); ctx.rotate(pose.angle); ctx.scale(pose.width, pose.width)
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  if (kind === 'flower') {
    ctx.strokeStyle = '#477c5b'; ctx.lineWidth = .035; ctx.beginPath(); ctx.moveTo(0, .46); ctx.bezierCurveTo(.08, .18, -.1, -.03, 0, -.29); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(.025, .25); ctx.bezierCurveTo(.32, .29, .35, .01, .30, .02); ctx.quadraticCurveTo(.1, .015, .025, .25); ctx.fillStyle = '#7bac70'; ctx.fill()
    ctx.beginPath(); ctx.moveTo(.015, .12); ctx.bezierCurveTo(-.28, .12, -.34, -.07, -.28, -.09); ctx.quadraticCurveTo(-.04, -.07, .015, .12); ctx.fillStyle = '#4e8d65'; ctx.fill()
    ctx.save(); ctx.translate(0, -.24)
    for (let i = 0; i < 9; i++) {
      ctx.save(); ctx.rotate(i / 9 * Math.PI * 2)
      const gradient = ctx.createLinearGradient(0, -.31, 0, 0); gradient.addColorStop(0, i % 2 ? '#ffd8e9' : '#ffbad8'); gradient.addColorStop(1, '#cf5c97')
      ctx.beginPath(); ctx.ellipse(0, -.155, .085, .17, .1, 0, Math.PI * 2); ctx.fillStyle = gradient; ctx.fill(); ctx.restore()
    }
    ellipse(ctx, 0, 0, .10, .10, '#e2ac50'); ellipse(ctx, -.018, -.02, .065, .065, '#f8d78b')
    ctx.fillStyle = '#b6813c'
    for (let i = 0; i < 9; i++) ellipse(ctx, Math.cos(i * 2.4) * .06, Math.sin(i * 2.4) * .06, .009, .009, '#b6813c')
    ctx.restore()
    ctx.strokeStyle = '#c6e0a5'; ctx.lineWidth = .008; ctx.beginPath(); ctx.moveTo(.08, .21); ctx.lineTo(.27, .055); ctx.stroke()
  } else {
    const flap = flying ? Math.sin(time * 26) : Math.sin(time * 3) * .06
    ctx.save(); ctx.translate(-.08, -.02); ctx.rotate(-.20 + flap * .72)
    ctx.beginPath(); ctx.moveTo(0, .15); ctx.bezierCurveTo(-.5, -.02, -.65, -.43, -.44, -.34)
    ctx.bezierCurveTo(-.37, -.5, -.27, -.17, -.2, -.25); ctx.bezierCurveTo(-.05, -.31, .13, -.02, 0, .15)
    ctx.fillStyle = '#d9dcea'; ctx.fill(); ctx.restore()
    ctx.beginPath(); ctx.moveTo(-.23, .12); ctx.lineTo(-.52, .13); ctx.lineTo(-.36, .28); ctx.lineTo(-.11, .23); ctx.fillStyle = '#e9ebf4'; ctx.fill()
    const body = ctx.createLinearGradient(0, -.2, 0, .25); body.addColorStop(0, '#fff'); body.addColorStop(1, '#cbd0df')
    ctx.beginPath(); ctx.ellipse(-.01, .09, .27, .18, -.3, 0, Math.PI * 2); ctx.fillStyle = body; ctx.fill()
    ctx.save(); ctx.translate(-.01, .03); ctx.rotate(.15 - flap * .68)
    ctx.beginPath(); ctx.moveTo(-.13, .11); ctx.bezierCurveTo(-.12, -.15, .04, -.41, .13, -.35)
    ctx.bezierCurveTo(.25, -.43, .21, -.21, .27, -.25); ctx.bezierCurveTo(.39, -.29, .24, .09, -.13, .11)
    ctx.fillStyle = '#fafaff'; ctx.fill(); ctx.strokeStyle = '#d6daeb'; ctx.lineWidth = .008; ctx.stroke(); ctx.restore()
    ctx.beginPath(); ctx.moveTo(.06, .08); ctx.quadraticCurveTo(.12, -.10, .15, -.18); ctx.quadraticCurveTo(.23, -.27, .32, -.13); ctx.lineTo(.25, .07); ctx.fillStyle = '#fff'; ctx.fill()
    ellipse(ctx, .23, -.14, .095, .09, '#fff')
    ctx.beginPath(); ctx.moveTo(.31, -.16); ctx.lineTo(.43, -.12); ctx.lineTo(.31, -.09); ctx.fillStyle = '#e4ad76'; ctx.fill()
    ellipse(ctx, .255, -.164, .016, .019, '#323143'); ellipse(ctx, .26, -.171, .005, .005, '#fff')
    if (!flying) {
      ctx.strokeStyle = '#dba37c'; ctx.lineWidth = .016; ctx.beginPath(); ctx.moveTo(-.04, .25); ctx.lineTo(-.06, .31); ctx.lineTo(.005, .31); ctx.moveTo(.07, .23); ctx.lineTo(.08, .30); ctx.lineTo(.14, .30); ctx.stroke()
    }
  }
  ctx.restore()
}

export class MagicRenderer {
  private ctx: CanvasRenderingContext2D
  private canvas: HTMLCanvasElement
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas unavailable')
    this.ctx = ctx
  }
  resize(width: number, height: number) {
    const dpr = Math.min(devicePixelRatio || 1, 2)
    this.canvas.width = Math.round(width * dpr); this.canvas.height = Math.round(height * dpr)
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }
  draw(world: MagicWorld, live: boolean, markers = true) {
    const ctx = this.ctx
    ctx.clearRect(0, 0, world.width, world.height)
    if (!live) {
      const pose = { x: world.width * .5, y: world.height * .50, width: Math.min(245, world.width * .43), angle: -.10 }
      drawHat(ctx, pose, 1)
      drawPrize(ctx, { ...pose, x: pose.x + 4, y: pose.y - pose.width * .50, width: pose.width * .6, angle: .12 }, 'flower', world.time)
      ctx.fillStyle = '#e7cd9f'
      for (let i = 0; i < 7; i++) {
        const angle = i * 2.4, r = pose.width * (.65 + i % 2 * .14)
        star(ctx, pose.x + Math.cos(angle) * r, pose.y - 50 + Math.sin(angle) * r * .7, 3 + Math.sin(world.time + i) * 1.6)
      }
      return
    }
    if (world.hatVisible) drawHat(ctx, world.hat, world.flip)
    const prize = world.prize
    if (prize.phase !== 'hidden' && prize.phase !== 'waiting' && prize.phase !== 'gone') {
      ctx.save(); ctx.globalAlpha = prize.opacity
      if (prize.phase === 'emerging') {
        // Clip in the moving hat's coordinate frame, so the rim hides the object below its opening.
        ctx.translate(world.hat.x, world.hat.y); ctx.rotate(world.hat.angle)
        ctx.beginPath(); ctx.rect(-world.hat.width, -world.height * 3, world.hat.width * 2, world.height * 3); ctx.clip()
        ctx.rotate(-world.hat.angle); ctx.translate(-world.hat.x, -world.hat.y)
      }
      drawPrize(ctx, { ...prize, width: prize.width * prize.scale }, prize.kind, world.time, prize.phase === 'flying')
      ctx.restore()
      if (prize.phase === 'emerging') {
        drawHat(ctx, world.hat, world.flip, true)
        ctx.fillStyle = '#ffe1a8'; ctx.globalAlpha = Math.sin(prize.progress * Math.PI)
        for (let i = 0; i < 8; i++) {
          const t = prize.progress, angle = i * 2.4
          star(ctx, world.hat.x + Math.cos(angle) * world.hat.width * (.2 + t * .5), world.hat.y - t * world.hat.width * .6 + Math.sin(angle) * world.hat.width * .2, 3 + i % 3)
        }
        ctx.globalAlpha = 1
      }
    }
    if (markers) for (const hand of world.hands) {
      const holding = world.grab?.id === hand.id, near = world.hitTest(hand)
      ctx.beginPath(); ctx.arc(hand.x, hand.y, holding ? 14 : 10, 0, Math.PI * 2)
      ctx.fillStyle = holding ? '#e8d1ff44' : '#ffffff20'; ctx.fill()
      ctx.strokeStyle = hand.pinch ? '#e8c6ff' : near ? '#f3d59f' : '#ffffffaa'; ctx.lineWidth = 2; ctx.stroke()
      ellipse(ctx, hand.x, hand.y, 2.5, 2.5, hand.pinch ? '#ebd7ff' : '#fff')
      if (holding && world.holdProgress > 0) {
        ctx.beginPath(); ctx.arc(hand.x, hand.y, 21, -Math.PI / 2, -Math.PI / 2 + world.holdProgress * Math.PI * 2)
        ctx.strokeStyle = '#e7c68d'; ctx.lineWidth = 3; ctx.stroke()
      }
    }
  }
}
