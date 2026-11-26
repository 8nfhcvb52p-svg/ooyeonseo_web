import { VisionSession } from './vision-session.ts'
import { VideoFrameCapture, closeVisionFrame, visionTransfers } from './video-frame.ts'
import { PinchTracker } from './magic-world.ts'
import type { Landmark, Point } from './magic-world.ts'
import { PurikuraDocument, PoseShutter, recognizePhotoPose, validHand, POSE_NAMES, handScreenPoint, STICKER_COLORS } from './purikura-model.ts'
import type { DrawTool, Sticker } from './purikura-model.ts'
import { PurikuraRenderer } from './purikura-renderer.ts'
export type PuriState='idle'|'loading'|'running'|'error'
export type PuriPick={kind:'pen';tool:'pen'|'glitter'|'erase';color:string}|{kind:'sticker';sticker:Sticker}|{kind:'action';action:'undo'|'redo'|'retake'|'save'}
export interface PuriView {
 state(state:PuriState,message:string):void
 update(experience:PurikuraExperience):void
 cursor(point:Point|null,drawing:boolean,item:PuriPick|null):void
 hit(point:Point):PuriPick|null
}
export class PurikuraExperience {
 readonly document:PurikuraDocument
 readonly shutter=new PoseShutter()
 phase:'camera'|'editing'='camera'
 faceVisible=false
 handVisible=false
 private state:PuriState='idle'
 private renderer:PurikuraRenderer
 private stream?:MediaStream
 private worker?:VisionSession
 private ready=false
 private inFlight=false
 private capture=new VideoFrameCapture()
 private tracker=new PinchTracker()
 private session=0
 private timer=0
 private animation=0
 private lastSent=0
 private lastVideoTime=-1
 private lastUpdate=0
 private handAt=-Infinity
 private dirty=true
 private paintedRevision=-1
 private disposed=false
 private listeners=new AbortController()
 private pointer:number|null=null
 private airPoint:Point|null=null
 private airId:number|null=null
 private airDown=false
 private requireRelease=true
 private drag:PuriPick|null=null
 private video:HTMLVideoElement
 private canvas:HTMLCanvasElement
 private view:PuriView
 constructor(video:HTMLVideoElement,canvas:HTMLCanvasElement,view:PuriView){
  this.video=video;this.canvas=canvas;this.view=view
  this.renderer=new PurikuraRenderer(canvas);video.muted=true;video.playsInline=true
  this.document=new PurikuraDocument(action=>this.renderer.archive(action),()=>this.renderer.clearArchive())
  const signal=this.listeners.signal
  canvas.addEventListener('pointerdown',event=>{
   if(this.phase!=='editing'||this.pointer!==null)return
   event.preventDefault();this.cancelAir();this.requireRelease=true;this.pointer=event.pointerId;canvas.setPointerCapture(event.pointerId)
   const point=this.screenPoint(event);this.startDrag(null,point)
  },{signal})
  window.addEventListener('pointermove',event=>{
   if(this.pointer!==event.pointerId)return
   this.moveDrag(this.screenPoint(event))
  },{signal})
  window.addEventListener('pointerup',event=>{
   if(this.pointer!==event.pointerId)return
   this.finishDrag(this.screenPoint(event));this.pointer=null;this.view.cursor(null,false,null);this.view.update(this)
  },{signal})
  window.addEventListener('pointercancel',event=>{if(this.pointer===event.pointerId){this.cancelAir();this.pointer=null;this.view.cursor(null,false,null)}},{signal})
  document.addEventListener('visibilitychange',()=>{
   if(document.hidden){cancelAnimationFrame(this.animation);if(this.state==='loading'||this.state==='running')this.stop('화면을 떠나 카메라를 껐어요. 사진은 계속 꾸밀 수 있어요.')}
   else if(!this.disposed)this.animation=requestAnimationFrame(this.animate)
  },{signal})
  this.animation=requestAnimationFrame(this.animate)
 }
 get cameraState(){return this.state}
 get paperAspect(){return this.renderer.width/this.renderer.height}
 private screenPoint(event:PointerEvent){return{x:event.clientX/window.innerWidth,y:event.clientY/window.innerHeight}}
 private photoPoint(point:Point){
  const rect=this.canvas.getBoundingClientRect(),p={x:(point.x*window.innerWidth-rect.left)/rect.width,y:(point.y*window.innerHeight-rect.top)/rect.height}
  return p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1?p:null
 }
 private currentPen():PuriPick{return this.document.tool==='sticker'?{kind:'sticker',sticker:this.document.sticker}:{kind:'pen',tool:this.document.tool,color:this.document.color}}
 beginDockDrag(item:PuriPick,event:PointerEvent){
  if(this.phase!=='editing'||this.pointer!==null||item.kind==='action')return
  event.preventDefault();this.cancelAir();this.requireRelease=true;this.pointer=event.pointerId
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  this.startDrag(item,this.screenPoint(event))
 }
 private select(item:PuriPick){
  if(item.kind==='pen'){this.document.tool=item.tool;this.document.color=item.color}
  if(item.kind==='sticker'){this.document.tool='sticker';this.document.sticker=item.sticker;this.document.color=STICKER_COLORS[item.sticker]}
 }
 private startDrag(item:PuriPick|null,point:Point){
  this.document.end()
  if(item?.kind==='action'){
   this.requireRelease=true
   if(item.action==='undo')this.undo();else if(item.action==='redo')this.redo();else if(item.action==='retake')this.retake();else void this.download()
   this.drag=null;return
  }
  this.drag=item??(this.photoPoint(point)?this.currentPen():null)
  if(this.drag)this.select(this.drag)
  this.moveDrag(point);this.view.update(this)
 }
 private moveDrag(point:Point){
  const photo=this.photoPoint(point)
  if(this.drag?.kind==='pen'){
   if(photo){if(this.document.current)this.document.move(photo);else this.document.begin(photo)}
   else this.document.end()
  }
  this.view.cursor(point,!!this.drag,this.drag??this.currentPen())
 }
 private finishDrag(point:Point){
  const photo=this.photoPoint(point)
  if(this.drag?.kind==='sticker'&&photo){this.select(this.drag);this.document.begin(photo);this.document.end()}
  this.document.end();this.drag=null
 }

