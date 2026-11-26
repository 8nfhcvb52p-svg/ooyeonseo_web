type Point = { x: number; y: number }
type Joint = Point & { px: number; py: number }
type State = 'standing' | 'falling' | 'resting' | 'getting-up'
type PointerSample = Point & { time: number }
type Impact = Point & { age: number; direction: number; power: number; ground: boolean }

const pose = {
  head: [0, -215], neck: [0, -183], hip: [0, -102],
  elbowL: [-40, -145], handL: [-60, -102], elbowR: [40, -145], handR: [60, -102],
  kneeL: [-25, -52], footL: [-44, 0], kneeR: [25, -52], footR: [44, 0],
} satisfies Record<string, [number, number]>
type Name = keyof typeof pose
const names = Object.keys(pose) as Name[]
const bones: [Name, Name][] = [
  ['head', 'neck'], ['neck', 'hip'], ['neck', 'elbowL'], ['elbowL', 'handL'],
  ['neck', 'elbowR'], ['elbowR', 'handR'], ['hip', 'kneeL'], ['kneeL', 'footL'],
  ['hip', 'kneeR'], ['kneeR', 'footR'],
]
const crouch: Record<Name, [number, number]> = {
  head: [12, -133], neck: [6, -101], hip: [0, -52],
  elbowL: [-29, -68], handL: [-58, -9], elbowR: [34, -67], handR: [61, -13],
  kneeL: [-39, -26], footL: [-44, 0], kneeR: [38, -26], footR: [44, 0],
}
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))
const smooth = (value: number) => { const t = clamp(value, 0, 1); return t * t * (3 - 2 * t) }

// Earliest contact along the whole mouse path, including fast single-frame swipes.
export function circleContact(from: Point, to: Point, center: Point, radius: number): number | null {
  const x = from.x - center.x
  const y = from.y - center.y
  const dx = to.x - from.x
  const dy = to.y - from.y
  const c = x * x + y * y - radius * radius
  if (c <= 0) return 0
  const a = dx * dx + dy * dy
  if (a === 0) return null
  const b = 2 * (x * dx + y * dy)
  const discriminant = b * b - 4 * a * c
  if (discriminant < 0) return null
  const t = (-b - Math.sqrt(discriminant)) / (2 * a)
  return t >= 0 && t <= 1 ? t : null
}

