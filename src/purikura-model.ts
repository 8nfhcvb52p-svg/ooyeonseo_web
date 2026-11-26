import type { Landmark, Point } from './magic-world.ts'

export type PhotoPose = 'flower' | 'v' | 'chin'
export const POSE_NAMES: Record<PhotoPose,string> = {flower:'꽃받침',v:'브이',chin:'턱에 주먹'}
export const POSE_HOLD_SECONDS=3
export const HAND_SCREEN_GAIN={x:1.4,y:1.65}
/** Reach the whole screen without moving the wrist out of the camera frame. */
export function handScreenPoint(p:Point):Point{return{x:.5+(.5-p.x)*HAND_SCREEN_GAIN.x,y:.5+(p.y-.5)*HAND_SCREEN_GAIN.y}}
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n))
interface Vec {x:number;y:number;z:number}
const distance=(a:Vec,b:Vec)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
const subtract=(a:Vec,b:Vec):Vec=>({x:a.x-b.x,y:a.y-b.y,z:a.z-b.z})
function angle(a:Vec,b:Vec,c:Vec){const u=subtract(a,b),v=subtract(c,b);return Math.acos(clamp((u.x*v.x+u.y*v.y+u.z*v.z)/(Math.hypot(u.x,u.y,u.z)*Math.hypot(v.x,v.y,v.z)||1),-1,1))}
export function validHand(hand:Landmark[]){return hand.length>=21&&hand.slice(0,21).every(p=>Number.isFinite(p.x+p.y+(p.z??0)))}
export function handShape(hand:Landmark[],aspect:number){
 if(!validHand(hand))return null
 const points=hand.map(p=>({x:p.x*aspect,y:p.y,z:(p.z??0)*aspect}))
 const palm=[0,5,9,13,17].reduce((sum,i)=>({x:sum.x+points[i].x/5,y:sum.y+points[i].y/5,z:sum.z+points[i].z/5}),{x:0,y:0,z:0})
 const size=Math.max(distance(points[0],points[9]),distance(points[5],points[17]))
 if(size<.02)return null
 const extended=[5,9,13,17].map(i=>angle(points[i],points[i+1],points[i+3])>2.45&&distance(points[i+3],points[0])>distance(points[i+1],points[0])*1.1)
 return {palm,knuckle:points[9],size,extended,points,open:extended.filter(Boolean).length>=3,fist:extended.every(v=>!v)}
}
/** All spatial tests use square camera units; no screen-size or mirror assumptions. */
export function recognizePhotoPose(face:Landmark[]|null,hands:Landmark[][],aspect:number):PhotoPose|null{
 if(!face||![1,10,152,234,454].every(i=>Number.isFinite(face[i]?.x+face[i]?.y))||!Number.isFinite(aspect)||aspect<=0)return null
 const p=(i:number):Vec=>({x:face[i].x*aspect,y:face[i].y,z:0})
 const left=p(234),right=p(454),chin=p(152),nose=p(1),width=distance(left,right)
 if(width<.06)return null
 // Depth helps recognize curled fingers, but face proximity is measured in the image plane.
 const near=(a:Vec,b:Vec)=>Math.hypot(a.x-b.x,a.y-b.y)
 const shapes=hands.map(h=>handShape(h,aspect)).filter(h=>h!==null)
 const petals=shapes.filter(h=>h.open&&h.palm.y>nose.y+width*.06&&h.palm.y<chin.y+width*.65&&near(h.palm,chin)<width*.82)
 if(petals.length>=2&&(petals[0].palm.x-chin.x)*(petals[1].palm.x-chin.x)<0&&near(petals[0].palm,petals[1].palm)>width*.30)return 'flower'
 for(const h of shapes){
  if(h.fist&&near(h.knuckle,chin)<width*.46&&h.palm.y>nose.y+width*.13&&h.palm.y<chin.y+width*.5)return 'chin'
  if(h.extended[0]&&h.extended[1]&&!h.extended[2]&&!h.extended[3]&&distance(h.points[8],h.points[12])>h.size*.28&&near(h.palm,nose)<width*1.35)return 'v'
 }
 return null
}
export class PoseShutter {
 pose:PhotoPose|null=null
 progress=0
 countdown=0
 private started=0
 private seen=-Infinity
 private fired=false
 update(pose:PhotoPose|null,now:number){
  if(this.fired)return
  if(pose){if(pose!==this.pose||now-this.seen>.5){this.pose=pose;this.started=now}this.seen=now}
  else if(now-this.seen>.18)this.reset()
 }
 tick(now:number):PhotoPose|null{
  if(this.fired)return null
  if(!this.pose||now-this.seen>.45){this.reset();return null}
  const elapsed=now-this.started
  this.progress=clamp(elapsed/POSE_HOLD_SECONDS,0,1);this.countdown=Math.max(1,Math.ceil(POSE_HOLD_SECONDS-elapsed))
  if(elapsed>=POSE_HOLD_SECONDS){this.fired=true;this.progress=1;this.countdown=0;return this.pose}
  return null
 }
 reset(){this.pose=null;this.progress=0;this.countdown=0;this.started=0;this.seen=-Infinity;this.fired=false}
}
export type DrawTool='pen'|'glitter'|'erase'|'sticker'
export const STICKERS=['heart','star','flower','bow','cherry','sparkle'] as const
export type Sticker=typeof STICKERS[number]
export const STICKER_COLORS:Record<Sticker,string>={heart:'#ed6897',star:'#efbf55',flower:'#9e83ce',bow:'#dc769f',cherry:'#ed6e8b',sparkle:'#8aadd6'}
export const STICKER_NAMES:Record<Sticker,string>={heart:'하트',star:'별',flower:'꽃',bow:'리본',cherry:'체리',sparkle:'반짝이'}
export const COLORS=['#ed6897','#9268cd','#5b9cda','#63bba3','#f2bd55','#fffdf8','#343244']
export interface Stroke {kind:'stroke';tool:Exclude<DrawTool,'sticker'>;color:string;size:number;points:Point[]}
export interface Stamp {kind:'sticker';sticker:Sticker;color:string;size:number;point:Point;angle:number}
export type Decoration=Stroke|Stamp
export const MAX_DECORATIONS=160
export class PurikuraDocument {
 private archive:(action:Decoration)=>void
 private discard:()=>void
 constructor(archive:(action:Decoration)=>void=()=>{},discard:()=>void=()=>{}){this.archive=archive;this.discard=discard}
 actions:Decoration[]=[]
 future:Decoration[]=[]
 current:Stroke|null=null
 tool:DrawTool='pen'
 color=COLORS[0]
 size=.012
 sticker:Sticker='heart'
 frame:'pink'|'lilac'|'mint'='pink'
 revision=0
 get count(){return this.actions.length+(this.current?1:0)}
 begin(point:Point){
  this.end();if(!this.inside(point))return
  this.future=[]
  if(this.tool==='sticker')this.push({kind:'sticker',sticker:this.sticker,color:this.color,size:.12,point:{...point},angle:(Math.sin(this.actions.length*13.7))*.17})
  else {this.current={kind:'stroke',tool:this.tool,color:this.color,size:this.size,points:[{...point}]};this.revision++}
 }
 move(point:Point){
  const stroke=this.current;if(!stroke)return
  if(!this.inside(point)){this.end();return}
  const last=stroke.points.at(-1)!
  if(Math.hypot(point.x-last.x,point.y-last.y)<.001)return
  if(stroke.points.length>=2048){this.end();this.begin(last)}
  this.current!.points.push({...point});this.revision++
 }
 end(){if(this.current){const action=this.current;this.current=null;this.push(action)}}
 undo(){this.end();const action=this.actions.pop();if(action){this.future.push(action);this.revision++}}
 redo(){this.end();const action=this.future.pop();if(action){this.actions.push(action);this.revision++}}
 clear(){this.current=null;this.actions=[];this.future=[];this.discard();this.revision++}
 setFrame(frame:typeof this.frame){this.frame=frame;this.revision++}
 private inside(p:Point){return Number.isFinite(p.x+p.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1}
 private push(action:Decoration){this.actions.push(action);if(this.actions.length>MAX_DECORATIONS)this.archive(this.actions.shift()!);this.revision++}
}
