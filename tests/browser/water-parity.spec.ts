import { test, expect } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'

test('WebGL renderer preserves the previous idle, camera, and ripple pixels at both pixel densities', async ({ page }) => {
  await page.route('**/water-parity.html', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body></body></html>' }))
  await page.goto('/water-parity.html')
  const results = await page.evaluate(async () => {
    const { WaterRenderer: Reference } = await import('/tests/fixtures/water-renderer-reference.ts')
    const { WaterRenderer: Optimized } = await import('/src/water-renderer.ts')
    const source = document.createElement('canvas'); source.width = 1280; source.height = 720
    const ctx = source.getContext('2d')!
    ctx.fillStyle = '#bfd4c0'; ctx.fillRect(0, 0, 1280, 720)
    for (let y = 0; y < 720; y += 32) for (let x = 0; x < 1280; x += 32) {
      ctx.fillStyle = (x / 32 + y / 32) % 2 ? '#547e7b' : '#bfd4c0'; ctx.fillRect(x, y, 32, 32)
    }
    const stream = source.captureStream(30)
    const redraw = setInterval(() => { ctx.fillStyle = '#bfd4c0'; ctx.fillRect(0, 0, 32, 32) }, 33)
    const video = document.createElement('video'); video.muted = true; video.playsInline = true
    video.srcObject = stream; document.body.append(video); await video.play()
    const results: { width: number; height: number; dpr: number; camera: boolean; waves: boolean; maxChannelDifference: number; differentChannels: number; channels: number; maxHeightDifference: number; glError: number }[] = []
    for (const dpr of [1, 2]) {
      Object.defineProperty(window, 'devicePixelRatio', { configurable: true, value: dpr })
      const beforeCanvas = document.createElement('canvas'), afterCanvas = document.createElement('canvas')
      document.body.append(beforeCanvas, afterCanvas)
      const before = new Reference(beforeCanvas, video), after = new Optimized(afterCanvas, video)
      await new Promise<void>(resolve => {
        video.requestVideoFrameCallback(() => resolve())
      })
      for (const [width, height] of [[640, 480], [390, 844]]) {
        before.resize(width, height); after.resize(width, height)
        for (const waves of [false, true]) {
          before.surface.clear(); after.surface.clear()
          if (waves) for (let frame = 0; frame < 80; frame++) {
            if (frame % 4 === 0) for (let i = 0; i < 10; i++) {
              const from = { x: .1 + i * .08, y: .4 + Math.sin(frame / 20) * .1 }
              const to = { x: from.x + .012, y: from.y + .01 }
              before.surface.disturb(from, to, .5); after.surface.disturb(from, to, .5)
            }
            before.surface.step(); after.surface.step()
          }
          let maxHeightDifference = 0
          for (let i = 0; i < before.surface.heights.length; i++) maxHeightDifference = Math.max(maxHeightDifference, Math.abs(before.surface.heights[i] - after.surface.heights[i]))
          for (const camera of [false, true]) {
            before.strength = 1.7; after.strength = 1.7
            before.draw(12.345, camera); after.draw(12.345, camera)
            const oldGl = beforeCanvas.getContext('webgl2')!, newGl = afterCanvas.getContext('webgl2')!
            const pixels = beforeCanvas.width * beforeCanvas.height * 4
            const oldPixels = new Uint8Array(pixels), newPixels = new Uint8Array(pixels)
            oldGl.readPixels(0, 0, beforeCanvas.width, beforeCanvas.height, oldGl.RGBA, oldGl.UNSIGNED_BYTE, oldPixels)
            newGl.readPixels(0, 0, afterCanvas.width, afterCanvas.height, newGl.RGBA, newGl.UNSIGNED_BYTE, newPixels)
            let maxChannelDifference = 0, differentChannels = 0
            for (let i = 0; i < pixels; i++) {
              const difference = Math.abs(oldPixels[i] - newPixels[i])
              maxChannelDifference = Math.max(maxChannelDifference, difference)
              if (difference) differentChannels++
            }
            results.push({ width, height, dpr, camera, waves, maxChannelDifference, differentChannels, channels: pixels, maxHeightDifference, glError: newGl.getError() })
          }
        }
      }
      before.dispose(); after.dispose(); beforeCanvas.remove(); afterCanvas.remove()
    }
    clearInterval(redraw); stream.getTracks().forEach(track => track.stop()); video.remove()
    return results
  })
  await mkdir('output/water-optimization', { recursive: true })
  await writeFile('output/water-optimization/pixel-parity.json', JSON.stringify(results, null, 2))
  for (const result of results) {
    expect(result.glError, JSON.stringify(result)).toBe(0)
    expect(result.maxHeightDifference, JSON.stringify(result)).toBeLessThan(1e-6)
    expect(result.maxChannelDifference, JSON.stringify(result)).toBeLessThanOrEqual(1)
    expect(result.differentChannels / result.channels, JSON.stringify(result)).toBeLessThan(.001)
  }
})

test('flat camera frames reuse their draw and texture uploads, while ripples keep updating', async ({ page }) => {
  await page.route('**/water-render-work.html', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body></body></html>' }))
  await page.goto('/water-render-work.html')
  const results = await page.evaluate(async () => {
    const { WaterRenderer } = await import('/src/water-renderer.ts')
    const source = document.createElement('canvas'); source.width = 640; source.height = 360
    source.getContext('2d')!.fillRect(0, 0, 640, 360)
    const stream = source.captureStream(30)
    const video = document.createElement('video'); video.muted = true; video.srcObject = stream
    document.body.append(video); await video.play()
    const canvas = document.createElement('canvas'); document.body.append(canvas)
    const renderer = new WaterRenderer(canvas, video); renderer.resize(640, 480)
    const gl = canvas.getContext('webgl2')!
    let draws = 0, uploads = 0
    const draw = gl.drawArrays.bind(gl), upload = gl.texSubImage2D.bind(gl)
    gl.drawArrays = (...args) => { draws++; draw(...args) }
    gl.texSubImage2D = (...args: any[]) => { uploads++; upload(...args as Parameters<typeof upload>) }
    renderer.draw(0, true)
    const initial = { draws, uploads }
    for (let i = 1; i <= 120; i++) renderer.draw(i / 120, true)
    const unchanged = { draws: draws - initial.draws, uploads: uploads - initial.uploads }
    renderer.surface.disturb({ x: .5, y: .5 }, { x: .55, y: .55 }, .5)
    for (let i = 0; i < 60; i++) { renderer.surface.step(); renderer.draw(i / 60, true) }
    const animated = { draws: draws - initial.draws, uploads: uploads - initial.uploads }
    renderer.surface.clear(); renderer.draw(2, true)
    const cleared = { draws, uploads }
    for (let i = 1; i <= 60; i++) { renderer.surface.step(); renderer.draw(2 + i / 60, true) }
    const resting = { draws: draws - cleared.draws, uploads: uploads - cleared.uploads }
    const glError = gl.getError()
    renderer.dispose(); stream.getTracks().forEach(track => track.stop()); video.remove(); canvas.remove()
    return { unchanged, animated, resting, glError }
  })
  expect(results.unchanged).toEqual({ draws: 0, uploads: 0 })
  expect(results.animated).toEqual({ draws: 60, uploads: 60 })
  expect(results.resting).toEqual({ draws: 0, uploads: 0 })
  expect(results.glError).toBe(0)
})
