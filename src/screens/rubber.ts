import './rubber.css'
import { RubberFaceExperience } from '../rubber-face.ts'

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <main class="rubber-page" data-state="idle" data-grab="none" data-face="false" data-stretch="0">
    <header class="rubber-header"><span>VIBE CODING WORKSHOP <b>PLAY / 15</b></span><span>A LITTLE STRETCH OF IMAGINATION.</span></header>
    <section class="rubber-title" aria-labelledby="rubber-title"><p>THE SOFT SIDE OF YOU</p><h1 id="rubber-title">고무 인간<span aria-hidden="true">〰</span></h1><p>쭈욱, 내 얼굴이 이렇게 말랑했나?</p></section>
    <section class="rubber-stage" aria-label="얼굴을 잡아당기는 고무 인간 체험">
      <video id="rubber-video" autoplay muted playsinline aria-hidden="true"></video>
      <canvas id="rubber-mask" aria-hidden="true"></canvas>
      <canvas id="rubber-canvas" aria-label="얼굴 위에서 엄지와 검지를 맞대어 집고 이동하면 얼굴이 부드럽게 늘어납니다. 손가락을 벌리면 탄력 있게 돌아옵니다."></canvas>
      <canvas id="rubber-markers" aria-hidden="true"></canvas>
      <div class="rubber-stage-top"><span><i></i><span id="rubber-camera-label">CAMERA OFF</span></span><span id="rubber-tracking">얼굴 · 손 인식 대기</span></div>
      <div class="rubber-welcome" id="rubber-welcome"><span aria-hidden="true">〰</span><p>조금 늘어나도 괜찮아.</p><button id="rubber-start" type="button">카메라 켜고 시작하기 ↗</button><small>영상은 기기 안에서만 처리되며 저장·전송되지 않아요.</small></div>
      <div class="rubber-live-hint" id="rubber-hint" hidden>얼굴이 정면으로 보이도록 비춰 주세요.</div>
      <span class="rubber-stage-note" aria-hidden="true">PINCH. STRETCH. BOING!</span>
    </section>
    <div class="rubber-controls"><p id="rubber-status" role="status" aria-live="polite">카메라를 켜고, 얼굴을 말랑하게 늘려 보세요.</p><div><label><input id="rubber-show-markers" type="checkbox" checked> 손끝 표시</label><button id="rubber-reset" type="button" disabled>원래대로</button><button id="rubber-toggle" type="button" aria-pressed="false">카메라 켜기</button></div></div>
    <ol class="rubber-steps" aria-label="고무 인간 사용 방법"><li><span>01</span><div><strong>얼굴을 비춰요</strong><p>손을 내리고 얼굴을 먼저 보여 주세요.</p></div></li><li><span>02</span><div><strong>살짝 집어요</strong><p>얼굴 위에서 엄지와 검지를 맞대요.</p></div></li><li><span>03</span><div><strong>쭈욱 늘려요</strong><p>손끝을 따라 고무처럼 부드럽게.</p></div></li><li><span>04</span><div><strong>놓으면, 탱!</strong><p>손가락을 벌리면 탄력 있게 돌아와요.</p></div></li></ol>
    <footer class="rubber-footer"><span>밝은 곳에서 얼굴과 손이 함께 보이게 해 주세요.</span><span>STAY SOFT. BOUNCE BACK.</span></footer>
  </main>
`
const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!
const page = $('.rubber-page'), start = $<HTMLButtonElement>('#rubber-start'), toggle = $<HTMLButtonElement>('#rubber-toggle'), reset = $<HTMLButtonElement>('#rubber-reset')
let experience: RubberFaceExperience | undefined
try {
  experience = new RubberFaceExperience($<HTMLVideoElement>('#rubber-video'), $<HTMLCanvasElement>('#rubber-canvas'), $<HTMLCanvasElement>('#rubber-mask'), $<HTMLCanvasElement>('#rubber-markers'), {
    state(state, message) {
      page.dataset.state = state
      $('#rubber-status').textContent = message
      const active = state === 'loading' || state === 'running'
      $('#rubber-welcome').hidden = active
      $('#rubber-hint').hidden = state !== 'running'
      toggle.textContent = active ? '카메라 끄기' : '카메라 켜기'
      toggle.setAttribute('aria-pressed', String(active))
      $('#rubber-camera-label').textContent = state === 'running' ? 'CAMERA LIVE' : state === 'loading' ? 'CONNECTING' : 'CAMERA OFF'
      reset.disabled = state !== 'running'
    },
    update(world) {
      page.dataset.face = String(world.visible); page.dataset.grab = world.grabbed ? 'face' : 'none'
      page.dataset.stretch = String(Math.round(world.stretch))
      $('#rubber-tracking').textContent = page.dataset.state === 'running' ? `${world.visible ? '얼굴 인식' : '얼굴 찾는 중'} · 손 ${world.hands.length}` : '얼굴 · 손 인식 대기'
      $('#rubber-hint').textContent = !world.visible ? '얼굴이 정면으로 보이도록 비춰 주세요.' : world.grabbed ? '쭈욱 — 손가락을 벌리면 탱! 돌아와요.' : world.stretch > 2 ? '말랑말랑, 원래 얼굴로 돌아오는 중.' : '볼이나 코 위에서 엄지와 검지를 맞대어 집어 보세요.'
    },
  })
  start.addEventListener('click', () => void experience!.toggle())
  toggle.addEventListener('click', () => void experience!.toggle())
  reset.addEventListener('click', () => experience!.reset())
  $<HTMLInputElement>('#rubber-show-markers').addEventListener('change', event => experience!.showMarkers((event.target as HTMLInputElement).checked))
  window.addEventListener('pagehide', event => { if (event.persisted) experience!.stop(); else experience!.dispose() })
} catch {
  page.dataset.state = 'error'
  $('#rubber-status').textContent = '화면의 그래픽 기능을 시작하지 못했어요. WebGL을 지원하는 브라우저에서 다시 열어 주세요.'
  start.disabled = true; toggle.disabled = true
}
