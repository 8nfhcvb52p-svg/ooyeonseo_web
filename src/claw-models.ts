import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const sphere = new THREE.SphereGeometry(1, 20, 14)
export const FLOOR = 2.25
export const HOME_Y = 5.12
export const RAIL_Y = 5.46
export const CHUTE = new THREE.Vector3(1.12, HOME_Y, .86)
export const CHUTE_RIM = FLOOR + 1.4
export const TOY_SCALE = .72
export const TOY_COUNT = 48
export const FRIENDS = [
  { kind: 'white-drop', name: '루비 늘어진 귀', color: '#faf3ed', accent: '#c80c27' },
  { kind: 'black-classic', name: '블루 문 토끼', color: '#252224', accent: '#68c6ec' },
  { kind: 'white-heart', name: '루비 하트 토끼', color: '#faf3ed', accent: '#cb1027' },
  { kind: 'black-rebel', name: '블루 장난꾸러기', color: '#252224', accent: '#6bcbed' },
] as const
export type Collider = { center: THREE.Vector3; radius: number }

export function materials() {
  const fabricCanvas = document.createElement('canvas')
  fabricCanvas.width = fabricCanvas.height = 128
  const ctx = fabricCanvas.getContext('2d')!
  const data = ctx.createImageData(128, 128)
  for (let i = 0; i < data.data.length; i += 4) {
    const value = 110 + Math.random() * 80
    data.data[i] = data.data[i + 1] = data.data[i + 2] = value
    data.data[i + 3] = 255
  }
  ctx.putImageData(data, 0, 0)
  const fabric = new THREE.CanvasTexture(fabricCanvas)
  fabric.wrapS = fabric.wrapT = THREE.RepeatWrapping
  fabric.repeat.set(4, 4)
  return {
    shell: new THREE.MeshPhysicalMaterial({ color: '#251a1c', roughness: .38, metalness: .17, clearcoat: .35 }),
    red: new THREE.MeshPhysicalMaterial({ color: '#b51024', roughness: .32, metalness: .2, clearcoat: .55 }),
    deepRed: new THREE.MeshStandardMaterial({ color: '#74121e', roughness: .8 }),
    dark: new THREE.MeshStandardMaterial({ color: '#171215', roughness: .48, metalness: .3 }),
    metal: new THREE.MeshStandardMaterial({ color: '#c3c4ca', roughness: .24, metalness: .93 }),
    brass: new THREE.MeshStandardMaterial({ color: '#a51a2a', roughness: .27, metalness: .75 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#fff7fa', roughness: .035, transmission: .98, thickness: .018, ior: 1.35, envMapIntensity: .16 }),
    led: new THREE.MeshStandardMaterial({ color: '#fff2ef', emissive: '#ffd6d7', emissiveIntensity: 1.8 }),
    white: new THREE.MeshPhysicalMaterial({ color: '#f8f2ec', roughness: .64, sheen: .55, sheenRoughness: .8, bumpMap: fabric, bumpScale: .004 }),
    black: new THREE.MeshPhysicalMaterial({ color: '#252224', roughness: .53, sheen: .4, sheenColor: new THREE.Color('#6c6670'), bumpMap: fabric, bumpScale: .003 }),
    ruby: new THREE.MeshPhysicalMaterial({ color: '#c80623', roughness: .3, clearcoat: .45 }),
    blue: new THREE.MeshPhysicalMaterial({ color: '#48b8e1', roughness: .42, clearcoat: .2 }),
  }
}
export type Materials = ReturnType<typeof materials>

function mesh(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, position: number[]) {
  const result = new THREE.Mesh(geometry, material)
  result.position.set(position[0], position[1], position[2])
  result.castShadow = true
  result.receiveShadow = true
  parent.add(result)
  return result
}
export function box(parent: THREE.Object3D, size: number[], position: number[], material: THREE.Material, radius = .03) {
  return mesh(parent, new RoundedBoxGeometry(size[0], size[1], size[2], 3, Math.min(radius, ...size.map(value => value / 2))), material, position)
}
function ball(parent: THREE.Object3D, position: number[], scale: number[], material: THREE.Material) {
  const result = mesh(parent, sphere, material, position)
  result.scale.set(scale[0], scale[1], scale[2])
  return result
}
function tube(parent: THREE.Object3D, points: number[][], radius: number, material: THREE.Material) {
  return mesh(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p[0], p[1], p[2]))), 16, radius, 7, false), material, [0, 0, 0])
}
function label(parent: THREE.Object3D, text: string, position: number[], size: number[], color = '#e94b5e') {
  const canvas = document.createElement('canvas')
  canvas.width = 1024; canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = color; ctx.font = '600 95px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillText(text, 512, 135)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const result = mesh(parent, new THREE.PlaneGeometry(size[0], size[1]), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }), position)
  result.castShadow = result.receiveShadow = false
  return result
}

