import './marionette.css'
import { MarionetteExperience } from '../marionette.ts'
import type { Costume } from '../marionette-renderer.ts'

const icons = {
  camera: '<rect x="3" y="6" width="13" height="12" rx="3"/><path d="m16 10 5-3v10l-5-3"/>',
  hand: '<path d="M8 12V6a2 2 0 0 1 4 0v5-7a2 2 0 0 1 4 0v8-5a2 2 0 0 1 4 0v9c0 4-3 6-7 6-3 0-5-2-7-5l-3-5a2 2 0 0 1 3-2l2 2Z"/>',
  reset: '<path d="M4 10a8 8 0 1 1 1 8M4 4v6h6"/>',
  expand: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
  arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
}
const icon = (name: keyof typeof icons) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
<main class="marionette-page" data-state="idle" data-mode="demo" data-tracked="false">
  <header class="mar-header"><a href="./" class="mar-brand"><span class="mar-brand-mark" aria-hidden="true">✳</span><span>THE LITTLE<br>MARIONETTE THEATRE</span></a><span class="mar-edition">작은 움직임이, 이야기가 되는 곳 <i>EST. 2026</i></span><a href="./" class="mar-back">모든 놀이터 <span aria-hidden="true">↗</span></a></header>
  <section class="mar-intro" aria-labelledby="mar-title"><p class="mar-eyebrow"><span></span> AN INTERACTIVE PUPPET EXPERIENCE</p><h1 id="mar-title">손끝에서 시작되는, <em>작은 극장.</em></h1><p>당신의 손이 지휘하고, 나무 인형이 춤을 춰요.<br class="mar-mobile-break"> 세상에 하나뿐인 공연을 시작해 보세요.</p><span class="mar-intro-star" aria-hidden="true">✧</span></section>
  <div class="mar-layout">
    <section class="mar-stage" id="mar-stage" aria-label="마리오네트 공연 무대">
      <video id="mar-video" autoplay muted playsinline aria-label="전체 카메라 영상, 좌우 반전"></video>
      <div class="mar-stage-top"><span><i></i> <span id="mar-stage-label">작은 리허설 중</span></span><span class="mar-camera-status"><i></i><span id="mar-camera-label">CAMERA OFF</span></span></div>
      <div class="mar-arch" aria-hidden="true"></div><div class="mar-curtain mar-curtain-left" aria-hidden="true"></div><div class="mar-curtain mar-curtain-right" aria-hidden="true"></div>
      <div class="mar-stage-name" aria-hidden="true">LE PETIT THÉÂTRE<span>✧</span></div>
      <canvas id="mar-canvas" tabindex="0" aria-label="마리오네트 인형. 마우스 체험 모드에서는 드래그 또는 방향키로 이동하고 스페이스바로 팔을 들어요."></canvas>
      <div class="mar-floor" aria-hidden="true"></div>
      <div id="mar-camera-empty" class="mar-camera-prompt" hidden>${icon('hand')}<strong>양손을 화면 위쪽에 보여 주세요</strong><span>손마다 한 명씩, 작은 인형이 매달려요.</span></div>
      <div class="mar-stage-bottom"><span id="mar-stage-hint">카메라를 켜면, 당신이 인형사가 돼요.</span><div><button id="mar-stage-camera" class="mar-stage-camera" type="button">${icon('camera')}<span>카메라 켜기</span></button><button id="mar-reset" class="mar-icon-button" type="button" aria-label="인형 자세 초기화" title="인형 자세 초기화">${icon('reset')}</button><button id="mar-fullscreen" class="mar-icon-button" type="button" aria-label="무대 전체 화면" title="무대 전체 화면">${icon('expand')}</button></div></div>
      <span class="mar-stage-plaque" aria-hidden="true">THE STAGE IS YOURS</span>
    </section>
    <aside class="mar-panel" aria-label="마리오네트 조작 패널">
      <div class="mar-panel-about"><div class="mar-panel-heading"><span>THE PUPPETEER</span><span>✳</span></div>
      <h2>오늘의 인형사는, 당신.</h2><p class="mar-panel-description">양손 아래, 두 인형과 함께 공연해요.</p></div>
      <div class="mar-panel-controls">

      <button class="mar-camera-button" id="mar-camera-toggle" type="button" aria-pressed="false">${icon('camera')}<span>카메라 켜고 시작하기</span>${icon('arrow')}</button>
      <p class="mar-privacy">영상은 기기 안에서만 처리돼요. 저장·전송하지 않아요.</p>
      <p class="mar-status" id="mar-status" role="status" aria-live="polite">카메라 없이도 아래에서 체험할 수 있어요.</p>
      <div class="mar-mode-switch" role="group" aria-label="카메라 없이 체험"><button type="button" data-mode="demo" aria-pressed="true">자동 공연</button><button type="button" data-mode="pointer" aria-pressed="false">마우스 · 터치 체험</button></div>
      </div><div class="mar-panel-options"><div class="mar-settings"><div class="mar-setting-row"><span>인형의 옷</span><div class="mar-swatches" role="group" aria-label="인형 의상 색상"><button type="button" data-costume="ruby" aria-label="버건디 의상" aria-pressed="true"></button><button type="button" data-costume="sage" aria-label="세이지 의상" aria-pressed="false"></button><button type="button" data-costume="blue" aria-label="블루 의상" aria-pressed="false"></button></div></div><div class="mar-setting-row"><label for="mar-sensitivity">움직임 감도</label><div class="mar-range"><input id="mar-sensitivity" type="range" min="50" max="160" value="100"><output id="mar-sensitivity-value" for="mar-sensitivity">1.0×</output></div></div><div class="mar-setting-row"><label for="mar-strings">인형의 실 보이기</label><input id="mar-strings" class="mar-switch" type="checkbox" role="switch" checked></div></div>
      <div class="mar-tracking"><i></i><span id="mar-tracking-label">손 인식 대기 중</span><span id="mar-tracking-count">0 / 2</span></div></div>
    </aside>
  </div>
  <section class="mar-guide" aria-labelledby="mar-guide-title"><div class="mar-guide-intro"><p class="mar-eyebrow">A SMALL GUIDE</p><h2 id="mar-guide-title">인형사로의 첫걸음</h2><span>잘하지 않아도 괜찮아요. 움직이는 대로, 춤이 돼요.</span></div><ol><li><span>01</span><div><h3>손바닥을 보여 주세요</h3><p>카메라 위쪽에 양손이 모두 보이도록.<br>밝은 곳에서 조금 더 잘 보여요.</p></div></li><li><span>02</span><div><h3>손을 살랑살랑 움직여요</h3><p>위아래, 왼쪽 오른쪽으로.<br>양손 아래 인형들이 각각 따라 움직여요.</p></div></li><li><span>03</span><div><h3>손가락으로 춤을 만들어요</h3><p>검지·새끼는 팔, 중지·약지는 다리.<br>손가락을 굽히면 실이 당겨져요.</p></div></li></ol></section>
  <footer class="mar-footer"><span>MADE FOR YOUR MOMENT OF PLAY.</span><span>손끝에 담긴 작은 상상력 <i>✧</i></span><span>VIBE CODING WORKSHOP · 14</span></footer>
