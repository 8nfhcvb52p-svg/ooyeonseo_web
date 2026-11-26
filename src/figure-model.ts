export const FIGURE_COLORS = ['#ff006f', '#ff542e', '#c4e538', '#6354e8', '#00a584', '#181818'] as const
export const HEADS = ['circle', 'triangle', 'square'] as const
export const BODIES = ['dome', 'rectangle', 'trapezoid', 'diamond', 'arch'] as const
export const LIMBS = ['straight', 'curve', 'bent'] as const
export const DIRECTIONS = ['down', 'wide', 'up'] as const
export const LEG_DIRECTIONS = ['parallel', 'wide', 'inward'] as const
export const TEXTURES = ['plain', 'noise', 'pattern'] as const
export interface FigureConfig {
  head: typeof HEADS[number]; body: typeof BODIES[number]
  armShape: typeof LIMBS[number]; armLength: number; armDirection: typeof DIRECTIONS[number]
  legShape: typeof LIMBS[number]; legLength: number; legDirection: typeof LEG_DIRECTIONS[number]
  color: string; texture: typeof TEXTURES[number]
}
export const DEFAULT_FIGURE: FigureConfig = {
  head: 'circle', body: 'dome', armShape: 'curve', armLength: 95, armDirection: 'wide',
  legShape: 'straight', legLength: 110, legDirection: 'wide', color: '#ff006f', texture: 'noise',
}
export const NAMES: Record<string, string> = {
  circle: '원', triangle: '삼각형', square: '사각형', dome: '반원', rectangle: '직사각형', trapezoid: '사다리꼴', diamond: '마름모', arch: '아치',
  straight: '직선', curve: '곡선', bent: '꺾인 선', down: '아래로', wide: '바깥으로', up: '위로', parallel: '나란히', inward: '안쪽으로',
  plain: '기본', noise: '노이즈', pattern: '도트 패턴',
}
export const COLLECTION_KEY = 'figure-studio.collection.v1'
export const DRAFT_KEY = 'figure-studio.draft.v1'
export interface SavedFigure { id: string; createdAt: number; figure: FigureConfig }

export function validFigure(value: unknown): value is FigureConfig {
  if (!value || typeof value !== 'object') return false
  const f = value as FigureConfig
  return HEADS.includes(f.head) && BODIES.includes(f.body) && LIMBS.includes(f.armShape) && LIMBS.includes(f.legShape)
    && DIRECTIONS.includes(f.armDirection) && LEG_DIRECTIONS.includes(f.legDirection) && TEXTURES.includes(f.texture)
    && Number.isInteger(f.armLength) && f.armLength >= 45 && f.armLength <= 140
    && Number.isInteger(f.legLength) && f.legLength >= 65 && f.legLength <= 150
    && typeof f.color === 'string' && /^#[0-9a-f]{6}$/i.test(f.color)
}
export function cleanFigure(f: FigureConfig): FigureConfig {
  return { head: f.head, body: f.body, armShape: f.armShape, armLength: f.armLength, armDirection: f.armDirection, legShape: f.legShape, legLength: f.legLength, legDirection: f.legDirection, color: f.color.toLowerCase(), texture: f.texture }
}
export function figureSignature(f: FigureConfig) { return JSON.stringify(cleanFigure(f)) }
export function randomFigure(): FigureConfig {
  const choose = <T>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)]!
  return { head: choose(HEADS), body: choose(BODIES), armShape: choose(LIMBS), armLength: 45 + Math.floor(Math.random() * 96), armDirection: choose(DIRECTIONS), legShape: choose(LIMBS), legLength: 65 + Math.floor(Math.random() * 86), legDirection: choose(LEG_DIRECTIONS), color: choose(FIGURE_COLORS), texture: choose(TEXTURES) }
}

