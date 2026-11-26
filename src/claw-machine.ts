import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { CHUTE, FLOOR, HOME_Y, RAIL_Y, TOY_COUNT, TOY_SCALE, box, createCabinet, createClaw, createPlush, materials } from './claw-models.ts'
import { ClawPhysics } from './claw-physics.ts'

type Phase = 'idle' | 'lowering' | 'closing' | 'lifting' | 'returning' | 'opening' | 'delivering' | 'resetting'
type Toy = ReturnType<typeof createPlush> & {
  mode: 'floor' | 'held' | 'falling' | 'chute' | 'won'
  velocity: THREE.Vector3
  mapDot: SVGCircleElement
  body: ReturnType<ClawPhysics['create']>
}

const DURATIONS = { idle: 0, lowering: 1.85, closing: .85, lifting: 2.2, returning: 1.7, opening: .9, delivering: 1.65, resetting: 1.1 }
const MESSAGES: Record<Phase, [string, string, string]> = {
  idle: ['YOUR LITTLE MOMENT', '방향키로 인형 위에 집게를 맞춰주세요.', '스페이스바를 누르면 집게가 내려가요.'],
  lowering: ['DOWN WE GO', '천천히 내려가는 중이에요.', '뽑기가 끝날 때까지 조작은 잠시 쉬어가요.'],
  closing: ['HOLD ON, LITTLE FRIEND', '꼭, 조심스럽게 안아볼게요.', '가운데를 잘 맞추면 더 안정적으로 잡혀요.'],
  lifting: ['A LITTLE SUSPENSE', '떨어지지 않게, 살금살금.', '집게가 원래 높이로 올라가고 있어요.'],
  returning: ['ON OUR WAY HOME', '출구를 향해 돌아가는 중이에요.', '조금만 기다려주세요.'],
  opening: ['TIME TO LET GO', '출구 위에서 집게를 펼쳐요.', '잡은 친구가 있다면 아래로 내려올 거예요.'],
  delivering: ['A LITTLE SURPRISE', '작은 출구를 확인해보세요.', '아래쪽 문으로 친구가 나와요.'],
  resetting: ['ONE MORE LITTLE TRY', '집게가 제자리로 돌아가고 있어요.', '곧 다시 움직일 수 있어요.'],
}
const clamp = THREE.MathUtils.clamp
const TRAVEL = { x: 1.1, z: .8 }
const ease = (value: number) => { const t = clamp(value, 0, 1); return t * t * (3 - 2 * t) }

export class ClawMachine {
  private mount: HTMLDivElement
  private scene = new THREE.Scene()
  private renderer: THREE.WebGLRenderer
  private camera = new THREE.PerspectiveCamera(36, 1, .1, 80)
  private controls: OrbitControls
  private m = materials()
  private cabinet = createCabinet(this.m)
  private claw = createClaw(this.m)
  private physics = new ClawPhysics()
  private toys: Toy[] = []
  private held: Toy | null = null
  private candidate: Toy | null = null
  private phase: Phase = 'idle'
  private phaseTime = 0
  private position = new THREE.Vector3(0, HOME_Y, 0)
  private phaseFrom = new THREE.Vector3()
  private descentY = FLOOR + 1.03
  private open = 1
  private stable = true
  private slipAt = .5
  private released = false
  private outcome: 'miss' | 'slipped' | 'won' = 'miss'
  private attempts = 0
  private wins = 0
  private pressed = new Set<string>()
  private lastTime = 0
  private animation = 0
  private disposed = false
  private filling = false
  private sceneDirty = true
  private flapMoving = false
  private worldPosition = new THREE.Vector3()
  private hangingPosition = new THREE.Vector3(0, -.68, 0)
  private hangingEuler = new THREE.Euler()
  private hangingRotation = new THREE.Quaternion()
  private neutralRotation = new THREE.Quaternion()
  private revealRenderer: THREE.WebGLRenderer | null = null
  private revealScene = new THREE.Scene()
  private revealCamera = new THREE.PerspectiveCamera(35, 1, .1, 30)
  private revealEnvironment: THREE.WebGLRenderTarget | null = null
  private revealModel: THREE.Group | null = null
  private revealToy: Toy | null = null
  private revealQueue: Toy[] = []
  private revealTimer: number | undefined
  private revealStarted = 0
  private environment: THREE.WebGLRenderTarget
  private observer: ResizeObserver
  private events = new AbortController()
  private page = document.querySelector<HTMLElement>('.claw-page')!
  private drop = document.querySelector<HTMLButtonElement>('#claw-drop')!
  private directions = [...document.querySelectorAll<HTMLButtonElement>('[data-move]')]
  private refillButton = document.querySelector<HTMLButtonElement>('#claw-refill')!
  private cursor = document.querySelector<SVGGElement>('#claw-map-cursor')!
  private status = document.querySelector<HTMLElement>('#claw-status')!
  private detail = document.querySelector<HTMLElement>('#claw-status-detail')!

