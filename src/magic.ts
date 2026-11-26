import { VisionSession } from './vision-session.ts'
import { VideoFrameCapture, closeVisionFrame, visionTransfers } from './video-frame.ts'
import { MagicWorld, PinchTracker, cameraPoint, faceHatPose } from './magic-world.ts'
import type { Landmark } from './magic-world.ts'
import { MagicRenderer } from './magic-renderer.ts'
import { PalmCoverReset, palmCoversView } from './magic-cover.ts'
import type { CoverPhase } from './magic-cover.ts'

export type MagicState = 'idle' | 'loading' | 'running' | 'error'
interface MagicView { state(state: MagicState, message: string): void; update(world: MagicWorld, cover: CoverPhase): void }

export class MagicExperience {
  private world: MagicWorld
  private renderer: MagicRenderer
  private tracker = new PinchTracker()
  private cover = new PalmCoverReset()
  private video: HTMLVideoElement
  private view: MagicView
  private state: MagicState = 'idle'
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

  constructor(video: HTMLVideoElement, canvas: HTMLCanvasElement, view: MagicView) {
    this.video = video; this.view = view
    video.muted = true; video.playsInline = true
    const rect = canvas.getBoundingClientRect()
    this.world = new MagicWorld(rect.width, rect.height); this.renderer = new MagicRenderer(canvas)
    this.renderer.resize(rect.width, rect.height)
    this.resize = new ResizeObserver(() => {
      const rect = canvas.getBoundingClientRect()
      if (!rect.width || !rect.height || (rect.width === this.world.width && rect.height === this.world.height)) return
      this.world.resize(rect.width, rect.height); this.tracker.clear(); this.cover.clear(); this.renderer.resize(rect.width, rect.height)
    })
    this.resize.observe(canvas)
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
          this.setState('running', '얼굴과 머리 위 공간이 보이도록 카메라에서 조금 떨어져 주세요.')
        } else if (result.type === 'progress') this.setState('loading', result.message)
        else if (result.type === 'result') {
          this.inFlight = false
          this.receive(result.face, result.hands)
        } else if (result.type === 'error') {
          console.error('Magic vision:', result.message)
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
    const project = (p: { x: number; y: number }) => cameraPoint(p, this.world.width, this.world.height, this.video.videoWidth, this.video.videoHeight)
    const pose = face ? faceHatPose(face, project) : null
    if (this.world.hatMode !== 'waiting' || this.cover.phase !== 'idle') {
      const palm = palmCoversView(hands, point => {
        const mapped = project(point)
        return { x: mapped.x / this.world.width, y: mapped.y / this.world.height }
      }, this.world.height / this.world.width)
      if (this.cover.update(palm, !!pose, performance.now())) this.reset()
    }
    if (this.cover.phase !== 'idle') {
      this.world.setFace(null); this.world.clearHands(); this.tracker.clear()
      return
    }
    this.world.setFace(pose)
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
    this.world.step(dt); this.renderer.draw(this.world, this.state === 'running', this.markers)
    if (now - this.lastUpdate > 90) { this.lastUpdate = now; this.view.update(this.world, this.cover.phase) }
  }

  private setState(state: MagicState, message: string) { this.state = state; this.view.state(state, message) }
  private fail(message: string) { this.stop(); this.setState('error', message) }
  private reset() {
    this.world = new MagicWorld(this.world.width, this.world.height); this.tracker.clear()
    this.view.update(this.world, this.cover.phase)
  }
  showMarkers(show: boolean) { this.markers = show }
  stop(message = '카메라를 켜고, 나만의 작은 마술을 시작해 보세요.') {
    ++this.session; clearTimeout(this.timer)
    this.worker?.terminate(); this.worker = undefined; this.ready = false; this.inFlight = false; this.lastVideoTime = -1
    this.stream?.getTracks().forEach(track => track.stop()); this.stream = undefined
    this.video.pause(); this.video.srcObject = null
    this.cover.clear(); this.reset(); this.setState('idle', message)
  }
  dispose() { this.disposed = true; this.stop(); cancelAnimationFrame(this.animation); this.resize.disconnect(); this.listeners.abort() }
}
