import './purikura.css'
import { PurikuraExperience } from '../purikura.ts'
import type { PuriPick } from '../purikura.ts'
import { COLORS, STICKERS, STICKER_NAMES, STICKER_COLORS, POSE_NAMES } from '../purikura-model.ts'
import { drawSticker } from '../purikura-renderer.ts'

const colorNames=['핑크','보라','파랑','민트','노랑','흰색','검정']
document.querySelector<HTMLDivElement>('#app')!.innerHTML=`
 <main class="puri-page" data-state="idle" data-phase="camera" data-pose="none" data-countdown="0" data-actions="0" data-hand="false" data-face="false">
  <section class="puri-camera-screen" aria-label="포즈를 3초 유지하면 촬영되는 카메라 화면">
   <video id="puri-video" autoplay muted playsinline aria-label="포즈 촬영을 위한 거울 카메라"></video>
   <div class="puri-welcome" id="puri-welcome"><p>PURI STUDIO</p><h1>포즈 프리쿠라</h1><p>꽃받침 · 브이 · 턱에 주먹<br>포즈를 3초 유지하면 찰칵!</p><button id="puri-start" type="button">카메라 켜고 시작하기</button><small>사진은 기기 안에서만 처리돼요.</small></div>
   <a class="puri-home" href="./">홈</a>
   <button id="puri-camera-toggle" class="puri-camera-toggle" type="button" aria-pressed="false">카메라 켜기</button>
   <div class="puri-countdown" id="puri-countdown" aria-hidden="true" hidden></div>
   <div class="puri-gesture" id="puri-gesture" hidden><span id="puri-pose-label">꽃받침 · 브이 · 턱에 주먹</span><i><b id="puri-progress"></b></i><small>같은 포즈를 3초 유지해 주세요</small></div>
  </section>
  <section class="puri-editor-screen" aria-label="촬영한 사진 꾸미기" hidden>
   <header class="puri-editor-header"><div><span>PURI STUDIO</span><h2>사진 꾸미기</h2></div><p id="puri-tracking">아래 펜이나 스티커를 집어보세요.</p><button id="puri-edit-camera-toggle" type="button" aria-pressed="false">카메라 켜기</button></header>
   <div class="puri-photo-area"><div class="puri-board"><canvas id="puri-canvas" aria-label="손이나 마우스로 펜을 움직여 그리고 스티커를 붙이는 사진"></canvas><div class="puri-flash" aria-hidden="true"></div></div></div>
   <footer class="puri-dock" aria-label="손으로 집어 옮기는 펜과 스티커 도구함">
    <p class="puri-dock-hint">엄지·검지로 집어 사진으로 옮기세요. 스티커는 놓으면 붙고, 펜은 집은 채 그려져요.</p>
    <div class="puri-dock-items"><div class="puri-pen-tray" role="group" aria-label="손으로 집는 펜">
     ${COLORS.map((color,i)=>`<button class="puri-pen-item" type="button" data-pen="${color}" data-tool="pen" aria-label="${colorNames[i]} 펜" aria-pressed="${i===0}" style="--pen-color:${color}"><i class="puri-pencil" aria-hidden="true"></i></button>`).join('')}
     <button class="puri-pen-item" type="button" data-pen="#b68bd7" data-tool="glitter" aria-label="반짝이 펜" aria-pressed="false" style="--pen-color:#b68bd7"><i class="puri-pencil puri-glitter" aria-hidden="true"></i><b aria-hidden="true">✧</b></button>
     <button class="puri-eraser-item" type="button" data-pen="#fffdf8" data-tool="erase" aria-label="지우개" aria-pressed="false"><i aria-hidden="true"></i></button>
    </div><span class="puri-dock-divider" aria-hidden="true"></span><div class="puri-sticker-tray" role="group" aria-label="손으로 집는 스티커">${STICKERS.map(s=>`<button class="puri-sticker-item" type="button" data-sticker="${s}" aria-label="${STICKER_NAMES[s]} 스티커" aria-pressed="false"><canvas aria-hidden="true"></canvas></button>`).join('')}</div></div>
    <div class="puri-dock-actions"><div><button id="puri-undo" data-action="undo" type="button" disabled>되돌리기</button><button id="puri-redo" data-action="redo" type="button" disabled>다시 적용</button></div><div><button id="puri-retake" data-action="retake" type="button">다시 찍기</button><button id="puri-save" data-action="save" type="button">PNG 저장</button></div></div>
   </footer>
  </section>
  <div id="puri-cursor" class="puri-cursor" aria-hidden="true" hidden><i></i><canvas></canvas><span></span></div>
  <p class="puri-status" id="puri-status" role="status" aria-live="polite">카메라를 켜고 포즈를 취해 주세요.</p>
 </main>`
