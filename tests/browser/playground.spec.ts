import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import type { ParkState, Player } from '../../src/playground-shared.ts'

async function enter(page: Page, nickname: string) {
  await page.goto('/?screen=playground')
  await page.locator('#park-nickname').fill(nickname)
  await page.locator('#park-enter').click()
  await expect(page.locator('#park-entry')).not.toBeVisible()
  await expect(page.locator('#park-connection')).toHaveAttribute('data-connected', 'true')
}

test('playground example, real multiplayer presence, keyboard movement, share and fresh entry', async ({ browser }) => {
  const a = await browser.newPage(), b = await browser.newPage()
  const errors: string[] = []; a.on('pageerror', e => errors.push(e.message)); b.on('pageerror', e => errors.push(e.message))
  await a.goto('/')
  await expect(a.locator('.experience-card')).toHaveCount(12)
  await expect(a.locator('.card-playground')).toContainText('09')
  await enter(a, '구름이'); await enter(b, '햇살이')
  await expect(a.locator('#park-count')).toHaveText('2')
  await expect(b.locator('#park-count')).toHaveText('2')
  await expect(a.locator('.park-name')).toHaveCount(2)
  await expect(b.locator('#park-friends')).toContainText('구름이')
  const before = await a.locator('.park-name.is-me').getAttribute('style')
  await a.keyboard.down('ArrowUp'); await a.waitForTimeout(600); await a.keyboard.up('ArrowUp')
  await expect.poll(() => a.locator('.park-name.is-me').getAttribute('style')).not.toBe(before)
  await a.locator('#park-share').click()
  await expect(a.locator('#park-invite')).toBeVisible()
  await expect(a.locator('#park-invite-url')).toHaveValue(/http:\/\/(?!localhost|127\.0\.0\.1).+:5198\/\?screen=playground/)
  await a.locator('#park-invite-close').click()
  await a.screenshot({ path: 'test-results/playground-desktop.png', fullPage: true })
  await b.close(); await expect(a.locator('#park-count')).toHaveText('1')
  await a.reload(); await expect(a.locator('#park-entry')).toBeVisible()
  await expect(a.locator('#park-nickname')).toHaveValue('')
  expect(errors).toEqual([])
  await a.close()
})

test('mobile joystick moves the avatar, releases, and fits the viewport', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  const page = await context.newPage(); await enter(page, '토끼')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  const joystick = await page.locator('#park-joystick').boundingBox()
  expect(joystick).not.toBeNull()
  const x = joystick!.x + joystick!.width / 2, y = joystick!.y + joystick!.height / 2
  const before = await page.locator('.park-name.is-me').getAttribute('style')
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x, y - 30)
  await page.waitForTimeout(1300); await page.mouse.up()
  await expect.poll(() => page.locator('.park-name.is-me').getAttribute('style')).not.toBe(before)
  await expect(page.locator('#park-stick')).toHaveAttribute('style', '')
  await expect(page.locator('#park-boarding')).toBeVisible()
  await expect(page.locator('#park-boarding')).toHaveAttribute('data-ride', 'slide')
  await page.screenshot({ path: 'test-results/playground-mobile.png', fullPage: true })
  await page.locator('#park-board-nearby').tap()
  await expect(page.locator('#park-ride-controls')).toBeVisible()
  await expect(page.locator('#park-boarding')).not.toBeVisible()
  await context.close()
})