  constructor(mount: HTMLDivElement) {
    this.mount = mount
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = .9
    this.renderer.setClearColor('#f4f0e9', 0)
    this.scene.background = new THREE.Color('#f4f0e9')
    this.renderer.domElement.tabIndex = 0
    this.renderer.domElement.setAttribute('aria-label', '3D 인형뽑기. 방향키로 집게를 움직이고 스페이스바로 인형을 뽑으세요. 마우스로 드래그하면 시점을 바꿀 수 있습니다.')
    mount.append(this.renderer.domElement)
    this.camera.position.set(4.8, 6.3, 13.0)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.target.set(0, 3.8, .12)
    this.controls.enableDamping = true
    this.controls.dampingFactor = .08
    this.controls.enablePan = false
    this.controls.minDistance = 8.2
    this.controls.maxDistance = 24
    this.controls.minPolarAngle = .86
    this.controls.maxPolarAngle = 1.4
    this.controls.minAzimuthAngle = -.82
    this.controls.maxAzimuthAngle = .95
    const pmrem = new THREE.PMREMGenerator(this.renderer)
    const room = new RoomEnvironment()
    this.environment = pmrem.fromScene(room, .04)
    this.scene.environment = this.environment.texture
    this.scene.environmentIntensity = .55
    room.dispose()
    pmrem.dispose()
    this.buildStudio()
    this.scene.add(this.cabinet.group, this.claw.group)
    void this.fill()
    this.bindControls()
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(mount)
    this.resize()
    this.syncMechanism()
    this.renderer.render(this.scene, this.camera)
    this.animation = requestAnimationFrame(this.frame)
  }

