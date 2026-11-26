import type { Landmark, Point } from './magic-world.ts'
import { FACE_OVAL } from './rubber-face-model.ts'

export const MAX_ECHOES = 96
export const FACE_ECHO_TIMEOUT = .8
export interface Feature extends Point { rx: number; ry: number }
export interface EchoFace {
  yaw: number
  center: Point
  bounds: { x: number; y: number; width: number; height: number }
  oval: Point[]
  features: [Feature, Feature, Feature]
}
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x))

/** Relative nose position in the eye-axis frame rejects translation, zoom and roll. */
export function echoFace(face: Landmark[] | null, aspect: number): EchoFace | null {
  const needed=[...FACE_OVAL,1,33,133,263,362]
  if(!face||face.length<455||!needed.every(i=>Number.isFinite(face[i]?.x+face[i]?.y)))return null
  const a=face[33],b=face[263],dx=(b.x-a.x)*aspect,dy=b.y-a.y,length=Math.hypot(dx,dy)
  const cheekA=face[234],cheekB=face[454],width=Math.hypot((cheekB.x-cheekA.x)*aspect,cheekB.y-cheekA.y)
  if(length<.015||width<.035)return null
  const axis={x:dx/length,y:dy/length},middle={x:(cheekA.x+cheekB.x)/2,y:(cheekA.y+cheekB.y)/2}
  const yaw=((face[1].x-middle.x)*aspect*axis.x+(face[1].y-middle.y)*axis.y)/width
  const oval=FACE_OVAL.map(i=>({x:face[i].x,y:face[i].y}))
  const minX=Math.min(...oval.map(p=>p.x)),maxX=Math.max(...oval.map(p=>p.x)),minY=Math.min(...oval.map(p=>p.y)),maxY=Math.max(...oval.map(p=>p.y))
  const padX=(maxX-minX)*.045,padY=(maxY-minY)*.035
  const x=clamp(minX-padX,0,.99),y=clamp(minY-padY,0,.99)
  const bounds={x,y,width:Math.max(.01,Math.min(1,maxX+padX)-x),height:Math.max(.01,Math.min(1,maxY+padY)-y)}
  const normalize=(p:Point)=>({x:1-(p.x-bounds.x)/bounds.width,y:(p.y-bounds.y)/bounds.height})
  const eye=(i:number,j:number):Feature=>{
    const p=normalize({x:(face[i].x+face[j].x)/2,y:(face[i].y+face[j].y)/2})
    return {...p,rx:clamp(Math.abs(face[i].x-face[j].x)/bounds.width*.8,.065,.17),ry:.085}
  }
  const eyes=[eye(33,133),eye(263,362)].sort((a,b)=>a.x-b.x)
  const nose={...normalize(face[1]),rx:.105,ry:.135}
  return {yaw,center:{x:(minX+maxX)/2,y:(minY+maxY)/2},bounds,oval:oval.map(normalize),features:[eyes[0],eyes[1],nose]}
}

export class HeadShakeDetector {
  threshold=.105
  private neutral?:number
  private filtered=0
  private faceAt=-Infinity
  private side=0
  private sideAt=-Infinity
  private candidate=0
  private candidateAt=0
  private firedAt=-Infinity
  progress=0
  reset(){this.neutral=undefined;this.faceAt=-Infinity;this.side=0;this.candidate=0;this.firedAt=-Infinity;this.progress=0}
  update(yaw:number|null,now:number):boolean{
    if(yaw===null||!Number.isFinite(yaw)){this.reset();return false}
    if(now-this.faceAt>FACE_ECHO_TIMEOUT)this.reset()
    const dt=this.faceAt===-Infinity?0:Math.min(.1,now-this.faceAt);this.faceAt=now
    if(this.neutral===undefined){this.neutral=yaw;this.filtered=0;return false}
    this.filtered+=(yaw-this.neutral-this.filtered)*(1-Math.exp(-25*dt))
    this.progress=clamp(this.filtered/this.threshold,-1,1)
    const direction=this.filtered>this.threshold?1:this.filtered<-this.threshold?-1:0
    if(!direction){this.candidate=0;return false}
    if(direction!==this.candidate){this.candidate=direction;this.candidateAt=now;return false}
    if(now-this.candidateAt<.055)return false
    if(!this.side||now-this.sideAt>2){this.side=direction;this.sideAt=now;return false}
    if(direction===this.side)return false
    const enoughTime=now-this.firedAt>.32
    this.side=direction;this.sideAt=now
    if(enoughTime){this.firedAt=now;return true}
    return false
  }
}

export interface EchoClone {
  id:number; slot:number; born:number; seed:number; x:number; y:number; size:number; angle:number
  origin:Point; aspect:number; features:[Feature,Feature,Feature]
}
function halton(index:number,base:number){let f=1,result=0;while(index>0){f/=base;result+=f*(index%base);index=Math.floor(index/base)}return result}
export function echoDeformation(age:number,seed:number,time:number){
  const amount=1-Math.exp(-Math.max(0,age)/6)
  return {amount,scaleX:1+Math.sin(seed*31+time*.43)*.36*amount,scaleY:1+Math.cos(seed*23+time*.37)*.38*amount,swap:clamp((age-1.5)/6,0,1)*amount}
}
export class FaceEchoWorld {
  clones:EchoClone[]=[]
  time=0
  total=0
  speed=1
  paused=false
  step(dt:number){if(!this.paused)this.time+=clamp(dt,0,.1)*this.speed}
  add(face:EchoFace,origin:Point,videoAspect:number):EchoClone{
    const id=this.total++,slot=id%MAX_ECHOES,noise=Math.sin((id+1)*127.1)*43758.5453,seed=noise-Math.floor(noise)
    const clone:EchoClone={id,slot,born:this.time,seed,x:.04+.92*halton(id+1,2),y:.09+.82*halton(id+1,3),size:.8+halton(id+1,5)*.5,angle:(halton(id+1,7)-.5)*.55,
      origin,aspect:clamp(face.bounds.width*videoAspect/face.bounds.height,.48,1.3),features:face.features.map(p=>({...p})) as [Feature,Feature,Feature]}
    this.clones=this.clones.filter(c=>c.slot!==slot);this.clones.push(clone);return clone
  }
  clear(){this.clones=[];this.total=0;this.time=0;this.paused=false}
}