test('walk to and board every ride through the UI, pump, grip, and dismount', async ({ page }) => {
  test.setTimeout(100_000)
  let state: ParkState | undefined, myId = ''
  page.on('websocket', socket => socket.on('framereceived', frame => {
    try {
      const packet = JSON.parse(String(frame.payload))
      if (packet.type === 'welcome') myId = packet.id
      if (packet.type === 'state') state = packet.state
    } catch { /* Vite also has a websocket. */ }
  }))
  const me = () => state?.players.find(p => p.id === myId) as Player
  await enter(page, '놀이대장')
  await expect.poll(() => !!me()).toBe(true)
  await expect(page.locator('#park-boarding')).not.toBeVisible()
  await page.keyboard.press(' ')
  expect(me().ride).toBe(null)
  const walkTo = async (targetX: number, targetZ: number) => {
    await page.locator('#park-joystick').scrollIntoViewIfNeeded()
    const rect = (await page.locator('#park-joystick').boundingBox())!
    const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2, radius = rect.width * .32
    await page.mouse.move(x, y); await page.mouse.down()
    for (let i = 0; i < 160; i++) {
      const p = me(), dx = targetX - p.x, dz = targetZ - p.z
      const distance = Math.hypot(dx, dz)
      if (distance < .3) break
      const length = Math.max(distance, 1.5), cameraLength = Math.hypot(23, 33)
      const sx = (dx * 33 - dz * 23) / cameraLength / length
      const sy = (dx * 23 + dz * 33) / cameraLength / length
      await page.mouse.move(x + sx * radius, y + sy * radius)
      await page.waitForTimeout(100)
    }
    await page.mouse.up()
    expect(Math.hypot(me().x - targetX, me().z - targetZ)).toBeLessThan(.8)
  }
  const board = async (ride: string, click = false) => {
    await expect(page.locator('#park-boarding')).toBeVisible()
    await expect(page.locator('#park-boarding')).toHaveAttribute('data-ride', ride)
    await expect(page.locator('#park-board-nearby')).toBeEnabled()
    if (click) await page.locator('#park-board-nearby').click()
    else await page.keyboard.press(' ')
    await expect.poll(() => me()?.ride).toBe(ride)
    await expect(page.locator('#park-boarding')).not.toBeVisible()
    await expect(page.locator('#park-ride-controls')).toBeVisible()
  }
  const leave = async () => { await page.locator('#park-leave').click(); await expect.poll(() => me()?.ride).toBe(null) }
  await walkTo(-2.7, 6)
  await expect(page.locator('#park-boarding')).toBeVisible()
  await walkTo(-1, 9)
  await expect(page.locator('#park-boarding')).not.toBeVisible()
  await walkTo(-2.7, 6); await board('slide')
  await expect(page.locator('#park-action')).toBeDisabled()
  await expect.poll(() => me()?.ride, { timeout: 8000 }).toBe(null)
  await walkTo(2.8, 6); await board('spinner')
  await expect(page.locator('#park-balance')).toBeVisible()
  await page.keyboard.down(' '); await page.waitForTimeout(1200); await page.keyboard.up(' ')
  expect(me().balance).toBeGreaterThan(.9)
  await leave()
  await walkTo(me().x > 6 ? 10 : 1.6, 2)
  await walkTo(6, -1.5); await board('seesaw', true)
  await page.keyboard.down(' '); await page.waitForTimeout(500); await page.keyboard.up(' '); await leave()
  await walkTo(-6, -1.5); await board('swing')
  await page.keyboard.down(' '); await page.waitForTimeout(1000); await page.keyboard.up(' ')
  expect(state!.swingPower).toBeGreaterThan(.4)
  await page.locator('#park-camera').click()
  await page.screenshot({ path: 'test-results/playground-riding.png', fullPage: true })
  await leave()
  await page.locator('#park-camera').click()
  await walkTo(0, -6.6); await board('jungle')
  await expect(page.locator('#park-action')).toHaveText('올라가기')
  await page.keyboard.down(' '); await page.waitForTimeout(1600); await page.keyboard.up(' ')
  expect(me().rideProgress).toBeGreaterThan(.2)
  await page.locator('#park-camera').click()
  await page.screenshot({ path: 'test-results/playground-jungle.png', fullPage: true })
  await leave(); await page.locator('#park-camera').click()
  await walkTo(2.8, -1.8); await walkTo(7.8, 1.7)
  await expect(page.locator('#park-boarding')).toHaveAttribute('data-ride', 'spring')
  await page.keyboard.down(' ')
  await expect.poll(() => me()?.ride).toBe('spring')
  // Holding the boarding key must not also pump the ride, including repeat events.
  await page.keyboard.down(' '); await page.waitForTimeout(350)
  expect(state!.springPower[me().seat]).toBeLessThan(.1)
  await page.keyboard.up(' ')
  await expect(page.locator('#park-action')).toHaveText('흔들흔들')
  await page.keyboard.down(' '); await page.waitForTimeout(1500); await page.keyboard.up(' ')
  expect(state!.springPower[me().seat]).toBeGreaterThan(.25)
  await page.locator('#park-camera').click()
  await page.screenshot({ path: 'test-results/playground-spring.png', fullPage: true })
  await leave()
})