</main>`

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id)! as T
const page = document.querySelector<HTMLElement>('.marionette-page')!
const camera = $<HTMLButtonElement>('mar-camera-toggle')
const modes = document.querySelectorAll<HTMLButtonElement>('button[data-mode]')
const updateMode = (mode: string) => { page.dataset.mode = mode; modes.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === mode))) }
const experience = new MarionetteExperience($('mar-video'), $('mar-canvas'), {
  state(state, message) {
    page.dataset.state = state; $('mar-status').textContent = message
    camera.querySelector('span')!.textContent = state === 'loading' ? '준비 중 · 눌러서 취소' : state === 'running' ? '카메라 끄기' : state === 'error' ? '카메라 다시 켜기' : '카메라 켜고 시작하기'
    camera.setAttribute('aria-pressed', String(state === 'running'))
    $('mar-stage-camera').querySelector('span')!.textContent = state === 'running' ? '카메라 종료' : state === 'loading' ? '시작 취소' : '카메라 켜기'
    $('mar-camera-label').textContent = state === 'running' ? 'CAMERA LIVE' : state === 'loading' ? 'CONNECTING' : 'CAMERA OFF'
    $('mar-camera-empty').hidden = state !== 'running'
    updateMode(state === 'running' ? 'camera' : 'demo')
    if (state === 'running') requestAnimationFrame(() => $('mar-stage').scrollIntoView({ block: 'start' }))
    $('mar-stage-hint').textContent = state === 'running' ? '양손을 위쪽에 들고, 손가락을 굽혀 인형을 움직여 보세요.' : '카메라를 켜면, 당신이 인형사가 돼요.'
  },
  tracking(count) {
    const visible = count > 0
    page.dataset.tracked = String(visible)
    page.dataset.hands = String(count)
    $('mar-camera-empty').hidden = page.dataset.state !== 'running' || visible
    $('mar-tracking-label').textContent = visible ? `${count}개의 손 아래에서 춤추고 있어요` : page.dataset.state === 'running' ? '카메라에 손을 보여 주세요' : '손 인식 대기 중'
    $('mar-tracking-count').textContent = `${count} / 2`
    $('mar-stage-label').textContent = visible ? '당신의 공연이 시작됐어요' : experience.mode === 'pointer' ? '당신만의 리허설' : experience.mode === 'camera' ? '인형사를 기다리는 중' : '작은 리허설 중'
  },
})
camera.addEventListener('click', () => void experience.toggleCamera())
$('mar-stage-camera').addEventListener('click', () => void experience.toggleCamera())
modes.forEach(button => button.addEventListener('click', () => {
  const mode = button.dataset.mode as 'demo' | 'pointer'; experience.setMode(mode); updateMode(mode)
  $('mar-stage-hint').textContent = mode === 'pointer' ? '무대 위를 움직이거나 드래그해 보세요. 방향키 · 스페이스도 가능해요.' : '카메라를 켜면, 당신이 인형사가 돼요.'
  $('mar-status').textContent = mode === 'pointer' ? '무대를 터치하거나 마우스를 움직여 인형과 놀아 보세요.' : '인형이 작은 춤을 연습하고 있어요.'
}))
document.querySelectorAll<HTMLButtonElement>('[data-costume]').forEach(button => button.addEventListener('click', () => {
  experience.renderer.costume = button.dataset.costume as Costume
  document.querySelectorAll('[data-costume]').forEach(item => item.setAttribute('aria-pressed', String(item === button)))
}))
$('mar-sensitivity').addEventListener('input', event => { experience.sensitivity = Number((event.target as HTMLInputElement).value) / 100; $('mar-sensitivity-value').textContent = experience.sensitivity.toFixed(1) + '×' })
$('mar-strings').addEventListener('change', event => { experience.renderer.strings = (event.target as HTMLInputElement).checked })
$('mar-reset').addEventListener('click', () => { experience.reset(); $('mar-status').textContent = '인형의 자세를 정돈했어요. 새로운 춤을 만들어 보세요.' })
$('mar-fullscreen').addEventListener('click', async () => {
  try { if (document.fullscreenElement) await document.exitFullscreen(); else if ($('mar-stage').requestFullscreen) await $('mar-stage').requestFullscreen(); else throw new Error('unsupported') }
  catch { $('mar-status').textContent = '이 브라우저에서는 전체 화면을 지원하지 않아요.' }
})
document.addEventListener('fullscreenchange', () => $('mar-fullscreen').setAttribute('aria-label', document.fullscreenElement ? '전체 화면 나가기' : '무대 전체 화면'))
window.addEventListener('pagehide', () => experience.dispose(), { once: true })
window.addEventListener('pageshow', event => { if (event.persisted) location.reload() })
