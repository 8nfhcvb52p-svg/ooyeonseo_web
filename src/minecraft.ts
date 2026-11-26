import { VisionSession } from './vision-session.ts'
import { VideoFrameCapture, closeVisionFrame, visionTransfers } from './video-frame.ts'
import { MinecraftCombat } from './minecraft-combat.ts'
import { MinecraftRenderer } from './minecraft-renderer.ts'
import type { HumanMask } from './snow-physics.ts'

export type MinecraftState = 'idle' | 'loading' | 'running' | 'error'
interface View {
  state(state: MinecraftState, message: string): void
  update(combat: MinecraftCombat, now: number): void
  graphicsReady(): void
}
export class MinecraftExperience {
  private combat = new MinecraftCombat()
  private renderer: MinecraftRenderer
  private video: HTMLVideoElement
  private view: View
  private graphics: Promise<void>
  private state: MinecraftState = 'idle'
  private stream?: MediaStream
  private worker?: VisionSession
  private capture = new VideoFrameCapture()
  private ready = false
  private inFlight = false
  private session = 0
  private sentAt = 0
  private videoTime = -1
  private timeout = 0
  private animation = 0
  private updatedAt = 0
  private disposed = false
  private resize: ResizeObserver
  private events = new AbortController()

  constructor(stage: HTMLElement, video: HTMLVideoElement, canvas: HTMLCanvasElement, damage: HTMLCanvasElement, view: View) {
    this.video = video; this.view = view
    this.renderer = new MinecraftRenderer(canvas, damage, video, () => this.fail('그래픽 연결이 끊겼어요. 새로고침해 주세요.'))
    this.graphics = this.renderer.load(new URL(import.meta.env.BASE_URL + 'minecraft/', location.href).href)
    void this.graphics.then(() => { if (!this.disposed) view.graphicsReady() }).catch(() => { if (!this.disposed) this.fail('검을 불러오지 못했어요. 새로고침해 주세요.') })
    const fit = () => {
      const rect = stage.getBoundingClientRect()
      this.combat.viewport = { x: rect.width, y: rect.height }
      this.renderer.resize(rect.width, rect.height)
    }
    this.resize = new ResizeObserver(fit); this.resize.observe(stage); fit()
    const signal = this.events.signal
    stage.addEventListener('pointerdown', event => {
      if (event.button !== 0 || (event.target as HTMLElement).closest('button, dialog, a')) return
      event.preventDefault(); stage.focus({ preventScroll: true })
      const rect = stage.getBoundingClientRect()
      this.attack({ x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)), y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)) })
    }, { signal })
    stage.addEventListener('keydown', event => {
      if ((event.target as HTMLElement).closest('button, dialog')) return
      if ((event.code === 'Space' || event.code === 'Enter') && !event.repeat) { event.preventDefault(); this.attack({ x: .5, y: .5 }) }
    }, { signal })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        cancelAnimationFrame(this.animation); this.animation = 0
        if (this.state === 'loading' || this.state === 'running') this.stop('화면을 떠나 카메라를 껐어요. 다시 시작할 수 있어요.')
      } else if (!this.disposed && !this.animation) this.animation = requestAnimationFrame(this.animate)
    }, { signal })
    this.animation = requestAnimationFrame(this.animate)
  }

  private attack(aim: { x: number; y: number }) {
    if (this.state !== 'running') return
    const now = performance.now() / 1000
    this.combat.attack(now, aim); this.renderer.draw(this.combat, now); this.view.update(this.combat, now)
  }
  async toggle() {
    if (this.disposed) return
    if (this.state === 'loading' || this.state === 'running') { this.stop(); return }
    const session = ++this.session
    this.setState('loading', '카메라 사용을 허용해 주세요.')
    try {
      if (!window.isSecureContext) throw new Error('secure-context')
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('unsupported')
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } } })
      if (this.disposed || session !== this.session) { stream.getTracks().forEach(track => track.stop()); return }
      this.stream = stream; this.video.srcObject = stream
      stream.getVideoTracks().forEach(track => track.addEventListener('ended', () => { if (session === this.session) this.fail('카메라 연결이 끊겼어요. 다시 시작해 주세요.') }, { signal: this.events.signal, once: true }))
      await Promise.all([this.video.play(), this.graphics])
      if (this.disposed || session !== this.session) return
      this.worker = new VisionSession('minecraft', () => new Worker(new URL('./minecraft-vision-worker.ts', import.meta.url), { type: 'module' }))
      this.worker.onmessage = event => {
        if (this.disposed || session !== this.session) return
        const result = event.data
        if (result.type === 'ready') {
          clearTimeout(this.timeout); this.ready = true
          this.setState('running', '중앙 조준점을 사람에게 맞추고 클릭·터치해 보세요.')
        } else if (result.type === 'progress') this.setState('loading', result.message)
        else if (result.type === 'result') {
          this.inFlight = false
          const mask = result.mask as HumanMask | undefined
          if (mask && mask.width >= 2 && mask.height >= 2 && mask.data.length === mask.width * mask.height) {
            this.combat.video = { x: this.video.videoWidth, y: this.video.videoHeight }
            this.combat.setMask(mask, performance.now() / 1000); this.renderer.setMask(mask)
          }
        } else if (result.type === 'error') { console.error('Minecraft vision:', result.message); this.fail('사람 인식을 준비하지 못했어요. 다시 시작해 주세요.') }
      }
      this.worker.onerror = event => { event.preventDefault(); if (session === this.session) this.fail('사람 인식을 불러오지 못했어요. 다시 시작해 주세요.') }
      this.worker.postMessage({ type: 'init', assetBase: new URL(import.meta.env.BASE_URL + 'mediapipe/', location.href).href })
      this.timeout = window.setTimeout(() => { if (session === this.session) this.fail('사람 인식 준비가 지연되고 있어요. 다시 시작해 주세요.') }, 60000)
    } catch (error) {
      if (this.disposed || session !== this.session) return
      const name = error instanceof Error ? error.name : '', message = error instanceof Error ? error.message : ''
      this.fail(name === 'NotAllowedError' ? '카메라 권한이 필요해요. 주소창에서 카메라 사용을 허용해 주세요.'
        : name === 'NotFoundError' ? '카메라를 찾지 못했어요. 연결한 뒤 다시 시작해 주세요.'
        : name === 'NotReadableError' ? '카메라를 다른 앱에서 사용 중인지 확인해 주세요.'
        : message === 'secure-context' ? '카메라는 HTTPS 또는 localhost에서 사용할 수 있어요.'
        : message === 'unsupported' ? '카메라를 지원하는 최신 브라우저로 열어 주세요.'
        : '카메라 또는 검을 준비하지 못했어요. 다시 시작해 주세요.')
    }
  }
  private async send(now: number) {
    const session = this.session, worker = this.worker
    if (!worker) return
    this.inFlight = true; this.sentAt = now; this.videoTime = this.video.currentTime
    try {
      const frame = await this.capture.capture(this.video)
      if (this.disposed || session !== this.session) { closeVisionFrame(frame); return }
      this.renderer.captureFrame(frame)
      worker.postMessage({ type: 'frame', frame, timestamp: now }, visionTransfers(frame))
    } catch { if (session === this.session) this.fail('카메라 영상을 읽지 못했어요. 다시 시작해 주세요.') }
  }
  private animate = (now: number) => {
    this.animation = 0
    if (this.disposed || document.hidden) return
    this.animation = requestAnimationFrame(this.animate)
    if (this.inFlight && now - this.sentAt > 10000) this.fail('사람 인식이 응답하지 않아요. 다시 시작해 주세요.')
    if (this.ready && !this.inFlight && this.video.readyState >= 2 && now - this.sentAt >= 1000 / 24 && this.video.currentTime !== this.videoTime) void this.send(now)
    this.renderer.draw(this.combat, now / 1000)
    if (now - this.updatedAt > 45) { this.updatedAt = now; this.view.update(this.combat, now / 1000) }
  }
  private setState(state: MinecraftState, message: string) { this.state = state; this.view.state(state, message) }
  private fail(message: string) { this.stop(); this.setState('error', message) }
  revive() { this.combat.revive(); this.renderer.draw(this.combat, performance.now() / 1000); this.view.update(this.combat, performance.now() / 1000) }
  reset() { this.combat.reset(); this.renderer.clearBackground(); this.view.update(this.combat, performance.now() / 1000) }
  stop(message = '카메라를 켜고, 다이아몬드 검을 들어 보세요.') {
    ++this.session; clearTimeout(this.timeout); this.worker?.terminate(); this.worker = undefined
    this.ready = false; this.inFlight = false; this.videoTime = -1
    this.stream?.getTracks().forEach(track => track.stop()); this.stream = undefined
    this.video.pause(); this.video.srcObject = null; this.reset(); this.setState('idle', message)
  }
  dispose() { this.disposed = true; this.stop(); cancelAnimationFrame(this.animation); this.resize.disconnect(); this.events.abort(); this.renderer.dispose() }
}
