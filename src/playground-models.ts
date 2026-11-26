import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { PARK_COLORS, RIDES, springMotion } from './playground-shared.ts'
import type { Outfit, ParkState, Player, RideId } from './playground-shared.ts'

const materials = new Map<string, THREE.MeshStandardMaterial>()
const sharedGeometries = new Map<string, THREE.BufferGeometry>()
function geometry<T extends THREE.BufferGeometry>(key: string, create: () => T): T {
  if (!sharedGeometries.has(key)) sharedGeometries.set(key, create())
  return sharedGeometries.get(key)! as T
}
function material(color: string) {
  if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: .65 }))
  return materials.get(color)!
}
function mesh(parent: THREE.Object3D, geometry: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0) {
  const object = new THREE.Mesh(geometry, material(color))
  object.position.set(x, y, z); object.castShadow = true; object.receiveShadow = true; parent.add(object)
  return object
}
function box(parent: THREE.Object3D, size: [number, number, number], color: string, x = 0, y = 0, z = 0, radius = .08) {
  return mesh(parent, geometry(`box:${size.join(',')}:${radius}`, () => new RoundedBoxGeometry(...size, 2, radius)), color, x, y, z)
}
function ball(parent: THREE.Object3D, radius: number, color: string, x = 0, y = 0, z = 0, scale?: [number, number, number]) {
  const object = mesh(parent, geometry(`ball:${radius}`, () => new THREE.SphereGeometry(radius, 16, 12)), color, x, y, z)
  if (scale) object.scale.set(...scale)
  return object
}
function cylinder(parent: THREE.Object3D, radius: number, height: number, color: string, x = 0, y = 0, z = 0) {
  return mesh(parent, geometry(`cylinder:${radius}:${height}`, () => new THREE.CylinderGeometry(radius, radius, height, 24)), color, x, y, z)
}
function beam(parent: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, radius: number, color: string) {
  const delta = to.clone().sub(from)
  const object = cylinder(parent, radius, delta.length(), color)
  object.position.copy(from).add(to).multiplyScalar(.5)
  object.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize())
  return object
}
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

