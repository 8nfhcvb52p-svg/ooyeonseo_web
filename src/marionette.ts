import { VisionSession } from './vision-session.ts'
import { VideoFrameCapture, closeVisionFrame, visionTransfers } from './video-frame.ts'
import { demoPose, easePose, HandPuppets, restPose } from './marionette-motion.ts'
import type { HandPoint } from './marionette-motion.ts'
import { MarionetteRenderer } from './marionette-renderer.ts'

export type CameraState = 'idle' | 'loading' | 'running' | 'error'
interface MarionetteView { state(state: CameraState, message: string): void; tracking(count: number): void }

export class MarionetteExperience {
  renderer: MarionetteRenderer
  sensitivity = 1
  mode: 'demo' | 'pointer' | 'camera' = 'demo'
  private video: HTMLVideoElement
  private puppets = new HandPuppets()
  private view: MarionetteView
  private pose = restPose()
  private target = restPose()
  private state: CameraState = 'idle'
  private stream?: MediaStream
  private worker?: VisionSession
  private capture = new VideoFrameCapture()
  private observer: ResizeObserver
  private listeners = new AbortController()
  private generation = 0
  private animation = 0
  private timer = 0
  private lastFrame = 0
  private lastSent = 0
  private lastVideoTime = -1
  private lastUI = 0
  private ready = false
  private inFlight = false
  private disposed = false
  private time = 0
  private reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches

  constructor(video: HTMLVideoElement, canvas: HTMLCanvasElement, view: MarionetteView) {
    this.video = video; this.view = view; this.renderer = new MarionetteRenderer(canvas)
    this.observer = new ResizeObserver(() => this.renderer.resize()); this.observer.observe(canvas)
    const signal = this.listeners.signal
    canvas.addEventListener('pointermove', event => {
      if (this.mode !== 'pointer') return
      const r = canvas.getBoundingClientRect(), x = (event.clientX - r.left) / r.width, y = (event.clientY - r.top) / r.height
      this.target = { x: (x - .5) * 340, lift: (1 - y) * 105 - 20, tilt: (x - .5) * .3, head: (x - .5) * .6,
        leftArm: Math.max(0, 1 - y * 1.2), rightArm: Math.max(0, x * .8), leftLeg: Math.max(0, (.5 - x) * .9), rightLeg: Math.max(0, (x - .5) * .9) }
    }, { signal })
    canvas.addEventListener('pointerdown', event => { if (this.mode === 'pointer') canvas.setPointerCapture(event.pointerId) }, { signal })
    canvas.addEventListener('keydown', event => {
      if (this.mode !== 'pointer' || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(event.key)) return
      event.preventDefault()
      if (event.key === 'ArrowLeft') this.target.x = Math.max(-200, this.target.x - 20)
      if (event.key === 'ArrowRight') this.target.x = Math.min(200, this.target.x + 20)
      if (event.key === 'ArrowUp') this.target.lift = Math.min(90, this.target.lift + 15)
      if (event.key === 'ArrowDown') this.target.lift = Math.max(-40, this.target.lift - 15)
      if (event.key === ' ') { this.target.leftArm = this.target.leftArm > .5 ? .15 : .95; this.target.rightArm = this.target.leftArm }
    }, { signal })
    document.addEventListener('visibilitychange', () => {
      this.lastFrame = 0
      if (document.hidden) { cancelAnimationFrame(this.animation); if (this.state === 'running' || this.state === 'loading') this.stop('화면을 떠나 카메라를 껐어요. 다시 켜면 공연이 이어져요.') }
      else if (!this.disposed) this.animation = requestAnimationFrame(this.animate)
    }, { signal })
    this.animation = requestAnimationFrame(this.animate)
  }

