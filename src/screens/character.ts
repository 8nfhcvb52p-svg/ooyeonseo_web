import './character.css'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { AnimeCharacter, CHARACTER_PALETTES } from '../anime-character.ts'
import type { Expression, Palette } from '../anime-character.ts'

const icon = {
  star: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m12 2 2.6 6.7 7.1.5-5.5 4.6 1.7 7-5.9-4-5.9 4 1.7-7L2.3 9.2l7.1-.5L12 2Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
  reset: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 10a8 8 0 1 1 1.5 7M4 4v6h6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  photo: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M8 5 6.5 8H3v12h18V8h-3.5L16 5H8Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><circle cx="12" cy="13.5" r="3.5" stroke="currentColor" stroke-width="1.5"/></svg>',
}

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <main class="character-page">
    <header class="character-header">
      <a href="./" class="character-brand" aria-label="워크숍 홈으로">${icon.star}<span>ATELIER <b>LUNA</b><small>A LITTLE CHARACTER, A LITTLE MAGIC.</small></span></a>
      <span class="character-header-note">작은 상상이, 입체가 되는 곳</span>
      <a class="character-home" href="./">워크숍으로 <span aria-hidden="true">↗</span></a>
    </header>
    <div class="character-workspace">
      <section class="character-stage" aria-labelledby="character-title" data-palette="honey">
        <div class="character-stage-grid" aria-hidden="true"></div>
        <div class="character-intro"><p class="character-eyebrow"><span></span> ORIGINAL CHARACTER / No. 011</p><h1 id="character-title">Meet <em>Luna.</em><span>햇살을 닮은 작은 만남</span></h1><p class="character-description">바람에 살랑이는 머릿결, 반짝이는 눈빛.<br>당신만의 색으로 새로운 모습을 만나보세요.</p></div>
        <div class="character-orbit-label" aria-hidden="true"><span>✧</span> MADE OF MOONLIGHT</div>
        <div id="character-canvas" role="img" aria-label="긴 트윈테일, 큰 검은 눈, 헤드폰과 줄무늬 티셔츠의 3D 애니메이션 캐릭터 루나. 드래그하거나 화살표 키로 회전하고, 스크롤 또는 더하기·빼기 키로 확대할 수 있습니다." tabindex="0"></div>
        <div id="character-loading" role="status">별빛을 모으고 있어요…</div>
        <span class="character-edition">LUNA<br><i>the starlight muse</i></span>
        <div class="character-stage-bottom"><span><i></i> REAL-TIME 3D</span><p>드래그로 회전 <b>·</b> 스크롤로 확대</p><button type="button" id="character-reset" aria-label="시점 초기화">${icon.reset}</button></div>
      </section>
      <aside class="character-panel" aria-label="캐릭터 꾸미기">
        <div class="character-panel-heading"><span>MAKE HER YOURS</span><span>✦</span></div>
        <h2>어떤 루나를 만날까요?</h2><p class="character-panel-intro">작은 변화로 달라지는, 오늘의 분위기.</p>
        <section class="character-control"><div class="character-control-title"><h3>01 <span>컬러 팔레트</span></h3><span id="character-palette-name">햇살 허니</span></div><div class="character-palettes">${Object.entries(CHARACTER_PALETTES).map(([key, p]) => `<button type="button" data-palette="${key}" aria-label="${p.name}" aria-pressed="${key === 'honey'}"><span class="character-swatch" style="--swatch:${p.hair};--swatch-dark:${p.accent}"></span><span>${p.name.split(' ')[1]}</span><i aria-hidden="true">✓</i></button>`).join('')}</div></section>
        <section class="character-control"><div class="character-control-title"><h3>02 <span>오늘의 표정</span></h3><span>A LITTLE MOOD</span></div><div class="character-expressions"><button type="button" data-expression="soft" aria-pressed="true"><b aria-hidden="true">•ᴗ•</b><span>방긋</span></button><button type="button" data-expression="happy" aria-pressed="false"><b aria-hidden="true">⌒ᴗ⌒</b><span>활짝</span></button><button type="button" data-expression="wink" aria-pressed="false"><b aria-hidden="true">•ᴗ&lt;</b><span>윙크</span></button></div></section>
        <section class="character-control character-view"><div class="character-control-title"><h3>03 <span>자세히 바라보기</span></h3></div><div class="character-view-options"><button type="button" data-view="full" aria-pressed="true">전체 모습</button><button type="button" data-view="portrait" aria-pressed="false">가까이 보기</button></div><label class="character-toggle"><span>천천히 돌아보기</span><input id="character-rotate" type="checkbox"><span class="character-toggle-track" aria-hidden="true"></span></label></section>
        <button type="button" class="character-wave" id="character-wave"><span>루나에게 인사하기</span><span aria-hidden="true">✧</span></button>
        <button type="button" class="character-save" id="character-save">${icon.photo} 지금 모습 간직하기 <span>PNG ↗</span></button>
        <button type="button" class="character-model-save" id="character-model-save">3D 모델 다운로드 <span>GLB ↓</span></button>
        <div class="character-note">${icon.star}<p>반짝이는 순간은, 아주 가까이에.<br><span>직접 만든 오리지널 3D 캐릭터입니다.</span></p></div>
      </aside>
    </div>
    <footer class="character-footer"><span>상상에 색을 더하고, 천천히 둘러보세요.</span><span>DESIGNED TO BRING A LITTLE WONDER. <b>✧</b></span></footer>
    <p class="character-toast" id="character-toast" role="status" aria-live="polite" hidden></p>
  </main>
