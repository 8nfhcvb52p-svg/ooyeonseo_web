import { test, expect } from '@playwright/test'

test.use({ launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-angle=swiftshader', '--enable-webgl'] } })

test('home entry, pointer control, costumes and responsive theatre', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message))
  await page.goto('/')
  await page.getByRole('link', { name: '마리오네트 극장', exact: true }).click()
  await expect(page.getByRole('heading', { name: '손끝에서 시작되는, 작은 극장.' })).toBeVisible()
  await page.screenshot({ path: 'test-results/marionette-desktop.png', fullPage: true })
  await page.getByRole('button', { name: '마우스 · 터치 체험' }).click()
  await expect(page.locator('.marionette-page')).toHaveAttribute('data-mode', 'pointer')
  const canvas = page.locator('#mar-canvas'), box = (await canvas.boundingBox())!
  const before = await canvas.evaluate(c => c.toDataURL())
  await page.mouse.move(box.x + box.width * .75, box.y + box.height * .4)
  await page.waitForTimeout(250)
  expect(await canvas.evaluate(c => c.toDataURL())).not.toBe(before)
  await page.getByRole('button', { name: '세이지 의상' }).click()
  await expect(page.getByRole('button', { name: '세이지 의상' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('switch', { name: '인형의 실 보이기' }).uncheck()
  await canvas.focus(); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('Space')
  for (const width of [390, 768]) {
    await page.setViewportSize({width, height:844})
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.screenshot({ path: `test-results/marionette-${width}.png`, fullPage: true })
  }
  expect(errors).toEqual([])
})

test('real hand model initializes and camera is released', async ({ page }) => {
  test.setTimeout(90000)
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message))
  let modelLoaded = false
  page.on('response', r => { if (r.ok() && r.url().includes('hand_landmarker.task')) modelLoaded = true })
  await page.goto('/?screen=marionette')
  await page.getByRole('button', { name: '카메라 켜고 시작하기' }).click()
  await expect(page.locator('.marionette-page')).toHaveAttribute('data-state', 'running', { timeout: 65000 })
  expect(modelLoaded).toBe(true)
  await page.evaluate(() => { (window as any).__track = (document.querySelector('video')!.srcObject as MediaStream).getVideoTracks()[0] })
  await page.getByRole('button', { name: '카메라 끄기' }).click()
  expect(await page.evaluate(() => (window as any).__track.readyState)).toBe('ended')
  expect(await page.locator('video').evaluate(v => v.srcObject)).toBeNull()
  await expect(page.locator('.marionette-page')).toHaveAttribute('data-mode', 'demo')
  expect(errors).toEqual([])
})

test('permission denial recovers into touch mode without a camera', async ({ page }) => {
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('denied', 'NotAllowedError') } })
  await page.goto('/?screen=marionette')
  await page.getByRole('button', { name: '카메라 켜고 시작하기' }).click()
  await expect(page.locator('#mar-status')).toContainText('카메라 권한이 필요해요')
  await page.getByRole('button', { name: '마우스 · 터치 체험' }).click()
  await expect(page.locator('.marionette-page')).toHaveAttribute('data-mode', 'pointer')
  await expect(page.locator('#mar-status')).toContainText('마우스를 움직여')
})

