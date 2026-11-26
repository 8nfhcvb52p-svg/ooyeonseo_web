type Point = { x: number; y: number }
type Gesture = { points: Point[]; current: Point; started: number; distance: number }
type Particle = {
  x: number; y: number; vx: number; vy: number
  life: number; age: number; size: number; color: string; drag: number; gravity: number
}
type Burst = Point & { at: number; power: number; chain: boolean }
type Star = Point & { size: number; alpha: number; phase: number }
type Shape = 'peony' | 'ring' | 'heart' | 'star' | 'willow' | 'spiral'

const TAU = Math.PI * 2
const random = (min: number, max: number) => min + Math.random() * (max - min)
const shapes: Shape[] = ['peony', 'ring', 'heart', 'star', 'willow', 'spiral']

// A quick tap is already satisfying; a longer hold steadily adds size.
export function chargePower(milliseconds: number): number {
  return .85 + Math.sqrt(Math.max(0, Math.min(milliseconds, 6000)) / 1500)
}

// Sample by distance, rather than pointer-event frequency, for consistent trails.
export function samplePath(points: Point[], spacing = 42, limit = 36): Point[] {
  if (points.length < 2) return points.slice()
  const lengths = points.slice(1).map((point, i) => Math.hypot(point.x - points[i]!.x, point.y - points[i]!.y))
  const total = lengths.reduce((sum, length) => sum + length, 0)
  if (total < 1) return [points[0]!]
  const count = Math.min(limit, Math.max(2, Math.ceil(total / spacing) + 1))
  const result: Point[] = [points[0]!]
  let segment = 0
  let traversed = 0
  for (let i = 1; i < count - 1; i++) {
    const target = total * i / (count - 1)
    while (segment < lengths.length - 1 && traversed + lengths[segment]! < target) {
      traversed += lengths[segment]!
      segment++
    }
    const from = points[segment]!
    const to = points[segment + 1]!
    const fraction = (target - traversed) / (lengths[segment] || 1)
    result.push({ x: from.x + (to.x - from.x) * fraction, y: from.y + (to.y - from.y) * fraction })
  }
  result.push(points[points.length - 1]!)
  return result
}

export function shapeVector(shape: Shape, angle: number, index: number): Point {
  switch (shape) {
    case 'heart':
      return { x: Math.pow(Math.sin(angle), 3), y: -(13 * Math.cos(angle) - 5 * Math.cos(2 * angle) - 2 * Math.cos(3 * angle) - Math.cos(4 * angle)) / 16 }
    case 'star': {
      const radius = .58 + .42 * Math.pow((1 + Math.cos(5 * angle - Math.PI / 2)) / 2, 2)
      return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius }
    }
    case 'spiral': {
      const radius = .2 + .8 * ((index % 40) / 40)
      return { x: Math.cos(angle * 3) * radius, y: Math.sin(angle * 3) * radius }
    }
    default:
      return { x: Math.cos(angle), y: Math.sin(angle) }
  }
}

export class NightSky {
  private skyCanvas: HTMLCanvasElement
  private fireworksCanvas: HTMLCanvasElement
  private gesturesCanvas: HTMLCanvasElement
  private sky: CanvasRenderingContext2D
  private fireworks: CanvasRenderingContext2D
  private gestures: CanvasRenderingContext2D
  private backdrop = document.createElement('canvas')
  private width = 0
  private height = 0
  private stars: Star[] = []
  private particles: Particle[] = []
  private pending: Burst[] = []
  private active = new Map<number, Gesture>()
  private lastFrame = performance.now()
  private frameId = 0
  private count = 0
  private reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  private keyboardStarted: number | null = null
  private countElement = document.querySelector<HTMLElement>('#count')!
  private announcement = document.querySelector<HTMLElement>('#announcement')!