// Rounded tapered ears use a true three-dimensional ribbon cross-section.
function ear(parent: THREE.Object3D, points: number[][], width: number, depth: number, material: THREE.Material) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p[0], p[1], p[2])))
  const vertices: number[] = [], uvs: number[] = [], indices: number[] = []
  const segments = 24, sides = 12
  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    const center = curve.getPoint(t)
    const tangent = curve.getTangent(t)
    const normal = new THREE.Vector3(-tangent.y, tangent.x, 0).normalize()
    const taper = Math.sqrt(Math.max(.0001, Math.sin(Math.PI * (.09 + .91 * t))))
    for (let j = 0; j <= sides; j++) {
      const a = j / sides * Math.PI * 2
      const vertex = center.clone().addScaledVector(normal, Math.cos(a) * width * taper)
      vertex.z += Math.sin(a) * depth * taper
      vertices.push(vertex.x, vertex.y, vertex.z); uvs.push(j / sides, t)
      if (i < segments && j < sides) {
        const p = i * (sides + 1) + j
        indices.push(p, p + 1, p + sides + 1, p + 1, p + sides + 2, p + sides + 1)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices); geometry.computeVertexNormals()
  return mesh(parent, geometry, material, [0, 0, 0])
}

export function createCabinet(m: Materials) {
  const group = new THREE.Group()
  for (const x of [-1.46, 1.46]) for (const z of [-1.08, 1.08]) box(group, [.2, .22, .2], [x, .11, z], m.dark)
  box(group, [3.67, .25, 2.95], [0, .3, 0], m.shell, .12)
  box(group, [3.65, 1.88, 2.78], [0, 1.26, -.06], m.shell, .16)
  box(group, [3.74, .13, 3.02], [0, FLOOR - .12, 0], m.red, .06)
  // Front-right opening and red frame, matching the supplied machine drawing.
  box(group, [1.28, 1.19, .04], [1.02, .99, 1.35], m.dark, .1)
  for (const x of [.35, 1.69]) box(group, [.055, 1.26, .1], [x, .99, 1.39], m.red)
  for (const y of [.36, 1.62]) box(group, [1.38, .055, .1], [1.02, y, 1.39], m.red)
  box(group, [1.4, .1, .65], [1.02, .35, 1.61], m.shell, .05)
  box(group, [1.4, .065, .09], [1.02, .43, 1.93], m.red)
  const flap = new THREE.Group()
  flap.position.set(1.02, 1.57, 1.43)
  box(flap, [1.26, 1.08, .018], [0, -.53, 0], new THREE.MeshPhysicalMaterial({ color: '#3b2028', transparent: true, opacity: .12, roughness: .12, depthWrite: false }))
  group.add(flap)
  // Floor, with a real opening at the right-hand prize chute.
  box(group, [3.22, .14, 1.91], [0, FLOOR - .07, -.34], m.red)
  box(group, [2.19, .14, .72], [-.515, FLOOR - .07, .975], m.red)
  box(group, [1.01, .025, .73], [1.12, FLOOR - .28, .975], m.dark)
  for (const x of [.59, 1.65]) box(group, [.045, .47, .8], [x, FLOOR + .2, .98], m.dark)
  box(group, [1.1, .47, .045], [1.12, FLOOR + .2, .59], m.dark)
  const chuteGuard = new THREE.MeshPhysicalMaterial({ color: '#eee8ec', transparent: true, opacity: .10, roughness: .1, metalness: .1, depthWrite: false })
  for (const x of [.59, 1.65]) {
    const guard = box(group, [.025, 1.04, .8], [x, CHUTE_RIM - .52, .98], chuteGuard)
    guard.castShadow = false
    box(group, [.032, .025, .8], [x, CHUTE_RIM, .98], m.red, .01)
  }
  const guard = box(group, [1.1, 1.04, .025], [1.12, CHUTE_RIM - .52, .59], chuteGuard)
  guard.castShadow = false
  box(group, [1.1, .025, .032], [1.12, CHUTE_RIM, .59], m.red, .01)
  label(group, 'PRIZE ↓', [1.12, FLOOR + .16, 1.4], [.79, .19], '#f05a66')
  const bottom = FLOOR, top = 5.59, middle = (bottom + top) / 2
  box(group, [3.4, top - bottom, .07], [0, middle, -1.36], m.red)
  // Raised dark-red polka dots cover the red back panel.
  for (let y = bottom + .23; y < top - .1; y += .29) for (let x = -1.5; x < 1.6; x += .29) {
    const dot = mesh(group, new THREE.CircleGeometry(.035, 10), m.deepRed, [x, y, -1.319])
    dot.castShadow = false
  }
  label(group, 'RUBY / BLUE', [0, 4.78, -1.30], [2.1, .32], '#f37f88')
  for (const x of [-1.74, 1.74]) for (const z of [-1.39, 1.39]) {
    box(group, [.19, top - bottom + .17, .19], [x, middle, z], m.shell, .06)
    box(group, [.025, top - bottom, .025], [x + (x > 0 ? -.095 : .095), middle, z + (z > 0 ? -.095 : .095)], m.red, .008)
  }
  const front = box(group, [3.27, top - bottom - .1, .018], [0, middle, 1.39], m.glass, .006)
  front.castShadow = front.receiveShadow = false
  for (const x of [-1.73, 1.73]) {
    const glass = box(group, [.018, top - bottom - .1, 2.62], [x, middle, 0], m.glass, .006)
    glass.castShadow = glass.receiveShadow = false
  }
  box(group, [3.78, .32, 3.05], [0, 5.69, 0], m.shell, .11)
  // The black scalloped valance is modeled, rather than painted on the glass.
  for (let x = -1.53; x <= 1.6; x += .34) ball(group, [x, 5.48, 1.46], [.19, .18, .06], m.shell)
  for (const x of [-1.52, 1.52]) box(group, [.035, 3.05, .028], [x, 3.9, -1.27], m.led)
  box(group, [3.04, .03, .05], [0, 5.49, 1.25], m.led)
  // Tall black bunny ears and their red inner panels.
  for (const sign of [-1, 1]) {
    const points = [[sign * .63, 5.77, -.06], [sign * 1.0, 6.48, -.06], [sign * 1.54, 7.42, -.07], [sign * 1.67, 7.70, -.07]]
    ear(group, points, .33, .10, m.shell)
    ear(group, [[sign * .68, 5.83, .044], [sign * .95, 6.41, .044], [sign * 1.40, 7.16, .044]], .112, .022, m.red)
  }
  // Red control strip, coin slot, buttons, and matching red joystick.
  box(group, [3.1, .17, .44], [0, FLOOR - .06, 1.51], m.shell, .05)
  box(group, [.65, .27, .045], [-1.09, FLOOR - .18, 1.76], m.red, .035)
  box(group, [.44, .07, .023], [-1.09, FLOOR - .17, 1.79], m.dark)
  for (const x of [-.32, -.02, .87, 1.15]) {
    const button = mesh(group, new THREE.CylinderGeometry(.095, .095, .045, 24), m.red, [x, FLOOR + .06, 1.52])
    button.rotation.x = .1
  }
  mesh(group, new THREE.CylinderGeometry(.13, .13, .04, 24), m.metal, [.48, FLOOR + .06, 1.51])
  mesh(group, new THREE.CylinderGeometry(.03, .03, .19, 12), m.metal, [.48, FLOOR + .17, 1.51])
  const joystick = ball(group, [.48, FLOOR + .3, 1.51], [.1, .1, .1], m.red)
  label(group, 'RUBY RABBIT CLUB', [-.66, 1.33, 1.36], [1.52, .2], '#a72e3d')
  label(group, 'PICK YOUR LITTLE TROUBLE', [-.67, 1.06, 1.36], [1.54, .13], '#85515a')
  // A cable curls out of the rear side of the machine.
  tube(group, [[1.8, 3.0, -.8], [2.12, 3.04, -.8], [2.3, 2.75, -.8], [2.3, .2, -.8]], .022, m.red)
  return { group, flap, joystick }
}

