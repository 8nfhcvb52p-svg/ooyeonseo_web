import type { VisionKind, VisionRuntime } from './vision-runtime.ts'

/** Keep the worker fast path; fall back to the same models if a WebView blocks workers. */
export class VisionSession {
  onmessage: ((event: MessageEvent) => void) | null = null
  onerror: ((event: ErrorEvent) => void) | null = null
  private worker?: Worker
  private runtime?: VisionRuntime
  private disposed = false
  private ready = false
  private fallback = false
  private kind: VisionKind
  private factory: () => Worker
  private init?: { type: string; assetBase: string }

  constructor(kind: VisionKind, factory: () => Worker) { this.kind = kind; this.factory = factory }

  postMessage(message: any, transfer: Transferable[] = []) {
    if (this.disposed) return
    if (message.type === 'init') {
      this.init = message
      if (typeof Worker !== 'function' || typeof OffscreenCanvas !== 'function') { void this.startMain(); return }
      try {
        this.worker = this.factory()
        this.worker.onmessage = event => {
          if (this.disposed) return
          if (event.data.type === 'error' && !this.ready) { void this.startMain(); return }
          if (event.data.type === 'ready') this.ready = true
          this.onmessage?.(event)
        }
        this.worker.onerror = event => {
          if (!this.ready) { event.preventDefault(); void this.startMain() }
          else this.onerror?.(event)
        }
        this.worker.postMessage(message)
      } catch { void this.startMain() }
      return
    }
    if (this.worker) { this.worker.postMessage(message, transfer); return }
    // A task is posted after the current input/render callbacks; no inference backlog is created.
    if (message.type === 'frame' && this.runtime) setTimeout(() => {
      try {
        if (!this.disposed && this.runtime) this.emit(this.runtime.run(message.frame, message.timestamp))
      } catch (error) { this.emit({ type: 'error', message: String(error) }) }
      finally { if ('close' in message.frame) message.frame.close() }
    }, 0)
  }

  private emit(data: unknown) { if (!this.disposed) this.onmessage?.(new MessageEvent('message', { data })) }

  private async startMain() {
    if (this.disposed || this.fallback || !this.init) return
    this.fallback = true; this.worker?.terminate(); this.worker = undefined
    try {
      const { createVisionRuntime } = await import('./vision-runtime.ts')
      if (this.disposed) return
      const runtime = await createVisionRuntime(this.kind, this.init.assetBase, false, message => this.emit({ type: 'progress', message }), () => this.disposed)
      if (this.disposed) { runtime.close(); return }
      this.runtime = runtime; this.ready = true; this.emit({ type: 'ready' })
    } catch (error) { this.emit({ type: 'error', message: String(error) }) }
  }

  terminate() { this.disposed = true; this.worker?.terminate(); this.worker = undefined; this.runtime?.close(); this.runtime = undefined }
}
