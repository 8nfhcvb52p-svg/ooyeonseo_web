import {test,expect} from '@playwright/test'
import {puriFace,puriPoseHands,puriPinch} from '../fixtures/purikura-hand.ts'
import {HAND_SCREEN_GAIN} from '../../src/purikura-model.ts'
const args=['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']
test.use({launchOptions:{args}})
for(const fallback of [false,true])test(`Purikura real hands and face inference, cleanup (${fallback?'fallback':'worker'})`,async({page})=>{
 test.setTimeout(90000)
 const errors:string[]=[],models=new Set<string>();page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.ok()&&/\.task|\.tflite/.test(r.url()))models.add(new URL(r.url()).pathname)})
 if(fallback)await page.addInitScript(()=>{Object.defineProperty(window,'OffscreenCanvas',{configurable:true,value:undefined});Object.defineProperty(window,'createImageBitmap',{configurable:true,value:undefined})})
 await page.goto('/');await page.getByRole('link',{name:'포즈 프리쿠라',exact:true}).click();await expect(page.getByRole('heading',{name:'포즈 프리쿠라'})).toBeVisible()
 await page.getByRole('button',{name:'카메라 켜고 시작하기'}).click();await expect(page.locator('.puri-page')).toHaveAttribute('data-state','running',{timeout:65000})
 expect([...models].sort()).toEqual(['/mediapipe/face_landmarker.task','/mediapipe/hand_landmarker.task'])
 await page.evaluate(()=>{(window as any).__puriTrack=(document.querySelector('video')!.srcObject as MediaStream).getVideoTracks()[0]})
 await page.getByRole('button',{name:'카메라 끄기'}).click();expect(await page.evaluate(()=>(window as any).__puriTrack.readyState)).toBe('ended');expect(errors).toEqual([])
})
for(const scenario of ['flower','chin','v','mobile'] as const)test(`pose shutter and photo decoration (${scenario})`,async({page})=>{
 test.setTimeout(60000)
 const full=scenario==='v'||scenario==='mobile',kind=scenario==='mobile'?'v':scenario
 if(scenario==='mobile')await page.setViewportSize({width:390,height:844})
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(()=>{
  navigator.mediaDevices.getUserMedia=async()=>{
   const c=document.createElement('canvas');c.width=1280;c.height=720;const ctx=c.getContext('2d')!;let color='#d6b19e'
   const channel=new BroadcastChannel('puri-camera');channel.onmessage=e=>{color=e.data}
   const draw=()=>{ctx.fillStyle='#aec9c4';ctx.fillRect(0,0,1280,720);ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(640,332,220,230,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#4d414b';for(const x of [575,705]){ctx.beginPath();ctx.ellipse(x,292,15,10,0,0,Math.PI*2);ctx.fill()}ctx.strokeStyle='#9e627b';ctx.lineWidth=6;ctx.beginPath();ctx.arc(640,397,32,0,Math.PI);ctx.stroke()}
   draw();const timer=setInterval(draw,33),stream=c.captureStream(30),track=stream.getVideoTracks()[0],stop=track.stop.bind(track);track.stop=()=>{clearInterval(timer);channel.close();stop()};return stream
  }
 })
 await page.route('**/src/purikura-vision-worker.ts*',route=>route.fulfill({contentType:'text/javascript',body:`
  let command={hands:[],face:true};const channel=new BroadcastChannel('puri-test');channel.onmessage=e=>{command=e.data};const face=${JSON.stringify(puriFace())};
  self.onmessage=e=>{if(e.data.type==='init')self.postMessage({type:'ready'});if(e.data.type==='frame'){self.postMessage({type:'result',face:command.face?face:null,hands:command.hands});if('close'in e.data.frame)e.data.frame.close();channel.postMessage({applied:command.id})}};`}))
 const command=async(hands:ReturnType<typeof puriPoseHands>,face=true)=>{
  await page.evaluate(data=>new Promise<void>(resolve=>{const c=new BroadcastChannel('puri-test'),id=performance.now();c.onmessage=e=>{if(e.data.applied===id){c.close();resolve()}};c.postMessage({...data,id})}),{hands,face})
  await page.waitForTimeout(130)
 }
 await page.goto('/?screen=purikura');await page.screenshot({path:`test-results/purikura-${scenario}-idle.png`,fullPage:true})
 await page.getByRole('button',{name:'카메라 켜고 시작하기'}).click();const root=page.locator('.puri-page');await expect(root).toHaveAttribute('data-face','true')
 await expect(page.locator('.screen-nav')).toHaveCount(0)
 await expect(page.locator('.puri-dock')).toBeHidden()
 await command(puriPoseHands(kind));await expect(root).toHaveAttribute('data-pose',kind)
 await page.waitForTimeout(1700);await expect(root).toHaveAttribute('data-phase','camera')
 await expect(root).toHaveAttribute('data-phase','editing',{timeout:9000})
 await expect(page.locator('.puri-camera-screen')).toBeHidden()
 await expect(page.locator('.puri-dock')).toBeVisible()
 await command([]);await expect(page.getByRole('button',{name:'PNG 저장'})).toBeVisible();await expect(page.locator('#puri-welcome')).toBeHidden()
 if(full){
  const canvas=page.locator('#puri-canvas'),snapshot=()=>canvas.evaluate((c:HTMLCanvasElement)=>c.toDataURL())
  const before=await snapshot();await page.evaluate(()=>{const c=new BroadcastChannel('puri-camera');c.postMessage('#8aabc9');c.close()});await page.waitForTimeout(250);expect(await snapshot()).toBe(before,'captured photo must stay frozen while camera continues')
  // Touch/mouse editing, history and a real PNG download.
  await canvas.scrollIntoViewIfNeeded();let box=(await canvas.boundingBox())!
  const point=(x:number,y:number)=>({x:box.x+box.width*x,y:box.y+box.height*y})
  let p=point(.2,.3);await page.mouse.move(p.x,p.y);await page.mouse.down();p=point(.65,.4);await page.mouse.move(p.x,p.y,{steps:12});await page.mouse.up();await expect(root).toHaveAttribute('data-actions','1')
  expect(await snapshot()).not.toBe(before)
  await page.getByRole('button',{name:'되돌리기',exact:true}).click();await expect(root).toHaveAttribute('data-actions','0');await page.getByRole('button',{name:'다시 적용',exact:true}).click();await expect(root).toHaveAttribute('data-actions','1')
  // Pick up a sticker from the bottom dock with a pointer, carry it, then drop onto the photo.
  const stickerBox=(await page.getByRole('button',{name:'하트 스티커',exact:true}).boundingBox())!
  await page.mouse.move(stickerBox.x+stickerBox.width/2,stickerBox.y+stickerBox.height/2);await page.mouse.down()
  box=(await canvas.boundingBox())!;p=point(.68,.65);await page.mouse.move(p.x,p.y,{steps:15});await expect(root).toHaveAttribute('data-actions','1')
  await page.mouse.up();await expect(root).toHaveAttribute('data-actions','2')
  // Map screen positions back to synthetic camera landmarks, with smooth travel between targets.
  let previous={x:innerCenter(await canvas.boundingBox()).x,y:innerCenter(await canvas.boundingBox()).y}
  const viewport=page.viewportSize()!
  const air=async(target:{x:number;y:number},pinch:boolean)=>{
   const start={...previous},steps=Math.max(1,Math.ceil(Math.hypot((target.x-start.x)/viewport.width,(target.y-start.y)/viewport.height)/.07))
   for(let i=1;i<=steps;i++){
    const screen={x:(start.x+(target.x-start.x)*i/steps)/viewport.width,y:(start.y+(target.y-start.y)*i/steps)/viewport.height}
    await command([puriPinch(.5-(screen.x-.5)/HAND_SCREEN_GAIN.x,.5+(screen.y-.5)/HAND_SCREEN_GAIN.y,pinch)])
   }
   previous=target
  }
  const pen=innerCenter(await page.getByRole('button',{name:'파랑 펜',exact:true}).boundingBox())
  await air(pen,false);await air(pen,true)
  await expect(page.getByRole('button',{name:'파랑 펜',exact:true})).toHaveAttribute('aria-pressed','true')
  box=(await canvas.boundingBox())!;const drawnTo=point(.42,.46)
  await air(drawnTo,true);await air(point(.55,.49),true);await air(point(.55,.49),false)
  await expect(root).toHaveAttribute('data-actions','3')
  const star=innerCenter(await page.getByRole('button',{name:'별 스티커',exact:true}).boundingBox())
  await air(star,false);await air(star,true);await air(point(.37,.67),true)
  await expect(root).toHaveAttribute('data-actions','3')
  await air(point(.37,.67),false);await expect(root).toHaveAttribute('data-actions','4')
  const starColor=await canvas.evaluate((c:HTMLCanvasElement)=>Array.from(c.getContext('2d')!.getImageData(c.width*.37,c.height*.67,1,1).data).slice(0,3))
  expect(starColor).toEqual([239,191,85])
  // Tracking loss discards a carried sticker instead of stamping it accidentally.
  await air(star,false);await air(star,true);await air(point(.45,.6),true);await command([],false)
  await expect(root).toHaveAttribute('data-actions','4')
  const dockBox=(await page.locator('.puri-dock').boundingBox())!,photoBox=(await canvas.boundingBox())!
  expect(dockBox.y).toBeGreaterThanOrEqual(photoBox.y+photoBox.height-1)
  expect(dockBox.y+dockBox.height).toBeLessThanOrEqual(viewport.height+1)
  await page.screenshot({path:`test-results/purikura-${scenario}-editor-viewport.png`})
  await page.screenshot({path:`test-results/purikura-${scenario}-decorated.png`,fullPage:true})
  const downloadPromise=page.waitForEvent('download');await page.getByRole('button',{name:'PNG 저장'}).click();const download=await downloadPromise
  expect(download.suggestedFilename()).toMatch(/^puri-studio-.*\.png$/);const path=await download.path();expect(path).toBeTruthy()
  const fs=await import('node:fs/promises');const bytes=await fs.readFile(path!);expect(bytes.subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');expect(bytes.readUInt32BE(16)).toBe(900);expect(bytes.readUInt32BE(20)).toBe(await canvas.evaluate((c:HTMLCanvasElement)=>c.height))
  await page.getByRole('button',{name:'지우개',exact:true}).click();await canvas.scrollIntoViewIfNeeded();box=(await canvas.boundingBox())!;p=point(.4,.4);await page.mouse.click(p.x,p.y);await expect(root).toHaveAttribute('data-actions','5')
  await page.getByRole('button',{name:'카메라 끄기'}).click();await expect(root).toHaveAttribute('data-phase','editing');await expect(root).toHaveAttribute('data-actions','5')

 }
 await page.getByRole('button',{name:'다시 찍기',exact:true}).click();await expect(root).toHaveAttribute('data-phase','camera');await expect(root).toHaveAttribute('data-actions','0')
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect(errors).toEqual([])
})
test('camera permission denial allows retry',async({page})=>{
 await page.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('Denied','NotAllowedError')}})
 await page.goto('/?screen=purikura');await page.getByRole('button',{name:'카메라 켜고 시작하기'}).click();await expect(page.locator('.puri-page')).toHaveAttribute('data-state','error');await expect(page.getByRole('status')).toContainText('카메라 권한');await expect(page.getByRole('status')).toBeVisible();await expect(page.getByRole('button',{name:'카메라 켜고 시작하기'})).toBeVisible()
})

