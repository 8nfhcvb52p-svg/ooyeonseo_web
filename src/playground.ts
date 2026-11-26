import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { animateCharacter, animatePlayground, createCharacter, createPlayground, disposeAvatar, disposePlayground } from './playground-models.ts'
import type { CharacterRig, PlaygroundMap } from './playground-models.ts'
import { clamp, RIDES, RIDE_IDS, ridePose } from './playground-shared.ts'
import type { ClientMessage, ParkState, RideId, ServerMessage } from './playground-shared.ts'

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id)! as T
interface Avatar { rig: CharacterRig; name: HTMLDivElement }

export class Playground {
  private scene = new THREE.Scene()
  private camera = new THREE.OrthographicCamera(-25, 25, 20, -20, .1, 180)
  private renderer: THREE.WebGLRenderer
  private controls: OrbitControls
  private map: PlaygroundMap
  private avatars = new Map<string, Avatar>()
  private labels = new Map<RideId, HTMLDivElement>()
  private state: ParkState = { time: 0, players: [], swingPower: .25, seesawAngle: 0, spinnerAngle: 0, spinnerSpeed: .65, springPower: [.06, .06] }
  private receivedAt = performance.now()
  private ws: WebSocket | null = null
  private id = ''
  private nickname = ''
  private entered = false
  private stopped = false
  private retry = 0
  private reconnectTimer = 0
  private connectTimeout = 0
  private toastTimer = 0
  private frame = 0
  private inputTimer = 0
  private lastInputAt = 0
  private keys = new Set<string>()
  private stick = { x: 0, y: 0 }
  private actionHeld = false
  private boardingSpaceHeld = false
  private rosterKey = ''
  private follow = false
  private observer: ResizeObserver
  private cleanups: (() => void)[] = []
  private targetVector = new THREE.Vector3()
  private projectedVector = new THREE.Vector3()
  private avatarLabelVector = new THREE.Vector3()
  private forwardVector = new THREE.Vector3()
  private rightVector = new THREE.Vector3()
  private upVector = new THREE.Vector3(0, 1, 0)

  constructor() {
    const host = el('park-scene')
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.setClearColor('#e5f2fb')
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.NeutralToneMapping; this.renderer.toneMappingExposure = 1
    host.append(this.renderer.domElement)
    this.renderer.domElement.tabIndex = 0
    this.renderer.domElement.setAttribute('aria-label', '놀이터 이동 영역. 방향키로 이동하고 가까이서 스페이스바로 탑승하세요.')
    this.camera.position.set(23, 29, 33)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.target.set(0, .5, 0); this.controls.enableDamping = true; this.controls.enablePan = false
    this.controls.minPolarAngle = .25; this.controls.maxPolarAngle = Math.PI / 2.7
    this.controls.minZoom = .7; this.controls.maxZoom = 3.5; this.controls.rotateSpeed = .5
    this.controls.update()
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#a5bdab', 1.7))
    const sunlight = new THREE.DirectionalLight('#ffffff', 2.5)
    sunlight.position.set(-13, 25, 10); sunlight.castShadow = true
    sunlight.shadow.mapSize.set(2048, 2048)
    Object.assign(sunlight.shadow.camera, { left: -23, right: 23, top: 23, bottom: -23, near: 1, far: 65 })
    sunlight.shadow.normalBias = .035; sunlight.shadow.bias = -.0002
    this.scene.add(sunlight)
    this.map = createPlayground(this.scene)
    this.map.labels.forEach(({ id }) => {
      const label = document.createElement('div'); label.className = 'park-map-label'
      const number = document.createElement('span'); number.textContent = String(RIDE_IDS.indexOf(id) + 1).padStart(2, '0')
      label.append(number, document.createTextNode(RIDES[id].name)); el('park-labels').append(label); this.labels.set(id, label)
    })
    this.observer = new ResizeObserver(() => this.resize()); this.observer.observe(host); this.resize()
    this.bindUI()
    el('park-loading').hidden = true
    el<HTMLDialogElement>('park-entry').showModal()
    this.inputTimer = window.setInterval(() => this.sendInput(), 50)
    let previous = performance.now(), lastUI = 0
    const animate = (now: number) => {
      this.frame = 0
      if (this.stopped || document.hidden) return
      const dt = Math.min((now - previous) / 1000, .1); previous = now
      const time = this.id ? this.state.time + Math.min((now - this.receivedAt) / 1000, .15) : now / 1000
      const renderState = { ...this.state, time, spinnerAngle: this.id ? this.state.spinnerAngle + Math.min((now - this.receivedAt) / 1000, .15) * this.state.spinnerSpeed : time * .65 }
      animatePlayground(this.map, renderState)
      this.updateAvatars(renderState, dt)
      if (this.follow) {
        const me = this.state.players.find(p => p.id === this.id)
        if (me) {
          const delta = this.targetVector.set(me.x, .7, me.z).sub(this.controls.target).multiplyScalar(1 - Math.exp(-dt * 4))
          this.camera.position.add(delta); this.controls.target.add(delta)
        }
      }
      this.controls.update(); this.renderer.render(this.scene, this.camera)
      this.positionLabels()
      if (now - lastUI > 100) { this.updateUI(); lastUI = now }
      this.frame = requestAnimationFrame(animate)
    }
    this.frame = requestAnimationFrame(animate)
    this.listen(document, 'visibilitychange', () => {
      previous = performance.now()
      if (document.hidden) { cancelAnimationFrame(this.frame); this.frame = 0 }
      else if (!this.stopped && !this.frame) this.frame = requestAnimationFrame(animate)
    })
    this.listen(window, 'pagehide', () => this.destroy())
    window.addEventListener('pageshow', event => { if (event.persisted) location.reload() })
  }

