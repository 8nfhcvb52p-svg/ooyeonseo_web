import { VisionSession } from './vision-session.ts'
import { VideoFrameCapture, closeVisionFrame, visionTransfers } from './video-frame.ts'
import { FingerTracker, cameraToSurface } from './water-surface.ts'
import type { Point } from './water-surface.ts'
import { SnowWorld } from './snow-physics.ts'
import type { HumanMask } from './snow-physics.ts'
import { BreathFog } from './snow-fog.ts'
import type { Mouth } from './snow-fog.ts'
import { SnowRenderer } from './snow-renderer.ts'

export type SnowState = 'idle' | 'loading' | 'running' | 'error'
export interface SnowStats { flakes: number; settled: number; fingers: number; body: boolean; breath: boolean; fog: boolean; snowing: boolean; pokes: number }
interface SnowView { state(state: SnowState, message: string): void; stats(stats: SnowStats): void }
interface IndexContact extends Point { lastSeen: number }

export class SnowExperience {
  private world: SnowWorld
  private fog: BreathFog
  private renderer: SnowRenderer
  private video = document.createElement('video')
  private canvas: HTMLCanvasElement
  private view: SnowView
  private resize: ResizeObserver
  private tracker = new FingerTracker()
  private contacts = new Map<number, IndexContact>()
  private mouth?: Mouth
  private mouthOpen = false
  private width = 1
  private height = 1
  private lastMask = 0
  private lastFace = 0
  private lastHands = 0
  private state: SnowState = 'idle'
  private stream?: MediaStream
  private worker?: VisionSession
  private capture = new VideoFrameCapture()
  private workerReady = false
  private inFlight = false
  private lastSentFrame = -1
  private lastSent = 0
  private session = 0
  private startupTimer = 0
  private animation = 0
  private lastFrame = 0
  private accumulator = 0
  private fogAccumulator = 0
  private lastStats = 0
  private lastStatsValue = ''
  private disposed = false
  private pointer?: Point
  private markersVisible = true
  private listeners = new AbortController()

