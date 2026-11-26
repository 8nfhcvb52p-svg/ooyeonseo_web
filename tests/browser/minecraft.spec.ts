import { test, expect } from '@playwright/test'

test.use({ launchOptions: { args: ['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'] } })

test('home, real HumanSeg-only inference, held sword, inventory and camera cleanup', async ({page}) => {
  test.setTimeout(90000)
  const errors: string[] = [], models = new Set<string>()
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.on('response',r=>{if(r.ok() && /\.task|\.tflite/.test(r.url()))models.add(new URL(r.url()).pathname)})
  await page.goto('/')
  await page.getByRole('link',{name:'MineCraft',exact:true}).click()
  await expect(page.getByRole('heading',{name:'MineCraft CAMERA EDITION'})).toBeVisible()
  await expect(page.locator('.mc-page')).toHaveAttribute('data-ready','true')
  await expect(page.locator('.mc-hotbar .selected')).toHaveAttribute('aria-pressed','true')
  await expect(page.locator('.mc-hotbar .mc-slot')).toHaveCount(9)
  await page.screenshot({path:'test-results/minecraft-desktop.png',fullPage:true})
  await page.getByRole('button',{name:'카메라 켜고 시작하기'}).click()
  await expect(page.locator('.mc-page')).toHaveAttribute('data-state','running',{timeout:65000})
  await expect.poll(()=>models.size).toBe(1)
  expect([...models][0]).toContain('selfie_segmenter_landscape.tflite')
  await page.getByRole('button',{name:'인벤토리 E'}).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.keyboard.press('Space')
  await expect(page.locator('.mc-page')).toHaveAttribute('data-attacks','1')
  await page.evaluate(()=>{(window as any).__track=(document.querySelector('video')!.srcObject as MediaStream).getVideoTracks()[0]})
  await page.getByRole('button',{name:'카메라 끄기'}).click()
  expect(await page.evaluate(()=>(window as any).__track.readyState)).toBe('ended')
  expect(errors).toEqual([])
})

