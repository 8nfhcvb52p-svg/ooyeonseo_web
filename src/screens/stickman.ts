import './stickman.css'
import { Stickman } from '../stickman.ts'

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <main class="stick-playground" data-state="standing">
    <header class="stick-header"><span>VIBE CODING <span class="stick-edition">PLAY / 04</span></span><span>작은 움직임 실험실</span></header>
    <section class="stick-title" aria-labelledby="stick-title">
      <p>PUSH A LITTLE. GET UP AGAIN.</p>
      <h1 id="stick-title">넘어져도, 다시 <span>벌떡.</span></h1>
      <p class="stick-subtitle">마우스로 졸라맨을 툭, 밀어보세요.</p>
    </section>
    <canvas id="stick-canvas" tabindex="0" role="img" aria-label="마우스를 졸라맨 쪽으로 움직여 밀어보세요. 터치로도 밀 수 있습니다. 키보드로는 이 영역에 초점을 맞추고 방향키 또는 스페이스를 누르세요."></canvas>
    <div class="stick-status"><span class="stick-status-dot"></span><span id="stick-status" role="status" aria-live="polite">준비됐어요. 툭, 밀어보세요.</span></div>
    <footer class="stick-footer">
      <span class="stick-total"><strong id="stick-count">000</strong> 번의 우당탕</span>
      <span class="stick-hint"><span aria-hidden="true">↖</span> 누르지 않고 스쳐도 반응해요 <i></i> 터치로도 밀어보세요</span>
      <span class="stick-footer-note">DOWN, BUT NEVER OUT.</span>
    </footer>
  </main>
`

new Stickman(document.querySelector<HTMLCanvasElement>('#stick-canvas')!)