  async toggleCamera() {
    if (this.disposed) return
    if (this.state === 'running' || this.state === 'loading') { this.stop(); return }
    const generation = ++this.generation; this.setState('loading', '카메라 사용을 허용해 주세요.')
    try {
      if (!isSecureContext) throw new Error('secure')
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('unsupported')
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } } })
      if (generation !== this.generation || this.disposed) { stream.getTracks().forEach(t => t.stop()); return }
      this.stream = stream; this.video.srcObject = stream
      stream.getVideoTracks().forEach(track => track.addEventListener('ended', () => {
        if (generation === this.generation) this.fail('카메라 연결이 끊겼어요. 다시 연결해 주세요.')
      }, { once: true, signal: this.listeners.signal }))
      await this.video.play()
      if (generation !== this.generation || this.disposed) return
      const worker = this.worker = new VisionSession('water', () => new Worker(new URL('./water-hand-worker.ts', import.meta.url), { type: 'module' }))
      worker.onmessage = event => {
        if (generation !== this.generation) return
        const data = event.data
        if (data.type === 'ready') { clearTimeout(this.timer); this.ready = true; this.mode = 'camera'; this.setState('running', '양손을 화면 위쪽에 보여 주세요. 각 손 아래에 인형이 매달려요.') }
        if (data.type === 'progress') this.setState('loading', data.message)
        if (data.type === 'error') this.fail('손 인식을 준비하지 못했어요. 다시 시도하거나 마우스로 체험해 주세요.')
        if (data.type === 'hands') { this.inFlight = false; this.receive(data.landmarks) }
      }
      worker.onerror = event => { event.preventDefault(); if (generation === this.generation) this.fail('손 인식이 멈췄어요. 카메라를 다시 켜 주세요.') }
      worker.postMessage({ type: 'init', assetBase: new URL(import.meta.env.BASE_URL + 'mediapipe/', location.href).href })
      this.timer = window.setTimeout(() => { if (generation === this.generation) this.fail('손 인식 준비가 지연되고 있어요. 다시 시도해 주세요.') }, 60000)
    } catch (error) {
      if (generation !== this.generation) return
      const name = error instanceof Error ? error.name : '', message = error instanceof Error ? error.message : ''
      this.fail(name === 'NotAllowedError' ? '카메라 권한이 필요해요. 주소창에서 허용한 뒤 다시 켜 주세요.'
        : name === 'NotFoundError' ? '카메라를 찾지 못했어요. 마우스로도 체험할 수 있어요.'
        : name === 'NotReadableError' ? '다른 앱에서 카메라를 사용 중인지 확인해 주세요.'
        : message === 'secure' ? '카메라는 HTTPS 또는 localhost에서 사용할 수 있어요.'
        : message === 'unsupported' ? '카메라를 지원하는 최신 브라우저로 열어 주세요. 마우스 체험도 가능해요.'
        : '카메라를 시작하지 못했어요. 연결을 확인한 뒤 다시 켜 주세요.')
    }
  }
  private receive(hands: HandPoint[][]) {
    this.puppets.receive(hands, performance.now(), this.video.videoWidth / this.video.videoHeight, this.sensitivity)
  }
  private async sendFrame(now: number) {
    const generation = this.generation, worker = this.worker!
    this.inFlight = true; this.lastSent = now; this.lastVideoTime = this.video.currentTime
    try {
      const frame = await this.capture.capture(this.video, 640)
      if (generation !== this.generation) { closeVisionFrame(frame); return }
      worker.postMessage({ type: 'frame', frame, timestamp: now }, visionTransfers(frame))
    } catch { if (generation === this.generation) this.fail('카메라 영상을 읽지 못했어요. 다시 켜 주세요.') }
  }
  private animate = (now: number) => {
    if (this.disposed || document.hidden) return
    this.animation = requestAnimationFrame(this.animate)
    const dt = this.lastFrame ? Math.min(.05, (now - this.lastFrame) / 1000) : 0; this.lastFrame = now; this.time += dt
    if (this.inFlight && now - this.lastSent > 10000) this.fail('손 인식이 응답하지 않아요. 카메라를 다시 켜 주세요.')
    if (this.ready && !this.inFlight && this.video.readyState >= 2 && this.video.currentTime !== this.lastVideoTime && now - this.lastSent > 45) void this.sendFrame(now)
    if (this.mode === 'demo') this.target = this.reducedMotion ? restPose() : demoPose(this.time)
    const puppets = this.puppets.step(dt, now)
    this.pose = easePose(this.pose, this.target, dt)
    if (this.mode === 'camera') this.renderer.drawCamera(puppets, this.video.videoWidth, this.video.videoHeight)
    else this.renderer.draw(this.pose, this.reducedMotion ? 0 : this.time)
    if (now - this.lastUI > 100) { this.lastUI = now; this.view.tracking(this.mode === 'camera' ? puppets.length : 0) }
  }
  setMode(mode: 'demo' | 'pointer') { this.stop(); this.mode = mode; this.target = restPose() }
  reset() { this.target = restPose(); this.pose = restPose(); this.time = 0; this.puppets.tracks.forEach(track => { track.pose = restPose() }) }
  private setState(state: CameraState, message: string) { this.state = state; this.view.state(state, message) }
  private fail(message: string) { this.stop(); this.setState('error', message) }
  stop(message = '카메라를 켜고, 손끝으로 작은 공연을 시작해 보세요.') {
    ++this.generation; clearTimeout(this.timer); this.worker?.terminate(); this.worker = undefined
    this.stream?.getTracks().forEach(track => track.stop()); this.stream = undefined; this.video.pause(); this.video.srcObject = null
    this.ready = false; this.inFlight = false; this.lastVideoTime = -1; this.mode = 'demo'
    this.puppets.clear(); this.setState('idle', message)
  }
  dispose() { this.disposed = true; this.stop(); cancelAnimationFrame(this.animation); this.observer.disconnect(); this.listeners.abort() }
}