for(const mobile of [false,true]) test(`HumanSeg red flash stays inside silhouette, each hit restarts it, ${mobile?'touch portrait':'mouse desktop'}`,async({browser})=>{
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:1050},hasTouch:mobile,isMobile:mobile})
  const page=await context.newPage(), errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/src/minecraft-vision-worker.ts*',route=>route.fulfill({contentType:'text/javascript',body:`
    let mode='person'; const channel=new BroadcastChannel('minecraft-test');channel.onmessage=e=>{mode=e.data};
    self.onmessage=e=>{
      if(e.data.type==='init')self.postMessage({type:'ready'});
      if(e.data.type==='frame'){
        const width=128,height=72,data=new Uint8Array(width*height);
        if(mode!=='stale'){
          if(mode==='person')for(let y=8;y<64;y++)for(let x=30;x<94;x++)if(!(x<40&&y>32&&y<44))data[y*width+x]=255;
          self.postMessage({type:'result',mask:{width,height,data}},[data.buffer]);
        }else self.postMessage({type:'result'});
        if('close'in e.data.frame)e.data.frame.close();
      }
    }`}))
  await page.goto('/?screen=minecraft')
  await page.getByRole('button',{name:'카메라 켜고 시작하기'}).click()
  const root=page.locator('.mc-page'),stage=page.locator('.mc-stage')
  await expect(root).toHaveAttribute('data-target','true')
  await page.screenshot({path:`test-results/minecraft-${mobile?'mobile':'camera'}.png`,fullPage:true})
  const box=(await stage.boundingBox())!
  const attack=async()=>{ if(mobile)await page.touchscreen.tap(box.x+box.width*.5,box.y+box.height*.5); else await page.mouse.click(box.x+box.width*.5,box.y+box.height*.5) }
  // Observe the first painted hit in the same input task: a half-second flash
  // can already end between cross-process assertions on software WebGL.
  await page.evaluate(() => {
    document.querySelector('.mc-stage')!.addEventListener('pointerdown', () => {
      const c = document.querySelector<HTMLCanvasElement>('#mc-damage')!, ctx = c.getContext('2d')!
      ;(window as any).__mcDamageAtAttack = [[.5,.5],[.5,.02]].map(([x,y]) => Array.from(ctx.getImageData(Math.round(x*c.width),Math.round(y*c.height),1,1).data))
    })
  })
  await attack(); await expect(root).toHaveAttribute('data-hits','1')
  await expect(root).toHaveAttribute('data-hurt','true')
  const pixels = await page.evaluate(() => (window as any).__mcDamageAtAttack as number[][])
  expect(pixels[0][0]).toBeGreaterThanOrEqual(pixels[0][1]);expect(pixels[0][3]).toBeGreaterThan(60);expect(pixels[1][3]).toBe(0)
  await page.screenshot({path:`test-results/minecraft-${mobile?'mobile-':''}hit.png`,fullPage:true})
  await attack();await expect(root).toHaveAttribute('data-hits','2')
  await expect(root).toHaveAttribute('data-hurt','false')
  await page.evaluate(()=>{const c=new BroadcastChannel('minecraft-test');c.postMessage('empty');c.close()})
  await expect(root).toHaveAttribute('data-target','false')
  await attack();await expect(root).toHaveAttribute('data-attacks','3');await expect(root).toHaveAttribute('data-hits','2')
  await page.keyboard.press('e');await expect(page.getByRole('dialog')).toBeVisible()
  await page.screenshot({path:`test-results/minecraft-${mobile?'mobile-':''}inventory.png`,fullPage:true})
  await page.keyboard.press('e');await expect(page.getByRole('dialog')).toBeHidden()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
  await page.getByRole('button',{name:'카메라 끄기'}).click()
  expect(errors).toEqual([])
  await context.close()
})

test('camera denial is recoverable',async({page})=>{
  await page.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('Denied','NotAllowedError')}})
  await page.goto('/?screen=minecraft')
  await page.getByRole('button',{name:'카메라 켜고 시작하기'}).click()
  await expect(page.locator('.mc-page')).toHaveAttribute('data-state','error')
  await expect(page.getByRole('status')).toContainText('카메라 권한')
  await expect(page.getByRole('button',{name:'카메라 켜고 시작하기'})).toBeEnabled()
})

for (const portrait of [false,true]) test(`five hits drain hearts, crack the person and restore the background (${portrait?'portrait':'desktop'})`,async({page})=>{
  if(portrait)await page.setViewportSize({width:390,height:844})
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
    navigator.mediaDevices.getUserMedia=async()=>{
      const c=document.createElement('canvas');c.width=640;c.height=360;const ctx=c.getContext('2d')!
      let person=false
      window.addEventListener('mc-scene-person',()=>{person=true})
      const draw=()=>{
        ctx.fillStyle='#3c6e96';ctx.fillRect(0,0,640,360)
        if(person){ctx.fillStyle='#e8ad80';ctx.fillRect(160,36,320,288)}
      }
      draw();const timer=setInterval(draw,30),stream=c.captureStream(30),track=stream.getVideoTracks()[0],stop=track.stop.bind(track)
      track.stop=()=>{clearInterval(timer);stop()};return stream
    }
  })
  await page.route('**/src/minecraft-vision-worker.ts*',route=>route.fulfill({contentType:'text/javascript',body:`
    let person=false;const channel=new BroadcastChannel('minecraft-death-test');channel.onmessage=e=>{person=e.data==='person'};
    self.onmessage=e=>{
      if(e.data.type==='init')self.postMessage({type:'ready'});
      if(e.data.type==='frame'){
        const width=128,height=72,data=new Uint8Array(width*height);
        if(person)for(let y=7;y<65;y++)for(let x=32;x<96;x++)data[y*width+x]=255;
        self.postMessage({type:'result',mask:{width,height,data}},[data.buffer]);
        if('close'in e.data.frame)e.data.frame.close();channel.postMessage({mode:person?'person':'empty'});
      }
    }`}))
  await page.goto('/?screen=minecraft');await page.getByRole('button',{name:'카메라 켜고 시작하기'}).click()
  const root=page.locator('.mc-page'),stage=page.locator('.mc-stage')
  await expect(root).toHaveAttribute('data-state','running')
  // A complete empty-frame inference captures the true background before spawning.
  await page.evaluate(()=>new Promise<void>(resolve=>{
    const c=new BroadcastChannel('minecraft-death-test');c.onmessage=e=>{if(e.data.mode==='empty'){c.close();requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))}}
  }))
  await page.evaluate(()=>{const c=new BroadcastChannel('minecraft-death-test');c.postMessage('person');c.close();window.dispatchEvent(new Event('mc-scene-person'))})
  await expect(root).toHaveAttribute('data-target','true')
  const box=(await stage.boundingBox())!
  for(let hit=1;hit<=5;hit++){
    await page.mouse.click(box.x+box.width*.5,box.y+box.height*.5)
    await expect(root).toHaveAttribute('data-hits',String(hit))
    await expect(root).toHaveAttribute('data-health',String(20-hit*4))
    await expect(root).toHaveAttribute('data-cracks',String(hit*2-1))
    await expect(page.locator('.mc-hearts img[src$="/full.png"]')).toHaveCount(10-hit*2)
    if(hit===3)await page.screenshot({path:`test-results/minecraft-${portrait?'mobile-':''}cracked.png`,fullPage:true})
  }
  await expect(root).toHaveAttribute('data-life','dead')
  const pixels=await page.locator('#mc-damage').evaluate((c:HTMLCanvasElement)=>{
    const ctx=c.getContext('2d')!;return [[.5,.5],[.5,.01]].map(([x,y])=>Array.from(ctx.getImageData(Math.round(x*c.width),Math.round(y*c.height),1,1).data))
  })
  for(let i=0;i<3;i++)expect(Math.abs(pixels[0][i]-[60,110,150][i])).toBeLessThanOrEqual(2)
  expect(pixels[0][3]).toBe(255);expect(pixels[1][3]).toBe(0)
  await page.screenshot({path:`test-results/minecraft-${portrait?'mobile-':''}defeated.png`,fullPage:true})
  await page.mouse.click(box.x+box.width*.5,box.y+box.height*.5);await expect(root).toHaveAttribute('data-hits','5')
  await page.getByRole('button',{name:'다시 시작',exact:true}).click()
  await expect(root).toHaveAttribute('data-health','20');await expect(root).toHaveAttribute('data-life','alive')
  await expect(page.locator('.mc-hearts img[src$="/full.png"]')).toHaveCount(10)
  await page.getByRole('button',{name:'카메라 끄기'}).click();expect(errors).toEqual([])
})
