import './style.css'
import { rainbowCharacter } from './rainbow-character.ts'
import { walkingDog } from './walking-dog.ts'

const app = document.querySelector<HTMLDivElement>('#app')!
const screen = new URLSearchParams(window.location.search).get('screen')

function navigation(active: 'fireworks' | 'bubbles' | 'stickman' | 'gaze' | 'walk' | 'typing' | 'claw' | 'water' | 'playground' | 'figure' | 'character' | 'snow' | 'magic' | 'marionette' | 'rubber' | 'minecraft' | 'grillz' | 'echo' | 'purikura') {
  const nav = document.createElement('nav')
  nav.className = 'screen-nav'
  nav.setAttribute('aria-label', '화면 선택')
  nav.innerHTML = `
    <a href="./" class="nav-home" aria-label="선택 화면으로 돌아가기"><svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m3 9 7-6 7 6v8h-5v-5H8v5H3V9Z"/></svg><span>홈</span></a>
    <span class="nav-divider" aria-hidden="true"></span>
    <a href="?screen=fireworks" ${active === 'fireworks' ? 'aria-current="page"' : ''}><span aria-hidden="true">✧</span> 밤하늘 폭죽</a>
    <a href="?screen=bubbles" ${active === 'bubbles' ? 'aria-current="page"' : ''}><span aria-hidden="true">◌</span> 뽁뽁이</a>
    <a href="?screen=stickman" ${active === 'stickman' ? 'aria-current="page"' : ''}><span aria-hidden="true">↟</span> 졸라맨</a>
    <a href="?screen=gaze" ${active === 'gaze' ? 'aria-current="page"' : ''}><span aria-hidden="true">◉</span> 눈맞춤</a>
    <a href="?screen=walk" ${active === 'walk' ? 'aria-current="page"' : ''}><span aria-hidden="true">↝</span> 산책</a>
    <a href="?screen=typing" ${active === 'typing' ? 'aria-current="page"' : ''}><span aria-hidden="true">⌨</span> 알파벳 소나기</a>
    <a href="?screen=claw" ${active === 'claw' ? 'aria-current="page"' : ''}><span aria-hidden="true">♧</span> 인형뽑기</a>
    <a href="?screen=water" ${active === 'water' ? 'aria-current="page"' : ''}><span aria-hidden="true">≈</span> WaterTouch</a>
    <a href="?screen=playground" ${active === 'playground' ? 'aria-current="page"' : ''}><span aria-hidden="true">✳</span> 놀이터</a>
    <a href="?screen=figure" ${active === 'figure' ? 'aria-current="page"' : ''}><span aria-hidden="true">◒</span> FIGURE STUDIO</a>
    <a href="?screen=character" ${active === 'character' ? 'aria-current="page"' : ''}><span aria-hidden="true">✧</span> 3D 루나</a>
    <a href="?screen=marionette" ${active === 'marionette' ? 'aria-current="page"' : ''}><span aria-hidden="true">♙</span> 마리오네트</a>
    <a href="?screen=magic" ${active === 'magic' ? 'aria-current="page"' : ''}><span aria-hidden="true">✧</span> 마술 모자</a>
    <a href="?screen=purikura" ${active === 'purikura' ? 'aria-current="page"' : ''}><span aria-hidden="true">♡</span> 포즈 프리쿠라</a>
    <a href="?screen=echo" ${active === 'echo' ? 'aria-current="page"' : ''}><span aria-hidden="true">◎</span> 얼굴 증식</a>
    <a href="?screen=grillz" ${active === 'grillz' ? 'aria-current="page"' : ''}><span aria-hidden="true">✧</span> 그릴즈</a>
    <a href="?screen=minecraft" ${active === 'minecraft' ? 'aria-current="page"' : ''}><span aria-hidden="true">⚒</span> MineCraft</a>
    <a href="?screen=rubber" ${active === 'rubber' ? 'aria-current="page"' : ''}><span aria-hidden="true">〰</span> 고무 인간</a>
    <a href="?screen=snow" ${active === 'snow' ? 'aria-current="page"' : ''}><span aria-hidden="true">❋</span> Snow</a>
  `
  document.body.append(nav)
  const centerActive = () => {
    const current = nav.querySelector<HTMLElement>('[aria-current="page"]')
    if (current) nav.scrollLeft = current.offsetLeft - (nav.clientWidth - current.offsetWidth) / 2
  }
  new ResizeObserver(centerActive).observe(nav)
}