  private buildStudio() {
    this.scene.add(new THREE.HemisphereLight('#fff7e4', '#b2b7b0', .95))
    const key = new THREE.DirectionalLight('#fff1dc', 2.5)
    key.position.set(-4, 9, 7)
    key.castShadow = true
    key.shadow.mapSize.set(2048, 2048)
    Object.assign(key.shadow.camera, { left: -5, right: 5, top: 7, bottom: -5, near: .5, far: 22 })
    key.shadow.bias = -.0005
    key.shadow.normalBias = .018
    key.shadow.radius = 3
    this.scene.add(key)
    const rim = new THREE.DirectionalLight('#d5e8ff', 1.6)
    rim.position.set(5, 6, -4)
    this.scene.add(rim)
    const interior = new THREE.PointLight('#fff1ce', 7, 6, 2)
    interior.position.set(0, RAIL_Y - .12, .3)
    this.scene.add(interior)
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ color: '#74634d', opacity: .17 }))
    ground.rotation.x = -Math.PI / 2
    ground.receiveShadow = true
    ground.position.y = .005
    this.scene.add(ground)
    for (const x of [-1.42, 1.42]) box(this.scene, [.055, .055, 2.55], [x, RAIL_Y + .04, 0], this.m.metal)
  }

  private async fill() {
    if (this.filling || this.disposed) return
    this.filling = true
    const loading = document.querySelector<HTMLElement>('#claw-loading')!
    loading.hidden = false
    this.drop.disabled = true; this.refillButton.disabled = true
    this.directions.forEach(button => { button.disabled = true })
    const yieldFrame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
    try {
      const dots = document.querySelector<SVGGElement>('#claw-map-toys')!
      this.hideReveal()
      this.revealQueue = []
      for (const toy of this.toys) {
        this.physics.remove(toy.body)
        toy.root.removeFromParent()
        toy.mapDot.remove()
      }
      this.toys = []
      const spots: [number, number][] = []
      for (const z of [-.6, -.2, .2, .6]) for (const x of [-.9, -.3, .3, .9]) {
        if (x > .5 && z > .5) continue
        spots.push([x, z])
      }
      for (let index = 0; index < TOY_COUNT; index++) {
        const [x, z] = spots[index % spots.length]
        const plush = createPlush(index, this.m)
        plush.root.position.set(x + (Math.random() - .5) * .04, FLOOR + 2.5, z + (Math.random() - .5) * .04)
        plush.root.rotation.set(Math.random() * Math.PI * 2, Math.random() * Math.PI * 2, Math.random() * Math.PI * 2)
        const body = this.physics.create(plush.colliders, plush.root.position, plush.root.quaternion)
        this.physics.world.removeBody(body)
        const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
        dot.setAttribute('r', '4.5')
        dot.setAttribute('fill', plush.design.accent)
        dot.setAttribute('stroke', plush.design.color)
        dot.setAttribute('stroke-width', '1.5')
        dots.append(dot)
        this.scene.add(plush.root)
        this.toys.push({ ...plush, mode: 'floor', velocity: new THREE.Vector3(), mapDot: dot, body })
      }
      // Let gravity, wall contacts and toy-to-toy contacts produce the poses.
      // This warm-up runs before the loading screen is removed.
      for (let tick = 0; tick < TOY_COUNT * 28 + 1440; tick++) {
        if (tick % 60 === 59) { await yieldFrame(); if (this.disposed) return }
        if (tick % 28 === 0 && tick / 28 < this.toys.length) this.physics.world.addBody(this.toys[tick / 28].body)
        this.physics.world.step(1 / 120)
        if (tick % 120 === 119 && tick < TOY_COUNT * 28 + 720) for (const toy of this.toys) {
          if (toy.body.world && (toy.body.position.y < FLOOR - .4 || Math.abs(toy.body.position.x) > 1.65 || Math.abs(toy.body.position.z) > 1.32)) {
            toy.body.position.set(-.7 + Math.random() * .7, FLOOR + 2.0, -.6 + Math.random() * .5)
            toy.body.velocity.set(0, 0, 0)
            toy.body.aabbNeedsUpdate = true
            toy.body.wakeUp()
          }
        }
      }
      for (let round = 0; round < 3; round++) {
        const escaped = this.toys.filter(toy => toy.body.position.y < FLOOR + .1 || Math.abs(toy.body.position.x) > 1.6 || Math.abs(toy.body.position.z) > 1.3)
        if (!escaped.length) break
        for (const toy of escaped) {
          toy.body.position.set(-.5, FLOOR + 1.7, -.6)
          toy.body.velocity.set(0, 0, 0)
          toy.body.angularVelocity.set(0, 0, 0)
          toy.body.aabbNeedsUpdate = true
          toy.body.wakeUp()
        }
        for (let tick = 0; tick < 600; tick++) {
          this.physics.world.step(1 / 120)
          if (tick % 60 === 59) { await yieldFrame(); if (this.disposed) return }
        }
      }
      this.toys.forEach(toy => this.physics.sync(toy.body, toy.root))
      this.updateToys(0)
      this.updateRemaining()
      this.setPhase('idle')
      loading.hidden = true
    } catch (error) {
      console.error('Claw initialization:', error)
      loading.textContent = '인형을 준비하지 못했어요. 새로고침하면 다시 시작할 수 있어요.'
    } finally { this.filling = false; this.sceneDirty = true; this.lastTime = 0 }
  }

  private bindControls() {
    const signal = this.events.signal
    window.addEventListener('keydown', event => {
      if (event.ctrlKey || event.altKey || event.metaKey) return
      if ((event.target as HTMLElement)?.closest('input, textarea, select, [contenteditable]')) return
      const direction = event.key.startsWith('Arrow')
      if (!direction && event.code !== 'Space') return
      event.preventDefault()
      if (this.phase !== 'idle' || this.revealToy) return
      if (direction) this.pressed.add(event.key)
      else if (!event.repeat) this.start()
    }, { signal })
    window.addEventListener('keyup', event => { this.pressed.delete(event.key); this.sceneDirty = true }, { signal })
    const releaseKeys = () => { this.pressed.clear(); this.lastTime = 0; this.sceneDirty = true }
    window.addEventListener('blur', releaseKeys, { signal })
    document.addEventListener('visibilitychange', () => {
      releaseKeys()
      if (document.hidden) { cancelAnimationFrame(this.animation); this.animation = 0 }
      else if (!this.disposed && !this.animation) this.animation = requestAnimationFrame(this.frame)
    }, { signal })
    for (const button of this.directions) {
      button.addEventListener('pointerdown', event => {
        if (this.phase !== 'idle') return
        event.preventDefault()
        button.setPointerCapture(event.pointerId)
        this.pressed.add(button.dataset.move!)
      }, { signal })
      const stop = () => { this.pressed.delete(button.dataset.move!); this.sceneDirty = true }
      button.addEventListener('pointerup', stop, { signal })
      button.addEventListener('pointercancel', stop, { signal })
      button.addEventListener('lostpointercapture', stop, { signal })
      button.addEventListener('click', event => {
        // Native keyboard activation on the on-screen direction buttons.
        if (event.detail === 0 && this.phase === 'idle') {
          const key = button.dataset.move!
          this.position.x = clamp(this.position.x + (key === 'ArrowLeft' ? -.15 : key === 'ArrowRight' ? .15 : 0), -TRAVEL.x, TRAVEL.x)
          this.position.z = clamp(this.position.z + (key === 'ArrowUp' ? -.15 : key === 'ArrowDown' ? .15 : 0), -TRAVEL.z, TRAVEL.z)
          this.sceneDirty = true
        }
      }, { signal })
    }
    this.drop.addEventListener('click', () => this.start(), { signal })
    this.refillButton.addEventListener('click', () => {
      if (this.filling || this.phase !== 'idle') return
      void this.fill().then(() => { if (!this.disposed) this.status.textContent = '새 친구들이 기다리고 있어요. 다시 뽑아볼까요?' })
    }, { signal })
    this.renderer.domElement.addEventListener('webglcontextlost', event => {
      event.preventDefault()
      cancelAnimationFrame(this.animation)
      this.drop.disabled = true
      this.directions.forEach(button => { button.disabled = true })
      const loading = document.querySelector<HTMLElement>('#claw-loading')!
      loading.hidden = false
      loading.textContent = '3D 화면이 잠시 멈췄어요. 새로고침하면 다시 시작할 수 있어요.'
    }, { signal })
    window.addEventListener('pagehide', event => { if (!event.persisted) this.dispose() }, { signal })
  }

  private start() {
    if (this.filling || this.phase !== 'idle' || this.revealToy || !this.toys.some(toy => toy.mode === 'floor')) return
    this.pressed.clear()
    this.attempts++
    document.querySelector<HTMLElement>('#claw-attempts')!.textContent = String(this.attempts).padStart(2, '0')
    this.held = null
    this.released = false
    this.outcome = 'miss'
    const available = this.toys.filter(toy => toy.mode === 'floor' && Math.hypot(toy.root.position.x - this.position.x, toy.root.position.z - this.position.z) < .49)
    // Pick the exposed head at the top of the pile, not a buried toy whose
    // center happens to be closer in the horizontal plane.
    this.candidate = available.reduce<Toy | null>((closest, toy) => {
      const distance = Math.hypot(toy.root.position.x - this.position.x, toy.root.position.z - this.position.z)
      const bestDistance = closest ? Math.hypot(closest.root.position.x - this.position.x, closest.root.position.z - this.position.z) : Infinity
      return !closest || toy.root.position.y - distance * .5 > closest.root.position.y - bestDistance * .5 ? toy : closest
    }, null)
    this.descentY = clamp(this.candidate ? this.candidate.root.position.y + .68 : FLOOR + .63, FLOOR + .55, HOME_Y - .14)
    this.setPhase('lowering')
  }

  private setPhase(phase: Phase) {
    this.phase = phase
    this.phaseTime = 0
    this.phaseFrom.copy(this.position)
    this.page.dataset.phase = phase
    const locked = phase !== 'idle'
    this.drop.disabled = locked || !!this.revealToy || !this.toys.some(toy => toy.mode === 'floor')
    this.directions.forEach(button => { button.disabled = locked || !!this.revealToy; button.classList.remove('is-pressed') })
    this.refillButton.disabled = locked || !!this.revealToy
    document.querySelector<HTMLElement>('#claw-drop-text')!.textContent = locked ? '작은 행운을 기다리는 중' : '이 친구, 뽑아볼래요'
    const [label, message, detail] = MESSAGES[phase]
    document.querySelector<HTMLElement>('#claw-phase-label')!.textContent = label
    this.status.textContent = message
    this.detail.textContent = detail
    if (phase === 'idle') {
      this.pressed.clear()
      if (this.outcome === 'won') {
        this.status.textContent = '성공! 작은 친구가 출구로 나왔어요.'
        this.detail.textContent = '아래쪽 출구를 확인하고, 다음 친구도 만나보세요.'
      } else if (this.attempts) {
        this.status.textContent = this.outcome === 'slipped' ? '앗, 아깝게 미끄러졌어요. 한 번 더?' : '조금 비껴갔네요. 가운데를 노려볼까요?'
      }
    }
  }

  private grip() {
    if (!this.candidate) return
    const distance = Math.hypot(this.candidate.root.position.x - this.position.x, this.candidate.root.position.z - this.position.z)
    if (distance > .51 || Math.abs(this.candidate.root.position.y - (this.position.y - .68)) > .4) return
    const alignment = clamp(1 - distance / .51, 0, 1)
    if (Math.random() > .55 + .42 * alignment) return
    this.held = this.candidate
    this.held.mode = 'held'
    this.physics.remove(this.held.body)
    this.claw.hub.attach(this.held.root)
    this.stable = Math.random() < .28 + .65 * alignment
    this.slipAt = .26 + Math.random() * .48
    this.status.textContent = this.stable ? '잘 잡았어요. 이대로 올라가볼게요!' : '살짝 불안해요. 조금만 버텨줘…'
  }

  private release(mode: 'falling' | 'chute') {
    if (!this.held) return
    const toy = this.held
    this.scene.attach(toy.root)
    toy.mode = mode
    toy.velocity.set(mode === 'falling' ? (Math.random() - .5) * .6 : 0, -.1, mode === 'falling' ? (Math.random() - .5) * .5 : 0)
    this.held = null
    if (mode === 'falling') {
      this.physics.resume(toy.body, toy.root)
      this.outcome = 'slipped'
      this.status.textContent = '앗, 손끝에서 미끄러졌어요!'
      this.detail.textContent = '떨어진 친구는 기계 안에서 다시 기다려요.'
    }
  }

  private registerWin(toy: Toy) {
    toy.mode = 'won'
    toy.root.position.set(1.02, .85, 1.77)
    toy.root.rotation.set(0, .25, 0)
    toy.root.scale.setScalar(TOY_SCALE)
    this.outcome = 'won'
    this.wins++
    document.querySelector<HTMLElement>('#claw-wins')!.textContent = String(this.wins).padStart(2, '0')
    document.querySelector<HTMLElement>('#claw-collection-note')!.textContent = `${toy.design.name}이 출구로 나왔어요. 오늘의 ${this.wins}번째 친구예요!`
    this.status.textContent = `${toy.design.name}, 만나서 반가워!`
    this.updateRemaining()
    this.showReveal(toy)
  }

  private showReveal(toy: Toy) {
    if (this.revealToy) { this.revealQueue.push(toy); return }
    const overlay = document.querySelector<HTMLElement>('#claw-prize-reveal')!
    const mount = document.querySelector<HTMLElement>('#claw-prize-model')!
    if (!this.revealRenderer) {
      this.revealRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
      this.revealRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7))
      this.revealRenderer.toneMapping = THREE.ACESFilmicToneMapping
      this.revealRenderer.toneMappingExposure = .94
      this.revealRenderer.setClearColor('#000000', 0)
      mount.append(this.revealRenderer.domElement)
      this.revealScene.add(new THREE.HemisphereLight('#fff5f5', '#7786ad', 1.2))
      const key = new THREE.DirectionalLight('#ffffff', 2.3)
      key.position.set(-3, 4, 5)
      this.revealScene.add(key)
      const generator = new THREE.PMREMGenerator(this.revealRenderer)
      const room = new RoomEnvironment()
      this.revealEnvironment = generator.fromScene(room, .04)
      this.revealScene.environment = this.revealEnvironment.texture
      this.revealScene.environmentIntensity = .5
      room.dispose(); generator.dispose()
    }
    this.revealToy = toy
    this.pressed.clear()
    this.drop.disabled = true
    this.refillButton.disabled = true
    this.directions.forEach(button => { button.disabled = true })
    this.revealModel = toy.root.clone(true)
    this.revealModel.visible = true
    this.revealModel.position.set(0, 0, 0)
    this.revealModel.rotation.set(0, -.12, 0)
    this.revealScene.add(this.revealModel)
    const bounds = new THREE.Box3().setFromObject(this.revealModel)
    const center = bounds.getCenter(new THREE.Vector3())
    const size = bounds.getSize(new THREE.Vector3())
    this.revealModel.position.sub(center)
    overlay.hidden = false
    overlay.style.setProperty('--prize-accent', toy.design.accent)
    document.querySelector<HTMLElement>('#claw-prize-name')!.textContent = toy.design.name
    const width = mount.clientWidth, height = mount.clientHeight
    this.revealRenderer.setSize(width, height, false)
    this.revealCamera.aspect = width / height
    this.revealCamera.updateProjectionMatrix()
    const fit = Math.max(size.y, size.x / this.revealCamera.aspect)
    this.revealCamera.position.set(0, .04, fit * 1.24 / (2 * Math.tan(THREE.MathUtils.degToRad(17.5))))
    this.revealCamera.lookAt(0, 0, 0)
    this.revealStarted = performance.now()
    this.revealRenderer.render(this.revealScene, this.revealCamera)
    this.revealTimer = window.setTimeout(() => {
      this.hideReveal()
      const next = this.revealQueue.shift()
      if (next) this.showReveal(next)
    }, 2000)
  }

  private hideReveal() {
    window.clearTimeout(this.revealTimer)
    document.querySelector<HTMLElement>('#claw-prize-reveal')!.hidden = true
    if (this.revealToy) this.revealToy.root.visible = false
    this.revealToy = null
    this.revealModel?.removeFromParent()
    this.revealModel = null
    this.pressed.clear()
    this.drop.disabled = this.phase !== 'idle' || !this.toys.some(toy => toy.mode === 'floor')
    this.refillButton.disabled = this.phase !== 'idle'
    this.directions.forEach(button => { button.disabled = this.phase !== 'idle' })
  }

  private updateRemaining() {
    const remaining = this.toys.filter(toy => toy.mode !== 'won').length
    document.querySelector<HTMLElement>('#claw-remaining')!.textContent = `${remaining} FRIENDS`
    this.refillButton.hidden = remaining > 0
  }

  private updateToys(dt: number) {
    for (const toy of this.toys) {
      if (toy.mode === 'held') {
        toy.root.position.lerp(this.hangingPosition, Math.min(1, dt * 4))
        const hanging = this.hangingRotation.setFromEuler(this.hangingEuler.set(Math.sin(this.phaseTime * 2.1) * .05, 0, Math.sin(this.phaseTime * 3.3) * (this.stable ? .045 : .17)))
        toy.root.quaternion.slerp(hanging, Math.min(1, dt * 2.4))
      } else if (toy.mode === 'floor' || toy.mode === 'falling') {
        this.physics.sync(toy.body, toy.root)
        if (toy.mode === 'falling' && (toy.body.sleepState === 2 || toy.body.velocity.lengthSquared() < .015)) toy.mode = 'floor'
        if (toy.root.position.y < FLOOR - .4) {
          this.physics.remove(toy.body)
          toy.mode = 'chute'
          toy.velocity.set(0, Math.min(-.1, toy.body.velocity.y), 0)
        }
      } else if (toy.mode === 'chute') {
        toy.velocity.y -= 7.6 * dt
        toy.root.position.addScaledVector(toy.velocity, dt)
        const exit = ease((1.85 - toy.root.position.y) / 1.0)
        toy.root.position.x = THREE.MathUtils.lerp(CHUTE.x, 1.02, exit)
        toy.root.position.z = THREE.MathUtils.lerp(CHUTE.z, 1.77, exit)
        toy.root.quaternion.slerp(this.neutralRotation, Math.min(1, dt * 4))
        toy.root.scale.y = TOY_SCALE * (1 - exit * .12)
        if (toy.root.position.y <= .85) this.registerWin(toy)
      }
      const world = toy.root.getWorldPosition(this.worldPosition)
      const cx = String(100 + world.x / 1.65 * 82), cy = String(71 + world.z / 1.32 * 57)
      if (toy.mapDot.getAttribute('cx') !== cx) toy.mapDot.setAttribute('cx', cx)
      if (toy.mapDot.getAttribute('cy') !== cy) toy.mapDot.setAttribute('cy', cy)
      const display = toy.mode === 'won' || toy.mode === 'chute' ? 'none' : ''
      if (toy.mapDot.style.display !== display) toy.mapDot.style.display = display
    }
  }

  private update(dt: number) {
    this.phaseTime += dt
    const progress = this.phase === 'idle' ? 0 : Math.min(1, this.phaseTime / DURATIONS[this.phase])
    const t = ease(progress)
    switch (this.phase) {
      case 'idle': {
        const dx = Number(this.pressed.has('ArrowRight')) - Number(this.pressed.has('ArrowLeft'))
        const dz = Number(this.pressed.has('ArrowDown')) - Number(this.pressed.has('ArrowUp'))
        const length = Math.hypot(dx, dz) || 1
        this.position.x = clamp(this.position.x + dx / length * dt * .9, -TRAVEL.x, TRAVEL.x)
        this.position.z = clamp(this.position.z + dz / length * dt * .9, -TRAVEL.z, TRAVEL.z)
        this.cabinet.joystick.position.x = .48 + dx * .035
        this.cabinet.joystick.position.z = 1.51 + dz * .035
        break
      }
      case 'lowering':
        if (this.candidate?.mode === 'floor' && Math.hypot(this.candidate.root.position.x - this.position.x, this.candidate.root.position.z - this.position.z) < .55) {
          this.descentY = clamp(this.candidate.root.position.y + .68, FLOOR + .55, HOME_Y - .14)
        }
        this.position.y = THREE.MathUtils.lerp(HOME_Y, this.descentY, t)
        if (progress >= 1) this.setPhase('closing')
        break
      case 'closing':
        this.open = 1 - t
        if (progress >= 1) { this.grip(); this.setPhase('lifting') }
        break
      case 'lifting':
        this.position.y = THREE.MathUtils.lerp(this.descentY, HOME_Y, t)
        if (this.held && !this.stable && progress >= this.slipAt) this.release('falling')
        if (progress >= 1) this.setPhase('returning')
        break
      case 'returning':
        this.position.x = THREE.MathUtils.lerp(this.phaseFrom.x, CHUTE.x, t)
        this.position.z = THREE.MathUtils.lerp(this.phaseFrom.z, CHUTE.z, t)
        if (progress >= 1) this.setPhase('opening')
        break
      case 'opening':
        this.open = t
        if (progress > .55 && !this.released) { this.release('chute'); this.released = true }
        if (progress >= 1) this.setPhase('delivering')
        break
      case 'delivering':
        if (progress >= 1) this.setPhase('resetting')
        break
      case 'resetting':
        this.position.x = THREE.MathUtils.lerp(CHUTE.x, 0, t)
        this.position.z = THREE.MathUtils.lerp(CHUTE.z, 0, t)
        if (progress >= 1) this.setPhase('idle')
        break
    }
    this.syncMechanism()
    this.physics.step(dt)
    this.updateToys(dt)
    const exiting = this.toys.some(toy => toy.mode === 'chute' && toy.root.position.y < 1.5)
    const flapTarget = exiting || this.toys.some(toy => toy.mode === 'won' && toy.root.position.z > 1.5) ? -.58 : 0
    const flap = this.cabinet.flap.rotation.x
    this.cabinet.flap.rotation.x = THREE.MathUtils.damp(flap, flapTarget, 6, dt)
    this.flapMoving = flap !== this.cabinet.flap.rotation.x
    for (const button of this.directions) button.classList.toggle('is-pressed', this.phase === 'idle' && this.pressed.has(button.dataset.move!))
  }

  private syncMechanism() {
    this.claw.hub.position.copy(this.position)
    const cableLength = Math.max(.05, RAIL_Y - .12 - this.position.y)
    this.claw.cable.position.set(this.position.x, this.position.y + cableLength / 2 + .12, this.position.z)
    this.claw.cable.scale.y = cableLength
    this.claw.gantry.position.z = this.position.z
    this.claw.trolley.position.x = this.position.x
    this.claw.trolley.position.z = this.position.z
    this.claw.fingers.forEach(finger => { finger.rotation.z = .06 + this.open * .58 })
    this.cursor.setAttribute('transform', `translate(${100 + this.position.x / 1.65 * 82} ${71 + this.position.z / 1.32 * 57})`)
  }

  private resize() {
    this.sceneDirty = true
    const width = Math.max(1, this.mount.clientWidth)
    const height = Math.max(1, this.mount.clientHeight)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(width, height, false)
    const distance = Math.max(8.9, 6.2 / this.camera.aspect) / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)))
    const direction = this.camera.position.clone().sub(this.controls.target).normalize()
    this.camera.position.copy(this.controls.target).addScaledVector(direction, distance)
    this.controls.update()
  }

  private frame = (time: number) => {
    this.animation = 0
    if (this.disposed || document.hidden) return
    {
      const dt = this.lastTime ? Math.min((time - this.lastTime) / 1000, .05) : 0
      this.lastTime = time
      const moving = this.phase !== 'idle' || this.pressed.size > 0 || this.flapMoving || this.toys.some(toy => toy.mode === 'held' || toy.mode === 'chute' || toy.mode === 'falling' || (toy.mode === 'floor' && toy.body.sleepState !== 2))
      if (!this.filling && (moving || this.sceneDirty)) { this.update(dt); this.sceneDirty = true }
      const cameraChanged = this.controls.update()
      if (this.sceneDirty || cameraChanged) { this.renderer.render(this.scene, this.camera); this.sceneDirty = false }
      if (this.revealModel && this.revealRenderer) {
        this.revealModel.rotation.y = -.12 + Math.sin((time - this.revealStarted) / 900) * .12
        this.revealRenderer.render(this.revealScene, this.revealCamera)
      }
    }
    this.animation = requestAnimationFrame(this.frame)
  }

  private dispose() {
    this.disposed = true
    cancelAnimationFrame(this.animation)
    this.events.abort()
    window.clearTimeout(this.revealTimer)
    this.revealEnvironment?.dispose()
    this.revealRenderer?.dispose()
    this.physics.dispose()
    this.observer.disconnect()
    this.controls.dispose()
    const geometries = new Set<THREE.BufferGeometry>()
    const materials = new Set<THREE.Material>()
    const textures = new Set<THREE.Texture>()
    this.scene.traverse(object => {
      if (!(object instanceof THREE.Mesh || object instanceof THREE.LineSegments)) return
      geometries.add(object.geometry)
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        materials.add(material)
        for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value)
      }
    })
    geometries.forEach(geometry => geometry.dispose())
    materials.forEach(material => material.dispose())
    textures.forEach(texture => texture.dispose())
    this.environment.dispose()
    this.renderer.dispose()
  }
}