  private listen(target: EventTarget, type: string, handler: EventListener) {
    target.addEventListener(type, handler); this.cleanups.push(() => target.removeEventListener(type, handler))
  }

  private resize() {
    const host = el('park-scene'), width = host.clientWidth, height = host.clientHeight
    const aspect = width / Math.max(1, height), halfHeight = Math.max(18.5, 22 / aspect)
    this.camera.left = -halfHeight * aspect; this.camera.right = halfHeight * aspect
    this.camera.top = halfHeight; this.camera.bottom = -halfHeight; this.camera.updateProjectionMatrix()
    this.renderer.setSize(width, height)
  }

  private bindUI() {
    const entry = el<HTMLDialogElement>('park-entry')
    this.listen(entry, 'cancel', event => { if (!this.entered) event.preventDefault() })
    this.listen(el('park-entry-form'), 'submit', event => {
      event.preventDefault()
      const nickname = el<HTMLInputElement>('park-nickname').value.trim()
      if (!nickname) return
      this.nickname = nickname; this.retry = 0
      el<HTMLButtonElement>('park-enter').disabled = true; el('park-entry-error').textContent = ''
      this.connect()
    })
    document.querySelectorAll<HTMLButtonElement>('[data-board]').forEach(button => this.listen(button, 'click', () => this.send({ type: 'mount', ride: button.dataset.board as RideId })))
    this.listen(el('park-board-nearby'), 'click', () => this.boardNearby())
    this.listen(el('park-leave'), 'click', () => { this.resetInput(); this.send({ type: 'leave' }) })
    const action = el<HTMLButtonElement>('park-action')
    this.listen(action, 'pointerdown', event => {
      if (action.disabled) return
      const pointer = event as PointerEvent; pointer.preventDefault(); action.setPointerCapture(pointer.pointerId)
      this.actionHeld = true; action.classList.add('is-active'); this.sendInput()
    })
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) this.listen(action, type, () => { this.actionHeld = false; action.classList.remove('is-active'); this.sendInput() })
    // A keyboard-activated action button also works with Enter.
    this.listen(action, 'keydown', event => { if ((event as KeyboardEvent).key === 'Enter') { this.actionHeld = true; this.sendInput() } })
    this.listen(action, 'keyup', event => { if ((event as KeyboardEvent).key === 'Enter') { this.actionHeld = false; this.sendInput() } })
    this.listen(window, 'keydown', event => {
      const e = event as KeyboardEvent
      if (!this.id || document.querySelector('dialog[open]') || e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey) return
      const key = e.key.toLowerCase()
      if (key === ' ' && e.target instanceof HTMLButtonElement && !['park-action', 'park-board-nearby'].includes(e.target.id)) return
      if (key === ' ') {
        e.preventDefault()
        // A boarding press is consumed until release, even after the server mounts us.
        if (this.boardingSpaceHeld) return
        const me = this.state.players.find(p => p.id === this.id)
        if (!me?.ride) {
          this.boardingSpaceHeld = true
          if (!e.repeat) this.boardNearby()
          return
        }
      }
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', ' '].includes(key)) {
        e.preventDefault()
        if (key !== ' ' && e.target instanceof HTMLButtonElement) this.renderer.domElement.focus({ preventScroll: true })
        this.keys.add(key); this.sendInput()
      }
      if (key === 'e' && !e.repeat) {
        const me = this.state.players.find(p => p.id === this.id)
        if (!me) return
        if (me.ride) this.send({ type: 'leave' })
        else this.boardNearby()
      }
    })
    this.listen(window, 'keyup', event => {
      const key = (event as KeyboardEvent).key.toLowerCase()
      if (key === ' ') this.boardingSpaceHeld = false
      this.keys.delete(key); this.sendInput()
    })
    this.listen(window, 'blur', () => this.resetInput())
    this.listen(document, 'visibilitychange', () => { if (document.hidden) this.resetInput() })
    const joystick = el('park-joystick')
    let pointerId: number | null = null
    const move = (e: PointerEvent) => {
      const rect = joystick.getBoundingClientRect(), radius = rect.width * .32
      const dx = e.clientX - rect.left - rect.width / 2, dy = e.clientY - rect.top - rect.height / 2
      const length = Math.max(radius, Math.hypot(dx, dy))
      this.stick = { x: dx / length, y: dy / length }
      el('park-stick').style.transform = `translate(${this.stick.x * radius}px, ${this.stick.y * radius}px)`
      this.sendInput()
    }
    this.listen(joystick, 'pointerdown', event => {
      const e = event as PointerEvent
      if (pointerId !== null || !this.id) return
      e.preventDefault(); this.renderer.domElement.focus({ preventScroll: true })
      pointerId = e.pointerId; joystick.setPointerCapture(pointerId); move(e)
    })
    this.listen(joystick, 'pointermove', event => { const e = event as PointerEvent; if (e.pointerId === pointerId) move(e) })
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) this.listen(joystick, type, event => {
      if ((event as PointerEvent).pointerId !== pointerId) return
      pointerId = null; this.stick = { x: 0, y: 0 }; el('park-stick').style.transform = ''; this.sendInput()
    })
    this.listen(el('park-camera'), 'click', () => {
      this.follow = !this.follow
      if (!this.id) this.follow = false
      this.camera.zoom = this.follow ? 2 : 1
      if (!this.follow) { const delta = new THREE.Vector3(0, .5, 0).sub(this.controls.target); this.camera.position.add(delta); this.controls.target.add(delta) }
      el('park-camera').setAttribute('aria-label', this.follow ? '놀이터 전체 보기' : '내 캐릭터 가까이 보기')
      this.camera.updateProjectionMatrix()
    })
    for (const [id, factor] of [['park-zoom-in', 1.2], ['park-zoom-out', 1 / 1.2]] as const) this.listen(el(id), 'click', () => { this.camera.zoom = clamp(this.camera.zoom * factor, .7, 3.5); this.camera.updateProjectionMatrix() })
    this.listen(el('park-share'), 'click', () => { this.resetInput(); void this.showInvite() })
    this.listen(el('park-invite-close'), 'click', () => el<HTMLDialogElement>('park-invite').close())
    this.listen(el('park-copy'), 'click', () => { void this.copyInvite() })
  }

  private connect() {
    if (this.stopped) return
    window.clearTimeout(this.reconnectTimer); window.clearTimeout(this.connectTimeout)
    this.ws?.close(); this.id = ''
    this.connectionStatus(this.entered ? '다시 연결하는 중…' : '놀이터에 연결 중…', false)
    const socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/playground-ws`)
    this.ws = socket
    this.connectTimeout = window.setTimeout(() => socket.close(), 8000)
    socket.addEventListener('open', () => { if (this.ws === socket) this.send({ type: 'join', nickname: this.nickname }) })
    socket.addEventListener('message', event => {
      if (this.ws !== socket) return
      let message: ServerMessage
      try { message = JSON.parse(event.data) as ServerMessage } catch { return }
      if (message.type === 'welcome') {
        window.clearTimeout(this.connectTimeout)
        this.id = message.id; this.entered = true; this.retry = 0
        el<HTMLDialogElement>('park-entry').close(); el<HTMLButtonElement>('park-enter').disabled = false
        this.connectionStatus('친구들과 연결됨', true)
        if (window.innerWidth <= 760) {
          this.follow = true; this.camera.zoom = 2; this.camera.updateProjectionMatrix()
          el('park-camera').setAttribute('aria-label', '놀이터 전체 보기')
        }
        this.toast(`${this.nickname}, 어서 와요! 놀이기구로 걸어가 탑승해보세요.`)
      } else if (message.type === 'state') { this.state = message.state; this.receivedAt = performance.now() }
      else if (message.type === 'notice') {
        this.toast(message.message)
        if (!this.id) { el('park-entry-error').textContent = message.message; el<HTMLButtonElement>('park-enter').disabled = false; socket.close() }
      }
    })
    socket.addEventListener('error', () => { /* The close handler explains failures and retries. */ })
    socket.addEventListener('close', () => {
      if (this.ws !== socket || this.stopped) return
      window.clearTimeout(this.connectTimeout)
      this.id = ''; this.state.players = []; this.resetInput(); this.connectionStatus('연결이 끊어졌어요', false)
      if (this.entered) {
        this.toast('연결이 잠시 끊겼어요. 놀이터에 다시 연결하고 있어요.')
        this.reconnectTimer = window.setTimeout(() => this.connect(), Math.min(5000, 1000 * 2 ** this.retry++))
      } else {
        el<HTMLButtonElement>('park-enter').disabled = false
        if (!el('park-entry-error').textContent) el('park-entry-error').textContent = '서버에 연결할 수 없어요. 호스트가 npm run dev 또는 npm run preview를 실행 중인지 확인해주세요.'
      }
    })
  }

  private connectionStatus(text: string, connected: boolean) {
    const status = el('park-connection'); status.dataset.connected = String(connected)
    status.replaceChildren(document.createElement('i'), document.createTextNode(text))
  }

  private send(message: ClientMessage) { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(message)) }

  private nearbyRide(): RideId | null {
    const me = this.state.players.find(p => p.id === this.id)
    if (!me || me.ride) return null
    return RIDE_IDS.filter(id => Math.hypot(me.x - RIDES[id].x, me.z - RIDES[id].z) <= RIDES[id].radius)
      .sort((a, b) => Math.hypot(me.x - RIDES[a].x, me.z - RIDES[a].z) - Math.hypot(me.x - RIDES[b].x, me.z - RIDES[b].z))[0] ?? null
  }

  private boardNearby() {
    const ride = this.nearbyRide()
    if (!ride) return
    if (this.state.players.filter(p => p.ride === ride).length >= RIDES[ride].seats) {
      this.toast('친구가 타고 있어요. 자리가 비면 탑승할 수 있어요.'); return
    }
    this.send({ type: 'mount', ride })
  }
  private sendInput() {
    if (!this.id) return
    // Pointer devices can generate hundreds of events per second.
    if (performance.now() - this.lastInputAt < 30) return
    this.lastInputAt = performance.now()
    const blocked = !!document.querySelector('dialog[open]') || document.hidden
    let x = 0, y = 0
    if (!blocked) {
      x = this.stick.x + Number(this.keys.has('arrowright') || this.keys.has('d')) - Number(this.keys.has('arrowleft') || this.keys.has('a'))
      y = this.stick.y + Number(this.keys.has('arrowdown') || this.keys.has('s')) - Number(this.keys.has('arrowup') || this.keys.has('w'))
    }
    // Movement follows the current camera even after orbiting the map.
    const forward = this.camera.getWorldDirection(this.forwardVector); forward.y = 0; forward.normalize()
    const right = this.rightVector.copy(forward).cross(this.upVector)
    const direction = right.multiplyScalar(x).add(forward.multiplyScalar(-y))
    if (direction.length() > 1) direction.normalize()
    this.send({ type: 'input', x: direction.x, z: direction.z, action: !blocked && (this.actionHeld || this.keys.has(' ')) })
    el('park-action').classList.toggle('is-active', !blocked && (this.actionHeld || this.keys.has(' ')))
  }

  private resetInput() {
    this.keys.clear(); this.stick = { x: 0, y: 0 }; this.actionHeld = false; this.boardingSpaceHeld = false
    el('park-stick').style.transform = ''; el('park-action').classList.remove('is-active'); this.sendInput()
  }

  private updateAvatars(state: ParkState, dt: number) {
    const present = new Set(state.players.map(p => p.id))
    for (const [id, avatar] of this.avatars) if (!present.has(id)) {
      this.scene.remove(avatar.rig.root)
      disposeAvatar(avatar.rig.root)
      avatar.name.remove(); this.avatars.delete(id)
    }
    for (const p of state.players) {
      let avatar = this.avatars.get(p.id)
      const pose = p.ride ? ridePose(p, state) : { x: p.x, y: 0, z: p.z, yaw: p.yaw, tilt: 0 }
      const sitting = p.ride && p.ride !== 'jungle' && !(p.ride === 'slide' && state.time - p.mountedAt < 2.475)
      const spring = p.ride === 'spring'
      const target = this.targetVector.set(pose.x, pose.y - (sitting ? .44 * (spring ? Math.cos(pose.tilt) : 1) : 0), pose.z - (spring ? .44 * Math.sin(pose.tilt) : 0))
      if (!avatar) {
        const rig = createCharacter(p.outfit), name = document.createElement('div')
        name.className = `park-name${p.id === this.id ? ' is-me' : ''}`; name.textContent = p.nickname
        el('park-labels').append(name); this.scene.add(rig.root); rig.root.position.copy(target)
        avatar = { rig, name }; this.avatars.set(p.id, avatar)
      }
      const root = avatar.rig.root
      if (p.ride || root.position.distanceTo(target) > 3) root.position.copy(target)
      else root.position.lerp(target, 1 - Math.exp(-dt * 18))
      const angle = Math.atan2(Math.sin(pose.yaw - root.rotation.y), Math.cos(pose.yaw - root.rotation.y))
      root.rotation.y += angle * (p.ride ? 1 : 1 - Math.exp(-dt * 16))
      root.rotation.x = spring ? pose.tilt : p.ride === 'swing' ? -pose.tilt * .3 : 0
      animateCharacter(avatar.rig, p, state.time)
    }
  }

  private positionLabels() {
    const host = el('park-scene'), width = host.clientWidth, height = host.clientHeight
    const position = (label: HTMLElement, world: THREE.Vector3) => {
      const p = this.projectedVector.copy(world).project(this.camera)
      label.hidden = p.z < -1 || p.z > 1 || Math.abs(p.x) > 1.1 || Math.abs(p.y) > 1.1
      label.style.transform = `translate(${(p.x + 1) * width / 2}px, ${(-p.y + 1) * height / 2}px) translate(-50%, -100%)`
    }
    for (const { id, position: world } of this.map.labels) position(this.labels.get(id)!, world)
    for (const avatar of this.avatars.values()) {
      this.avatarLabelVector.copy(avatar.rig.root.position); this.avatarLabelVector.y += 2.3
      position(avatar.name, this.avatarLabelVector)
    }
  }

  private updateUI() {
    const players = this.state.players, me = players.find(p => p.id === this.id)
    const nearby = this.nearbyRide()
    el('park-boarding').hidden = !nearby
    if (nearby) {
      const ride = RIDES[nearby], count = players.filter(p => p.ride === nearby).length
      el('park-boarding').dataset.ride = nearby
      if (el('park-boarding-name').textContent !== ride.name) el('park-boarding-name').textContent = ride.name
      const seats = `${count} / ${ride.seats}명 탑승 중`
      if (el('park-boarding-seats').textContent !== seats) el('park-boarding-seats').textContent = seats
      el<HTMLButtonElement>('park-board-nearby').disabled = count >= ride.seats
      const text = count >= ride.seats ? '친구를 기다려요' : '탑승하기'
      if (el('park-boarding-text').textContent !== text) el('park-boarding-text').textContent = text
    }
    el('park-count').textContent = String(players.length)
    const rosterKey = players.map(p => p.id).join(',')
    if (this.rosterKey !== rosterKey) {
      this.rosterKey = rosterKey
      const fragments = players.map(p => {
        const tag = document.createElement('span'); tag.className = 'park-friend'
        const dot = document.createElement('i'); dot.style.setProperty('--outfit', p.outfit.shirt)
        tag.append(dot, document.createTextNode(p.nickname + (p.id === this.id ? ' · 나' : ''))); return tag
      })
      el('park-friends').replaceChildren(...fragments)
      if (!players.length) el('park-friends').textContent = '첫 번째 친구를 기다려요.'
    }
    for (const id of RIDE_IDS) {
      const ride = RIDES[id], count = players.filter(p => p.ride === id).length
      el(`park-occupancy-${id}`).textContent = `${count} / ${ride.seats}`
      const button = document.querySelector<HTMLButtonElement>(`[data-board="${id}"]`)!
      const near = !!me && Math.hypot(me.x - ride.x, me.z - ride.z) <= ride.radius
      const riding = me?.ride === id
      button.disabled = !me || !!me.ride || !near || count >= ride.seats
      const text = !me ? '입장 후 탑승하기' : riding ? '지금 타고 있어요' : me.ride ? '내린 후 탑승하기' : count >= ride.seats ? '친구를 기다려요' : near ? '탑승하기' : '가까이 가서 탑승하기'
      if (button.dataset.label !== text) { button.dataset.label = text; const arrow = document.createElement('span'); arrow.textContent = '↗'; arrow.setAttribute('aria-hidden', 'true'); button.replaceChildren(document.createTextNode(text), arrow) }
      const card = button.closest('.park-ride-card')!; card.classList.toggle('is-near', near && !me?.ride); card.classList.toggle('is-riding', riding)
    }
    el('park-ride-controls').hidden = !me?.ride
    if (me?.ride) {
      const slide = me.ride === 'slide', spinner = me.ride === 'spinner', jungle = me.ride === 'jungle', spring = me.ride === 'spring'
      el('park-riding-name').textContent = `${RIDES[me.ride].name} ${slide ? '슈웅, 출발!' : '타는 중'}`
      el('park-action').textContent = slide ? '미끄러지는 중…' : spinner ? '꽉 잡기' : jungle ? '올라가기' : spring ? '흔들흔들' : '발 구르기'
      el<HTMLButtonElement>('park-action').disabled = slide
      el('park-balance').hidden = !spinner && !jungle
      document.querySelector<HTMLLabelElement>('label[for="park-balance-meter"]')!.textContent = jungle ? '올라간 높이' : '버티는 힘'
      el<HTMLMeterElement>('park-balance-meter').value = jungle ? me.rideProgress : me.balance
      el('park-action-tip').textContent = slide ? '차례가 끝나면 자동으로 내려요.' : spinner ? '버튼·스페이스바를 길게 눌러 버텨요!' : jungle ? '길게 누르면 올라가고, 놓으면 내려와요.' : spring ? '버튼·스페이스바를 누르면 더 크게 흔들려요.' : '버튼·스페이스바를 길게 눌러요.'
    }
  }

  private toast(text: string) {
    const toast = el('park-toast'); toast.textContent = text; toast.hidden = false
    window.clearTimeout(this.toastTimer); this.toastTimer = window.setTimeout(() => { toast.hidden = true }, 4200)
  }

  private async showInvite() {
    const url = new URL(location.href); url.search = '?screen=playground'; url.hash = ''
    let shareUrl = url.href
    if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
      try {
        const response = await fetch('/playground-network'), data = await response.json() as { urls: string[] }
        if (data.urls?.length) shareUrl = data.urls[0]!
      } catch { /* Remote hosts can share the address they already use. */ }
    }
    el<HTMLInputElement>('park-invite-url').value = shareUrl
    el('park-invite-note').textContent = shareUrl.includes('localhost') || shareUrl.includes('127.0.0.1') ? '터미널에 표시된 Network 주소를 친구에게 보내주세요.' : '이 컴퓨터의 서버가 켜져 있어야 친구들이 접속할 수 있어요.'
    el('park-copy').textContent = '주소 복사하기 ↗'
    el<HTMLDialogElement>('park-invite').showModal()
  }

  private async copyInvite() {
    const input = el<HTMLInputElement>('park-invite-url')
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(input.value)
      else { input.focus(); input.select(); if (!document.execCommand('copy')) throw new Error('Select manually') }
      el('park-copy').textContent = '주소를 복사했어요 ✓'
    } catch { input.focus(); input.select(); el('park-invite-note').textContent = '선택된 주소를 길게 누르거나 Ctrl/Cmd+C로 복사해주세요.' }
  }

  private destroy() {
    this.stopped = true; cancelAnimationFrame(this.frame)
    window.clearInterval(this.inputTimer); window.clearTimeout(this.reconnectTimer); window.clearTimeout(this.connectTimeout); window.clearTimeout(this.toastTimer)
    this.ws?.close(); this.observer.disconnect(); this.cleanups.forEach(clean => clean())
    this.controls.dispose(); disposePlayground(this.scene); this.renderer.dispose()
  }
}
