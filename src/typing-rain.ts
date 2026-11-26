import { describeCharacter, randomWord, typingUnits } from './typing-words.ts'

type Letter = {
  value: string
  x: number
  y: number
  vx: number
  vy: number
  angle: number
  spin: number
  size: number
  width: number
  height: number
  color: string
}

type Dust = { x: number; y: number; vx: number; vy: number; life: number; color: string }
type State = 'ready' | 'playing' | 'over'

const GRAVITY = 680
const STEP = 1 / 120
const SPEED = 205
const COLORS = ['#889e71', '#b58a6a', '#a397b4', '#789c9c', '#c0ab64', '#9dada0']
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
const wordFont = (size: number) => `700 ${size}px Georgia, "Apple SD Gothic Neo", "Malgun Gothic", serif`

export class TypingRain {
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private root = document.querySelector<HTMLElement>('.typing-playground')!
  private totalNode = document.querySelector<HTMLElement>('#typing-total')!
  private dodgedNode = document.querySelector<HTMLElement>('#typing-dodged')!
  private timeNode = document.querySelector<HTMLElement>('#typing-time')!
  private status = document.querySelector<HTMLElement>('#typing-status')!
  private whisper = document.querySelector<HTMLElement>('#typing-whisper')!
  private end = document.querySelector<HTMLElement>('#typing-end')!
  private restart = document.querySelector<HTMLButtonElement>('#typing-restart')!
  private input = document.querySelector<HTMLInputElement>('#typing-input')!
  private wordNode = document.querySelector<HTMLElement>('#typing-word')!
  private languageNode = document.querySelector<HTMLElement>('#typing-language')!
  private promptWord = ''
  private promptUnits: string[] = []
  private promptParts: HTMLElement[] = []
  private composing = false
  private completing = false
  private letters: Letter[] = []
  private dust: Dust[] = []
  private state: State = 'ready'
  private width = 0
  private height = 0
  private floor = 0
  private x = 0
  private vx = 0
  private target = 0
  private decisionIn = 0
  private elapsed = 0
  private total = 0
  private dodged = 0
  private stride = 0
  private lastTime = 0
  private accumulator = 0
  private animation = 0

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')!
    new ResizeObserver(() => this.resize()).observe(canvas)
    this.resize()
    window.addEventListener('keydown', (event) => {
      const target = event.target as HTMLElement | null
      if (this.state === 'over' || event.ctrlKey || event.metaKey || event.altKey) return
      if (target?.closest('input, textarea, select, button, a, [contenteditable]')) return
      if (event.isComposing || event.key === 'Process') {
        this.input.focus({ preventScroll: true })
        return
      }
      if (/^[a-z]$/i.test(event.key)) {
        event.preventDefault()
        this.input.focus({ preventScroll: true })
        this.input.value += event.key
        this.readInput()
      }
    })
    // Read intermediate IME input too: the final Hangul syllable can be
    // complete while the browser still considers it an active composition.
    this.input.addEventListener('input', () => this.readInput())
    this.input.addEventListener('compositionstart', () => { this.composing = true })
    this.input.addEventListener('compositionend', () => {
      this.composing = false
      if (!this.completing) this.readInput()
    })
    for (const eventName of ['paste', 'drop']) {
      this.input.addEventListener(eventName, (event) => {
        event.preventDefault()
        this.status.textContent = '가운데 단어를 키보드로 직접 입력해주세요.'
      })
    }
    this.input.addEventListener('beforeinput', (event) => {
      if (event.inputType === 'insertFromPaste' || event.inputType === 'insertFromDrop') event.preventDefault()
    })
    this.canvas.addEventListener('pointerdown', () => this.input.focus({ preventScroll: true }))
    this.restart.addEventListener('click', () => this.reset())
    this.end.addEventListener('keydown', (event) => {
      if (event.key === 'Tab') {
        event.preventDefault()
        this.restart.focus()
      }
    })
    document.addEventListener('visibilitychange', () => {
      this.lastTime = 0
      this.accumulator = 0
      if (document.hidden) { cancelAnimationFrame(this.animation); this.animation = 0 }
      else if (!this.animation) this.animation = requestAnimationFrame(this.frame)
    })
    this.nextWord()
    this.input.focus({ preventScroll: true })
    this.animation = requestAnimationFrame(this.frame)
  }

  private nextWord() {
    this.promptWord = randomWord(this.promptWord)
    this.promptUnits = typingUnits(this.promptWord)
    this.promptParts = []
    this.wordNode.replaceChildren()
    this.wordNode.setAttribute('role', 'img')
    this.wordNode.setAttribute('aria-label', `현재 단어: ${this.promptWord}`)
    const korean = /[가-힣]/.test(this.promptWord)
    this.languageNode.textContent = korean ? '한글 · KOREAN' : '영문 · ENGLISH'
    this.input.setAttribute('aria-label', `제시된 단어 '${this.promptWord}' 입력`)
    this.input.placeholder = korean ? '한글로 전환하고 단어를 입력해주세요' : '영문으로 전환하고 단어를 입력해주세요'
    for (const value of this.promptWord) {
      const glyph = document.createElement('span')
      glyph.className = 'typing-glyph'
      glyph.setAttribute('aria-hidden', 'true')
      glyph.textContent = value
      for (const mask of describeCharacter(value).masks) {
        const part = document.createElement('span')
        part.className = 'typing-glyph-part'
        part.textContent = value
        part.style.clipPath = mask
        glyph.append(part)
        this.promptParts.push(part)
      }
      this.wordNode.append(glyph)
    }
    this.input.parentElement!.dataset.invalid = 'false'
  }

  private readInput() {
    if (this.state === 'over' || this.completing) return
    const units = typingUnits(this.input.value)
    let matched = 0
    while (matched < units.length && matched < this.promptUnits.length && units[matched] === this.promptUnits[matched]) matched++
    this.promptParts.forEach((part, index) => part.classList.toggle('is-entered', index < matched))
    const valid = matched === units.length
    this.input.parentElement!.dataset.invalid = String(!valid)
    this.status.textContent = !valid ? '다른 글자가 있어요. 지우고 제시된 단어에 맞춰 입력해주세요.'
      : units.length ? '좋아요. 마지막 글자까지 입력하면 바로 떨어져요.'
      : this.state === 'ready' ? '가운데 단어를 입력하면 시작해요.' : '다음 단어도 입력해보세요!'
    if (valid && matched === this.promptUnits.length) this.completeWord()
  }

  private completeWord() {
    this.completing = true
    const wasComposing = this.composing
    const word = this.promptWord
    // End native composition before clearing the buffer. The guard prevents
    // blur's compositionend/input events from submitting the same word again.
    if (wasComposing) this.input.blur()
    this.composing = false
    this.input.value = ''
    for (const character of typingUnits(word)) this.spawn(character)
    this.nextWord()
    this.status.textContent = '다음 단어도 입력해보세요! 빠르게 칠수록 어려워져요.'
    this.completing = false
    if (wasComposing) this.input.focus({ preventScroll: true })
  }

  private resize() {
    const previousWidth = this.width
    const previousFloor = this.floor
    const rect = this.canvas.getBoundingClientRect()
    this.width = rect.width
    this.height = rect.height
    this.floor = this.height - (this.height <= 650 ? 130 : 160)
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    this.canvas.width = Math.round(this.width * dpr)
    this.canvas.height = Math.round(this.height * dpr)
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    this.x = previousWidth ? this.x * this.width / previousWidth : this.width / 2
    this.x = clamp(this.x, 30, this.width - 30)
    this.target = this.x
    for (const letter of this.letters) {
      letter.x *= this.width / (previousWidth || this.width)
      // Keep the same remaining drop distance when a mobile keyboard opens.
      letter.y += this.floor - previousFloor
    }
    this.dust = []
  }

  private spawn(value: string) {
    if (this.state === 'over' || document.hidden) return
    if (this.state === 'ready') {
      this.state = 'playing'
      this.root.dataset.state = 'playing'
      this.status.textContent = '요리조리 피하는 중! 빠르게 타이핑해보세요.'
    }
    let size = 31 + Math.random() * 12
    this.ctx.font = wordFont(size)
    let metrics = this.ctx.measureText(value)
    if (metrics.width > this.width * 0.6) {
      size *= this.width * 0.6 / metrics.width
      this.ctx.font = wordFont(size)
      metrics = this.ctx.measureText(value)
    }
    const width = metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight
    const height = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent
    const radius = Math.hypot(width, height) / 2
    // Mix a shower around the character with drops across the entire sky.
    const center = Math.random() < 0.7 ? this.x : this.width * Math.random()
    const margin = radius + 8
    const x = clamp(center + (Math.random() - 0.5) * Math.min(450, this.width * 0.8), margin, this.width - margin)
    this.letters.push({
      value, x, y: -radius - 15 - Math.random() * 65,
      vx: (Math.random() - 0.5) * 65,
      vy: 25 + Math.random() * 45,
      angle: (Math.random() - 0.5) * 1.1,
      spin: (Math.random() < 0.5 ? -1 : 1) * (0.65 + Math.random() * 2.3),
      size,
      width, height,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
    })
    this.totalNode.textContent = String(++this.total).padStart(3, '0')
  }

  private reset() {
    this.state = 'ready'
    this.root.dataset.state = 'ready'
    this.letters = []
    this.dust = []
    this.x = this.width / 2
    this.target = this.x
    this.vx = 0
    this.decisionIn = 0
    this.elapsed = 0
    this.total = 0
    this.dodged = 0
    this.stride = 0
    this.accumulator = 0
    this.lastTime = 0
    this.totalNode.textContent = '000'
    this.dodgedNode.textContent = '000'
    this.timeNode.textContent = '0.0'
    this.status.textContent = '가운데 단어를 입력하면 시작해요.'
    this.input.value = ''
    this.end.hidden = true
    this.input.disabled = false
    this.composing = false
    this.completing = false
    this.nextWord()
    this.input.focus({ preventScroll: true })
  }

  private gameOver(letter: Letter) {
    this.state = 'over'
    this.root.dataset.state = 'over'
    this.status.textContent = `앗! ${letter.value}에 맞았어요.`
    this.whisper.textContent = '앗, 놓쳤다!'
    document.querySelector<HTMLElement>('#typing-result')!.textContent =
      `${this.elapsed.toFixed(1)}초 동안 ${this.total}개의 글자 중 ${this.dodged}개를 피했어요. '${letter.value}'에 맞아 게임이 끝났어요.`
    this.input.disabled = true
    this.end.hidden = false
    this.restart.focus({ preventScroll: true })
  }

  private timeToHeight(letter: Letter, y: number) {
    const distance = y - letter.y
    if (distance <= 0) return 0
    return (-letter.vy + Math.sqrt(letter.vy ** 2 + 2 * GRAVITY * distance)) / GRAVITY
  }

  private chooseTarget() {
    const threats = this.letters.map((letter) => {
      const radius = Math.hypot(letter.width, letter.height) / 2
      return {
        letter, radius,
        enter: this.timeToHeight(letter, this.floor - 79 - radius),
        leave: this.timeToHeight(letter, this.floor + radius),
      }
    }).filter((threat) => threat.enter < 1.45 && threat.letter.y < this.floor + threat.radius)
    if (!threats.length) {
      this.target = this.x
      return
    }
    let bestScore = Infinity
    let bestX = this.x
    // Test routes as well as destinations, so the character avoids running
    // through an earlier letter on the way to a seemingly safe position.
    const candidates = [this.x, ...Array.from({ length: 27 }, (_, i) => 30 + (this.width - 60) * i / 26)]
    for (const candidate of candidates) {
      let score = Math.abs(candidate - this.x) * 0.022
      for (const threat of threats) {
        for (const fraction of [0, 0.45, 0.9]) {
          const time = threat.enter + (threat.leave - threat.enter) * fraction
          const travel = SPEED * Math.max(0, time - 0.1)
          const futureX = this.x + clamp(candidate - this.x, -travel, travel)
          const letterX = threat.letter.x + threat.letter.vx * time
          const clearance = Math.abs(futureX - letterX) - threat.radius - 19
          score += clearance < 0
            ? (140 + Math.min(70, -clearance) * 8) / (time + 0.18)
            : 24 / ((clearance + 10) * (time + 0.3))
        }
      }
      if (score < bestScore) {
        bestScore = score
        bestX = candidate
      }
    }
    this.target = bestX
  }

  private hitsPlayer(letter: Letter) {
    const cos = Math.cos(letter.angle)
    const sin = Math.sin(letter.angle)
    const moving = Math.min(1, Math.abs(this.vx) / 55)
    const step = Math.sin(this.stride) * 11 * moving
    const bounce = Math.abs(Math.cos(this.stride)) * 2 * moving
    const lean = this.vx / SPEED * 0.08
    // Circle samples follow the drawn head, torso and legs. Test in the
    // letter's local coordinates so collision follows its current rotation.
    const body = [
      [0, -65 - bounce, 14],
      [0, -46 - bounce, 9],
      [0, -32 - bounce, 9],
      [-7 - step * 0.35, -16, 4],
      [8 + step * 0.35, -16, 4],
      [-9 + step, -5, 4],
      [10 - step, -5, 4],
      [-12, -41 - bounce / 2 + step * 0.22, 4],
      [12, -41 - bounce / 2 - step * 0.22, 4],
      [-17, -35 + step * 0.45, 3],
      [17, -36 - step * 0.45, 3],
      [-21, -43 + step * 0.45, 3],
      [22, -44 - step * 0.45, 3],
    ]
    for (const [offsetX, offsetY, radius] of body) {
      const x = this.x + offsetX * Math.cos(lean) - offsetY * Math.sin(lean)
      const y = this.floor + offsetX * Math.sin(lean) + offsetY * Math.cos(lean)
      const dx = x - letter.x
      const dy = y - letter.y
      const localX = dx * cos + dy * sin
      const localY = -dx * sin + dy * cos
      const nearX = clamp(localX, -letter.width / 2, letter.width / 2)
      const nearY = clamp(localY, -letter.height / 2, letter.height / 2)
      if ((localX - nearX) ** 2 + (localY - nearY) ** 2 < radius ** 2) return true
    }
    return false
  }

  private update(dt: number) {
    if (this.state !== 'playing') return
    this.elapsed += dt
    this.decisionIn -= dt
    if (this.decisionIn <= 0) {
      this.chooseTarget()
      this.decisionIn = 0.14
    }
    const desiredVelocity = clamp((this.target - this.x) * 9, -SPEED, SPEED)
    this.vx += clamp(desiredVelocity - this.vx, -1400 * dt, 1400 * dt)
    this.x = clamp(this.x + this.vx * dt, 28, this.width - 28)
    this.stride += Math.abs(this.vx) * dt / 17

    for (let i = this.letters.length - 1; i >= 0; i--) {
      const letter = this.letters[i]
      letter.vy += GRAVITY * dt
      letter.x += letter.vx * dt
      letter.y += letter.vy * dt
      letter.angle += letter.spin * dt
      if (this.hitsPlayer(letter)) {
        this.gameOver(letter)
        return
      }
      const radius = Math.hypot(letter.width, letter.height) / 2
      if (letter.y - radius > this.floor) {
        this.letters.splice(i, 1)
        this.dodgedNode.textContent = String(++this.dodged).padStart(3, '0')
        for (let j = 0; j < 5; j++) {
          this.dust.push({ x: letter.x, y: this.floor, vx: (Math.random() - 0.5) * 65, vy: -10 - Math.random() * 35, life: 0.5, color: letter.color })
        }
      }
    }
    this.dust = this.dust.filter((particle) => particle.life > 0)
    for (const particle of this.dust) {
      particle.life -= dt
      particle.x += particle.vx * dt
      particle.y += particle.vy * dt
      particle.vy += 160 * dt
    }
  }

  private drawPlayer() {
    const ctx = this.ctx
    const moving = Math.min(1, Math.abs(this.vx) / 55)
    const step = Math.sin(this.stride) * 11 * moving
    const bounce = Math.abs(Math.cos(this.stride)) * 2 * moving
    const headY = this.floor - 65 - bounce
    const closest = this.letters.reduce<Letter | undefined>((best, letter) => {
      if (letter.y > this.floor) return best
      return !best || Math.hypot(letter.x - this.x, letter.y - headY) < Math.hypot(best.x - this.x, best.y - headY) ? letter : best
    }, undefined)
    const gaze = closest ? clamp((closest.x - this.x) / 150, -1, 1) : Math.sin(this.elapsed * 0.8) * 0.3
    ctx.fillStyle = '#6d80521a'
    ctx.beginPath()
    ctx.ellipse(this.x, this.floor + 2, 23, 3, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.save()
    ctx.translate(this.x, this.floor)
    ctx.rotate(this.vx / SPEED * 0.08)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    const line = (points: number[][], color: string, width: number) => {
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.beginPath()
      points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y))
      ctx.stroke()
    }
    line([[-3, -29], [-7 - step * 0.35, -16], [-9 + step, -3]], '#465441', 5)
    line([[4, -29], [8 + step * 0.35, -16], [10 - step, -3]], '#465441', 5)
    line([[-9 + step, -3], [-14 + step, -3]], '#465441', 5)
    line([[10 - step, -3], [15 - step, -3]], '#465441', 5)
    line([[-6, -47 - bounce], [-17, -35 + step * 0.45], [-21, -43 + step * 0.45]], '#e0bb93', 4)
    line([[6, -47 - bounce], [17, -36 - step * 0.45], [22, -44 - step * 0.45]], '#e0bb93', 4)
    line([[0, -49 - bounce], [0, -30 - bounce]], '#8a9d70', 17)
    line([[-5, -47 - bounce], [-10, -42 - bounce]], '#8a9d70', 8)
    line([[5, -47 - bounce], [10, -42 - bounce]], '#8a9d70', 8)
    ctx.translate(gaze * 2, -65 - bounce)
    ctx.rotate(gaze * 0.16)
    ctx.beginPath()
    ctx.arc(0, 0, 14, 0, Math.PI * 2)
    ctx.fillStyle = '#f0d6b7'
    ctx.fill()
    ctx.strokeStyle = '#6c604c'
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.fillStyle = '#4b4a3b'
    ctx.beginPath()
    ctx.moveTo(-13, -4)
    ctx.bezierCurveTo(-15, -20, 12, -21, 14, -4)
    ctx.lineTo(7, -10)
    ctx.lineTo(3, -8)
    ctx.lineTo(-3, -11)
    ctx.closePath()
    ctx.fill()
    for (const eyeX of [-5, 5]) {
      ctx.beginPath()
      ctx.ellipse(eyeX, -3, 3.2, 4, 0, 0, Math.PI * 2)
      ctx.fillStyle = '#fffdf5'
      ctx.fill()
      ctx.beginPath()
      ctx.arc(eyeX + gaze * 1.1, -4.5, 1.6, 0, Math.PI * 2)
      ctx.fillStyle = '#424b38'
      ctx.fill()
    }
    ctx.beginPath()
    ctx.ellipse(0, 7, 2.2, 2.8, 0, 0, Math.PI * 2)
    ctx.strokeStyle = '#927e60'
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.restore()
  }

  private draw() {
    const ctx = this.ctx
    ctx.clearRect(0, 0, this.width, this.height)
    ctx.strokeStyle = '#dce3cd'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(this.width * 0.055, this.floor + 3)
    ctx.lineTo(this.width * 0.945, this.floor + 3)
    ctx.stroke()
    // A few quiet tufts make the ground feel like a tiny outdoor stage.
    for (const fraction of [0.13, 0.19, 0.79, 0.86]) {
      const x = this.width * fraction
      ctx.beginPath()
      ctx.moveTo(x - 3, this.floor + 2)
      ctx.lineTo(x - 5, this.floor - 3)
      ctx.moveTo(x, this.floor + 2)
      ctx.lineTo(x + 2, this.floor - 6)
      ctx.stroke()
    }
    for (const particle of this.dust) {
      ctx.globalAlpha = Math.max(0, particle.life * 1.5)
      ctx.fillStyle = particle.color
      ctx.beginPath()
      ctx.arc(particle.x, particle.y, 2, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
    this.drawPlayer()
    for (const letter of this.letters) {
      ctx.save()
      ctx.translate(letter.x, letter.y)
      ctx.rotate(letter.angle)
      ctx.font = wordFont(letter.size)
      ctx.textAlign = 'left'
      ctx.textBaseline = 'alphabetic'
      const metrics = ctx.measureText(letter.value)
      ctx.fillStyle = letter.color
      ctx.shadowColor = '#52623c12'
      ctx.shadowBlur = 6
      ctx.shadowOffsetY = 4
      ctx.fillText(letter.value,
        (metrics.actualBoundingBoxLeft - metrics.actualBoundingBoxRight) / 2,
        (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2)
      ctx.restore()
    }
    this.timeNode.textContent = this.elapsed.toFixed(1)
    this.whisper.style.left = `${clamp(this.x, 80, this.width - 80)}px`
    this.whisper.style.bottom = `${this.height - this.floor + 94}px`
    this.whisper.textContent = this.state === 'over' ? '앗, 놓쳤다!' : this.letters.length > 9 ? '으앗, 너무 많이 와요!' : Math.abs(this.vx) > 30 ? '이쪽으로 피하자!' : this.letters.length ? '어디로 떨어지려나…' : '위를 잘 보고 있어요…'
  }

  private frame = (time: number) => {
    this.animation = 0
    if (!document.hidden) {
      const dt = this.lastTime ? Math.min((time - this.lastTime) / 1000, 0.1) : 0
      this.lastTime = time
      this.accumulator += dt
      while (this.accumulator >= STEP) {
        this.update(STEP)
        this.accumulator -= STEP
      }
      this.draw()
    }
    if (!document.hidden) this.animation = requestAnimationFrame(this.frame)
  }
}
