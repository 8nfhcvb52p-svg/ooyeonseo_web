import { cameraCover, WaterSurface } from './water-surface.ts'

const vertexShader = `#version 300 es
  in vec2 position;
  in vec2 uv;
  out vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position, 0.0, 1.0); }
`
const fragmentShader = `#version 300 es
  precision highp float;
  precision highp int;
  uniform sampler2D cameraImage;
  uniform sampler2D heightField;
  uniform vec2 texel;
  uniform vec2 cover;
  uniform vec2 resolution;
  uniform float strength;
  uniform bool cameraReady;
  uniform bool wavesActive;
  uniform float time;
  in vec2 vUv;
  out vec4 fragColor;

  // Preserve Three.js's sRGB transfer functions (MIT, https://github.com/mrdoob/three.js/blob/dev/LICENSE).
  vec4 sRGBTransferEOTF(vec4 value) {
    return vec4(mix(pow(value.rgb * 0.9478672986 + vec3(0.0521327014), vec3(2.4)), value.rgb * 0.0773993808,
      vec3(lessThanEqual(value.rgb, vec3(0.04045)))), value.a);
  }
  vec4 sRGBTransferOETF(vec4 value) {
    return vec4(mix(pow(value.rgb, vec3(0.41666)) * 1.055 - vec3(0.055), value.rgb * 12.92,
      vec3(lessThanEqual(value.rgb, vec3(0.0031308)))), value.a);
  }

  void main() {
    vec2 p = vec2(vUv.x, 1.0 - vUv.y);
    vec2 slope = vec2(0.0);
    if (wavesActive) {
      float left = texture(heightField, p - vec2(texel.x, 0.0)).r;
      float right = texture(heightField, p + vec2(texel.x, 0.0)).r;
      float up = texture(heightField, p - vec2(0.0, texel.y)).r;
      float down = texture(heightField, p + vec2(0.0, texel.y)).r;
      slope = vec2(right - left, down - up);
    }
    vec2 offset = slope * strength * .024;
    offset.x *= resolution.y / resolution.x;
    vec3 color;
    // The live camera and the idle pool never need to be shaded together.
    if (cameraReady) {
      vec2 cameraUv = (p + offset - .5) * cover + .5;
      cameraUv = vec2(1.0) - cameraUv;
      color = sRGBTransferEOTF(texture(cameraImage, clamp(cameraUv, .002, .998))).rgb;
    } else {
      vec2 q = (vUv - .5) * vec2(resolution.x / resolution.y, 1.0);
      float pool = sin(length(q + offset * 2.0) * 32.0 - time * .35) * .5 + .5;
      color = mix(vec3(.025, .12, .15), vec3(.09, .26, .28), pool * .18 + vUv.y * .4);
    }
    if (wavesActive) {
      vec3 normal = normalize(vec3(-slope.x * 2.8, slope.y * 2.8, 1.0));
      float shine = pow(max(dot(reflect(-normalize(vec3(-.4, .7, 1.0)), normal), vec3(0., 0., 1.)), 0.0), 22.0);
      float light = (slope.x - slope.y) * .16 * strength;
      color += light * vec3(.65, .9, 1.0) + shine * min(length(slope) * .6, .22) * strength;
    }
    fragColor = sRGBTransferOETF(vec4(color, 1.0));
  }
`

/** A single full-screen pass: no scene graph or 3D engine is needed for this effect. */
export class WaterRenderer {
  surface: WaterSurface
  private gl: WebGL2RenderingContext
  private canvas: HTMLCanvasElement
  private video: HTMLVideoElement
  private program: WebGLProgram
  private quad: WebGLBuffer
  private vao: WebGLVertexArrayObject
  private heightTexture: WebGLTexture
  private videoTexture: WebGLTexture
  private uniforms: Record<string, WebGLUniformLocation> = {}
  private width = 1
  private height = 1
  private pixelRatio = Math.min(devicePixelRatio, 1.75)
  private videoWidth = 0
  private videoHeight = 0
  private coverValue = { x: 1, y: 1 }
  private coverWidth = 0
  private coverHeight = 0
  private surfaceVersion = -1
  private videoVersion = 0
  private uploadedVideoVersion = -1
  private drawnVideoVersion = -1
  private videoCallback = 0
  private hasVideoFrameCallback: boolean
  private lastVideoTime = -1
  private lastCameraReady = false
  private dirty = true
  private disposed = false
  private floatFilter: number

