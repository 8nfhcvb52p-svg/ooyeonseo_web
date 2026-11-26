import test from 'node:test'
import assert from 'node:assert/strict'
import { echoFace, HeadShakeDetector, FaceEchoWorld, MAX_ECHOES, echoDeformation } from '../src/face-echo-model.ts'
import { echoLandmarks } from './fixtures/echo-face.ts'

test('yaw rejects translation, scale and head roll; face snapshots keep normalized features',()=>{
 const base=echoFace(echoLandmarks(.2),1280/720)!
 for(const [x,y,scale,roll]of[[.45,.55,.75,.35],[.6,.4,.9,-.2]]){
  const moved=echoFace(echoLandmarks(.2,x,y,scale,roll),1280/720)!
  assert.ok(Math.abs(base.yaw-moved.yaw)<1e-10)
 }
 assert.ok(base.features[0].x<base.features[1].x)
 assert.equal(echoFace(null,1),null);assert.equal(echoFace([],1),null)
 const invalid=echoLandmarks();invalid[1].x=NaN;assert.equal(echoFace(invalid,1),null)
})
function hold(detector:HeadShakeDetector,yaw:number,start:number,length=.3){let hits=0;for(let i=1;i<=length*60;i++)if(detector.update(yaw,start+i/60))hits++;return hits}
test('one full left/right reversal makes one face; holding a pose or jitter cannot duplicate',()=>{
 const detector=new HeadShakeDetector();detector.update(0,0)
 assert.equal(hold(detector,.22,0),0)
 assert.equal(hold(detector,-.22,.3),1)
 assert.equal(hold(detector,-.22,.6,.5),0)
 assert.equal(hold(detector,.22,1.1),1)
 const jitter=new HeadShakeDetector();jitter.update(0,0)
 for(let i=1;i<120;i++)assert.equal(jitter.update(Math.sin(i)*.03,i/60),false)
})
test('tracking loss and a long pause re-arm without phantom copies',()=>{
 const detector=new HeadShakeDetector();detector.update(0,0);hold(detector,.22,0)
 detector.update(null,.4);assert.equal(detector.update(-.22,.5),false)
 assert.equal(hold(detector,-.22,.5),0)
 assert.equal(detector.update(.22,3),false,'a reacquired face establishes a new neutral')
})
test('slow inference keeps a sustained head turn armed between valid results',()=>{
 const detector=new HeadShakeDetector();detector.update(0,0)
 assert.equal(detector.update(.22,.4),false)
 assert.equal(detector.update(.22,.8),false)
 assert.equal(detector.update(-.22,1.2),false)
 assert.equal(detector.update(-.22,1.6),true)
 assert.equal(detector.update(-.22,2),false)
})
test('snapshots have stable per-face variation, grow more distorted, and swap facial regions with age',()=>{
 const world=new FaceEchoWorld(),face=echoFace(echoLandmarks(),1280/720)!
 const a=world.add(face,{x:.5,y:.5},1280/720);world.step(.1);const b=world.add(face,{x:.5,y:.5},1280/720)
 assert.notEqual(a.seed,b.seed);assert.notEqual(a.x,b.x)
 const fresh=echoDeformation(0,a.seed,0),old=echoDeformation(12,a.seed,12)
 assert.equal(fresh.amount,0);assert.equal(fresh.swap,0);assert.ok(old.amount>.8);assert.ok(old.swap>.8)
 assert.notEqual(old.scaleX,echoDeformation(12,b.seed,12).scaleX)
 face.features[0].x=99;assert.notEqual(a.features[0].x,99,'each capture retains its own feature coordinates')
})
test('full boards replace the oldest atlas slot, while pause, clear and clock limits stay bounded',()=>{
 const world=new FaceEchoWorld(),face=echoFace(echoLandmarks(),1280/720)!
 for(let i=0;i<MAX_ECHOES+20;i++)world.add(face,{x:.5,y:.5},1280/720)
 assert.equal(world.clones.length,MAX_ECHOES);assert.equal(new Set(world.clones.map(c=>c.slot)).size,MAX_ECHOES)
 assert.equal(world.clones[0].id,20)
 world.paused=true;world.step(.1);assert.equal(world.time,0)
 world.paused=false;world.speed=3;world.step(20);assert.ok(world.time<=.30001)
 world.paused=true;world.clear();assert.equal(world.total,0);assert.equal(world.clones.length,0);assert.equal(world.paused,false)
})
