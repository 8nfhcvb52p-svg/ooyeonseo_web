import * as THREE from 'three'

export type Expression = 'soft' | 'happy' | 'wink'
export const CHARACTER_PALETTES = {
  honey: { name: '햇살 허니', hair: '#ac8151', shadow: '#936c45', dress: '#e8cf70', accent: '#a85d74', eye: '#383b46' },
  cocoa: { name: '모카 코코아', hair: '#52352b', shadow: '#3c2826', dress: '#b5d9db', accent: '#ad839d', eye: '#343039' },
  lilac: { name: '달빛 라일락', hair: '#9b8ac7', shadow: '#80709f', dress: '#cbbbdc', accent: '#74638e', eye: '#42374d' },
  rose: { name: '벚꽃 로즈', hair: '#bf8696', shadow: '#a06b7b', dress: '#e4b4c1', accent: '#95566c', eye: '#49313f' },
  mint: { name: '새벽 민트', hair: '#739d9d', shadow: '#587f84', dress: '#b4d7ce', accent: '#4f7d83', eye: '#2d4147' },
} as const
export type Palette = keyof typeof CHARACTER_PALETTES
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const HEAD = { x: .337, y: .39, z: .268 }

// The same jaw and forehead profile drives both the solid head and its facial decal.
function jaw(y: number) { return 1 - .25 * Math.pow(Math.max(0, -y / HEAD.y), .85) }
function faceDepth(x: number, y: number) {
  const r = Math.max(0, 1 - (x / (HEAD.x * jaw(y))) ** 2 - (y / HEAD.y) ** 2)
  return HEAD.z * Math.pow(r, .36)
}