type Trait = 'curiosity' | 'warmth' | 'structure' | 'momentum'
export const TRAIT_NAMES: Record<Trait, string> = { curiosity: '상상의 각도', warmth: '다정한 곡선', structure: '균형의 감각', momentum: '움직임의 리듬' }
const TYPES: Record<string, { title: string; korean: string; description: string }> = {
  'curiosity+warmth': { title: 'THE CURIOUS SOUL', korean: '호기심 많은 몽상가', description: '낯선 모양에도 먼저 말을 거는 친구. 부드러운 연결 사이로 엉뚱한 상상이 자라나요. 이 캐릭터에게 세상은 아직 펼치지 않은 스케치북 같아요.' },
  'curiosity+structure': { title: 'THE QUIET INVENTOR', korean: '조용한 발명가', description: '익숙한 질서에 작은 질문을 하나 더하는 친구. 차근차근 쌓은 형태 속에 예상 밖의 아이디어를 숨겨요. 오늘도 자기만의 새로운 규칙을 만들고 있어요.' },
  'curiosity+momentum': { title: 'THE BOLD EXPLORER', korean: '대담한 탐험가', description: '정해진 선 바깥으로 한 발 먼저 나서는 친구. 뾰족한 호기심과 열린 몸짓으로 아직 이름 없는 길을 찾아요. 조금 낯선 균형도 멋진 출발이 될 수 있죠.' },
  'warmth+structure': { title: 'THE GENTLE BUILDER', korean: '다정한 설계자', description: '각자의 모양이 편히 머물 자리를 만드는 친구. 부드러움과 단단함 사이에서 자기만의 균형을 찾아요. 작은 연결 하나에도 오래 마음을 담는 캐릭터예요.' },
  'warmth+momentum': { title: 'THE PLAYFUL SPIRIT', korean: '유쾌한 자유인', description: '아무 일 없는 오후에도 작은 춤을 시작하는 친구. 활짝 열린 몸짓과 다정한 선이 만나 주변에 리듬을 전해요. 이 캐릭터에게 즐거움은 함께 움직이는 모양이에요.' },
  'structure+momentum': { title: 'THE BOLD MAKER', korean: '단단한 개척자', description: '단단히 디딘 발끝에서 다음 장면을 그리는 친구. 분명한 형태와 움직임의 힘으로 상상을 하나씩 꺼내 놓아요. 자기만의 속도로 끝내 무언가를 만들어내죠.' },
}
export function discoverFigure(f: FigureConfig) {
  const scores: Record<Trait, number> = { curiosity: 2, warmth: 2, structure: 2, momentum: 2 }
  if (f.head === 'circle') scores.warmth += 4
  if (f.head === 'triangle') { scores.curiosity += 2; scores.momentum += 3 }
  if (f.head === 'square') scores.structure += 4
  if (f.body === 'dome') scores.warmth += 3
  if (f.body === 'rectangle') scores.structure += 3
  if (f.body === 'trapezoid') { scores.momentum += 2; scores.structure++ }
  if (f.body === 'diamond') { scores.curiosity += 3; scores.momentum++ }
  if (f.body === 'arch') { scores.curiosity += 3; scores.warmth++ }
  if (f.armLength > 100) { scores.curiosity++; scores.warmth++ }
  if (f.armDirection === 'up') scores.momentum += 2
  if (f.armDirection === 'wide') scores.warmth += 2
  if (f.armDirection === 'down') scores.structure++
  if (f.legLength > 115) scores.momentum += 2
  if (f.legDirection === 'wide') scores.curiosity++
  if (f.legDirection === 'parallel') scores.structure++
  if (f.legDirection === 'inward') scores.warmth++
  for (const shape of [f.armShape, f.legShape]) {
    if (shape === 'curve') scores.warmth++
    if (shape === 'bent') scores.curiosity += 2
    if (shape === 'straight') scores.structure++
  }
  if (f.texture === 'plain') scores.structure++
  if (f.texture === 'noise') scores.curiosity += 2
  if (f.texture === 'pattern') { scores.structure++; scores.warmth++ }
  const r = parseInt(f.color.slice(1, 3), 16), g = parseInt(f.color.slice(3, 5), 16), b = parseInt(f.color.slice(5, 7), 16)
  if (r > g + 40 && r >= b - 30) scores.momentum++
  else if (g > r + 20) scores.warmth++
  else scores.structure++
  const ranked = (Object.keys(scores) as Trait[]).sort((a, b) => scores[b] - scores[a])
  const order: Trait[] = ['curiosity', 'warmth', 'structure', 'momentum']
  const key = ranked.slice(0, 2).sort((a, b) => order.indexOf(a) - order.indexOf(b)).join('+')
  const headReading = { circle: '둥근 머리는 경계 없이 이어지는 다정함으로 읽었어요.', triangle: '뾰족한 머리는 새로운 방향을 찾는 호기심으로 읽었어요.', square: '반듯한 머리는 흔들림 없는 균형의 감각으로 읽었어요.' }
  const bodyReading = { dome: '반원 몸통의 둥근 지붕은 누군가를 품는 포근함을 떠올리게 해요.', rectangle: '직사각형 몸통의 곧은 축은 차근차근 쌓아가는 질서를 떠올리게 해요.', trapezoid: '넓게 디딘 사다리꼴은 앞으로 나아갈 준비를 하는 모양이에요.', diamond: '마름모의 네 꼭짓점은 여러 방향으로 뻗는 상상처럼 보여요.', arch: '아치의 빈 공간은 새로운 이야기가 드나드는 문처럼 보여요.' }
  return { ...TYPES[key]!, key, scores, ranked, readings: [
    { label: 'HEAD', text: headReading[f.head] },
    { label: 'BODY', text: bodyReading[f.body] },
    { label: 'GESTURE', text: `${NAMES[f.armDirection]} 뻗은 ${NAMES[f.armShape]} 팔과 ${NAMES[f.legDirection]} 놓인 ${NAMES[f.legShape]} 다리에서 ${f.armLength > 100 || f.legLength > 115 ? '더 멀리 닿으려는' : '자기만의 자리를 찾는'} 몸짓을 발견했어요.` },
    { label: 'SURFACE', text: f.texture === 'noise' ? '노이즈의 작은 입자들은 하나로 정리되지 않는 자유로운 상상 같아요.' : f.texture === 'pattern' ? '반복되는 도트는 질서 안에서도 즐거운 리듬을 만들어내요.' : '꾸밈없는 색면은 분명하고 담백한 태도로 읽었어요.' },
  ] }
}

