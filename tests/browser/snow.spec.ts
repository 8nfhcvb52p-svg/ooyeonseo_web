import { test, expect } from '@playwright/test'

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] } })

test('Snow loads all three real MediaPipe models and releases the camera', async ({ page }) => {
  test.setTimeout(90000)
  const errors: string[] = []
  const assets = new Set<string>()
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (/Snow vision:|Snow shader|GL_INVALID/.test(message.text())) errors.push(message.text()) })
  page.on('response', response => { if (response.status() === 200 && /hand_landmarker.task|face_landmarker.task|selfie_segmenter_landscape.tflite/.test(response.url())) assets.add(new URL(response.url()).pathname.split('/').pop()!) })
  await page.goto('/?screen=snow')
  await expect(page.getByRole('heading', { name: 'Snow', exact: true })).toBeVisible()
  await expect(page.locator('.screen-nav a[aria-current="page"]')).toContainText('Snow')
  await page.screenshot({ path: 'test-results/snow-desktop.png', fullPage: true })
  await page.getByRole('button', { name: '카메라 켜고 시작하기' }).click()
  await expect(page.locator('.snow-page')).toHaveAttribute('data-state', 'running', { timeout: 65000 })
  await expect(page.locator('#snow-welcome')).toBeHidden()
  await expect(page.locator('#snow-camera-state')).toContainText('CAMERA LIVE')
  await page.waitForTimeout(1200)
  expect(assets.size).toBe(3)
  await page.evaluate(() => { (window as any).__snowTrack = (document.querySelector('video')!.srcObject as MediaStream).getVideoTracks()[0] })
  await page.getByRole('button', { name: '카메라 끄기' }).click()
  expect(await page.evaluate(() => (window as any).__snowTrack.readyState)).toBe('ended')
  expect(await page.locator('video').evaluate(video => video.srcObject)).toBeNull()
  expect(errors).toEqual([])
})

test('index cloud pokes, HumanSeg snow piles, open-mouth fog, index drawing, and reset work together', async ({ page }) => {
  test.setTimeout(60000)
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const canvas = document.createElement('canvas'); canvas.width = 1280; canvas.height = 720
      const ctx = canvas.getContext('2d')!
      const draw = () => {
        for (let y = 0; y < 720; y += 32) for (let x = 0; x < 1280; x += 32) {
          ctx.fillStyle = (x / 32 + y / 32) % 2 ? '#668b9e' : '#dce6df'; ctx.fillRect(x, y, 32, 32)
        }
        requestAnimationFrame(draw)
      }
      draw(); return canvas.captureStream(30)
    }
  })
  await page.route('**/src/snow-vision-worker.ts*', route => route.fulfill({ contentType: 'text/javascript', body: `
    let stage = 'cloud';
    const channel = new BroadcastChannel('snow-test');
    channel.onmessage = event => { stage = event.data; };
    self.onmessage = event => {
      const message = event.data;
      if (message.type === 'init') self.postMessage({ type: 'ready' });
      if (message.type === 'frame') {
        const tip = stage === 'cloud' ? { x: .5, y: .245 } : { x: .5 + Math.sin(message.timestamp / 280) * .075, y: .6 };
        const hand = Array.from({ length: 21 }, () => ({ x: .5, y: .9, z: 0 }));
        hand[0] = { x: .5, y: .9, z: 0 }; hand[6] = { x: .5, y: .74, z: 0 }; hand[8] = { ...tip, z: 0 };
        const width = 128, height = 72, data = new Uint8Array(width * height);
        for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data[y * width + x] = y >= 36 && x > 15 && x < 113 ? 255 : 0;
        self.postMessage({ type: 'result', hands: stage === 'cloud' || stage === 'draw' ? [hand] : [],
          mask: { width, height, data }, mouth: { x: .5, y: .6, width: .07, openness: stage === 'breath' ? .5 : .03 } }, [data.buffer]);
        message.frame.close();
      }
    };` }))
  await page.goto('/?screen=snow')
  await page.getByRole('button', { name: '카메라 켜고 시작하기' }).click()
  await expect(page.locator('.snow-page')).toHaveAttribute('data-snowing', 'true')
  await expect(page.locator('.snow-page')).toHaveAttribute('data-body', 'true')
  await expect(page.locator('#snow-finger-status')).toHaveText('검지 1 / 2')
  await expect.poll(() => page.locator('#snow-flakes').innerText().then(Number)).toBeGreaterThan(10)
  const cameraBefore = await page.locator('#snow-camera').screenshot()
  await page.evaluate(() => { const channel = new BroadcastChannel('snow-test'); channel.postMessage('breath'); channel.close() })
  await expect(page.locator('.snow-page')).toHaveAttribute('data-fog', 'true')
  await expect(page.locator('#snow-breath-status')).toHaveText('후— 입김 만드는 중')
  await page.waitForTimeout(900)
  const cameraFogged = await page.locator('#snow-camera').screenshot()
  expect(Buffer.compare(cameraBefore, cameraFogged)).not.toBe(0)
  await page.screenshot({ path: 'test-results/snow-fog.png', fullPage: true })
  await page.evaluate(() => { const channel = new BroadcastChannel('snow-test'); channel.postMessage('draw'); channel.close() })
  await expect(page.locator('#snow-finger-status')).toHaveText('검지 1 / 2')
  await expect(page.locator('#snow-breath-status')).toHaveText('손끝으로 낙서해 보세요')
  await page.waitForTimeout(1200)
  await page.screenshot({ path: 'test-results/snow-drawing.png', fullPage: true })
  await expect.poll(() => page.locator('#snow-settled').innerText().then(Number), { timeout: 15000 }).toBeGreaterThan(5)
  await page.screenshot({ path: 'test-results/snow-pile.png', fullPage: true })
  await page.getByRole('button', { name: '김 지우기' }).click()
  await expect(page.locator('.snow-page')).toHaveAttribute('data-fog', 'false')
  await page.getByLabel('손끝 표시').uncheck()
  await page.getByRole('button', { name: '다시 겨울' }).click()
  await expect(page.locator('#snow-flakes')).toHaveText('0')
  await expect(page.locator('.snow-page')).toHaveAttribute('data-snowing', 'false')
  await page.getByRole('button', { name: '카메라 끄기' }).click()
  expect(errors).toEqual([])
})

test('Snow home entry and mobile layout work, including a recoverable camera denial', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  const page = await context.newPage()
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('denied', 'NotAllowedError') } })
  await page.goto('/')
  await page.getByRole('link', { name: 'Snow', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Snow', exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await expect(page.locator('.screen-nav a[aria-current="page"]')).toContainText('Snow')
  await page.screenshot({ path: 'test-results/snow-mobile.png', fullPage: true })
  await page.getByRole('button', { name: '카메라 켜고 시작하기' }).click()
  await expect(page.locator('#snow-status')).toContainText('카메라 권한이 필요해요')
  await expect(page.getByRole('button', { name: '다시 시작하기' })).toBeEnabled()
  await context.close()
})
