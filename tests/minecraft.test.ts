import test from 'node:test'
import assert from 'node:assert/strict'
import { MinecraftCombat, swordSwing, personAt, SWING_SECONDS, HURT_SECONDS } from '../src/minecraft-combat.ts'
import type { HumanMask } from '../src/snow-physics.ts'

const mask = (solid = true): HumanMask => ({ width: 8, height: 4, data: new Uint8Array(32).fill(solid ? 255 : 0) })
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-10, `${a} ≠ ${b}`)

test('six-tick sword animation starts and ends at rest and follows the nonlinear vanilla phases', () => {
  for (const t of [0,1]) { const p = swordSwing(t); near(p.x,0); near(p.y,0); near(p.z,0); near(p.pitch,0); near(p.roll,0); near(p.yaw,45) }
  const p = swordSwing(.25); near(p.x,-.4); near(p.y,0); near(p.pitch,-80); near(p.roll,-20)
  near(SWING_SECONDS,.3); near(HURT_SECONDS,.5)
})

test('HumanSeg hit testing matches mirrored cover mapping and preserves internal holes', () => {
  const m = mask(false)
  for (let y = 0; y < 4; y++) for (let x = 0; x < 3; x++) m.data[y*8+x] = 255
  const wide = {x:1600,y:900}, video={x:1280,y:720}
  assert.equal(personAt(m,{x:.8,y:.5},wide,video),true)
  assert.equal(personAt(m,{x:.2,y:.5},wide,video),false)
  assert.equal(personAt(m,{x:.8,y:.5},{x:400,y:800},video),false,'portrait center crop must not stretch the mask')
  const hollow = mask(); hollow.data[2*8+4]=0
  assert.equal(personAt(hollow,{x:.5,y:.5},wide,video),false)
})

test('only a fresh person under the fixed center reticle flashes, independently of click direction', () => {
  const combat = new MinecraftCombat()
  assert.equal(combat.attack(0,{x:.9,y:.1}),false)
  combat.setMask(mask(),1)
  assert.equal(combat.attack(1,{x:.9,y:.1}),true); assert.equal(combat.hits,1); near(combat.hurt(1.1),.3)
  combat.setMask(mask(false),1.2)
  assert.equal(combat.attack(1.2,{x:.5,y:.5}),false)
  combat.setMask(mask(),2)
  assert.equal(combat.attack(2.5,{x:.5,y:.5}),false,'expired masks cannot cause phantom hits')
})

test('repeated hits refresh the flash; swing re-entry respects its first half; reset clears state', () => {
  const combat = new MinecraftCombat(); combat.setMask(mask(),0)
  combat.attack(0,{x:.5,y:.5}); combat.attack(.1,{x:.2,y:.8})
  near(combat.swingAt,0); assert.equal(combat.hits,2)
  combat.attack(.16,{x:.2,y:.8}); near(combat.swingAt,.16); near(combat.hurt(.2),.3)
  combat.setMask(mask(),.6); near(combat.hurt(.65),.3); near(combat.hurt(.67),0)
  combat.reset(); assert.equal(combat.hits,0); assert.equal(combat.attacks,0); assert.equal(combat.targeted(.7),false); assert.equal(combat.hurt(.7),0)
})

test('five confirmed hits remove two hearts each, deepen cracks, and trigger one continuous death', () => {
  const combat = new MinecraftCombat()
  assert.equal(combat.health,20); assert.equal(combat.crackStage,-1)
  for(let i=1;i<=5;i++) {
    combat.setMask(mask(),i)
    assert.equal(combat.attack(i,{x:.5,y:.5}),true)
    assert.equal(combat.health,20-i*4); assert.equal(combat.crackStage,i*2-1)
  }
  assert.equal(combat.life(5),'dying'); assert.equal(combat.deathProgress(5),0)
  assert.ok(combat.deathProgress(5.85)>.4); assert.equal(combat.life(6.6),'dead')
  combat.setMask(mask(),7)
  assert.equal(combat.attack(7,{x:.5,y:.5}),false); assert.equal(combat.hits,5); assert.equal(combat.deathAt,5)
  combat.revive(); assert.equal(combat.health,20); assert.equal(combat.life(7),'alive'); assert.equal(combat.targeted(7),true)
})
