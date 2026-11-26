import './magic.css'
import { MagicExperience } from '../magic.ts'
import type { MagicWorld } from '../magic-world.ts'
import type { CoverPhase } from '../magic-cover.ts'

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <main class="magic-page" data-state="idle" data-hat="waiting" data-prize="hidden" data-grab="none">
    <header class="magic-header"><p>VIBE CODING WORKSHOP <span>PLAY / 13</span></p><span>A LITTLE SLEIGHT OF HAND.</span></header>
    <section class="magic-title" aria-labelledby="magic-title"><p>THE EVERYDAY MAGIC CLUB</p><h1 id="magic-title">모자를 벗으면, <em>마법.</em><span aria-hidden="true">✧</span></h1><p>손끝으로 꺼내는, 뜻밖의 작은 기쁨.</p></section>
    <section class="magic-stage" aria-label="카메라로 즐기는 마술 모자">
      <video id="magic-video" autoplay muted playsinline aria-label="거울처럼 반전된 실시간 카메라 영상"></video>
      <div class="magic-stage-texture" aria-hidden="true"></div>
      <canvas id="magic-canvas" aria-label="얼굴을 따라 움직이는 마술사 모자. 엄지와 검지를 붙여 모자를 벗기고, 등장한 꽃이나 비둘기를 집어 보세요."></canvas>
      <div class="magic-stage-top"><span class="magic-camera-badge"><i></i><span id="magic-camera-label">CAMERA OFF</span></span><span id="magic-tracking">얼굴 · 손 인식 대기</span></div>
      <div class="magic-welcome" id="magic-welcome"><p>당신의 손끝에, 마술 하나.</p><button id="magic-start" type="button">카메라 켜고 시작하기 <span aria-hidden="true">↗</span></button><small>영상은 기기 안에서만 처리되며 저장·전송되지 않아요.</small></div>
      <div class="magic-live-hint" id="magic-live-hint" hidden><span aria-hidden="true">✧</span><span id="magic-hint">머리 위까지 보이도록 조금 뒤로 앉아 주세요.</span></div>
      <div class="magic-prize-tag" id="magic-prize-tag" hidden></div>
    </section>
    <div class="magic-controls"><p id="magic-status" role="status" aria-live="polite">카메라를 켜고, 나만의 작은 마술을 시작해 보세요.</p><div><label><input id="magic-markers" type="checkbox" checked> 손끝 표시</label><button id="magic-toggle" type="button" aria-pressed="false">카메라 켜기</button></div></div>
    <ol class="magic-steps" aria-label="마술 모자 사용 방법"><li data-step="1"><span>01</span><div><strong>모자를 써요</strong><p>얼굴을 비추면 머리 위에 사뿐.</p></div></li><li data-step="2"><span>02</span><div><strong>집어서 벗어요</strong><p>모자 근처에서 엄지와 검지를 붙여요.</p></div></li><li data-step="3"><span>03</span><div><strong>무엇이 나올까요?</strong><p>꽃 또는 비둘기, 반반의 작은 행운.</p></div></li><li data-step="4"><span>04</span><div><strong>마술을 이어가요</strong><p>꽃은 자유롭게, 비둘기는 1초 잡고 훨훨.</p></div></li></ol>
    <footer class="magic-footer"><span>다시 하고 싶다면? 손바닥으로 카메라를 잠깐 가렸다가 떼어 주세요.</span><span>MAKE A LITTLE MAGIC.</span></footer>
  </main>
