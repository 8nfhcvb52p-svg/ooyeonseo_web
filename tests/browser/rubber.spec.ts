import { test, expect } from '@playwright/test'
import { FACE_OVAL } from '../../src/rubber-face-model.ts'

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] } })

test('home route, real face/hand models, camera teardown and responsive layout', async ({ page }) => {
  test.setTimeout(90000)
  const errors: string[] = [], models = new Set<string>()
  page.on('pageerror', error => errors.push(error.message))
  page.on('response', response => { if (response.ok() && /hand_landmarker.task|face_landmarker.task/.test(response.url())) models.add(new URL(response.url()).pathname) })
  await page.goto('/')
  await page.getByRole('link', { name: '고무 인간', exact: true }).click()
  await expect(page.getByRole('heading', { name: '고무 인간' })).toBeVisible()
  await expect(page.locator('.screen-nav a[aria-current="page"]')).toContainText('고무 인간')
  await page.screenshot({ path: 'test-results/rubber-desktop.png', fullPage: true })
  await page.getByRole('button', { name: '카메라 켜고 시작하기' }).click()
  await expect(page.locator('.rubber-page')).toHaveAttribute('data-state', 'running', { timeout: 65000 })
  expect(models.size).toBe(2)
  await page.evaluate(() => { (window as any).__rubberTrack = (document.querySelector('video')!.srcObject as MediaStream).getVideoTracks()[0] })
  await page.getByRole('button', { name: '카메라 끄기' }).click()
  expect(await page.evaluate(() => (window as any).__rubberTrack.readyState)).toBe('ended')
  expect(await page.locator('video').evaluate(video => video.srcObject)).toBeNull()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('.rubber-stage')).toBeVisible()
  await expect(page.locator('.screen-nav a[aria-current="page"]')).toBeInViewport()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: 'test-results/rubber-mobile.png', fullPage: true })
  expect(errors).toEqual([])
})

async function syntheticCamera(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const canvas = document.createElement('canvas'); canvas.width = 1280; canvas.height = 720
      const ctx = canvas.getContext('2d')!
      let mouthColor = '#9c5b4d'
      window.addEventListener('rubber-test-expression', event => { mouthColor = (event as CustomEvent<string>).detail })
      const draw = () => {
        ctx.fillStyle = '#738e90'; ctx.fillRect(0, 0, 1280, 720)
        ctx.fillStyle = '#c99b7e'; ctx.beginPath(); ctx.ellipse(640, 360, 230, 270, 0, 0, 2 * Math.PI); ctx.fill()
        ctx.fillStyle = '#202b2a'
        for (const x of [555, 725]) { ctx.beginPath(); ctx.ellipse(x, 290, 23, 14, 0, 0, 2 * Math.PI); ctx.fill() }
        ctx.fillStyle = mouthColor; ctx.beginPath(); ctx.ellipse(640, 450, 48, 15, 0, 0, 2 * Math.PI); ctx.fill()
        ctx.fillStyle = '#af765a'; ctx.beginPath(); ctx.ellipse(640, 365, 18, 25, 0, 0, 2 * Math.PI); ctx.fill()
      }
      draw()
      const timer = setInterval(draw, 33), stream = canvas.captureStream(30)
      const track = stream.getVideoTracks()[0], stop = track.stop.bind(track)
      track.stop = () => { clearInterval(timer); stop() }
      return stream
    }
  })
  await page.route('**/src/magic-vision-worker.ts*', route => route.fulfill({ contentType: 'text/javascript', body: `
    const oval = ${JSON.stringify(FACE_OVAL)};
    let command = {x:.5, y:.5, pinch:false, visible:false, face:true};
    const channel = new BroadcastChannel('rubber-test');
    channel.onmessage = event => { command = event.data; };
    self.onmessage = event => {
      if (event.data.type === 'init') self.postMessage({type:'ready'});
      if (event.data.type === 'frame') {
        const face = Array.from({length:478}, () => ({x:.5,y:.5,z:0}));
        oval.forEach((index,i) => { const a = i / oval.length * Math.PI * 2; face[index] = {x:.5 + Math.sin(a)*.18, y:.5 - Math.cos(a)*.375,z:0}; });
        face[50] = {x:.40,y:.53}; face[280] = {x:.60,y:.53};
        const hand = Array.from({length:21}, () => ({x:command.x,y:command.y+.12,z:0}));
        hand[0].y = command.y+.25; hand[9].y = command.y+.1; hand[5].x -= .06; hand[17].x += .06;
        const gap = command.pinch ? .012 : .14;
        hand[4] = {x:command.x-gap/2,y:command.y,z:0}; hand[8] = {x:command.x+gap/2,y:command.y,z:0};
        self.postMessage({type:'result',face:command.face ? face : null,hands:command.visible ? [hand] : []});
        if ('close' in event.data.frame) event.data.frame.close();
        channel.postMessage({applied:command.sequence});
      }
    }` }))
}


async function renderedMouth(page: import('@playwright/test').Page) {
  return page.locator('#rubber-canvas').evaluate((canvas: HTMLCanvasElement) => new Promise<number[]>(resolve => {
    // Read in the render tick, before the WebGL drawing buffer is discarded.
    requestAnimationFrame(() => {
      const copy = document.createElement('canvas'); copy.width = canvas.width; copy.height = canvas.height
      const ctx = copy.getContext('2d')!; ctx.drawImage(canvas, 0, 0)
      resolve(Array.from(ctx.getImageData(Math.round(copy.width * .5), Math.round(copy.height * .625), 1, 1).data))
    })
  }))
}

