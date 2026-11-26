import { VisionSession } from './vision-session.ts'
import { VideoFrameCapture, closeVisionFrame, visionTransfers } from './video-frame.ts'
import { PinchTracker, cameraPoint } from './magic-world.ts'
import type { Landmark } from './magic-world.ts'
import { RubberFaceModel } from './rubber-face-model.ts'
import { RubberFaceRenderer } from './rubber-face-renderer.ts'

export type RubberState = 'idle' | 'loading' | 'running' | 'error'
interface RubberView { state(state: RubberState, message: string): void; update(world: RubberFaceModel): void }

export class RubberFaceExperience {
  private world: RubberFaceModel
  private renderer: RubberFaceRenderer
  private tracker = new PinchTracker()
  private cheeks: { x: number; y: number }[] = []
  private width = 1
  private height = 1
  private video: HTMLVideoElement
  private view: RubberView
  private state: RubberState = 'idle'
  private stream?: MediaStream
  private worker?: VisionSession
  private ready = false
  private inFlight = false
  private capture = new VideoFrameCapture()
  private session = 0
  private lastSent = 0
  private lastVideoTime = -1
  private lastFrame = 0
  private lastUpdate = 0
  private timer = 0
  private animation = 0
  private disposed = false
  private markers = true
  private resize: ResizeObserver
  private listeners = new AbortController()