export interface CharacterRig { root: THREE.Group; body: THREE.Group; leftArm: THREE.Group; rightArm: THREE.Group; leftLeg: THREE.Group; rightLeg: THREE.Group; head: THREE.Group }
export function createCharacter(outfit: Outfit): CharacterRig {
  const root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group()
  root.add(body); body.add(head); head.position.y = 1.42
  ball(head, .56, outfit.skin, 0, 0, 0, [1, 1.03, .96])
  ball(head, .12, outfit.skin, -.53, -.05); ball(head, .12, outfit.skin, .53, -.05)
  mesh(head, new THREE.SphereGeometry(.575, 20, 14, 0, Math.PI * 2, 0, Math.PI * .47), outfit.hair, 0, .025)
  for (const x of [-.32, -.1, .12, .32]) ball(head, .16, outfit.hair, x, .31 - Math.abs(x) * .14, .39, [1.1, .8, .7])
  for (const x of [-.2, .2]) {
    ball(head, .083, '#302e32', x, -.025, .493, [.85, 1.22, .45])
    ball(head, .024, '#ffffff', x - .018, .007, .527)
    ball(head, .086, '#e8a19a', x * 1.55, -.16, .444, [1, .5, .25])
  }
  ball(head, .05, outfit.skin, 0, -.1, .541)
  const smile = mesh(head, new THREE.TorusGeometry(.092, .015, 6, 16, Math.PI), '#865b50', 0, -.135, .525)
  smile.rotation.z = Math.PI
  box(body, [.62, .58, .42], outfit.shirt, 0, .76, 0, .15)
  if (outfit.pattern === 1) for (const y of [.65, .79, .93]) box(body, [.54, .035, .015], '#fff4df', 0, y, .217, .005)
  if (outfit.pattern === 2) {
    const star = new THREE.Shape()
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? .057 : .12; if (i === 0) star.moveTo(Math.cos(a) * r, Math.sin(a) * r); else star.lineTo(Math.cos(a) * r, Math.sin(a) * r) }
    star.closePath(); mesh(body, new THREE.ShapeGeometry(star), '#fff2c5', 0, .8, .222)
  }
  box(body, [.55, .2, .37], outfit.pants, 0, .46, 0)
  const arm = (side: number) => {
    const group = new THREE.Group(); group.position.set(side * .38, .94, 0); body.add(group)
    ball(group, .14, outfit.shirt, 0, -.09, 0, [1, 1.3, 1])
    ball(group, .11, outfit.skin, 0, -.3, 0, [1, 1.2, 1]); return group
  }
  const leg = (side: number) => {
    const group = new THREE.Group(); group.position.set(side * .17, .45, 0); body.add(group)
    box(group, [.22, .31, .25], outfit.pants, 0, -.12, 0)
    box(group, [.25, .14, .35], '#fff3df', 0, -.36, .045, .055)
    box(group, [.26, .04, .36], '#bdac91', 0, -.425, .045, .015); return group
  }
  const leftArm = arm(-1), rightArm = arm(1), leftLeg = leg(-1), rightLeg = leg(1)
  if (outfit.hat === 1) {
    mesh(head, new THREE.SphereGeometry(.59, 20, 10, 0, Math.PI * 2, 0, Math.PI * .36), outfit.shirt, 0, .04)
    ball(head, .1, '#fff1d8', 0, .64, 0)
    cylinder(head, .56, .08, outfit.shirt, 0, .3)
  } else if (outfit.hat === 2) {
    cylinder(head, .59, .06, '#e7c78a', 0, .37)
    cylinder(head, .39, .23, '#e7c78a', 0, .49)
    cylinder(head, .397, .055, outfit.shirt, 0, .4)
  } else if (outfit.hat === 3) {
    for (const x of [-.25, .25]) {
      const ear = ball(head, .16, outfit.shirt, x, .65, -.08, [1, 2.1, .6]); ear.rotation.z = -x * .5
      ball(head, .09, '#f7d7c8', x, .65, .012, [1, 2, .2])
    }
  }
  return { root, body, head, leftArm, rightArm, leftLeg, rightLeg }
}

export function animateCharacter(rig: CharacterRig, player: Player, time: number) {
  if (player.ride === 'jungle') {
    const step = player.moving ? Math.sin(time * 8) : 0
    rig.body.position.y = 0
    rig.leftArm.rotation.x = -2.7 + step * .3; rig.rightArm.rotation.x = -2.7 - step * .3
    rig.leftLeg.rotation.x = -.3 + step * .45; rig.rightLeg.rotation.x = -.3 - step * .45
    rig.head.rotation.z = step * .035
    return
  }
  const sitting = player.ride && !(player.ride === 'slide' && time - player.mountedAt < 2.475)
  const walking = player.moving || (player.ride === 'slide' && !sitting)
  const stride = walking ? Math.sin(time * 11) * .5 : 0
  rig.body.position.y = walking ? Math.abs(Math.sin(time * 11)) * .07 : Math.sin(time * 2.3) * .012
  rig.leftLeg.rotation.x = sitting ? -1.3 : stride
  rig.rightLeg.rotation.x = sitting ? -1.3 : -stride
  rig.leftArm.rotation.x = sitting ? -1.05 : -stride * .7
  rig.rightArm.rotation.x = sitting ? -1.05 : stride * .7
  rig.head.rotation.z = sitting ? Math.sin(time * 2) * .025 : 0
}

