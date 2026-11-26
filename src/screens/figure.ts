import './figure.css'
import {
  BODIES, COLLECTION_KEY, DEFAULT_FIGURE, DIRECTIONS, DRAFT_KEY, FIGURE_COLORS, HEADS, LEG_DIRECTIONS, LIMBS, NAMES,
  TEXTURES, TRAIT_NAMES, cleanFigure, discoverFigure, figureSignature, graphicStrip, parseCollection, randomFigure, renderFigure, shapeMarkup, validFigure,
} from '../figure-model.ts'
import type { FigureConfig, SavedFigure } from '../figure-model.ts'

type View = 'intro' | 'create' | 'discover' | 'collection'
type Part = 'head' | 'body' | 'arms' | 'legs' | 'color' | 'texture'
const PARTS: Part[] = ['head', 'body', 'arms', 'legs', 'color', 'texture']
const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
const arrow = '<span aria-hidden="true">↗</span>'

class FigureStudio {
  private figure: FigureConfig = { ...DEFAULT_FIGURE }
  private collection: SavedFigure[] = []
  private part: Part = 'head'
  private view: View = 'intro'
  private toastTimer = 0
  private onHash = () => this.route()
  private onStorage = (event: StorageEvent) => {
    if (event.key !== COLLECTION_KEY && event.key !== null) return
    this.loadCollection()
    if (this.view === 'collection') this.render()
    else this.updateSavedState()
  }

