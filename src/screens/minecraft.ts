import './minecraft.css'
import { MinecraftExperience } from '../minecraft.ts'
import { installDialogFallback } from '../dialog-fallback.ts'

const assets = import.meta.env.BASE_URL + 'minecraft/'
const sprite = (name: string, extra = '') => `<img src="${assets}textures/gui/sprites/hud/${name}.png" alt="" draggable="false" ${extra}>`
const sword = `<img src="${assets}textures/item/diamond_sword.png" alt="다이아몬드 검" draggable="false">`
const slots = (interactive: boolean) => Array.from({ length: 9 }, (_, i) => interactive && i === 0 ? `<button class="mc-slot selected" type="button" aria-label="슬롯 1: 다이아몬드 검 선택됨" aria-pressed="true">${sword}<span class="mc-durability"></span></button>` : `<span class="mc-slot" aria-label="빈 슬롯 ${i + 1}"></span>`).join('')

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <main class="mc-page" data-state="idle" data-ready="false" data-target="false" data-hurt="false" data-swing="false" data-attacks="0" data-hits="0" data-health="20" data-life="alive" data-cracks="-1">
    <header class="mc-header"><span>VIBE CODING WORKSHOP <b>PLAY / 16</b></span><a href="./">모음집으로 돌아가기 ↗</a></header>
    <section class="mc-title"><div><p>YOUR WORLD. ONE DIAMOND SWORD.</p><h1>MineCraft<span>CAMERA EDITION</span></h1></div><p>익숙한 세상에, 새로운 모험 하나.</p></section>
    <section class="mc-stage" tabindex="0" aria-label="MineCraft 카메라 체험. 클릭·터치 또는 스페이스로 검을 휘두르세요. 중앙 조준점이 사람 위에 있으면 사람이 빨간색으로 깜박입니다.">
      <video id="mc-video" autoplay muted playsinline aria-hidden="true"></video>
      <canvas id="mc-damage" aria-label="인식된 사람의 피격·균열·사라짐 효과"></canvas>
      <canvas id="mc-sword" aria-label="오른손에 든 입체 다이아몬드 검"></canvas>
      <div class="mc-stage-top"><span class="mc-live"><i></i><span id="mc-camera-label">CAMERA OFF</span></span><span id="mc-tracking">사람 인식 대기</span></div>
      <div class="mc-crosshair" aria-hidden="true">${sprite('crosshair')}</div>
      <div class="mc-hud" aria-label="플레이어 상태와 9칸 인벤토리">
        <div class="mc-armor">${sprite('armor_full').repeat(10)}</div>
        <div class="mc-vitals"><div class="mc-hearts" aria-label="대상 체력 20 / 20">${sprite('heart/full').repeat(10)}</div><div class="mc-food" aria-label="허기 20">${sprite('food_full').repeat(10)}</div></div>
        <div class="mc-xp">${sprite('experience_bar_background')}<div>${sprite('experience_bar_progress')}</div></div>
        <div class="mc-hotbar" aria-label="선택된 무기: 다이아몬드 검">${sprite('hotbar', 'class="mc-bar-background"')}${slots(true)}${sprite('hotbar_selection', 'class="mc-selection"')}</div>
      </div>
      <div class="mc-item-name" id="mc-item-name">다이아몬드 검</div>
      <div class="mc-welcome" id="mc-welcome"><span class="mc-welcome-tag">A NEW WORLD IS RIGHT IN FRONT OF YOU.</span><p>오늘의 모험은,<br><strong>카메라 너머에서.</strong></p><button id="mc-start" type="button" disabled>검 준비 중…</button><small>영상은 기기 안에서만 처리되며 저장·전송되지 않아요.</small></div>
      <div class="mc-defeat" id="mc-defeat" hidden><strong>처치 완료</strong><span>다시 시작하면 체력이 회복돼요.</span></div>
      <span class="mc-attack-label" id="mc-attack-label" aria-hidden="true">CLICK / TAP TO SWING</span>
    </section>
    <div class="mc-controls"><p id="mc-status" role="status" aria-live="polite">카메라를 켜고, 다이아몬드 검을 들어 보세요.</p><div><button id="mc-revive" type="button" disabled>다시 시작</button><button id="mc-inventory-toggle" type="button" aria-keyshortcuts="E">인벤토리 <kbd>E</kbd></button><button id="mc-fullscreen" type="button">전체 화면</button><button id="mc-toggle" type="button" aria-pressed="false" disabled>카메라 켜기</button></div></div>
    <div class="mc-notes"><span><b>01</b> 카메라를 켜요</span><span><b>02</b> 중앙 + 를 사람에게 맞춰요</span><span><b>03</b> 클릭·터치하면 휘두르기</span><span><b>04</b> 5번 명중하면 금이 가며 사라져요!</span></div>
    <footer class="mc-footer"><span>클릭·터치 · Space 휘두르기 · E 인벤토리</span><span>A LITTLE ADVENTURE, IN YOUR WORLD.</span></footer>
    <dialog class="mc-inventory" id="mc-inventory" aria-labelledby="mc-inventory-title"><div class="mc-inventory-head"><h2 id="mc-inventory-title">인벤토리</h2><button id="mc-inventory-close" type="button" aria-label="인벤토리 닫기">×</button></div><div class="mc-equipped"><div>${sword}</div><p>다이아몬드 검<small>주로 사용하는 손에 장착 중</small></p></div><div class="mc-inventory-grid">${Array.from({ length: 27 }, () => '<span></span>').join('')}</div><div class="mc-inventory-hotbar">${slots(true)}</div><p class="mc-inventory-hint">E 또는 Esc로 돌아가기</p></dialog>
  </main>