export interface PlaygroundMap { swings: THREE.Group[]; seesaw: THREE.Group; spinner: THREE.Group; horses: THREE.Group[]; springs: THREE.Group[]; labels: { id: RideId; position: THREE.Vector3 }[] }
export function createPlayground(scene: THREE.Scene): PlaygroundMap {
  const park = new THREE.Group(); scene.add(park)
  const { yellow, red, blue, green } = PARK_COLORS
  box(park, [30, .8, 30], '#15744b', 0, -.65, 0, .4)
  box(park, [29.5, .18, 29.5], '#32a967', 0, -.17, 0, .3)
  box(park, [3.2, .06, 29.6], blue, 0, -.035, 0, .04)
  box(park, [29.6, .065, 2.4], blue, 0, -.03, .1, .04)
  const padColors: Record<RideId, string> = { swing: yellow, seesaw: red, slide: blue, spinner: blue, jungle: yellow, spring: green }
  for (const id of Object.keys(RIDES) as RideId[]) {
    const r = RIDES[id]
    const radius = id === 'slide' ? 4.35 : id === 'jungle' ? 3.15 : id === 'spring' ? 2.65 : 3.95
    cylinder(park, radius, .08, padColors[id], r.x, -.03, r.z)
    const ring = mesh(park, new THREE.TorusGeometry(radius, .045, 6, 64), r.color, r.x, .025, r.z)
    ring.rotation.x = Math.PI / 2
  }
  const wood = '#b59471', dark = '#365d46'
  // A-frame swing, two independently offset pendulums.
  const swings: THREE.Group[] = []
  const swing = new THREE.Group(); swing.position.set(-6, 0, -5); park.add(swing)
  for (const x of [-2.65, 2.65]) {
    beam(swing, v(x, .1, -1.35), v(x, 3.65, 0), .115, blue)
    beam(swing, v(x, .1, 1.35), v(x, 3.65, 0), .115, blue)
    beam(swing, v(x, 1.2, -.9), v(x, 1.2, .9), .07, green)
  }
  beam(swing, v(-2.9, 3.65, 0), v(2.9, 3.65, 0), .14, red)
  for (const x of [-1.15, 1.15]) {
    const pivot = new THREE.Group(); pivot.position.set(x, 3.65, 0); swing.add(pivot); swings.push(pivot)
    for (const dx of [-.4, .4]) beam(pivot, v(dx, 0, 0), v(dx, -2.8, 0), .025, '#737d76')
    box(pivot, [1.02, .13, .58], red, 0, -2.8, 0)
  }
  // Seesaw rotates around its central fulcrum; both seats share the beam.
  const seesawBase = new THREE.Group(); seesawBase.position.set(6, 0, -5); park.add(seesawBase)
  const support = mesh(seesawBase, new THREE.CylinderGeometry(.18, .75, 1.15, 3), blue, 0, .57)
  support.rotation.y = Math.PI / 6
  const seesaw = new THREE.Group(); seesaw.position.y = 1.15; seesawBase.add(seesaw)
  box(seesaw, [5.8, .2, .48], green)
  for (const side of [-1, 1]) {
    box(seesaw, [.8, .13, .78], yellow, side * 2.35, .02)
    beam(seesaw, v(side * 1.8, 0, -.28), v(side * 1.8, .65, -.28), .045, yellow)
    beam(seesaw, v(side * 1.8, 0, .28), v(side * 1.8, .65, .28), .045, yellow)
    beam(seesaw, v(side * 1.8, .65, -.28), v(side * 1.8, .65, .28), .05, yellow)
  }
  // Slide surface and rails use exactly the same curve as rider motion.
  const slide = new THREE.Group(); slide.position.set(-6, 0, 6); park.add(slide)
  const points: THREE.Vector3[] = []
  for (let i = 0; i <= 40; i++) { const t = i / 40; points.push(v(0, .18 + 2.72 * (1 - t) ** 1.5, -.9 + t * 4.3)) }
  const vertices: number[] = [], indices: number[] = []
  points.forEach((p, i) => { vertices.push(-.61, p.y, p.z, .61, p.y, p.z); if (i < 40) { const j = i * 2; indices.push(j, j + 1, j + 2, j + 1, j + 3, j + 2) } })
  const surface = new THREE.BufferGeometry(); surface.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3)); surface.setIndex(indices); surface.computeVertexNormals()
  const chute = new THREE.Mesh(surface, new THREE.MeshStandardMaterial({ color: red, roughness: .42, side: THREE.DoubleSide })); chute.receiveShadow = true; slide.add(chute)
  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => v(side * .64, p.y + .14, p.z)))
    mesh(slide, new THREE.TubeGeometry(curve, 40, .14, 8, false), red)
    beam(slide, v(side * .67, .05, -1), v(side * .67, 3.05, -1), .11, blue)
    beam(slide, v(side * .65, 0, -2.5), v(side * .65, 3, -.9), .08, yellow)
  }
  for (let i = 0; i < 8; i++) box(slide, [1.25, .12, .22], red, 0, i / 7 * 2.9, -2.5 + i / 7 * 1.6)
  box(slide, [1.5, .14, .9], green, 0, 2.83, -1.2)
  const roof = mesh(slide, new THREE.ConeGeometry(1.65, .9, 4), red, 0, 4.4, -1.1); roof.rotation.y = Math.PI / 4
  for (const x of [-.74, .74]) for (const z of [-1.7, -.55]) beam(slide, v(x, .05, z), v(x, 4, z), .09, blue)
  // Yellow doorway and red climbing panel, matching a classic molded-plastic tower.
  const arch = new THREE.Shape()
  arch.moveTo(-.65, 0); arch.lineTo(-.65, .55); arch.absarc(0, .55, .65, Math.PI, 0, true); arch.lineTo(.65, 0); arch.lineTo(.42, 0); arch.lineTo(.42, .55); arch.absarc(0, .55, .42, 0, Math.PI, false); arch.lineTo(-.42, 0); arch.closePath()
  mesh(slide, new THREE.ExtrudeGeometry(arch, { depth: .1, bevelEnabled: true, bevelSize: .035, bevelThickness: .025, bevelSegments: 2, steps: 1 }), yellow, 0, 2.91, -.64)
  box(slide, [.12, .95, 1.05], red, .74, 3.4, -1.1)
  for (let i = 0; i < 5; i++) ball(slide, .085, i % 2 ? yellow : green, .82, 3.1 + i * .14, -1.1 + Math.sin(i * 2) * .28)
  // Roundabout with six color panels and radial grab rails.
  const spinnerBase = new THREE.Group(); spinnerBase.position.set(6, 0, 6); park.add(spinnerBase)
  cylinder(spinnerBase, .65, .35, blue, 0, .17)
  const spinner = new THREE.Group(); spinnerBase.add(spinner)
  cylinder(spinner, 2.35, .23, yellow, 0, .3)
  const colors = [yellow, yellow, yellow, yellow, yellow, yellow]
  colors.forEach((color, i) => mesh(spinner, new THREE.CylinderGeometry(2.29, 2.29, .035, 12, 1, false, i * Math.PI / 3, Math.PI / 3), color, 0, .433))
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3 + Math.PI / 6
    const x = Math.sin(a), z = Math.cos(a)
    beam(spinner, v(x * .45, .46, z * .45), v(x * .45, 1.25, z * .45), .045, green)
    beam(spinner, v(x * .45, 1.25, z * .45), v(x * 2, 1.25, z * 2), .045, yellow)
    beam(spinner, v(x * 2, 1.25, z * 2), v(x * 2, .46, z * 2), .045, yellow)
  }
  cylinder(spinner, .15, 1.3, green, 0, .9); ball(spinner, .22, red, 0, 1.6)
  // Four climbing lanes on a three-dimensional cube lattice.
  const jungle = new THREE.Group(); jungle.position.set(RIDES.jungle.x, 0, RIDES.jungle.z); park.add(jungle)
  const levels = [.15, 1.2, 2.25, 3.3], grid = [-2.2, -1.1, 0, 1.1, 2.2]
  for (const x of grid) for (const z of grid) {
    if (Math.abs(x) === 2.2 || Math.abs(z) === 2.2) beam(jungle, v(x, .08, z), v(x, 3.3, z), .055, blue)
  }
  levels.forEach((y, level) => {
    const color = [green, red, yellow, green][level]!
    for (const side of [-2.2, 2.2]) {
      beam(jungle, v(-2.2, y, side), v(2.2, y, side), .065, color)
      beam(jungle, v(side, y, -2.2), v(side, y, 2.2), .065, color)
    }
  })
  for (const line of grid) {
    beam(jungle, v(line, 3.3, -2.2), v(line, 3.3, 2.2), .055, yellow)
    beam(jungle, v(-2.2, 3.3, line), v(2.2, 3.3, line), .055, green)
  }
  for (const x of grid) for (const z of [-2.2, 2.2]) for (const y of levels) ball(jungle, .095, yellow, x, y, z)
  // Two independent spring horses: thick molded bodies, grab handles and a real helix.
  const horses: THREE.Group[] = [], springs: THREE.Group[] = []
  for (let seat = 0; seat < 2; seat++) {
    const base = new THREE.Group(); base.position.set(RIDES.spring.x + (seat === 0 ? -1.05 : 1.05), 0, RIDES.spring.z); park.add(base)
    cylinder(base, .48, .12, blue, 0, .06)
    const spring = new THREE.Group(); base.add(spring); springs.push(spring)
    const helix: THREE.Vector3[] = []
    for (let i = 0; i <= 120; i++) { const t = i / 120; helix.push(v(Math.cos(t * Math.PI * 10) * .22, .1 + t * .45, Math.sin(t * Math.PI * 10) * .22)) }
    mesh(spring, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helix), 120, .055, 8, false), yellow)
    const horse = new THREE.Group(); horse.position.y = .55; base.add(horse); horses.push(horse)
    const bodyColor = seat === 0 ? red : blue
    ball(horse, .55, bodyColor, 0, .45, 0, [.55, .85, 1.35])
    ball(horse, .32, bodyColor, 0, .88, .5, [.78, 1.6, .95])
    ball(horse, .3, bodyColor, 0, 1.16, .68, [.95, 1, 1.35])
    ball(horse, .2, yellow, 0, 1.08, .95, [1.25, .7, .8])
    for (const side of [-1, 1]) {
      ball(horse, .095, bodyColor, side * .18, 1.49, .59, [.7, 1.8, .65])
      ball(horse, .065, '#ffffff', side * .26, 1.23, .78)
      ball(horse, .032, '#182e49', side * .303, 1.23, .792)
      beam(horse, v(side * .18, .26, -.2), v(side * .35, .04, -.3), .095, bodyColor)
    }
    box(horse, [.58, .12, .62], green, 0, .69, -.08)
    beam(horse, v(-.5, .98, .45), v(.5, .98, .45), .06, yellow)
    beam(horse, v(-.5, .06, .15), v(.5, .06, .15), .07, green)
    for (let i = 0; i < 4; i++) ball(horse, .13, yellow, 0, .82 + i * .16, .34 - i * .015, [.55, 1, .8])
    const tail = mesh(horse, new THREE.TorusGeometry(.22, .075, 8, 14, Math.PI * 1.2), yellow, 0, .5, -.7); tail.rotation.y = Math.PI / 2
  }
  // Orchard-like trees, planting beds, fence, benches, stepping stones.
  const treePositions = [[-12, -11], [-9, -12], [-5, -12], [6, -12], [12, -10], [-12, -1], [13, -5], [-12.5, 9], [12, 11.5], [-9, 12.8]]
  treePositions.forEach(([x, z], i) => {
    const tree = new THREE.Group(); tree.position.set(x!, 0, z!); park.add(tree)
    cylinder(tree, .18, 2, wood, 0, 1)
    const color = ['#21924a', '#3da33e', '#167c48'][i % 3]!
    ball(tree, 1.1, color, 0, 2.65, 0, [1, 1.12, 1]); ball(tree, .8, color, -.6, 2.35, .1); ball(tree, .75, color, .6, 2.4, .12)
    cylinder(tree, 1.05, .1, '#b1bf91', 0, .01)
    if (i % 3 === 0) { ball(tree, .12, '#e3aa73', -.5, 2.5, .8); ball(tree, .12, '#e3aa73', .5, 2.8, .65) }
  })
  for (let side = -1; side <= 1; side += 2) {
    for (let i = -13; i <= 13; i += 2) {
      box(park, [.12, .85, .13], '#ede5ce', i, .4, side * 14.2)
      box(park, [.13, .85, .12], '#ede5ce', side * 14.2, .4, i)
    }
    for (const y of [.3, .7]) {
      box(park, [.1, .1, 28], '#ede5ce', side * 14.2, y, 0)
      box(park, [28, .1, .1], '#ede5ce', 0, y, -14.2)
      for (const x of [-8.2, 8.2]) box(park, [11.6, .1, .1], '#ede5ce', x, y, 14.2)
    }
  }
  for (const [x, z, rotation] of [[-11, 3.1, Math.PI / 2], [11.8, 3.1, -Math.PI / 2]]) {
    const bench = new THREE.Group(); bench.position.set(x!, 0, z!); bench.rotation.y = rotation!; park.add(bench)
    for (const bx of [-.8, .8]) box(bench, [.13, .6, .6], dark, bx, .3, 0)
    box(bench, [2.2, .12, .7], green, 0, .65)
    box(bench, [2.2, .48, .12], green, 0, 1, -.28)
  }
  for (let i = 0; i < 30; i++) {
    const x = Math.sin(i * 22.4) * 12.7, z = Math.cos(i * 6.2) * 12.7
    if (Math.abs(x) < 2 || Math.abs(z) < 2 || Object.values(RIDES).some(r => Math.hypot(r.x - x, r.z - z) < 4.5)) continue
    for (let j = 0; j < 3; j++) { const fx = x + j * .16; cylinder(park, .018, .22, '#879c70', fx, .1, z); ball(park, .085, ['#f4dda3', '#e0ad9d', '#f7efdb'][i % 3]!, fx, .24, z) }
  }
  const entry = new THREE.Group(); entry.position.set(0, 0, 13.8); park.add(entry)
  for (const x of [-1.8, 1.8]) cylinder(entry, .09, 2.5, blue, x, 1.25)
  box(entry, [4.1, .6, .15], '#f4e9cf', 0, 2.5, 0)
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 96
  const ctx = canvas.getContext('2d')!; ctx.fillStyle = '#f4e9cf'; ctx.fillRect(0, 0, 512, 96); ctx.fillStyle = '#6a7c5c'; ctx.font = '500 38px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('우리 동네 놀이터', 256, 62)
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.8, .7), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), side: THREE.DoubleSide })); sign.position.set(0, 2.5, .085); entry.add(sign)
  return { swings, seesaw, spinner, horses, springs, labels: (Object.keys(RIDES) as RideId[]).map(id => ({ id, position: v(RIDES[id].x, .1, RIDES[id].z + (id === 'slide' ? 4.4 : id === 'spring' ? 2.8 : id === 'jungle' ? 3.1 : 3.9)) })) }
}