  constructor() {
    try { const draft: unknown = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? 'null'); if (validFigure(draft)) this.figure = cleanFigure(draft) } catch { /* The studio also works with storage disabled. */ }
    this.loadCollection()
    $('#app').innerHTML = `<div class="figure-shell"><header class="figure-header"><a class="figure-brand" href="#intro" aria-label="FIGURE STUDIO 소개"><span aria-hidden="true">✳</span> FIGURE STUDIO<sup>®</sup></a><span class="figure-header-note">AN EXPERIMENT IN SHAPE & SELF.</span><nav aria-label="Figure Studio 메뉴"><a href="#create" data-view-link="create">STUDIO</a><a href="#collection" data-view-link="collection">MY COLLECTION <span id="figure-count">0</span></a></nav></header><main id="figure-view"></main><footer class="figure-footer"><a href="./">← 워크숍 모음집</a><span>NO RIGHT SHAPE. ONLY YOUR SHAPE.</span><span>FIGURE STUDIO © 2026</span></footer></div><div class="figure-toast" id="figure-toast" role="status" aria-live="polite" hidden></div>`
    $('.figure-shell').addEventListener('click', event => this.click(event))
    $('.figure-shell').addEventListener('input', event => this.input(event))
    $('.figure-shell').addEventListener('keydown', event => {
      const key = (event as KeyboardEvent).key, target = event.target as HTMLElement
      if (!target.dataset.part || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key)) return
      event.preventDefault()
      const index = PARTS.indexOf(this.part)
      this.part = PARTS[key === 'Home' ? 0 : key === 'End' ? PARTS.length - 1 : (index + (key === 'ArrowRight' ? 1 : -1) + PARTS.length) % PARTS.length]!
      this.refreshOptions(); $(`#figure-tab-${this.part}`).focus()
    })
    window.addEventListener('hashchange', this.onHash)
    window.addEventListener('storage', this.onStorage)
    this.route(false)
  }

  private loadCollection() {
    try { this.collection = parseCollection(localStorage.getItem(COLLECTION_KEY)) } catch { this.collection = [] }
  }

  private route(animate = true) {
    const hash = location.hash.slice(1)
    this.view = ['create', 'discover', 'collection'].includes(hash) ? hash as View : 'intro'
    this.render()
    const main = $('#figure-view')
    if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) main.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 340, easing: 'cubic-bezier(.2,.7,.2,1)' })
    window.scrollTo({ top: 0, behavior: 'instant' })
    if (animate) main.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
  }

  private go(view: View) {
    if (location.hash === `#${view}`) this.route()
    else location.hash = view
  }

  private render() {
    document.body.dataset.figureView = this.view
    document.title = `${this.view === 'intro' ? 'FIGURE STUDIO' : { create: 'CREATE YOUR FIGURE', discover: 'DISCOVER YOUR FIGURE', collection: 'MY COLLECTION' }[this.view]} · FIGURE STUDIO`
    $('#figure-view').innerHTML = this.view === 'intro' ? this.intro() : this.view === 'create' ? this.create() : this.view === 'discover' ? this.discover() : this.archive()
    $('.figure-shell').querySelectorAll<HTMLAnchorElement>('[data-view-link]').forEach(link => {
      if (link.dataset.viewLink === this.view) link.setAttribute('aria-current', 'page')
      else link.removeAttribute('aria-current')
    })
    this.updateSavedState()
  }

  private intro() {
    return `<section class="figure-intro"><div class="figure-intro-top"><span>EVERY SHAPE HAS A PERSONALITY.</span><span>INTERACTIVE ART PROJECT — VOL. 10</span></div><div class="figure-hero"><div class="figure-hero-title"><h1 tabindex="-1">FIGURE<br><span>STUDIO</span><i aria-hidden="true">®</i></h1><span class="figure-title-spark" aria-hidden="true">✳</span></div><div class="figure-hero-copy"><span class="figure-small-index">(01 — ∞)</span><h2>A SHAPE<br>OF YOUR OWN.</h2><p>동그라미 하나, 조금 삐뚤어진 팔.<br>정해진 모양 없이, 나를 닮은 무언가.</p><p>도형을 고르고 자유롭게 조합해 보세요.<br>완성된 형태 속에서<br>새로운 캐릭터의 이야기를 발견해요.</p><a class="figure-start" href="#create"><span>LET’S MAKE<br>A FIGURE</span><strong>START ${arrow}</strong></a></div></div><div class="figure-intro-art">${graphicStrip()}</div><div class="figure-intro-bottom"><span>CHOOSE. COMBINE. DISCOVER.</span><p>심리검사가 아닌, 도형으로 발견하는 창의적인 자화상.</p><span>SCROLL INTO YOURSELF ↗</span></div></section>`
  }

  private pageTitle(index: string, title: string, copy: string) {
    return `<div class="figure-page-title"><p>${index} / FIGURE STUDIO</p><div><h1 tabindex="-1">${title}</h1><span>${copy}</span></div></div>`
  }

  private create() {
    return `<section class="figure-create">${this.pageTitle('01', 'CREATE YOUR FIGURE<span class="figure-pink">.</span>', '모양을 고르고, 연결하고, 나만의 균형을 찾아보세요.')}<div class="figure-workspace"><div class="figure-canvas-wrap"><div class="figure-stage" id="figure-stage"><span class="figure-stage-label">LIVE COMPOSITION</span><span class="figure-stage-cross" aria-hidden="true">+</span><div id="figure-preview">${renderFigure(this.figure)}</div><span class="figure-stage-caption" id="figure-composition">${this.composition()}</span><span class="figure-stage-edition">ONE OF A KIND ↗</span></div><div class="figure-canvas-tools"><span><i></i>작은 변화가 새로운 캐릭터를 만들어요.</span><div><button type="button" data-action="random">↝ RANDOM</button><button type="button" data-action="reset">↺ RESET</button></div></div></div><aside class="figure-controls" aria-label="캐릭터 제작 도구"><div class="figure-control-heading"><span>THE BUILDING BLOCKS</span><span>06 ELEMENTS</span></div><div class="figure-part-tabs" role="tablist" aria-label="편집할 파츠">${PARTS.map((part, i) => `<button type="button" role="tab" id="figure-tab-${part}" data-part="${part}" tabindex="${part === this.part ? 0 : -1}" aria-selected="${part === this.part}" aria-controls="figure-options"><span>0${i + 1}</span>${part.toUpperCase()}</button>`).join('')}</div><div id="figure-options" role="tabpanel" aria-labelledby="figure-tab-${this.part}">${this.options()}</div><div class="figure-complete-block"><p>마음에 드는 모양을 찾았나요?</p><button type="button" class="figure-primary" data-action="complete">COMPLETE ${arrow}</button></div></aside></div><p class="figure-under-note"><span>NOT PERFECT. JUST PERSONAL.</span> 정답은 없어요. 당신이 고른 조합이 하나의 이야기가 됩니다.</p></section>`
  }

  private composition() { return `${NAMES[this.figure.head]} / ${NAMES[this.figure.body]} / ${this.figure.color.toUpperCase()}` }

  private choice(key: keyof FigureConfig, values: readonly string[], icons = false) {
    return `<div class="figure-choices ${icons ? 'has-icons' : ''}">${values.map(value => `<button type="button" data-figure-key="${key}" data-value="${value}" aria-pressed="${this.figure[key] === value}">${icons ? this.icon(value) : ''}<span>${NAMES[value]}</span></button>`).join('')}</div>`
  }

  private icon(value: string) {
    if (['straight', 'curve', 'bent'].includes(value)) {
      return `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${value === 'straight' ? 'M25 15 75 85' : value === 'curve' ? 'M25 15Q85 15 50 85' : 'M25 15 70 42 38 85'}" fill="none" stroke="currentColor" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></svg>`
    }
    return `<svg viewBox="0 0 100 100" aria-hidden="true" fill="currentColor">${shapeMarkup(value)}</svg>`
  }

  private range(key: 'armLength' | 'legLength', min: number, max: number) {
    return `<div class="figure-range-title"><label for="figure-${key}">LENGTH <span>길이</span></label><output id="figure-output-${key}" for="figure-${key}">${this.figure[key]}</output></div><input id="figure-${key}" type="range" min="${min}" max="${max}" value="${this.figure[key]}" data-range="${key}"><div class="figure-range-ends"><span>SHORT</span><span>LONG</span></div>`
  }

  private options() {
    const subtitles = { head: '캐릭터의 첫인상을 만드는 모양.', body: '이 친구는 어떤 중심을 가졌을까요?', arms: '어디로, 얼마나 멀리 손을 뻗을까요?', legs: '캐릭터만의 걸음과 균형을 찾아요.', color: '하나의 색으로 전하는 오늘의 기분.', texture: '같은 모양에도 다른 표정이 생겨요.' }
    const index = PARTS.indexOf(this.part) + 1
    let content = ''
    if (this.part === 'head') content = this.choice('head', HEADS, true)
    if (this.part === 'body') content = this.choice('body', BODIES, true)
    if (this.part === 'arms') content = `<h3 class="figure-option-label">SHAPE <span>선 모양</span></h3>${this.choice('armShape', LIMBS, true)}${this.range('armLength', 45, 140)}<h3 class="figure-option-label">DIRECTION <span>방향</span></h3>${this.choice('armDirection', DIRECTIONS)}`
    if (this.part === 'legs') content = `<h3 class="figure-option-label">SHAPE <span>선 모양</span></h3>${this.choice('legShape', LIMBS, true)}${this.range('legLength', 65, 150)}<h3 class="figure-option-label">DIRECTION <span>방향</span></h3>${this.choice('legDirection', LEG_DIRECTIONS)}`
    if (this.part === 'color') content = `<div class="figure-swatches">${FIGURE_COLORS.map(color => `<button type="button" style="--swatch:${color}" data-figure-key="color" data-value="${color}" aria-label="${color}" aria-pressed="${this.figure.color === color}"><span aria-hidden="true">${this.figure.color === color ? '✓' : ''}</span></button>`).join('')}</div><div class="figure-custom-color"><label for="figure-color">YOUR OWN COLOR <span>직접 골라도 좋아요.</span></label><input id="figure-color" type="color" value="${this.figure.color}" aria-label="사용자 지정 색상"><output id="figure-color-code">${this.figure.color.toUpperCase()}</output></div>`
    if (this.part === 'texture') content = `<div class="figure-textures">${TEXTURES.map(texture => `<button type="button" data-figure-key="texture" data-value="${texture}" aria-pressed="${this.figure.texture === texture}"><i class="figure-texture-sample texture-${texture}" aria-hidden="true"></i><span>${NAMES[texture]}<small>${{ plain: 'SOLID', noise: 'GRAIN', pattern: 'HALFTONE' }[texture]}</small></span><b aria-hidden="true">${this.figure.texture === texture ? '●' : '○'}</b></button>`).join('')}</div>`
    return `<div class="figure-option-intro"><span>0${index} / ${this.part.toUpperCase()}</span><p>${subtitles[this.part]}</p></div>${content}`
  }

  private discover() {
    const result = discoverFigure(this.figure)
    return `<section class="figure-discover">${this.pageTitle('02', 'DISCOVER YOUR FIGURE<span class="figure-pink">.</span>', '당신의 도형에서 발견한, 하나의 작은 이야기.')}<div class="figure-result-layout"><div class="figure-result-art"><span>YOUR ONE-OF-A-KIND FIGURE</span>${renderFigure(this.figure)}<div><span>COMPOSED BY YOU.</span><span>${this.figure.color.toUpperCase()} / ${this.figure.texture.toUpperCase()}</span></div></div><div class="figure-result-copy"><p class="figure-result-eyebrow">MEET YOUR FIGURE TYPE ↗</p><h2>${result.title.replace('THE ', 'THE<br>')}</h2><h3>${result.korean}</h3><p class="figure-result-description">${result.description}</p><div class="figure-traits">${result.ranked.map(trait => `<div><span>${TRAIT_NAMES[trait]}</span><i><b style="width:${Math.round(result.scores[trait] / 18 * 100)}%"></b></i><span>${result.scores[trait] >= 9 ? 'BOLD' : result.scores[trait] >= 5 ? 'PRESENT' : 'SUBTLE'}</span></div>`).join('')}</div><p class="figure-art-note">도형과 색, 몸짓을 읽는 창의적인 해석이에요.<br>실제 성격을 판단하는 심리검사가 아닙니다.</p><div class="figure-result-actions"><button type="button" class="figure-primary" data-action="save" id="figure-save">SAVE TO COLLECTION ${arrow}</button><button type="button" class="figure-secondary" data-action="again">CREATE AGAIN ${arrow}</button></div><div class="figure-result-links"><a href="#create">← 수정하기</a><button type="button" data-action="download">SVG 이미지 다운로드 ↓</button></div></div></div><div class="figure-reading-title"><h2>HOW WE READ YOUR FIGURE</h2><span>모양에서 이야기로.</span></div><div class="figure-readings">${result.readings.map((reading, i) => `<article><span>0${i + 1} / ${reading.label}</span><p>${reading.text}</p></article>`).join('')}</div></section>`
  }

  private archive() {
    const count = String(this.collection.length).padStart(2, '0')
    return `<section class="figure-collection">${this.pageTitle('03', 'MY COLLECTION<span class="figure-pink">.</span>', '각기 다른 모양, 각기 다른 이야기.')}<div class="figure-archive-top"><span>${count} FIGURES COLLECTED</span><a href="#create">+ CREATE A NEW FIGURE</a></div>${this.collection.length ? `<div class="figure-collection-grid">${this.collection.map((item, i) => {
      const type = discoverFigure(item.figure)
      const date = new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Seoul' }).format(new Date(item.createdAt))
      return `<button type="button" class="figure-collection-card" data-open="${item.id}" aria-label="${type.korean} 다시 보기"><div class="figure-card-art"><span>FIGURE / ${String(i + 1).padStart(3, '0')}</span>${renderFigure(item.figure)}<i aria-hidden="true">↗</i></div><div class="figure-card-caption"><div><h2>${type.title}</h2><p>${type.korean}</p></div><span>${date}</span></div></button>`
    }).join('')}</div>` : `<div class="figure-empty"><div aria-hidden="true">${this.icon('circle')}${this.icon('triangle')}${this.icon('square')}</div><h2>아직 이름 없는 모양들.</h2><p>첫 번째 캐릭터를 만들고 저장해 보세요.<br>당신만의 작은 도형 전시가 시작됩니다.</p><a class="figure-primary" href="#create">CREATE YOUR FIRST FIGURE ${arrow}</a></div>`}<p class="figure-storage-note">이 브라우저에 저장된 나만의 컬렉션입니다. 브라우저 데이터를 지우면 함께 삭제됩니다.</p></section>`
  }

  private click(event: Event) {
    const target = (event.target as Element).closest<HTMLElement>('button, [data-action]')
    if (!target) return
    const part = target.dataset.part as Part | undefined
    if (part && PARTS.includes(part)) { this.part = part; this.refreshOptions(); return }
    if (target.dataset.figureKey && target.dataset.value) {
      const next = { ...this.figure, [target.dataset.figureKey]: target.dataset.value }
      if (validFigure(next)) { this.figure = cleanFigure(next); this.updateFigure() }
      return
    }
    const openId = target.dataset.open
    if (openId) { const saved = this.collection.find(item => item.id === openId); if (saved) { this.figure = { ...saved.figure }; this.persistDraft(); this.go('discover') } return }
    const action = target.dataset.action
    if (action === 'random') { this.figure = randomFigure(); this.updateFigure(); this.refreshOptions() }
    if (action === 'reset' || action === 'again') { this.figure = { ...DEFAULT_FIGURE }; this.part = 'head'; this.persistDraft(); if (action === 'again') this.go('create'); else { this.updateFigure(); this.refreshOptions() } }
    if (action === 'complete') { this.persistDraft(); this.go('discover') }
    if (action === 'save') this.save()
    if (action === 'download') this.download()
  }

  private input(event: Event) {
    const input = event.target as HTMLInputElement
    const key = input.dataset.range
    if (key === 'armLength' || key === 'legLength') {
      const next = { ...this.figure, [key]: Number(input.value) }
      if (!validFigure(next)) return
      this.figure = cleanFigure(next); $(`#figure-output-${key}`).textContent = input.value; this.updateFigure()
    }
    if (input.id === 'figure-color' && /^#[a-f0-9]{6}$/i.test(input.value)) { this.figure.color = input.value.toLowerCase(); this.updateFigure(); $('#figure-color-code').textContent = input.value.toUpperCase() }
  }

  private refreshOptions() {
    $('.figure-part-tabs').querySelectorAll<HTMLElement>('[data-part]').forEach(tab => { tab.setAttribute('aria-selected', String(tab.dataset.part === this.part)); tab.tabIndex = tab.dataset.part === this.part ? 0 : -1 })
    $('#figure-options').setAttribute('aria-labelledby', `figure-tab-${this.part}`)
    $('#figure-options').innerHTML = this.options()
  }

  private updateFigure() {
    this.persistDraft()
    $('#figure-preview').innerHTML = renderFigure(this.figure)
    $('#figure-composition').textContent = this.composition()
    const colorInput = document.querySelector<HTMLInputElement>('#figure-color')
    if (colorInput) { colorInput.value = this.figure.color; $('#figure-color-code').textContent = this.figure.color.toUpperCase() }
    $('#figure-options').querySelectorAll<HTMLElement>('[data-figure-key]').forEach(button => {
      const selected = String(this.figure[button.dataset.figureKey as keyof FigureConfig]) === button.dataset.value
      button.setAttribute('aria-pressed', String(selected))
      if (button.dataset.figureKey === 'color') button.querySelector('span')!.textContent = selected ? '✓' : ''
      if (button.dataset.figureKey === 'texture') button.querySelector('b')!.textContent = selected ? '●' : '○'
    })
  }

  private persistDraft() { try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(this.figure)) } catch { /* Draft persistence is optional. */ } }

  private updateSavedState() {
    $('#figure-count').textContent = String(this.collection.length)
    const save = document.querySelector<HTMLButtonElement>('#figure-save')
    if (!save) return
    const saved = this.collection.some(item => figureSignature(item.figure) === figureSignature(this.figure))
    save.disabled = saved
    save.innerHTML = saved ? 'SAVED TO COLLECTION <span aria-hidden="true">✓</span>' : `SAVE TO COLLECTION ${arrow}`
  }

  private save() {
    this.loadCollection()
    if (this.collection.some(item => figureSignature(item.figure) === figureSignature(this.figure))) { this.updateSavedState(); this.toast('이미 컬렉션에 있는 캐릭터예요.'); return }
    if (this.collection.length >= 60) { this.toast('컬렉션은 60개까지 보관할 수 있어요. SVG 이미지로 다운로드해 주세요.'); return }
    const id = typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('')
    const item: SavedFigure = { id, createdAt: Date.now(), figure: cleanFigure(this.figure) }
    const next = [...this.collection, item]
    try { localStorage.setItem(COLLECTION_KEY, JSON.stringify(next)); this.collection = next; this.updateSavedState(); this.toast('나만의 컬렉션에 저장했어요. MY COLLECTION에서 다시 만나요.') }
    catch { this.toast('브라우저 저장 공간을 사용할 수 없어요. SVG 이미지로 다운로드해 주세요.') }
  }

  private download() {
    const svg = renderFigure(this.figure, { export: true, label: discoverFigure(this.figure).title })
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
    const link = document.createElement('a'); link.href = url; link.download = `figure-studio-${discoverFigure(this.figure).key.replace('+', '-')}.svg`
    document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000)
  }

  private toast(text: string) {
    const toast = $('#figure-toast'); toast.textContent = text; toast.hidden = false
    clearTimeout(this.toastTimer); this.toastTimer = window.setTimeout(() => { toast.hidden = true }, 4500)
  }

  destroy() { window.removeEventListener('hashchange', this.onHash); window.removeEventListener('storage', this.onStorage); clearTimeout(this.toastTimer) }
}

const studio = new FigureStudio()
if (import.meta.hot) import.meta.hot.dispose(() => studio.destroy())
