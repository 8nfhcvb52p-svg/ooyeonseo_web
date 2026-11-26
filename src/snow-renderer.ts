import { cameraCover } from './water-surface.ts'
import type { BreathFog } from './snow-fog.ts'
import type { Point } from './water-surface.ts'
import type { SnowWorld } from './snow-physics.ts'

const vertex = `#version 300 es
in vec2 p; out vec2 uv;
void main() { uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }
`
const fragment = `#version 300 es
precision highp float;
uniform sampler2D cameraImage;
uniform sampler2D humidity;
uniform vec2 cover;
uniform vec2 resolution;
uniform bool ready;
uniform bool foggy;
in vec2 uv; out vec4 color;
vec3 camera(vec2 q) { return texture(cameraImage, clamp(q, .001, .999)).rgb; }
void main() {
  vec2 screen = vec2(uv.x, 1. - uv.y);
  vec3 image;
  if (ready) {
    vec2 q = (screen - .5) * cover + .5;
    q = vec2(1.) - q;
    image = camera(q);
    float mist = foggy ? texture(humidity, screen).r : 0.;
    if (mist > .002) {
      vec2 spread = vec2(8.) / resolution * cover * (.5 + mist);
      vec3 blurred = image * .2;
      blurred += (camera(q + vec2(spread.x, 0.)) + camera(q - vec2(spread.x, 0.))
        + camera(q + vec2(0., spread.y)) + camera(q - vec2(0., spread.y))) * .12;
      blurred += (camera(q + spread) + camera(q - spread)
        + camera(q + vec2(spread.x, -spread.y)) + camera(q + vec2(-spread.x, spread.y))) * .08;
      image = mix(image, mix(blurred, vec3(.92, .96, .98), .38), mist * .94);
    }
  } else {
    image = mix(vec3(.13, .23, .31), vec3(.44, .57, .63), uv.y);
    image += exp(-length((uv - vec2(.65, .65)) * vec2(1., 1.4)) * 4.) * .08;
  }
  color = vec4(image, 1.);
}
`

export class SnowRenderer {
  private gl: WebGL2RenderingContext
  private video: HTMLVideoElement
  private canvas: HTMLCanvasElement
  private overlay: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private program: WebGLProgram
  private buffer: WebGLBuffer
  private vao: WebGLVertexArrayObject
  private textures: WebGLTexture[] = []
  private uniforms: Record<string, WebGLUniformLocation> = {}
  private width = 0
  private height = 0
  private pixelRatio = Math.min(devicePixelRatio, 1.5)
  private frame = 0
  private uploadedFrame = -1
  private videoCallback = 0
  private lastTime = -1
  private videoSize = ''
  private fogSize = ''
  private fogVersion = -1
  private lastReady = false
  private dirty = true
  private disposed = false
  private hasFrameCallback: boolean
  private cloudSprite = document.createElement('canvas')
  private flakeSprites: HTMLCanvasElement[] = []