test('older drawings survive bounded undo history, erasing and clearing',async({page})=>{
 await page.goto('/?screen=purikura')
 const pixels=await page.evaluate(async()=>{
  // Import the same editor classes used by the screen, with a separate isolated canvas.
  const {PurikuraDocument}=await import('/src/purikura-model.ts')
  const {PurikuraRenderer}=await import('/src/purikura-renderer.ts')
  const canvas=document.createElement('canvas'),renderer=new PurikuraRenderer(canvas),video=document.createElement('video')
  const doc=new PurikuraDocument(a=>renderer.archive(a),()=>renderer.clearArchive());doc.tool='sticker'
  const color=()=>Array.from(canvas.getContext('2d')!.getImageData(180,225,1,1).data)
  const draw=()=>renderer.draw(doc,video,false)
  doc.begin({x:.2,y:.2});draw();const first=color()
  doc.color='#5b9cda';for(let i=0;i<180;i++)doc.begin({x:.8,y:.8});draw();const archived=color()
  doc.tool='erase';doc.size=.032;doc.begin({x:.2,y:.2});doc.end();draw();const erased=color()
  doc.undo();draw();const restored=color();doc.clear();draw();const cleared=color();renderer.dispose()
  return {first,archived,erased,restored,cleared}
 })
 expect(pixels.archived).toEqual(pixels.first);expect(pixels.restored).toEqual(pixels.first);expect(pixels.erased).not.toEqual(pixels.first);expect(pixels.cleared).toEqual(pixels.erased)
})

function innerCenter(box:{x:number;y:number;width:number;height:number}|null){if(!box)throw new Error('Missing bounds');return{x:box.x+box.width/2,y:box.y+box.height/2}}
