import { test, expect } from '@playwright/test'

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] } })

test('Snow keeps all models when OffscreenCanvas and bitmap capture are unavailable', async ({ page }) => {
  test.setTimeout(90000)
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (/Snow vision:|GL_INVALID/.test(message.text())) errors.push(message.text()) })
  await page.addInitScript(() => {
    Object.defineProperty(window, 'OffscreenCanvas', { configurable: true, value: undefined })
    Object.defineProperty(window, 'createImageBitmap', { configurable: true, value: undefined })
  })
  await page.goto('/?screen=snow')
  await page.getByRole('button', { name: '카메라 켜고 시작하기' }).click()
  await expect(page.locator('.snow-page')).toHaveAttribute('data-state', 'running', { timeout: 65000 })
  await page.waitForTimeout(1500)
  await expect(page.locator('.snow-page')).toHaveAttribute('data-state', 'running')
  await page.getByRole('button', { name: '카메라 끄기' }).click()
  expect(errors).toEqual([])
})

test('WaterTouch accepts ImageData frames when video bitmap capture is missing', async ({ page }) => {
  test.setTimeout(60000)
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => { Object.defineProperty(window, 'createImageBitmap', { configurable: true, value: undefined }) })
  await page.goto('/?screen=water')
  await page.getByRole('button', { name: '카메라 켜고 시작하기' }).click()
  await expect(page.locator('.water-page')).toHaveAttribute('data-state', 'running', { timeout: 40000 })
  await page.waitForTimeout(1200)
  await expect(page.locator('.water-page')).toHaveAttribute('data-state', 'running')
  await page.getByRole('button', { name: '카메라 끄기' }).click()
  expect(errors).toEqual([])
})

test('older dialog APIs retain entry, modal focus, invitation and close behavior', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value: undefined })
    Object.defineProperty(HTMLDialogElement.prototype, 'close', { configurable: true, value: undefined })
  })
  await page.goto('/?screen=playground')
  await expect(page.locator('#park-entry')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('#park-entry')).toBeVisible()
  await page.locator('#park-nickname').fill('호환성')
  await page.locator('#park-enter').click()
  await expect(page.locator('#park-entry')).toBeHidden()
  await page.locator('#park-share').click()
  await expect(page.locator('#park-invite')).toBeVisible()
  await page.locator('#park-invite-close').click()
  await expect(page.locator('#park-invite')).toBeHidden()
  await expect(page.locator('.dialog-fallback-backdrop')).toHaveCount(0)
})

test('claw initialization yields to the UI and a settled view redraws only when changed', async ({ page }) => {
  test.setTimeout(90000)
  await page.addInitScript(() => {
    let draws = 0, frames = 0
    const gl = WebGL2RenderingContext.prototype, draw = gl.drawElements
    gl.drawElements = function (...args) { draws++; return draw.apply(this, args) }
    Object.defineProperty(window, '__draws', { get: () => draws })
    const tick = () => { frames++; requestAnimationFrame(tick) }; requestAnimationFrame(tick)
    Object.defineProperty(window, '__uiFrames', { get: () => frames })
  })
  await page.goto('/?screen=claw')
  await expect(page.locator('#claw-scene canvas')).toBeVisible()
  await expect(page.locator('#claw-loading')).toBeHidden({ timeout: 60000 })
  expect(await page.evaluate(() => (window as any).__uiFrames)).toBeGreaterThan(20)
  await page.waitForTimeout(1800)
  const before = await page.evaluate(() => (window as any).__draws)
  await page.waitForTimeout(450)
  const idleDraws = await page.evaluate(() => (window as any).__draws) - before
  expect(idleDraws).toBeLessThan(20)
  const position = await page.locator('#claw-map-cursor').getAttribute('transform')
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(250); await page.keyboard.up('ArrowRight')
  await expect(page.locator('#claw-map-cursor')).not.toHaveAttribute('transform', position!)
  await expect(page.locator('[data-move="ArrowRight"]')).not.toHaveClass(/is-pressed/)
})