function faceTexture(expression: Expression | 'blink', eyeColor: string) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1024
  const c = canvas.getContext('2d')!
  for (const x of [209, 815]) {
    const blush = c.createRadialGradient(x, 685, 6, x, 685, 146)
    blush.addColorStop(0, '#e9979760'); blush.addColorStop(1, '#e9979700')
    c.fillStyle = blush; c.fillRect(x - 146, 539, 292, 292)
  }
  for (const [i, x] of [267, 757].entries()) {
    const closed = expression === 'blink' || expression === 'happy' || (expression === 'wink' && i === 1)
    c.save(); c.translate(x, 505); c.scale(1.08, 1.06)
    const side = i === 0 ? -1 : 1
    if (closed) {
      c.strokeStyle = '#33282c'; c.lineWidth = 13; c.lineCap = 'round'
      c.beginPath(); c.moveTo(-113, 10); c.quadraticCurveTo(0, -70, 113, 10); c.stroke()
      c.beginPath(); c.moveTo(side * 93, -5); c.lineTo(side * 125, -30); c.stroke()
    } else {
      c.save()
      c.beginPath(); c.moveTo(-125, -61); c.bezierCurveTo(-105, -157, 72, -173, 123, -73)
      c.bezierCurveTo(146, 32, 99, 158, 15, 164); c.bezierCurveTo(-84, 172, -134, 67, -125, -61)
      c.clip(); c.fillStyle = '#fffaf2'; c.fillRect(-150, -185, 300, 370)
      // Almost-black, oversized irises with restrained bottom reflections, as in the references.
      const iris = c.createLinearGradient(0, -140, 0, 170)
      iris.addColorStop(0, '#05060a'); iris.addColorStop(.65, '#0b0e15'); iris.addColorStop(1, eyeColor)
      c.fillStyle = iris; c.beginPath(); c.ellipse(0, 5, 119, 163, 0, 0, Math.PI * 2); c.fill()
      c.fillStyle = '#040509'; c.beginPath(); c.ellipse(0, -8, 59, 104, 0, 0, Math.PI * 2); c.fill()
      c.strokeStyle = '#8f9da877'; c.lineWidth = 8
      c.beginPath(); c.ellipse(0, 42, 90, 105, 0, .45, Math.PI - .45); c.stroke()
      c.fillStyle = '#fffdf9'; c.beginPath(); c.ellipse(-49, -82, 22, 31, -.35, 0, Math.PI * 2); c.fill()
      c.beginPath(); c.ellipse(-76, -41, 7, 12, -.4, 0, Math.PI * 2); c.fill()
      c.fillStyle = '#f5f9ff9c'; c.beginPath(); c.ellipse(54, 100, 10, 15, .4, 0, Math.PI * 2); c.fill(); c.restore()
      c.strokeStyle = '#302329'; c.lineWidth = 15; c.lineCap = 'round'
      c.beginPath(); c.moveTo(-126, -58); c.bezierCurveTo(-104, -158, 74, -171, 125, -72); c.stroke()
      c.lineWidth = 5; c.strokeStyle = '#775c5f88'
      c.beginPath(); c.moveTo(-88, 137); c.quadraticCurveTo(0, 186, 86, 136); c.stroke()
      c.strokeStyle = '#302329'; c.lineWidth = 8
      for (let j = 0; j < 2; j++) {
        c.beginPath(); c.moveTo(side * (109 - j * 15), -91 - j * 15); c.lineTo(side * (137 - j * 20), -114 - j * 21); c.stroke()
      }
    }
    c.strokeStyle = '#82644e88'; c.lineWidth = 6; c.lineCap = 'round'
    c.beginPath(); c.moveTo(-85, -201); c.quadraticCurveTo(0, -224, 77, -202); c.stroke()
    c.restore()
  }
  // A quiet, tiny nose and mouth keep the eyes as the focus.
  c.strokeStyle = '#b98c7a77'; c.lineWidth = 3; c.lineCap = 'round'
  c.beginPath(); c.moveTo(510, 739); c.quadraticCurveTo(505, 749, 516, 748); c.stroke()
  c.strokeStyle = '#a7706d'; c.fillStyle = '#b9787a'; c.lineWidth = 4
  c.beginPath(); c.moveTo(481, 927)
  if (expression === 'happy') {
    c.quadraticCurveTo(512, 940, 543, 927); c.quadraticCurveTo(512, 980, 481, 927); c.fill()
  } else { c.quadraticCurveTo(496, 934, 508, 929); c.quadraticCurveTo(524, 936, 543, 925); c.stroke() }
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function shirtTexture(color: string) {
  const canvas = document.createElement('canvas'); canvas.width = 64; canvas.height = 512
  const c = canvas.getContext('2d')!
  c.fillStyle = '#fffaf0'; c.fillRect(0, 0, 64, 512)
  c.fillStyle = color
  for (let y = 0; y < 512; y += 32) c.fillRect(0, y, 64, 19)
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function hairTexture() {
  const canvas = document.createElement('canvas'); canvas.width = 128; canvas.height = 512
  const c = canvas.getContext('2d')!
  const sheen = c.createLinearGradient(0, 0, 128, 0)
  sheen.addColorStop(0, '#b8b0a7'); sheen.addColorStop(.22, '#eee9e0'); sheen.addColorStop(.34, '#fffdf7')
  sheen.addColorStop(.52, '#e0d9ce'); sheen.addColorStop(.76, '#d1c8b9'); sheen.addColorStop(1, '#b8b0a7')
  c.fillStyle = sheen; c.fillRect(0, 0, 128, 512)
  for (let x = 3; x < 128; x += 7) {
    c.strokeStyle = x % 3 ? '#503d2914' : '#fffaf033'; c.lineWidth = .6
    c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + 2, 130, x - 2, 300, x, 512); c.stroke()
  }
  const band = c.createLinearGradient(0, 0, 0, 512)
  band.addColorStop(0, '#ffffff00'); band.addColorStop(.19, '#ffffff00'); band.addColorStop(.32, '#ffffff45'); band.addColorStop(.43, '#ffffff00'); band.addColorStop(1, '#ffffff00')
  c.fillStyle = band; c.fillRect(0, 0, 128, 512)
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4
  return texture
}

function catTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 512
  const c = canvas.getContext('2d')!
  c.lineWidth = 6; c.lineJoin = 'round'; c.strokeStyle = '#71777b'; c.fillStyle = '#fffaf0'
  c.beginPath(); c.moveTo(137, 192); c.lineTo(146, 91); c.lineTo(214, 136)
  c.quadraticCurveTo(256, 123, 300, 136); c.lineTo(369, 91); c.lineTo(380, 193)
  c.bezierCurveTo(449, 332, 352, 386, 256, 383); c.bezierCurveTo(154, 389, 62, 328, 137, 192); c.fill(); c.stroke()
  c.save(); c.beginPath(); c.ellipse(180, 196, 69, 78, -.5, 0, Math.PI * 2); c.clip(); c.fillStyle = '#e5c890'; c.fillRect(85, 110, 145, 170); c.restore()
  c.fillStyle = '#6b6261'
  for (const x of [199, 317]) { c.beginPath(); c.ellipse(x, 259, 12, 16, 0, 0, Math.PI * 2); c.fill() }
  c.fillStyle = '#d1a3a1'; c.beginPath(); c.moveTo(246, 282); c.lineTo(268, 282); c.lineTo(257, 294); c.closePath(); c.fill()
  c.strokeStyle = '#8e7b73'; c.lineWidth = 4; c.beginPath(); c.moveTo(257, 294); c.quadraticCurveTo(240, 317, 225, 300); c.moveTo(257, 294); c.quadraticCurveTo(275, 317, 289, 300); c.stroke()
  c.fillStyle = '#d6979266'
  for (const x of [162, 352]) { c.beginPath(); c.ellipse(x, 291, 24, 10, 0, 0, Math.PI * 2); c.fill() }
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

export class AnimeCharacter {
  readonly root = new THREE.Group()
  private upper = new THREE.Group()
  private head = new THREE.Group()
  private hair: THREE.MeshStandardMaterial
  private hairShadow: THREE.MeshStandardMaterial
  private hairLight: THREE.MeshStandardMaterial
  private hairOutline = new THREE.MeshBasicMaterial({ color: '#735735' })
  private fabric: THREE.MeshStandardMaterial
  private accent: THREE.MeshStandardMaterial
  private skin = new THREE.MeshStandardMaterial({ color: '#ffe3ce', roughness: .95 })
  private gold = new THREE.MeshStandardMaterial({ color: '#e0c378', metalness: .25, roughness: .55 })
  private white = new THREE.MeshStandardMaterial({ color: '#fff9ee', roughness: .9 })
  private denim = new THREE.MeshStandardMaterial({ color: '#44586e', roughness: 1, side: THREE.DoubleSide })
  private seam = new THREE.MeshStandardMaterial({ color: '#c7b898', roughness: 1 })
  private face: THREE.MeshBasicMaterial
  private textures: Record<Expression | 'blink', THREE.CanvasTexture>
  private locks: THREE.Group[] = []
  private leftArm = new THREE.Group()
  private rightArm = new THREE.Group()
  private expression: Expression = 'soft'
  private waveStart = -100

