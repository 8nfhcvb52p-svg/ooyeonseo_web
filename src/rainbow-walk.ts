type Point = { x: number; y: number }
type Mode = 'waiting' | 'running' | 'angry' | 'jumping'
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

export class RainbowWalk {
  private stage: HTMLElement
  private pet: HTMLElement
  private facing: HTMLElement
  private motion: HTMLElement
  private shadow: HTMLElement
  private targetMarker: HTMLElement
  private status: HTMLElement
  private hair: SVGGElement
  private head: SVGGElement
  private tail: SVGGElement
  private eyes: SVGGElement
  private brows: SVGGElement
  private cheeks: SVGGElement
  private smile: SVGGElement
  private frown: SVGGElement
  private angerMark: SVGGElement
  private legs: { element: SVGGElement; x: number; y: number; phase: number }[]
  private position: Point = { x: 0, y: 0 }
  private velocity: Point = { x: 0, y: 0 }
  private pointer: Point | null = null
  private width = 0
  private height = 0
  private size = 245
  private direction = -1
  private anger = 0
  private phase = 0
  private jumpStarted = -Infinity
  private jumpHeight = 0
  private readonly jumpDuration = .62
  private mode: Mode = 'waiting'
  private interacted = false
  private lastMovement = performance.now()
  private lastFrame = performance.now()
  private frame = 0
  private reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

  constructor(stage: HTMLElement, pet: HTMLElement) {
    this.stage = stage
    this.pet = pet
    this.facing = pet.querySelector<HTMLElement>('.walk-facing')!
    this.motion = pet.querySelector<HTMLElement>('.walk-motion')!
    this.shadow = pet.querySelector<HTMLElement>('.walk-shadow')!
    this.targetMarker = stage.querySelector<HTMLElement>('#walk-target')!
    this.status = stage.querySelector<HTMLElement>('#walk-status')!
    const part = (name: string) => pet.querySelector<SVGGElement>('[data-pet-part="' + name + '"]')!
    this.hair = part('hair'); this.head = part('head'); this.tail = part('tail')
    this.eyes = part('eyes'); this.brows = part('brows'); this.cheeks = part('cheeks')
    this.smile = part('smile'); this.frown = part('frown'); this.angerMark = part('anger-mark')
    this.legs = [
      { name: 'far-front', x: 350, y: 520, phase: Math.PI },
      { name: 'far-back', x: 515, y: 520, phase: 0 },
      { name: 'near-front', x: 310, y: 520, phase: 0 },
      { name: 'near-back', x: 535, y: 520, phase: Math.PI },
    ].map(leg => ({ ...leg, element: pet.querySelector<SVGGElement>('[data-leg="' + leg.name + '"]')! }))
    this.resize(true)
    window.addEventListener('resize', () => this.resize())
    stage.addEventListener('pointermove', event => this.movePointer(event.clientX, event.clientY))
    stage.addEventListener('pointerdown', event => {
      if (event.button !== 0) return
      stage.setPointerCapture(event.pointerId)
      this.movePointer(event.clientX, event.clientY)
    })
    stage.addEventListener('pointerup', event => {
      if (stage.hasPointerCapture(event.pointerId)) stage.releasePointerCapture(event.pointerId)
    })
    stage.addEventListener('pointercancel', event => {
      if (stage.hasPointerCapture(event.pointerId)) stage.releasePointerCapture(event.pointerId)
      this.targetMarker.style.opacity = '0'
    })
    stage.addEventListener('pointerleave', () => { this.targetMarker.style.opacity = '0' })
    stage.addEventListener('click', event => {
      if (event.button === 0) this.jump()
    })
    stage.addEventListener('keydown', event => {
      if (event.code === 'Space' || event.code === 'Enter') {
        event.preventDefault()
        if (!event.repeat) this.jump()
        return
      }
      const steps: Record<string, Point> = {
        ArrowLeft: { x: -45, y: 0 }, ArrowRight: { x: 45, y: 0 },
        ArrowUp: { x: 0, y: -45 }, ArrowDown: { x: 0, y: 45 },
      }
      const step = steps[event.key]
      if (!step) return
      event.preventDefault()
      const from = this.pointer ?? this.position
      this.movePointer(clamp(from.x + step.x, 0, this.width), clamp(from.y + step.y, 0, this.height))
    })
    document.addEventListener('visibilitychange', () => {
      cancelAnimationFrame(this.frame)
      this.jumpStarted = -Infinity
      if (!document.hidden) {
        this.lastFrame = performance.now()
        this.lastMovement = this.lastFrame
        this.frame = requestAnimationFrame(this.draw)
      }
    })
    this.frame = requestAnimationFrame(this.draw)
  }