export class Stickman {
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private width = 0
  private height = 0
  private scale = 1
  private ground = 0
  private anchor = 0
  private joints = {} as Record<Name, Joint>
  private state: State = 'standing'
  private stateTime = 0
  private accumulator = 0
  private hitStop = 0
  private direction = 1
  private landed = false
  private recoveryPose = {} as Record<Name, Point>
  private impacts: Impact[] = []
  private pointers = new Map<number, PointerSample>()
  private cursor: Point | null = null
  private count = 0
  private lastFrame = performance.now()
  private frame = 0
  private reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  private stage = document.querySelector<HTMLElement>('.stick-playground')!
  private status = document.querySelector<HTMLElement>('#stick-status')!
  private counter = document.querySelector<HTMLElement>('#stick-count')!

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')!
    this.resize()
    window.addEventListener('resize', () => this.resize())
    canvas.addEventListener('pointermove', this.pointerMove)
    canvas.addEventListener('pointerdown', this.pointerDown)
    canvas.addEventListener('pointerup', this.pointerUp)
    canvas.addEventListener('pointercancel', this.cancelPointer)
    canvas.addEventListener('lostpointercapture', this.cancelPointer)
    canvas.addEventListener('pointerleave', event => {
      if (!canvas.hasPointerCapture(event.pointerId)) this.cancelPointer(event)
    })
    canvas.addEventListener('keydown', event => {
      if (!['Space', 'Enter', 'ArrowLeft', 'ArrowRight'].includes(event.code)) return
      event.preventDefault()
      if (event.repeat || this.state !== 'standing') return
      const direction = event.code === 'ArrowLeft' ? -1 : event.code === 'ArrowRight' ? 1 : this.count % 2 === 0 ? 1 : -1
      this.push({ x: this.joints.neck.x - direction * 17 * this.scale, y: this.joints.neck.y + 25 * this.scale }, direction, 1.3)
    })
    window.addEventListener('blur', () => { this.pointers.clear(); this.cursor = null })
    document.addEventListener('visibilitychange', () => {
      cancelAnimationFrame(this.frame)
      this.pointers.clear()
      this.cursor = null
      if (!document.hidden) {
        this.lastFrame = performance.now()
        this.frame = requestAnimationFrame(this.draw)
      }
    })
    this.frame = requestAnimationFrame(this.draw)
  }

  private resize() {
    const { width, height } = this.canvas.getBoundingClientRect()
    this.width = width
    this.height = height
    const dpr = Math.min(devicePixelRatio || 1, 2)
    this.canvas.width = Math.round(width * dpr)
    this.canvas.height = Math.round(height * dpr)
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    this.scale = Math.min(1.15, width / 410, Math.max(.5, (height - 150) / 340))
    this.ground = Math.min(height * .74, height - 88)
    this.anchor = width * (height < 530 && width > 600 ? .64 : .5)
    for (const name of names) {
      const [x, y] = pose[name]
      const point = { x: this.anchor + x * this.scale, y: this.ground + y * this.scale }
      this.joints[name] = { ...point, px: point.x, py: point.y }
    }
    this.pointers.clear()
    this.impacts = []
    this.accumulator = 0
    this.setState('standing')
  }

  private setState(state: State) {
    this.state = state
    this.stateTime = 0
    this.stage.dataset.state = state
    const messages = {
      standing: '준비됐어요. 툭, 밀어보세요.', falling: '어이쿠! 중심을 잃었어요.',
      resting: '잠깐만요, 다시 일어날게요.', 'getting-up': '하나, 둘… 다시 벌떡!',
    }
    this.status.textContent = messages[state]
  }

  private sample(event: PointerEvent): PointerSample {
    const bounds = this.canvas.getBoundingClientRect()
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top, time: event.timeStamp }
  }

  private contact(from: Point, to: Point): Point | null {
    let earliest = circleContact(from, to, this.joints.head, 29 * this.scale)
    for (const [first, second] of bones.slice(1)) {
      const a = this.joints[first]
      const b = this.joints[second]
      const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (9 * this.scale))
      for (let i = 0; i <= steps; i++) {
        const t = steps === 0 ? 0 : i / steps
        const hit = circleContact(from, to, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, 12 * this.scale)
        if (hit !== null && (earliest === null || hit < earliest)) earliest = hit
      }
    }
    return earliest === null ? null : { x: from.x + (to.x - from.x) * earliest, y: from.y + (to.y - from.y) * earliest }
  }

  private pointerMove = (event: PointerEvent) => {
    if (event.pointerType === 'touch' && !this.pointers.has(event.pointerId)) return
    const events = event.getCoalescedEvents?.() ?? []
    for (const sample of [...events, event]) {
      const current = this.sample(sample)
      const previous = this.pointers.get(event.pointerId)
      this.cursor = event.pointerType === 'mouse' ? current : null
      if (previous && this.state === 'standing') {
        const distance = Math.hypot(current.x - previous.x, current.y - previous.y)
        const speed = distance / Math.max(8, current.time - previous.time)
        if (distance >= 2 && speed > .045) {
          const hit = this.contact(previous, current)
          if (hit) {
            const dx = current.x - previous.x
            const direction = Math.abs(dx) > 2 ? Math.sign(dx) : hit.x < this.anchor ? 1 : -1
            this.push(hit, direction, clamp(1 + speed * .3, 1, 2.2))
          }
        }
      }
      this.pointers.set(event.pointerId, current)
    }
  }

  private pointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return
    event.preventDefault()
    this.canvas.setPointerCapture(event.pointerId)
    const point = this.sample(event)
    this.pointers.set(event.pointerId, point)
    if (this.state !== 'standing') return
    const hit = this.contact(point, point)
    if (hit) this.push(hit, point.x < this.anchor ? 1 : -1, 1.25)
  }

  private pointerUp = (event: PointerEvent) => {
    this.pointerMove(event)
    if (event.pointerType !== 'mouse') this.pointers.delete(event.pointerId)
    if (this.canvas.hasPointerCapture(event.pointerId)) this.canvas.releasePointerCapture(event.pointerId)
  }

  private cancelPointer = (event: PointerEvent) => {
    this.pointers.delete(event.pointerId)
    this.cursor = null
  }

  private push(point: Point, direction: number, power: number) {
    if (this.state !== 'standing') return
    this.direction = direction
    this.landed = false
    this.hitStop = this.reducedMotion.matches ? 0 : .055
    const strength = power * (this.reducedMotion.matches ? .75 : 1)
    for (const name of names) {
      const joint = this.joints[name]
      const heightFactor = clamp((this.ground - joint.y) / (215 * this.scale), .12, 1)
      joint.px = joint.x - direction * (2 + heightFactor * 8) * strength * this.scale
      joint.py = joint.y + (1 + heightFactor * 2.8) * this.scale
    }
    this.impacts.push({ ...point, age: 0, direction, power, ground: false })
    this.setState('falling')
    this.count++
    this.counter.textContent = String(this.count).padStart(3, '0')
  }

  private simulate() {
    for (const name of names) {
      const point = this.joints[name]
      const vx = (point.x - point.px) * .99
      const vy = (point.y - point.py) * .99
      point.px = point.x
      point.py = point.y
      point.x += vx
      point.y += vy + .53 * this.scale
    }
    const constraints: [Name, Name][] = [...bones, ['head', 'hip']]
    for (let pass = 0; pass < 9; pass++) {
      for (const [first, second] of constraints) {
        const a = this.joints[first]
        const b = this.joints[second]
        const dx = b.x - a.x
        const dy = b.y - a.y
        const distance = Math.hypot(dx, dy) || 1
        const length = Math.hypot(pose[second][0] - pose[first][0], pose[second][1] - pose[first][1]) * this.scale
        const error = (distance - length) / distance * .5
        a.x += dx * error
        a.y += dy * error
        b.x -= dx * error
        b.y -= dy * error
      }
      for (const name of names) {
        const point = this.joints[name]
        const radius = (name === 'head' ? 26 : 4) * this.scale
        point.x = clamp(point.x, radius + 10, this.width - radius - 10)
        point.y = Math.min(this.ground - radius, point.y)
      }
    }
    for (const name of names) {
      const point = this.joints[name]
      const floor = this.ground - (name === 'head' ? 26 : 4) * this.scale
      if (point.y < floor - .5) continue
      point.px = point.x - (point.x - point.px) * .62
      point.py = point.y + Math.max(0, point.y - point.py) * .12
      if (!this.landed && (name === 'head' || name === 'hip')) {
        this.landed = true
        this.impacts.push({ x: point.x, y: this.ground, age: 0, direction: this.direction, power: .65, ground: true })
      }
    }
  }

  private update(dt: number, now: number) {
    this.stateTime += dt
    if (this.state === 'standing') {
      const breath = this.reducedMotion.matches ? 0 : Math.sin(now * .0017) * this.scale
      for (const name of names) {
        const [x, y] = pose[name]
        const point = this.joints[name]
        point.x = this.anchor + x * this.scale
        point.y = this.ground + y * this.scale + (y < -100 ? breath : 0)
        point.px = point.x
        point.py = point.y
      }
    } else if (this.state === 'getting-up') {
      const progress = this.stateTime / 1.4
      const firstPhase = progress < .48
      const t = smooth(firstPhase ? progress / .48 : (progress - .48) / .52)
      for (const name of names) {
        const crouched = { x: this.anchor + crouch[name][0] * this.scale, y: this.ground + crouch[name][1] * this.scale }
        const from = firstPhase ? this.recoveryPose[name] : crouched
        const to = firstPhase ? crouched : { x: this.anchor + pose[name][0] * this.scale, y: this.ground + pose[name][1] * this.scale }
        const joint = this.joints[name]
        joint.x = from.x + (to.x - from.x) * t
        joint.y = from.y + (to.y - from.y) * t
        joint.px = joint.x
        joint.py = joint.y
      }
      if (progress >= 1) this.setState('standing')
    } else {
      if (this.hitStop > 0) this.hitStop -= dt
      else {
        this.accumulator += dt
        while (this.accumulator >= 1 / 60) { this.simulate(); this.accumulator -= 1 / 60 }
      }
      if (this.state === 'falling' && this.stateTime > 1.3) this.setState('resting')
      else if (this.state === 'resting' && this.stateTime > 1.1) {
        this.anchor = clamp(this.joints.hip.x, 85 * this.scale, this.width - 85 * this.scale)
        for (const name of names) this.recoveryPose[name] = { x: this.joints[name].x, y: this.joints[name].y }
        this.setState('getting-up')
      }
    }
    for (const impact of this.impacts) impact.age += dt
    this.impacts = this.impacts.filter(impact => impact.age < .65)
  }

  private draw = (now: number) => {
    const dt = Math.min((now - this.lastFrame) / 1000, .04)
    this.lastFrame = now
    this.update(dt, now)
    const ctx = this.ctx
    ctx.clearRect(0, 0, this.width, this.height)
    ctx.strokeStyle = '#e8ece3'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(this.width * .08, this.ground + 3)
    ctx.lineTo(this.width * .92, this.ground + 3)
    ctx.stroke()
    ctx.fillStyle = '#f1f3ec'
    ctx.beginPath()
    ctx.ellipse(this.joints.hip.x, this.ground + 4, 68 * this.scale, 5 * this.scale, 0, 0, Math.PI * 2)
    ctx.fill()
    this.drawFigure(now)
    for (const impact of this.impacts) this.drawImpact(impact)
    if (this.cursor) {
      ctx.strokeStyle = '#a3b29880'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.arc(this.cursor.x, this.cursor.y, 8, 0, Math.PI * 2)
      ctx.stroke()
    }
    this.frame = requestAnimationFrame(this.draw)
  }

  private drawFigure(now: number) {
    const ctx = this.ctx
    ctx.strokeStyle = '#2d3431'
    ctx.lineWidth = 6.5 * this.scale
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    for (const [first, second] of bones) {
      const a = this.joints[first]
      const b = this.joints[second]
      ctx.moveTo(a.x, a.y)
      ctx.lineTo(b.x, b.y)
    }
    ctx.stroke()
    const head = this.joints.head
    const neck = this.joints.neck
    ctx.save()
    ctx.translate(head.x, head.y)
    ctx.rotate(Math.atan2(head.y - neck.y, head.x - neck.x) + Math.PI / 2)
    ctx.scale(this.scale, this.scale)
    ctx.fillStyle = '#fff'
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.arc(0, 0, 26, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.lineWidth = 2
    if (this.state === 'falling' || this.state === 'resting') {
      ctx.beginPath()
      ctx.moveTo(-11, -5); ctx.lineTo(-5, 0); ctx.lineTo(-11, 4)
      ctx.moveTo(11, -5); ctx.lineTo(5, 0); ctx.lineTo(11, 4)
      ctx.stroke()
      ctx.beginPath(); ctx.arc(0, 12, 4, 0, Math.PI * 2); ctx.stroke()
    } else {
      ctx.fillStyle = '#2d3431'
      const blink = now % 5200 > 5040
      for (const x of [-8, 8]) {
        if (blink) ctx.fillRect(x - 2, -1, 4, 1.5)
        else { ctx.beginPath(); ctx.arc(x, -1, 2, 0, Math.PI * 2); ctx.fill() }
      }
      ctx.beginPath(); ctx.arc(0, 5, 8, .25 * Math.PI, .75 * Math.PI); ctx.stroke()
    }
    ctx.restore()
  }

  private drawImpact(impact: Impact) {
    const ctx = this.ctx
    const t = impact.age / .65
    const fade = Math.pow(1 - t, 1.5)
    ctx.save()
    ctx.globalAlpha = fade
    ctx.translate(impact.x, impact.y)
    if (impact.ground) {
      ctx.strokeStyle = '#c6b6a0'
      ctx.lineWidth = 1.5
      for (const side of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(side * (8 + t * 28), -4 - t * 9); ctx.lineTo(side * (18 + t * 38), -8 - t * 15); ctx.stroke()
      }
    } else {
      const radius = (17 + Math.sin(Math.min(t * 5, 1) * Math.PI / 2) * 12) * Math.sqrt(impact.power)
      ctx.rotate(t * .3 * impact.direction)
      ctx.beginPath()
      for (let i = 0; i < 14; i++) {
        const angle = i / 14 * Math.PI * 2
        const r = radius * (i % 2 === 0 ? 1 : .48)
        if (i === 0) ctx.moveTo(Math.cos(angle) * r, Math.sin(angle) * r)
        else ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r)
      }
      ctx.closePath()
      ctx.fillStyle = '#fbebcd'
      ctx.strokeStyle = '#d19d7b'
      ctx.lineWidth = 1.4
      ctx.fill(); ctx.stroke()
      ctx.strokeStyle = '#cba58b'
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath()
        ctx.moveTo(-impact.direction * (radius + 10 + t * 18), i * 12)
        ctx.lineTo(-impact.direction * (radius + 29 + t * 25), i * 17)
        ctx.stroke()
      }
      ctx.fillStyle = '#b88364'
      ctx.font = '600 19px "Apple SD Gothic Neo", sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(impact.power > 1.7 ? '퍽!' : '툭!', 0, -radius - 10 - t * 12)
    }
    ctx.restore()
  }
}