  constructor(canvas: HTMLCanvasElement, overlay: HTMLCanvasElement, video: HTMLVideoElement) {
    this.canvas = canvas; this.overlay = overlay; this.video = video
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false })
    const ctx = overlay.getContext('2d')
    if (!gl || !ctx) throw new Error('Snow needs WebGL 2 and Canvas 2D')
    this.gl = gl; this.ctx = ctx
    this.program = gl.createProgram()!
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source); gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) || 'Snow shader failed')
      gl.attachShader(this.program, shader); gl.deleteShader(shader)
    }
    gl.linkProgram(this.program)
    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(this.program) || 'Snow shader linking failed')
    gl.useProgram(this.program)
    for (const name of ['cameraImage', 'humidity', 'cover', 'resolution', 'ready', 'foggy']) this.uniforms[name] = gl.getUniformLocation(this.program, name)!
    this.buffer = gl.createBuffer()!; this.vao = gl.createVertexArray()!
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    const position = gl.getAttribLocation(this.program, 'p')
    gl.enableVertexAttribArray(position); gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
    for (let unit = 0; unit < 2; unit++) {
      const texture = gl.createTexture()!; this.textures.push(texture)
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      if (unit === 0) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]))
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(1))
    }
    gl.uniform1i(this.uniforms.cameraImage, 0); gl.uniform1i(this.uniforms.humidity, 1)
    this.hasFrameCallback = typeof video.requestVideoFrameCallback === 'function'
    if (this.hasFrameCallback) this.videoCallback = video.requestVideoFrameCallback(this.onFrame)
    this.makeSprites()
  }

  private onFrame = () => {
    if (this.disposed) return
    this.frame++; this.videoCallback = this.video.requestVideoFrameCallback(this.onFrame)
  }
  get frameVersion() {
    if (!this.hasFrameCallback && this.video.currentTime !== this.lastTime) { this.lastTime = this.video.currentTime; this.frame++ }
    return this.frame
  }
  get cover() { return cameraCover(this.video.videoWidth || 1280, this.video.videoHeight || 720, this.width || 1, this.height || 1) }

  resize(width: number, height: number) {
    this.width = width; this.height = height
    for (const canvas of [this.canvas, this.overlay]) { canvas.width = Math.floor(width * this.pixelRatio); canvas.height = Math.floor(height * this.pixelRatio) }
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    this.gl.uniform2f(this.uniforms.resolution, width, height)
    this.ctx.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0)
    this.dirty = true; this.fogVersion = -1
  }

  draw(world: SnowWorld, fog: BreathFog, ready: boolean, tips: Point[]) {
    const frame = this.frameVersion
    if (this.dirty || fog.version !== this.fogVersion || ready !== this.lastReady || (ready && frame !== this.uploadedFrame)) {
      const gl = this.gl, cover = this.cover
      gl.uniform2f(this.uniforms.cover, cover.x, cover.y)
      if (ready && (frame !== this.uploadedFrame || !this.lastReady)) {
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.textures[0]); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
        const size = `${this.video.videoWidth}x${this.video.videoHeight}`
        if (size !== this.videoSize) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, this.video); this.videoSize = size }
        else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.video)
        this.uploadedFrame = frame
      }
      if (this.fogVersion !== fog.version) {
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.textures[1]); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
        const size = `${fog.columns}x${fog.rows}`
        if (size !== this.fogSize) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, fog.columns, fog.rows, 0, gl.RED, gl.UNSIGNED_BYTE, fog.pixels); this.fogSize = size }
        else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, fog.columns, fog.rows, gl.RED, gl.UNSIGNED_BYTE, fog.pixels)
        this.fogVersion = fog.version
      }
      gl.uniform1i(this.uniforms.ready, Number(ready)); gl.uniform1i(this.uniforms.foggy, Number(fog.active))
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      this.lastReady = ready; this.dirty = false
    }
    this.drawWeather(world, tips)
  }

  private makeSprites() {
    this.cloudSprite.width = 420; this.cloudSprite.height = 245
    const ctx = this.cloudSprite.getContext('2d')!
    const gradient = ctx.createLinearGradient(0, 25, 0, 200)
    gradient.addColorStop(0, '#ffffff'); gradient.addColorStop(.6, '#f7fafc'); gradient.addColorStop(1, '#c7d6e1')
    ctx.fillStyle = gradient; ctx.shadowColor = '#102d4f38'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 12
    ctx.beginPath(); ctx.moveTo(80, 185)
    ctx.bezierCurveTo(10, 180, 28, 90, 97, 100)
    ctx.bezierCurveTo(100, 22, 210, 8, 240, 76)
    ctx.bezierCurveTo(276, 28, 343, 64, 338, 111)
    ctx.bezierCurveTo(413, 112, 411, 186, 340, 189)
    ctx.bezierCurveTo(260, 202, 150, 199, 80, 185); ctx.closePath(); ctx.fill()
    ctx.shadowColor = 'transparent'; ctx.strokeStyle = '#ffffffae'; ctx.lineWidth = 2; ctx.stroke()
    for (let kind = 0; kind < 3; kind++) {
      const sprite = document.createElement('canvas'); sprite.width = sprite.height = 32
      const c = sprite.getContext('2d')!
      const halo = c.createRadialGradient(16, 16, 0, 16, 16, 14)
      halo.addColorStop(0, '#ffffff'); halo.addColorStop(.3, '#f5fbfff5'); halo.addColorStop(1, '#edf7ff00')
      c.fillStyle = halo; c.fillRect(0, 0, 32, 32)
      if (kind) {
        c.strokeStyle = '#ffffffd9'; c.lineWidth = 1; c.lineCap = 'round'; c.translate(16, 16)
        for (let arm = 0; arm < 6; arm++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -9); c.moveTo(0, -5); c.lineTo(-3, -7); c.moveTo(0, -5); c.lineTo(3, -7); c.stroke() }
      }
      this.flakeSprites.push(sprite)
    }
  }

  private drawWeather(world: SnowWorld, tips: Point[]) {
    const c = this.ctx
    c.clearRect(0, 0, this.width, this.height)
    for (const cloud of world.clouds) {
      const pulse = cloud.cooldown > world.time ? 1 + Math.sin((cloud.cooldown - world.time) * 12) * .035 : 1
      const width = cloud.radius * 2.6 * pulse, height = width * 245 / 420
      c.globalAlpha = .94; c.drawImage(this.cloudSprite, cloud.x - width * .5, cloud.y - height * .52, width, height)
      if (cloud.until > world.time) {
        c.globalAlpha = .8; c.fillStyle = '#d9f2ff'; c.font = '10px system-ui'; c.textAlign = 'center'
        c.fillText('❄', cloud.x, cloud.y + cloud.radius * .05)
      }
    }
    for (const p of world.particles) {
      c.globalAlpha = Math.min(1, (36 - p.age) / 5) * (p.supported ? .96 : .88)
      const size = p.radius * (p.supported ? 2.8 : 4.4)
      c.drawImage(this.flakeSprites[Math.floor(p.phase) % 3], p.x - size * .5, p.y - size * .5, size, size)
    }
    c.globalAlpha = 1
    for (const tip of tips) {
      c.strokeStyle = '#ffffffb8'; c.lineWidth = 1; c.fillStyle = '#d9f2ffdf'
      c.beginPath(); c.arc(tip.x, tip.y, 8, 0, Math.PI * 2); c.stroke()
      c.beginPath(); c.arc(tip.x, tip.y, 2, 0, Math.PI * 2); c.fill()
    }
  }

  dispose() {
    this.disposed = true
    if (this.videoCallback) this.video.cancelVideoFrameCallback(this.videoCallback)
    for (const texture of this.textures) this.gl.deleteTexture(texture)
    this.gl.deleteBuffer(this.buffer); this.gl.deleteVertexArray(this.vao); this.gl.deleteProgram(this.program)
  }
}
