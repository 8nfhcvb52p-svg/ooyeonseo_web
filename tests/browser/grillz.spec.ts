import {test,expect} from '@playwright/test'
import {grillzFace} from '../fixtures/grillz-face.ts'
const args=['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']
test.use({launchOptions:{args}})

for(const fallback of [false,true])test(`Grillz loads the real face-only model and releases its camera (${fallback?'fallback':'worker'})`,async({page})=>{
 test.setTimeout(90000)
 const errors:string[]=[],models=new Set<string>();page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.ok()&&/\.task|\.tflite/.test(r.url()))models.add(new URL(r.url()).pathname)})
 if(fallback)await page.addInitScript(()=>{Object.defineProperty(window,'OffscreenCanvas',{configurable:true,value:undefined});Object.defineProperty(window,'createImageBitmap',{configurable:true,value:undefined})})
 await page.goto('/');await page.getByRole('link',{name:'그릴즈',exact:true}).click()
 await expect(page.getByRole('heading',{name:'GRILLZ 입 크게, 반짝.'})).toBeVisible()
 await expect(page.locator('.grillz-design')).toHaveCount(6)
 await page.screenshot({path:`test-results/grillz-${fallback?'fallback':'desktop'}.png`,fullPage:true})
 await page.getByRole('button',{name:'카메라 켜고 시작하기'}).click()
 await expect(page.locator('.grillz-page')).toHaveAttribute('data-state','running',{timeout:65000})
 await page.waitForTimeout(800)
 expect([...models]).toEqual(['/mediapipe/face_landmarker.task'])
 await page.evaluate(()=>{(window as any).__grillzTrack=(document.querySelector('video')!.srcObject as MediaStream).getVideoTracks()[0]})
 await page.getByRole('button',{name:'카메라 끄기'}).click()
 expect(await page.evaluate(()=>(window as any).__grillzTrack.readyState)).toBe('ended');expect(errors).toEqual([])
})