test('full camera stage shows independent puppets below both hands and survives resize', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message))
  await page.route('**/src/water-hand-worker.ts*', route => route.fulfill({contentType: 'text/javascript', body: `
    let command = { count: 2, offset: 0, reverse: false };
    new BroadcastChannel('marionette-test').onmessage = event => { command = event.data; };
    self.onmessage = event => {
      const m = event.data;
      if (m.type === 'init') self.postMessage({type:'ready'});
      if (m.type === 'frame') {
        const hands = [.28 + command.offset, .72].slice(0, command.count).map(x => {
          const hand = Array.from({length:21}, () => ({x, y:.23}));
          hand[0] = {x,y:.34}; hand[9] = {x,y:.23};
          hand[5] = {x:x-.035,y:.24}; hand[17] = {x:x+.035,y:.25};
          hand[4] = {x:x-.07,y:.22}; hand[8] = {x:x-.04,y:.12}; hand[12] = {x,y:.1}; hand[16] = {x:x+.025,y:.12}; hand[20] = {x:x+.055,y:.16};
          return hand;
        });
        if (command.reverse) hands.reverse();
        self.postMessage({type:'hands',landmarks:hands});
        if ('close' in m.frame) m.frame.close();
      }
    };` }))
  const command = async (count: number, offset = 0, reverse = false) => page.evaluate(data => {
    const c = new BroadcastChannel('marionette-test'); c.postMessage(data); c.close()
  }, {count, offset, reverse})
  const puppetCenters = () => page.locator('#mar-canvas').evaluate(canvas => {
    const {width:w, height:h} = canvas, data = canvas.getContext('2d')!.getImageData(0,0,w,h).data
    const sums = [{x:0,y:0,count:0}, {x:0,y:0,count:0}]
    for (let y=0; y<h; y++) for (let x=0; x<w; x++) {
      const i=(y*w+x)*4
      if (data[i+3]>200 && data[i]>data[i+1]*1.6 && data[i]>data[i+2]*1.3) { const s=sums[x<w/2?0:1]; s.x+=x; s.y+=y; s.count++ }
    }
    return sums.map(s => ({x:s.x/s.count,y:s.y/s.count,count:s.count}))
  })
  await page.goto('/?screen=marionette')
  await page.getByRole('button', {name:'카메라 켜고 시작하기'}).click()
  await expect(page.locator('#mar-tracking-count')).toHaveText('2 / 2', {timeout:20000})
  await page.waitForTimeout(300)
  const canvasBox = (await page.locator('#mar-canvas').boundingBox())!, videoBox = (await page.locator('#mar-video').boundingBox())!
  expect(Math.abs(canvasBox.width-videoBox.width)).toBeLessThan(1)
  expect(Math.abs(canvasBox.height-videoBox.height)).toBeLessThan(1)
  expect(canvasBox.width).toBeGreaterThan(1200)
  expect(await page.locator('#mar-video').evaluate(v => getComputedStyle(v).objectFit)).toBe('contain')
  const before = await puppetCenters()
  for (const puppet of before) { expect(puppet.count).toBeGreaterThan(400); expect(puppet.y).toBeGreaterThan(canvasBox.height*.34) }
  await page.screenshot({path:'test-results/marionette-two-hands.png',fullPage:true})
  await command(2, .08, true)
  await page.waitForTimeout(350)
  const after = await puppetCenters()
  expect(Math.abs(after[0].x-before[0].x)).toBeLessThan(3)
  expect(after[1].x).toBeLessThan(before[1].x-30)
  await page.getByRole('button', {name:'무대 전체 화면',exact:true}).click()
  await expect(page.locator('#mar-stage')).toHaveJSProperty('clientWidth',1440)
  const fullscreenRects = await page.evaluate(() => { const a=document.querySelector('#mar-canvas')!.getBoundingClientRect(), b=document.querySelector('#mar-video')!.getBoundingClientRect(); return {dx:a.x-b.x,dy:a.y-b.y,dw:a.width-b.width,dh:a.height-b.height} })
  expect(fullscreenRects).toEqual({dx:0,dy:0,dw:0,dh:0})
  await page.screenshot({path:'test-results/marionette-camera-fullscreen.png'})
  await page.getByRole('button', {name:'전체 화면 나가기',exact:true}).click()
  await page.waitForFunction(() => document.fullscreenElement === null)
  await page.setViewportSize({width:390,height:844})
  await page.waitForFunction(() => { const c = document.querySelector<HTMLCanvasElement>('#mar-canvas')!; return Math.abs(c.width - c.clientWidth * Math.min(devicePixelRatio,2)) < 2 })
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  await expect.poll(async () => (await puppetCenters()).every(p => p.count > 30)).toBe(true)
  await page.screenshot({path:'test-results/marionette-camera-mobile.png',fullPage:true})
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await command(1)
  await expect(page.locator('#mar-tracking-count')).toHaveText('1 / 2')
  await command(0)
  await expect(page.locator('#mar-tracking-count')).toHaveText('0 / 2')
  await expect(page.locator('#mar-camera-empty')).toBeVisible()
  await page.getByRole('button', {name:'자동 공연', exact:true}).click()
  expect(await page.locator('video').evaluate(v => v.srcObject)).toBeNull()
  expect(errors).toEqual([])
})
