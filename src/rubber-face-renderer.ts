import { BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, Mesh, OrthographicCamera, Scene, ShaderMaterial, SRGBColorSpace, Vector2, Vector3, WebGLRenderer } from 'three'
import { RINGS, SECTORS } from './rubber-face-model.ts'
import type { RubberFaceModel } from './rubber-face-model.ts'
import type { Point } from './magic-world.ts'

/** Consistent winding makes overlapping backing polygons a solid union. */
function appendBackingPolygon(ctx: CanvasRenderingContext2D, points: Point[]) {
  let area = 0
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length]
    area += a.x * b.y - b.x * a.y
  }
  for (let i = 0; i < points.length; i++) {
    const p = points[area < 0 ? points.length - 1 - i : i]
    if (!i) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y)
  }
  ctx.closePath()
}

export class RubberFaceRenderer {
  private renderer: WebGLRenderer
  private scene = new Scene()
  private camera = new OrthographicCamera(0, 1, 0, 1, -1, 1)
  private geometry = new BufferGeometry()
  private textureCanvas = document.createElement('canvas')
  private texture = new CanvasTexture(this.textureCanvas)
  private cleanCanvas = document.createElement('canvas')
  private cleanTexture = new CanvasTexture(this.cleanCanvas)
  private material: ShaderMaterial
  private position: BufferAttribute
  private uv: BufferAttribute
  private cleanUv: BufferAttribute
  private mask: CanvasRenderingContext2D
  private markers: CanvasRenderingContext2D
  private width = 1
  private height = 1
  private captured = false
  private videoTime = -1
  private leftColor = [190, 145, 120]
  private rightColor = [190, 145, 120]

