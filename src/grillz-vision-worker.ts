import { createVisionRuntime } from './vision-runtime.ts'
import { closeVisionFrame } from './video-frame.ts'
import type { VisionRuntime } from './vision-runtime.ts'

let runtime: VisionRuntime | undefined
self.onmessage = async (event: MessageEvent) => {
  const message = event.data
  if (message.type === 'init') {
    try {
      runtime = await createVisionRuntime('grillz', message.assetBase, true, message => self.postMessage({ type: 'progress', message }))
      self.postMessage({ type: 'ready' })
    } catch (error) { self.postMessage({ type: 'error', message: String(error) }) }
  } else if (message.type === 'frame') {
    try { self.postMessage(runtime!.run(message.frame, message.timestamp)) }
    catch (error) { self.postMessage({ type: 'error', message: String(error) }) }
    finally { closeVisionFrame(message.frame) }
  }
}
