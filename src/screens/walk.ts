import './walk.css'
import { walkingDog } from '../walking-dog.ts'
import { RainbowWalk } from '../rainbow-walk.ts'

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <main class="walk-playground" id="walk-stage" data-state="waiting" data-jumping="false" tabindex="0" aria-label="무지개 강아지와 산책하기. 마우스를 움직이면 따라오고, 멈추면 머리카락이 커지며 화를 냅니다. 클릭하거나 터치하면 제자리에서 한 번 점프합니다. 방향키로 이동하고 스페이스나 엔터로 점프할 수 있습니다.">
    <header class="walk-header"><span>VIBE CODING <span>PLAY / 06</span></span><span>멈추지 않는 작은 산책</span></header>
    <section class="walk-title" aria-labelledby="walk-title">
      <p>KEEP MOVING. KEEP ME HAPPY.</p>
      <h1 id="walk-title">같이 놀자, <span>계속 놀자!</span></h1>
      <p class="walk-description">마우스를 움직이면 쪼르르, 클릭하면 제자리에서 폴짝!</p>
    </section>
    <div id="walk-target" class="walk-target" aria-hidden="true"><span></span></div>
    <div id="walk-pet" class="walk-pet" aria-hidden="true">
      <span class="walk-shadow"></span>
      <div class="walk-facing"><div class="walk-motion">${walkingDog('walk')}</div></div>
    </div>
    <div class="walk-status"><span class="walk-status-dot"></span><span id="walk-status" role="status" aria-live="polite">어디로 갈까요? 마우스를 움직여보세요.</span></div>
    <footer class="walk-footer"><span>RAINBOW WALK</span><span>움직이면 쪼르르 <i></i> 멈추면 씩씩 <i></i> 다시 움직이면 싱글벙글</span><span>JUST ONE MORE LAP.</span></footer>
  </main>
`

new RainbowWalk(document.querySelector<HTMLElement>('#walk-stage')!, document.querySelector<HTMLElement>('#walk-pet')!)
