import { test, expect } from '@playwright/test'

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] } })

test('WaterTouch starts the real local MediaPipe worker, renders a camera, and releases it', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (/THREE.WebGLProgram|Shader Error|GL_INVALID/.test(message.text())) errors.push(message.text()) })
  await page.goto('/?screen=water')
  await expect(page.locator('.water-page')).toBeVisible()
  await expect(page.locator('.screen-nav a[aria-current="page"]')).toHaveText('≈ WaterTouch')
  await page.screenshot({ path: 'test-results/water-desktop.png', fullPage: true })
  await page.getByRole('button', { name: '카메라 켜고 시작하기' }).click()
  await expect(page.locator('.water-page')).toHaveAttribute('data-state', 'running', { timeout: 40000 })
  await expect(page.locator('#water-welcome')).toBeHidden()
  await expect(page.locator('#water-live-label')).toHaveText('CAMERA LIVE')
  expect(await page.locator('video').evaluate(video => video.videoWidth)).toBeGreaterThan(0)
  await page.screenshot({ path: 'test-results/water-camera.png', fullPage: true })
  await page.evaluate(() => { (window as any).__waterTrack = (document.querySelector('video')!.srcObject as MediaStream).getVideoTracks()[0] })
  await page.getByRole('button', { name: '카메라 끄기' }).click()
  await expect(page.locator('.water-page')).toHaveAttribute('data-state', 'idle')
  expect(await page.evaluate(() => (window as any).__waterTrack.readyState)).toBe('ended')
  expect(await page.locator('video').evaluate(video => video.srcObject)).toBeNull()
  expect(errors).toEqual([])
})

test('ten simulated fingertips drive ripples, disappear on loss, and controls work', async ({ page }) => {
  // Deterministic landmarks exercise the rendering pipeline without asserting ML accuracy on a fake webcam.
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const canvas = document.createElement('canvas'); canvas.width = 1280; canvas.height = 720
      const ctx = canvas.getContext('2d')!
      const draw = () => {
        ctx.fillStyle = '#bfd4c0'; ctx.fillRect(0, 0, 1280, 720)
        for (let y = 0; y < 720; y += 32) for (let x = 0; x < 1280; x += 32) {
          ctx.fillStyle = (x / 32 + y / 32) % 2 ? '#547e7b' : '#bfd4c0'; ctx.fillRect(x, y, 32, 32)
        }
        requestAnimationFrame(draw)
      }
      draw()
      return canvas.captureStream(30)
    }
  })
  await page.route('**/src/water-hand-worker.ts*', route => route.fulfill({
    contentType: 'text/javascript', body: `
      let present = true;
      new BroadcastChannel('water-test').onmessage = event => { present = event.data; };
      self.onmessage = event => {
        if (event.data.type === 'init') self.postMessage({ type: 'ready' });
        if (event.data.type === 'frame') {
          const hands = [0, 1].map(hand => Array.from({ length: 21 }, (_, i) => ({
            x: .13 + hand * .5 + (i % 5) * .055 + Math.sin(event.data.timestamp / 900) * .02,
            y: i === 0 ? .7 : .38 + (i % 3) * .06 + Math.cos(event.data.timestamp / 800) * .02
          })));
          self.postMessage({ type: 'hands', landmarks: present ? hands : [] });
          event.data.frame.close();
        }
      }`,
  }))
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/?screen=water')
  await page.getByRole('button', { name: '카메라 켜고 시작하기' }).click()
  await expect(page.locator('#water-fingers')).toHaveText('10')
  await expect(page.locator('#water-hands')).toHaveText('2')
  await expect(page.locator('.water-fingertip')).toHaveCount(10)
  await page.screenshot({ path: 'test-results/water-ten-fingers.png', fullPage: true })
  await page.getByLabel('손끝 표시', { exact: true }).uncheck()
  await expect(page.locator('#water-markers')).toBeHidden()
  await page.locator('#water-strength').fill('1.7')
  await expect(page.locator('#water-strength-value')).toHaveText('1.7×')
  await page.getByRole('button', { name: '물결 지우기' }).click()
  await page.evaluate(() => { const channel = new BroadcastChannel('water-test'); channel.postMessage(false); channel.close() })
  await expect(page.locator('#water-fingers')).toHaveText('0')
  await expect(page.locator('.water-fingertip')).toHaveCount(0)
  await page.getByRole('button', { name: '카메라 끄기' }).click()
  expect(errors).toEqual([])
})

test('mobile home entry fits and camera permission errors remain recoverable', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  const page = await context.newPage()
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('denied', 'NotAllowedError') }
  })
  await page.goto('/')
  await expect(page.locator('.card-water .card-number')).toContainText('08')
  await page.getByRole('link', { name: 'WaterTouch', exact: true }).click()
  await expect(page.locator('.water-page')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: 'test-results/water-mobile.png', fullPage: true })
  await page.getByRole('button', { name: '카메라 켜고 시작하기' }).click()
  await expect(page.locator('#water-status')).toContainText('카메라 권한이 필요해요')
  await expect(page.getByRole('button', { name: '다시 시작하기' })).toBeEnabled()
  await expect(page.locator('#water-fingers')).toHaveText('0')
  await context.close()
})

test('canceling while permission is pending stops a late camera stream', async ({ page }) => {
  await page.addInitScript(() => {
    const getUserMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    navigator.mediaDevices.getUserMedia = constraints => new Promise(resolve => {
      ;(window as any).__releaseCamera = async () => {
        const stream = await getUserMedia(constraints)
        ;(window as any).__lateTrack = stream.getVideoTracks()[0]
        resolve(stream)
      }
    })
  })
  await page.goto('/?screen=water')
  await page.getByRole('button', { name: '카메라 켜고 시작하기' }).click()
  await page.getByRole('button', { name: '시작 취소' }).click()
  await page.evaluate(() => (window as any).__releaseCamera())
  await expect.poll(() => page.evaluate(() => (window as any).__lateTrack.readyState)).toBe('ended')
  await expect(page.locator('.water-page')).toHaveAttribute('data-state', 'idle')
  await expect(page.getByRole('button', { name: '카메라 켜고 시작하기' })).toBeEnabled()
  expect(await page.locator('video').evaluate(video => video.srcObject)).toBeNull()
})