for(const mobile of [false,true])test(`teeth trigger, smooth mouth enlargement and six designs (${mobile?'portrait':'desktop'})`,async({page})=>{
 if(mobile)await page.setViewportSize({width:390,height:844})
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.addInitScript(()=>{
  navigator.mediaDevices.getUserMedia=async()=>{
   const c=document.createElement('canvas');c.width=1280;c.height=720;const ctx=c.getContext('2d')!;let color='#32151b'
   window.addEventListener('grillz-test-color',e=>{color=(e as CustomEvent<string>).detail})
   const draw=()=>{
    ctx.fillStyle='#6f8582';ctx.fillRect(0,0,1280,720)
    ctx.fillStyle='#d3a98a';ctx.beginPath();ctx.ellipse(640,355,240,300,0,0,Math.PI*2);ctx.fill()
    ctx.fillStyle='#263330';for(const x of [555,725]){ctx.beginPath();ctx.ellipse(x,270,20,12,0,0,Math.PI*2);ctx.fill()}
    ctx.fillStyle='#9d5c5b';ctx.beginPath();ctx.ellipse(640,439,104,39,0,0,Math.PI*2);ctx.fill()
    ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(640,439,87,29,0,0,Math.PI*2);ctx.fill()
    ctx.fillStyle='#eee7d3';ctx.fillRect(576,418,128,12);ctx.fillRect(587,452,106,10)
   };draw();const timer=setInterval(draw,33),stream=c.captureStream(30),track=stream.getVideoTracks()[0],stop=track.stop.bind(track);track.stop=()=>{clearInterval(timer);stop()};return stream
  }
 })
 await page.route('**/src/grillz-vision-worker.ts*',route=>route.fulfill({contentType:'text/javascript',body:`
  let command={open:true,teeth:.25,face:true};const channel=new BroadcastChannel('grillz-test');channel.onmessage=e=>{command=e.data};
  const openFace=${JSON.stringify(grillzFace(.3))},closedFace=${JSON.stringify(grillzFace(.02))};
  self.onmessage=e=>{
   if(e.data.type==='init')self.postMessage({type:'ready'});
   if(e.data.type==='frame'){
    self.postMessage({type:'result',face:command.face?(command.open?openFace:closedFace):null,teeth:command.teeth});
    if('close'in e.data.frame)e.data.frame.close();
   }
  }`}))
 await page.goto('/?screen=grillz');await page.getByRole('button',{name:'카메라 켜고 시작하기'}).click()
 const root=page.locator('.grillz-page')
 await expect(root).toHaveAttribute('data-teeth','true')
 await expect.poll(async()=>Number(await root.getAttribute('data-scale'))).toBeGreaterThan(2.15)
 await page.screenshot({path:`test-results/grillz-${mobile?'mobile-':''}gold.png`,fullPage:true})
 await page.getByRole('button',{name:'이전 그릴즈'}).click();await expect(root).toHaveAttribute('data-design','prism')
 await page.getByRole('button',{name:'다음 그릴즈'}).click();await expect(root).toHaveAttribute('data-design','gold')
 await page.keyboard.press('ArrowRight');await expect(root).toHaveAttribute('data-design','silver')
 await page.getByRole('button',{name:'아이스 다이아 선택'}).click();await expect(root).toHaveAttribute('data-design','diamond')
 await page.screenshot({path:`test-results/grillz-${mobile?'mobile-':''}diamond.png`,fullPage:true})
 await page.locator('.grillz-stage').scrollIntoViewIfNeeded()
 const box=(await page.locator('.grillz-stage').boundingBox())!
 await page.mouse.move(box.x+box.width*.8,box.y+box.height*.45);await page.mouse.down();await page.mouse.move(box.x+box.width*.2,box.y+box.height*.45,{steps:6});await page.mouse.up()
 await expect(root).toHaveAttribute('data-design','rose')
 await page.locator('#grillz-scale').evaluate((input:HTMLInputElement)=>{input.value='2.6';input.dispatchEvent(new Event('input',{bubbles:true}))})
 await expect.poll(async()=>Number(await root.getAttribute('data-scale'))).toBeGreaterThan(2.5)
 // The camera must keep animating even while the mouth is enlarged and decorated.
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('grillz-test-color',{detail:'#1e50dc'})))
 await expect.poll(()=>page.locator('#grillz-camera').evaluate((canvas:HTMLCanvasElement)=>new Promise<number>(resolve=>requestAnimationFrame(()=>{
  const copy=document.createElement('canvas');copy.width=canvas.width;copy.height=canvas.height;const ctx=copy.getContext('2d')!;ctx.drawImage(canvas,0,0);const p=ctx.getImageData(Math.round(copy.width*.5),Math.round(copy.height*.61),1,1).data;resolve(p[2]-p[0])
 })))).toBeGreaterThan(100)
 const command=async(open:boolean,teeth:number,face=true)=>page.evaluate(data=>{const c=new BroadcastChannel('grillz-test');c.postMessage(data);c.close()},{open,teeth,face})
 await command(true,0);await expect(root).toHaveAttribute('data-teeth','false');await expect.poll(async()=>Number(await root.getAttribute('data-scale'))).toBeLessThan(1.05)
 await command(false,.5);await expect(root).toHaveAttribute('data-teeth','false')
 await command(true,.25);await expect(root).toHaveAttribute('data-teeth','true')
 await command(true,.25,false);await expect(root).toHaveAttribute('data-face','false')
 await expect.poll(async()=>Number(await root.getAttribute('data-scale'))).toBeLessThan(1.05)
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
 await page.getByRole('button',{name:'카메라 끄기'}).click();expect(errors).toEqual([])
})

test('Grillz camera permission denial allows retry',async({page})=>{
 await page.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('Denied','NotAllowedError')}})
 await page.goto('/?screen=grillz');await page.getByRole('button',{name:'카메라 켜고 시작하기'}).click()
 await expect(page.locator('.grillz-page')).toHaveAttribute('data-state','error');await expect(page.getByRole('status')).toContainText('카메라 권한')
 await expect(page.getByRole('button',{name:'카메라 켜고 시작하기'})).toBeVisible()
})
