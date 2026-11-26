import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { createCharacter, disposeAvatar, disposePlayground } from '../src/playground-models.ts'

test('avatars share identical immutable geometry and one avatar leaving does not dispose another', () => {
  const outfit = { skin: '#f6d9ba', hair: '#554132', shirt: '#86a9ba', pants: '#596e79', hat: 1, pattern: 1 }
  const scene = new THREE.Scene(), rigs = Array.from({ length: 48 }, () => createCharacter(outfit))
  const unique = new Set<THREE.BufferGeometry>(), all: THREE.BufferGeometry[] = []
  for (const rig of rigs) {
    scene.add(rig.root)
    rig.root.traverse(object => { if (object instanceof THREE.Mesh) { unique.add(object.geometry); all.push(object.geometry) } })
  }
  assert.ok(unique.size < all.length / 10)
  const sphere = all.find(geometry => geometry instanceof THREE.SphereGeometry && geometry.parameters.radius === .56) as THREE.SphereGeometry
  const reference = new THREE.SphereGeometry(.56, 16, 12)
  assert.deepEqual(sphere.getAttribute('position').array, reference.getAttribute('position').array)
  assert.deepEqual(sphere.getAttribute('normal').array, reference.getAttribute('normal').array)
  let disposed = false
  sphere.addEventListener('dispose', () => { disposed = true })
  disposeAvatar(rigs[0].root); scene.remove(rigs[0].root)
  assert.equal(disposed, false)
  disposePlayground(scene)
  assert.equal(disposed, true)
  reference.dispose()
})
