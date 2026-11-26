import type { Decoration, PurikuraDocument, Sticker } from './purikura-model.ts'
export const PRINT_WIDTH=900,PRINT_HEIGHT=1125
export const PHOTO={x:28,y:28,width:844,height:977}
const TAU=Math.PI*2
export function drawSticker(c:CanvasRenderingContext2D,kind:Sticker,x:number,y:number,size:number,color:string,angle=0){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(size/100,size/100);c.lineJoin='round';c.lineCap='round';c.fillStyle=color;c.strokeStyle='#fffdf8';c.lineWidth=6
 const finish=()=>{c.stroke();c.fill()}
 if(kind==='heart'){c.beginPath();c.moveTo(0,37);c.bezierCurveTo(-70,-5,-35,-60,0,-25);c.bezierCurveTo(35,-60,70,-5,0,37);finish()}
 if(kind==='star'||kind==='sparkle'){
  const n=kind==='star'?5:4;c.beginPath();for(let i=0;i<n*2;i++){const a=i*Math.PI/n-Math.PI/2,r=i%2?kind==='star'?20:12:45;const x=Math.cos(a)*r,y=Math.sin(a)*r;if(!i)c.moveTo(x,y);else c.lineTo(x,y)}c.closePath();finish()
 }
 if(kind==='flower'){
  for(let i=0;i<5;i++){c.save();c.rotate(i*TAU/5);c.beginPath();c.ellipse(0,-24,17,24,0,0,TAU);finish();c.restore()}
  c.fillStyle='#f7ce62';c.beginPath();c.arc(0,0,15,0,TAU);finish()
 }
 if(kind==='bow'){
  for(const s of [-1,1]){c.beginPath();c.moveTo(0,0);c.bezierCurveTo(s*70,-65,s*55,35,0,0);finish();c.beginPath();c.moveTo(s*8,6);c.lineTo(s*26,42);c.lineTo(s*37,24);c.lineTo(s*23,-2);c.closePath();finish()}
  c.beginPath();c.roundRect(-11,-12,22,26,6);finish()
 }
 if(kind==='cherry'){
  c.strokeStyle='#5d9375';c.lineWidth=6;c.beginPath();c.moveTo(-23,14);c.quadraticCurveTo(0,-3,7,-37);c.quadraticCurveTo(15,-14,25,11);c.stroke()
  c.fillStyle='#e15a7d';c.strokeStyle='#fffdf8';for(const x of [-23,25]){c.beginPath();c.arc(x,17,20,0,TAU);finish();c.fillStyle='#ffffffb8';c.beginPath();c.arc(x-6,10,5,0,TAU);c.fill();c.fillStyle='#e15a7d'}
 }
 c.restore()
}
export class PurikuraRenderer {
 private ctx:CanvasRenderingContext2D
 private photo=document.createElement('canvas')
 private ink=document.createElement('canvas')
 private archived=document.createElement('canvas')
 private inkContext:CanvasRenderingContext2D
 private revision=-1
 private paperHeight=PRINT_HEIGHT
 private photoHeight=PHOTO.height
 get width(){return PRINT_WIDTH}
 get height(){return this.paperHeight}
 hasPhoto=false
 constructor(canvas:HTMLCanvasElement){
  canvas.width=PRINT_WIDTH;canvas.height=PRINT_HEIGHT
  const c=canvas.getContext('2d');if(!c)throw new Error('Canvas 2D unavailable');this.ctx=c
  this.photo.width=PHOTO.width;this.photo.height=PHOTO.height
  this.ink.width=PRINT_WIDTH;this.ink.height=PRINT_HEIGHT;this.inkContext=this.ink.getContext('2d')!
  this.archived.width=PRINT_WIDTH;this.archived.height=PRINT_HEIGHT
 }
 capture(video:HTMLVideoElement,aspect=PHOTO.width/PHOTO.height){
  if(video.readyState<2||!video.videoWidth)return false
  this.photoHeight=Math.round(PHOTO.width/Math.max(.3,Math.min(3,aspect)))
  this.paperHeight=this.photoHeight+148
  this.ctx.canvas.height=this.paperHeight;this.photo.height=this.photoHeight
  this.ink.height=this.paperHeight;this.archived.height=this.paperHeight;this.revision=-1
  this.drawCover(this.photo.getContext('2d')!,video,0,0,PHOTO.width,this.photoHeight);this.hasPhoto=true;return true
 }
 private drawCover(c:CanvasRenderingContext2D,video:HTMLVideoElement,x:number,y:number,w:number,h:number){
  const scale=Math.max(w/video.videoWidth,h/video.videoHeight),sw=w/scale,sh=h/scale
  c.save();c.translate(x+w,y);c.scale(-1,1);c.drawImage(video,(video.videoWidth-sw)/2,(video.videoHeight-sh)/2,sw,sh,0,0,w,h);c.restore()
 }
 draw(doc:PurikuraDocument,video:HTMLVideoElement,live:boolean){
  const c=this.ctx,palettes={pink:['#fbe6ec','#d57896'],lilac:['#ede5fa','#9b7cbb'],mint:['#e0f2e9','#70a58f']},[paper,accent]=palettes[doc.frame]
  c.clearRect(0,0,PRINT_WIDTH,this.paperHeight);c.fillStyle=paper;c.fillRect(0,0,PRINT_WIDTH,this.paperHeight)
  if(this.hasPhoto)c.drawImage(this.photo,PHOTO.x,PHOTO.y)
  else if(live&&video.readyState>=2)this.drawCover(c,video,PHOTO.x,PHOTO.y,PHOTO.width,this.photoHeight)
  else{c.fillStyle='#e7dce4';c.fillRect(PHOTO.x,PHOTO.y,PHOTO.width,this.photoHeight)}
  c.fillStyle=accent;c.textBaseline='middle';c.textAlign='center';c.font='italic 41px Georgia';c.fillText('a little moment, a lot of love.',PRINT_WIDTH/2,this.paperHeight-71)
  c.font='16px monospace';c.fillText('PURI STUDIO  /  MADE BY YOU',PRINT_WIDTH/2,this.paperHeight-31)
  for(const x of [16,884])for(const y of [18,this.photoHeight+38])drawSticker(c,'sparkle',x,y,24,accent)
  if(this.revision!==doc.revision){
   this.inkContext.clearRect(0,0,PRINT_WIDTH,this.paperHeight)
   this.inkContext.drawImage(this.archived,0,0)
   for(const action of [...doc.actions,...(doc.current?[doc.current]:[])])this.drawAction(action)
   this.revision=doc.revision
  }
  c.drawImage(this.ink,0,0)
 }
 archive(action:Decoration){this.drawAction(action,this.archived.getContext('2d')!)}
 clearArchive(){this.archived.getContext('2d')!.clearRect(0,0,PRINT_WIDTH,this.paperHeight)}
 private drawAction(action:Decoration,c=this.inkContext){
  c.save()
  if(action.kind==='sticker'){drawSticker(c,action.sticker,action.point.x*PRINT_WIDTH,action.point.y*this.paperHeight,action.size*PRINT_WIDTH,action.color,action.angle);c.restore();return}
  c.globalCompositeOperation=action.tool==='erase'?'destination-out':'source-over';c.strokeStyle=c.fillStyle=action.color;c.lineCap='round';c.lineJoin='round';c.lineWidth=action.size*PRINT_WIDTH*(action.tool==='erase'?2.8:1)
  const points=action.points
  if(action.tool==='glitter'){c.shadowColor=action.color;c.shadowBlur=8}
  c.beginPath();c.moveTo(points[0].x*PRINT_WIDTH,points[0].y*this.paperHeight)
  for(let i=1;i<points.length;i++)c.lineTo(points[i].x*PRINT_WIDTH,points[i].y*this.paperHeight)
  c.stroke();if(points.length===1){c.beginPath();c.arc(points[0].x*PRINT_WIDTH,points[0].y*this.paperHeight,c.lineWidth/2,0,TAU);c.fill()}
  if(action.tool==='glitter'){
   let spacing=0
   for(let i=1;i<points.length;i++){spacing+=Math.hypot((points[i].x-points[i-1].x)*PRINT_WIDTH,(points[i].y-points[i-1].y)*this.paperHeight);if(spacing>24){drawSticker(c,'sparkle',points[i].x*PRINT_WIDTH,points[i].y*this.paperHeight,action.size*PRINT_WIDTH*2.4,'#fff9d9',i*.7);spacing=0}}
  }
  c.restore()
 }
 async download(){
  if(!this.hasPhoto)return
  const blob=await new Promise<Blob|null>(resolve=>this.ctx.canvas.toBlob(resolve,'image/png'));if(!blob)throw new Error('PNG export failed')
  const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=`puri-studio-${new Date().toISOString().replace(/[:.]/g,'-')}.png`;link.click();setTimeout(()=>URL.revokeObjectURL(url),10000)
 }
 retake(){this.hasPhoto=false}
 dispose(){this.photo.width=0;this.ink.width=0;this.archived.width=0}
}
