import './bubbles.css'
import { BubbleWrap } from '../bubble-wrap.ts'
import { PopSound } from '../pop-sound.ts'

const speakerOn = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/></svg>'
const speakerOff = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="m16 9 5 6m0-6-5 6"/></svg>'

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <main class="playground">
    <div id="sheet" class="sheet" role="group" aria-label="클릭하거나 드래그해서 터뜨리는 뽁뽁이"></div>
    <header class="header">
      <div class="title-card">
        <p class="eyebrow"><span class="brand-dot"></span> VIBE CODING <span class="edition">PLAY / 03</span></p>
        <h1>아무 생각 없이, <span>뽁.</span></h1>
        <p class="subtitle">손끝으로 비우는 작은 시간</p>
      </div>
      <div class="tools">
        <div class="pop-counter" aria-label="터뜨린 횟수"><span id="count">000</span><span>POPS</span></div>
        <button id="sound" class="sound-toggle" type="button" aria-label="터지는 소리" aria-pressed="true" title="소리 끄기">${speakerOn}</button>
      </div>
    </header>
    <footer class="hint">
      <span class="hint-action"><svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m6 3 9 8-5 1-3 5L6 3Z"/></svg> 클릭 · 터치 · 드래그</span>
      <span class="hint-divider"></span>
      <span class="hint-refill"><span class="refill-dot"></span>잠깐 쉬면 다시 빵빵해져요</span>
    </footer>
    <p class="sr-only" id="announcement" role="status" aria-live="polite"></p>
  </main>
`

const sound = new PopSound()
const soundButton = document.querySelector<HTMLButtonElement>('#sound')!
const counter = document.querySelector<HTMLElement>('#count')!
const announcement = document.querySelector<HTMLElement>('#announcement')!
let pops = 0
let announcementTimer = 0

new BubbleWrap(document.querySelector<HTMLDivElement>('#sheet')!, {
  onInteract: () => sound.unlock(),
  onPop: () => {
    pops++
    counter.textContent = String(pops).padStart(3, '0')
    sound.play()
    window.clearTimeout(announcementTimer)
    announcementTimer = window.setTimeout(() => {
      announcement.textContent = pops + '개의 뽁뽁이를 터뜨렸습니다.'
    }, 350)
  },
})

soundButton.addEventListener('click', () => {
  sound.enabled = !sound.enabled
  soundButton.setAttribute('aria-pressed', String(sound.enabled))
  soundButton.title = sound.enabled ? '소리 끄기' : '소리 켜기'
  soundButton.innerHTML = sound.enabled ? speakerOn : speakerOff
  if (sound.enabled) sound.unlock()
})