  constructor(canvas: HTMLCanvasElement, overlay: HTMLCanvasElement, view: SnowView) {
    this.canvas = canvas; this.view = view
    this.video.muted = true; this.video.autoplay = true; this.video.playsInline = true
    this.video.className = 'snow-video'; this.video.setAttribute('aria-hidden', 'true')
    canvas.parentElement!.append(this.video)
    this.renderer = new SnowRenderer(canvas, overlay, this.video)
    const rect = canvas.getBoundingClientRect(); this.width = rect.width; this.height = rect.height
    this.world = new SnowWorld(this.width, this.height); this.fog = new BreathFog(this.width, this.height)
    this.renderer.resize(this.width, this.height)
    this.resize = new ResizeObserver(() => {
      const box = canvas.getBoundingClientRect()
      if (box.width === this.width && box.height === this.height) return
      this.width = box.width; this.height = box.height
      this.world = new SnowWorld(this.width, this.height); this.fog = new BreathFog(this.width, this.height)
      this.clearHands(); this.mouth = undefined; this.mouthOpen = false
      this.renderer.resize(this.width, this.height)
    })
    this.resize.observe(canvas)
    const signal = this.listeners.signal
    overlay.addEventListener('pointerdown', event => {
      if (event.button !== 0) return
      overlay.setPointerCapture(event.pointerId)
      this.pointer = this.pointerPosition(event); this.world.touch(-1, this.pointer)
      this.fog.erase(this.pointer, this.pointer)
    }, { signal })
    overlay.addEventListener('pointermove', event => {
      if (!this.pointer) return
      const point = this.pointerPosition(event)
      this.world.touch(-1, point); this.fog.erase(this.pointer, point); this.pointer = point
    }, { signal })
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) overlay.addEventListener(event, () => {
      this.pointer = undefined; this.world.release(-1)
    }, { signal })
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault(); this.fail('그래픽 연결이 끊겼어요. 새로고침해 주세요.')
    }, { signal })
    this.video.addEventListener('resize', () => { this.world.collider.clear(); this.clearHands(); this.mouth = undefined }, { signal })
    document.addEventListener('visibilitychange', () => {
      this.lastFrame = 0; this.accumulator = 0; this.fogAccumulator = 0
      if (document.hidden) {
        cancelAnimationFrame(this.animation); this.animation = 0
        if (this.state === 'running' || this.state === 'loading') this.stop('화면을 떠나 카메라를 껐어요. 다시 시작할 수 있어요.')
      } else if (!this.disposed && !this.animation) this.animation = requestAnimationFrame(this.animate)
    }, { signal })
    this.animation = requestAnimationFrame(this.animate)
  }

  private pointerPosition(event: PointerEvent) {
    const rect = this.canvas.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  async toggle() {
    if (this.state === 'running' || this.state === 'loading') { this.stop(); return }
    const session = ++this.session
    this.setState('loading', '카메라 사용을 허용해 주세요.')
    try {
      if (!window.isSecureContext) throw new Error('secure-context')
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('camera-unsupported')
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } } })
      if (session !== this.session || this.disposed) { stream.getTracks().forEach(track => track.stop()); return }
      this.stream = stream; this.video.srcObject = stream
      for (const track of stream.getVideoTracks()) track.addEventListener('ended', () => {
        if (session === this.session) this.fail('카메라 연결이 끊겼어요. 연결을 확인해 주세요.')
      }, { once: true, signal: this.listeners.signal })
      await this.video.play()
      if (session !== this.session || this.disposed) return
      this.setState('loading', '겨울을 준비하고 있어요…')
      this.worker = new VisionSession('snow', () => new Worker(new URL('./snow-vision-worker.ts', import.meta.url), { type: 'module' }))
      this.worker.onmessage = event => {
        if (session !== this.session) return
        const result = event.data
        if (result.type === 'ready') {
          clearTimeout(this.startupTimer); this.workerReady = true
          this.setState('running', '검지로 구름을 톡 찔러 보세요. 눈이 내리면 입을 벌려 입김을 만들 수 있어요.')
        } else if (result.type === 'progress') this.setState('loading', result.message)
        else if (result.type === 'result') { this.inFlight = false; this.receive(result) }
        else if (result.type === 'error') { console.error('Snow vision:', result.message); this.fail('손·몸·얼굴 인식을 준비하지 못했어요. 다시 시작해 주세요.') }
      }
      this.worker.onerror = event => { event.preventDefault(); if (session === this.session) this.fail('인식 기능을 불러오지 못했어요. 다시 시작해 주세요.') }
      this.worker.postMessage({ type: 'init', assetBase: new URL(import.meta.env.BASE_URL + 'mediapipe/', location.href).href })
      this.startupTimer = window.setTimeout(() => { if (session === this.session) this.fail('인식 준비가 지연되고 있어요. 다시 시작해 주세요.') }, 60000)
    } catch (error) {
      if (session !== this.session || this.disposed) return
      const name = error instanceof Error ? error.name : '', message = error instanceof Error ? error.message : ''
      this.fail(name === 'NotAllowedError' ? '카메라 권한이 필요해요. 주소창에서 카메라 사용을 허용한 뒤 다시 시작해 주세요.'
        : name === 'NotFoundError' ? '카메라를 찾지 못했어요. 연결하고 다시 시작해 주세요.'
        : name === 'NotReadableError' ? '카메라를 다른 앱에서 사용 중인지 확인해 주세요.'
        : message === 'secure-context' ? '카메라는 HTTPS 또는 localhost에서 사용할 수 있어요.'
        : message === 'camera-unsupported' ? '카메라를 지원하는 최신 브라우저로 열어 주세요.'
        : '카메라를 시작하지 못했어요. 연결과 권한을 확인해 주세요.')
    }
  }

  private setState(state: SnowState, message: string) { this.state = state; this.view.state(state, message) }
  private fail(message: string) { this.stop(); this.setState('error', message) }

  private receive(result: { hands: Point[][]; mask?: HumanMask; mouth?: Mouth | null }) {
    const now = performance.now(), cover = this.renderer.cover
    if (result.mask) { this.world.collider.update(result.mask, cover); this.lastMask = now }
    if ('mouth' in result) {
      this.lastFace = now
      if (result.mouth) {
        const point = cameraToSurface(result.mouth, cover)
        this.mouth = { x: point.x * this.width, y: point.y * this.height, width: result.mouth.width / cover.x * this.width, openness: result.mouth.openness }
        this.mouthOpen = result.mouth.openness > (this.mouthOpen ? .14 : .22)
      } else { this.mouth = undefined; this.mouthOpen = false }
    }
    const hands = result.hands.filter(hand => hand.length >= 21).slice(0, 2)
    const tips = this.tracker.update(hands), visible = new Set<number>()
    for (let hand = 0; hand < hands.length; hand++) {
      const landmarks = hands[hand], tip = tips[hand * 5 + 1]
      const wrist = landmarks[0], pip = landmarks[6], index = landmarks[8]
      // Folded index fingers do not poke clouds or wipe the lens.
      const aspect = (this.video.videoHeight || 720) / (this.video.videoWidth || 1280)
      const distance = (point: Point & { z?: number }) => Math.hypot(point.x - wrist.x, (point.y - wrist.y) * aspect, (point.z ?? 0) - ((wrist as { z?: number }).z ?? 0))
      if (distance(index) < distance(pip) * 1.03) continue
      const normalized = cameraToSurface(tip, cover)
      if (normalized.x < 0 || normalized.x > 1 || normalized.y < 0 || normalized.y > 1) continue
      const point = { x: normalized.x * this.width, y: normalized.y * this.height }, old = this.contacts.get(tip.id)
      visible.add(tip.id)
      const continuous = old && now - old.lastSeen < 200 && Math.hypot(point.x - old.x, point.y - old.y) < Math.min(this.width, this.height) * .35
      this.world.touch(tip.id, point); this.fog.erase(continuous ? old : point, point)
      this.contacts.set(tip.id, { ...point, lastSeen: now })
    }
    for (const id of this.contacts.keys()) if (!visible.has(id)) { this.contacts.delete(id); this.world.release(id) }
    this.lastHands = now
  }

  private clearHands() { for (const id of this.contacts.keys()) this.world.release(id); this.contacts.clear(); this.tracker.clear(); this.lastHands = 0 }

  private async sendFrame(now: number) {
    const session = this.session, worker = this.worker
    if (!worker) return
    this.inFlight = true; this.lastSent = now; this.lastSentFrame = this.renderer.frameVersion
    try {
      const frame = await this.capture.capture(this.video)
      if (session !== this.session || this.disposed) { closeVisionFrame(frame); return }
      worker.postMessage({ type: 'frame', frame, timestamp: now }, visionTransfers(frame))
    } catch { if (session === this.session) this.fail('카메라 영상을 읽지 못했어요. 다시 시작해 주세요.') }
  }

  private animate = (now: number) => {
    this.animation = 0
    if (this.disposed || document.hidden) return
    this.animation = requestAnimationFrame(this.animate)
    if (this.lastFrame && now - this.lastFrame < 1000 / 60 - .5) return
    const dt = this.lastFrame ? Math.min(.05, (now - this.lastFrame) / 1000) : 0
    this.lastFrame = now; this.accumulator += dt; this.fogAccumulator += dt
    if (this.lastMask && now - this.lastMask > 550) { this.world.collider.clear(); this.lastMask = 0 }
    if (this.lastFace && now - this.lastFace > 400) { this.mouthOpen = false; this.mouth = undefined }
    if (this.lastHands && now - this.lastHands > 250) this.clearHands()
    if (this.inFlight && now - this.lastSent > 10000) this.fail('인식이 응답하지 않아요. 다시 시작해 주세요.')
    while (this.accumulator >= 1 / 120) { this.world.step(1 / 120); this.accumulator -= 1 / 120 }
    const breath = !!this.mouth && this.mouthOpen && this.world.snowing
    while (this.fogAccumulator >= 1 / 30) {
      if (breath) this.fog.breathe(this.mouth!, this.mouth!.width, 1 / 30 * 1.8)
      this.fog.step(1 / 30); this.fogAccumulator -= 1 / 30
    }
    const ready = !!this.stream && this.video.readyState >= 2
    if (ready && this.workerReady && !this.inFlight && now - this.lastSent >= 1000 / 24 && this.renderer.frameVersion !== this.lastSentFrame) void this.sendFrame(now)
    this.renderer.draw(this.world, this.fog, ready, this.markersVisible ? [...this.contacts.values()] : [])
    if (now - this.lastStats >= 250) {
      this.lastStats = now
      const stats: SnowStats = { flakes: this.world.particles.length, settled: this.world.settled, fingers: this.contacts.size, body: this.world.collider.active, breath, fog: this.fog.active, snowing: this.world.snowing, pokes: this.world.pokes }
      const value = JSON.stringify(stats)
      if (value !== this.lastStatsValue) { this.lastStatsValue = value; this.view.stats(stats) }
    }
  }

  stop(message = '다시 겨울을 만나고 싶다면 카메라를 켜 주세요.') {
    ++this.session; clearTimeout(this.startupTimer)
    this.worker?.terminate(); this.worker = undefined; this.workerReady = false; this.inFlight = false; this.lastSentFrame = -1
    this.stream?.getTracks().forEach(track => track.stop()); this.stream = undefined
    this.video.pause(); this.video.srcObject = null
    this.clear(); this.world.collider.clear(); this.mouth = undefined; this.mouthOpen = false
    this.lastMask = 0; this.lastFace = 0
    this.setState('idle', message)
  }

  clear() { this.world.clear(); this.fog.clear(); this.clearHands(); this.lastStatsValue = '' }
  clearFog() { this.fog.clear() }
  showMarkers(show: boolean) { this.markersVisible = show }

  dispose() {
    this.disposed = true; this.stop(); cancelAnimationFrame(this.animation)
    this.listeners.abort(); this.resize.disconnect(); this.renderer.dispose(); this.video.remove()
  }
}
