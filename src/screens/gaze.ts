import './gaze.css'
import { rainbowCharacter } from '../rainbow-character.ts'
import { GazeOrb } from '../gaze-orb.ts'

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <main class="gaze-playground" data-winking="none" data-expression="smile">
    <header class="gaze-header"><span>VIBE CODING <span>PLAY / 05</span></span><span>시선이 머무는 작은 세상</span></header>
    <section class="gaze-title" aria-labelledby="gaze-title">
      <p>A LITTLE LOOK. A LITTLE WINK.</p>
      <h1 id="gaze-title">눈이 마주치면, <span>윙크.</span></h1>
      <p class="gaze-description">어디를 가든, 너를 보고 있어.</p>
    </section>
    <div class="orb-shadow" aria-hidden="true"></div>
    <button class="gaze-orb" id="gaze-orb" type="button" aria-label="무지개 헤어 구와 눈맞춤하기. 기본 표정을 유지하며 마우스를 따라 시선이 움직이고, 클릭할 때만 윙크합니다. 방향키로 시선을 움직이고 스페이스나 엔터로 윙크할 수 있습니다.">
      <span class="orb-inner"><span class="orb-character">${rainbowCharacter('gaze')}</span></span>
      <span class="orb-sheen" aria-hidden="true"></span>
      <span class="orb-edge" aria-hidden="true"></span>
    </button>
    <div class="gaze-status"><span></span><span id="gaze-status" role="status" aria-live="polite">마우스를 움직여 눈을 맞춰보세요</span></div>
    <footer class="gaze-footer">
      <span class="gaze-count"><strong id="wink-count">000</strong> 번의 윙크</span>
      <span class="gaze-hint"><span aria-hidden="true">↖</span> 마우스를 따라 사르르 <i></i> 클릭하면 찡긋</span>
      <span class="gaze-footer-note">ALL EYES ON YOU.</span>
    </footer>
  </main>
`

new GazeOrb(document.querySelector<HTMLElement>('.gaze-playground')!, document.querySelector<HTMLButtonElement>('#gaze-orb')!)
