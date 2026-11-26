import { detectTeeth } from './grillz-teeth.ts'
import { mouthFromLandmarks } from './snow-fog.ts'
import type { FaceLandmarker, HandLandmarker, ImageSegmenter } from '@mediapipe/tasks-vision'

export type VisionKind = 'water' | 'snow' | 'magic' | 'minecraft' | 'grillz' | 'echo'
export type VisionFrame = ImageBitmap | ImageData
export interface VisionRuntime { run(frame: VisionFrame, timestamp: number): Record<string, unknown>; close(): void }

/** One implementation for workers and embedded browsers that require an HTML canvas. */
async function initializeVisionRuntime(kind: VisionKind, assetBase: string, worker: boolean, progress: (message: string) => void, cancelled = () => false): Promise<VisionRuntime> {
  if (cancelled()) throw new DOMException('Vision session closed', 'AbortError')
  const sdk = await import('@mediapipe/tasks-vision')
  const resolved = await sdk.FilesetResolver.forVisionTasks(assetBase + 'wasm', true)
  const factory = (await import(/* @vite-ignore */ resolved.wasmLoaderPath)).default
  // A manual fileset avoids classic-script injection and the SDK's cleared ES-module factory.
  const files = { ...resolved, wasmLoaderPath: '' }
  const tasks: { close(): void }[] = []
  const freshFiles = () => { (globalThis as typeof globalThis & { ModuleFactory?: unknown }).ModuleFactory = factory; return files }
  const canvas = () => worker ? new OffscreenCanvas(1, 1) : document.createElement('canvas')
  async function register<T extends { close(): void }>(create: (delegate: 'GPU' | 'CPU') => Promise<T>) {
    if (cancelled()) throw new DOMException('Vision session closed', 'AbortError')
    const task = await create('GPU').catch(() => create('CPU'))
    tasks.push(task)
    if (cancelled()) throw new DOMException('Vision session closed', 'AbortError')
    return task
  }
  let hands: HandLandmarker | undefined, person: ImageSegmenter | undefined, face: FaceLandmarker | undefined, frameNumber = 0
  try {
    if (kind !== 'minecraft' && kind !== 'grillz' && kind !== 'echo') {
      progress('손끝을 알아보는 중이에요…')
      hands = await register(delegate => sdk.HandLandmarker.createFromOptions(freshFiles(), {
        canvas: canvas(), baseOptions: { modelAssetPath: assetBase + 'hand_landmarker.task', delegate }, runningMode: 'VIDEO', numHands: 2,
        minHandDetectionConfidence: .5, minHandPresenceConfidence: .5, minTrackingConfidence: .5,
      }))
    }
    if (kind === 'snow' || kind === 'minecraft') {
      progress('사람의 윤곽을 알아보는 중이에요…')
      person = await register(delegate => sdk.ImageSegmenter.createFromOptions(freshFiles(), {
        canvas: canvas(), baseOptions: { modelAssetPath: assetBase + 'selfie_segmenter_landscape.tflite', delegate },
        runningMode: 'VIDEO', outputConfidenceMasks: true, outputCategoryMask: false,
      }))
    }
    if (kind === 'snow' || kind === 'magic' || kind === 'grillz' || kind === 'echo') {
      progress('얼굴의 위치를 알아보는 중이에요…')
      face = await register(delegate => sdk.FaceLandmarker.createFromOptions(freshFiles(), {
        canvas: canvas(), baseOptions: { modelAssetPath: assetBase + 'face_landmarker.task', delegate },
        runningMode: 'VIDEO', numFaces: 1, outputFaceBlendshapes: false, outputFacialTransformationMatrixes: false,
      }))
    }
  } catch (error) { tasks.forEach(task => task.close()); throw error }
  function segment(frame: VisionFrame, timestamp: number) {
    let output: { width: number; height: number; data: Uint8Array } | undefined
    person!.segmentForVideo(frame, timestamp, segmented => {
      const masks = segmented.confidenceMasks
      if (!masks?.length) throw new Error('HumanSeg returned no confidence mask')
      const mask = masks[masks.length - 1], values = mask.getAsFloat32Array()
      const width = Math.min(256, mask.width), height = Math.max(2, Math.round(width * mask.height / mask.width))
      const data = new Uint8Array(width * height)
      for (let y = 0; y < height; y++) {
        const row = Math.min(mask.height - 1, Math.floor((y + .5) * mask.height / height)) * mask.width
        for (let x = 0; x < width; x++) {
          const sourceX = Math.min(mask.width - 1, Math.floor((x + .5) * mask.width / width))
          data[y * width + x] = Math.round(Math.max(0, Math.min(1, values[row + sourceX])) * 255)
        }
      }
      output = { width, height, data }
    })
    return output
  }
  const teethCanvas = kind === 'grillz' ? canvas() : undefined
  return {
    run(frame, timestamp) {
      if (kind === 'echo') return { type: 'result', face: face!.detectForVideo(frame, timestamp).faceLandmarks[0] ?? null }
      if (kind === 'grillz') {
        const landmarks = face!.detectForVideo(frame, timestamp).faceLandmarks[0] ?? null
        return { type: 'result', face: landmarks, teeth: detectTeeth(landmarks, frame, teethCanvas!) }
      }
      if (kind === 'minecraft') return { type: 'result', mask: segment(frame, timestamp) }
      const detected = hands!.detectForVideo(frame, timestamp)
      if (kind === 'water') return { type: 'hands', landmarks: detected.landmarks }
      if (kind === 'magic') return {
        type: 'result', hands: detected.landmarks,
        face: face!.detectForVideo(frame, timestamp).faceLandmarks[0] ?? null,
      }
      const result: Record<string, unknown> = { type: 'result', hands: detected.landmarks }
      if (frameNumber++ % 2 === 0) {
        result.mask = segment(frame, timestamp)
      } else {
        const detectedFace = face!.detectForVideo(frame, timestamp)
        result.mouth = detectedFace.faceLandmarks[0] ? mouthFromLandmarks(detectedFace.faceLandmarks[0], frame.width / frame.height) : null
      }
      return result
    },
    close() { tasks.forEach(task => task.close()); tasks.length = 0 },
  }
}

// Main-thread retries can overlap after cancellation; serialize use of the SDK's global factory.
let initializing: Promise<unknown> = Promise.resolve()
export function createVisionRuntime(...args: Parameters<typeof initializeVisionRuntime>): Promise<VisionRuntime> {
  const result = initializing.then(() => initializeVisionRuntime(...args))
  initializing = result.then(() => undefined, () => undefined)
  return result
}