  constructor(canvas: HTMLCanvasElement, video: HTMLVideoElement) {
    this.canvas = canvas; this.video = video
    this.hasVideoFrameCallback = typeof video.requestVideoFrameCallback === 'function'
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' })
    if (!gl) throw new Error('WebGL 2 is unavailable')
    this.gl = gl
    this.floatFilter = gl.getExtension('OES_texture_float_linear') ? gl.LINEAR : gl.NEAREST
    const vertex = this.compile(gl.VERTEX_SHADER, vertexShader)
    const fragment = this.compile(gl.FRAGMENT_SHADER, fragmentShader)
    this.program = gl.createProgram()!
    gl.attachShader(this.program, vertex); gl.attachShader(this.program, fragment); gl.linkProgram(this.program)
    gl.deleteShader(vertex); gl.deleteShader(fragment)
    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
      const message = gl.getProgramInfoLog(this.program)
      gl.deleteProgram(this.program)
      throw new Error(message || 'Water shader linking failed')
    }
    gl.useProgram(this.program)
    for (const name of ['cameraImage', 'heightField', 'texel', 'cover', 'resolution', 'strength', 'cameraReady', 'wavesActive', 'time']) {
      this.uniforms[name] = gl.getUniformLocation(this.program, name)!
    }
    this.quad = gl.createBuffer()!; this.vao = gl.createVertexArray()!
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      -1, 1, 0, 1, -1, -1, 0, 0, 1, 1, 1, 1,
      -1, -1, 0, 0, 1, -1, 1, 0, 1, 1, 1, 1,
    ]), gl.STATIC_DRAW)
    for (const [name, offset] of [['position', 0], ['uv', 8]] as const) {
      const location = gl.getAttribLocation(this.program, name)
      gl.enableVertexAttribArray(location); gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 16, offset)
    }
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
    this.videoTexture = this.createTexture(0, gl.LINEAR)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]))
    this.heightTexture = this.createTexture(1, this.floatFilter)
    this.surface = new WaterSurface(1, 1)
    this.allocateSurface()
    gl.uniform1i(this.uniforms.cameraImage, 0); gl.uniform1i(this.uniforms.heightField, 1)
    gl.uniform1f(this.uniforms.strength, 1)
    if (this.hasVideoFrameCallback) this.videoCallback = video.requestVideoFrameCallback(this.onVideoFrame)
  }

  private compile(type: number, source: string) {
    const gl = this.gl, shader = gl.createShader(type)!
    gl.shaderSource(shader, source); gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const message = gl.getShaderInfoLog(shader)
      gl.deleteShader(shader)
      throw new Error(message || 'Water shader compilation failed')
    }
    return shader
  }

  private createTexture(unit: number, filter: number) {
    const gl = this.gl, texture = gl.createTexture()!
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return texture
  }

  private allocateSurface() {
    const gl = this.gl
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.heightTexture)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, this.surface.width, this.surface.height, 0, gl.RED, gl.FLOAT, this.surface.heights)
    gl.uniform2f(this.uniforms.texel, 1 / this.surface.width, 1 / this.surface.height)
    this.surfaceVersion = this.surface.version
  }

  private onVideoFrame = () => {
    if (this.disposed) return
    this.videoVersion++
    this.videoCallback = this.video.requestVideoFrameCallback(this.onVideoFrame)
  }

  /** Share the decoded-frame identity with inference, avoiding duplicate camera processing. */
  get cameraFrameVersion() {
    if (!this.hasVideoFrameCallback && this.video.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = this.video.currentTime; this.videoVersion++
    }
    return this.videoVersion
  }

  resize(width: number, height: number) {
    width = Math.max(1, width); height = Math.max(1, height)
    if (width === this.width && height === this.height) return
    this.width = width; this.height = height
    this.canvas.width = Math.floor(width * this.pixelRatio); this.canvas.height = Math.floor(height * this.pixelRatio)
    // Match the former renderer's rounded viewport inside its floored drawing buffer.
    this.gl.viewport(0, 0, Math.round(width * this.pixelRatio), Math.round(height * this.pixelRatio))
    this.surface = new WaterSurface(width, height)
    this.allocateSurface()
    this.coverWidth = 0
    this.gl.uniform2f(this.uniforms.resolution, width, height)
    this.dirty = true
  }

  get cover() {
    const width = this.video.videoWidth || 1280, height = this.video.videoHeight || 720
    if (this.coverWidth !== width || this.coverHeight !== height) {
      this.coverWidth = width; this.coverHeight = height
      this.coverValue = cameraCover(width, height, this.width, this.height)
      this.gl.uniform2f(this.uniforms.cover, this.coverValue.x, this.coverValue.y)
    }
    return this.coverValue
  }

  set strength(value: number) { this.gl.uniform1f(this.uniforms.strength, value); this.dirty = true }

  draw(time: number, cameraReady: boolean) {
    const frameVersion = this.cameraFrameVersion
    const surfaceChanged = this.surface.version !== this.surfaceVersion
    // With a flat surface, another display tick cannot change the same decoded camera frame.
    if (cameraReady && !this.surface.active && !surfaceChanged && !this.dirty && this.lastCameraReady && frameVersion === this.drawnVideoVersion) return
    const gl = this.gl
    this.cover
    if (cameraReady && (this.uploadedVideoVersion !== frameVersion || !this.lastCameraReady)) {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.videoTexture)
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
      if (this.videoWidth !== this.video.videoWidth || this.videoHeight !== this.video.videoHeight) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, this.video)
        this.videoWidth = this.video.videoWidth; this.videoHeight = this.video.videoHeight
      } else {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.video)
      }
      this.uploadedVideoVersion = frameVersion
    }
    if (surfaceChanged) {
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.heightTexture)
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.surface.width, this.surface.height, gl.RED, gl.FLOAT, this.surface.heights)
      this.surfaceVersion = this.surface.version
    }
    gl.uniform1i(this.uniforms.cameraReady, Number(cameraReady))
    gl.uniform1i(this.uniforms.wavesActive, Number(this.surface.active))
    if (!cameraReady) gl.uniform1f(this.uniforms.time, time)
    gl.drawArrays(gl.TRIANGLES, 0, 6)
    this.drawnVideoVersion = frameVersion; this.lastCameraReady = cameraReady; this.dirty = false
  }

  dispose() {
    this.disposed = true
    if (this.videoCallback) this.video.cancelVideoFrameCallback(this.videoCallback)
    const gl = this.gl
    gl.deleteTexture(this.heightTexture); gl.deleteTexture(this.videoTexture)
    gl.deleteBuffer(this.quad); gl.deleteVertexArray(this.vao); gl.deleteProgram(this.program)
  }
}