  constructor(canvas: HTMLCanvasElement, mask: HTMLCanvasElement, markers: HTMLCanvasElement) {
    this.mask = mask.getContext('2d')!; this.markers = markers.getContext('2d')!
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75))
    this.renderer.setClearColor(0, 0)
    const count = 1 + SECTORS * RINGS
    this.position = new BufferAttribute(new Float32Array(count * 3), 3)
    this.uv = new BufferAttribute(new Float32Array(count * 2), 2)
    this.cleanUv = new BufferAttribute(new Float32Array(count * 2), 2)
    const radial = new Float32Array(count)
    for (let i = 1; i < count; i++) radial[i] = (Math.floor((i - 1) / SECTORS) + 1) / RINGS
    this.geometry.setAttribute('position', this.position)
    this.geometry.setAttribute('uv', this.uv)
    this.geometry.setAttribute('cleanUv', this.cleanUv)
    this.geometry.setAttribute('radial', new BufferAttribute(radial, 1))
    this.texture.colorSpace = SRGBColorSpace
    this.cleanTexture.colorSpace = SRGBColorSpace
    this.material = new ShaderMaterial({
      uniforms: {
        faceImage: { value: this.texture }, cleanImage: { value: this.cleanTexture },
        imageSize: { value: new Vector2(1, 1) },
        pinch0: { value: new Vector3() }, pinch1: { value: new Vector3() },
      },
      vertexShader: `attribute float radial; attribute vec2 cleanUv;
        varying vec2 vUv; varying vec2 vCleanUv; varying float vRadial;
        void main() { vUv = uv; vCleanUv = cleanUv; vRadial = radial; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform sampler2D faceImage; uniform sampler2D cleanImage;
        uniform vec2 imageSize; uniform vec3 pinch0; uniform vec3 pinch1;
        varying vec2 vUv; varying vec2 vCleanUv; varying float vRadial;
        float fingertipMask(vec3 pinch) {
          if (pinch.z <= 0.0) return 0.0;
          float d = length((vUv - pinch.xy) * imageSize);
          return 1.0 - smoothstep(pinch.z * .6, pinch.z, d);
        }
        void main() {
          float covered = max(fingertipMask(pinch0), fingertipMask(pinch1));
          vec3 color = mix(texture2D(faceImage, vUv).rgb, texture2D(cleanImage, vCleanUv).rgb, covered);
          gl_FragColor = vec4(color, 1.0 - smoothstep(.985, 1.0, vRadial));
          #include <colorspace_fragment>
        }`,
      transparent: true, side: DoubleSide, depthTest: false, depthWrite: false,
    })
    const mesh = new Mesh(this.geometry, this.material)
    mesh.frustumCulled = false; this.scene.add(mesh)
  }

  resize(width: number, height: number) {
    this.width = Math.max(1, width); this.height = Math.max(1, height)
    this.renderer.setSize(this.width, this.height, false)
    this.camera.right = this.width; this.camera.bottom = this.height; this.camera.updateProjectionMatrix()
    const ratio = Math.min(devicePixelRatio, 1.75)
    for (const ctx of [this.mask, this.markers]) {
      ctx.canvas.width = Math.round(width * ratio); ctx.canvas.height = Math.round(height * ratio)
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    }
    this.textureCanvas.width = Math.round(width * ratio); this.textureCanvas.height = Math.round(height * ratio)
    this.cleanCanvas.width = this.textureCanvas.width; this.cleanCanvas.height = this.textureCanvas.height
    this.material.uniforms.imageSize.value.set(this.width, this.height)
    this.captured = false; this.videoTime = -1
  }

  private capture(video: HTMLVideoElement, model: RubberFaceModel, cheeks: Point[], handNearFace: boolean) {
    const ctx = this.textureCanvas.getContext('2d', { willReadFrequently: true })!
    const width = this.textureCanvas.width, height = this.textureCanvas.height
    const scale = Math.max(width / video.videoWidth, height / video.videoHeight)
    ctx.save(); ctx.translate(width, 0); ctx.scale(-1, 1)
    ctx.drawImage(video, (width - video.videoWidth * scale) / 2, (height - video.videoHeight * scale) / 2, video.videoWidth * scale, video.videoHeight * scale)
    ctx.restore()
    for (let i = 0; i < model.rest.length; i += 2) {
      this.uv.array[i] = model.rest[i] / this.width
      this.uv.array[i + 1] = 1 - model.rest[i + 1] / this.height
    }
    this.uv.needsUpdate = true; this.texture.needsUpdate = true
    // Always refresh the live face. Only the small area underneath a closed
    // pinch uses this clean reference; the rest keeps moving and changing expression.
    if (this.captured && handNearFace) {
      this.videoTime = video.currentTime
      return
    }
    this.cleanCanvas.getContext('2d')!.drawImage(this.textureCanvas, 0, 0)
    this.cleanTexture.needsUpdate = true
    this.cleanUv.array.set(this.uv.array); this.cleanUv.needsUpdate = true
    // Small patches at cheek landmarks, never the eye/nose/mouth pixels.
    const colors = cheeks.map(point => {
      const x = Math.max(0, Math.min(width - 7, Math.round(point.x / this.width * width) - 3))
      const y = Math.max(0, Math.min(height - 7, Math.round(point.y / this.height * height) - 3))
      const data = ctx.getImageData(x, y, 7, 7).data, values = [0, 0, 0]
      for (let p = 0; p < data.length; p += 4) for (let c = 0; c < 3; c++) values[c] += data[p + c] / 49
      return values
    })
    if (colors.length === 2) {
      const blend = (old: number[], next: number[]) => next.map((v, i) => this.captured ? old[i] + (v - old[i]) * .15 : v)
      this.leftColor = blend(this.leftColor, colors[0]); this.rightColor = blend(this.rightColor, colors[1])
    }
    this.captured = true; this.videoTime = video.currentTime
  }

  draw(model: RubberFaceModel, video: HTMLVideoElement, cheeks: Point[], showMarkers: boolean) {
    const ctx = this.mask, markers = this.markers
    ctx.clearRect(0, 0, this.width, this.height); markers.clearRect(0, 0, this.width, this.height)
    this.renderer.clear()
    if (!model.visible || !video.videoWidth) return
    if (!this.geometry.index) this.geometry.setIndex(new BufferAttribute(model.indices, 1))
    const xs = model.oval.map(p => p.x), ys = model.oval.map(p => p.y)
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys)
    const margin = (maxX - minX) * .3
    const handNearFace = model.hands.some(hand => hand.x > minX - margin && hand.x < maxX + margin && hand.y > minY - margin && hand.y < maxY + margin)
    if (!this.captured || video.currentTime !== this.videoTime) this.capture(video, model, cheeks, handNearFace)
    for (let i = 0; i < 2; i++) {
      const hand = model.hands[i]
      const radius = hand?.pinch ? Math.max(8, (maxX - minX) * .09) : 0
      this.material.uniforms[`pinch${i}`].value.set(hand ? hand.x / this.width : 0, hand ? 1 - hand.y / this.height : 0, radius)
    }
    // Fill the original face, stretched silhouette and the sheet between them.
    // A single nonzero fill prevents transparent seams between adjacent strips.
    if (model.stretch > .3) {
      ctx.save()
      ctx.beginPath()
      const original: Point[] = [], stretched: Point[] = []
      for (let s = 0; s < SECTORS; s++) {
        const i = (1 + (RINGS - 1) * SECTORS + s) * 2
        original.push({ x: model.rest[i], y: model.rest[i + 1] })
        stretched.push({ x: model.positions[i], y: model.positions[i + 1] })
      }
      appendBackingPolygon(ctx, original)
      appendBackingPolygon(ctx, stretched)
      for (let s = 0; s < SECTORS; s++) {
        const next = (s + 1) % SECTORS
        appendBackingPolygon(ctx, [original[s], original[next], stretched[next]])
        appendBackingPolygon(ctx, [original[s], stretched[next], stretched[s]])
      }
      const gradient = ctx.createLinearGradient(minX, 0, Math.max(minX + 1, maxX), 0)
      gradient.addColorStop(0, `rgb(${this.leftColor.join(',')})`); gradient.addColorStop(1, `rgb(${this.rightColor.join(',')})`)
      // Match the actual contours without enlarging them into a visible border.
      ctx.fillStyle = gradient; ctx.fill('nonzero')
      ctx.restore()
    }
    for (let i = 0; i < model.positions.length / 2; i++) {
      this.position.array[i * 3] = model.positions[i * 2]
      this.position.array[i * 3 + 1] = model.positions[i * 2 + 1]
    }
    this.position.needsUpdate = true
    this.renderer.render(this.scene, this.camera)
    if (showMarkers) for (const hand of model.hands) {
      markers.beginPath(); markers.arc(hand.x, hand.y, hand.pinch ? 7 : 11, 0, Math.PI * 2)
      markers.strokeStyle = hand.pinch ? '#c8f2a0' : '#ffffffc0'; markers.lineWidth = 2; markers.stroke()
      markers.beginPath(); markers.arc(hand.x, hand.y, 2, 0, Math.PI * 2); markers.fillStyle = '#fff'; markers.fill()
    }
  }

  reset() { this.captured = false; this.videoTime = -1 }
  dispose() { this.geometry.dispose(); this.texture.dispose(); this.cleanTexture.dispose(); this.material.dispose(); this.renderer.dispose() }
}