  constructor() {
    const p = CHARACTER_PALETTES.honey
    const strands = hairTexture()
    this.hair = new THREE.MeshStandardMaterial({ color: p.hair, map: strands, roughness: .46, metalness: 0 })
    this.hairShadow = new THREE.MeshStandardMaterial({ color: p.shadow, map: strands, roughness: .6 })
    this.hairLight = new THREE.MeshStandardMaterial({ color: p.hair, map: strands, roughness: .42 })
    this.hairLight.color.lerp(new THREE.Color('#ecd5a3'), .18)
    this.fabric = new THREE.MeshStandardMaterial({ map: shirtTexture(p.dress), roughness: 1, side: THREE.DoubleSide })
    this.accent = new THREE.MeshStandardMaterial({ color: p.accent, roughness: .8 })
    this.textures = this.makeTextures(p.eye)
    this.face = new THREE.MeshBasicMaterial({ map: this.textures.soft, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
    this.root.add(this.upper); this.buildBody(); this.buildHead()
    this.root.name = 'Luna — honey twin-tail anime character'
  }

  private makeTextures(color: string) {
    return Object.fromEntries(['soft', 'happy', 'wink', 'blink'].map(e => [e, faceTexture(e as Expression | 'blink', color)])) as Record<Expression | 'blink', THREE.CanvasTexture>
  }

  private mesh(geometry: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D, position = v(0, 0, 0)) {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.copy(position); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh)
    return mesh
  }

  private ellipsoid(parent: THREE.Object3D, material: THREE.Material, position: THREE.Vector3, scale: THREE.Vector3) {
    const geometry = new THREE.SphereGeometry(1, 40, 28)
    if (material === this.fabric) {
      const uv = geometry.attributes.uv, pos = geometry.attributes.position
      for (let i = 0; i < uv.count; i++) uv.setY(i, (pos.getY(i) * scale.y + scale.y) / .735)
    }
    const mesh = this.mesh(geometry, material, parent, position)
    mesh.scale.copy(scale)
    return mesh
  }

  private tube(points: THREE.Vector3[], radius: number, material: THREE.Material, parent: THREE.Object3D) {
    return this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 32, radius, 8, false), material, parent)
  }

  // A fixed width axis gives thin blade-shaped strands rather than rounded tubes.
  private lock(points: THREE.Vector3[], width: number, depth: number, material: THREE.Material, parent: THREE.Object3D) {
    const curve = new THREE.CatmullRomCurve3(points)
    const vertices: number[] = [], indices: number[] = [], uvs: number[] = []
    for (let i = 0; i <= 36; i++) {
      const t = i / 36, center = curve.getPoint(t), tangent = curve.getTangent(t)
      const across = v(1, 0, 0).addScaledVector(tangent, -tangent.x).normalize()
      const normal = tangent.clone().cross(across).normalize()
      const taper = Math.max(.005, Math.pow(Math.sin((.22 + t * .78) * Math.PI), .7))
      for (let j = 0; j <= 12; j++) {
        const a = j / 12 * Math.PI * 2
        const point = center.clone().addScaledVector(across, Math.cos(a) * width * taper).addScaledVector(normal, Math.sin(a) * depth * taper)
        vertices.push(point.x, point.y, point.z)
        uvs.push(j / 12, 1 - t)
        if (i < 36 && j < 12) { const k = i * 13 + j; indices.push(k, k + 1, k + 13, k + 1, k + 14, k + 13) }
      }
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3)); geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); geometry.setIndex(indices); geometry.computeVertexNormals()
    const outline = geometry.clone(), pos = outline.attributes.position, normals = outline.attributes.normal
    for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i) + normals.getX(i) * .0007, pos.getY(i) + normals.getY(i) * .0007, pos.getZ(i) + normals.getZ(i) * .0007)
    // Reverse the hull itself so the thin ink contour also survives standard GLB export.
    const index = outline.index!
    for (let i = 0; i < index.count; i += 3) { const b = index.getX(i + 1); index.setX(i + 1, index.getX(i + 2)); index.setX(i + 2, b) }
    for (let i = 0; i < normals.count; i++) normals.setXYZ(i, -normals.getX(i), -normals.getY(i), -normals.getZ(i))
    const ink = this.mesh(outline, this.hairOutline, parent); ink.castShadow = false; ink.receiveShadow = false
    return this.mesh(geometry, material, parent)
  }

  private buildHead() {
    this.head.position.y = 3.04; this.upper.add(this.head)
    const headGeometry = new THREE.SphereGeometry(1, 64, 48)
    const positions = headGeometry.attributes.position
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i) * HEAD.x * jaw(positions.getY(i) * HEAD.y)
      const y = positions.getY(i) * HEAD.y
      const z = positions.getZ(i) >= 0 ? faceDepth(x, y) : positions.getZ(i) * HEAD.z
      positions.setXYZ(i, x, y, z)
    }
    headGeometry.computeVertexNormals()
    this.mesh(headGeometry, this.skin, this.head).receiveShadow = false
    for (const side of [-1, 1]) this.ellipsoid(this.head, this.skin, v(side * .32, -.055, -.015), v(.044, .078, .043))
    const vertices: number[] = [], uv: number[] = [], indices: number[] = []
    for (let y = 0; y <= 40; y++) for (let x = 0; x <= 48; x++) {
      const px = (x / 48 - .5) * .59, py = (.5 - y / 40) * .55 - .035
      vertices.push(px, py, faceDepth(px, py) + .0015); uv.push(x / 48, 1 - y / 40)
      if (y < 40 && x < 48) { const i = y * 49 + x; indices.push(i, i + 49, i + 1, i + 1, i + 49, i + 50) }
    }
    const face = new THREE.BufferGeometry()
    face.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3)); face.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); face.setIndex(indices); face.computeVertexNormals()
    this.mesh(face, this.face, this.head).castShadow = false
    const nose = new THREE.BufferGeometry()
    nose.setAttribute('position', new THREE.Float32BufferAttribute([-.009, -.14, faceDepth(-.009, -.14), .009, -.14, faceDepth(.009, -.14), 0, -.178, faceDepth(0, -.178) + .014], 3)); nose.computeVertexNormals()
    this.mesh(nose, this.skin, this.head).castShadow = false
    this.ellipsoid(this.head, this.hairShadow, v(0, .035, -.09), v(.367, .414, .257))
    const cap = this.mesh(new THREE.SphereGeometry(1, 64, 32, 0, Math.PI * 2, 0, 1.32), this.hair, this.head, v(0, .022, -.025))
    cap.scale.set(.363, .422, .292)
    // Side-swept overlapping fringe, with individually pointed ends and engraved fine strands.
    for (let i = -5; i <= 5; i++) {
      const x = i * .053
      const endY = .008 + .09 * (Math.abs(i) / 5) ** 2 - (i > 0 ? .045 : 0)
      const points = [v(-.025 + x * .3, .425, .015), v(x * .78 - .005, .32, .23), v(x + .018, .16, .288), v(x + .054, endY, .276 - Math.abs(i) * .003)]
      this.lock(points, .049 + (i === 1 ? .015 : 0), .017, i % 3 === 0 ? this.hairLight : this.hair, this.head)
      for (const offset of [-.012, .013]) {
        const curve = new THREE.CatmullRomCurve3(points)
        const line = Array.from({ length: 16 }, (_, j) => { const p = curve.getPoint(.04 + j / 15 * .84); return v(p.x + offset, p.y + .001, p.z + .022) })
        this.tube(line, .0008, offset < 0 ? this.hairShadow : this.hairLight, this.head).castShadow = false
      }
    }
    for (const side of [-1, 1]) {
      this.lock([v(side * .26, .3, .13), v(side * .335, .07, .16), v(side * .31, -.19, .178), v(side * .245, -.39, .145)], .062, .027, this.hair, this.head)
      this.lock([v(side * .31, .24, .07), v(side * .354, 0, .08), v(side * .345, -.18, .1), v(side * .29, -.32, .1)], .039, .022, this.hairLight, this.head)
      const flowing = new THREE.Group(); flowing.position.set(side * .338, .085, -.085); this.head.add(flowing); this.locks.push(flowing)
      for (let i = 0; i < 9; i++) {
        const x = side * (i - 4) * .025, z = Math.sin(i * 1.7) * .024
        const points = [v(x * .35, 0, z), v(x + side * .14, -.38, z - .055), v(x + side * .19, -1.08, z - .03), v(x + side * (.14 + (i % 3) * .018), -1.88 + Math.abs(i - 4) * .043, z + .09)]
        this.lock(points, .043, .036, i % 4 === 0 ? this.hairLight : i % 3 === 0 ? this.hairShadow : this.hair, flowing)
      }
      this.mesh(new THREE.TorusGeometry(.064, .013, 10, 32), this.accent, this.head, v(side * .366, .064, -.084)).rotation.y = Math.PI / 2
      // Ivory headphones and a slender gold headband echo the reference's casual look.
      const ear = this.mesh(new THREE.CylinderGeometry(.11, .11, .046, 48), this.white, this.head, v(side * .361, .023, -.018)); ear.rotation.z = Math.PI / 2
      const earRing = this.mesh(new THREE.TorusGeometry(.097, .009, 10, 48), this.gold, this.head, v(side * .389, .023, -.018)); earRing.rotation.y = Math.PI / 2
      const disc = this.mesh(new THREE.CylinderGeometry(.078, .078, .009, 40), this.accent, this.head, v(side * .392, .023, -.018)); disc.rotation.z = Math.PI / 2
    }
    this.tube([v(-.375, .04, -.04), v(-.365, .3, -.06), v(-.22, .43, -.07), v(0, .465, -.07), v(.22, .43, -.07), v(.365, .3, -.06), v(.375, .04, -.04)], .015, this.gold, this.head)
  }

  private bodySurface(profile: number[][], material: THREE.Material, parent: THREE.Object3D, depth = .65, pleats = false) {
    const points = profile.map(([radius, height]) => new THREE.Vector2(radius, height))
    const mesh = this.mesh(new THREE.LatheGeometry(points, 96), material, parent)
    mesh.scale.z = depth
    if (material === this.fabric) {
      const uv = mesh.geometry.attributes.uv, pos = mesh.geometry.attributes.position
      for (let i = 0; i < uv.count; i++) uv.setY(i, (pos.getY(i) - 1.77) / .735)
    }
    if (pleats) {
      const pos = mesh.geometry.attributes.position
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), z = pos.getZ(i), y = pos.getY(i), a = Math.atan2(x, z)
        const amount = .009 * THREE.MathUtils.clamp((1.8 - y) / .4, 0, 1)
        pos.setXYZ(i, x + Math.sin(a) * Math.cos(a * 12) * amount, y, z + Math.cos(a) * Math.cos(a * 12) * amount)
      }
      mesh.geometry.computeVertexNormals()
    }
    return mesh
  }

  private buildBody() {
    this.mesh(new THREE.CylinderGeometry(.066, .084, .24, 32), this.skin, this.upper, v(0, 2.61, -.012))
    this.bodySurface([[.233, 1.77], [.227, 1.82], [.198, 1.99], [.215, 2.18], [.257, 2.37], [.238, 2.44], [.12, 2.5], [.086, 2.505]], this.fabric, this.upper)
    const collar = this.mesh(new THREE.TorusGeometry(.091, .012, 10, 48), this.gold, this.upper, v(0, 2.502, 0)); collar.rotation.x = Math.PI / 2; collar.scale.y = .7
    this.bodySurface([[.231, 1.773], [.235, 1.8], [.232, 1.83]], this.gold, this.upper)
    this.bodySurface([[.242, 1.79], [.27, 1.72], [.315, 1.52], [.338, 1.36]], this.denim, this.upper, .72, true)
    this.bodySurface([[.243, 1.79], [.25, 1.755]], this.accent, this.upper, .72)
    this.bodySurface([[.339, 1.38], [.342, 1.355]], this.seam, this.upper, .72, true)
    for (const side of [-1, 1]) {
      this.tube([v(side * .23, 1.73, .11), v(side * .202, 1.62, .172), v(side * .12, 1.58, .207)], .003, this.seam, this.upper)
      this.tube([v(side * .12, 1.59, -.21), v(side * .19, 1.56, -.19), v(side * .23, 1.65, -.16)], .003, this.seam, this.upper)
    }
    this.ellipsoid(this.upper, this.gold, v(0, 1.771, .183), v(.013, .013, .006))
    this.tube([v(0, 1.74, .189), v(0, 1.63, .22), v(0, 1.56, .229)], .0025, this.seam, this.upper)
    // A small cat illustration on the curved shirt, embedded in GLB exports.
    const art = new THREE.PlaneGeometry(.277, .277, 16, 12)
    const artPos = art.attributes.position
    for (let i = 0; i < artPos.count; i++) {
      const x = artPos.getX(i), y = artPos.getY(i)
      artPos.setZ(i, .146 * Math.sqrt(Math.max(0, 1 - (x / .226) ** 2)) + .006 + y * .04)
    }
    const cat = this.mesh(art, new THREE.MeshBasicMaterial({ map: catTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), this.upper, v(0, 2.053, 0)); cat.castShadow = false
    // Necklace chain and a quiet rose bow under the neckline.
    this.tube([v(-.11, 2.473, .072), v(-.08, 2.38, .144), v(0, 2.3, .165), v(.08, 2.38, .144), v(.11, 2.473, .072)], .0028, this.gold, this.upper)
    for (const side of [-1, 1]) {
      this.ellipsoid(this.upper, this.accent, v(side * .035, 2.307, .178), v(.039, .024, .009)).rotation.z = side * .25
      const arm = side === -1 ? this.leftArm : this.rightArm
      arm.position.set(side * .262, 2.4, 0); arm.rotation.z = side * .105; this.upper.add(arm)
      const sleeve = this.bodySurface([[.079, -.18], [.096, -.13], [.106, -.045], [.102, .01], [.083, .048], [.035, .069], [.002, .07]], this.fabric, arm, .88)
      sleeve.position.set(side * .026, -.015, 0); sleeve.rotation.z = side * -.12
      const sleeveUV = sleeve.geometry.attributes.uv, sleevePos = sleeve.geometry.attributes.position
      for (let i = 0; i < sleeveUV.count; i++) sleeveUV.setY(i, (sleevePos.getY(i) + .18) / .735)
      this.mesh(new THREE.CylinderGeometry(.078, .075, .025, 32), this.white, arm, v(side * .032, -.177, 0))
      const armPoints = [v(side * .031, -.17, 0), v(side * .039, -.3, .007), v(side * .03, -.455, .025), v(side * .014, -.64, .064), v(side * .005, -.75, .078)]
      this.limb(armPoints, [.07, .061, .052, .048, .035], arm)
      this.ellipsoid(arm, this.skin, v(side * .003, -.815, .081), v(.043, .073, .025))
      this.ellipsoid(arm, this.skin, v(side * -.036, -.807, .096), v(.014, .04, .016)).rotation.z = side * -.4
      for (let i = 0; i < 4; i++) this.ellipsoid(arm, this.skin, v((i - 1.5) * .017, -.887 + Math.abs(i - 1.5) * .006, .082), v(.009, .041 - Math.abs(i - 1.5) * .004, .013))
      const wrist = this.mesh(new THREE.TorusGeometry(.039, .007, 8, 32), this.accent, arm, v(side * .006, -.755, .079)); wrist.rotation.x = Math.PI / 2
      // Continuous tapered limbs retain a soft knee and calf silhouette.
      const leg = new THREE.Group(); leg.position.x = side * .131; this.root.add(leg)
      this.limb([v(0, 1.52, 0), v(side * .006, 1.29, -.008), v(side * .014, 1.03, .01), v(side * .013, .8, .018), v(side * .008, .57, -.018), v(0, .29, 0), v(0, .13, .026)], [.105, .103, .085, .069, .079, .053, .045], leg)
      const sock = this.bodySurface([[.052, .14], [.056, .3], [.077, .49], [.079, .62], [.076, .65]], this.white, leg, 1)
      sock.position.z = -.008
      this.mesh(new THREE.CylinderGeometry(.078, .079, .025, 32), this.accent, leg, v(0, .612, -.008))
      this.mesh(new THREE.CylinderGeometry(.08, .079, .027, 32), this.white, leg, v(0, .65, -.008))
      this.ellipsoid(leg, this.accent, v(0, .089, .077), v(.073, .071, .143))
      this.ellipsoid(leg, this.denim, v(0, .036, .078), v(.075, .022, .145))
      this.tube([v(-.061, .13, .06), v(0, .162, .1), v(.061, .13, .06)], .009, this.accent, leg)
      this.ellipsoid(leg, this.gold, v(.042, .137, .099), v(.014, .009, .008))
    }
  }

  private limb(points: THREE.Vector3[], radii: number[], parent: THREE.Object3D) {
    const curve = new THREE.CatmullRomCurve3(points), frames = curve.computeFrenetFrames(48, false)
    const vertices: number[] = [], indices: number[] = []
    for (let i = 0; i <= 48; i++) {
      const t = i / 48, p = curve.getPoint(t), f = t * (radii.length - 1), k = Math.min(radii.length - 2, Math.floor(f))
      const radius = THREE.MathUtils.lerp(radii[k], radii[k + 1], THREE.MathUtils.smoothstep(f - k, 0, 1))
      for (let j = 0; j <= 16; j++) {
        const a = j / 16 * Math.PI * 2
        const point = p.clone().addScaledVector(frames.normals[i], Math.cos(a) * radius).addScaledVector(frames.binormals[i], Math.sin(a) * radius * .88)
        vertices.push(point.x, point.y, point.z)
        if (i < 48 && j < 16) { const index = i * 17 + j; indices.push(index, index + 1, index + 17, index + 1, index + 18, index + 17) }
      }
    }
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3)); geometry.setIndex(indices); geometry.computeVertexNormals()
    return this.mesh(geometry, this.skin, parent)
  }

  setPalette(key: Palette) {
    const p = CHARACTER_PALETTES[key]
    this.hair.color.set(p.hair); this.hairShadow.color.set(p.shadow)
    this.hairOutline.color.set(p.shadow).multiplyScalar(.65)
    this.hairLight.color.set(p.hair).lerp(new THREE.Color('#f8e9d0'), .18)
    this.fabric.map?.dispose(); this.fabric.map = shirtTexture(p.dress); this.fabric.needsUpdate = true
    this.accent.color.set(p.accent)
    Object.values(this.textures).forEach(texture => texture.dispose()); this.textures = this.makeTextures(p.eye)
    this.face.map = this.textures[this.expression]; this.face.needsUpdate = true
  }

  setExpression(expression: Expression) { this.expression = expression; this.face.map = this.textures[expression] }
  wave(time: number) { this.waveStart = time }

  update(time: number, animate: boolean) {
    const t = animate ? time : 0
    this.upper.position.y = Math.sin(t * 1.8) * .006
    this.upper.rotation.z = Math.sin(t * .75) * .008
    this.head.rotation.z = Math.sin(t * .6) * .018
    this.head.rotation.y = Math.sin(t * .45) * .025
    this.locks.forEach((lock, i) => { lock.rotation.x = Math.sin(t * 1.3 + i) * .015; lock.rotation.z = Math.sin(t * .9 + i) * .012 })
    const wave = time - this.waveStart
    if (wave < 2.8) {
      const envelope = Math.min(1, wave * 4, (2.8 - wave) * 4)
      this.rightArm.rotation.z = .105 + envelope * (2.15 + Math.sin(wave * 13) * .16)
      this.rightArm.rotation.x = -.15 * envelope
    } else { this.rightArm.rotation.z = .105 + Math.sin(t * 1.8) * .012; this.rightArm.rotation.x = 0 }
    this.leftArm.rotation.z = -.105 - Math.sin(t * 1.8) * .012
    const blinking = animate && time % 4.7 > 4.53
    const texture = this.textures[blinking ? 'blink' : this.expression]
    if (this.face.map !== texture) this.face.map = texture
  }

  dispose() {
    const materials = new Set<THREE.Material>(), textures = new Set<THREE.Texture>(Object.values(this.textures))
    this.root.traverse(object => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose()
        ;(Array.isArray(object.material) ? object.material : [object.material]).forEach(material => materials.add(material))
      }
    })
    materials.forEach(material => {
      const map = (material as THREE.MeshStandardMaterial).map
      if (map) textures.add(map)
      material.dispose()
    })
    textures.forEach(texture => texture.dispose())
  }
}