  private resize(first = false) {
    const bounds = this.stage.getBoundingClientRect()
    this.width = bounds.width
    this.height = bounds.height
    this.size = this.pet.offsetWidth
    if (first) this.position = { x: this.width * .5, y: this.height * .57 }
    this.position = this.bounded(this.position)
    this.velocity = { x: 0, y: 0 }
    this.jumpStarted = -Infinity
  }

  private bounded(point: Point): Point {
    const margin = this.size * .62
    const top = Math.min(this.height * .5, Math.max(140, this.size * .65))
    return {
      x: clamp(point.x, margin, Math.max(margin, this.width - margin)),
      y: clamp(point.y, top, Math.max(top, this.height - this.size * .5 - 70)),
    }
  }

  private movePointer(clientX: number, clientY: number) {
    const bounds = this.stage.getBoundingClientRect()
    const point = { x: clientX - bounds.left, y: clientY - bounds.top }
    if (this.pointer && Math.hypot(point.x - this.pointer.x, point.y - this.pointer.y) < 2) return
    if (this.pointer && !this.isJumping() && Math.abs(point.x - this.pointer.x) > 3) this.direction = Math.sign(point.x - this.pointer.x)
    this.pointer = point
    this.interacted = true
    this.lastMovement = performance.now()
    this.targetMarker.style.left = point.x + 'px'
    this.targetMarker.style.top = point.y + 'px'
    this.targetMarker.style.opacity = '1'
    this.setMode('running')
  }

  private setMode(mode: Mode) {
    if (this.mode === mode) return
    this.mode = mode
    this.stage.dataset.state = mode
    this.status.textContent = {
      waiting: '어디로 갈까요? 마우스를 움직여보세요.',
      running: '좋아! 같이 더 뛰어놀자!',
      angry: '왜 멈췄어! 더 놀아달란 말이야!',
      jumping: '폴짝! 한 번 더 뛰어볼까?',
    }[mode]
  }

  private isJumping(now = performance.now()): boolean {
    return now - this.jumpStarted < this.jumpDuration * 1000
  }

  private jump() {
    if (this.isJumping()) return
    const headroom = this.hair.getBoundingClientRect().top - this.stage.getBoundingClientRect().top - 8
    this.jumpHeight = Math.max(10, Math.min(this.size * (this.reducedMotion.matches ? .12 : .3), headroom))
    this.jumpStarted = performance.now()
    this.velocity = { x: 0, y: 0 }
    this.stage.dataset.jumping = 'true'
    this.setMode('jumping')
  }

