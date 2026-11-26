import './water.css'
import { WaterTouch } from '../water-touch.ts'

const wave = '<svg viewBox="0 0 36 36" fill="none" aria-hidden="true"><path d="M4 14c4-7 10 7 14 0s10 7 14 0M4 22c4-7 10 7 14 0s10 7 14 0" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>'
document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <main class="water-page" data-state="idle">
    <canvas id="water-canvas" aria-label="카메라 영상 위에 손가락을 따라 퍼지는 물결. 마우스나 터치로도 물결을 만들 수 있습니다."></canvas>
    <div class="water-shade" aria-hidden="true"></div>
    <div class="water-markers" id="water-markers" aria-hidden="true"></div>
    <header class="water-header">
      <div><p class="water-eyebrow">VIBE CODING WORKSHOP <span>PLAY / 08</span></p></div>
      <div class="water-live"><span id="water-live-dot"></span><span id="water-live-label">CAMERA OFF</span></div>
    </header>
    <section class="water-welcome" id="water-welcome" aria-labelledby="water-welcome-title">
      <div class="water-emblem" aria-hidden="true">${wave}<i></i><i></i></div>
      <p class="water-small-label">A LITTLE TOUCH. A LITTLE RIPPLE.</p>
      <h2 id="water-welcome-title">일상 위에 물결을 띄워요.</h2>
      <p>카메라를 켜고 양손을 펼쳐 보세요.<br>열 개의 손가락 끝을 따라, 화면이 물처럼 일렁여요.</p>
      <button type="button" class="water-primary" id="water-start">카메라 켜고 시작하기 <span aria-hidden="true">↗</span></button>
      <p class="water-local-note">영상은 기기 안에서만 처리되며 저장·전송되지 않아요.</p>
    </section>
    <div class="water-bottom">
      <div class="water-readout"><p id="water-status" role="status" aria-live="polite">카메라를 켜거나, 화면을 드래그해 물결을 미리 만나 보세요.</p><span id="water-count" aria-label="인식된 손 0개, 손가락 끝 0개"><b id="water-hands">0</b> / 2 HANDS <i></i><b id="water-fingers">0</b> / 10 TIPS</span></div>
      <div class="water-toolbar" aria-label="물결 설정">
        <div class="water-toolbar-brand">${wave}<span>MAKE WAVES.</span></div>
        <label class="water-intensity" for="water-strength"><span>물결 세기</span><input id="water-strength" type="range" min="0.3" max="2" value="1" step="0.1"><output id="water-strength-value" for="water-strength">1.0×</output></label>
        <label class="water-marker-toggle"><input id="water-show-markers" type="checkbox" checked><span class="water-check" aria-hidden="true"></span>손끝 표시</label>
        <button class="water-clear" id="water-clear" type="button" title="남아 있는 물결 지우기"><span aria-hidden="true">↺</span> 물결 지우기</button>
        <button class="water-camera" id="water-camera" type="button">카메라 켜기</button>
      </div>
      <footer class="water-footer"><span>양손을 펼치고, 천천히 물살을 가르듯 움직여 보세요.</span><span>YOUR WORLD, IN A DIFFERENT FLOW.</span></footer>
    </div>
  </main>
`

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!
const page = $('.water-page')
const cameraButton = $<HTMLButtonElement>('#water-camera')
const startButton = $<HTMLButtonElement>('#water-start')
let experience: WaterTouch | undefined

try {
  experience = new WaterTouch($('#water-canvas'), $('#water-markers'), {
    state(state, message) {
      page.dataset.state = state
      $('#water-status').textContent = message
      $('#water-welcome').hidden = state === 'running'
      $('#water-live-label').textContent = state === 'running' ? 'CAMERA LIVE' : state === 'loading' ? 'CONNECTING' : 'CAMERA OFF'
      cameraButton.textContent = state === 'running' ? '카메라 끄기' : state === 'loading' ? '시작 취소' : '카메라 켜기'
      cameraButton.setAttribute('aria-pressed', String(state === 'running'))
      startButton.disabled = state === 'loading'
      startButton.innerHTML = state === 'loading' ? '손끝을 만날 준비 중…' : state === 'error' ? '다시 시작하기 <span aria-hidden="true">↗</span>' : '카메라 켜고 시작하기 <span aria-hidden="true">↗</span>'
    },
    count(hands, fingers) {
      $('#water-hands').textContent = String(hands); $('#water-fingers').textContent = String(fingers)
      $('#water-count').setAttribute('aria-label', `인식된 손 ${hands}개, 손가락 끝 ${fingers}개`)
    },
  })
  const toggle = () => void experience!.toggle()
  startButton.addEventListener('click', toggle); cameraButton.addEventListener('click', toggle)
  $('#water-strength').addEventListener('input', event => {
    const value = Number((event.target as HTMLInputElement).value)
    experience!.setStrength(value); $('#water-strength-value').textContent = value.toFixed(1) + '×'
  })
  $('#water-show-markers').addEventListener('change', event => experience!.showMarkers((event.target as HTMLInputElement).checked))
  $('#water-clear').addEventListener('click', () => experience!.clear())
  window.addEventListener('pagehide', () => experience!.dispose(), { once: true })
  // A BFCache return needs fresh GPU resources and camera permission state.
  window.addEventListener('pageshow', event => { if (event.persisted) location.reload() })
} catch (error) {
  console.error('WaterTouch graphics:', error)
  page.dataset.state = 'error'
  $('#water-status').textContent = '이 브라우저에서 물결 그래픽을 시작할 수 없어요. WebGL 2를 지원하는 브라우저로 열어 주세요.'
  document.querySelectorAll<HTMLButtonElement | HTMLInputElement>('.water-page button, .water-page input').forEach(control => { control.disabled = true })
}