export function createClaw(m: Materials) {
  const group = new THREE.Group(), carriage = new THREE.Group(), hub = new THREE.Group()
  const gantry = box(carriage, [3.14, .11, .11], [0, RAIL_Y, 0], m.metal)
  const trolley = box(carriage, [.37, .18, .36], [0, RAIL_Y - .11, 0], m.dark)
  const cable = mesh(group, new THREE.CylinderGeometry(.018, .018, 1, 12), m.dark, [0, RAIL_Y, 0])
  mesh(hub, new THREE.CylinderGeometry(.135, .155, .25, 24), m.metal, [0, 0, 0])
  mesh(hub, new THREE.CylinderGeometry(.16, .16, .055, 24), m.red, [0, .11, 0])
  ball(hub, [0, -.13, 0], [.17, .075, .17], m.metal)
  const fingers: THREE.Group[] = []
  for (let i = 0; i < 3; i++) {
    const axis = new THREE.Group(), pivot = new THREE.Group()
    axis.rotation.y = i * Math.PI * 2 / 3
    pivot.position.set(.13, -.12, 0)
    tube(pivot, [[0, 0, 0], [.19, -.18, 0], [.23, -.43, 0], [.15, -.66, 0], [.045, -.73, 0]], .027, m.metal)
    ball(pivot, [.045, -.73, 0], [.045, .026, .045], m.dark)
    ball(pivot, [0, 0, .025], [.055, .055, .027], m.red)
    axis.add(pivot); hub.add(axis); fingers.push(pivot)
  }
  hub.position.y = HOME_Y
  group.add(carriage, hub)
  return { group, hub, cable, fingers, gantry, trolley }
}

