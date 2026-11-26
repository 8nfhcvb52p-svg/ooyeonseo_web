import './fireworks.css'
import { NightSky } from '../fireworks.ts'

const spark = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m12 2 2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2L12 2Z" stroke="currentColor" stroke-linejoin="round"/></svg>'

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <main class="night" aria-label="인터랙티브 폭죽 밤하늘">
    <canvas id="sky" aria-hidden="true"></canvas>
    <div class="moon" aria-hidden="true"></div>
    <div class="cloud cloud--one" aria-hidden="true"></div>
    <div class="cloud cloud--two" aria-hidden="true"></div>
    <header class="masthead">
      <div class="wordmark">${spark}<span>VIBE CODING<span class="wordmark-sub">A LITTLE MAGIC, BY YOU.</span></span></div>
      <span class="night-label"><span></span>오늘 밤, 나만의 불꽃놀이</span>
    </header>
    <section class="sky-title" aria-labelledby="title">
      <p class="night-eyebrow">MAKE A WISH. LIGHT THE SKY.</p>
      <h1 id="title">
        <span class="sr-only">바이브코딩워크숍</span>
        <svg class="cloud-title" viewBox="0 0 1120 200" aria-hidden="true">
          <defs>
            <filter id="cloud-soft" x="-20%" y="-90%" width="140%" height="280%">
              <feTurbulence type="fractalNoise" baseFrequency=".014 .045" numOctaves="3" seed="12" result="noise"/>
              <feDisplacementMap in="SourceGraphic" in2="noise" scale="17" xChannelSelector="R" yChannelSelector="G"/>
              <feGaussianBlur stdDeviation="2.4"/>
            </filter>
            <filter id="cloud-halo" x="-25%" y="-100%" width="150%" height="300%"><feGaussianBlur stdDeviation="13"/></filter>
            <linearGradient id="cloud-light" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1f3fa"/><stop offset="1" stop-color="#9faecc"/></linearGradient>
          </defs>
          <text x="560" y="137" text-anchor="middle" class="cloud-letter cloud-letter--halo" filter="url(#cloud-halo)">바이브코딩워크숍</text>
          <text x="560" y="137" text-anchor="middle" class="cloud-letter" filter="url(#cloud-soft)">바이브코딩워크숍</text>
        </svg>
      </h1>
      <p class="night-subtitle">작은 손끝에서 시작되는, 가장 빛나는 순간.</p>
    </section>
    <div class="invitation" aria-hidden="true"><span class="invitation-orbit">${spark}</span><span>어디든 눌러, 밤하늘을 물들여 보세요</span></div>
    <canvas id="fireworks" role="img" aria-label="클릭하거나 터치하면 폭죽이 터집니다. 길게 누르면 더 커지고, 드래그 후 놓으면 경로를 따라 터집니다. 키보드로는 이 영역에 초점을 맞추고 스페이스 또는 엔터를 누르세요." tabindex="0"></canvas>
    <canvas id="gestures" aria-hidden="true"></canvas>
    <footer class="night-footer">
      <div class="bloom-count"><span id="count">000</span><span>밤하늘에 피운 불꽃</span></div>
      <div class="instructions" aria-label="사용 방법">
        <span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 3 10 10-6 1-3 6-1-17Z"/></svg><span>클릭<span class="instruction-detail">하면 반짝</span></span></span><i></i>
        <span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/></svg><span>길게<span class="instruction-detail"> 누르면 더 크게</span></span></span><i></i>
        <span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17c3-14 7 6 11-5s6-4 7-6M17 5l4 1-1 4"/></svg><span>드래그<span class="instruction-detail">하면 이어서</span></span></span>
      </div>
      <span class="footer-note">THE NIGHT IS YOUR CANVAS ${spark}</span>
    </footer>
    <p class="sr-only" id="announcement" role="status" aria-live="polite"></p>
  </main>
`

new NightSky(
  document.querySelector<HTMLCanvasElement>('#sky')!,
  document.querySelector<HTMLCanvasElement>('#fireworks')!,
  document.querySelector<HTMLCanvasElement>('#gestures')!,
)