  constructor(skyCanvas: HTMLCanvasElement, fireworksCanvas: HTMLCanvasElement, gesturesCanvas: HTMLCanvasElement) {
    this.skyCanvas = skyCanvas
    this.fireworksCanvas = fireworksCanvas
    this.gesturesCanvas = gesturesCanvas
    this.sky = skyCanvas.getContext('2d')!
    this.fireworks = fireworksCanvas.getContext('2d')!
    this.gestures = gesturesCanvas.getContext('2d')!
    this.resize()
    window.addEventListener('resize', () => this.resize())
    fireworksCanvas.addEventListener('pointerdown', this.pointerDown)
    fireworksCanvas.addEventListener('pointermove', this.pointerMove)
    fireworksCanvas.addEventListener('pointerup', this.pointerUp)
    fireworksCanvas.addEventListener('pointercancel', this.cancelPointer)
    fireworksCanvas.addEventListener('lostpointercapture', this.cancelPointer)
    fireworksCanvas.addEventListener('contextmenu', event => event.preventDefault())
    fireworksCanvas.addEventListener('keydown', this.keyDown)
    fireworksCanvas.addEventListener('keyup', this.keyUp)
    fireworksCanvas.addEventListener('blur', () => { this.keyboardStarted = null })
    window.addEventListener('blur', this.clearInput)
    document.addEventListener('visibilitychange', () => {
      cancelAnimationFrame(this.frameId)
      this.clearInput()
      this.pending = []
      this.particles = []
      this.fireworks.clearRect(0, 0, this.width, this.height)
      this.gestures.clearRect(0, 0, this.width, this.height)
      if (!document.hidden) {
        this.lastFrame = performance.now()
        this.frameId = requestAnimationFrame(this.draw)
      }
    })
    this.frameId = requestAnimationFrame(this.draw)
  }

  private clearInput = () => {
    this.active.clear()
    this.keyboardStarted = null
  }

  private resize() {
    this.clearInput()
    const bounds = this.fireworksCanvas.getBoundingClientRect()
    this.width = bounds.width
    this.height = bounds.height
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    for (const canvas of [this.skyCanvas, this.fireworksCanvas, this.gesturesCanvas]) {
      canvas.width = Math.round(this.width * dpr)
      canvas.height = Math.round(this.height * dpr)
      canvas.getContext('2d')!.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    this.stars = Array.from({ length: Math.min(310, Math.floor(this.width * this.height / 3500)) }, () => ({
      x: random(0, this.width), y: random(0, this.height * .91),
      size: random(.4, 1.45), alpha: random(.15, .75), phase: random(0, TAU),
    }))
    this.makeBackdrop()
  }

  private makeBackdrop() {
    this.backdrop.width = Math.round(this.width)
    this.backdrop.height = Math.round(this.height)
    const ctx = this.backdrop.getContext('2d')!
    const gradient = ctx.createLinearGradient(0, 0, 0, this.height)
    gradient.addColorStop(0, '#050a17')
    gradient.addColorStop(.5, '#0c1730')
    gradient.addColorStop(.83, '#172442')
    gradient.addColorStop(1, '#152039')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, this.width, this.height)
    const haze = ctx.createRadialGradient(this.width * .55, this.height * .8, 0, this.width * .55, this.height * .8, this.width * .6)
    haze.addColorStop(0, '#6d609b13')
    haze.addColorStop(1, '#6d609b00')
    ctx.fillStyle = haze
    ctx.fillRect(0, 0, this.width, this.height)
    // Quiet silhouettes keep the lower edge grounded without taking over the sky.
    for (let layer = 0; layer < 3; layer++) {
      ctx.beginPath()
      ctx.moveTo(0, this.height)
      for (let x = 0; x <= this.width + 20; x += 20) {
        const ridge = Math.sin(x / (170 - layer * 25) + layer * 2) * 12 + Math.sin(x / 61 + layer) * 5
        ctx.lineTo(x, this.height * (.92 + layer * .025) + ridge)
      }
      ctx.lineTo(this.width, this.height)
      ctx.closePath()
      ctx.fillStyle = ['#0c1529', '#091121', '#070e1c'][layer]!
      ctx.fill()
    }
  }

