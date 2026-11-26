import { VisionSession } from './vision-session.ts'
import { VideoFrameCapture, closeVisionFrame, visionTransfers } from './video-frame.ts'
import { cameraToSurface, FingerTracker } from './water-surface.ts'
import type { FingerContact, Point } from './water-surface.ts'
import { WaterRenderer } from './water-renderer.ts'

export type WaterState = 'idle' | 'loading' | 'running' | 'error'
interface WaterView {
  state(state: WaterState, message: string): void
  count(hands: number, fingers: number): void
}
interface Contact extends FingerContact { lastSeen: number; lastRipple: number }

export class WaterTouch {
  private water: WaterRenderer
  private tracker = new FingerTracker()
  private contacts = new Map<number, Contact>()
  private video = document.createElement('video')
  private stream?: MediaStream
  private worker?: VisionSession
  private state: WaterState = 'idle'
  private session = 0
  private capture = new VideoFrameCapture()
  private workerReady = false
  private inFlight = false
  private lastVideoFrame = -1
  private lastDetection = 0
  private lastResult = 0
  private lastFrame = 0
  private accumulator = 0
  private animation = 0
  private startupTimer = 0
  private disposed = false
  private resize: ResizeObserver
  private pointer?: Point
  private markers = new Map<number, HTMLElement>()
  private listeners = new AbortController()
  private canvas: HTMLCanvasElement
  private markerLayer: HTMLElement
  private view: WaterView
  private handCount = -1
  private fingerCount = -1

