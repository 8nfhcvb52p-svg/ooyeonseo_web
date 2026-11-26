const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/fireworks-BjKUnCaB.js","assets/fireworks-CA1umqO8.css","assets/bubbles-DW77tg1Q.js","assets/bubbles-Box7l0b-.css","assets/stickman-DdEaqxy_.js","assets/stickman-DszL8SiV.css","assets/gaze-BJYy-Es3.js","assets/gaze-Cr3CYxuI.css","assets/walk-DtiQIBHr.js","assets/walk-v1hv9PS3.css","assets/typing-B1ASHzTU.js","assets/typing-Ds7hvbMC.css","assets/claw-DrYAjwAc.js","assets/OrbitControls-B99-wE35.js","assets/RoundedBoxGeometry-BCysHhYL.js","assets/claw-Bwo-ScnM.css","assets/water-Nv-sAUxn.js","assets/water-surface-ByUKBbTX.js","assets/water-B5sxBpwd.css","assets/playground-ahZB2D69.js","assets/playground-Bl-vNu7Q.css","assets/figure-_OYeIHGe.js","assets/figure-BSgOUFlR.css","assets/character-CZioMGBf.js","assets/character-8N3T2MlL.css","assets/snow-xiZu1x06.js","assets/snow-uUPji_-5.css"])))=>i.map(i=>d[i]);
(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))n(e);new MutationObserver(e=>{for(let t of e)if(t.type===`childList`)for(let e of t.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&n(e)}).observe(document,{childList:!0,subtree:!0});function t(e){let t={};return e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t}function n(e){if(e.ep)return;e.ep=!0;let n=t(e);fetch(e.href,n)}})();function e(e,t,n,r=0){return`<polygon points="`+Array.from({length:10},(e,t)=>{let r=-Math.PI/2+t*Math.PI/5,i=n*(t%2==0?1:.43);return(Math.cos(r)*i).toFixed(2)+`,`+(Math.sin(r)*i).toFixed(2)}).join(` `)+`" fill="#fff" transform="translate(`+e+` `+t+`) rotate(`+r+`)"/>`}function t(t){return`
    <svg class="rainbow-character" viewBox="0 0 752 744" aria-hidden="true">
      <defs>
        <linearGradient id="${t}-rainbow" x1="7%" y1="14%" x2="88%" y2="83%">
          <stop offset="0" stop-color="#e765ad"/>
          <stop offset=".22" stop-color="#ef8b9e"/>
          <stop offset=".43" stop-color="#ffd945"/>
          <stop offset=".54" stop-color="#f5ef20"/>
          <stop offset=".73" stop-color="#5cc6ad"/>
          <stop offset="1" stop-color="#00ace0"/>
        </linearGradient>
        <radialGradient id="${t}-volume" cx="33%" cy="25%" r="80%">
          <stop offset="0" stop-color="#fff" stop-opacity=".12"/>
          <stop offset=".55" stop-color="#fff" stop-opacity="0"/>
          <stop offset="1" stop-color="#1b4d71" stop-opacity=".2"/>
        </radialGradient>
      </defs>
      <g data-part="hair">
        <rect x="-90" y="-90" width="932" height="924" fill="url(#${t}-rainbow)"/>
        <g class="hair-stars">${[[92,77,54,-12],[277,49,62,8],[484,72,64,-8],[687,94,59,13],[29,262,65,8],[199,225,64,-5],[390,246,67,4],[596,248,67,-7],[773,292,66,10],[89,428,64,-10],[264,412,61,5],[510,422,61,-4],[685,443,67,8],[14,620,68,6],[165,613,63,-7],[598,624,66,7],[774,651,70,-7],[300,755,65,4],[498,758,65,-4]].map(([t,n,r,i])=>e(t,n,r,i)).join(``)}</g>
        <rect x="-90" y="-90" width="932" height="924" fill="url(#${t}-volume)"/>
      </g>
      <g transform="translate(0 -79)">
        <g data-part="artwork">
          <path d="M337 359Q372 386 409 363Q436 393 478 385Q469 427 497 460Q476 474 466 509L283 516Q272 487 256 469Q282 438 266 393Q312 392 337 359Z" fill="#e6a86c" stroke="#241c18" stroke-width="13" stroke-linejoin="round"/>
          <g data-part="cheeks" fill="#e98d82" opacity=".05"><ellipse cx="287" cy="481" rx="22" ry="10"/><ellipse cx="467" cy="480" rx="22" ry="10"/></g>
          <g data-part="eyes">
            <g data-eye="left" transform="translate(318 446)">
              <g data-open-eye="left"><circle r="25.5" fill="#241c18"/><g data-part="left-glint"><circle cx="-7" cy="-9" r="4.5" fill="#fff" opacity=".9"/><circle cx="8" cy="7" r="2" fill="#f4c99b" opacity=".4"/></g></g>
              <path data-closed-eye="left" d="M-22 4Q0-15 22 4" fill="none" stroke="#241c18" stroke-width="10" stroke-linecap="round" opacity="0"/>
            </g>
            <g data-eye="right" transform="translate(436 445)">
              <g data-open-eye="right"><circle r="25.5" fill="#241c18"/><g data-part="right-glint"><circle cx="-7" cy="-9" r="4.5" fill="#fff" opacity=".9"/><circle cx="8" cy="7" r="2" fill="#f4c99b" opacity=".4"/></g></g>
              <path data-closed-eye="right" d="M-22 4Q0-15 22 4" fill="none" stroke="#241c18" stroke-width="10" stroke-linecap="round" opacity="0"/>
            </g>
          </g>
          <g data-part="muzzle">
            <path d="M383 487C285 483 233 519 234 601C233 679 287 711 383 711C478 711 531 678 530 601C529 519 481 484 383 487Z" fill="#fff" stroke="#241c18" stroke-width="14"/>
            <ellipse cx="379" cy="560" rx="40" ry="31" fill="#241c18"/>
            <path d="M379 584v19" stroke="#241c18" stroke-width="12" stroke-linecap="round"/>
            <g data-mouth="smile" opacity="1"><path d="M379 596C374 647 327 668 299 624M379 596C385 647 435 668 463 624" fill="none" stroke="#241c18" stroke-width="13" stroke-linecap="round"/></g>
          </g>
        </g>
      </g>
    </svg>
  `}function n(e){return`
    <svg class="walking-dog" viewBox="0 0 680 680" aria-hidden="true">
      <defs>
        <linearGradient id="${e}-hair" x1="13%" y1="12%" x2="88%" y2="85%">
          <stop offset="0" stop-color="#e967ac"/><stop offset=".27" stop-color="#f39b95"/>
          <stop offset=".48" stop-color="#ffe73d"/><stop offset=".63" stop-color="#bae344"/>
          <stop offset=".82" stop-color="#4ec3bd"/><stop offset="1" stop-color="#00aee3"/>
        </linearGradient>
      </defs>
      <g stroke="#29231f" stroke-width="12" stroke-linecap="round" stroke-linejoin="round">
        <g data-pet-part="tail"><path d="M547 465C563 428 595 429 601 454C610 486 578 494 560 478" fill="#fff"/></g>
        <g data-leg="far-front"><path d="M348 510L325 583Q316 611 337 619Q362 628 374 596L393 535Z" fill="#d59a62"/></g>
        <g data-leg="far-back"><path d="M494 507L481 577Q474 605 497 609Q521 614 530 584L543 524Z" fill="#d59a62"/></g>
        <path d="M294 403C350 366 451 377 509 408C554 433 574 484 559 549Q555 577 531 580Q459 579 392 565L310 553Q270 521 294 403Z" fill="#e6ab6d"/>
        <g data-leg="near-front"><path d="M296 513Q294 549 281 581Q268 609 288 617Q311 628 327 594L339 565Q347 550 356 560L359 572" fill="#e6ab6d"/></g>
        <g data-leg="near-back"><path d="M503 527Q525 541 519 564L511 590Q503 613 524 619Q552 626 566 587Q580 548 561 512" fill="#e6ab6d"/></g>
        <g data-pet-part="head">
          <g data-pet-part="hair">
            <path d="M282 80C230 40 196 77 188 107C136 105 98 133 103 196C64 209 60 251 82 275C59 292 73 330 90 339C76 367 89 389 106 396C99 423 127 445 155 428C178 459 215 454 235 436C273 459 309 451 328 435C358 452 393 452 409 433C442 458 483 451 491 420C522 409 536 373 522 347C544 318 532 293 517 281C541 252 530 213 505 198C522 162 494 141 468 144C467 103 429 72 384 91C371 48 318 45 282 80Z" fill="url(#${e}-hair)"/>
          </g>
          <path d="M273 278Q301 294 329 275Q339 300 360 297Q356 319 379 333Q362 350 367 376L236 391Q237 366 218 353Q235 330 228 300Q255 304 273 278Z" fill="#e6ab6d"/>
          <g data-pet-part="eyes" fill="#29231f" stroke="none"><circle cx="257" cy="332" r="17"/><circle cx="335" cy="332" r="17"/></g>
          <g data-pet-part="brows" fill="none" stroke-width="8" opacity="0"><path d="m239 306 31 13m51 0 31-13"/></g>
          <g data-pet-part="cheeks" fill="#e98b7f" stroke="none" opacity="0"><ellipse cx="238" cy="370" rx="15" ry="9"/><ellipse cx="351" cy="370" rx="15" ry="9"/></g>
          <path d="M299 360C237 360 205 391 205 441C204 487 243 512 301 512C362 511 401 486 403 440C404 390 366 359 299 360Z" fill="#fff"/>
          <ellipse cx="270" cy="423" rx="26" ry="23" fill="#29231f" stroke="none"/>
          <g data-pet-part="smile" fill="none" stroke-width="10"><path d="M270 440C265 474 239 483 226 453M270 440C279 475 313 483 332 453"/></g>
          <g data-pet-part="frown" fill="none" stroke-width="10" opacity="0"><path d="M270 441v9m-29 22q30-27 60 0"/></g>
        </g>
        <g data-pet-part="anger-mark" stroke="#d58d7b" stroke-width="8" opacity="0"><path d="M467 154v15h-15m29-15v15h15m-29 29v-15h-15m29 15v-15h15"/></g>
      </g>
    </svg>
  `}var r=`modulepreload`,i=function(e){return`/`+e},a={},o=function(e){return e.pathname.endsWith(`.css`)},s=function(e,t,n){if(t in e)return e[t];let r=n();if(!r){e[t]=void 0;return}let i=r.then(()=>{e[t]=void 0},n=>{throw e[t]=void 0,n});return e[t]=i,i},c=function(e,t,n){let c=Promise.resolve();if(t&&t.length>0){let e,l=document.querySelector(`meta[property=csp-nonce]`),u=l?.nonce||l?.getAttribute(`nonce`);function d(e){return Promise.all(e.map(e=>Promise.resolve(e).then(e=>({status:`fulfilled`,value:e}),e=>({status:`rejected`,reason:e}))))}function f(e){return import.meta.resolve?new URL(import.meta.resolve(e)):new URL(e,import.meta.url)}c=d(t.map(t=>{t=i(t,n);let c=f(t),l=o(c);return s(a,c.href,()=>{if(e===void 0){e={all:new Set,styles:new Set};let t=document.getElementsByTagName(`link`);for(let n=t.length-1;n>=0;n--){let r=t[n];e.all.add(r.href),r.rel===`stylesheet`&&e.styles.add(r.href)}}if((l?e.styles:e.all).has(c.href))return;let t=document.createElement(`link`);if(t.rel=l?`stylesheet`:r,l||(t.as=`script`),t.crossOrigin=``,t.href=c.href,u&&t.setAttribute(`nonce`,u),document.head.appendChild(t),l)return new Promise((e,n)=>{t.addEventListener(`load`,e),t.addEventListener(`error`,()=>n(Error(`Unable to preload CSS for ${c}`)))})})}).filter(e=>e!==void 0))}function l(e){let t=new Event(`vite:preloadError`,{cancelable:!0});if(t.payload=e,window.dispatchEvent(t),!t.defaultPrevented)throw e}return c.then(t=>{for(let e of t||[])e.status===`rejected`&&l(e.reason);return e().catch(l)})},l=document.querySelector(`#app`),u=new URLSearchParams(window.location.search).get(`screen`);function d(e){let t=document.createElement(`nav`);t.className=`screen-nav`,t.setAttribute(`aria-label`,`화면 선택`),t.innerHTML=`
    <a href="./" class="nav-home" aria-label="선택 화면으로 돌아가기"><svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m3 9 7-6 7 6v8h-5v-5H8v5H3V9Z"/></svg><span>홈</span></a>
    <span class="nav-divider" aria-hidden="true"></span>
    <a href="?screen=fireworks" ${e===`fireworks`?`aria-current="page"`:``}><span aria-hidden="true">✧</span> 밤하늘 폭죽</a>
    <a href="?screen=bubbles" ${e===`bubbles`?`aria-current="page"`:``}><span aria-hidden="true">◌</span> 뽁뽁이</a>
    <a href="?screen=stickman" ${e===`stickman`?`aria-current="page"`:``}><span aria-hidden="true">↟</span> 졸라맨</a>
    <a href="?screen=gaze" ${e===`gaze`?`aria-current="page"`:``}><span aria-hidden="true">◉</span> 눈맞춤</a>
    <a href="?screen=walk" ${e===`walk`?`aria-current="page"`:``}><span aria-hidden="true">↝</span> 산책</a>
    <a href="?screen=typing" ${e===`typing`?`aria-current="page"`:``}><span aria-hidden="true">⌨</span> 알파벳 소나기</a>
    <a href="?screen=claw" ${e===`claw`?`aria-current="page"`:``}><span aria-hidden="true">♧</span> 인형뽑기</a>
    <a href="?screen=water" ${e===`water`?`aria-current="page"`:``}><span aria-hidden="true">≈</span> WaterTouch</a>
    <a href="?screen=playground" ${e===`playground`?`aria-current="page"`:``}><span aria-hidden="true">✳</span> 놀이터</a>
    <a href="?screen=figure" ${e===`figure`?`aria-current="page"`:``}><span aria-hidden="true">◒</span> FIGURE STUDIO</a>
    <a href="?screen=character" ${e===`character`?`aria-current="page"`:``}><span aria-hidden="true">✧</span> 3D 루나</a>
    <a href="?screen=snow" ${e===`snow`?`aria-current="page"`:``}><span aria-hidden="true">❋</span> Snow</a>
  `,document.body.append(t),t.querySelector(`[aria-current="page"]`)?.scrollIntoView({block:`nearest`,inline:`nearest`})}function f(e,t,n,r=1){return`<g stroke="`+n+`" stroke-linecap="round" stroke-width="1.4" transform="translate(`+e+` `+t+`) scale(`+r+`)">`+Array.from({length:24},(e,t)=>`<path d="M0 -22v-25M0 -57v-3" transform="rotate(`+t*15+`)"/>`).join(``)+`</g>`}if(u===`fireworks`||u===`bubbles`||u===`stickman`||u===`gaze`||u===`walk`||u===`typing`||u===`claw`||u===`water`||u===`playground`||u===`figure`||u===`character`||u===`snow`){document.body.dataset.screen=u;let e={fireworks:`밤하늘 폭죽`,bubbles:`아무 생각 없이, 뽁.`,stickman:`넘어져도, 다시 벌떡.`,gaze:`눈이 마주치면, 윙크.`,walk:`같이 놀자, 계속 놀자!`,typing:`조심해, 알파벳 소나기!`,claw:`작은 행운을 뽑아요.`,water:`WaterTouch`,playground:`놀이터`,figure:`FIGURE STUDIO`,character:`ATELIER LUNA · 3D 캐릭터`,snow:`Snow`},t={fireworks:`#050a18`,bubbles:`#e9eeed`,stickman:`#ffffff`,gaze:`#fafbf8`,walk:`#ffffff`,typing:`#f8f8f2`,claw:`#f4f0e9`,water:`#0b252b`,playground:`#f5faff`,figure:`#fcfbf8`,character:`#faf9f6`,snow:`#536d7e`};document.title=e[u]+` · 바이브코딩워크숍`,document.querySelector(`meta[name="theme-color"]`).content=t[u],{fireworks:()=>c(()=>import(`./fireworks-BjKUnCaB.js`),__vite__mapDeps([0,1])),bubbles:()=>c(()=>import(`./bubbles-DW77tg1Q.js`),__vite__mapDeps([2,3])),stickman:()=>c(()=>import(`./stickman-DdEaqxy_.js`),__vite__mapDeps([4,5])),gaze:()=>c(()=>import(`./gaze-BJYy-Es3.js`),__vite__mapDeps([6,7])),walk:()=>c(()=>import(`./walk-DtiQIBHr.js`),__vite__mapDeps([8,9])),typing:()=>c(()=>import(`./typing-B1ASHzTU.js`),__vite__mapDeps([10,11])),claw:()=>c(()=>import(`./claw-DrYAjwAc.js`),__vite__mapDeps([12,13,14,15])),water:()=>c(()=>import(`./water-Nv-sAUxn.js`),__vite__mapDeps([16,17,18])),playground:()=>c(()=>import(`./playground-ahZB2D69.js`),__vite__mapDeps([19,13,14,20])),figure:()=>c(()=>import(`./figure-_OYeIHGe.js`),__vite__mapDeps([21,22])),character:()=>c(()=>import(`./character-CZioMGBf.js`),__vite__mapDeps([23,13,24])),snow:()=>c(()=>import(`./snow-xiZu1x06.js`),__vite__mapDeps([25,17,26]))}[u]().then(()=>{u!==`figure`&&u!==`character`&&d(u)})}else document.body.dataset.screen=`home`,l.innerHTML=`
    <main class="home">
      <header class="home-header"><span class="home-brand"><span aria-hidden="true">✳</span> VIBE CODING WORKSHOP</span><span class="home-edition">작은 인터랙션 모음집</span></header>
      <section class="home-content" aria-labelledby="home-title">
        <div class="home-intro">
          <p class="home-eyebrow">A LITTLE BREAK, A LITTLE PLAY.</p>
          <h1 id="home-title">오늘은, 어떤 기분인가요?</h1>
          <p>클릭하고, 만지고, 눈을 맞추며 잠깐 쉬어가세요.</p>
        </div>
        <div class="experience-list">
          <a class="experience-card card-character" href="?screen=character" aria-labelledby="character-card-title">
            <div class="card-preview preview-character" aria-hidden="true"><span>✧</span><p>Meet <em>Luna.</em></p><small>THE STARLIGHT MUSE · REAL-TIME 3D</small></div>
            <div class="card-copy"><p class="card-number">11 <span>A LITTLE CHARACTER, A LITTLE MAGIC</span></p><h2 id="character-card-title">3D 캐릭터, 루나</h2><p class="card-description">금갈색 트윈테일의 애니메이션풍 미소녀.<br>색을 바꾸고, 눈을 맞추고, 손을 흔들어보세요.</p><span class="card-enter">루나 만나러 가기 <span aria-hidden="true">↗</span></span></div>
          </a>
          <a class="experience-card card-night" href="?screen=fireworks" aria-labelledby="night-card-title">
            <div class="card-preview preview-night" aria-hidden="true">
              <div class="preview-stars"></div><span class="preview-moon"></span>
              <svg viewBox="0 0 420 210" fill="none">${f(132,112,`#c2b2ef`,1.05)}${f(287,88,`#e8c1a2`,.72)}${f(240,175,`#9ccec9`,.45)}</svg>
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
            <div class="card-preview preview-bubbles" aria-hidden="true"><div class="preview-bubble-grid">${Array.from({length:28},()=>`<i></i>`).join(``)}</div><span class="preview-bubble-word">뽁.</span></div>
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
            <div class="card-preview preview-gaze" aria-hidden="true"><div class="preview-orb">${t(`preview`)}</div></div>
            <div class="card-copy">
              <p class="card-number">04 <span>LOOK & WINK</span></p>
              <h2 id="gaze-card-title">캐릭터 눈맞춤</h2>
              <p class="card-description">눈이 마주치면, 찡긋.<br>무지개 헤어 구와 눈을 맞춰보세요.</p>
              <span class="card-enter">눈맞춤 들어가기 <span aria-hidden="true">↗</span></span>
            </div>
          </a>
          <a class="experience-card card-walk" href="?screen=walk" aria-labelledby="walk-card-title">
            <div class="card-preview preview-walk" aria-hidden="true">${n(`walk-preview`)}</div>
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
  `;export{n,t as r,c as t};