import test from 'node:test'
import assert from 'node:assert/strict'
import { GRILLZ_DESIGNS, GrillzModel, mouthPose, enlargeMouth } from '../src/grillz-model.ts'
import { teethScore } from '../src/grillz-teeth.ts'
import { grillzFace } from './fixtures/grillz-face.ts'
const project=(p:{x:number;y:number})=>({x:(1-p.x)*1280,y:p.y*720})
const pose=(open=.3)=>mouthPose(grillzFace(open),project)!
function tick(model:GrillzModel,seconds:number,open=.3,teeth=.2,start=0){for(let i=1;i<=seconds*120;i++){const now=start+i/120;model.receive(pose(open),teeth,now);model.step(1/120,now)}}

test('six distinct grillz designs wrap both ways',()=>{
 const model=new GrillzModel();assert.equal(new Set(GRILLZ_DESIGNS.map(d=>d.id)).size,6)
 model.choose(-1);assert.equal(model.selected.id,'prism');model.choose(6);assert.equal(model.selected.id,'gold')
})
test('lip pose matches mirrored camera coordinates, head roll and mouth openness',()=>{
 const p=mouthPose(grillzFace(.3,.4,.6,.3),project)!
 assert.ok(Math.abs(p.center.x-768)<.01);assert.ok(Math.abs(p.center.y-432)<.01)
 assert.ok(Math.abs(p.angle+.3)<.001);assert.ok(Math.abs(p.openness-.3)<.001)
 assert.ok(p.upper[0].x<p.upper.at(-1)!.x);assert.equal(mouthPose(null,project),null)
 const bad=grillzFace();bad[13].x=NaN;assert.equal(mouthPose(bad,project),null)
})
test('mouth warp fixes its center, expands the lips and cannot reverse a radial segment',()=>{
 const p=pose();assert.deepEqual(enlargeMouth(p.center,p,2.6),p.center)
 const original=p.upper[5],warped=enlargeMouth(original,p,2.25)
 assert.ok(Math.abs(warped.y-p.center.y)>Math.abs(original.y-p.center.y)*2)
 let previous=-1
 for(let radius=0;radius<4;radius+=.005){const q=enlargeMouth({x:p.center.x+p.width*.95*radius,y:p.center.y},p,2.6);assert.ok(q.x>previous);previous=q.x}
 const far={x:p.center.x+p.width*5,y:p.center.y};assert.ok(Math.abs(enlargeMouth(far,p,2.6).x-far.x)<.001)
})
test('opening requires visible teeth; closing smoothly returns to normal',()=>{
 const model=new GrillzModel();tick(model,.3,.02,.5);assert.equal(model.showingTeeth,false);assert.equal(model.scale,1)
 tick(model,.3,.3,0,.3);assert.equal(model.showingTeeth,false)
 tick(model,.4,.3,.2,.6);assert.equal(model.showingTeeth,true);assert.ok(model.scale>2.2)
 tick(model,.4,.02,.2,1);assert.equal(model.showingTeeth,false);assert.ok(model.scale<1.01)
})
test('short tooth occlusions do not flicker, while stale or lost faces remove the overlay',()=>{
 const model=new GrillzModel();tick(model,.2)
 model.receive(pose(),0,.25);assert.equal(model.showingTeeth,true)
 model.receive(pose(),0,.4);assert.equal(model.showingTeeth,false)
 model.step(.05,.8);assert.equal(model.visible,false)
 model.receive(pose(),.2,.9);model.receive(null,0,.91);assert.equal(model.showingTeeth,false)
 model.reset();assert.equal(model.pose,null);assert.equal(model.scale,1)
})
test('tooth color scoring ignores dark mouth interiors, saturated lips and pixels outside the lips',()=>{
 const width=20,height=12,polygon=[{x:3,y:2},{x:17,y:2},{x:17,y:10},{x:3,y:10}]
 const image=new Uint8ClampedArray(width*height*4)
 for(let i=0;i<width*height;i++)image.set([30,15,12,255],i*4)
 assert.equal(teethScore(image,width,height,polygon),0)
 for(let y=3;y<6;y++)for(let x=5;x<15;x++)image.set([235,230,215,255],(y*width+x)*4)
 assert.ok(teethScore(image,width,height,polygon)>.2)
 for(let y=3;y<6;y++)for(let x=5;x<15;x++)image.set([235,35,60,255],(y*width+x)*4)
 assert.equal(teethScore(image,width,height,polygon),0)
 for(let x=0;x<20;x++)image.set([255,255,255,255],x*4)
 assert.equal(teethScore(image,width,height,polygon),0)
})
