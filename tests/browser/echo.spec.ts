import {test,expect} from '@playwright/test'
import {echoLandmarks} from '../fixtures/echo-face.ts'
const args=['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']
test.use({launchOptions:{args}})

for(const fallback of [false,true])test(`Face Echo real face-only inference, camera cleanup (${fallback?'fallback':'worker'})`,async({page})=>{
 test.setTimeout(90000)
 const errors:string[]=[],models=new Set<string>();page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('INFO: Created TensorFlow Lite'))errors.push(m.text())});page.on('response',r=>{if(r.ok()&&/\.task|\.tflite/.test(r.url()))models.add(new URL(r.url()).pathname)})
 if(fallback)await page.addInitScript(()=>{Object.defineProperty(window,'OffscreenCanvas',{configurable:true,value:undefined});Object.defineProperty(window,'createImageBitmap',{configurable:true,value:undefined})})
 await page.goto('/');await page.getByRole('link',{name:'얼굴 증식',exact:true}).click()
 await expect(page.getByRole('heading',{name:'얼굴 증식 FACE ECHO'})).toBeVisible()
 await page.screenshot({path:`test-results/echo-${fallback?'fallback':'desktop'}.png`,fullPage:true})
 await page.getByRole('button',{name:'카메라 켜고 시작하기'}).click()
 await expect(page.locator('.echo-page')).toHaveAttribute('data-state','running',{timeout:65000})
 await page.waitForTimeout(600);expect([...models]).toEqual(['/mediapipe/face_landmarker.task'])
 await page.evaluate(()=>{(window as any).__echoTrack=(document.querySelector('video')!.srcObject as MediaStream).getVideoTracks()[0]})
 await page.getByRole('button',{name:'카메라 끄기'}).click()
 expect(await page.evaluate(()=>(window as any).__echoTrack.readyState)).toBe('ended');expect(errors).toEqual([])
})

