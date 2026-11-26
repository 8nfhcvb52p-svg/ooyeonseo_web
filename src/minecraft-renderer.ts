import { Matrix4, MathUtils, PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import { createDiamondSword } from './minecraft-sword.ts'
import { MinecraftCombat, swordSwing } from './minecraft-combat.ts'
import { MinecraftBackground } from './minecraft-background.ts'
import type { HumanMask } from './snow-physics.ts'
import type { VisionFrame } from './vision-runtime.ts'

export class MinecraftRenderer {
  private renderer: WebGLRenderer
  private scene = new Scene()
  private camera = new PerspectiveCamera(70, 16 / 9, .05, 100)
  private sword?: Awaited<ReturnType<typeof createDiamondSword>>
  private model = new Matrix4()
  private transform = new Matrix4()
  private rotation = new Matrix4()
  private ctx: CanvasRenderingContext2D
  private maskCanvas = document.createElement('canvas')
  private background = new MinecraftBackground()
  private backgroundCanvas = document.createElement('canvas')
  private frameCanvas = document.createElement('canvas')
  private sourceCanvas = document.createElement('canvas')
  private cracksCanvas = document.createElement('canvas')
  private crackImages: HTMLImageElement[] = []
  private mask?: HumanMask
  private maskVersion = 0
  private drawnCrackVersion = -1
  private drawnCrackStage = -2
  private deathAt = Infinity
  private particles: { x: number; y: number; dx: number; dy: number; size: number }[] = []
  private video: HTMLVideoElement
  private width = 1
  private height = 1
  private disposed = false
  private listeners = new AbortController()
  constructor(canvas: HTMLCanvasElement, damage: HTMLCanvasElement, video: HTMLVideoElement, onError: () => void) {
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); this.renderer.setClearColor(0, 0)
    this.ctx = damage.getContext('2d')!; this.video = video
    canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); onError() }, { signal: this.listeners.signal })
  }
  async load(assetBase: string) {
    const crackImages = Array.from({ length: 10 }, (_, i) => {
      const image = new Image(); image.src = assetBase + `textures/block/destroy_stage_${i}.png`; return image
    })
    const [sword, display] = await Promise.all([
      createDiamondSword(assetBase),
      fetch(assetBase + 'models/item/handheld.json').then(response => { if (!response.ok) throw new Error('Sword transform unavailable'); return response.json() }),
      Promise.all(crackImages.map(image => image.decode())),
    ])
    this.crackImages = crackImages
    if (this.disposed) { sword.dispose(); return }
    const pose = display.display.firstperson_righthand
    this.model.makeTranslation(pose.translation[0] / 16, pose.translation[1] / 16, pose.translation[2] / 16)
    for (let i = 0; i < 3; i++) this.model.multiply(this.axisRotation(i, pose.rotation[i]))
    this.model.multiply(new Matrix4().makeScale(...pose.scale as [number, number, number]))
    this.sword = sword; this.sword.root.matrixAutoUpdate = false; this.scene.add(sword.root)
  }
  private axisRotation(axis: number, degrees: number) {
    const radians = MathUtils.degToRad(degrees)
    return axis === 0 ? this.rotation.makeRotationX(radians) : axis === 1 ? this.rotation.makeRotationY(radians) : this.rotation.makeRotationZ(radians)
  }
  resize(width: number, height: number) {
    this.width = Math.max(1, width); this.height = Math.max(1, height)
    this.renderer.setSize(width, height, false); this.camera.aspect = width / height; this.camera.updateProjectionMatrix()
    const ratio = Math.min(devicePixelRatio, 1.75)
    this.ctx.canvas.width = Math.round(width * ratio); this.ctx.canvas.height = Math.round(height * ratio)
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  }
  captureFrame(frame: VisionFrame) {
    if (this.sourceCanvas.width !== frame.width || this.sourceCanvas.height !== frame.height) {
      this.sourceCanvas.width = frame.width; this.sourceCanvas.height = frame.height
    }
    const ctx = this.sourceCanvas.getContext('2d')!
    if ('data' in frame) ctx.putImageData(frame, 0, 0)
    else ctx.drawImage(frame, 0, 0)
  }
  setMask(mask: HumanMask) {
    this.maskCanvas.width = mask.width; this.maskCanvas.height = mask.height
    const ctx = this.maskCanvas.getContext('2d')!, image = ctx.createImageData(mask.width, mask.height)
    for (let i = 0; i < mask.data.length; i++) {
      image.data[i * 4] = 255
      // Keep the tint inside the segmented person, with a soft interior edge.
      image.data[i * 4 + 3] = Math.max(0, Math.min(255, (mask.data[i] - 140) / 45 * 255))
    }
    ctx.putImageData(image, 0, 0)
    this.mask = mask; this.maskVersion++
    if (this.video.readyState >= 2) {
      if (this.frameCanvas.width !== mask.width || this.frameCanvas.height !== mask.height) {
        this.frameCanvas.width = mask.width; this.frameCanvas.height = mask.height
      }
      const frame = this.frameCanvas.getContext('2d', { willReadFrequently: true })!
      frame.drawImage(this.sourceCanvas.width ? this.sourceCanvas : this.video, 0, 0, mask.width, mask.height)
      const pixels = this.background.update(mask, frame.getImageData(0, 0, mask.width, mask.height).data)
      if (this.backgroundCanvas.width !== mask.width || this.backgroundCanvas.height !== mask.height) {
        this.backgroundCanvas.width = mask.width; this.backgroundCanvas.height = mask.height
      }
      const background = this.backgroundCanvas.getContext('2d')!, filled = background.createImageData(mask.width, mask.height)
      filled.data.set(pixels); background.putImageData(filled, 0, 0)
    }
  }

  clearBackground() { this.background.clear(); this.mask = undefined; this.backgroundCanvas.width = 0; this.particles = [] }

  private cameraLayer(canvas: HTMLCanvasElement, combat: MinecraftCombat, alpha: number, pixelated = false) {
    if (alpha <= 0 || !canvas.width) return
    const scale = Math.max(this.width / combat.video.x, this.height / combat.video.y)
    const width = combat.video.x * scale, height = combat.video.y * scale
    this.ctx.save(); this.ctx.globalAlpha = alpha; this.ctx.imageSmoothingEnabled = !pixelated
    this.ctx.translate(this.width, 0); this.ctx.scale(-1, 1)
    this.ctx.drawImage(canvas, (this.width - width) / 2, (this.height - height) / 2, width, height)
    this.ctx.restore()
  }

  private cracks(stage: number) {
    if (this.drawnCrackStage === stage && this.drawnCrackVersion === this.maskVersion) return
    this.drawnCrackStage = stage; this.drawnCrackVersion = this.maskVersion
    this.cracksCanvas.width = this.maskCanvas.width; this.cracksCanvas.height = this.maskCanvas.height
    const ctx = this.cracksCanvas.getContext('2d')!
    ctx.drawImage(this.maskCanvas, 0, 0)
    ctx.globalCompositeOperation = 'source-in'
    const pattern = ctx.createPattern(this.crackImages[stage], 'repeat')
    if (pattern) { ctx.fillStyle = pattern; ctx.fillRect(0, 0, this.cracksCanvas.width, this.cracksCanvas.height) }
    ctx.globalCompositeOperation = 'source-over'
  }

  private deathParticles(combat: MinecraftCombat, now: number) {
    if (this.deathAt !== combat.deathAt) {
      this.deathAt = combat.deathAt; this.particles = []
      if (combat.defeated && this.mask) {
        let seed = 1729
        const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 }
        for (let i = 0; i < 600 && this.particles.length < 36; i++) {
          const x = random(), y = random()
          if (this.mask.data[Math.min(this.mask.height - 1, Math.floor(y * this.mask.height)) * this.mask.width + Math.min(this.mask.width - 1, Math.floor(x * this.mask.width))] < 140) continue
          this.particles.push({ x, y, dx: (random() - .5) * 90, dy: 25 + random() * 75, size: 3 + Math.floor(random() * 4) })
        }
      }
    }
    const age = now - this.deathAt
    if (!combat.defeated || age < .15 || age > 1.55) return
    const t = (age - .15) / 1.4, scale = Math.max(this.width / combat.video.x, this.height / combat.video.y)
    this.ctx.save(); this.ctx.globalAlpha = Math.sin(t * Math.PI) * .85
    this.particles.forEach((p, i) => {
      const x = this.width / 2 + (.5 - p.x) * combat.video.x * scale + p.dx * t
      const y = this.height / 2 + (p.y - .5) * combat.video.y * scale - p.dy * t
      const size = Math.max(1, Math.round(p.size * (1 - t) * 2))
      this.ctx.fillStyle = i % 3 ? '#faf8ed' : '#a9aaa4'
      this.ctx.fillRect(Math.round(x), Math.round(y), size, size)
      this.ctx.fillRect(Math.round(x - size / 2), Math.round(y + size / 2), size * 2, Math.max(1, size / 2))
    })
    this.ctx.restore()
  }
  draw(combat: MinecraftCombat, now: number) {
    const progress = combat.progress(now), pose = swordSwing(progress)
    if (this.sword) {
      const portrait = Math.min(1, this.camera.aspect / 1.3)
      const aimWeight = Math.sin(progress * Math.PI)
      this.transform.makeRotationY((.5 - combat.aim.x) * .65 * aimWeight)
      this.transform.multiply(this.axisRotation(0, (.5 - combat.aim.y) * 30 * aimWeight))
      this.transform.multiply(new Matrix4().makeTranslation((.56 * portrait + pose.x) * portrait, -.52 * portrait + pose.y, -.72 + pose.z))
      this.transform.multiply(this.axisRotation(1, pose.yaw))
      this.transform.multiply(this.axisRotation(2, pose.roll))
      this.transform.multiply(this.axisRotation(0, pose.pitch))
      this.transform.multiply(this.axisRotation(1, -45))
      this.transform.multiply(this.model)
      this.transform.multiply(new Matrix4().makeScale(portrait, portrait, portrait))
      this.sword.root.matrix.copy(this.transform); this.sword.root.matrixWorldNeedsUpdate = true
    }
    this.renderer.render(this.scene, this.camera)
    this.ctx.clearRect(0, 0, this.width, this.height)
    const fade = combat.deathProgress(now)
    this.cameraLayer(this.backgroundCanvas, combat, fade)
    this.cameraLayer(this.maskCanvas, combat, combat.hurt(now) * (1 - fade))
    if (combat.crackStage >= 0 && (combat.hasMask(now) || combat.defeated) && this.crackImages.length) {
      this.cracks(combat.crackStage)
      this.cameraLayer(this.cracksCanvas, combat, .85 * (1 - fade), true)
    }
    this.deathParticles(combat, now)
  }

  dispose() { this.disposed = true; this.listeners.abort(); this.sword?.dispose(); this.renderer.dispose() }
}
