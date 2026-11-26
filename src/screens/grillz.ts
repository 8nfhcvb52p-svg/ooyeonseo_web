import './grillz.css'
import { GrillzExperience } from '../grillz.ts'
import { GRILLZ_DESIGNS } from '../grillz-model.ts'
import { drawGrillzPreview } from '../grillz-art.ts'

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
 <main class="grillz-page" data-state="idle" data-design="gold" data-face="false" data-teeth="false" data-scale="1">
  <header class="grillz-header"><span>VIBE CODING WORKSHOP <b>PLAY / 17</b></span><span>SMILE LIKE YOU MEAN IT.</span></header>
  <section class="grillz-title"><div><p>A LITTLE EXTRA SHINE</p><h1>GRILLZ<span>입 크게, 반짝.</span></h1></div><p>오늘의 미소에 어울리는 주얼리.</p></section>
  <section class="grillz-stage" tabindex="0" aria-label="입을 벌려 그릴즈를 착용하는 실시간 카메라. 좌우로 스와이프하거나 방향키로 디자인을 넘겨보세요.">
   <video id="grillz-video" autoplay muted playsinline aria-hidden="true"></video>
   <canvas id="grillz-camera" aria-label="입 전체가 부드럽게 확대되는 카메라 영상"></canvas>
   <canvas id="grillz-jewelry" aria-label="입술 안쪽을 따라 움직이는 그릴즈"></canvas>
   <div class="grillz-stage-top"><span><i></i><span id="grillz-camera-label">CAMERA OFF</span></span><span id="grillz-tracking">얼굴 인식 대기</span></div>
   <div class="grillz-welcome" id="grillz-welcome"><p>YOUR SMILE, BUT MAKE IT GOLD.</p><canvas id="grillz-cover" aria-hidden="true"></canvas><strong>조금 더 크게 웃어볼까요?</strong><button id="grillz-start" type="button">카메라 켜고 시작하기 ↗</button><small>영상은 기기 안에서만 처리되며 저장·전송되지 않아요.</small></div>
   <div class="grillz-live-hint" id="grillz-hint" hidden>치아가 보이도록 입을 벌려 주세요.</div>
   <div class="grillz-stage-label"><span id="grillz-label">GOLD STANDARD</span><small>SWIPE TO FIND YOUR SHINE ↔</small></div>
  </section>
  <div class="grillz-controls"><p id="grillz-status" role="status" aria-live="polite">카메라를 켜고, 나에게 어울리는 그릴즈를 찾아보세요.</p><div><label>입 확대 <input id="grillz-scale" type="range" min="1.4" max="2.6" step=".05" value="2.25" aria-label="입 확대 강도"></label><button id="grillz-toggle" type="button" aria-pressed="false">카메라 켜기</button></div></div>
  <section class="grillz-collection" aria-labelledby="grillz-collection-title">
   <div class="grillz-collection-top"><div><p>THE SMILE COLLECTION</p><h2 id="grillz-collection-title"><span id="grillz-name">골드 클래식</span><small id="grillz-counter">01 / 06</small></h2><p id="grillz-description">${GRILLZ_DESIGNS[0].detail}</p></div><div><button id="grillz-prev" type="button" aria-label="이전 그릴즈">←</button><button id="grillz-next" type="button" aria-label="다음 그릴즈">→</button></div></div>
   <div class="grillz-designs" role="group" aria-label="그릴즈 디자인 선택">${GRILLZ_DESIGNS.map((d,i)=>`<button class="grillz-design" type="button" data-index="${i}" aria-label="${d.name} 선택" aria-pressed="${i===0}"><span class="grillz-design-number">0${i+1}</span><canvas data-design-preview="${i}" aria-hidden="true"></canvas><strong>${d.name}</strong><small>${d.english}</small></button>`).join('')}</div>
  </section>
  <ol class="grillz-steps"><li><span>01</span><div><strong>치아가 보이게</strong><p>밝은 곳에서 입을 벌려 주세요.</p></div></li><li><span>02</span><div><strong>미소가 커져요</strong><p>입 전체가 부드럽게 쭈욱.</p></div></li><li><span>03</span><div><strong>오늘의 그릴즈는?</strong><p>버튼·스와이프·방향키로 골라요.</p></div></li></ol>
  <footer class="grillz-footer"><span>입을 다물면 자연스럽게 원래대로 돌아와요.</span><span>WEAR YOUR SMILE.</span></footer>
 </main>