`
const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!
const page = $('.mc-page'), stage = $('.mc-stage'), start = $<HTMLButtonElement>('#mc-start'), toggle = $<HTMLButtonElement>('#mc-toggle')
const inventory = $<HTMLDialogElement>('#mc-inventory')
installDialogFallback(inventory)
const closeInventory = () => { inventory.close(); stage.focus({ preventScroll: true }) }
const openInventory = () => { if (inventory.open) closeInventory(); else inventory.showModal() }
$('#mc-inventory-toggle').addEventListener('click', openInventory)
$('#mc-inventory-close').addEventListener('click', closeInventory)
inventory.addEventListener('cancel', event => { event.preventDefault(); closeInventory() })
inventory.addEventListener('close', () => requestAnimationFrame(() => { if (!inventory.open) stage.focus({ preventScroll: true }) }))
document.addEventListener('keydown', event => { if (event.code === 'KeyE' && !event.repeat) { event.preventDefault(); openInventory() } })
$('#mc-fullscreen').addEventListener('click', () => {
  if (!document.fullscreenElement) void stage.requestFullscreen?.().catch(() => { $('#mc-status').textContent = '이 브라우저에서는 전체 화면을 사용할 수 없어요.' })
  else void document.exitFullscreen()
})
let experience: MinecraftExperience | undefined
try {
  experience = new MinecraftExperience(stage, $<HTMLVideoElement>('#mc-video'), $<HTMLCanvasElement>('#mc-sword'), $<HTMLCanvasElement>('#mc-damage'), {
    state(state, message) {
      page.dataset.state = state; $('#mc-status').textContent = message
      const active = state === 'running' || state === 'loading'
      $('#mc-welcome').hidden = active
      toggle.textContent = active ? '카메라 끄기' : '카메라 켜기'; toggle.setAttribute('aria-pressed', String(active))
      $<HTMLButtonElement>('#mc-revive').disabled = state !== 'running'
      $('#mc-camera-label').textContent = state === 'running' ? 'CAMERA LIVE' : state === 'loading' ? 'CONNECTING' : 'CAMERA OFF'
    },
    graphicsReady() { page.dataset.ready = 'true'; start.disabled = false; toggle.disabled = false; start.textContent = '카메라 켜고 시작하기' },
    update(combat, now) {
      const target = combat.targeted(now), hurt = combat.hurt(now) > 0, swing = combat.progress(now) < 1
      page.dataset.target = String(target); page.dataset.hurt = String(hurt); page.dataset.swing = String(swing)
      page.dataset.attacks = String(combat.attacks); page.dataset.hits = String(combat.hits)
      page.dataset.life = combat.life(now); page.dataset.cracks = String(combat.crackStage)
      if (page.dataset.health !== String(combat.health)) {
        page.dataset.health = String(combat.health)
        const hearts = $('.mc-hearts'); hearts.setAttribute('aria-label', `대상 체력 ${combat.health} / 20`)
        hearts.querySelectorAll<HTMLImageElement>('img').forEach((image, i) => { image.src = assets + `textures/gui/sprites/hud/heart/${i < combat.health / 2 ? 'full' : 'container'}.png` })
      }
      $('#mc-defeat').hidden = combat.life(now) !== 'dead' 
      $('#mc-tracking').textContent = page.dataset.state !== 'running' ? '사람 인식 대기' : combat.defeated ? '처치 완료 · 다시 시작할 수 있어요' : target ? '조준점 안에 사람이 있어요' : '중앙 + 를 사람에게 맞춰 보세요'
      $('#mc-attack-label').textContent = combat.defeated ? 'DEFEATED' : hurt ? 'HIT!' : 'CLICK / TAP TO SWING'
    },
  })
  $('#mc-revive').addEventListener('click', () => experience!.revive())
  start.addEventListener('click', () => void experience!.toggle()); toggle.addEventListener('click', () => void experience!.toggle())
  window.addEventListener('pagehide', event => { if (event.persisted) experience!.stop(); else experience!.dispose() })
} catch {
  page.dataset.state = 'error'; $('#mc-status').textContent = '3D 화면을 시작하지 못했어요. 그래픽 가속을 지원하는 브라우저로 열어 주세요.'
}
