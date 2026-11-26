// Frozen pre-optimization implementation for numerical and pixel parity checks.
import * as THREE from 'three'
import { cameraCover, WaterSurface } from './water-surface-reference.ts'

const vertexShader = `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`
const fragmentShader = `
  uniform sampler2D cameraImage;
  uniform sampler2D heightField;
  uniform vec2 texel;
  uniform vec2 cover;
  uniform vec2 resolution;
  uniform float strength;
  uniform float cameraReady;
  uniform float time;
  varying vec2 vUv;

  void main() {
    // Simulation coordinates have their origin at the top left, just like landmarks.
    vec2 p = vec2(vUv.x, 1.0 - vUv.y);
    float left = texture2D(heightField, p - vec2(texel.x, 0.0)).r;
    float right = texture2D(heightField, p + vec2(texel.x, 0.0)).r;
    float up = texture2D(heightField, p - vec2(0.0, texel.y)).r;
    float down = texture2D(heightField, p + vec2(0.0, texel.y)).r;
    vec2 slope = vec2(right - left, down - up);
    vec2 offset = slope * strength * .024;
    offset.x *= resolution.y / resolution.x;
    vec2 refracted = p + offset;
    vec2 cameraUv = (refracted - .5) * cover + .5;
    cameraUv.x = 1.0 - cameraUv.x;
    cameraUv.y = 1.0 - cameraUv.y;
    cameraUv = clamp(cameraUv, .002, .998);
    vec3 color = sRGBTransferEOTF(texture2D(cameraImage, cameraUv)).rgb;
    // An abstract pool is visible while waiting for permission, never a fake camera.
    vec2 q = (vUv - .5) * vec2(resolution.x / resolution.y, 1.0);
    float pool = sin(length(q + offset * 2.0) * 32.0 - time * .35) * .5 + .5;
    vec3 idle = mix(vec3(.025, .12, .15), vec3(.09, .26, .28), pool * .18 + vUv.y * .4);
    color = mix(idle, color, cameraReady);
    vec3 normal = normalize(vec3(-slope.x * 2.8, slope.y * 2.8, 1.0));
    float shine = pow(max(dot(reflect(-normalize(vec3(-.4, .7, 1.0)), normal), vec3(0., 0., 1.)), 0.0), 22.0);
    float light = (slope.x - slope.y) * .16 * strength;
    color += light * vec3(.65, .9, 1.0) + shine * min(length(slope) * .6, .22) * strength;
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`

export class WaterRenderer {
  readonly renderer: THREE.WebGLRenderer
  surface: WaterSurface
  private texture: THREE.DataTexture
  private videoTexture: THREE.VideoTexture
  private material: THREE.ShaderMaterial
  private scene = new THREE.Scene()
  private camera = new THREE.Camera()
  private geometry = new THREE.PlaneGeometry(2, 2)
  private width = 1
  private height = 1
  private video: HTMLVideoElement

  constructor(canvas: HTMLCanvasElement, video: HTMLVideoElement) {
    this.video = video
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75))
    this.surface = new WaterSurface(1, 1)
    this.texture = this.makeTexture()
    this.videoTexture = new THREE.VideoTexture(video)
    this.videoTexture.colorSpace = THREE.SRGBColorSpace
    this.material = new THREE.ShaderMaterial({
      vertexShader, fragmentShader,
      uniforms: {
        cameraImage: { value: this.videoTexture }, heightField: { value: this.texture },
        texel: { value: new THREE.Vector2(1 / this.surface.width, 1 / this.surface.height) },
        cover: { value: new THREE.Vector2(1, 1) }, resolution: { value: new THREE.Vector2(1, 1) },
        strength: { value: 1 }, cameraReady: { value: 0 }, time: { value: 0 },
      }, depthTest: false, depthWrite: false,
    })
    this.scene.add(new THREE.Mesh(this.geometry, this.material))
  }

  private makeTexture() {
    const texture = new THREE.DataTexture(this.surface.heights, this.surface.width, this.surface.height, THREE.RedFormat, THREE.FloatType)
    const filter = this.renderer.extensions.has('OES_texture_float_linear') ? THREE.LinearFilter : THREE.NearestFilter
    texture.minFilter = filter; texture.magFilter = filter
    texture.needsUpdate = true
    return texture
  }

  resize(width: number, height: number) {
    this.width = Math.max(1, width); this.height = Math.max(1, height)
    this.renderer.setSize(this.width, this.height, false)
    this.surface = new WaterSurface(this.width, this.height)
    this.texture.dispose(); this.texture = this.makeTexture()
    this.material.uniforms.heightField.value = this.texture
    this.material.uniforms.texel.value.set(1 / this.surface.width, 1 / this.surface.height)
    this.material.uniforms.resolution.value.set(this.width, this.height)
  }

  get cover() { return cameraCover(this.video.videoWidth || 1280, this.video.videoHeight || 720, this.width, this.height) }
  set strength(value: number) { this.material.uniforms.strength.value = value }

  draw(time: number, cameraReady: boolean) {
    const cover = this.cover
    this.material.uniforms.cover.value.set(cover.x, cover.y)
    this.material.uniforms.cameraReady.value = Number(cameraReady)
    this.material.uniforms.time.value = time
    this.texture.needsUpdate = true
    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    this.geometry.dispose(); this.material.dispose(); this.texture.dispose(); this.videoTexture.dispose(); this.renderer.dispose()
  }
}