for(const mobile of [false,true])test(`head shakes accumulate real snapshots, then deform and pause (${mobile?'portrait':'desktop'})`,async({page})=>{
 test.setTimeout(60000)
 if(mobile)await page.setViewportSize({width:390,height:844})
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('INFO: Created TensorFlow Lite'))errors.push(m.text())})
 await page.addInitScript(()=>{
  navigator.mediaDevices.getUserMedia=async()=>{
   const c=document.createElement('canvas');c.width=1280;c.height=720;const ctx=c.getContext('2d')!
   let command={yaw:0,color:'#d2aa8c'};const channel=new BroadcastChannel('face-echo-test');channel.onmessage=e=>{command={...command,...e.data}}
   const draw=()=>{
    ctx.fillStyle='#46584d';ctx.fillRect(0,0,1280,720);ctx.fillStyle=command.color;ctx.beginPath();ctx.ellipse(640,360,256,244,0,0,Math.PI*2);ctx.fill()
    ctx.fillStyle='#2fc1d4';ctx.beginPath();ctx.ellipse(557,292,28,16,0,0,Math.PI*2);ctx.fill()
    ctx.fillStyle='#61ce6d';ctx.beginPath();ctx.ellipse(723,292,28,16,0,0,Math.PI*2);ctx.fill()
    ctx.fillStyle='#e85855';ctx.beginPath();ctx.ellipse((.5+command.yaw*.4)*1280,367,20,28,0,0,Math.PI*2);ctx.fill()
    ctx.fillStyle='#553f35';ctx.beginPath();ctx.ellipse(640,455,57,20,0,0,Math.PI*2);ctx.fill()
   };draw();const timer=setInterval(draw,30),stream=c.captureStream(30),track=stream.getVideoTracks()[0],stop=track.stop.bind(track);track.stop=()=>{clearInterval(timer);channel.close();stop()};return stream
  }
 })
 await page.route('**/src/face-echo-vision-worker.ts*',route=>route.fulfill({contentType:'text/javascript',body:`
  let command={yaw:0,visible:true};const channel=new BroadcastChannel('face-echo-test');channel.onmessage=e=>{command=e.data};
  const base=${JSON.stringify(echoLandmarks())};
  self.onmessage=e=>{
   if(e.data.type==='init')self.postMessage({type:'ready'});
   if(e.data.type==='frame'){
    const face=base.map(p=>({...p}));face[1].x=.5+command.yaw*.4;
    self.postMessage({type:'result',face:command.visible?face:null});
    if('close'in e.data.frame)e.data.frame.close();channel.postMessage({applied:command.id});
   }
  }`}))
 await page.goto('/?screen=echo');await page.getByRole('button',{name:'카메라 켜고 시작하기'}).click()
 const root=page.locator('.echo-page')
 await expect(root).toHaveAttribute('data-face','true')
 const command=async(yaw:number,visible=true,color='#d2aa8c')=>{
  await page.evaluate(data=>new Promise<void>(resolve=>{
   const c=new BroadcastChannel('face-echo-test'),id=performance.now();c.onmessage=e=>{if(e.data.applied===id){c.close();resolve()}};c.postMessage({...data,id})
  }),{yaw,visible,color});await page.waitForTimeout(550)
 }
 await command(0);await command(.22);await expect(root).toHaveAttribute('data-count','0')
 await command(-.22);await expect(root).toHaveAttribute('data-count','1')
 await page.waitForTimeout(350);await expect(root).toHaveAttribute('data-count','1')
 await command(.22);await expect(root).toHaveAttribute('data-count','2')
 await command(0);await page.getByRole('button',{name:/^얼굴 복제/}).click()
 await expect(root).toHaveAttribute('data-count','3')
 await command(0,true,'#82bed2')
 for(let i=0;i<12;i++)await page.getByRole('button',{name:/^얼굴 복제/}).click()
 await expect(root).toHaveAttribute('data-count','15')
 const colors=await page.locator('#echo-canvas').evaluate((canvas:HTMLCanvasElement)=>new Promise<number[]>(resolve=>requestAnimationFrame(()=>{
  const c=document.createElement('canvas');c.width=canvas.width;c.height=canvas.height;const ctx=c.getContext('2d')!;ctx.drawImage(canvas,0,0);const p=ctx.getImageData(0,0,c.width,c.height).data;let warm=0,cool=0
  for(let i=0;i<p.length;i+=4)if(p[i+3]>240){if(p[i]-p[i+2]>30)warm++;if(p[i+2]-p[i]>45)cool++}resolve([warm,cool])
 })))
 expect(colors[0]).toBeGreaterThan(50);expect(colors[1]).toBeGreaterThan(50)
 await page.locator('#echo-speed').evaluate((input:HTMLInputElement)=>{input.value='3';input.dispatchEvent(new Event('input',{bubbles:true}))})
 await expect.poll(async()=>Number(await root.getAttribute('data-deformation')),{timeout:10000}).toBeGreaterThan(.75)
 await page.screenshot({path:`test-results/echo-${mobile?'mobile-':''}crowded.png`,fullPage:true})
 await page.getByRole('button',{name:'변형 멈추기'}).click();await expect(root).toHaveAttribute('data-paused','true')
 const capture=()=>page.locator('#echo-canvas').evaluate((canvas:HTMLCanvasElement)=>new Promise<string>(resolve=>requestAnimationFrame(()=>{const c=document.createElement('canvas');c.width=canvas.width;c.height=canvas.height;c.getContext('2d')!.drawImage(canvas,0,0);resolve(c.toDataURL())})))
 const paused=await capture();await page.waitForTimeout(180);expect(await capture()).toBe(paused)
 await command(0,false);await expect(root).toHaveAttribute('data-face','false')
 const count=await root.getAttribute('data-count');await command(.22);await expect(root).toHaveAttribute('data-count',count!)
 await page.getByRole('button',{name:'카메라 끄기'}).click();await expect(root).toHaveAttribute('data-count',count!)
 await page.getByRole('button',{name:'모두 지우기'}).click();await expect(root).toHaveAttribute('data-count','0')
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect(errors).toEqual([])
})

test('Face Echo camera denial remains recoverable',async({page})=>{
 await page.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('Denied','NotAllowedError')}})
 await page.goto('/?screen=echo');await page.getByRole('button',{name:'카메라 켜고 시작하기'}).click()
 await expect(page.locator('.echo-page')).toHaveAttribute('data-state','error');await expect(page.getByRole('status')).toContainText('카메라 권한')
 await expect(page.getByRole('button',{name:'카메라 켜고 시작하기'})).toBeVisible()
})
