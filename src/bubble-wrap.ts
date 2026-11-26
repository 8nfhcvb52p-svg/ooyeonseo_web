type Point = { x: number; y: number }
type Bubble = Point & {
  key: string
  row: number
  column: number
  element: HTMLButtonElement
  recovering: boolean
  timer: number
}
type Callbacks = { onPop: () => void; onInteract: () => void }

// Test the entire segment so fast drags cannot jump over bubbles.
export function segmentHitsCircle(from: Point, to: Point, center: Point, radius: number): boolean {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const lengthSquared = dx * dx + dy * dy
  const fraction = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1,
    ((center.x - from.x) * dx + (center.y - from.y) * dy) / lengthSquared))
  return (from.x + fraction * dx - center.x) ** 2 + (from.y + fraction * dy - center.y) ** 2 <= radius ** 2
}

export class BubbleWrap {
  private sheet: HTMLDivElement
  private callbacks: Callbacks
  private bubbles = new Map<string, Bubble>()
  private pointers = new Map<number, Point>()
  private radius = 34
  private resizeFrame = 0

  constructor(sheet: HTMLDivElement, callbacks: Callbacks) {
    this.sheet = sheet
    this.callbacks = callbacks
    this.layout()
    window.addEventListener('resize', () => {
      cancelAnimationFrame(this.resizeFrame)
      this.resizeFrame = requestAnimationFrame(() => this.layout())
    })
    sheet.addEventListener('pointerdown', this.pointerDown)
    sheet.addEventListener('pointermove', this.pointerMove)
    sheet.addEventListener('pointerup', this.pointerUp)
    sheet.addEventListener('pointercancel', this.cancelPointer)
    sheet.addEventListener('lostpointercapture', this.cancelPointer)
    sheet.addEventListener('contextmenu', event => event.preventDefault())
    sheet.addEventListener('click', event => {
      // Pointer presses already pop on pointerdown; this covers keyboard/assistive clicks.
      if (event.detail !== 0) return
      const target = (event.target as Element).closest<HTMLButtonElement>('.bubble')
      const bubble = target ? this.bubbles.get(target.dataset.key!) : undefined
      if (!bubble) return
      callbacks.onInteract()
      this.pop(bubble)
    })
    sheet.addEventListener('keydown', this.navigate)
    window.addEventListener('blur', () => this.pointers.clear())
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pointers.clear()
    })
  }

  private layout() {
    this.pointers.clear()
    const { width, height } = this.sheet.getBoundingClientRect()
    const pitch = width < 600 ? 68 : 88
    const rowPitch = pitch * .87
    const diameter = pitch * .81
    this.radius = diameter / 2
    this.sheet.style.setProperty('--diameter', diameter + 'px')
    const rows = Math.ceil((height + pitch) / rowPitch)
    const columns = Math.ceil((width + pitch) / pitch)
    const retained = new Set<string>()
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const key = row + ':' + column
        retained.add(key)
        let bubble = this.bubbles.get(key)
        if (!bubble) {
          const element = document.createElement('button')
          element.type = 'button'
          element.className = 'bubble'
          element.tabIndex = -1
          element.dataset.key = key
          element.setAttribute('aria-label', '뽁뽁이 ' + (row + 1) + '행 ' + (column + 1) + '열')
          element.setAttribute('aria-disabled', 'false')
          element.innerHTML = '<span class="dome" aria-hidden="true"></span>'
          bubble = { key, element, row, column, x: 0, y: 0, recovering: false, timer: 0 }
          this.bubbles.set(key, bubble)
          this.sheet.append(element)
        }
        bubble.x = pitch * (column + .25 + (row % 2) * .5)
        bubble.y = row * rowPitch + pitch * .25
        bubble.element.style.left = bubble.x + 'px'
        bubble.element.style.top = bubble.y + 'px'
      }
    }
    for (const [key, bubble] of this.bubbles) {
      if (retained.has(key)) continue
      window.clearTimeout(bubble.timer)
      bubble.element.remove()
      this.bubbles.delete(key)
    }
    if (!this.sheet.querySelector('.bubble[tabindex="0"]')) {
      const middle = this.bubbles.get(Math.floor(rows / 2) + ':' + Math.floor(columns / 2))
      if (middle) middle.element.tabIndex = 0
    }
  }

  private point(event: PointerEvent): Point {
    const bounds = this.sheet.getBoundingClientRect()
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top }
  }

  private pop(bubble: Bubble) {
    if (bubble.recovering) return
    bubble.recovering = true
    const duration = 6200 + Math.random() * 2600
    bubble.element.style.setProperty('--refill-time', duration + 'ms')
    bubble.element.classList.add('is-popped')
    bubble.element.setAttribute('aria-disabled', 'true')
    this.callbacks.onPop()
    bubble.timer = window.setTimeout(() => {
      bubble.recovering = false
      bubble.element.classList.remove('is-popped')
      bubble.element.setAttribute('aria-disabled', 'false')
    }, duration)
  }

  private popSegment(from: Point, to: Point) {
    for (const bubble of this.bubbles.values()) {
      if (!bubble.recovering && segmentHitsCircle(from, to, bubble, this.radius)) this.pop(bubble)
    }
  }

  private pointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return
    event.preventDefault()
    this.callbacks.onInteract()
    this.sheet.setPointerCapture(event.pointerId)
    const point = this.point(event)
    this.pointers.set(event.pointerId, point)
    this.popSegment(point, point)
  }

  private pointerMove = (event: PointerEvent) => {
    let previous = this.pointers.get(event.pointerId)
    if (!previous) return
    if (event.pointerType === 'mouse' && event.buttons === 0) {
      this.pointers.delete(event.pointerId)
      return
    }
    for (const sample of event.getCoalescedEvents?.() ?? []) {
      const point = this.point(sample)
      this.popSegment(previous, point)
      previous = point
    }
    const current = this.point(event)
    this.popSegment(previous, current)
    this.pointers.set(event.pointerId, current)
  }

  private pointerUp = (event: PointerEvent) => {
    const previous = this.pointers.get(event.pointerId)
    if (previous) this.popSegment(previous, this.point(event))
    this.pointers.delete(event.pointerId)
    if (this.sheet.hasPointerCapture(event.pointerId)) this.sheet.releasePointerCapture(event.pointerId)
  }

  private cancelPointer = (event: PointerEvent) => {
    this.pointers.delete(event.pointerId)
  }

  private navigate = (event: KeyboardEvent) => {
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0],
    }
    const move = moves[event.key]
    const element = (event.target as Element).closest<HTMLButtonElement>('.bubble')
    if (!move || !element) return
    event.preventDefault()
    const current = this.bubbles.get(element.dataset.key!)!
    const target = this.bubbles.get((current.row + move[0]) + ':' + (current.column + move[1]))
    if (!target) return
    const bounds = this.sheet.getBoundingClientRect()
    if (target.x < 0 || target.x > bounds.width || target.y < 0 || target.y > bounds.height) return
    element.tabIndex = -1
    target.element.tabIndex = 0
    target.element.focus({ preventScroll: true })
  }
}