export function parseCollection(raw: string | null): SavedFigure[] {
  if (!raw) return []
  try {
    const records: unknown = JSON.parse(raw)
    if (!Array.isArray(records)) return []
    const seen = new Set<string>()
    return records.filter((item): item is SavedFigure => {
      if (!item || typeof item !== 'object' || typeof item.id !== 'string' || !/^[a-zA-Z0-9-]{1,80}$/.test(item.id) || seen.has(item.id) || !Number.isFinite(item.createdAt) || item.createdAt < 0 || item.createdAt > 8640000000000000 || !validFigure(item.figure)) return false
      seen.add(item.id); return true
    }).slice(0, 60).map(item => ({ id: item.id, createdAt: item.createdAt, figure: cleanFigure(item.figure) }))
  } catch { return [] }
}

let svgId = 0
const anchors = {
  dome: { shoulderX: 67, shoulderY: 315, hipX: 33, hipY: 391 },
  rectangle: { shoulderX: 62, shoulderY: 280, hipX: 33, hipY: 391 },
  trapezoid: { shoulderX: 50, shoulderY: 282, hipX: 45, hipY: 391 },
  diamond: { shoulderX: 65, shoulderY: 310, hipX: 17, hipY: 378 },
  arch: { shoulderX: 69, shoulderY: 300, hipX: 50, hipY: 391 },
}
function limbPath(x: number, y: number, dx: number, dy: number, shape: FigureConfig['armShape'], side: number) {
  if (shape === 'curve') return `M${x} ${y}Q${x + dx * .65 + side * 20} ${y + dy * .2} ${x + dx} ${y + dy}`
  if (shape === 'bent') return `M${x} ${y}L${x + dx * .7 + side * 8} ${y + dy * .25}L${x + dx} ${y + dy}`
  return `M${x} ${y}L${x + dx} ${y + dy}`
}
export function shapeMarkup(shape: string, x = 0, y = 0, size = 100) {
  const shapes: Record<string, string> = {
    circle: '<circle cx="50" cy="50" r="48"/>', triangle: '<path d="M50 2 98 98H2Z"/>', square: '<path d="M2 2h96v96H2Z"/>', rectangle: '<path d="M12 2h76v96H12Z"/>',
    dome: '<path d="M2 98V50a48 48 0 0 1 96 0v48Z"/>', trapezoid: '<path d="M25 2h50l23 96H2Z"/>', diamond: '<path d="m50 0 50 50-50 50L0 50Z"/>',
    arch: '<path d="M2 98V50a48 48 0 0 1 96 0v48H69V50a19 19 0 0 0-38 0v48Z"/>', wedge: '<path d="m1 98 97-78-4 78Z"/>',
    burst: `<path d="${Array.from({ length: 32 }, (_, i) => { const a = i * Math.PI / 16 - Math.PI / 2, r = i % 2 ? 28 : 50; return `${i ? 'L' : 'M'}${50 + Math.cos(a) * r} ${50 + Math.sin(a) * r}` }).join('')}Z"/>`,
  }
  return `<g transform="translate(${x} ${y}) scale(${size / 100})">${shapes[shape] ?? shapes.circle}</g>`
}
export function textureDefs(id: string) {
  // Reproducible vector stippling stays crisp in the studio and exported artwork.
  let seed = 9173
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  const dots = Array.from({ length: 420 }, () => `<circle cx="${(rnd() * 80).toFixed(1)}" cy="${(rnd() * 80).toFixed(1)}" r="${(.25 + rnd() * .95).toFixed(2)}"/>`).join('')
  return `<pattern id="${id}-noise" width="80" height="80" patternUnits="userSpaceOnUse" fill="#111">${dots}</pattern><pattern id="${id}-pattern" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.8" fill="#111" opacity=".55"/></pattern><linearGradient id="${id}-fade" x1="0" y1="0" x2="1" y2="1"><stop offset=".2" stop-color="white" stop-opacity="0"/><stop offset=".68" stop-color="white" stop-opacity=".5"/><stop offset="1" stop-color="white"/></linearGradient>`
}
export function renderFigure(f: FigureConfig, options: { export?: boolean; label?: string } = {}) {
  const id = `fs-${++svgId}`, a = anchors[f.body]
  const arms = [-1, 1].map(side => {
    const dx = side * f.armLength * (f.armDirection === 'wide' ? 1 : f.armDirection === 'up' ? .72 : .32)
    const dy = f.armLength * (f.armDirection === 'wide' ? .1 : f.armDirection === 'up' ? -.75 : .87)
    return `<path d="${limbPath(240 + side * a.shoulderX, a.shoulderY, dx, dy, f.armShape, side)}" fill="none" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>`
  }).join('')
  const legs = [-1, 1].map(side => {
    const dx = side * f.legLength * (f.legDirection === 'wide' ? .38 : f.legDirection === 'inward' ? -.17 : 0)
    return `<path d="${limbPath(240 + side * a.hipX, a.hipY, dx, f.legLength, f.legShape, side)}" fill="none" stroke-width="25" stroke-linecap="square" stroke-linejoin="round"/>`
  }).join('')
  const heads = { circle: '<circle cx="240" cy="164" r="65"/>', triangle: '<path d="m240 87 69 140H171Z"/>', square: '<path d="M180 104h120v121H180Z"/>' }
  const bodies = { dome: '<path d="M170 400v-78a70 70 0 0 1 140 0v78Z"/>', rectangle: '<path d="M176 251h128v149H176Z"/>', trapezoid: '<path d="M196 251h88l37 149H159Z"/>', diamond: '<path d="m240 245 82 77-82 78-82-78Z"/>', arch: '<path d="M165 400v-73a75 75 0 0 1 150 0v73h-50v-60a25 25 0 0 0-50 0v60Z"/>' }
  const silhouette = `${legs}${arms}<path d="M240 215v61" fill="none" stroke-width="25"/>${bodies[f.body]}${heads[f.head]}`
  const eyeY = f.head === 'triangle' ? 184 : 166
  const eyes = `<g fill="${f.color.toLowerCase() === '#181818' || (parseInt(f.color.slice(1, 3), 16) + parseInt(f.color.slice(3, 5), 16) + parseInt(f.color.slice(5, 7), 16)) < 160 ? '#fff' : '#111'}"><ellipse cx="222" cy="${eyeY}" rx="4" ry="8"/><ellipse cx="258" cy="${eyeY}" rx="4" ry="8"/></g>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 600" ${options.export ? 'width="960" height="1200"' : ''} role="img" aria-label="기하학 도형으로 만든 캐릭터"><title>${options.label ?? 'YOUR FIGURE'}</title><defs>${textureDefs(id)}<mask id="${id}-silhouette" maskUnits="userSpaceOnUse" x="0" y="0" width="480" height="600"><g fill="white" stroke="white">${silhouette}</g></mask><mask id="${id}-grain-fade"><rect width="480" height="600" fill="url(#${id}-fade)"/></mask></defs>${options.export ? '<rect width="480" height="600" fill="#faf9f6"/>' : ''}<g class="figure-art"><g fill="${f.color}" stroke="${f.color}">${silhouette}</g>${f.texture !== 'plain' ? `<g mask="url(#${id}-silhouette)"><rect width="480" height="600" fill="url(#${id}-${f.texture})" ${f.texture === 'noise' ? `mask="url(#${id}-grain-fade)"` : ''}/></g>` : ''}${eyes}</g>${options.export ? '<text x="24" y="574" font-family="Arial,sans-serif" font-size="11" fill="#111" letter-spacing="2">FIGURE STUDIO / A SHAPE OF YOUR OWN.</text>' : ''}</svg>`
}

export function graphicStrip() {
  const id = `fs-strip-${++svgId}`
  const shapes = ['triangle', 'dome', 'square', 'circle', 'burst', 'dome', 'wedge', 'arch']
  const sizes = [56, 100, 72, 64, 94, 110, 125, 100]
  const art = shapes.map((shape, i) => shapeMarkup(shape, i * 156 + (130 - sizes[i]!) / 2 + 7, 150 - sizes[i]!, sizes[i]!)).join('')
  return `<svg viewBox="0 0 1240 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>${textureDefs(id)}<mask id="${id}-shapes"><g fill="white">${art}</g></mask></defs><g fill="#ff006f">${art}</g><g mask="url(#${id}-shapes)"><path d="M0 135 1240 70v110H0Z" fill="url(#${id}-noise)"/><path d="m0 175 1240-30v35H0Z" fill="#111"/></g></svg>`
}
