type Direction = { x: number; y: number }
type Eye = 'left' | 'right'
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
const smooth = (t: number) => { const value = clamp(t, 0, 1); return value * value * (3 - 2 * value) }

export class GazeOrb {
  private root: HTMLElement
  private orb: HTMLButtonElement
  private character: HTMLElement
  private eyes: SVGGElement
  private muzzle: SVGGElement
  private artwork: SVGGElement
  private hair: SVGGElement
  private eyeParts: Record<Eye, { open: SVGGElement; closed: SVGPathElement; glint: SVGGElement; value: number }>
  private status: HTMLElement
  private countLabel: HTMLElement
  private target: Direction = { x: 0, y: 0 }
  private look: Direction = { x: 0, y: 0 }
  private winkSide: Eye | null = null
  private winkStarted = -Infinity
  private blinkStarted = -Infinity
  private nextBlink = performance.now() + 4200
  private count = 0
  private frame = 0
  private lastFrame = performance.now()
  private reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

  constructor(root: HTMLElement, orb: HTMLButtonElement) {
    this.root = root
    this.orb = orb
    this.character = orb.querySelector<HTMLElement>('.orb-character')!
    this.eyes = orb.querySelector<SVGGElement>('[data-part="eyes"]')!
    this.muzzle = orb.querySelector<SVGGElement>('[data-part="muzzle"]')!
    this.artwork = orb.querySelector<SVGGElement>('[data-part="artwork"]')!
    this.hair = orb.querySelector<SVGGElement>('[data-part="hair"]')!
    this.status = root.querySelector<HTMLElement>('#gaze-status')!
    this.countLabel = root.querySelector<HTMLElement>('#wink-count')!
    const eye = (side: Eye) => ({
      open: orb.querySelector<SVGGElement>('[data-open-eye="' + side + '"]')!,
      closed: orb.querySelector<SVGPathElement>('[data-closed-eye="' + side + '"]')!,
      glint: orb.querySelector<SVGGElement>('[data-part="' + side + '-glint"]')!,
      value: 1,
    })
    this.eyeParts = { left: eye('left'), right: eye('right') }
    root.addEventListener('pointermove', event => this.lookAt(event.clientX, event.clientY))
    root.addEventListener('pointerdown', event => this.lookAt(event.clientX, event.clientY))
    root.addEventListener('pointerleave', () => { this.target = { x: 0, y: 0 } })
    root.addEventListener('click', event => {
      if (event.button !== 0) return
      if (event.detail !== 0) this.lookAt(event.clientX, event.clientY)
      this.wink()
      if (event.detail !== 0) this.markPoint(event.clientX, event.clientY)
    })
    orb.addEventListener('keydown', event => {
      const moves: Record<string, Direction> = {
        ArrowLeft: { x: -.25, y: 0 }, ArrowRight: { x: .25, y: 0 },
        ArrowUp: { x: 0, y: -.25 }, ArrowDown: { x: 0, y: .25 },
      }
      const move = moves[event.key]
      if (!move) return
      event.preventDefault()
      this.target = { x: clamp(this.target.x + move.x, -.95, .95), y: clamp(this.target.y + move.y, -.85, .85) }
    })
    document.addEventListener('visibilitychange', () => {
      cancelAnimationFrame(this.frame)
      if (!document.hidden) {
        this.lastFrame = performance.now()
        this.frame = requestAnimationFrame(this.draw)
      }
    })
    this.frame = requestAnimationFrame(this.draw)
  }

  private lookAt(x: number, y: number) {
    const bounds = this.orb.getBoundingClientRect()
    const dx = x - (bounds.left + bounds.width / 2)
    const dy = y - (bounds.top + bounds.height / 2)
    const depth = Math.max(180, bounds.width * .8)
    const distance = Math.hypot(dx, dy, depth)
    this.target = { x: dx / distance, y: dy / distance }
  }

  private wink() {
    this.winkSide = this.target.x < 0 ? 'left' : 'right'
    this.winkStarted = performance.now()
    this.nextBlink = this.winkStarted + 4200
    this.blinkStarted = -Infinity
    this.count++
    this.countLabel.textContent = String(this.count).padStart(3, '0')
    this.root.dataset.winking = this.winkSide
    this.status.textContent = '찡긋! 지금 바라보는 곳에 윙크를 보냈어요.'
    // Turn towards a click promptly, then continue following the pointer smoothly.
    this.look.x += (this.target.x - this.look.x) * .45
    this.look.y += (this.target.y - this.look.y) * .45
  }

  private markPoint(x: number, y: number) {
    const marker = document.createElement('span')
    marker.className = 'look-point'
    marker.setAttribute('aria-hidden', 'true')
    marker.textContent = '♡'
    const bounds = this.root.getBoundingClientRect()
    marker.style.left = (x - bounds.left) + 'px'
    marker.style.top = (y - bounds.top) + 'px'
    this.root.append(marker)
    const markers = this.root.querySelectorAll('.look-point')
    if (markers.length > 8) markers[0]!.remove()
    window.setTimeout(() => marker.remove(), 850)
  }

  private draw = (now: number) => {
    const dt = Math.min(now - this.lastFrame, 50)
    this.lastFrame = now
    const blend = this.reducedMotion.matches ? 1 : 1 - Math.exp(-dt / 95)
    this.look.x += (this.target.x - this.look.x) * blend
    this.look.y += (this.target.y - this.look.y) * blend
    const { x, y } = this.look
    const breath = this.reducedMotion.matches ? 0 : Math.sin(now * .0012) * 1.2
    this.character.style.transform = 'translate3d(' + x * 2 + 'px,' + (y * 2 + breath) + 'px,0) rotateX(' + -y * 3 + 'deg) rotateY(' + x * 4 + 'deg) scale(1.08)'
    this.hair.setAttribute('transform', 'translate(' + x * 2 + ' ' + y + ')')
    this.artwork.setAttribute('transform', 'translate(' + x * 12 + ' ' + y * 8 + ')')
    this.eyes.setAttribute('transform', 'translate(' + x * 16 + ' ' + y * 11 + ')')
    this.muzzle.setAttribute('transform', 'translate(' + x * 10 + ' ' + y * 7 + ')')

    if (now >= this.nextBlink && !this.winkSide) {
      this.blinkStarted = now
      this.nextBlink = now + 4200 + Math.random() * 2500
    }
    const blinkAge = now - this.blinkStarted
    const blink = blinkAge < 180 ? 1 - Math.sin(blinkAge / 180 * Math.PI) : 1
    const winkAge = now - this.winkStarted
    let openness = 1
    if (this.winkSide) {
      if (winkAge < 90) openness = 1 - smooth(winkAge / 90)
      else if (winkAge < 370) openness = 0
      else if (winkAge < 740) openness = smooth((winkAge - 370) / 370)
      else {
        this.winkSide = null
        this.root.dataset.winking = 'none'
        this.status.textContent = '마우스를 움직여 눈을 맞춰보세요'
      }
    }
    for (const side of ['left', 'right'] as const) {
      const eye = this.eyeParts[side]
      const desired = side === this.winkSide ? openness : blink
      eye.value += (desired - eye.value) * (1 - Math.exp(-dt / 20))
      eye.open.setAttribute('transform', 'scale(1 ' + Math.max(.015, eye.value) + ')')
      eye.open.setAttribute('opacity', String(smooth(eye.value / .2)))
      eye.closed.setAttribute('opacity', String(smooth((.25 - eye.value) / .25)))
      eye.glint.setAttribute('transform', 'translate(' + x * 4 + ' ' + y * 3 + ')')
    }
    this.frame = requestAnimationFrame(this.draw)
  }
}
