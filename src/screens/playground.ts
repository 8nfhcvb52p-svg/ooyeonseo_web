import './playground.css'
import { Playground } from '../playground.ts'
import { installDialogFallback } from '../dialog-fallback.ts'
import { RIDES, RIDE_IDS } from '../playground-shared.ts'

const icons = {
  swing: '<path d="m5 29 6-23h18l6 23M9 6h22M17 7v15m6-15v15m-8 0h10v4H15z"/>',
  seesaw: '<path d="m4 15 32 9M15 31l5-12 5 12H15ZM5 13v-4m29 13v-4"/>',
  slide: '<path d="M5 32V12h12c0 12 9 18 18 18v3c-12 0-22-8-22-17M5 19h8m-8 6h8M3 12V7h16v5"/>',
  spinner: '<ellipse cx="20" cy="28" rx="15" ry="5"/><path d="M20 9v20M8 25V15h24v10M8 15l12-6 12 6M7 35l-3-3m29 3 3-3"/>',
  jungle: '<path d="M5 33V12l10-7h20v21l-10 7H5V12h20v21M25 12l10-7M5 22h20l10-7M15 5v21m0 0H35m-20 0L5 33M15 12v21"/>',
  spring: '<path d="M10 25h17l3-14 5 4-4 4M11 25l-2-9 5-3 9 5h6M28 11l-1-5 5 3M15 25l-3 4 12 2-12 3 12 2M8 37h21"/>',
}
const descriptions = { swing: '하늘에 조금 더 가까이', seesaw: '내가 올라가면, 네가 내려와', slide: '두근두근, 슈웅!', spinner: '빙글빙글, 손잡이 꽉!', jungle: '한 칸, 한 칸! 높이 올라가요', spring: '나란히 앉아 흔들흔들!' }
document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <main class="park-page">
    <header class="park-header"><div><p class="park-eyebrow">VIBE CODING WORKSHOP <span>PLAY / 09</span></p><h1>놀이터<span class="park-flower" aria-hidden="true">✳</span></h1><p class="park-subtitle">우연히 만난 우리, 같이 놀아요.</p></div><div class="park-header-right"><span class="park-connection" id="park-connection" role="status"><i></i>입장 준비 중</span><button class="park-share" id="park-share" type="button">친구 초대하기 <span aria-hidden="true">↗</span></button></div></header>
    <div class="park-layout">
      <section class="park-world" aria-label="함께 노는 3D 놀이터">
        <div id="park-scene" aria-label="3D 놀이터. 방향키 또는 조이스틱으로 이동하고 놀이기구 가까이에서 탑승하세요."></div>
        <div class="park-world-top"><span class="park-location"><i></i>우리 동네 작은 공원</span><span class="park-weather" aria-label="맑은 날">☀ <span>언제나 놀기 좋은 날</span></span></div>
        <div id="park-labels" aria-hidden="true"></div>
        <div class="park-camera"><button type="button" id="park-camera" title="내 캐릭터 / 전체 보기" aria-label="내 캐릭터 가까이 보기">⌖</button><button type="button" id="park-zoom-in" aria-label="확대">+</button><button type="button" id="park-zoom-out" aria-label="축소">−</button></div>
        <div class="park-scene-hint"><span>드래그로 둘러보기</span><i></i><span>스크롤·두 손가락으로 확대</span></div>
        <div class="park-joystick" id="park-joystick" role="group" aria-label="터치 이동 조이스틱"><span class="park-joystick-arrows" aria-hidden="true">↑<br>← &nbsp; →<br>↓</span><span id="park-stick" aria-hidden="true"></span></div>
        <div class="park-boarding" id="park-boarding" hidden><div role="status" aria-live="polite"><strong id="park-boarding-name"></strong><span id="park-boarding-seats"></span></div><button type="button" id="park-board-nearby"><span id="park-boarding-text">탑승하기</span><kbd>SPACE</kbd></button></div>
        <div class="park-ride-controls" id="park-ride-controls" hidden><span id="park-riding-name"></span><div class="park-balance" id="park-balance" hidden><label for="park-balance-meter">버티는 힘</label><meter id="park-balance-meter" min="0" max="1" value="1"></meter></div><div><button type="button" id="park-action">발 구르기</button><button type="button" id="park-leave">내리기</button></div><small id="park-action-tip">버튼 또는 스페이스바를 길게 누르세요.</small></div>
        <div class="park-toast" id="park-toast" role="status" aria-live="polite" hidden></div>
        <div class="park-loading" id="park-loading" role="status">놀이터를 준비하고 있어요…</div>
      </section>
      <aside class="park-panel" aria-label="놀이터 안내와 탑승">
        <div class="park-panel-top"><span>LET’S PLAY TOGETHER</span><span class="park-panel-no">NO. 009</span></div>
        <div class="park-presence"><span class="park-presence-icon" aria-hidden="true">☺</span><div><span>지금 놀이터에는</span><p><strong id="park-count">0</strong>명의 친구</p></div><span class="park-live">LIVE</span></div>
        <div class="park-friends" id="park-friends" aria-label="접속한 친구 목록"><span>첫 번째 친구를 기다려요.</span></div>
        <div class="park-section-title"><h2>오늘은 뭐 하고 놀까?</h2><span>가까이 가서 탑승해요</span></div>
        <div class="park-rides">${RIDE_IDS.map(id => `<article class="park-ride-card" data-ride="${id}" style="--ride-color:${RIDES[id].color}"><div class="park-ride-icon" aria-hidden="true"><svg viewBox="0 0 40 40" fill="none">${icons[id]}</svg></div><div class="park-ride-copy"><div><h3>${RIDES[id].name}</h3><span id="park-occupancy-${id}">0 / ${RIDES[id].seats}</span></div><p>${descriptions[id]}</p><button type="button" data-board="${id}" disabled>입장 후 탑승하기 <span aria-hidden="true">↗</span></button></div></article>`).join('')}</div>
        <div class="park-guide"><span class="park-guide-icon" aria-hidden="true">✥</span><p><strong>작은 놀이터 이용 안내</strong><br><kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd> 또는 WASD로 이동<br>터치 기기는 왼쪽 아래 조이스틱을 움직여요.<br>가까이 가면 <b>탑승하기</b> 버튼이 나타나요.<br>버튼 또는 <kbd>SPACE</kbd>로 탑승해요.</p></div>
      </aside>
    </div>
    <footer class="park-footer"><span>함께라서 더 즐거운, 우리의 작은 놀이터.</span><span>A LITTLE WORLD, A LOT OF FRIENDS.</span></footer>
  </main>
  <dialog class="park-entry" id="park-entry" aria-labelledby="park-entry-title"><form id="park-entry-form"><span class="park-entry-flower" aria-hidden="true">✳</span><p class="park-eyebrow">WELCOME TO OUR LITTLE WORLD</p><h2 id="park-entry-title">같이 놀러 갈까요?</h2><p>오늘은 어떤 이름으로 만날까요?<br>귀여운 옷차림의 새 친구가 기다리고 있어요.</p><label for="park-nickname">나의 닉네임</label><input id="park-nickname" name="nickname" maxlength="12" placeholder="예: 구름이" required autocomplete="off" spellcheck="false" aria-describedby="park-entry-note"><button type="submit" id="park-enter">놀이터 입장하기 <span aria-hidden="true">↗</span></button><small id="park-entry-note">같은 Wi-Fi · 같은 주소로 접속하면 함께 놀 수 있어요.</small><span class="park-entry-error" id="park-entry-error" role="status"></span></form></dialog>
  <dialog class="park-invite" id="park-invite" aria-labelledby="park-invite-title"><button type="button" class="park-dialog-close" id="park-invite-close" aria-label="초대 창 닫기">×</button><p class="park-eyebrow">BRING A LITTLE FRIEND</p><h2 id="park-invite-title">친구도 같이 놀아요.</h2><p>같은 Wi-Fi에 연결한 친구에게<br>아래 주소를 보내주세요.</p><label for="park-invite-url">놀이터 주소</label><input id="park-invite-url" readonly><button type="button" id="park-copy">주소 복사하기 ↗</button><small id="park-invite-note">호스트의 서버가 켜져 있으면 함께 입장할 수 있어요.</small></dialog>
`

document.querySelectorAll<HTMLDialogElement>('dialog').forEach(installDialogFallback)

try {
  new Playground()
} catch (error) {
  console.error(error)
  document.querySelector<HTMLElement>('#park-loading')!.textContent = '3D 화면을 열 수 없어요. 브라우저의 그래픽 가속을 켠 뒤 새로고침해주세요.'
}
