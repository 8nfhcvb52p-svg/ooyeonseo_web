import './typing.css'
import { TypingRain } from '../typing-rain.ts'

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <main class="typing-playground" data-state="ready">
    <header class="typing-header"><span>VIBE CODING <span class="typing-edition">PLAY / 06</span></span><span>작은 움직임 실험실</span></header>
    <section class="typing-title" aria-labelledby="typing-title">
      <p>EVERY KEY IS A LITTLE RAIN.</p>
      <h1 id="typing-title">조심해, <span>알파벳 소나기!</span></h1>
      <p class="typing-subtitle">희미하게 나타난 단어를 그대로 입력해보세요.<br>완성하는 순간, 글자가 하나씩 하늘에서 우수수.</p>
    </section>
    <canvas id="typing-canvas" role="img" aria-label="중앙에 나타난 단어를 완성하면 영문은 알파벳별로, 한글은 자음과 모음별로 나뉘어 각각 회전하며 떨어집니다. 캐릭터는 자동으로 피하며, 글자에 맞으면 게임이 종료됩니다."></canvas>
    <aside class="typing-stats" aria-label="게임 기록">
      <div><span>떨어뜨린 글자</span><strong id="typing-total">000</strong></div>
      <i aria-hidden="true"></i>
      <div><span>피한 글자</span><strong id="typing-dodged">000</strong></div>
      <i aria-hidden="true"></i>
      <div><span>버틴 시간</span><strong><span id="typing-time">0.0</span><small>초</small></strong></div>
    </aside>
    <label class="typing-prompt" for="typing-input">
      <span class="typing-language" id="typing-language">ENGLISH</span>
      <span class="typing-word" id="typing-word"></span>
      <span class="typing-prompt-hint">보이는 단어를 입력하세요 <i></i> Enter 없이 바로 떨어져요</span>
    </label>
    <div class="typing-whisper" id="typing-whisper" aria-hidden="true">위를 잘 보고 있어요…</div>
    <div class="typing-controls">
      <p class="typing-status" id="typing-status" role="status" aria-live="polite">가운데 단어를 입력하면 시작해요.</p>
      <label class="typing-input-wrap"><span aria-hidden="true">⌨</span><input id="typing-input" type="text" inputmode="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="가운데 표시된 단어 입력" aria-describedby="typing-status" placeholder="가운데 단어를 그대로 입력해주세요" /></label>
    </div>
    <section class="typing-end" id="typing-end" role="dialog" aria-modal="true" aria-labelledby="typing-end-title" aria-describedby="typing-result" hidden>
      <div class="typing-end-card">
        <span class="typing-end-icon" aria-hidden="true">앗!</span>
        <p class="typing-end-eyebrow">A LITTLE TOO MUCH RAIN.</p>
        <h2 id="typing-end-title">이번 소나기는 조금 셌네요.</h2>
        <p id="typing-result"></p>
        <button type="button" id="typing-restart"><span aria-hidden="true">↻</span> 다시 시작하기</button>
        <span class="typing-end-note">다시, 한 글자부터 천천히.</span>
      </div>
    </section>
    <footer class="typing-footer"><span><kbd>한</kbd> / <kbd>EN</kbd> 단어에 맞춰 한/영을 전환해주세요</span><span>캐릭터는 스스로 피해요 <i></i> 빠르게 칠수록 어려워져요</span><span>TYPE A WORD. MAKE IT RAIN.</span></footer>
  </main>
`

new TypingRain(document.querySelector<HTMLCanvasElement>('#typing-canvas')!)