for (const mobile of [false, true]) test(`pinch tracks, covers, springs back and resets (${mobile ? 'portrait' : 'desktop'})`, async ({ page }) => {
  if (mobile) await page.setViewportSize({ width: 390, height: 844 })
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  await syntheticCamera(page)
  await page.goto('/?screen=rubber')
  await page.getByRole('button', { name: '카메라 켜고 시작하기' }).click()
  const root = page.locator('.rubber-page')
  await expect(root).toHaveAttribute('data-face', 'true')
  await expect(page.locator('.screen-nav a[aria-current="page"]')).toBeInViewport()
  await page.screenshot({ path: `test-results/rubber-face-${mobile ? 'mobile-' : ''}rest.png`, fullPage: true })
  const command = async (x: number, pinch: boolean, visible = true, face = true) => {
    // Wait until an inference frame consumed the command, including a full open
    // gesture before closing again. Fixed sleeps can skip that frame on software GL.
    await page.evaluate(data => new Promise<void>(resolve => {
      const channel = new BroadcastChannel('rubber-test'), sequence = performance.now()
      channel.onmessage = event => {
        if (event.data.applied !== sequence) return
        channel.close(); requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      }
      channel.postMessage({ ...data, sequence })
    }), { x, y: .5, pinch, visible, face })
  }
  await command(.5, false)
  await expect(root).toHaveAttribute('data-grab', 'none')
  // A changing expression must stay live when an open hand touches the face.
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('rubber-test-expression', { detail: '#25d66e' })))
  await expect.poll(async () => { const p = await renderedMouth(page); return p[1] - p[0] }).toBeGreaterThan(100)
  await command(.5, true)
  await expect(root).toHaveAttribute('data-grab', 'face')
  // Holding a pinch may protect its fingertips, but must not freeze the mouth.
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('rubber-test-expression', { detail: '#255bee' })))
  await expect.poll(async () => { const p = await renderedMouth(page); return p[2] - p[0] }).toBeGreaterThan(100)
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('rubber-test-expression', { detail: '#9c5b4d' })))
  for (const x of [.58, .66, .74, .82]) await command(x, true)
  await expect.poll(async () => Number(await root.getAttribute('data-stretch'))).toBeGreaterThan(250)
  await page.screenshot({ path: `test-results/rubber-face-${mobile ? 'mobile-' : ''}stretched.png`, fullPage: true })
  // The opaque underlay is cheek-colored even at the original eye and mouth.
  const colors = await page.locator('#rubber-mask').evaluate((canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d')!
    return [[.435,.403],[.565,.403],[.5,.625]].map(([x,y]) => Array.from(ctx.getImageData(Math.round(x*canvas.width),Math.round(y*canvas.height),1,1).data))
  })
  for (const pixel of colors) { expect(pixel[3]).toBe(255); expect(pixel[0]).toBeGreaterThan(175); expect(pixel[1]).toBeGreaterThan(120) }
  // The backing must also fill the extension outside the original face, including
  // the joining strips. An original-oval-only mask leaves these samples transparent.
  const extension = await page.locator('#rubber-mask').evaluate((canvas: HTMLCanvasElement, portrait) => {
    const ctx = canvas.getContext('2d')!
    const x = portrait ? .02 : .26
    return [.47, .5, .53].map(y => Array.from(ctx.getImageData(Math.round(x * canvas.width), Math.round(y * canvas.height), 1, 1).data))
  }, mobile)
  for (const pixel of extension) { expect(pixel[3]).toBe(255); expect(pixel[0]).toBeGreaterThan(175); expect(pixel[1]).toBeGreaterThan(120) }

  await command(.82, false)
  await expect(root).toHaveAttribute('data-grab', 'none')
  await expect.poll(async () => Number(await root.getAttribute('data-stretch'))).toBeLessThan(1)
  await page.screenshot({ path: `test-results/rubber-face-${mobile ? 'mobile-' : ''}returned.png`, fullPage: true })
  await command(.5, false); await command(.5, true); await command(.6, true)
  await page.getByRole('button', { name: '원래대로' }).click()
  await expect(root).toHaveAttribute('data-grab', 'none')
  await expect(root).toHaveAttribute('data-stretch', '0')
  await page.waitForTimeout(350)
  await expect(root).toHaveAttribute('data-grab', 'none')
  await command(.5, false); await command(.5, true)
  await expect(root).toHaveAttribute('data-grab', 'face')
  await command(.5, true, false)
  await expect(root).toHaveAttribute('data-grab', 'none')
  await page.getByRole('button', { name: '카메라 끄기' }).click()
  await expect(root).toHaveAttribute('data-state', 'idle')
  expect(errors).toEqual([])
})

test('camera denial reports a useful error and allows retry', async ({ page }) => {
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('Denied', 'NotAllowedError') } })
  await page.goto('/?screen=rubber')
  await page.getByRole('button', { name: '카메라 켜고 시작하기' }).click()
  await expect(page.locator('.rubber-page')).toHaveAttribute('data-state', 'error')
  await expect(page.getByRole('status')).toContainText('카메라 권한')
  await expect(page.getByRole('button', { name: '카메라 켜고 시작하기' })).toBeVisible()
})
