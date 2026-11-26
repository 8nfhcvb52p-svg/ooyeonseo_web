import { test, expect } from '@playwright/test'
import { openPalm } from '../fixtures/magic-palm.ts'

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] } })

test('magic loads real hand and face models and releases its camera', async ({ page }) => {
  test.setTimeout(90000)
  const errors: string[] = [], models = new Set<string>()
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (/Magic vision:/.test(message.text())) errors.push(message.text()) })
  page.on('response', response => { if (response.ok() && /hand_landmarker.task|face_landmarker.task/.test(response.url())) models.add(new URL(response.url()).pathname) })
  await page.goto('/?screen=magic')
  await expect(page.getByRole('heading', { name: '모자를 벗으면, 마법.' })).toBeVisible()
  await expect(page.locator('.screen-nav a[aria-current="page"]')).toContainText('마술 모자')
  await page.screenshot({ path: 'test-results/magic-desktop.png', fullPage: true })
  await page.getByRole('button', { name: '카메라 켜고 시작하기' }).click()
  await expect(page.locator('.magic-page')).toHaveAttribute('data-state', 'running', { timeout: 65000 })
  await expect(page.locator('#magic-welcome')).toBeHidden()
  await expect(page.locator('#magic-tracking')).toContainText('얼굴 찾는 중')
  expect(models.size).toBe(2)
  await page.evaluate(() => { (window as any).__magicTrack = (document.querySelector('video')!.srcObject as MediaStream).getVideoTracks()[0] })
  await page.getByRole('button', { name: '카메라 끄기' }).click()
  expect(await page.evaluate(() => (window as any).__magicTrack.readyState)).toBe('ended')
  expect(await page.locator('video').evaluate(video => video.srcObject)).toBeNull()
  expect(errors).toEqual([])
})

