import { enlargeMouth } from './grillz-model.ts'
import type { GrillzDesign, MouthPose } from './grillz-model.ts'
import type { Point } from './magic-world.ts'

function roundedPolygon(ctx: CanvasRenderingContext2D, points: Point[]) {
  const last=points.at(-1)!,first=points[0]
  ctx.moveTo((last.x+first.x)/2,(last.y+first.y)/2)
  points.forEach((p,i)=>{const next=points[(i+1)%points.length];ctx.quadraticCurveTo(p.x,p.y,(p.x+next.x)/2,(p.y+next.y)/2)})
  ctx.closePath()
}
function toothOutline(ctx: CanvasRenderingContext2D, points: Point[]) {
  points.forEach((p,i)=>{
    const before=points[(i+points.length-1)%points.length],after=points[(i+1)%points.length]
    const entry={x:p.x*.85+before.x*.15,y:p.y*.85+before.y*.15}
    const exit={x:p.x*.85+after.x*.15,y:p.y*.85+after.y*.15}
    if(!i)ctx.moveTo(entry.x,entry.y);else ctx.lineTo(entry.x,entry.y)
    ctx.quadraticCurveTo(p.x,p.y,exit.x,exit.y)
  })
  ctx.closePath()
}
function star(ctx:CanvasRenderingContext2D,x:number,y:number,size:number) {
  ctx.beginPath();ctx.moveTo(x-size,y);ctx.quadraticCurveTo(x,y,x,y-size*1.5);ctx.quadraticCurveTo(x,y,x+size,y);ctx.quadraticCurveTo(x,y,x,y+size*1.5);ctx.quadraticCurveTo(x,y,x-size,y);ctx.fill()
}
function interpolate(points:Point[],x:number) {
  for(let i=1;i<points.length;i++)if(x<=points[i].x){const a=points[i-1],b=points[i],t=Math.max(0,Math.min(1,(x-a.x)/Math.max(.001,b.x-a.x)));return a.y+(b.y-a.y)*t}
  return points.at(-1)!.y
}

/** Each cap is attached to the tracked inner-lip curves; the same forward warp
 * as the camera enlarges the caps, gemstones and clipping contour together. */
