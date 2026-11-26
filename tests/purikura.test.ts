import test from 'node:test'
import assert from 'node:assert/strict'
import { recognizePhotoPose, handShape, PoseShutter, PurikuraDocument, MAX_DECORATIONS, handScreenPoint } from '../src/purikura-model.ts'
import { puriFace, puriHand, puriPoseHands } from './fixtures/purikura-hand.ts'

test('flower, V and chin-fist require the right fingers and proximity to a face',()=>{
 const face=puriFace(),aspect=1280/720
 for(const kind of ['flower','v','chin'] as const)assert.equal(recognizePhotoPose(face,puriPoseHands(kind),aspect),kind)
 assert.equal(recognizePhotoPose(null,puriPoseHands('v'),aspect),null)
 assert.equal(recognizePhotoPose(face,[puriHand('open')],aspect),null)
 assert.equal(recognizePhotoPose(face,[puriHand('fist',.9,.9)],aspect),null)
 assert.equal(recognizePhotoPose(face,[puriHand('open',.37,.75)],aspect),null,'flower needs both hands')
 assert.equal(recognizePhotoPose(face,[puriHand('v',.03,.05)],aspect),null,'V must be near the face')
 const bad=puriHand('open');bad[8].x=NaN;assert.equal(handShape(bad,aspect),null)
})
test('pose recognition survives mirrored and rolled camera coordinates and changes of scale',()=>{
 const aspect=1280/720
 for(const kind of ['flower','v','chin'] as const)for(const a of [-.3,.25]){
  const transform=(p:{x:number;y:number;z?:number})=>({x:.5-((p.x-.5)*Math.cos(a)-(p.y-.5)/aspect*Math.sin(a))*.8,y:.5+((p.x-.5)*aspect*Math.sin(a)+(p.y-.5)*Math.cos(a))*.8,z:-(p.z??0)*.8})
  assert.equal(recognizePhotoPose(puriFace().map(transform),puriPoseHands(kind).map(h=>h.map(transform)),aspect),kind)
 }
})
test('stable pose counts down once; pose changes, loss and stale inference cancel capture',()=>{
 const shutter=new PoseShutter();let shots=0
 for(let i=0;i<200;i++){const t=i/60;shutter.update('v',t);const shot=shutter.tick(t);if(t<3)assert.equal(shot,null,'cannot take a photo before three seconds');if(shot)shots++}
 assert.equal(shots,1)
 shutter.reset();shutter.update('v',0);shutter.tick(.5);assert.equal(shutter.pose,null,'no stale trigger')
 shutter.update('v',1);shutter.update('chin',1.4);shutter.tick(1.5);assert.ok(shutter.progress<.1)
 shutter.update(null,1.7);assert.equal(shutter.pose,null)
})
test('the bottom tool dock is reachable while a hand remains inside the camera frame',()=>{
 const bottom=handScreenPoint({x:.5,y:.79});assert.ok(bottom.y>.97)
 assert.deepEqual(handScreenPoint({x:.5,y:.5}),{x:.5,y:.5})
 assert.ok(handScreenPoint({x:.15,y:.5}).x>.98)
})
test('drawing keeps pen lifts separate, ignores off-paper input, and supports undo, redo and stickers',()=>{
 const doc=new PurikuraDocument();doc.begin({x:.1,y:.2});doc.move({x:.2,y:.3});doc.end();doc.begin({x:.7,y:.8});doc.end()
 assert.equal(doc.actions.length,2);assert.equal(doc.actions[0].kind,'stroke')
 doc.undo();assert.equal(doc.actions.length,1);doc.redo();assert.equal(doc.actions.length,2)
 doc.undo();doc.tool='sticker';doc.begin({x:.4,y:.5});assert.equal(doc.actions.at(-1)!.kind,'sticker');assert.equal(doc.future.length,0)
 doc.begin({x:-.2,y:.2});assert.equal(doc.actions.length,2)
 doc.tool='erase';doc.begin({x:.5,y:.5});doc.move({x:2,y:.5});assert.equal(doc.current,null)
 doc.clear();assert.equal(doc.count,0);assert.equal(doc.future.length,0)
})
test('long decoration sessions remain bounded and changing paper preserves the drawing',()=>{
 const archived:unknown[]=[];let clears=0
 const doc=new PurikuraDocument(action=>archived.push(action),()=>clears++);doc.tool='sticker'
 for(let i=0;i<MAX_DECORATIONS+20;i++)doc.begin({x:.5,y:.5})
 assert.equal(doc.actions.length,MAX_DECORATIONS)
 assert.equal(archived.length,20,'old marks are flattened rather than deleted')
 const actions=JSON.stringify(doc.actions);doc.setFrame('mint');assert.equal(JSON.stringify(doc.actions),actions)
 doc.undo();doc.redo();assert.equal(doc.actions.length,MAX_DECORATIONS)
 doc.clear();assert.equal(clears,1)
})