  constructor(video: HTMLVideoElement, canvas: HTMLCanvasElement, mask: HTMLCanvasElement, markers: HTMLCanvasElement, view: RubberView) {
    this.video = video; this.view = view
    video.muted = true; video.playsInline = true
    const rect = canvas.getBoundingClientRect()
    this.width = rect.width; this.height = rect.height
    this.world = new RubberFaceModel(); this.renderer = new RubberFaceRenderer(canvas, mask, markers)
    this.renderer.resize(rect.width, rect.height)
    this.resize = new ResizeObserver(() => {
      const rect = canvas.getBoundingClientRect()
      if (!rect.width || !rect.height || (rect.width === this.width && rect.height === this.height)) return
      this.width = rect.width; this.height = rect.height
      this.reset(); this.renderer.resize(rect.width, rect.height)
    })
    this.resize.observe(canvas)
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault(); this.fail('그래픽 연결이 끊겨 카메라를 껐어요. 새로고침한 뒤 다시 시작해 주세요.')
    }, { signal: this.listeners.signal })
    document.addEventListener('visibilitychange', () => {
      this.lastFrame = 0
      if (document.hidden) {
        cancelAnimationFrame(this.animation)
        if (this.state === 'loading' || this.state === 'running') this.stop('화면을 떠나 카메라를 껐어요. 다시 시작할 수 있어요.')
      } else if (!this.disposed) this.animation = requestAnimationFrame(this.animate)
    }, { signal: this.listeners.signal })
    this.animation = requestAnimationFrame(this.animate)
  }

  async toggle() {
    if (this.disposed) return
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
        if (session === this.session) this.fail('카메라 연결이 끊겼어요. 연결을 확인하고 다시 시작해 주세요.')
      }, { once: true, signal: this.listeners.signal })
      await this.video.play()
      if (session !== this.session || this.disposed) return
      this.worker = new VisionSession('magic', () => new Worker(new URL('./magic-vision-worker.ts', import.meta.url), { type: 'module' }))
      this.worker.onmessage = event => {
        if (session !== this.session || this.disposed) return
        const result = event.data
        if (result.type === 'ready') {
          clearTimeout(this.timer); this.ready = true
          this.setState('running', '얼굴 위에서 엄지와 검지를 붙인 채 천천히 당겨 보세요.')
        } else if (result.type === 'progress') this.setState('loading', result.message)
        else if (result.type === 'result') {
          this.inFlight = false
          this.receive(result.face, result.hands)
        } else if (result.type === 'error') {
          console.error('Rubber face vision:', result.message)
          this.fail('얼굴·손 인식을 준비하지 못했어요. 다시 시작해 주세요.')
        }
      }
      this.worker.onerror = event => { event.preventDefault(); if (session === this.session) this.fail('인식 기능을 불러오지 못했어요. 다시 시작해 주세요.') }
      this.worker.postMessage({ type: 'init', assetBase: new URL(import.meta.env.BASE_URL + 'mediapipe/', location.href).href })
      this.timer = window.setTimeout(() => { if (session === this.session) this.fail('인식 준비가 지연되고 있어요. 다시 시작해 주세요.') }, 60000)
    } catch (error) {
      if (session !== this.session || this.disposed) return
      const name = error instanceof Error ? error.name : '', message = error instanceof Error ? error.message : ''
      this.fail(name === 'NotAllowedError' ? '카메라 권한이 필요해요. 주소창에서 허용한 뒤 다시 시작해 주세요.'
        : name === 'NotFoundError' ? '카메라를 찾지 못했어요. 연결한 뒤 다시 시작해 주세요.'
        : name === 'NotReadableError' ? '카메라를 다른 앱에서 사용 중인지 확인해 주세요.'
        : message === 'secure-context' ? '카메라는 HTTPS 또는 localhost에서 사용할 수 있어요.'
        : message === 'camera-unsupported' ? '카메라를 지원하는 최신 브라우저로 열어 주세요.'
        : '카메라를 시작하지 못했어요. 연결과 권한을 확인해 주세요.')
    }
  }

  private receive(face: Landmark[] | null, hands: Landmark[][]) {
    const project = (p: { x: number; y: number }) => cameraPoint(p, this.width, this.height, this.video.videoWidth, this.video.videoHeight)
    this.world.setFace(face, project)
    if (face && face.length > 425) this.cheeks = [project(face[50]), project(face[280])].sort((a, b) => a.x - b.x)
    this.world.setHands(this.tracker.update(hands, project, this.video.videoHeight / this.video.videoWidth))
  }

  private async sendFrame(now: number) {
    const session = this.session, worker = this.worker
    if (!worker) return
    this.inFlight = true; this.lastSent = now; this.lastVideoTime = this.video.currentTime
    try {
      const frame = await this.capture.capture(this.video)
      if (session !== this.session || this.disposed) { closeVisionFrame(frame); return }
      worker.postMessage({ type: 'frame', frame, timestamp: now }, visionTransfers(frame))
    } catch { if (session === this.session) this.fail('카메라 영상을 읽지 못했어요. 다시 시작해 주세요.') }
  }

  private animate = (now: number) => {
    if (this.disposed || document.hidden) return
    this.animation = requestAnimationFrame(this.animate)
    const dt = this.lastFrame ? Math.min(.05, (now - this.lastFrame) / 1000) : 0
    this.lastFrame = now
    if (this.inFlight && now - this.lastSent > 10000) this.fail('인식이 응답하지 않아요. 다시 시작해 주세요.')
    if (this.ready && !this.inFlight && this.video.readyState >= 2 && this.video.currentTime !== this.lastVideoTime && now - this.lastSent >= 1000 / 30) void this.sendFrame(now)
    this.world.step(dt); this.renderer.draw(this.world, this.video, this.cheeks, this.markers)
    if (now - this.lastUpdate > 90) { this.lastUpdate = now; this.view.update(this.world) }
  }

  private setState(state: RubberState, message: string) { this.state = state; this.view.state(state, message) }
  private fail(message: string) { this.stop(); this.setState('error', message) }
  reset() {
    this.world.reset(); this.tracker.clear(); this.renderer.reset(); this.cheeks = []
    this.view.update(this.world)
  }
  showMarkers(show: boolean) { this.markers = show }
  stop(message = '카메라를 켜고, 얼굴을 말랑하게 늘려 보세요.') {
    ++this.session; clearTimeout(this.timer)
    this.worker?.terminate(); this.worker = undefined; this.ready = false; this.inFlight = false; this.lastVideoTime = -1
    this.stream?.getTracks().forEach(track => track.stop()); this.stream = undefined
    this.video.pause(); this.video.srcObject = null
    this.reset(); this.setState('idle', message)
  }
  dispose() { this.disposed = true; this.stop(); cancelAnimationFrame(this.animation); this.resize.disconnect(); this.listeners.abort(); this.renderer.dispose() }
}
