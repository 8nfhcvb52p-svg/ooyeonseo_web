import { copyFile, mkdir } from 'node:fs/promises'

const destination = new URL('../public/mediapipe/wasm/', import.meta.url)
await mkdir(destination, { recursive: true })
for (const file of ['vision_wasm_module_internal.js', 'vision_wasm_module_internal.wasm']) {
  await copyFile(new URL(`../node_modules/@mediapipe/tasks-vision/wasm/${file}`, import.meta.url), new URL(file, destination))
}