export function animatePlayground(map: PlaygroundMap, state: ParkState) {
  map.swings.forEach((swing, i) => { swing.rotation.x = -Math.sin(state.time * 1.8 + i * .5) * state.swingPower })
  map.seesaw.rotation.z = state.seesawAngle
  map.spinner.rotation.y = state.spinnerAngle
  map.horses.forEach((horse, seat) => {
    const motion = springMotion(state, seat)
    horse.rotation.x = motion.tilt; horse.position.y = .55 + motion.bounce
    map.springs[seat]!.scale.y = 1 + motion.bounce / .55
  })
}

export function disposePlayground(scene: THREE.Scene) {
  const geometries = new Set<THREE.BufferGeometry>(), mats = new Set<THREE.Material>()
  scene.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return
    geometries.add(object.geometry)
    const list = Array.isArray(object.material) ? object.material : [object.material]
    list.forEach(mat => mats.add(mat))
  })
  for (const geometry of sharedGeometries.values()) geometries.add(geometry)
  geometries.forEach(g => g.dispose())
  mats.forEach(mat => { if (mat instanceof THREE.MeshBasicMaterial || mat instanceof THREE.MeshStandardMaterial) mat.map?.dispose(); mat.dispose() })
  materials.clear()
  sharedGeometries.clear()
}

export function disposeAvatar(root: THREE.Object3D) {
  const shared = new Set(sharedGeometries.values()), unique = new Set<THREE.BufferGeometry>()
  root.traverse(object => { if (object instanceof THREE.Mesh && !shared.has(object.geometry)) unique.add(object.geometry) })
  unique.forEach(geometry => geometry.dispose())
}