`
const $=<T extends HTMLElement>(s:string)=>document.querySelector<T>(s)!
const page=$('.grillz-page'),stage=$('.grillz-stage'),start=$<HTMLButtonElement>('#grillz-start'),toggle=$<HTMLButtonElement>('#grillz-toggle')
const buttons=[...document.querySelectorAll<HTMLButtonElement>('.grillz-design')]
document.querySelectorAll<HTMLCanvasElement>('[data-design-preview]').forEach(canvas=>drawGrillzPreview(canvas,GRILLZ_DESIGNS[Number(canvas.dataset.designPreview)]))
drawGrillzPreview($<HTMLCanvasElement>('#grillz-cover'),GRILLZ_DESIGNS[0])
let experience:GrillzExperience|undefined,selected=0
try{
 experience=new GrillzExperience($<HTMLVideoElement>('#grillz-video'),$<HTMLCanvasElement>('#grillz-camera'),$<HTMLCanvasElement>('#grillz-jewelry'),{
  state(state,message){
   page.dataset.state=state;$('#grillz-status').textContent=message
   const active=state==='loading'||state==='running';$('#grillz-welcome').hidden=active;$('#grillz-hint').hidden=state!=='running'
   toggle.textContent=active?'카메라 끄기':'카메라 켜기';toggle.setAttribute('aria-pressed',String(active))
   $('#grillz-camera-label').textContent=state==='running'?'CAMERA LIVE':state==='loading'?'CONNECTING':'CAMERA OFF'
  },
  update(model){
   const changed=selected!==model.design;selected=model.design
   page.dataset.design=model.selected.id;page.dataset.face=String(model.visible);page.dataset.teeth=String(model.showingTeeth);page.dataset.scale=model.scale.toFixed(2)
   $('#grillz-tracking').textContent=page.dataset.state!=='running'?'얼굴 인식 대기':!model.visible?'얼굴 찾는 중':model.showingTeeth?'SMILE DETECTED ✧':'치아가 보이도록 입을 벌려 주세요'
   $('#grillz-hint').textContent=!model.visible?'얼굴이 정면으로 보이도록 비춰 주세요.':model.showingTeeth?'멋져요! 좌우로 넘겨 다른 디자인도 만나보세요.':'치아가 보이도록 입을 벌려 주세요.'
   if(changed){
    $('#grillz-label').textContent=model.selected.english;$('#grillz-name').textContent=model.selected.name;$('#grillz-description').textContent=model.selected.detail
    $('#grillz-counter').textContent=`0${selected+1} / 06`
    buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===selected)))
    const list=$('.grillz-designs'),button=buttons[selected]
    list.scrollTo({left:button.offsetLeft-(list.clientWidth-button.offsetWidth)/2,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
   }
  },
 })
 start.addEventListener('click',()=>void experience!.toggle());toggle.addEventListener('click',()=>void experience!.toggle())
 $<HTMLInputElement>('#grillz-scale').addEventListener('input',e=>experience!.setScale(Number((e.target as HTMLInputElement).value)))
 buttons.forEach((b,i)=>b.addEventListener('click',()=>experience!.choose(i)))
 $('#grillz-prev').addEventListener('click',()=>experience!.choose(selected-1));$('#grillz-next').addEventListener('click',()=>experience!.choose(selected+1))
 document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||(e.target as HTMLElement).closest('input'))return
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();experience!.choose(selected+(e.key==='ArrowLeft'?-1:1))}
 })
 let pointer:{x:number;y:number;id:number}|undefined
 stage.addEventListener('pointerdown',e=>{if((e.target as HTMLElement).closest('button'))return;pointer={x:e.clientX,y:e.clientY,id:e.pointerId};stage.setPointerCapture(e.pointerId)})
 stage.addEventListener('pointerup',e=>{
  if(!pointer||pointer.id!==e.pointerId)return
  const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;pointer=undefined
  if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.5)experience!.choose(selected+(dx<0?1:-1))
 })
 stage.addEventListener('pointercancel',()=>{pointer=undefined})
 window.addEventListener('pagehide',e=>{if(e.persisted)experience!.stop();else experience!.dispose()})
}catch(error){
 console.error('Grillz graphics:',error);page.dataset.state='error';$('#grillz-status').textContent='화면을 시작하지 못했어요. WebGL 2를 지원하는 브라우저에서 다시 열어 주세요.';start.disabled=true;toggle.disabled=true
}