`
const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!
const page = $('.magic-page'), start = $<HTMLButtonElement>('#magic-start'), toggle = $<HTMLButtonElement>('#magic-toggle')
let running = false, lastHint = ''

function update(world: MagicWorld, cover: CoverPhase) {
  page.dataset.cover = cover
  page.dataset.hat = world.hatMode; page.dataset.prize = world.prize.phase; page.dataset.kind = world.prize.kind
  page.dataset.grab = world.grab?.target ?? 'none'
  if (!running) return
  $('#magic-tracking').textContent = `${world.faceVisible ? '얼굴 인식 완료' : '얼굴 찾는 중'} · 손 ${world.hands.length} / 2`
  const prize = world.prize
  const hint = cover === 'covering' ? '손바닥으로 카메라 가운데를 잠깐 가려 주세요.'
    : cover === 'covered' ? '가려졌어요! 손바닥을 떼면 새로운 마술이 시작돼요.'
    : cover === 'uncovering' ? '손을 떼었어요. 새로운 마술을 준비하고 있어요…'
    : world.hatMode === 'waiting' ? '머리 위까지 보이도록 조금 뒤로 앉아 주세요.'
    : world.hatMode === 'worn' ? '모자 근처에서 엄지와 검지를 붙이고, 위나 옆으로 벗겨 보세요.'
    : world.hatMode === 'detached' ? '모자를 잡고 머리에서 조금 더 멀리 옮겨 주세요.'
    : prize.phase === 'waiting' ? '쉿, 모자 안에서 마법이 준비되고 있어요…'
    : prize.phase === 'emerging' ? '짜잔! 모자 속에서 작은 선물이 나와요.'
    : prize.phase === 'flying' ? '훨훨, 작은 친구에게 자유를 선물했어요!'
    : prize.phase === 'gone' ? '손바닥으로 카메라를 잠깐 가렸다가 떼면 새로운 마술이 시작돼요.'
    : world.grab?.target === 'prize' && prize.kind === 'dove' ? `조금만 더… ${Math.min(100, Math.floor(world.holdProgress * 100))}% · 1초 잡으면 훨훨!`
    : prize.kind === 'flower' ? '꽃을 PINCH로 집어 옮겨 보세요. 놓으면 그 자리에 머물러요.'
    : '비둘기를 PINCH로 1초 동안 잡으면 하늘로 날아가요.'
  $('#magic-hint').textContent = hint
  // Keep the live region quiet while the visible hold indicator counts up.
  const status = cover === 'idle' && world.grab?.target === 'prize' && prize.kind === 'dove' ? '비둘기를 잡고 있어요. 1초 동안 유지하면 날아가요.' : hint
  if (status !== lastHint) { lastHint = status; $('#magic-status').textContent = status }
  const tag = $('#magic-prize-tag')
  tag.hidden = cover !== 'idle' || prize.phase !== 'ready'
  tag.textContent = prize.kind === 'flower' ? '✿ FLOWER · 집어서 옮겨 보세요' : '◇ DOVE · 1초 잡으면 훨훨'
  const step = world.hatMode === 'waiting' ? 1 : world.hatMode !== 'removed' ? 2 : prize.phase === 'waiting' || prize.phase === 'emerging' ? 3 : 4
  document.querySelectorAll<HTMLElement>('.magic-steps li').forEach(item => { item.dataset.active = String(Number(item.dataset.step) === step) })
}

try {
  const magic = new MagicExperience($('#magic-video'), $('#magic-canvas'), {
    state(state, message) {
      running = state === 'running'; page.dataset.state = state; lastHint = ''
      $('#magic-status').textContent = message
      $('#magic-welcome').hidden = running; $('#magic-live-hint').hidden = !running
      $('#magic-camera-label').textContent = running ? 'CAMERA LIVE' : state === 'loading' ? 'CONNECTING' : 'CAMERA OFF'
      toggle.textContent = running ? '카메라 끄기' : state === 'loading' ? '시작 취소' : '카메라 켜기'
      toggle.setAttribute('aria-pressed', String(running)); start.disabled = state === 'loading'
      start.innerHTML = state === 'loading' ? '마술을 준비하는 중…' : state === 'error' ? '다시 시작하기 <span aria-hidden="true">↗</span>' : '카메라 켜고 시작하기 <span aria-hidden="true">↗</span>'
      if (!running) { $('#magic-prize-tag').hidden = true; $('#magic-tracking').textContent = '얼굴 · 손 인식 대기' }
    }, update,
  })
  start.addEventListener('click', () => void magic.toggle()); toggle.addEventListener('click', () => void magic.toggle())
  $('#magic-markers').addEventListener('change', event => magic.showMarkers((event.target as HTMLInputElement).checked))
  window.addEventListener('pagehide', () => magic.dispose(), { once: true })
  window.addEventListener('pageshow', event => { if (event.persisted) location.reload() })
} catch (error) {
  console.error('Magic graphics:', error)
  $('#magic-status').textContent = '그래픽을 준비하지 못했어요. 최신 브라우저로 다시 열어 주세요.'
  document.querySelectorAll<HTMLButtonElement | HTMLInputElement>('.magic-page button, .magic-page input').forEach(control => { control.disabled = true })
}
