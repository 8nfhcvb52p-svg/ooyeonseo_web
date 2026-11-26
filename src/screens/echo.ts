import './echo.css'
import { FaceEchoExperience } from '../face-echo.ts'
import { echoDeformation, MAX_ECHOES } from '../face-echo-model.ts'

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
 <main class="echo-page" data-state="idle" data-face="false" data-count="0" data-total="0" data-deformation="0" data-paused="false">
  <section class="echo-stage" aria-label="고개를 흔들어 얼굴을 복제하는 화면" tabindex="0">
   <video id="echo-video" autoplay muted playsinline aria-hidden="true"></video>
   <canvas id="echo-canvas" aria-label="시간이 지날수록 변형되고 눈과 코가 뒤바뀌는 복제 얼굴들"></canvas>
   <header class="echo-header"><div><p>VIBE CODING WORKSHOP</p><h1>얼굴 증식<span>FACE ECHO</span></h1></div><span class="echo-camera" id="echo-camera">CAMERA OFF</span></header>
   <div class="echo-welcome" id="echo-welcome"><p class="echo-eyebrow">ONE FACE. ENDLESS POSSIBILITIES.</p><div class="echo-demo" aria-hidden="true"><i><b>◉ ◉</b><em>◡</em></i><i><b>◉ ◉</b><em>◡</em></i><i><b>◉ ◉</b><em>◡</em></i></div><h2>흔들수록,<br>낯선 내가 쌓인다.</h2><p>고개를 좌우로 흔들어 나를 복제하세요.<br>조금씩 찌그러지고 뒤섞이는 얼굴들로 화면을 채워보세요.</p><button id="echo-start" type="button">카메라 켜고 시작하기</button><small>영상과 얼굴 사진은 기기 안에서만 처리돼요.</small></div>
   <div class="echo-side"><div><strong id="echo-count">0</strong><span>개의 나</span></div><p id="echo-tracking">얼굴 인식 대기</p><div class="echo-motion" aria-hidden="true"><span>L</span><i><b id="echo-motion-dot"></b></i><span>R</span></div></div>
   <p class="echo-live-hint" id="echo-hint" hidden>정면에서 시작해 고개를 좌우로 흔들어 주세요.</p>
   <footer class="echo-panel"><p id="echo-status" role="status" aria-live="polite">고개를 흔들면, 새로운 내가 하나씩.</p><div class="echo-controls"><label>변형 속도<input id="echo-speed" type="range" min=".35" max="3" step=".05" value="1" aria-label="얼굴 변형 속도"></label><button id="echo-copy" type="button" disabled>얼굴 복제 <kbd>Space</kbd></button><button id="echo-pause" type="button" aria-pressed="false" disabled>변형 멈추기</button><button id="echo-clear" type="button" disabled>모두 지우기</button><button id="echo-toggle" type="button" aria-pressed="false">카메라 켜기</button></div><small>복제된 얼굴은 계속 변형돼요. 화면이 가득 차면 오래된 얼굴부터 새 얼굴로 바뀝니다.</small></footer>
  </section>
 </main>
`
const $=<T extends HTMLElement>(s:string)=>document.querySelector<T>(s)!
const root=$('.echo-page'),stage=$('.echo-stage'),start=$<HTMLButtonElement>('#echo-start'),toggle=$<HTMLButtonElement>('#echo-toggle')
const pause=$<HTMLButtonElement>('#echo-pause'),copy=$<HTMLButtonElement>('#echo-copy'),clear=$<HTMLButtonElement>('#echo-clear')
let experience:FaceEchoExperience|undefined
try{
 experience=new FaceEchoExperience($<HTMLVideoElement>('#echo-video'),$<HTMLCanvasElement>('#echo-canvas'),{
  state(state,message){
   root.dataset.state=state;$('#echo-status').textContent=message
   const active=state==='loading'||state==='running'
   $('#echo-welcome').hidden=active||Number(root.dataset.count)>0
   $('#echo-hint').hidden=state!=='running'
   toggle.textContent=active?'카메라 끄기':'카메라 켜기';toggle.setAttribute('aria-pressed',String(active))
   $('#echo-camera').textContent=state==='running'?'CAMERA LIVE':state==='loading'?'CONNECTING':'CAMERA OFF'
  },
  update(world,face,progress){
   const count=world.clones.length,age=world.clones[0]?world.time-world.clones[0].born:0
   root.dataset.count=String(count);root.dataset.total=String(world.total);root.dataset.face=String(face);root.dataset.paused=String(world.paused)
   root.dataset.deformation=echoDeformation(age,0,world.time).amount.toFixed(2)
   $('#echo-count').textContent=String(count)
   $('#echo-tracking').textContent=root.dataset.state!=='running'?'얼굴 인식 대기':face?'얼굴 인식 중':'얼굴을 카메라에 비춰 주세요'
   $('#echo-motion-dot').style.left=`${(1-progress)*50}%`
   $('#echo-hint').textContent=!face?'얼굴을 카메라에 비춰 주세요.':count?`${world.total}번째 얼굴이 태어났어요. 계속 흔들어 화면을 채워보세요.`:'정면에서 시작해 고개를 좌우로 흔들어 주세요.'
   copy.disabled=!face||root.dataset.state!=='running';pause.disabled=clear.disabled=!count
   pause.textContent=world.paused?'변형 다시 재생':'변형 멈추기';pause.setAttribute('aria-pressed',String(world.paused))
   if(root.dataset.state==='idle')$('#echo-welcome').hidden=count>0
   if(count===MAX_ECHOES){
    const message='화면이 가득 찼어요. 새 얼굴이 오래된 얼굴의 자리를 이어받아요.'
    if($('#echo-status').textContent!==message)$('#echo-status').textContent=message
   }
  },
 })
 start.addEventListener('click',()=>void experience!.toggle());toggle.addEventListener('click',()=>void experience!.toggle())
 copy.addEventListener('click',()=>experience!.duplicate());clear.addEventListener('click',()=>experience!.clear());pause.addEventListener('click',()=>experience!.pause())
 const speed=$<HTMLInputElement>('#echo-speed')
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){speed.value='.35';experience.setSpeed(.35)}
 speed.addEventListener('input',()=>experience!.setSpeed(Number(speed.value)))
 stage.addEventListener('keydown',event=>{
  if((event.target as HTMLElement).closest('button,input'))return
  if(event.code==='Space'&&!event.repeat){event.preventDefault();experience!.duplicate()}
 })
 window.addEventListener('pagehide',event=>{if(event.persisted)experience!.stop();else experience!.dispose()})
}catch(error){
 console.error('Face Echo graphics:',error);root.dataset.state='error';$('#echo-status').textContent='화면을 준비하지 못했어요. WebGL 2를 지원하는 브라우저로 열어 주세요.';start.disabled=true;toggle.disabled=true
}