`

const container = document.querySelector<HTMLDivElement>('#character-canvas')!
const loading = document.querySelector<HTMLElement>('#character-loading')!
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

function startCharacter() {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  container.append(renderer.domElement)
  renderer.domElement.setAttribute('aria-hidden', 'true')
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(32, 1, .1, 80)
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true; controls.enablePan = false
  controls.minDistance = 1.5; controls.maxDistance = 10
  controls.minPolarAngle = Math.PI * .2; controls.maxPolarAngle = Math.PI * .54
  controls.autoRotateSpeed = .65
  const resetCamera = (portrait = false) => {
    controls.target.set(0, portrait ? 2.97 : 1.74, 0)
    camera.position.set(portrait ? .06 : .32, portrait ? 3.06 : 2.63, portrait ? 2.6 : 7.3)
    controls.update()
  }
  resetCamera()
  scene.add(new THREE.HemisphereLight('#fff9f0', '#c1bac0', 2.5))
  const key = new THREE.DirectionalLight('#fff4e8', 2.5)
  key.position.set(-3, 6, 5); key.castShadow = true
  key.shadow.mapSize.set(2048, 2048); key.shadow.camera.left = -3; key.shadow.camera.right = 3
  key.shadow.camera.top = 4; key.shadow.camera.bottom = -2; key.shadow.normalBias = .025
  scene.add(key)
  const fill = new THREE.DirectionalLight('#e4edff', 1.3); fill.position.set(4, 3, 2); scene.add(fill)
  const rim = new THREE.DirectionalLight('#fff9f1', 1); rim.position.set(-2, 2, -4); scene.add(rim)
  const character = new AnimeCharacter(); scene.add(character.root)
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(.73, .75, .085, 96), new THREE.MeshStandardMaterial({ color: '#e5dfed', roughness: .65 }))
  pedestal.position.y = -.025; pedestal.receiveShadow = true; scene.add(pedestal)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.695, .006, 8, 96), new THREE.MeshStandardMaterial({ color: '#c9b78e', metalness: .45, roughness: .5 }))
  ring.rotation.x = Math.PI / 2; ring.position.y = .021; scene.add(ring)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: .1 }))
  ground.rotation.x = -Math.PI / 2; ground.position.y = -.07; ground.receiveShadow = true; scene.add(ground)
  // A sparse constellation is part of the actual 3D scene.
  const sparkles = new THREE.Group(); scene.add(sparkles)
  for (let i = 0; i < 16; i++) {
    const sparkle = new THREE.Mesh(new THREE.OctahedronGeometry(i % 3 === 0 ? .024 : .013), new THREE.MeshBasicMaterial({ color: i % 2 ? '#c1acd4' : '#d7bb7b', transparent: true, opacity: .7 }))
    const a = i * 2.39996
    sparkle.position.set(Math.cos(a) * (.85 + i % 3 * .11), .4 + i * .16, Math.sin(a) * .55)
    sparkles.add(sparkle)
  }
  const resize = new ResizeObserver(() => {
    const { width, height } = container.getBoundingClientRect()
    if (!width || !height) return
    camera.aspect = width / height; camera.updateProjectionMatrix(); renderer.setSize(width, height)
  })
  resize.observe(container)
  let elapsed = 0, last = performance.now(), disposed = false, toastTimer = 0
  const toast = (message: string) => {
    const element = document.querySelector<HTMLElement>('#character-toast')!
    clearTimeout(toastTimer); element.textContent = message; element.hidden = false
    toastTimer = window.setTimeout(() => { element.hidden = true }, 3000)
  }
  const select = (selector: string, selected: HTMLElement) => document.querySelectorAll<HTMLElement>(selector).forEach(button => button.setAttribute('aria-pressed', String(button === selected)))
  document.querySelectorAll<HTMLButtonElement>('button[data-palette]').forEach(button => button.addEventListener('click', () => {
    const palette = button.dataset.palette as Palette
    character.setPalette(palette); select('button[data-palette]', button)
    document.querySelector('#character-palette-name')!.textContent = CHARACTER_PALETTES[palette].name
    document.querySelector<HTMLElement>('.character-stage')!.dataset.palette = palette
  }))
  document.querySelectorAll<HTMLButtonElement>('[data-expression]').forEach(button => button.addEventListener('click', () => {
    character.setExpression(button.dataset.expression as Expression); select('[data-expression]', button)
  }))
  document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(button => button.addEventListener('click', () => {
    resetCamera(button.dataset.view === 'portrait'); select('[data-view]', button)
  }))
  document.querySelector('#character-reset')!.addEventListener('click', () => {
    resetCamera(); select('[data-view]', document.querySelector('[data-view="full"]')!)
    const rotate = document.querySelector<HTMLInputElement>('#character-rotate')!; rotate.checked = false; controls.autoRotate = false
  })
  document.querySelector('#character-wave')!.addEventListener('click', () => { character.wave(elapsed); toast('루나가 반갑게 손을 흔들어요. ✧') })
  document.querySelector('#character-rotate')!.addEventListener('change', event => { controls.autoRotate = (event.target as HTMLInputElement).checked })
  document.querySelector('#character-save')!.addEventListener('click', () => {
    const background = scene.background
    scene.background = new THREE.Color('#f1edf5'); renderer.render(scene, camera)
    const link = document.createElement('a'); link.download = 'atelier-luna.png'; link.href = renderer.domElement.toDataURL('image/png'); link.click()
    scene.background = background; renderer.render(scene, camera); toast('루나의 모습을 이미지로 저장했어요.')
  })
  document.querySelector<HTMLButtonElement>('#character-model-save')!.addEventListener('click', async event => {
    const button = event.currentTarget as HTMLButtonElement
    button.disabled = true; button.setAttribute('aria-busy', 'true')
    try {
      const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js')
      const file = await new GLTFExporter().parseAsync(character.root, { binary: true }) as ArrayBuffer
      const url = URL.createObjectURL(new Blob([file], { type: 'model/gltf-binary' }))
      const link = document.createElement('a'); link.download = 'luna-character.glb'; link.href = url; link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 10000)
      toast('3D 모델을 저장했어요. Blender 등에서 열어보세요.')
    } catch (error) { console.error(error); toast('모델을 저장하지 못했어요. 다시 시도해주세요.') }
    finally { button.disabled = false; button.removeAttribute('aria-busy') }
  })
  container.addEventListener('keydown', event => {
    const direction = camera.position.clone().sub(controls.target)
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
      event.preventDefault()
      const spherical = new THREE.Spherical().setFromVector3(direction)
      if (event.key === 'ArrowLeft') spherical.theta -= .12
      if (event.key === 'ArrowRight') spherical.theta += .12
      if (event.key === 'ArrowUp') spherical.phi = Math.max(controls.minPolarAngle, spherical.phi - .08)
      if (event.key === 'ArrowDown') spherical.phi = Math.min(controls.maxPolarAngle, spherical.phi + .08)
      camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(spherical)); controls.update()
    } else if (['+', '=', '-'].includes(event.key)) {
      event.preventDefault()
      direction.setLength(THREE.MathUtils.clamp(direction.length() * (event.key === '-' ? 1.1 : .9), controls.minDistance, controls.maxDistance))
      camera.position.copy(controls.target).add(direction); controls.update()
    }
  })
  const frame = (now: number) => {
    if (disposed) return
    const delta = Math.min((now - last) / 1000, .05); last = now
    if (document.hidden) return
    elapsed += delta
    character.update(elapsed, !reducedMotion.matches)
    if (!reducedMotion.matches) { sparkles.rotation.y = elapsed * .08; sparkles.children.forEach((s, i) => { s.rotation.y = elapsed * .5 + i; s.rotation.z = elapsed * .3 }) }
    controls.update(delta); renderer.render(scene, camera)
  }
  renderer.setAnimationLoop(frame)
  document.addEventListener('visibilitychange', () => {
    last = performance.now()
    if (!disposed) renderer.setAnimationLoop(document.hidden ? null : frame)
  })
  loading.hidden = true
  container.dataset.ready = 'true'
  renderer.domElement.addEventListener('webglcontextlost', event => {
    event.preventDefault(); loading.hidden = false; loading.textContent = '그래픽 연결이 끊어졌어요. 새로고침하면 다시 만날 수 있어요.'
  })
  window.addEventListener('pagehide', event => {
    if (event.persisted) return
    disposed = true; renderer.setAnimationLoop(null); clearTimeout(toastTimer); resize.disconnect(); controls.dispose(); character.dispose()
    scene.traverse(object => { if (object instanceof THREE.Mesh && !character.root.getObjectById(object.id)) { object.geometry.dispose(); (Array.isArray(object.material) ? object.material : [object.material]).forEach(material => material.dispose()) } })
    renderer.dispose()
  })
}

try { startCharacter() } catch (error) {
  console.error(error)
  loading.hidden = false; loading.textContent = '3D 화면을 시작하지 못했어요. 브라우저의 그래픽 가속을 켜고 새로고침해주세요.'
  document.querySelectorAll<HTMLButtonElement | HTMLInputElement>('.character-panel button, .character-panel input, #character-reset').forEach(control => { control.disabled = true })
}