const $=<T extends HTMLElement>(s:string)=>document.querySelector<T>(s)!
const root=$('.puri-page'),start=$<HTMLButtonElement>('#puri-start'),cameraToggles=[...document.querySelectorAll<HTMLButtonElement>('#puri-camera-toggle,#puri-edit-camera-toggle')]
const buttons=(s:string)=>[...document.querySelectorAll<HTMLButtonElement>(s)]
const stickerColors:Record<string,string>=STICKER_COLORS
buttons('[data-sticker]').forEach(button=>{const c=button.querySelector('canvas')!;c.width=c.height=100;drawSticker(c.getContext('2d')!,button.dataset.sticker as typeof STICKERS[number],50,50,76,stickerColors[button.dataset.sticker!])})
const pick=(button:HTMLElement):PuriPick|null=>button.dataset.pen?{kind:'pen',color:button.dataset.pen,tool:button.dataset.tool as 'pen'|'glitter'|'erase'}:button.dataset.sticker?{kind:'sticker',sticker:button.dataset.sticker as typeof STICKERS[number]}:button.dataset.action?{kind:'action',action:button.dataset.action as 'undo'|'redo'|'retake'|'save'}:null
let paperAspect=.8
const fitPhoto=()=>{const area=$('.puri-photo-area'),board=$('.puri-board'),width=Math.max(1,Math.min(area.clientWidth-28,(area.clientHeight-20)*paperAspect));board.style.width=`${width}px`;board.style.height=`${width/paperAspect}px`}
new ResizeObserver(fitPhoto).observe($('.puri-photo-area'))
try{
 const experience=new PurikuraExperience($<HTMLVideoElement>('#puri-video'),$<HTMLCanvasElement>('#puri-canvas'),{
  state(state,message){
   root.dataset.state=state;$('#puri-status').textContent=message
   const active=state==='running'||state==='loading'
   cameraToggles.forEach(button=>{button.textContent=active?'카메라 끄기':'카메라 켜기';button.setAttribute('aria-pressed',String(active))})
  },
  update(e){
   const editing=e.phase==='editing',running=e.cameraState==='running',doc=e.document
   const changed=root.dataset.phase!==e.phase
   root.dataset.phase=e.phase;root.dataset.pose=e.shutter.pose??'none';root.dataset.countdown=String(e.shutter.countdown);root.dataset.actions=String(doc.count);root.dataset.hand=String(e.handVisible);root.dataset.face=String(e.faceVisible)
   $<HTMLElement>('.puri-camera-screen').hidden=editing;$<HTMLElement>('.puri-editor-screen').hidden=!editing
   $('#puri-welcome').hidden=e.cameraState==='loading'||running||editing
   $('#puri-gesture').hidden=editing||!running
   $('#puri-countdown').hidden=editing||!e.shutter.countdown;$('#puri-countdown').textContent=String(e.shutter.countdown)
   $('#puri-pose-label').textContent=e.shutter.pose?`${POSE_NAMES[e.shutter.pose]} 인식!`:'꽃받침 · 브이 · 턱에 주먹'
   $('#puri-progress').style.width=`${e.shutter.progress*100}%`
   $('#puri-tracking').textContent=running?(e.handVisible?'엄지·검지로 도구를 집어 옮기세요':'손을 카메라에 비춰 주세요'):'마우스·터치로 꾸밀 수 있어요'
   buttons('[data-pen]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===doc.tool&&(doc.tool==='erase'||b.dataset.pen===doc.color))))
   buttons('[data-sticker]').forEach(b=>b.setAttribute('aria-pressed',String(doc.tool==='sticker'&&b.dataset.sticker===doc.sticker)))
   $<HTMLButtonElement>('#puri-undo').disabled=!doc.count;$<HTMLButtonElement>('#puri-redo').disabled=!doc.future.length
   paperAspect=e.paperAspect;if(changed)fitPhoto()
  },
  hit(point){
   const element=document.elementFromPoint(point.x*window.innerWidth,point.y*window.innerHeight)?.closest<HTMLElement>('[data-pen],[data-sticker],[data-action]')
   return element&&!element.hasAttribute('disabled')?pick(element):null
  },
  cursor(point,drawing,item){
   const cursor=$('#puri-cursor');cursor.hidden=!point
   if(!point)return
   cursor.style.left=`${point.x*100}%`;cursor.style.top=`${point.y*100}%`;cursor.dataset.drawing=String(drawing)
   cursor.dataset.kind=item?.kind??'none';cursor.style.setProperty('--pen-color',item?.kind==='pen'?item.color:'#ed6897')
   cursor.querySelector('span')!.textContent=drawing?(item?.kind==='sticker'?'놓아서 붙이기':'그리는 중'):'집어서 옮기기'
   if(item?.kind==='sticker'){
    const canvas=cursor.querySelector('canvas')!;canvas.width=canvas.height=100;drawSticker(canvas.getContext('2d')!,item.sticker,50,50,82,stickerColors[item.sticker])
   }
  },
 })
 start.addEventListener('click',()=>void experience.toggle());cameraToggles.forEach(b=>b.addEventListener('click',()=>void experience.toggle()))
 buttons('[data-pen],[data-sticker]').forEach(button=>{
  button.addEventListener('pointerdown',event=>experience.beginDockDrag(pick(button)!,event))
  button.addEventListener('click',()=>{const item=pick(button)!;if(item.kind==='pen'){experience.color(item.color);experience.tool(item.tool)}else if(item.kind==='sticker')experience.sticker(item.sticker)})
 })
 $('#puri-undo').addEventListener('click',()=>experience.undo());$('#puri-redo').addEventListener('click',()=>experience.redo());$('#puri-retake').addEventListener('click',()=>experience.retake());$('#puri-save').addEventListener('click',()=>void experience.download())
 document.addEventListener('keydown',event=>{if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='z'){event.preventDefault();if(event.shiftKey)experience.redo();else experience.undo()}})
 window.addEventListener('pagehide',event=>{if(event.persisted)experience.stop();else experience.dispose()})
}catch(error){console.error('Purikura graphics:',error);root.dataset.state='error';$('#puri-status').textContent='화면을 준비하지 못했어요. 브라우저를 새로고침해 주세요.';start.disabled=true;cameraToggles.forEach(b=>b.disabled=true)}