function heart(parent: THREE.Object3D, x: number, y: number, z: number, size: number, material: THREE.Material) {
  const shape = new THREE.Shape()
  shape.moveTo(0, -.5)
  shape.bezierCurveTo(-.9, .0, -.65, .8, 0, .37)
  shape.bezierCurveTo(.65, .8, .9, .0, 0, -.5)
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: .13, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: .055, bevelThickness: .065, curveSegments: 12 })
  const result = mesh(parent, geometry, material, [x, y, z])
  result.scale.setScalar(size)
  return result
}

type PlushModel = { root: THREE.Group; design: typeof FRIENDS[number]; colliders: Collider[]; variant: number }
const templates = new WeakMap<Materials, Map<number, PlushModel>>()

// Merge each character into a handful of material batches. The dense pile
// shares these immutable meshes, instead of issuing a draw call per body part.
function batchCharacter(root: THREE.Group) {
  root.updateMatrixWorld(true)
  const batches = new Map<THREE.Material, THREE.BufferGeometry[]>()
  const temporary = new Set<THREE.BufferGeometry>()
  root.traverse(object => {
    if (!(object instanceof THREE.Mesh) || Array.isArray(object.material)) return
    const geometry = object.geometry.index ? object.geometry.toNonIndexed() : object.geometry.clone()
    geometry.applyMatrix4(object.matrixWorld)
    batches.set(object.material, [...(batches.get(object.material) ?? []), geometry])
    if (object.geometry !== sphere) temporary.add(object.geometry)
  })
  root.clear()
  for (const [material, geometries] of batches) {
    const merged = mergeGeometries(geometries)
    if (merged) mesh(root, merged, material, [0, 0, 0])
    geometries.forEach(geometry => geometry.dispose())
  }
  temporary.forEach(geometry => geometry.dispose())
}

