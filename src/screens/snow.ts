import './snow.css'
import { SnowExperience } from '../snow.ts'

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <main class="snow-page" data-state="idle" data-snowing="false" data-fog="false" data-body="false">
    <canvas id="snow-camera" aria-label="실시간 카메라 영상. 입을 벌리면 입 주변에 김이 서리고 검지로 김 위에 그림을 그릴 수 있습니다."></canvas>
    <canvas id="snow-weather" aria-label="떠다니는 구름과 눈. 검지로 구름을 찌르면 눈이 내립니다. 마우스나 터치로도 구름을 누를 수 있습니다."></canvas>
    <div class="snow-shade" aria-hidden="true"></div>
    <header class="snow-header"><div><p>VIBE CODING WORKSHOP <span>PLAY / 12</span></p><h1>Snow<span aria-hidden="true">❋</span></h1><small>손끝으로 부르는, 작은 겨울.</small></div><span class="snow-camera-state" id="snow-camera-state"><i></i><span>CAMERA OFF</span></span></header>
    <section class="snow-welcome" id="snow-welcome" aria-labelledby="snow-welcome-title">
      <span class="snow-welcome-star" aria-hidden="true">❋</span>
      <p class="snow-eyebrow">A LITTLE CLOUD. A LITTLE WINTER.</p>
      <h2 id="snow-welcome-title">내 방에, 첫눈이 내려요.</h2>
      <p>구름을 톡 찌르면, 어깨 위로 사뿐사뿐.<br>입김을 불고, 손끝으로 겨울의 낙서를 남겨 보세요.</p>
      <button id="snow-start" type="button" class="snow-start">카메라 켜고 시작하기 <span aria-hidden="true">↗</span></button>
      <small>영상은 기기 안에서만 처리되며 저장·전송되지 않아요.</small>
    </section>
    <div class="snow-bottom">
      <div class="snow-instructions" aria-label="Snow 사용 방법"><span><b>01</b> 검지로 구름 톡</span><i></i><span><b>02</b> 눈은 어깨에 사뿐</span><i></i><span><b>03</b> 입을 벌려 후—</span><i></i><span><b>04</b> 김 위에 손끝 낙서</span></div>
      <div class="snow-readout"><p id="snow-status" role="status" aria-live="polite">카메라를 켜고 얼굴과 어깨가 보이도록 앉아 주세요.</p><div class="snow-tracking"><span id="snow-body-status"><i></i>몸 인식 대기</span><span id="snow-finger-status">검지 0 / 2</span><span id="snow-breath-status">입김 대기</span></div></div>
      <div class="snow-toolbar" aria-label="겨울 풍경 설정">
        <div class="snow-counters"><span><b id="snow-flakes">0</b> SNOWFLAKES</span><span><b id="snow-settled">0</b> RESTING</span></div>
        <label class="snow-marker-label"><input id="snow-markers" type="checkbox" checked>손끝 표시</label>
        <button id="snow-clear-fog" type="button">김 지우기 <span aria-hidden="true">◌</span></button>
        <button id="snow-reset" type="button">다시 겨울 <span aria-hidden="true">↺</span></button>
        <button id="snow-toggle" type="button" class="snow-toggle">카메라 켜기</button>
      </div>
      <footer class="snow-footer"><span>구름은 마우스·터치로도 누를 수 있어요.</span><span>LET IT SNOW. LET IT SLOW.</span></footer>
    </div>
  </main>
`

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!
const page = $('.snow-page'), start = $<HTMLButtonElement>('#snow-start'), toggle = $<HTMLButtonElement>('#snow-toggle')
let snow: SnowExperience | undefined
try {
  snow = new SnowExperience($('#snow-camera'), $('#snow-weather'), {
    state(state, message) {
      page.dataset.state = state; $('#snow-status').textContent = message
      $('#snow-welcome').hidden = state === 'running'
      toggle.textContent = state === 'running' ? '카메라 끄기' : state === 'loading' ? '시작 취소' : '카메라 켜기'
      toggle.setAttribute('aria-pressed', String(state === 'running'))
      start.disabled = state === 'loading'
      start.innerHTML = state === 'loading' ? '겨울을 준비하는 중…' : state === 'error' ? '다시 시작하기 <span aria-hidden="true">↗</span>' : '카메라 켜고 시작하기 <span aria-hidden="true">↗</span>'
      $('#snow-camera-state > span').textContent = state === 'running' ? 'CAMERA LIVE' : state === 'loading' ? 'CONNECTING' : 'CAMERA OFF'
    },
    stats(stats) {
      page.dataset.snowing = String(stats.snowing); page.dataset.fog = String(stats.fog); page.dataset.body = String(stats.body)
      $('#snow-flakes').textContent = String(stats.flakes); $('#snow-settled').textContent = String(stats.settled)
      $('#snow-body-status').innerHTML = `<i></i>${stats.body ? '몸 윤곽 인식' : '몸 인식 대기'}`
      $('#snow-finger-status').textContent = `검지 ${stats.fingers} / 2`
      $('#snow-breath-status').textContent = stats.breath ? '후— 입김 만드는 중' : stats.fog ? '손끝으로 낙서해 보세요' : '입김 대기'
    },
  })
  const toggleCamera = () => void snow!.toggle()
  start.addEventListener('click', toggleCamera); toggle.addEventListener('click', toggleCamera)
  $('#snow-clear-fog').addEventListener('click', () => snow!.clearFog())
  $('#snow-reset').addEventListener('click', () => snow!.clear())
  $('#snow-markers').addEventListener('change', event => snow!.showMarkers((event.target as HTMLInputElement).checked))
  window.addEventListener('pagehide', () => snow!.dispose(), { once: true })
  window.addEventListener('pageshow', event => { if (event.persisted) location.reload() })
} catch (error) {
  console.error('Snow graphics:', error)
  page.dataset.state = 'error'; $('#snow-status').textContent = '그래픽을 준비하지 못했어요. WebGL 2를 지원하는 최신 브라우저로 열어 주세요.'
  document.querySelectorAll<HTMLButtonElement | HTMLInputElement>('.snow-page button, .snow-page input').forEach(control => { control.disabled = true })
}