for (const kind of ['flower', 'dove'] as const) test(`${kind}: face → pinch removal → masked emergence → object interaction`, async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(value => { Math.random = () => value }, kind === 'flower' ? .1 : .9)
  await page.route('**/src/magic-vision-worker.ts*', route => route.fulfill({ contentType: 'text/javascript', body: `
    let command = { x: .5, y: .354, pinch: false, visible: true };
    const channel = new BroadcastChannel('magic-test');
    channel.onmessage = event => { command = event.data; };
    self.onmessage = event => {
      const message = event.data;
      if (message.type === 'init') self.postMessage({ type: 'ready' });
      if (message.type === 'frame') {
        const face = Array.from({length: 478}, () => ({x: .5, y: .5, z: 0}));
        face[10] = {x: .5, y: .37}; face[152] = {x: .5, y: .70};
        face[234] = {x: .42, y: .5}; face[454] = {x: .58, y: .5};
        face[33] = {x: .455, y: .46}; face[263] = {x: .545, y: .46};
        const hand = Array.from({length: 21}, () => ({x: command.x, y: .65, z: 0}));
        hand[0] = {x: command.x, y: .85, z: 0}; hand[9] = {x: command.x, y: .65, z: 0};
        hand[5].x -= .06; hand[17].x += .06;
        const gap = command.pinch ? .016 : .14;
        hand[4] = {x: command.x - gap / 2, y: command.y, z: 0}; hand[8] = {x: command.x + gap / 2, y: command.y, z: 0};
        self.postMessage({type: 'result', face: command.hiddenFace ? null : face,
          hands: command.palm ? ${JSON.stringify([openPalm()])} : command.visible ? [hand] : []});
        if ('close' in message.frame) message.frame.close();
      }
    };` }))
  const command = async (x: number, y: number, pinch: boolean, visible = true) => {
    await page.evaluate(data => { const channel = new BroadcastChannel('magic-test'); channel.postMessage(data); channel.close() }, { x, y, pinch, visible })
    await page.waitForTimeout(120)
  }
  await page.goto('/?screen=magic')
  await page.getByRole('button', { name: '카메라 켜고 시작하기' }).click()
  const root = page.locator('.magic-page')
  await expect(root).toHaveAttribute('data-hat', 'worn', { timeout: 20000 })
  await expect(page.getByRole('button', { name: '다시 마술' })).toHaveCount(0)
  await expect(root).toHaveAttribute('data-grab', 'none')
  await page.screenshot({ path: `test-results/magic-${kind}-worn.png`, fullPage: true })
  await command(.5, .354, true)
  await expect(root).toHaveAttribute('data-grab', 'hat')
  await command(.36, .354, true)
  await command(.24, .354, true)
  await expect(root).toHaveAttribute('data-hat', 'removed')
  await command(.24, .354, false)
  await expect(root).toHaveAttribute('data-grab', 'none')
  await expect(root).toHaveAttribute('data-prize', 'emerging')
  await page.screenshot({ path: `test-results/magic-${kind}-emerging.png`, fullPage: true })
  await expect(root).toHaveAttribute('data-prize', 'ready')
  await expect(root).toHaveAttribute('data-kind', kind)
  await page.screenshot({ path: `test-results/magic-${kind}-ready.png`, fullPage: true })
  // The head/hat is x=.5→.24. After removal the prop emerges .48 hat-width above the rim.
  // Width is .2368 of the stage and the video aspect is 16:9, giving y≈.152.
  await command(.24, .152, false)
  await expect(root).toHaveAttribute('data-grab', 'none')
  await command(.24, .152, true)
  await expect(root).toHaveAttribute('data-grab', 'prize')
  await command(.30, .24, true)
  if (kind === 'flower') {
    await command(.30, .24, false)
    await expect(root).toHaveAttribute('data-grab', 'none')
    await command(.65, .50, false)
    await expect(root).toHaveAttribute('data-prize', 'ready')
    await command(.30, .24, true)
    await expect(root).toHaveAttribute('data-grab', 'prize')
    await command(.5, .5, true)
    await page.screenshot({ path: 'test-results/magic-flower-dragged.png', fullPage: true })
  } else {
    await command(.30, .24, false)
    await page.waitForTimeout(1100)
    await expect(root).toHaveAttribute('data-prize', 'ready')
    await command(.30, .24, true)
    await page.waitForTimeout(400)
    await expect(root).toHaveAttribute('data-prize', 'ready')
    await expect(root).toHaveAttribute('data-prize', 'flying')
    await page.screenshot({ path: 'test-results/magic-dove-flying.png', fullPage: true })
    await expect(root).toHaveAttribute('data-prize', 'gone')
  }
  const coverCommand = async (palm: boolean, hiddenFace: boolean) => page.evaluate(data => {
    const channel = new BroadcastChannel('magic-test'); channel.postMessage(data); channel.close()
  }, { palm, hiddenFace, visible: false })
  // Merely losing the face must not clear the scene.
  const phase = await root.getAttribute('data-prize')
  await coverCommand(false, true)
  await page.waitForTimeout(450)
  await expect(root).toHaveAttribute('data-prize', phase!)
  await coverCommand(false, false)
  await coverCommand(true, true)
  await expect(root).toHaveAttribute('data-cover', 'covered')
  await expect(root).toHaveAttribute('data-hat', 'removed')
  await expect(root).toHaveAttribute('data-prize', phase!)
  await expect(page.locator('#magic-hint')).toContainText('손바닥을 떼면')
  // The lens is now completely covered, so both face and hand detections disappear.
  await coverCommand(false, true)
  await page.waitForTimeout(350)
  await expect(root).toHaveAttribute('data-cover', 'covered')
  await coverCommand(false, false)
  await expect(root).toHaveAttribute('data-hat', 'worn')
  await expect(root).toHaveAttribute('data-prize', 'hidden')
  await expect(root).toHaveAttribute('data-cover', 'idle')
  await page.getByRole('button', { name: '카메라 끄기' }).click()
  expect(errors).toEqual([])
})

test('home entry, mobile layout and camera permission recovery', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  const page = await context.newPage()
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('denied', 'NotAllowedError') } })
  await page.goto('/')
  await page.getByRole('link', { name: '마술 모자', exact: true }).click()
  await expect(page.getByRole('heading', { name: '모자를 벗으면, 마법.' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: 'test-results/magic-mobile.png', fullPage: true })
  await page.getByRole('button', { name: '카메라 켜고 시작하기' }).click()
  await expect(page.locator('#magic-status')).toContainText('카메라 권한이 필요해요')
  await expect(page.getByRole('button', { name: '다시 시작하기' })).toBeEnabled()
  await context.close()
})