export function createPlush(index: number, m: Materials): PlushModel {
  let cache = templates.get(m)
  if (!cache) { cache = new Map(); templates.set(m, cache) }
  const key = index % 12
  const cached = cache.get(key)
  if (cached) return { ...cached, root: cached.root.clone(true) }
  const design = FRIENDS[index % 4], variant = Math.floor(index / 4) % 3
  const root = new THREE.Group()
  const white = design.kind.startsWith('white'), cloth = white ? m.white : m.black, accent = white ? m.ruby : m.blue
  const colliders: Collider[] = []
  const collider = (x: number, y: number, z: number, radius: number) => colliders.push({ center: new THREE.Vector3(x, y, z), radius })
  ball(root, [0, 0, 0], [.415, .315, .28], cloth)
  ball(root, [0, -.405, -.005], [.15, .165, .135], cloth)
  for (const side of [-1, 1]) {
    ball(root, [side * .158, -.39, .035], [.067, .105, .067], cloth)
    ball(root, [side * .073, -.57, .035], [.074, .102, .083], cloth)
  }
  ball(root, [0, -.47, -.16], [.078, .078, .075], accent)
  collider(0, 0, 0, .275); collider(-.17, 0, 0, .23); collider(.17, 0, 0, .23)
  collider(0, -.42, 0, .145); collider(0, -.57, .025, .11)
  for (const side of [-1, 1]) {
    let path: number[][]
    if (design.kind === 'white-drop') {
      path = [[side * .29, .12, -.045], [side * .39, -.16, -.045], [side * .48, -.47, .02], [side * .78, -.51, .07]]
    } else if (design.kind === 'white-heart') {
      path = variant === 2 && side === 1
        ? [[.23, .21, -.03], [.43, .50, -.03], [.64, .47, -.03], [.69, .32, -.02]]
        : [[side * .22, .23, -.03], [side * .33, .62, -.03], [side * .24, .87, -.03], [side * .07, .77, -.03]]
    } else {
      path = [[side * .19, .23, -.035], [side * .26, .57, -.035], [side * (variant === 0 ? .43 : .34), .96, -.035]]
    }
    ear(root, path, design.kind === 'white-drop' ? .13 : .115, .069, cloth)
    const curve = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(p[0], p[1], p[2])))
    const inner = [.12, .36, .60, white ? .88 : .78].map(t => {
      const point = curve.getPoint(t)
      return [point.x, point.y, point.z + .064]
    })
    ear(root, inner, .052, .013, accent)
    for (const t of [.28, .6, .88]) {
      const p = curve.getPoint(t)
      collider(p.x, p.y, p.z, .09)
    }
  }
  // Flat colored eyes, tiny lash stitches and the reference's straight mouth.
  for (const side of [-1, 1]) {
    const x = side * .225
    if ((design.kind === 'white-heart' && variant === 1) || (design.kind === 'black-rebel' && variant > 0)) {
      for (let line = 0; line < (white ? 3 : 1); line++) {
        tube(root, [[x - .065, .018 - line * .025 + side * .025, .253], [x + .065, .018 - line * .025 - side * .025, .253]], .009, accent)
      }
    } else if ((design.kind === 'white-heart' && variant === 0) || (design.kind === 'black-rebel' && variant === 0)) {
      const ring = mesh(root, new THREE.TorusGeometry(.065, .009, 8, 24), accent, [x, -.005, .255])
      ring.scale.y = 1.1
      if (white) for (const y of [-.026, .027]) ball(root, [x, y, .267], [.039, .02, .013], cloth)
    } else {
      ball(root, [x, .006, .249], [.062, .073, .024], accent)
    }
    for (let i = -1; i <= 1; i++) tube(root, [[x + i * .024, -.055, .253], [x + i * .024, -.079, .25]], .004, accent)
  }
  ball(root, [0, -.006, .283], [.026, .012, .009], accent)
  tube(root, [[0, -.01, .283], [0, -.037, .283]], .006, accent)
  tube(root, [[-.092, -.043, .277], [.092, -.043, .277]], .008, accent)
  if (design.kind === 'white-heart') {
    if (variant === 0) {
      for (const side of [-1, 1]) {
        const bow = ball(root, [side * .065, .51, .095], [.09, .055, .04], m.ruby)
        bow.rotation.z = side * .35
      }
      ball(root, [0, .51, .13], [.035, .034, .025], m.ruby)
      for (const side of [-1, 1]) tube(root, [[side * .02, .49, .11], [side * .09, .32, .12]], .022, m.ruby)
    } else if (variant === 1) {
      heart(root, -.36, -.31, .12, .21, m.ruby); heart(root, .36, -.36, .12, .24, m.ruby)
    } else {
      heart(root, -.43, .45, -.02, .14, m.ruby)
      for (const side of [-1, 1]) for (let i = -1; i <= 1; i++) ball(root, [side * .075 + i * .021, -.615, .096], [.012, .018, .013], m.ruby)
    }
  }
  if (design.kind === 'black-rebel') {
    if (variant === 0) {
      const mark = box(root, [.032, .12, .026], [.47, .38, .02], m.blue, .014)
      mark.rotation.z = -.27
      ball(root, [.45, .27, .03], [.023, .023, .023], m.blue)
    } else if (variant === 1) {
      tube(root, [[.14, -.43, .02], [.56, -.03, .02], [.69, .17, .02]], .052, m.black)
      for (let i = 0; i < 7; i++) {
        const x = .43 + i * .035, y = -.14 + i * .044
        const spike = mesh(root, new THREE.ConeGeometry(.03, .085, 7), m.ruby, [x + (i % 2 ? .06 : -.06), y, .055])
        spike.rotation.z = i % 2 ? -.9 : .9
      }
      collider(.5, -.05, .02, .11)
    } else {
      const carrot = new THREE.Group()
      carrot.position.set(-.22, -.21, -.01); carrot.rotation.z = .2
      const cone = mesh(carrot, new THREE.ConeGeometry(.16, .85, 24), m.ruby, [0, -.1, 0])
      cone.rotation.z = Math.PI
      ball(carrot, [0, .29, 0], [.16, .11, .16], m.ruby)
      for (const side of [-1, 0, 1]) ball(carrot, [side * .1, .43 + (side === 0 ? .06 : 0), 0], [.095, .12, .075], m.black)
      for (const y of [-.02, .13]) tube(carrot, [[-.14, y, .082], [.02, y, .15]], .017, m.black)
      root.add(carrot); collider(-.22, -.25, -.01, .18)
    }
  }
  batchCharacter(root)
  root.scale.setScalar(TOY_SCALE)
  const model = { root, design, colliders, variant }
  cache.set(key, model)
  return { ...model, root: root.clone(true) }
}