 async toggle(){
  if(this.disposed)return
  if(this.state==='running'||this.state==='loading'){this.stop();return}
  const session=++this.session;this.setState('loading','카메라 사용을 허용해 주세요.')
  try{
   if(!window.isSecureContext)throw new Error('secure-context')
   if(!navigator.mediaDevices?.getUserMedia)throw new Error('camera-unsupported')
   const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30,max:30}}})
   if(session!==this.session||this.disposed){stream.getTracks().forEach(t=>t.stop());return}
   this.stream=stream;this.video.srcObject=stream
   stream.getVideoTracks().forEach(track=>track.addEventListener('ended',()=>{if(session===this.session)this.fail('카메라 연결이 끊겼어요. 다시 켜서 이어갈 수 있어요.')},{once:true,signal:this.listeners.signal}))
   await this.video.play();if(session!==this.session||this.disposed)return
   this.worker=new VisionSession('magic',()=>new Worker(new URL('./purikura-vision-worker.ts',import.meta.url),{type:'module'}))
   this.worker.onmessage=event=>{
    if(session!==this.session||this.disposed)return
    const result=event.data
    if(result.type==='ready'){clearTimeout(this.timer);this.ready=true;this.setState('running',this.phase==='camera'?'꽃받침 · 브이 · 턱에 주먹 포즈를 3초 유지해 주세요.':'아래 도구를 엄지·검지로 집어 사진으로 옮겨보세요.')}
    else if(result.type==='progress')this.setState('loading',result.message)
    else if(result.type==='result'){this.inFlight=false;this.receive(result.face,result.hands??[])}
    else if(result.type==='error'){console.error('Purikura vision:',result.message);this.fail('손과 얼굴 인식을 준비하지 못했어요. 다시 시작해 주세요.')}
   }
   this.worker.onerror=event=>{event.preventDefault();if(session===this.session)this.fail('인식 기능을 불러오지 못했어요. 다시 시작해 주세요.')}
   this.worker.postMessage({type:'init',assetBase:new URL(import.meta.env.BASE_URL+'mediapipe/',location.href).href})
   this.timer=window.setTimeout(()=>{if(session===this.session)this.fail('인식 준비가 지연되고 있어요. 다시 시작해 주세요.')},60000)
  }catch(error){
   if(session!==this.session||this.disposed)return
   const name=error instanceof Error?error.name:'',message=error instanceof Error?error.message:''
   this.fail(name==='NotAllowedError'?'카메라 권한이 필요해요. 주소창에서 허용한 뒤 다시 켜 주세요.':name==='NotFoundError'?'카메라를 찾지 못했어요. 연결한 뒤 다시 켜 주세요.':name==='NotReadableError'?'카메라를 다른 앱에서 사용 중인지 확인해 주세요.':message==='secure-context'?'카메라는 HTTPS 또는 localhost에서 사용할 수 있어요.':message==='camera-unsupported'?'카메라를 지원하는 최신 브라우저로 열어 주세요.':'카메라를 시작하지 못했어요. 연결과 권한을 확인해 주세요.')
  }
 }
 private receive(face:Landmark[]|null,hands:Landmark[][]){
  const now=performance.now()/1000,aspect=this.video.videoWidth/this.video.videoHeight,valid=hands.filter(validHand)
  this.faceVisible=!!face&&face.length>=455
  if(this.phase==='camera')this.shutter.update(recognizePhotoPose(face,valid,aspect),now)
  // Map the hand over the entire viewport, so the dock and photo share one reachable space.
  const project=handScreenPoint
  const tracked=this.tracker.update(valid,project,1/aspect)
  this.handVisible=tracked.length>0;this.handAt=now
  if(this.phase!=='editing'){this.view.cursor(null,false,null);return}
  if(this.pointer!==null)return
  const hand=tracked.find(h=>h.id===this.airId)??tracked[0]
  if(!hand){this.cancelAir();this.airId=null;this.requireRelease=true;this.airPoint=null;this.view.cursor(null,false,null);return}
  if(this.airId!==hand.id){this.cancelAir();this.airPoint=null;this.requireRelease=true;this.airId=hand.id}
  const next={x:hand.x,y:hand.y},inside=next.x>=0&&next.x<=1&&next.y>=0&&next.y<=1
  if(!inside){this.cancelAir();this.requireRelease=true;this.airPoint=null;this.view.cursor(null,false,null);return}
  if(this.airPoint&&Math.hypot(next.x-this.airPoint.x,next.y-this.airPoint.y)>.24){this.cancelAir();this.requireRelease=true;this.airPoint=null}
  this.airPoint=this.airPoint?{x:this.airPoint.x+(next.x-this.airPoint.x)*.8,y:this.airPoint.y+(next.y-this.airPoint.y)*.8}:next
  if(!hand.pinch){
   if(this.airDown)this.finishDrag(this.airPoint)
   this.airDown=false;this.requireRelease=false
  }else if(!this.requireRelease){
   if(!this.airDown){this.airDown=true;const pick=this.view.hit(this.airPoint);this.startDrag(pick,this.airPoint)}
   else this.moveDrag(this.airPoint)
  }
  this.view.cursor(this.airPoint,!!this.drag,this.drag??this.currentPen())
 }
 private cancelAir(){this.document.end();this.airDown=false;this.drag=null}
 private async sendFrame(now:number){
  const worker=this.worker,session=this.session;if(!worker)return
  this.inFlight=true;this.lastSent=now;this.lastVideoTime=this.video.currentTime
  try{const frame=await this.capture.capture(this.video);if(session!==this.session||this.disposed){closeVisionFrame(frame);return}worker.postMessage({type:'frame',frame,timestamp:now},visionTransfers(frame))}
  catch{if(session===this.session)this.fail('카메라 영상을 읽지 못했어요. 다시 켜 주세요.')}
 }
 private animate=(now:number)=>{
  if(this.disposed||document.hidden)return
  this.animation=requestAnimationFrame(this.animate)
  if(this.inFlight&&now-this.lastSent>10000)this.fail('인식이 응답하지 않아요. 카메라를 다시 켜 주세요.')
  if(this.ready&&!this.inFlight&&this.video.readyState>=2&&this.video.currentTime!==this.lastVideoTime&&now-this.lastSent>=1000/24)void this.sendFrame(now)
  if(this.phase==='camera'&&this.ready){const pose=this.shutter.tick(now/1000);if(pose)this.takePhoto(POSE_NAMES[pose])}
  if(now/1000-this.handAt>.5){
   this.handVisible=false
   if(this.pointer===null){this.cancelAir();this.requireRelease=true;this.airPoint=null;this.view.cursor(null,false,null)}
  }
  if(this.phase==='editing'&&(this.dirty||this.document.revision!==this.paintedRevision)){
   this.renderer.draw(this.document,this.video,this.state==='loading'||this.state==='running');this.paintedRevision=this.document.revision;this.dirty=false
  }
  if(now-this.lastUpdate>100){this.lastUpdate=now;this.view.update(this)}
 }
 takePhoto(pose='직접 촬영'){
  const view=this.video.getBoundingClientRect()
  if(this.phase!=='camera'||this.state!=='running'||!view.width||!view.height||!this.renderer.capture(this.video,view.width/view.height))return
  this.phase='editing';this.shutter.reset();this.requireRelease=true;this.cancelAir();this.document.tool='pen';this.dirty=true
  this.setState('running',`${pose} 촬영 완료! 아래 펜이나 스티커를 손으로 집어 사진으로 옮겨보세요.`);this.view.update(this)
 }
 retake(){
  this.cancelAir();this.document.clear();this.renderer.retake();this.phase='camera';this.shutter.reset();this.requireRelease=true;this.dirty=true;this.view.cursor(null,false,null)
  this.setState(this.state,this.state==='running'?'다시 포즈를 취해 주세요.':'카메라를 켜고 다시 촬영해 주세요.');this.view.update(this)
 }
 private changeTool(){this.cancelAir();this.document.end();this.requireRelease=true}
 tool(tool:DrawTool){this.changeTool();this.document.tool=tool;this.view.update(this)}
 color(color:string){this.changeTool();this.document.color=color;this.view.update(this)}
 size(size:number){this.changeTool();this.document.size=Math.max(.004,Math.min(.032,size));this.view.update(this)}
 sticker(sticker:Sticker){this.changeTool();this.document.sticker=sticker;this.document.tool='sticker';this.view.update(this)}
 frame(frame:PurikuraDocument['frame']){this.document.setFrame(frame);this.view.update(this)}
 undo(){this.changeTool();this.document.undo();this.view.update(this)}
 redo(){this.changeTool();this.document.redo();this.view.update(this)}
 clear(){this.changeTool();this.document.clear();this.view.update(this)}
 async download(){
  this.changeTool();this.renderer.draw(this.document,this.video,false)
  try{await this.renderer.download()}catch{this.setState(this.state,'사진을 저장하지 못했어요. 다시 눌러 주세요.')}
 }
 stop(message='카메라를 껐어요. 촬영한 사진은 마우스·터치로 계속 꾸밀 수 있어요.'){
  ++this.session;clearTimeout(this.timer);this.worker?.terminate();this.worker=undefined;this.ready=false;this.inFlight=false;this.lastVideoTime=-1
  this.stream?.getTracks().forEach(t=>t.stop());this.stream=undefined;this.video.pause();this.video.srcObject=null
  this.cancelAir();this.document.end();this.pointer=null;this.tracker.clear();this.shutter.reset();this.faceVisible=this.handVisible=false;this.airId=null;this.airPoint=null;this.requireRelease=true;this.dirty=true;this.view.cursor(null,false,null)
  this.setState('idle',message);this.view.update(this)
 }
 private setState(state:PuriState,message:string){this.state=state;this.view.state(state,message)}
 private fail(message:string){this.stop();this.setState('error',message)}
 dispose(){this.disposed=true;this.stop();cancelAnimationFrame(this.animation);this.listeners.abort();this.renderer.dispose()}
}