  constructor(canvas: HTMLCanvasElement, markerLayer: HTMLElement, view: WaterView) {
    this.canvas = canvas; this.markerLayer = markerLayer; this.view = view
    this.video.muted = true; this.video.playsInline = true; this.video.autoplay = true
    this.video.className = 'water-video'; this.video.setAttribute('aria-hidden', 'true')
    canvas.parentElement!.append(this.video)
    this.water = new WaterRenderer(canvas, this.video)
    this.resize = new ResizeObserver(() => {
      const rect = canvas.getBoundingClientRect()
      this.water.resize(rect.width, rect.height)
      this.clearContacts()
    })
    this.resize.observe(canvas)
    const signal = this.listeners.signal
    canvas.addEventListener('pointerdown', event => {
      if (event.button !== 0) return
      canvas.setPointerCapture(event.pointerId)
      this.pointer = this.pointerPosition(event)
      this.water.surface.disturb(this.pointer, this.pointer, 1.1)
    }, { signal })
    canvas.addEventListener('pointermove', event => {
      if (!this.pointer) return
      const position = this.pointerPosition(event)
      this.water.surface.disturb(this.pointer, position, .4)
      this.pointer = position
    }, { signal })
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      canvas.addEventListener(event, () => { this.pointer = undefined }, { signal })
    }
    this.video.addEventListener('resize', () => this.clearContacts(), { signal })
    document.addEventListener('visibilitychange', () => {
      this.lastFrame = 0; this.accumulator = 0; this.clearContacts()
      // Do not leave a camera running when the tab is hidden.
      if (document.hidden) {
        cancelAnimationFrame(this.animation); this.animation = 0
        if (this.state === 'running' || this.state === 'loading') this.stop('화면을 떠나 카메라를 껐어요. 다시 시작할 수 있어요.')
      } else if (!this.disposed && !this.animation) this.animation = requestAnimationFrame(this.animate)
    }, { signal })
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault()
      this.fail('그래픽 연결이 끊겼어요. 페이지를 새로고침해 주세요.')
    }, { signal })
    this.animation = requestAnimationFrame(this.animate)
  }

  private pointerPosition(event: PointerEvent) {
    const rect = this.canvas.getBoundingClientRect()
    return { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height }
  }

  async toggle() {
    if (this.state === 'running' || this.state === 'loading') { this.stop(); return }
    const session = ++this.session
    this.setState('loading', '카메라 사용을 허용해 주세요.')
    try {
      if (!window.isSecureContext) throw new Error('secure-context')
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('camera-unsupported')
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } },
      })
      if (this.disposed || session !== this.session) { stream.getTracks().forEach(track => track.stop()); return }
      this.stream = stream; this.video.srcObject = stream
      for (const track of stream.getVideoTracks()) track.addEventListener('ended', () => {
        if (session === this.session) this.fail('카메라 연결이 끊겼어요. 연결을 확인하고 다시 시작해 주세요.')
      }, { once: true, signal: this.listeners.signal })
      await this.video.play()
      if (this.disposed || session !== this.session) return
      this.setState('loading', '손을 인식할 준비를 하고 있어요. 잠시만 기다려 주세요.')
      this.worker = new VisionSession('water', () => new Worker(new URL('./water-hand-worker.ts', import.meta.url), { type: 'module' }))
      this.worker.onmessage = event => {
        if (session !== this.session) return
        if (event.data.type === 'ready') {
          clearTimeout(this.startupTimer)
          this.workerReady = true
          this.setState('running', '카메라를 향해 양손을 펼치고 손가락을 움직여 보세요.')
        } else if (event.data.type === 'hands') {
          this.inFlight = false
          this.receiveHands(event.data.landmarks)
        } else if (event.data.type === 'error') {
          console.error('WaterTouch hand tracking:', event.data.message)
          this.fail('손 인식을 시작하지 못했어요. 다시 시작해 주세요.')
        }
      }
      this.worker.onerror = event => {
        event.preventDefault()
        if (session === this.session) this.fail('손 인식 기능을 불러오지 못했어요. 다시 시작해 주세요.')
      }
      this.worker.postMessage({ type: 'init', assetBase: new URL(import.meta.env.BASE_URL + 'mediapipe/', location.href).href })
      this.startupTimer = window.setTimeout(() => {
        if (session === this.session) this.fail('손 인식 준비가 지연되고 있어요. 다시 시작해 주세요.')
      }, 45000)
    } catch (error) {
      if (session !== this.session || this.disposed) return
      const name = error instanceof Error ? error.name : ''
      const message = error instanceof Error ? error.message : ''
      this.fail(name === 'NotAllowedError' ? '카메라 권한이 필요해요. 주소창의 카메라 권한을 허용한 뒤 다시 시작해 주세요.'
        : name === 'NotFoundError' ? '카메라를 찾지 못했어요. 카메라를 연결하고 다시 시작해 주세요.'
        : name === 'NotReadableError' ? '다른 앱에서 카메라를 사용 중일 수 있어요. 카메라 연결을 확인해 주세요.'
        : message === 'secure-context' ? '카메라는 HTTPS 또는 localhost에서 사용할 수 있어요. 해당 주소로 열어 주세요.'
        : message === 'camera-unsupported' ? '이 브라우저는 카메라를 지원하지 않아요. 최신 Chrome 또는 Safari로 열어 주세요.'
        : '카메라를 시작하지 못했어요. 연결과 권한을 확인하고 다시 시작해 주세요.')
    }
  }

  private setState(state: WaterState, message: string) { this.state = state; this.view.state(state, message) }
  private fail(message: string) { this.stop(); this.setState('error', message) }

  stop(message = '물결을 다시 만나고 싶다면 카메라를 켜 주세요.') {
    ++this.session
    clearTimeout(this.startupTimer)
    this.worker?.terminate(); this.worker = undefined
    this.workerReady = false; this.inFlight = false; this.lastVideoFrame = -1; this.lastDetection = 0
    this.stream?.getTracks().forEach(track => track.stop()); this.stream = undefined
    this.video.pause(); this.video.srcObject = null
    this.tracker.clear(); this.clearContacts(); this.water.surface.clear()
    this.setState('idle', message)
  }

  private receiveHands(hands: Point[][]) {
    const now = performance.now()
    const tips = this.tracker.update(hands)
    const cover = this.water.cover
    const visible = new Set<number>()
    for (const tip of tips) {
      const position = cameraToSurface(tip, cover)
      if (position.x < 0 || position.x > 1 || position.y < 0 || position.y > 1) continue
      visible.add(tip.id)
      const previous = this.contacts.get(tip.id)
      const dt = previous ? (now - previous.lastSeen) / 1000 : 0
      const distance = previous ? Math.hypot(position.x - previous.x, position.y - previous.y) : 0
      // Reacquisition and implausible jumps start a new ripple instead of a long streak.
      const continuous = previous && dt < .22 && distance < .24
      const from = continuous ? previous : position
      const speed = continuous ? distance / Math.max(dt, .01) : 0
      let lastRipple = previous?.lastRipple ?? 0
      if (!continuous || distance > .0018 || now - lastRipple > 220) {
        this.water.surface.disturb(from, position, continuous ? Math.min(.7, .12 + speed * .24) : .85)
        lastRipple = now
      }
      const contact = { ...position, id: tip.id, lastSeen: now, lastRipple }
      this.contacts.set(tip.id, contact)
      let marker = this.markers.get(tip.id)
      if (!marker) {
        marker = document.createElement('i'); marker.className = 'water-fingertip'
        this.markerLayer.append(marker); this.markers.set(tip.id, marker)
      }
      if (!previous || previous.x !== position.x) marker.style.left = `${position.x * 100}%`
      if (!previous || previous.y !== position.y) marker.style.top = `${position.y * 100}%`
    }
    for (const id of this.contacts.keys()) if (!visible.has(id)) {
      this.contacts.delete(id); this.markers.get(id)?.remove(); this.markers.delete(id)
    }
    this.lastResult = now
    this.updateCount(hands.length, visible.size)
  }

  private updateCount(hands: number, fingers: number) {
    if (hands === this.handCount && fingers === this.fingerCount) return
    this.handCount = hands; this.fingerCount = fingers
    this.view.count(hands, fingers)
  }

  private clearContacts() {
    this.contacts.clear(); this.markers.forEach(marker => marker.remove()); this.markers.clear()
    this.lastResult = 0; this.updateCount(0, 0)
  }

  private async sendFrame(now: number) {
    const worker = this.worker, session = this.session
    if (!worker) return
    this.inFlight = true; this.lastDetection = now; this.lastVideoFrame = this.water.cameraFrameVersion
    try {
      const frame = await this.capture.capture(this.video)
      if (session !== this.session || this.disposed) { closeVisionFrame(frame); return }
      worker.postMessage({ type: 'frame', frame, timestamp: now }, visionTransfers(frame))
    } catch {
      if (session === this.session) this.fail('카메라 영상을 읽지 못했어요. 다시 시작해 주세요.')
    }
  }

  private animate = (now: number) => {
    this.animation = 0
    if (this.disposed || document.hidden) return
    this.animation = requestAnimationFrame(this.animate)
    const dt = this.lastFrame ? Math.min((now - this.lastFrame) / 1000, .05) : 0
    this.lastFrame = now; this.accumulator += dt
    if (this.water.surface.active) {
      while (this.accumulator >= 1 / 120) { this.water.surface.step(); this.accumulator -= 1 / 120 }
    } else this.accumulator %= 1 / 120
    if (this.lastResult && now - this.lastResult > 350) this.clearContacts()
    if (this.state === 'running' && this.inFlight && now - this.lastDetection > 10000) {
      this.fail('손 인식이 응답하지 않아요. 다시 시작해 주세요.')
    }
    const cameraReady = !!this.stream && this.video.readyState >= 2
    if (cameraReady && this.workerReady && !this.inFlight && now - this.lastDetection >= 1000 / 30 && this.water.cameraFrameVersion !== this.lastVideoFrame) void this.sendFrame(now)
    this.water.draw(now / 1000, cameraReady)
  }

  setStrength(value: number) { this.water.strength = value }
  showMarkers(visible: boolean) { this.markerLayer.hidden = !visible }
  clear() { this.water.surface.clear() }

  dispose() {
    this.disposed = true; this.stop(); cancelAnimationFrame(this.animation)
    this.listeners.abort(); this.resize.disconnect(); this.water.dispose(); this.video.remove()
  }
}
