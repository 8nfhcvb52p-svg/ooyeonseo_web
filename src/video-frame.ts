import type { VisionFrame } from './vision-runtime.ts'

export function closeVisionFrame(frame: VisionFrame) { if ('close' in frame) frame.close() }
export function visionTransfers(frame: VisionFrame): Transferable[] { return 'close' in frame ? [frame] : [frame.data.buffer as ArrayBuffer] }

export class VideoFrameCapture {
  private canvas?: HTMLCanvasElement

  async capture(video: HTMLVideoElement, maxWidth = 640): Promise<VisionFrame> {
    const width = Math.min(maxWidth, video.videoWidth), height = Math.max(2, Math.round(width * video.videoHeight / video.videoWidth))
    if (!width || !Number.isFinite(height)) throw new Error('Camera frame is not ready')
    if (typeof createImageBitmap === 'function') {
      try {
        const frame = await createImageBitmap(video, { resizeWidth: width, resizeHeight: height })
        if (frame.width === width && frame.height === height) return frame
        frame.close()
      }
      catch { /* Some WebViews cannot create or resize an ImageBitmap directly from video. */ }
    }
    const canvas = this.canvas ??= document.createElement('canvas')
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height }
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    ctx.drawImage(video, 0, 0, width, height)
    if (typeof createImageBitmap === 'function') {
      try { return await createImageBitmap(canvas) } catch { /* Transfer ImageData when bitmap transfer is unavailable. */ }
    }
    return ctx.getImageData(0, 0, width, height)
  }
}