function previewFirework(x: number, y: number, color: string, scale = 1) {
  return '<g stroke="' + color + '" stroke-linecap="round" stroke-width="1.4" transform="translate(' + x + ' ' + y + ') scale(' + scale + ')">' +
    Array.from({ length: 24 }, (_, i) => '<path d="M0 -22v-25M0 -57v-3" transform="rotate(' + i * 15 + ')"/>').join('') + '</g>'
}

if (screen === 'fireworks' || screen === 'bubbles' || screen === 'stickman' || screen === 'gaze' || screen === 'walk' || screen === 'typing' || screen === 'claw' || screen === 'water' || screen === 'playground' || screen === 'figure' || screen === 'character' || screen === 'snow' || screen === 'magic' || screen === 'marionette' || screen === 'rubber' || screen === 'minecraft' || screen === 'grillz' || screen === 'echo' || screen === 'purikura') {
  document.body.dataset.screen = screen
  const titles = { purikura: '포즈 프리쿠라 · PURI STUDIO', echo: '얼굴 증식 · FACE ECHO', grillz: '그릴즈 · GRILLZ', minecraft: 'MineCraft', rubber: '고무 인간', marionette: '손끝에서 시작되는, 작은 극장.', fireworks: '밤하늘 폭죽', bubbles: '아무 생각 없이, 뽁.', stickman: '넘어져도, 다시 벌떡.', gaze: '눈이 마주치면, 윙크.', walk: '같이 놀자, 계속 놀자!', typing: '조심해, 알파벳 소나기!', claw: '작은 행운을 뽑아요.', water: 'WaterTouch', playground: '놀이터', figure: 'FIGURE STUDIO', character: 'ATELIER LUNA · 3D 캐릭터', snow: 'Snow', magic: '모자를 벗으면, 마법.' }
  const colors = { purikura: '#faf7f8', echo: '#131a19', grillz: '#f4f1e9', minecraft: '#f3f2e9', rubber: '#f7f6f0', marionette: '#f8f6f0', fireworks: '#050a18', bubbles: '#e9eeed', stickman: '#ffffff', gaze: '#fafbf8', walk: '#ffffff', typing: '#f8f8f2', claw: '#f4f0e9', water: '#0b252b', playground: '#f5faff', figure: '#fcfbf8', character: '#faf9f6', snow: '#536d7e', magic: '#f8f6f2' }
  document.title = titles[screen] + ' · 바이브코딩워크숍'
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content = colors[screen]
  const screens = {
    purikura: () => import('./screens/purikura.ts'),
    echo: () => import('./screens/echo.ts'),
    grillz: () => import('./screens/grillz.ts'),
    minecraft: () => import('./screens/minecraft.ts'),
    rubber: () => import('./screens/rubber.ts'),
    fireworks: () => import('./screens/fireworks.ts'),
    bubbles: () => import('./screens/bubbles.ts'),
    stickman: () => import('./screens/stickman.ts'),
    gaze: () => import('./screens/gaze.ts'),
    walk: () => import('./screens/walk.ts'),
    typing: () => import('./screens/typing.ts'),
    claw: () => import('./screens/claw.ts'),
    water: () => import('./screens/water.ts'),
    playground: () => import('./screens/playground.ts'),
    figure: () => import('./screens/figure.ts'),
    character: () => import('./screens/character.ts'),
    snow: () => import('./screens/snow.ts'),
    marionette: () => import('./screens/marionette.ts'),
    magic: () => import('./screens/magic.ts'),
  }
  void screens[screen]().then(() => { if (screen !== 'figure' && screen !== 'character' && screen !== 'marionette' && screen !== 'purikura') navigation(screen) })
} else {
  document.body.dataset.screen = 'home'
  app.innerHTML = `
    <main class="home">
      <header class="home-header"><span class="home-brand"><span aria-hidden="true">✳</span> VIBE CODING WORKSHOP</span><span class="home-edition">작은 인터랙션 모음집</span></header>
      <section class="home-content" aria-labelledby="home-title">
        <div class="home-intro">
          <p class="home-eyebrow">A LITTLE BREAK, A LITTLE PLAY.</p>
          <h1 id="home-title">오늘은, 어떤 기분인가요?</h1>
          <p>클릭하고, 만지고, 눈을 맞추며 잠깐 쉬어가세요.</p>
        </div>
        <div class="experience-list">
          <a class="experience-card card-purikura" href="?screen=purikura" aria-labelledby="purikura-card-title"><div class="card-preview preview-purikura" aria-hidden="true"><svg viewBox="0 0 340 210" fill="none"><g transform="rotate(-8 170 100)"><rect x="102" y="17" width="130" height="172" fill="#fffafc"/><rect x="112" y="28" width="110" height="123" fill="#e5d7e6"/><ellipse cx="168" cy="83" rx="29" ry="37" fill="#f7e8db"/><path d="M140 76c-4-42 59-43 57 1-19-4-28-16-28-16-6 10-15 14-29 15" fill="#9f8195"/><path d="M155 87h3m21 0h3m-23 17q9 7 17-1" stroke="#9f8195" stroke-width="2" stroke-linecap="round"/><path d="m207 128-8-23m8 14 5-22" stroke="#f7e8db" stroke-width="7" stroke-linecap="round"/><path d="M128 169q39-7 78 0" stroke="#d89bb9" stroke-width="3" stroke-linecap="round"/></g><path d="M73 65C32 38 49 12 69 35 90 11 108 42 73 65Zm190 100c-33-19-19-44-2-24 18-23 36 4 2 24Z" fill="#e5a3c1"/><path d="m260 47 5 15 15 5-15 5-5 15-5-15-15-5 15-5Z" fill="#e9c783"/><path d="M33 139q15-32 40-10t34-9" stroke="#b79fce" stroke-width="3" stroke-linecap="round"/></svg><span>POSE, SNAP & DOODLE.</span></div><div class="card-copy"><p class="card-number">19 <span>PURI STUDIO</span></p><h2 id="purikura-card-title">포즈 프리쿠라</h2><p class="card-description">꽃받침, 브이, 턱에 주먹! 포즈를 취하면 찰칵.<br>손끝으로 낙서하고 스티커로 꾸미는 나만의 사진.</p><span class="card-enter">포즈 프리쿠라 들어가기</span></div></a>


          <a class="experience-card card-echo" href="?screen=echo" aria-labelledby="echo-card-title"><div class="card-preview preview-echo" aria-hidden="true"><svg viewBox="0 0 340 210" fill="none"><g transform="translate(76 94) rotate(-18)"><ellipse rx="35" ry="49" fill="#9aaa90"/><ellipse cx="-12" cy="-10" rx="5" ry="7" fill="#3d4c35"/><ellipse cx="12" cy="-10" rx="5" ry="7" fill="#3d4c35"/><path d="M-13 14q13 15 26 0" stroke="#3d4c35" stroke-width="3"/></g><g transform="translate(175 107) rotate(9)"><ellipse rx="49" ry="61" fill="#e6d4af"/><ellipse cx="-16" cy="-13" rx="7" ry="9" fill="#505342"/><ellipse cx="16" cy="-13" rx="7" ry="9" fill="#505342"/><path d="M-18 20q18 18 36 0" stroke="#505342" stroke-width="3"/></g><g transform="translate(273 92) rotate(22)"><ellipse rx="41" ry="32" fill="#d8e896"/><ellipse cx="-13" cy="8" rx="5" ry="7" fill="#3d4c35"/><ellipse cx="12" cy="-9" rx="5" ry="7" fill="#3d4c35"/><path d="m-16-12 7-4 5 7m9 21q8 5 15-2" stroke="#3d4c35" stroke-width="3"/></g></svg><span>ONE FACE. TOO MANY ME.</span></div><div class="card-copy"><p class="card-number">18 <span>FACE ECHO</span></p><h2 id="echo-card-title">얼굴 증식</h2><p class="card-description">고개를 흔들 때마다 태어나는 낯선 나.<br>뒤섞이고 늘어나는 얼굴로 화면을 채워요.</p><span class="card-enter">얼굴 증식 들어가기</span></div></a>
          <a class="experience-card card-grillz" href="?screen=grillz" aria-labelledby="grillz-card-title"><div class="card-preview preview-grillz" aria-hidden="true"><span>GRILLZ</span><svg viewBox="0 0 260 90" fill="none"><defs><linearGradient id="grillz-home-gold"><stop stop-color="#6c491b"/><stop offset=".3" stop-color="#f0cb71"/><stop offset=".5" stop-color="#fff3bd"/><stop offset=".75" stop-color="#a17432"/><stop offset="1" stop-color="#eccb76"/></linearGradient></defs><path d="M27 35Q130 0 233 35L225 59Q130 33 35 59Z" fill="url(#grillz-home-gold)"/><path d="m57 29 7 25m23-33 5 29m24-34v33m28-33v33m27-27-4 29m29-22-7 26" stroke="#8c652a" stroke-width="1.2"/><path d="m210 11 2 7 7 2-7 2-2 7-2-7-7-2 7-2Z" fill="#f5df9f"/></svg><small>WEAR YOUR SMILE.</small></div><div class="card-copy"><p class="card-number">17 <span>A LITTLE EXTRA SHINE</span></p><h2 id="grillz-card-title">그릴즈</h2><p class="card-description">입 크게, 반짝. 미소가 주얼리가 되는 순간.<br>여섯 가지 그릴즈를 넘겨 나만의 빛을 골라요.</p><span class="card-enter">그릴즈 들어가기 <span aria-hidden="true">↗</span></span></div></a>
          <a class="experience-card card-minecraft" href="?screen=minecraft" aria-labelledby="minecraft-card-title"><div class="card-preview preview-minecraft" aria-hidden="true"><span>MineCraft</span><img src="${import.meta.env.BASE_URL}minecraft/textures/item/diamond_sword.png" alt=""><small>YOUR WORLD. ONE DIAMOND SWORD.</small></div><div class="card-copy"><p class="card-number">16 <span>A LITTLE ADVENTURE</span></p><h2 id="minecraft-card-title">MineCraft</h2><p class="card-description">카메라 너머의 세상이, 나만의 모험으로.<br>다이아몬드 검을 들고, 조준하고, 휘둘러요!</p><span class="card-enter">MineCraft 들어가기 <span aria-hidden="true">↗</span></span></div></a>
          <a class="experience-card card-rubber" href="?screen=rubber" aria-labelledby="rubber-card-title">
            <div class="card-preview preview-rubber" aria-hidden="true"><svg viewBox="0 0 340 210" fill="none"><path d="M114 56C87 76 83 146 120 166C147 183 183 161 195 141C208 123 263 118 272 101C279 82 217 97 194 77C168 52 140 37 114 56Z" fill="#d4b69a"/><path d="M112 56C130 39 163 46 181 64" stroke="#65764f" stroke-width="7" stroke-linecap="round"/><path d="M124 92q7-8 14 0M157 90q7-8 14 0" stroke="#526046" stroke-width="3" stroke-linecap="round"/><path d="M130 126q16 17 36-1" stroke="#926c54" stroke-width="3" stroke-linecap="round"/><path d="m267 77 10 9 21-5m-25 28 18-6 17 7" stroke="#f4ddc1" stroke-width="9" stroke-linecap="round"/><path d="M214 137q15 4 24-1m-27 10q19 9 33 1" stroke="#9aac80" stroke-width="1.5" stroke-linecap="round"/></svg><small>PINCH. STRETCH. BOING!</small></div>
            <div class="card-copy"><p class="card-number">15 <span>A LITTLE STRETCH OF IMAGINATION</span></p><h2 id="rubber-card-title">고무 인간</h2><p class="card-description">내 얼굴이 이렇게 말랑했나?<br>손끝으로 쭈욱 당기고 놓으면, 다시 탱!</p><span class="card-enter">고무 인간 들어가기 <span aria-hidden="true">↗</span></span></div>
          </a>
          <a class="experience-card card-marionette" href="?screen=marionette" aria-labelledby="marionette-card-title">
            <div class="card-preview preview-marionette" aria-hidden="true"><span>THE LITTLE MARIONETTE THEATRE</span><svg viewBox="0 0 340 210" fill="none"><path d="M127 27h86m-43-8v16" stroke="#a37d50" stroke-width="5" stroke-linecap="round"/><path d="m130 29-18 103m42-103 6 44m30-44 40 80m-62-80-18 146m36-146 6 146" stroke="#ae9977" stroke-width=".7"/><ellipse cx="170" cy="186" rx="39" ry="4" fill="#977e4d" opacity=".12"/><g stroke="#b58c59" stroke-width="10" stroke-linecap="round"><path d="m157 109-23 29-22-6m70-23 21 12 27-12m-65 25-12 21-3 20m23-41 14 19 5 22"/></g><path d="M155 101h30l-4 38h-23z" fill="#963d43"/><circle cx="170" cy="81" r="21" fill="#d9b581"/><ellipse cx="168" cy="63" rx="23" ry="7" fill="#963d43"/><circle cx="163" cy="80" r="2" fill="#584533"/><circle cx="177" cy="80" r="2" fill="#584533"/><path d="M164 90q6 5 12-1" stroke="#8b6242" stroke-width="1.5" stroke-linecap="round"/><path d="M0 0h62q-8 90-45 146L0 160M340 0h-62q8 90 45 146l17 14" fill="#89343e"/></svg><small>YOUR HAND, A LITTLE MAGIC.</small></div>
            <div class="card-copy"><p class="card-number">14 <span>YOUR HAND, YOUR LITTLE THEATRE</span></p><h2 id="marionette-card-title">마리오네트 극장</h2><p class="card-description">손끝이 지휘하면, 나무 인형이 춤을 춰요.<br>카메라 앞에서 나만의 작은 공연을 시작해 보세요.</p><span class="card-enter">마리오네트 극장 들어가기 <span aria-hidden="true">↗</span></span></div>
          </a>
          <a class="experience-card card-magic" href="?screen=magic" aria-labelledby="magic-card-title">
            <div class="card-preview preview-magic" aria-hidden="true"><span class="preview-magic-spark">✧</span><svg viewBox="0 0 340 210" fill="none"><ellipse cx="170" cy="176" rx="65" ry="8" fill="#1c1926" opacity=".3"/><path d="M167 111q14-24 7-53" stroke="#85ab78" stroke-width="3"/><path d="M171 94q-29-3-25-22 24 1 25 22" fill="#77a878"/><g transform="translate(176 53)" fill="#f2b9d3"><ellipse cy="-12" rx="7" ry="15"/><ellipse cy="12" rx="7" ry="15"/><ellipse cx="-12" rx="15" ry="7"/><ellipse cx="12" rx="15" ry="7"/><circle r="7" fill="#efca81"/></g><path d="m131 121 5 49q34 10 68 0l5-49" fill="#272431"/><path d="m132 126 1 12q37 9 74 0l1-12" fill="#9877b5"/><ellipse cx="170" cy="119" rx="61" ry="13" fill="#52465f"/><ellipse cx="170" cy="117" rx="47" ry="8" fill="#17141f"/><path d="m108 66 3 8 8 3-8 3-3 8-3-8-8-3 8-3Zm128 30 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" fill="#e9cc97"/></svg><small>MAKE A LITTLE MAGIC.</small></div>
            <div class="card-copy"><p class="card-number">13 <span>A LITTLE SLEIGHT OF HAND</span></p><h2 id="magic-card-title">마술 모자</h2><p class="card-description">엄지와 검지로 모자를 집어, 짜잔!<br>꽃을 옮기고 비둘기를 하늘로 날려 보세요.</p><span class="card-enter">마술 모자 들어가기 <span aria-hidden="true">↗</span></span></div>
          </a>
          <a class="experience-card card-character" href="?screen=character" aria-labelledby="character-card-title">
            <div class="card-preview preview-character" aria-hidden="true"><span>✧</span><p>Meet <em>Luna.</em></p><small>THE STARLIGHT MUSE · REAL-TIME 3D</small></div>
            <div class="card-copy"><p class="card-number">11 <span>A LITTLE CHARACTER, A LITTLE MAGIC</span></p><h2 id="character-card-title">3D 캐릭터, 루나</h2><p class="card-description">금갈색 트윈테일의 애니메이션풍 미소녀.<br>색을 바꾸고, 눈을 맞추고, 손을 흔들어보세요.</p><span class="card-enter">루나 만나러 가기 <span aria-hidden="true">↗</span></span></div>
          </a>
          <a class="experience-card card-night" href="?screen=fireworks" aria-labelledby="night-card-title">
            <div class="card-preview preview-night" aria-hidden="true">
              <div class="preview-stars"></div><span class="preview-moon"></span>
              <svg viewBox="0 0 420 210" fill="none">${previewFirework(132, 112, '#c2b2ef', 1.05)}${previewFirework(287, 88, '#e8c1a2', .72)}${previewFirework(240, 175, '#9ccec9', .45)}</svg>
              <span class="preview-caption">MAKE A WISH. LIGHT THE SKY.</span>
            </div>
            <div class="card-copy">
              <p class="card-number">01 <span>LIGHT & WONDER</span></p>
              <h2 id="night-card-title">밤하늘 폭죽</h2>
              <p class="card-description">나만의 밤하늘에 피우는 색색의 불꽃.<br>길게 누르고, 자유롭게 그려보세요.</p>
              <span class="card-enter">밤하늘 폭죽 들어가기 <span aria-hidden="true">↗</span></span>
            </div>
          </a>
          <a class="experience-card card-bubbles" href="?screen=bubbles" aria-labelledby="bubble-card-title">
            <div class="card-preview preview-bubbles" aria-hidden="true"><div class="preview-bubble-grid">${Array.from({length: 28}, () => '<i></i>').join('')}</div><span class="preview-bubble-word">뽁.</span></div>
            <div class="card-copy">
              <p class="card-number">02 <span>TOUCH & UNWIND</span></p>
              <h2 id="bubble-card-title">뽁뽁이</h2>
              <p class="card-description">아무 생각 없이, 뽁. 뽁.<br>다시 부풀어 오르는 작은 휴식.</p>
              <span class="card-enter">뽁뽁이 들어가기 <span aria-hidden="true">↗</span></span>
            </div>
          </a>
          <a class="experience-card card-stickman" href="?screen=stickman" aria-labelledby="stickman-card-title">
            <div class="card-preview preview-stickman" aria-hidden="true">
              <svg viewBox="0 0 340 210" fill="none"><path d="M30 184h280" stroke="#e4e9e1"/><ellipse cx="178" cy="185" rx="46" ry="4" fill="#eef1e9"/><g stroke="#343d37" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" transform="rotate(11 175 180)"><circle cx="174" cy="66" r="18" fill="white"/><path d="M174 84v49m0-37-25 21-12-9m37-12 24 17 12-15m-36 35-20 47m20-47 24 47"/></g><path d="m113 99 6 6 9-1-5 8 3 9-10-3-8 6 1-11-7-6 11-1Z" fill="#f7e3bf" stroke="#cf9978"/><path d="m80 97 13 7m-17 8 15 2m-11 10 12-5" stroke="#caa891" stroke-width="2" stroke-linecap="round"/><text x="249" y="50" fill="#a3af9c" font-size="8" letter-spacing="1.5">GET UP!</text></svg>
            </div>
            <div class="card-copy">
              <p class="card-number">03 <span>PUSH & BOUNCE BACK</span></p>
              <h2 id="stickman-card-title">졸라맨 밀치기</h2>
              <p class="card-description">툭, 밀면 우당탕. 그래도 괜찮아요.<br>잠시 뒤 다시 벌떡 일어나니까요.</p>
              <span class="card-enter">졸라맨 들어가기 <span aria-hidden="true">↗</span></span>
            </div>
          </a>
          <a class="experience-card card-gaze" href="?screen=gaze" aria-labelledby="gaze-card-title">
            <div class="card-preview preview-gaze" aria-hidden="true"><div class="preview-orb">${rainbowCharacter('preview')}</div></div>
            <div class="card-copy">
              <p class="card-number">04 <span>LOOK & WINK</span></p>
              <h2 id="gaze-card-title">캐릭터 눈맞춤</h2>
              <p class="card-description">눈이 마주치면, 찡긋.<br>무지개 헤어 구와 눈을 맞춰보세요.</p>
              <span class="card-enter">눈맞춤 들어가기 <span aria-hidden="true">↗</span></span>
            </div>
          </a>
          <a class="experience-card card-walk" href="?screen=walk" aria-labelledby="walk-card-title">
            <div class="card-preview preview-walk" aria-hidden="true">${walkingDog('walk-preview')}</div>
            <div class="card-copy">
              <p class="card-number">05 <span>CHASE & FLUFF</span></p>
              <h2 id="walk-card-title">무지개 산책</h2>
              <p class="card-description">쪼르르 따라오다가, 멈추면 씩씩.<br>다시 움직이면 금세 싱글벙글.</p>
              <span class="card-enter">산책 들어가기 <span aria-hidden="true">↗</span></span>
            </div>
          </a>
          <a class="experience-card card-typing" href="?screen=typing" aria-labelledby="typing-card-title">
            <div class="card-preview preview-typing" aria-hidden="true">
              <span class="preview-letter">A</span><span class="preview-letter">b</span><span class="preview-letter">R</span>
              <svg viewBox="0 0 340 210" fill="none"><path d="M30 184h280" stroke="#dce3d2"/><ellipse cx="173" cy="185" rx="26" ry="4" fill="#e4e9db"/><g stroke="#435443" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="m168 145-13 34m17-33 18 33m-24-56-15 18-11-8m33-9 15 15 11-10"/><path d="m168 122 2 24" stroke="#8a9b70" stroke-width="15"/><circle cx="167" cy="103" r="15" fill="#f3dcc0" stroke-width="2.5"/><path d="M155 96q7-15 22-2"/><path d="M164 100v-1m9 0v-1" stroke-width="3"/></g><path d="m132 110-8-7m77 2 8-8" stroke="#b7c3a6" stroke-width="2" stroke-linecap="round"/></svg>
            </div>
            <div class="card-copy">
              <p class="card-number">06 <span>TYPE & DODGE</span></p>
              <h2 id="typing-card-title">알파벳 소나기</h2>
              <p class="card-description">토독토독, 단어가 빗방울이 된다면?<br>단어를 완성하면 글자가 하나씩 떨어져요.</p>
              <span class="card-enter">알파벳 소나기 들어가기 <span aria-hidden="true">↗</span></span>
            </div>
          </a>
          <a class="experience-card card-claw" href="?screen=claw" aria-labelledby="claw-card-title">
            <div class="card-preview preview-claw" aria-hidden="true">
              <svg viewBox="0 0 340 210" fill="none"><ellipse cx="170" cy="197" rx="66" ry="5" fill="#d0c6c2" opacity=".5"/><path d="M145 52c-7-12-28-45-22-49 9-8 28 29 32 49m40 0c7-12 28-45 22-49-9-8-28 29-32 49" fill="#261e22"/><path d="m142 40-13-24 8 25m61-1 13-24-8 25" stroke="#bd1832" stroke-width="5" stroke-linecap="round"/><rect x="108" y="49" width="124" height="147" rx="8" fill="#292023"/><path d="M117 64h106v88H117z" fill="#b81830"/><path d="M121 70h98v78h-98z" fill="#e4d5d5" fill-opacity=".17"/><path d="M170 64v25m0 0-10 8 3 12m7-20 10 8-3 12m-7-20v16" stroke="#c6c4c5" stroke-width="2.5" stroke-linecap="round"/><g fill="#231e23"><circle cx="125" cy="66" r="8"/><circle cx="143" cy="66" r="8"/><circle cx="161" cy="66" r="8"/><circle cx="179" cy="66" r="8"/><circle cx="197" cy="66" r="8"/><circle cx="215" cy="66" r="8"/></g><ellipse cx="145" cy="135" rx="16" ry="12" fill="#f3eeee" transform="rotate(-18 145 135)"/><ellipse cx="140" cy="118" rx="4" ry="13" fill="#f3eeee" transform="rotate(-20 140 118)"/><circle cx="140" cy="134" r="2.2" fill="#c5112b"/><ellipse cx="180" cy="136" rx="16" ry="12" fill="#2b252a" transform="rotate(15 180 136)"/><ellipse cx="177" cy="115" rx="4" ry="13" fill="#2b252a"/><ellipse cx="189" cy="116" rx="4" ry="13" fill="#2b252a" transform="rotate(18 189 116)"/><circle cx="175" cy="135" r="2.2" fill="#65c8ed"/><path d="M115 156h45" stroke="#c61630" stroke-width="6"/><rect x="188" y="169" width="31" height="23" rx="3" stroke="#c61630" stroke-width="2.5"/><circle cx="185" cy="157" r="4" fill="#c61630"/></svg>
            </div>
            <div class="card-copy"><p class="card-number">07 <span>A LITTLE LUCK</span></p><h2 id="claw-card-title">루비 래빗 인형뽑기</h2><p class="card-description">가득 쌓인 루비와 블루, 이번엔 누구일까요?<br>나만의 토끼를 뽑아 크게 만나보세요.</p><span class="card-enter">인형뽑기 들어가기 <span aria-hidden="true">↗</span></span></div>
          </a>
          <a class="experience-card card-water" href="?screen=water" aria-labelledby="water-card-title">
            <div class="card-preview preview-water" aria-hidden="true"><div class="preview-water-ripple"></div><span>Water<i>Touch.</i></span><small>YOUR WORLD, IN A DIFFERENT FLOW.</small></div>
            <div class="card-copy"><p class="card-number">08 <span>TOUCH & FLOW</span></p><h2 id="water-card-title">WaterTouch</h2><p class="card-description">카메라 속 일상 위에 번지는 물결.<br>열 개의 손끝으로, 잔잔한 물살을 갈라 보세요.</p><span class="card-enter">WaterTouch 들어가기 <span aria-hidden="true">↗</span></span></div>
          </a>
          <a class="experience-card card-playground" href="?screen=playground" aria-labelledby="playground-card-title">
            <div class="card-preview preview-playground" aria-hidden="true">
              <svg viewBox="0 0 420 210" fill="none"><ellipse cx="210" cy="175" rx="158" ry="22" fill="#42b66e"/><path d="m88 160 16-94h79l17 94M99 67h88" stroke="#087bce" stroke-width="5" stroke-linecap="round"/><path d="M130 68v61m30-61v61" stroke="#7f8d79" stroke-width="2"/><path d="M124 130h43v8h-43z" fill="#ee2537"/><path d="M266 162V90h39c0 28 13 52 48 60v12c-40-2-59-29-60-61h-14v61" fill="#ee2537"/><path d="m259 91 29-24 26 24" fill="#ee2537"/><path d="M267 117h12m-12 20h12m-12 19h12" stroke="#ffd21c" stroke-width="3"/><path d="M216 132v29" stroke="#087bce" stroke-width="5"/><ellipse cx="216" cy="162" rx="33" ry="9" fill="#ffd21c"/><path d="M190 156v-16h51v16m-25-16v-12" stroke="#13a858" stroke-width="3"/><path d="M58 139v30m304-44v42" stroke="#b49872" stroke-width="5"/><circle cx="58" cy="121" r="22" fill="#38a34a"/><circle cx="363" cy="107" r="27" fill="#21924a"/><rect x="113" y="154" width="22" height="24" rx="8" fill="#087bce"/><circle cx="124" cy="145" r="15" fill="#f1d2b0"/><path d="M109 141q14-24 30 0" fill="#85644d"/><circle cx="120" cy="145" r="1.5" fill="#554d42"/><circle cx="129" cy="145" r="1.5" fill="#554d42"/><rect x="294" y="159" width="22" height="23" rx="8" fill="#13a858"/><circle cx="305" cy="149" r="15" fill="#edc7a0"/><path d="M289 145q16-24 32 0" fill="#5b4b3d"/><circle cx="301" cy="150" r="1.5" fill="#554d42"/><circle cx="310" cy="150" r="1.5" fill="#554d42"/><path d="m180 28 4 7 8 1-6 5 2 8-8-4-7 4 1-8-6-5 8-1z" fill="#ffd21c"/><text x="256" y="43" fill="#8f9b78" font-size="7" letter-spacing="2">HELLO, LITTLE FRIEND!</text><g stroke-width="2.5" stroke-linejoin="round"><path d="M211 117V83h32v34h-32Zm0-34 9-7h32v34l-9 7m0-34 9-7M211 100h32l9-7M227 83v34" stroke="#087bce"/><path d="M211 83h32m-32 17h32m-16-17v34" stroke="#ffd21c"/><path d="m259 171-6 4 13 3-13 4h13" stroke="#ffd21c"/><path d="M250 164h16l5-14 7 3-6 7m-22 4-3-8" stroke="#ee2537" stroke-width="7"/></g></svg>
            </div>
            <div class="card-copy"><p class="card-number">09 <span>OUR LITTLE WORLD</span></p><h2 id="playground-card-title">놀이터</h2><p class="card-description">그네도 타고, 빙글빙글 함께 돌고.<br>같은 네트워크의 친구들과 만나는 작은 세상.</p><span class="card-enter">놀이터 들어가기 <span aria-hidden="true">↗</span></span></div>
          </a>
          <a class="experience-card card-figure" href="?screen=figure" aria-labelledby="figure-card-title">
            <div class="card-preview preview-figure" aria-hidden="true"><svg viewBox="0 0 420 210"><defs><pattern id="home-figure-dots" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".7" fill="#151515"/></pattern></defs><text x="25" y="65" font-family="Arial,sans-serif" font-weight="900" font-size="51" letter-spacing="-3" fill="#151515">FIGURE STUDIO</text><g fill="#ff006f"><circle cx="65" cy="136" r="30"/><path d="m133 106 32 60h-64Zm50 0h55v60h-55Zm90 60v-30a30 30 0 0 1 60 0v30Z"/><path d="M355 166v-35a25 25 0 0 1 50 0v35h-16v-35a9 9 0 0 0-18 0v35Z"/></g><path d="M34 138h372v28H34Z" fill="url(#home-figure-dots)"/><text x="26" y="195" font-family="monospace" font-size="7" letter-spacing="1.3" fill="#736a6c">CHOOSE. COMBINE. DISCOVER.</text></svg></div>
            <div class="card-copy"><p class="card-number">10 <span>A SHAPE OF YOUR OWN</span></p><h2 id="figure-card-title">FIGURE STUDIO</h2><p class="card-description">도형을 조합해 만드는 나만의 캐릭터.<br>완성된 모양 속에서 새로운 이야기를 발견해요.</p><span class="card-enter">FIGURE STUDIO 들어가기 <span aria-hidden="true">↗</span></span></div>
          </a>
          <a class="experience-card card-snow" href="?screen=snow" aria-labelledby="snow-card-title">
            <div class="card-preview preview-snow" aria-hidden="true"><div class="preview-snow-cloud"></div><span>Snow<i>❋</i></span><div class="preview-snowflakes">❋ · ❄ · ❋ · ❄</div><small>LET IT SNOW. LET IT SLOW.</small></div>
            <div class="card-copy"><p class="card-number">12 <span>A LITTLE WINTER</span></p><h2 id="snow-card-title">Snow</h2><p class="card-description">구름을 톡 찌르면, 어깨에 내려앉는 첫눈.<br>입김을 불고 손끝으로 겨울의 낙서를 남겨요.</p><span class="card-enter">Snow 들어가기 <span aria-hidden="true">↗</span></span></div>
          </a>
        </div>
      </section>
      <footer class="home-footer"><span>클릭, 터치, 드래그로 즐겨보세요.</span><span>MADE TO MAKE YOU FEEL.</span></footer>
    </main>
  `
}