  private draw = (now: number) => {
    const dt = Math.min((now - this.lastFrame) / 1000, .04)
    this.lastFrame = now
    const jumping = this.isJumping(now)
    const jumpProgress = jumping ? clamp((now - this.jumpStarted) / (this.jumpDuration * 1000), 0, 1) : 0
    const jumpLift = jumping ? this.jumpHeight * 4 * jumpProgress * (1 - jumpProgress) : 0
    this.stage.dataset.jumping = String(jumping)
    const isAngry = this.interacted && now - this.lastMovement > 900
    this.setMode(jumping ? 'jumping' : this.interacted ? isAngry ? 'angry' : 'running' : 'waiting')
    this.anger += ((isAngry ? 1 : 0) - this.anger) * (1 - Math.exp(-dt / (isAngry ? .32 : .18)))

    let destination = this.position
    if (this.pointer && !jumping) {
      const horizontal = this.pointer.x - this.position.x
      if (Math.abs(horizontal) > 60) this.direction = Math.sign(horizontal)
      destination = this.bounded({ x: this.pointer.x - this.direction * this.size * .2, y: this.pointer.y - this.size * .08 })
    }
    // Hold the horizontal/vertical anchor until landing: one click is one hop in place.
    if (!jumping) {
      const k = 42
      const damping = 13
      this.velocity.x += ((destination.x - this.position.x) * k - this.velocity.x * damping) * dt
      this.velocity.y += ((destination.y - this.position.y) * k - this.velocity.y * damping) * dt
      const speed = Math.hypot(this.velocity.x, this.velocity.y)
      const maxSpeed = 620 * (1 - this.anger * .8)
      if (speed > maxSpeed) {
        this.velocity.x *= maxSpeed / speed
        this.velocity.y *= maxSpeed / speed
      }
      this.position = this.bounded({ x: this.position.x + this.velocity.x * dt, y: this.position.y + this.velocity.y * dt })
    }
    const running = clamp(Math.hypot(this.velocity.x, this.velocity.y) / 180, 0, 1) * (1 - this.anger)
    this.phase += dt * (8 + running * 8) * running
    const bounce = this.reducedMotion.matches ? 0 : Math.abs(Math.sin(this.phase)) * 9 * running
    const lean = this.reducedMotion.matches ? 0 : clamp(this.velocity.x / 220, -1, 1) * 3
    this.pet.style.transform = 'translate3d(' + (this.position.x - this.size / 2) + 'px,' + (this.position.y - this.size / 2) + 'px,0)'
    this.facing.style.transform = 'scaleX(' + (this.direction > 0 ? -1 : 1) + ')'
    const landingSquash = jumping && jumpProgress > .82 ? Math.sin((jumpProgress - .82) / .18 * Math.PI) * .12 : 0
    this.motion.style.transform = 'translateY(' + -(bounce + jumpLift) + 'px) rotate(' + lean * (this.direction > 0 ? -1 : 1) + 'deg) scale(' + (1 + landingSquash) + ',' + (1 - landingSquash) + ')'
    this.shadow.style.transform = 'scaleX(' + clamp(1 - bounce * .018 - jumpLift / Math.max(1, this.jumpHeight) * .36, .55, 1) + ')'
    for (const leg of this.legs) {
      const tuck = jumping ? Math.sin(jumpProgress * Math.PI) * 12 * (leg.phase === 0 ? 1 : -1) : 0
      const angle = Math.sin(this.phase + leg.phase) * (this.reducedMotion.matches ? 11 : 25) * running + tuck
      leg.element.setAttribute('transform', 'rotate(' + angle + ' ' + leg.x + ' ' + leg.y + ')')
    }
    const hairScale = 1 + this.anger * .46
    const shake = this.reducedMotion.matches ? 0 : Math.sin(now * .015) * this.anger * 1.4
    this.hair.setAttribute('transform', 'translate(300 275) rotate(' + shake + ') scale(' + hairScale + ') translate(-300 -275)')
    this.head.setAttribute('transform', 'translate(0 ' + Math.sin(this.phase + .6) * 3 * running + ')')
    this.tail.setAttribute('transform', 'rotate(' + Math.sin(this.phase * 1.5) * 9 * running + ' 555 475)')
    this.brows.setAttribute('opacity', String(this.anger))
    this.cheeks.setAttribute('opacity', String(this.anger * .6))
    this.smile.setAttribute('opacity', String(1 - this.anger))
    this.frown.setAttribute('opacity', String(this.anger))
    this.angerMark.setAttribute('opacity', String(this.anger))
    this.eyes.setAttribute('transform', 'translate(0 332) scale(1 ' + (1 - this.anger * .22) + ') translate(0 -332)')
    this.frame = requestAnimationFrame(this.draw)
  }
}
