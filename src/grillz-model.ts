import type { Landmark, Point } from './magic-world.ts'

export const INNER_UPPER = [78,191,80,81,82,13,312,311,310,415,308]
export const INNER_LOWER = [78,95,88,178,87,14,317,402,318,324,308]
export const LIP_INDICES = [...new Set([...INNER_UPPER,...INNER_LOWER,61,291])]
export const GRILLZ_DESIGNS = [
  { id: 'gold', name: '골드 클래식', english: 'GOLD STANDARD', detail: '따뜻한 24K 골드의 매끈한 반짝임.', colors: ['#76501b','#f0ce70','#fff4c1','#b67b28','#f5d880'], kind: 'plain' },
  { id: 'silver', name: '리퀴드 실버', english: 'LIQUID SILVER', detail: '빛이 흐르는 듯한 차가운 실버.', colors: ['#4e5b68','#d4e0ec','#ffffff','#7d8e9f','#eaf5ff'], kind: 'plain' },
  { id: 'diamond', name: '아이스 다이아', english: 'ICE, ICE, BABY', detail: '작은 보석이 빼곡하게 빛나는 파베.', colors: ['#718da3','#dbeefa','#ffffff','#90a8b9','#eafaff'], kind: 'pave' },
  { id: 'rose', name: '로즈 러브', english: 'ROSE ROMANCE', detail: '로즈골드와 작은 하트의 조합.', colors: ['#8b4545','#eab29a','#ffe7d6','#ac6b64','#f5c9b4'], kind: 'heart' },
  { id: 'onyx', name: '블랙 오닉스', english: 'AFTER DARK', detail: '골드 테두리 안에 담긴 깊은 블랙.', colors: ['#4a391f','#d8b55e','#fce3a3','#99712f','#edce80'], kind: 'onyx' },
  { id: 'prism', name: '프리즘 드림', english: 'TASTE THE LIGHT', detail: '치아마다 다르게 빛나는 컬러 스톤.', colors: ['#4e6b75','#bbeee0','#ffffff','#7f9bb9','#e4e9ff'], kind: 'prism' },
] as const
export type GrillzDesign = typeof GRILLZ_DESIGNS[number]
export interface MouthPose { center: Point; width: number; angle: number; openness: number; upper: Point[]; lower: Point[] }
const distance = (a: Point,b: Point) => Math.hypot(a.x-b.x,a.y-b.y)
const mix = (a: number,b: number,t: number) => a+(b-a)*t
export function mouthPose(face: Landmark[] | null, project: (p: Point)=>Point): MouthPose | null {
  if (!face || face.length < 416 || !LIP_INDICES.every(i=>Number.isFinite(face[i]?.x+face[i]?.y))) return null
  const corners = [project(face[61]),project(face[291])].sort((a,b)=>a.x-b.x)
  const width = distance(corners[0],corners[1])
  if(width<8)return null
  const upperCenter=project(face[13]),lowerCenter=project(face[14])
  const center={x:(upperCenter.x+lowerCenter.x)/2,y:(upperCenter.y+lowerCenter.y)/2}
  const angle=Math.atan2(corners[1].y-corners[0].y,corners[1].x-corners[0].x)
  const along=(p:Point)=>(p.x-center.x)*Math.cos(angle)+(p.y-center.y)*Math.sin(angle)
  return {center,width,angle,openness:distance(upperCenter,lowerCenter)/width,
    upper:INNER_UPPER.map(i=>project(face[i])).sort((a,b)=>along(a)-along(b)),
    lower:INNER_LOWER.map(i=>project(face[i])).sort((a,b)=>along(a)-along(b))}
}
/** Forward map shared by the lip clip and jewelry. Its radial derivative stays
 * positive at the maximum 2.6× gain, so the camera cannot fold over itself. */
export function enlargeMouth(point: Point, pose: MouthPose, scale: number): Point {
  const cos=Math.cos(pose.angle),sin=Math.sin(pose.angle),dx=point.x-pose.center.x,dy=point.y-pose.center.y
  const x=dx*cos+dy*sin,y=-dx*sin+dy*cos
  const radius2=(x/(pose.width*.95))**2+(y/(pose.width*.72))**2
  const gain=1+(scale-1)*Math.exp(-radius2)
  return {x:pose.center.x+(x*cos-y*sin)*gain,y:pose.center.y+(x*sin+y*cos)*gain}
}

export class GrillzModel {
  pose: MouthPose | null = null
  design = 0
  visible = false
  showingTeeth = false
  amount = 0
  maxScale = 2.25
  private faceAt = -Infinity
  private teethAt = -Infinity
  private time = 0
  get selected() { return GRILLZ_DESIGNS[this.design] }
  get scale() { return 1+(this.maxScale-1)*this.amount }
  choose(index: number) { this.design=((index%GRILLZ_DESIGNS.length)+GRILLZ_DESIGNS.length)%GRILLZ_DESIGNS.length }
  receive(pose: MouthPose | null, teeth: number, now: number) {
    this.time=now
    if(!pose){this.visible=false;this.showingTeeth=false;this.teethAt=-Infinity;return}
    const old=this.pose, blend=old&&distance(old.center,pose.center)<pose.width*.65 ? .7 : 1
    if(old&&blend<1){
      const blendPoint=(a:Point,b:Point)=>({x:mix(a.x,b.x,blend),y:mix(a.y,b.y,blend)})
      pose={...pose,center:blendPoint(old.center,pose.center),width:mix(old.width,pose.width,blend),
        angle:old.angle+Math.atan2(Math.sin(pose.angle-old.angle),Math.cos(pose.angle-old.angle))*blend,
        upper:pose.upper.map((p,i)=>blendPoint(old.upper[i],p)),lower:pose.lower.map((p,i)=>blendPoint(old.lower[i],p))}
    }
    this.pose=pose;this.visible=true;this.faceAt=now
    const open=pose.openness>(this.showingTeeth ? .075 : .11)
    if(open&&teeth>(this.showingTeeth ? .018 : .035)){this.teethAt=now;this.showingTeeth=true}
    else if(!open||now-this.teethAt>.14)this.showingTeeth=false
  }
  step(dt: number, now: number) {
    this.time=now
    if(this.time-this.faceAt>.3){this.visible=false;this.showingTeeth=false}
    const target=this.visible&&this.showingTeeth?1:0
    this.amount=mix(this.amount,target,1-Math.exp(-(target?14:19)*Math.max(0,Math.min(.05,dt))))
    if(!target&&this.amount<.002){this.amount=0;if(!this.visible)this.pose=null}
  }
  reset() { this.pose=null;this.visible=false;this.showingTeeth=false;this.amount=0;this.faceAt=-Infinity;this.teethAt=-Infinity }
}