  private point(event: PointerEvent): Point {
    const bounds = this.fireworksCanvas.getBoundingClientRect()
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top }
  }

  private pointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return
    this.fireworksCanvas.setPointerCapture(event.pointerId)
    const point = this.point(event)
    this.active.set(event.pointerId, { points: [point], current: point, started: performance.now(), distance: 0 })
    document.querySelector('.night')!.classList.add('has-interacted')
  }

  private appendPoint(gesture: Gesture, point: Point) {
    const last = gesture.points[gesture.points.length - 1]!
    if (Math.hypot(point.x - last.x, point.y - last.y) >= 4) {
      gesture.distance += Math.hypot(point.x - last.x, point.y - last.y)
      gesture.points.push(point)
      if (gesture.points.length > 2400) {
        gesture.points = gesture.points.filter((_, index, points) => index % 2 === 0 || index === points.length - 1)
      }
    }
    gesture.current = point
  }

  private pointerMove = (event: PointerEvent) => {
    const gesture = this.active.get(event.pointerId)
    if (!gesture) return
    const events = event.getCoalescedEvents?.() ?? []
    for (const sample of events) this.appendPoint(gesture, this.point(sample))
    this.appendPoint(gesture, this.point(event))
  }

  private pointerUp = (event: PointerEvent) => {
    const gesture = this.active.get(event.pointerId)
    if (!gesture) return
    this.appendPoint(gesture, this.point(event))
    const now = performance.now()
    const power = chargePower(now - gesture.started)
    const last = gesture.points[gesture.points.length - 1]!
    if (last.x !== gesture.current.x || last.y !== gesture.current.y) gesture.points.push(gesture.current)
    const path = gesture.distance > 18 ? samplePath(gesture.points) : [gesture.current]
    path.forEach((point, i) => this.pending.push({ ...point, at: now + i * 75, power, chain: path.length > 1 }))
    // Bound queued work even during rapid multi-touch gestures.
    if (this.pending.length > 180) this.pending.splice(0, this.pending.length - 180)
    this.announcement.textContent = path.length > 1 ? `${path.length}개의 폭죽이 경로를 따라 피어납니다.` : '밤하늘에 폭죽이 피어납니다.'
    this.active.delete(event.pointerId)
    if (this.fireworksCanvas.hasPointerCapture(event.pointerId)) this.fireworksCanvas.releasePointerCapture(event.pointerId)
  }

  private cancelPointer = (event: PointerEvent) => {
    this.active.delete(event.pointerId)
  }

  private keyDown = (event: KeyboardEvent) => {
    if (event.code !== 'Space' && event.code !== 'Enter') return
    event.preventDefault()
    if (this.keyboardStarted === null) this.keyboardStarted = performance.now()
  }

  private keyUp = (event: KeyboardEvent) => {
    if ((event.code !== 'Space' && event.code !== 'Enter') || this.keyboardStarted === null) return
    event.preventDefault()
    const now = performance.now()
    this.pending.push({ x: random(this.width * .2, this.width * .8), y: random(this.height * .35, this.height * .7), at: now, power: chargePower(now - this.keyboardStarted), chain: false })
    this.keyboardStarted = null
    document.querySelector('.night')!.classList.add('has-interacted')
    this.announcement.textContent = '밤하늘에 폭죽이 피어납니다.'
  }

  private explode(burst: Burst) {
    const shape = shapes[Math.floor(random(0, shapes.length))]!
    const hue = random(0, 360)
    const rotation = shape === 'heart' ? 0 : random(0, TAU)
    const mobileScale = Math.min(1, Math.max(.55, this.width / 900))
    const speed = (this.reducedMotion.matches ? 68 : 150) * burst.power * mobileScale
    const count = Math.round(Math.min(240, (burst.chain ? 48 : 95) * burst.power) * (this.reducedMotion.matches ? .45 : 1))
    for (let i = 0; i < count; i++) {
      const angle = i / count * TAU
      const vector = shapeVector(shape, angle, i)
      const spread = shape === 'peony' || shape === 'willow' ? Math.sqrt(Math.random()) : random(.94, 1.04)
      const x = vector.x * Math.cos(rotation) - vector.y * Math.sin(rotation)
      const y = vector.x * Math.sin(rotation) + vector.y * Math.cos(rotation)
      this.particles.push({
        x: burst.x, y: burst.y, vx: x * speed * spread, vy: y * speed * spread,
        life: random(1.2, shape === 'willow' ? 3.4 : 2.4), age: 0,
        size: random(.75, 1.7) * Math.sqrt(burst.power),
        color: `hsl(${shape === 'willow' ? random(34, 52) : hue + random(-30, 30)} 95% ${random(62, 82)}%)`,
        drag: shape === 'willow' ? .72 : .95,
        gravity: shape === 'willow' ? 55 : 35,
      })
    }
    if (this.particles.length > 5200) this.particles.splice(0, this.particles.length - 5200)
    this.count++
    this.countElement.textContent = String(this.count).padStart(3, '0')
  }

  private draw = (now: number) => {
    const dt = Math.min((now - this.lastFrame) / 1000, .04)
    this.lastFrame = now
    this.drawSky(now)
    const waiting: Burst[] = []
    for (const burst of this.pending) {
      if (burst.at <= now) this.explode(burst)
      else waiting.push(burst)
    }
    this.pending = waiting
    this.drawParticles(dt)
    this.drawGestures(now)
    this.frameId = requestAnimationFrame(this.draw)
  }

  private drawSky(now: number) {
    const ctx = this.sky
    ctx.drawImage(this.backdrop, 0, 0, this.width, this.height)
    for (const star of this.stars) {
      const twinkle = this.reducedMotion.matches ? .8 : .7 + .3 * Math.sin(now * .0006 + star.phase)
      ctx.fillStyle = `rgba(208,224,255,${star.alpha * twinkle})`
      ctx.beginPath()
      ctx.arc(star.x, star.y, star.size, 0, TAU)
      ctx.fill()
      if (star.size > 1.3 && star.alpha > .6) {
        ctx.fillStyle = `rgba(190,211,255,${star.alpha * twinkle * .15})`
        ctx.fillRect(star.x - 4, star.y - .4, 8, .8)
        ctx.fillRect(star.x - .4, star.y - 4, .8, 8)
      }
    }
  }

  private drawParticles(dt: number) {
    const ctx = this.fireworks
    ctx.globalCompositeOperation = 'destination-out'
    ctx.fillStyle = `rgba(0,0,0,${1 - Math.pow(.025, dt)})`
    ctx.fillRect(0, 0, this.width, this.height)
    ctx.globalCompositeOperation = 'lighter'
    let alive = 0
    for (const particle of this.particles) {
      particle.age += dt
      if (particle.age >= particle.life) continue
      const previousX = particle.x
      const previousY = particle.y
      const damping = Math.exp(-particle.drag * dt)
      particle.vx *= damping
      particle.vy = particle.vy * damping + particle.gravity * dt
      particle.x += particle.vx * dt
      particle.y += particle.vy * dt
      const fade = Math.pow(1 - particle.age / particle.life, 1.3)
      ctx.globalAlpha = fade * .85
      ctx.strokeStyle = particle.color
      ctx.lineWidth = particle.size
      ctx.beginPath()
      ctx.moveTo(previousX - particle.vx * dt, previousY - particle.vy * dt)
      ctx.lineTo(particle.x, particle.y)
      ctx.stroke()
      ctx.globalAlpha = fade * .16
      ctx.fillStyle = particle.color
      ctx.beginPath()
      ctx.arc(particle.x, particle.y, particle.size * 3, 0, TAU)
      ctx.fill()
      if (particle.age < .3) {
        ctx.globalAlpha = fade * .7
        ctx.fillStyle = '#fff6e9'
        ctx.fillRect(particle.x, particle.y, particle.size * .7, particle.size * .7)
      }
      this.particles[alive++] = particle
    }
    this.particles.length = alive
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }

  private drawGestures(now: number) {
    const ctx = this.gestures
    ctx.clearRect(0, 0, this.width, this.height)
    for (const gesture of this.active.values()) {
      const power = chargePower(now - gesture.started)
      const radius = 13 + power * 10
      const { x, y } = gesture.current
      ctx.strokeStyle = '#bacff06b'
      ctx.lineWidth = 1
      ctx.setLineDash([2, 7])
      ctx.beginPath()
      gesture.points.forEach((point, i) => i === 0 ? ctx.moveTo(point.x, point.y) : ctx.lineTo(point.x, point.y))
      ctx.lineTo(x, y)
      ctx.stroke()
      ctx.setLineDash([])
      const glow = ctx.createRadialGradient(x, y, 0, x, y, radius * 2.5)
      glow.addColorStop(0, '#e8d9ff55')
      glow.addColorStop(.35, '#b4bfff18')
      glow.addColorStop(1, '#b4bfff00')
      ctx.fillStyle = glow
      ctx.fillRect(x - radius * 2.5, y - radius * 2.5, radius * 5, radius * 5)
      ctx.strokeStyle = '#c4d6fb38'
      ctx.beginPath()
      ctx.arc(x, y, radius, 0, TAU)
      ctx.stroke()
      ctx.strokeStyle = '#e0d5ff'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.arc(x, y, radius, -Math.PI / 2, -Math.PI / 2 + Math.min((now - gesture.started) / 6000, 1) * TAU)
      ctx.stroke()
      ctx.fillStyle = '#edf0ff'
      ctx.beginPath()
      ctx.arc(x, y, 2.5, 0, TAU)
      ctx.fill()
      if (now - gesture.started > 280) {
        ctx.font = '10px "Noto Sans KR", sans-serif'
        ctx.textAlign = 'center'
        ctx.fillStyle = '#c1cbe3'
        ctx.fillText('빛을 모으는 중', Math.max(55, Math.min(this.width - 55, x)), y < 85 ? y + radius + 23 : y - radius - 15)
      }
    }
  }
}
