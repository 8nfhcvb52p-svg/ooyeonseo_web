import test from 'node:test'
import assert from 'node:assert/strict'
import { handToPose, easePose, jointBetween, restPose, cameraViewport, cameraHandPoint, hangingPlacement, HandPuppets } from '../src/marionette-motion.ts'
import { openPalm } from './fixtures/magic-palm.ts'

test('finger curls pull their own strings and hand movement follows the mirrored preview', () => {
  const hand = openPalm(), open = handToPose(hand)!
  const curled = hand.map(p => ({ ...p })); curled[8] = { ...hand[0] }
  const pose = handToPose(curled)!
  assert.ok(pose.leftArm > open.leftArm + .4)
  assert.equal(pose.rightArm, open.rightArm)
  assert.equal(pose.leftLeg, open.leftLeg)
  const moved = handToPose(hand.map(p => ({ x: p.x - .1, y: p.y - .1 })))!
  assert.ok(moved.x > open.x); assert.ok(moved.lift > open.lift)
})
test('finger response is invariant under hand size and translation', () => {
  const hand = openPalm(), pose = handToPose(hand)!
  const smaller = handToPose(hand.map(p => ({ x: p.x * .5 + .2, y: p.y * .5 + .2 })))!
  for (const key of ['leftArm', 'rightArm', 'leftLeg', 'rightLeg'] as const) assert.ok(Math.abs(pose[key] - smaller[key]) < 1e-9)
  assert.equal(handToPose([]), null)
  assert.equal(handToPose(hand.map(p => ({ ...p, x: NaN }))), null)
})
test('joint solver preserves wooden limb lengths and smoothing cannot overshoot', () => {
  const start = {x: 0, y: 0}, end = {x: 50, y: 60}, joint = jointBetween(start, end, 50, 45, 1)
  assert.ok(Math.abs(Math.hypot(joint.x, joint.y) - 50) < 1e-8)
  assert.ok(Math.abs(Math.hypot(joint.x - end.x, joint.y - end.y) - 45) < 1e-8)
  const pose = easePose(restPose(), {...restPose(), x: 100}, 1)
  assert.ok(pose.x > 0 && pose.x < 100)
})

test('camera coordinates preserve the entire video in portrait, wide and fullscreen layouts', () => {
  for (const [w,h] of [[1292,766],[390,608],[1440,1050]]) {
    const viewport = cameraViewport(w,h,1280,720)
    const left = cameraHandPoint({x:1,y:0},viewport), right = cameraHandPoint({x:0,y:1},viewport)
    assert.ok(left.x >= 0 && left.y >= 0 && right.x <= w && right.y <= h)
    assert.ok(Math.abs(viewport.width/viewport.height-1280/720)<1e-8)
    const hand = openPalm().map(p=>({x:p.x*.15+.3,y:p.y*.15+.2}))
    const placement = hangingPlacement(hand,viewport)
    const palmBottom = cameraHandPoint({x:hand[0].x,y:Math.max(hand[0].y,hand[9].y)},viewport).y
    assert.ok(placement.y>palmBottom)
    assert.ok(placement.y+400*placement.scale<=viewport.y+viewport.height)
  }
})
test('both hands control independent puppets, retain identities after reorder, and expire separately', () => {
  const tracker = new HandPuppets()
  const left = openPalm().map(p=>({x:p.x*.15+.2,y:p.y*.15+.2}))
  const right = openPalm().map(p=>({x:p.x*.15+.65,y:p.y*.15+.2}))
  tracker.receive([left,right],1000,4/3,1)
  tracker.step(.1,1100)
  assert.equal(tracker.tracks.length,2)
  const [a,b] = tracker.tracks.map(t=>t.id)
  const curled = right.map(p=>({...p}));curled[8]={...right[0]}
  tracker.receive([curled,left],1200,4/3,1)
  assert.equal(tracker.tracks[0].id,a);assert.equal(tracker.tracks[1].id,b)
  assert.equal(tracker.tracks[0].hand,left)
  assert.ok(tracker.tracks[1].target.leftArm>tracker.tracks[0].target.leftArm+.4)
  tracker.receive([left],1600,4/3,1)
  tracker.step(.1,2000)
  assert.deepEqual(tracker.tracks.map(t=>t.id),[a])
  assert.equal(tracker.step(.1,2400).length,0)
})
