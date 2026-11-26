import './claw.css'
import { ClawMachine } from '../claw-machine.ts'

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <main class="claw-page" data-phase="idle">
    <header class="claw-header"><span>VIBE CODING <span>PLAY / 07</span></span><span>A LITTLE ARCADE, A LITTLE JOY.</span></header>
    <div class="claw-layout">
      <section class="claw-experience" aria-labelledby="claw-title">
        <div class="claw-intro"><p>RUBY RABBIT CLUB / BLUE MOON EDITION</p><h1 id="claw-title">오늘의 토끼를 <em>뽑아요.</em></h1><p>루비와 블루가 가득 쌓인 작은 오락실. 어떤 친구를 만날까요?</p></div>
        <div id="claw-scene" aria-label="3차원 인형뽑기 기계. 드래그하면 다른 각도에서 볼 수 있습니다."></div>
        <div class="claw-view-hint"><span aria-hidden="true">⤧</span> 드래그해서 둘러보기 <i></i> 스크롤해서 가까이 보기</div>
        <div class="claw-loading" id="claw-loading" role="status">작은 오락실의 불을 켜고 있어요…</div>
      </section>
      <aside class="claw-panel" aria-label="인형뽑기 조작">
        <div class="claw-panel-heading"><span class="claw-live-dot"></span><span id="claw-phase-label">YOUR LITTLE MOMENT</span><span class="claw-machine-number">NO. 007</span></div>
        <div class="claw-score"><div><span>도전 횟수</span><strong id="claw-attempts">00</strong></div><i></i><div><span>데려온 친구</span><strong id="claw-wins">00</strong></div></div>
        <section class="claw-position"><div class="claw-section-label"><h2>집게 위치</h2><span>위에서 본 모습</span></div><svg id="claw-map" viewBox="0 0 200 148" role="img" aria-label="위에서 본 인형과 집게 위치"><rect x="12" y="10" width="176" height="125" rx="9" fill="#f2eee5" stroke="#ded7c8"/><path d="M56 10v125m44-125v125m44-125v125M12 52h176M12 94h176" stroke="#e8e1d5" stroke-dasharray="2 5"/><rect x="141" y="103" width="43" height="27" rx="4" fill="#c9d3bb"/><text x="162" y="121" text-anchor="middle" fill="#6e7e5e" font-size="8">출구</text><g id="claw-map-toys"></g><g id="claw-map-cursor" stroke="#a05d5e" stroke-width="1.8"><circle r="9" fill="#fff9ef" fill-opacity=".6"/><path d="M-14 0h8m12 0h8M0-14v8m0 12v8"/></g></svg><div class="claw-map-directions"><span>↑ 뒤쪽</span><span>앞쪽 ↓</span></div></section>
        <section class="claw-control-section"><div class="claw-section-label"><h2>살짝 움직여볼까요?</h2><span>방향키로 이동</span></div><div class="claw-dpad"><button type="button" data-move="ArrowUp" aria-label="집게 뒤로 이동">↑<span>뒤</span></button><button type="button" data-move="ArrowLeft" aria-label="집게 왼쪽 이동">←</button><span class="claw-dpad-center" aria-hidden="true">✥</span><button type="button" data-move="ArrowRight" aria-label="집게 오른쪽 이동">→</button><button type="button" data-move="ArrowDown" aria-label="집게 앞으로 이동">↓<span>앞</span></button></div><button type="button" id="claw-drop" class="claw-drop"><span id="claw-drop-text">이 친구, 뽑아볼래요</span><kbd>SPACE</kbd></button></section>
        <div class="claw-status" role="status" aria-live="polite"><span id="claw-status">방향키로 인형 위에 집게를 맞춰주세요.</span><small id="claw-status-detail">스페이스바를 누르면 집게가 내려가요.</small></div>
        <div class="claw-collection"><div class="claw-section-label"><h2>오늘의 작은 친구들</h2><span id="claw-remaining">48 FRIENDS</span></div><div class="claw-friends"><span><i style="--friend:#c8102e"></i>루비 · 늘어진 귀</span><span><i style="--friend:#69c9ef"></i>블루 · 문 토끼</span><span><i style="--friend:#ed8b98"></i>루비 · 하트</span><span><i style="--friend:#345968"></i>블루 · 장난꾸러기</span></div><p id="claw-collection-note">48마리의 토끼가 서로 기대어 쌓여 있어요. 위쪽 친구부터 노려보세요.</p><button type="button" class="claw-refill" id="claw-refill" hidden>새 친구들 채우기 ↻</button></div>
      </aside>
    </div>
    <div class="claw-prize-reveal" id="claw-prize-reveal" role="status" aria-live="polite" aria-atomic="true" hidden>
      <div class="claw-prize-content"><span class="claw-prize-eyebrow">YOU FOUND YOUR LITTLE TROUBLE!</span><div id="claw-prize-model" aria-hidden="true"></div><h2 id="claw-prize-name"></h2><p>새 친구를 만났어요!</p></div>
    </div>
    <footer class="claw-footer"><span>어쩌면, 이번엔 꼭 안아줄 수 있을 거예요.</span><span>A SMALL WIN IS STILL A WIN.</span></footer>
  </main>
`

try {
  new ClawMachine(document.querySelector<HTMLDivElement>('#claw-scene')!)
} catch (error) {
  console.error(error)
  document.querySelector<HTMLElement>('#claw-loading')!.textContent = '3D 화면을 시작하지 못했어요. 브라우저의 그래픽 가속을 켠 뒤 새로고침해주세요.'
  document.querySelectorAll<HTMLButtonElement>('.claw-panel button').forEach(button => { button.disabled = true })
}