export function drawGrillz(ctx:CanvasRenderingContext2D,pose:MouthPose,design:GrillzDesign,scale:number,opacity:number,time:number) {
  if(opacity<.01)return
  const cos=Math.cos(pose.angle),sin=Math.sin(pose.angle)
  const local=(p:Point)=>({x:(p.x-pose.center.x)*cos+(p.y-pose.center.y)*sin,y:-(p.x-pose.center.x)*sin+(p.y-pose.center.y)*cos})
  const map=(x:number,y:number)=>enlargeMouth({x:pose.center.x+x*cos-y*sin,y:pose.center.y+x*sin+y*cos},pose,scale)
  const upper=pose.upper.map(local),lower=pose.lower.map(local)
  const min=Math.max(upper[0].x,lower[0].x),max=Math.min(upper.at(-1)!.x,lower.at(-1)!.x)
  const polygon=[...pose.upper,...[...pose.lower].reverse()].map(p=>enlargeMouth(p,pose,scale))
  ctx.save();ctx.globalAlpha=opacity
  ctx.beginPath();roundedPolygon(ctx,polygon);ctx.clip()
  const weights=[.65,.85,1,1.08,1.08,1,.85,.65],sum=weights.reduce((a,b)=>a+b,0)
  for(const bottom of [false,true]) {
    let cursor=min
    weights.forEach((weight,index)=>{
      const width=(max-min)*weight/sum,x0=cursor+width*.035,x1=cursor+width*.965,x=(x0+x1)/2
      cursor+=width
      const top=interpolate(upper,x),base=interpolate(lower,x),gap=Math.max(0,base-top)
      const height=Math.min(pose.width*(bottom ? .105 : .14),gap*(bottom ? .32 : .4))
      if(height<Math.max(1.5,width*.4))return
      const attach=bottom?base-.4:top+.4,tip=attach+(bottom?-height:height)
      const p=[map(x0,attach),map(x1,attach),map(x1-width*.04,tip),map(x0+width*.04,tip)]
      const center=map(x,(attach+tip)/2),left=map(x0,(attach+tip)/2),right=map(x1,(attach+tip)/2)
      const gradient=ctx.createLinearGradient(left.x,left.y,right.x,right.y)
      const colors=design.colors
      ;[[0,colors[0]],[.16,colors[1]],[.37,colors[2]],[.55,colors[1]],[.76,colors[3]],[1,colors[4]]].forEach(([stop,color])=>gradient.addColorStop(stop as number,color as string))
      ctx.save();ctx.beginPath();toothOutline(ctx,p);ctx.fillStyle=gradient;ctx.fill()
      ctx.strokeStyle=colors[0];ctx.lineWidth=Math.max(.4,pose.width*.003*scale);ctx.stroke();ctx.clip()
      const capWidth=Math.hypot(right.x-left.x,right.y-left.y),capHeight=height*scale
      if(design.kind==='onyx'){
        const inset=ctx.createLinearGradient(center.x,center.y-capHeight/2,center.x,center.y+capHeight/2)
        inset.addColorStop(0,'#5d6167');inset.addColorStop(.35,'#14161b');inset.addColorStop(.65,'#34303b');inset.addColorStop(1,'#07090d')
        ctx.fillStyle=inset;ctx.beginPath();roundedPolygon(ctx,[map(x0+width*.15,attach+(tip-attach)*.13),map(x1-width*.15,attach+(tip-attach)*.13),map(x1-width*.2,attach+(tip-attach)*.86),map(x0+width*.2,attach+(tip-attach)*.86)]);ctx.fill()
      }else if(design.kind==='pave'||design.kind==='prism'){
        const rainbow=['#efbcce','#e5c67b','#b8dcad','#9edacf','#aac8ed','#c9b2e7','#efa7a9','#c7e1f4']
        const columns=design.kind==='pave'?3:2,rows=design.kind==='pave'?4:3
        for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
          const gem=map(x0+(x1-x0)*(col+.5)/columns,attach+(tip-attach)*(row+.5)/rows)
          const size=Math.max(.6,Math.min(capWidth/columns,capHeight/rows)*.43)
          ctx.fillStyle=design.kind==='prism'?rainbow[(index+row+(bottom?3:0))%rainbow.length]:'#f1fbff'
          ctx.beginPath();ctx.moveTo(gem.x,gem.y-size);ctx.lineTo(gem.x+size,gem.y);ctx.lineTo(gem.x,gem.y+size);ctx.lineTo(gem.x-size,gem.y);ctx.closePath();ctx.fill()
          ctx.strokeStyle=design.kind==='prism'?'#fff9':'#6a839e';ctx.lineWidth=.5;ctx.stroke()
          ctx.beginPath();ctx.moveTo(gem.x-size*.7,gem.y);ctx.lineTo(gem.x+size*.7,gem.y);ctx.moveTo(gem.x,gem.y-size*.7);ctx.lineTo(gem.x,gem.y+size*.7);ctx.strokeStyle='#ffffffa8';ctx.stroke()
        }
      }else if(design.kind==='heart'&&(index===3||index===4)){
        const h=Math.min(capWidth,capHeight)*.23
        ctx.fillStyle='#a53f54';ctx.beginPath();ctx.moveTo(center.x,center.y+h)
        ctx.bezierCurveTo(center.x-h*2,center.y,center.x-h,center.y-h*1.7,center.x,center.y-h*.5)
        ctx.bezierCurveTo(center.x+h,center.y-h*1.7,center.x+h*2,center.y,center.x,center.y+h);ctx.fill()
      }
      const shine=map(x0+width*.27,attach+(tip-attach)*.2)
      ctx.strokeStyle='#ffffff9e';ctx.lineWidth=Math.max(.6,capWidth*.04);ctx.beginPath();ctx.moveTo(shine.x,shine.y);const end=map(x0+width*.27,attach+(tip-attach)*.7);ctx.lineTo(end.x,end.y);ctx.stroke()
      ctx.restore()
      if((index===2&&!bottom)||(index===5&&bottom)){
        const glow=.2+.8*Math.max(0,Math.sin(time*2.1+index))**7
        const highlight=map(x0+width*.3,attach+(tip-attach)*.22)
        ctx.save();ctx.globalAlpha*=glow;ctx.fillStyle='#fffbe5';star(ctx,highlight.x,highlight.y,Math.max(1,capWidth*.16));ctx.restore()
      }
    })
  }
  ctx.restore()
}

export function drawGrillzPreview(canvas:HTMLCanvasElement,design:GrillzDesign) {
  const width=220,height=92,ratio=2
  canvas.width=width*ratio;canvas.height=height*ratio
  const ctx=canvas.getContext('2d')!;ctx.scale(ratio,ratio)
  const center={x:110,y:46},mouthWidth=176
  const upper=Array.from({length:13},(_,i)=>{const x=(i/12-.5)*mouthWidth;return {x:center.x+x,y:center.y-23+20*(Math.abs(x)/(mouthWidth/2))**2}})
  const lower=Array.from({length:13},(_,i)=>{const x=(i/12-.5)*mouthWidth;return {x:center.x+x,y:center.y+23-20*(Math.abs(x)/(mouthWidth/2))**2}})
  ctx.beginPath();roundedPolygon(ctx,[...upper,...[...lower].reverse()]);ctx.fillStyle='#090a0b';ctx.fill()
  drawGrillz(ctx,{center,width:mouthWidth,angle:0,openness:.25,upper,lower},design,1,1,1)
}
