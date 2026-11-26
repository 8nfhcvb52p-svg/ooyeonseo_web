import * as CANNON from 'cannon-es'
import * as THREE from 'three'
import { CHUTE_RIM, FLOOR, TOY_SCALE } from './claw-models.ts'
import type { Collider } from './claw-models.ts'

export class ClawPhysics {
  readonly world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0), allowSleep: true })

  constructor() {
    this.world.broadphase = new CANNON.SAPBroadphase(this.world)
    const solver = this.world.solver as CANNON.GSSolver
    solver.iterations = 20
    solver.tolerance = .001
    this.world.defaultContactMaterial.friction = .62
    this.world.defaultContactMaterial.restitution = .01
    this.world.defaultContactMaterial.contactEquationStiffness = 1e6
    this.world.defaultContactMaterial.contactEquationRelaxation = 6
    const wall = (size: number[], position: number[]) => {
      const body = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(size[0] / 2, size[1] / 2, size[2] / 2)) })
      body.position.set(position[0], position[1], position[2])
      this.world.addBody(body)
    }
    wall([3.3, .16, 1.91], [0, FLOOR - .08, -.34])
    wall([2.22, .16, .76], [-.52, FLOOR - .08, .99])
    // Inward half-spaces prevent a long compound ear from being squeezed
    // through a thin wall and resolved against its outside face.
    const boundary = (position: number[], rotation: number[]) => {
      const body = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() })
      body.position.set(position[0], position[1], position[2])
      body.quaternion.setFromEuler(rotation[0], rotation[1], rotation[2])
      this.world.addBody(body)
    }
    boundary([-1.65, 0, 0], [0, Math.PI / 2, 0])
    boundary([1.65, 0, 0], [0, -Math.PI / 2, 0])
    boundary([0, 0, -1.32], [0, 0, 0])
    boundary([0, 0, 1.32], [0, Math.PI, 0])
    boundary([0, 5.57, 0], [Math.PI / 2, 0, 0])
    const guardHeight = CHUTE_RIM - FLOOR + .05
    const guardY = FLOOR + (guardHeight - .1) / 2
    for (const x of [.59, 1.65]) wall([.065, guardHeight, .84], [x, guardY, .98])
    wall([1.12, guardHeight, .065], [1.12, guardY, .59])
  }

  create(colliders: Collider[], position: THREE.Vector3, rotation: THREE.Quaternion) {
    const body = new CANNON.Body({ mass: .32, linearDamping: .82, angularDamping: .88, allowSleep: true, sleepSpeedLimit: .23, sleepTimeLimit: .5 })
    for (const collider of colliders) {
      body.addShape(new CANNON.Sphere(collider.radius * TOY_SCALE), new CANNON.Vec3(collider.center.x * TOY_SCALE, collider.center.y * TOY_SCALE, collider.center.z * TOY_SCALE))
    }
    body.position.set(position.x, position.y, position.z)
    body.quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w)
    this.world.addBody(body)
    return body
  }

  remove(body: CANNON.Body) {
    if (body.world) this.world.removeBody(body)
    // Removing a supporting toy must wake its neighbors so the pile settles
    // into the new gap rather than leaving sleeping toys suspended in midair.
    for (const other of this.world.bodies) if (other.mass > 0) other.wakeUp()
  }

  resume(body: CANNON.Body, root: THREE.Object3D) {
    body.position.set(root.position.x, root.position.y, root.position.z)
    body.quaternion.set(root.quaternion.x, root.quaternion.y, root.quaternion.z, root.quaternion.w)
    body.velocity.set((Math.random() - .5) * .3, -.12, (Math.random() - .5) * .3)
    body.angularVelocity.set((Math.random() - .5) * 2, (Math.random() - .5) * 2, (Math.random() - .5) * 2)
    body.aabbNeedsUpdate = true
    body.wakeUp()
    if (!body.world) this.world.addBody(body)
    for (const other of this.world.bodies) if (other.mass > 0) other.wakeUp()
  }

  step(dt: number) {
    if (dt > 0) this.world.step(1 / 120, dt, 6)
  }

  sync(body: CANNON.Body, root: THREE.Object3D) {
    root.position.set(body.position.x, body.position.y, body.position.z)
    root.quaternion.set(body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w)
  }

  dispose() {
    for (const body of [...this.world.bodies]) this.world.removeBody(body)
  }
}
