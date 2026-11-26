import type { GrillzModel } from './grillz-model.ts'
import { drawGrillz } from './grillz-art.ts'

const vertex=`#version 300 es
in vec2 position;out vec2 uv;void main(){uv=position*.5+.5;gl_Position=vec4(position,0.,1.);}`
const fragment=`#version 300 es
precision highp float;
uniform sampler2D cameraImage;
uniform vec2 resolution;uniform vec2 cover;uniform vec2 mouth;uniform vec2 radius;
uniform vec2 rotation;uniform float gain;uniform bool ready;
in vec2 uv;out vec4 color;
void main(){
 vec2 p=vec2(uv.x,1.-uv.y)*resolution;
 if(gain>1.001){
  vec2 d=p-mouth;
  vec2 local=vec2(d.x*rotation.x+d.y*rotation.y,-d.x*rotation.y+d.y*rotation.x);
  vec2 q=local/radius;float target=length(q),r=target;
  for(int i=0;i<9;i++){
   float a=(gain-1.)*exp(-r*r);
   float derivative=max(.25,1.+a*(1.-2.*r*r));
   r=max(0.,r-(r*(1.+a)-target)/derivative);
  }
  local*=target>.00001?r/target:1.;
  p=mouth+vec2(local.x*rotation.x-local.y*rotation.y,local.x*rotation.y+local.y*rotation.x);
 }
 if(ready){
  vec2 source=(p/resolution-.5)*cover+.5;
  source=vec2(1.)-source;
  color=vec4(texture(cameraImage,clamp(source,.001,.999)).rgb,1.);
 }else{
  vec2 q=uv-.5;float glow=exp(-dot(q*vec2(1.,1.5),q*vec2(1.,1.5))*5.);
  color=vec4(mix(vec3(.035,.04,.045),vec3(.16,.14,.10),glow*.7),1.);
 }
}`

export class GrillzRenderer {
  private gl:WebGL2RenderingContext
  private program:WebGLProgram
  private vao:WebGLVertexArrayObject
  private buffer:WebGLBuffer
  private texture:WebGLTexture
  private uniforms:Record<string,WebGLUniformLocation>={}
  private ctx:CanvasRenderingContext2D
  private canvas:HTMLCanvasElement
  private video:HTMLVideoElement
  private width=1
  private height=1
  private videoTime=-1
  private videoSize=''
  constructor(canvas:HTMLCanvasElement,overlay:HTMLCanvasElement,video:HTMLVideoElement){
    this.canvas=canvas;this.video=video;this.ctx=overlay.getContext('2d')!
    const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false})
    if(!gl)throw new Error('WebGL 2 unavailable')
    this.gl=gl;this.program=gl.createProgram()!
    for(const [type,source]of[[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]as const){
      const shader=gl.createShader(type)!;gl.shaderSource(shader,source);gl.compileShader(shader)
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader)||'Grillz shader failed')
      gl.attachShader(this.program,shader);gl.deleteShader(shader)
    }
    gl.linkProgram(this.program)
    if(!gl.getProgramParameter(this.program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(this.program)||'Grillz linking failed')
    gl.useProgram(this.program)
    for(const name of['cameraImage','resolution','cover','mouth','radius','rotation','gain','ready'])this.uniforms[name]=gl.getUniformLocation(this.program,name)!
    this.vao=gl.createVertexArray()!;this.buffer=gl.createBuffer()!
    gl.bindVertexArray(this.vao);gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer)
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW)
    const location=gl.getAttribLocation(this.program,'position');gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,2,gl.FLOAT,false,0,0)
    this.texture=gl.createTexture()!;gl.bindTexture(gl.TEXTURE_2D,this.texture)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]))
    gl.uniform1i(this.uniforms.cameraImage,0)
  }
  resize(width:number,height:number){
    this.width=Math.max(1,width);this.height=Math.max(1,height)
    const ratio=Math.min(devicePixelRatio,1.75)
    for(const c of[this.canvas,this.ctx.canvas]){c.width=Math.round(this.width*ratio);c.height=Math.round(this.height*ratio)}
    this.gl.viewport(0,0,this.canvas.width,this.canvas.height);this.gl.uniform2f(this.uniforms.resolution,this.width,this.height)
    this.ctx.setTransform(ratio,0,0,ratio,0,0)
  }
  draw(model:GrillzModel,now:number,ready:boolean){
    const gl=this.gl,video=this.video,pose=model.pose
    if(ready&&video.readyState>=2&&video.currentTime!==this.videoTime){
      gl.bindTexture(gl.TEXTURE_2D,this.texture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true)
      const size=`${video.videoWidth}x${video.videoHeight}`
      if(size!==this.videoSize){gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,video);this.videoSize=size}
      else gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,video)
      this.videoTime=video.currentTime
    }
    const aspect=(this.width/this.height)/((video.videoWidth||1280)/(video.videoHeight||720))
    gl.uniform2f(this.uniforms.cover,Math.min(1,aspect),Math.min(1,1/aspect))
    gl.uniform2f(this.uniforms.mouth,pose?.center.x??0,pose?.center.y??0)
    gl.uniform2f(this.uniforms.radius,Math.max(1,(pose?.width??1)*.95),Math.max(1,(pose?.width??1)*.72))
    gl.uniform2f(this.uniforms.rotation,Math.cos(pose?.angle??0),Math.sin(pose?.angle??0))
    gl.uniform1f(this.uniforms.gain,pose?model.scale:1);gl.uniform1i(this.uniforms.ready,Number(ready&&video.readyState>=2))
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
    this.ctx.clearRect(0,0,this.width,this.height)
    if(ready&&pose&&model.visible)drawGrillz(this.ctx,pose,model.selected,model.scale,model.amount,now)
  }
  reset(){this.videoTime=-1}
  dispose(){this.gl.deleteTexture(this.texture);this.gl.deleteBuffer(this.buffer);this.gl.deleteVertexArray(this.vao);this.gl.deleteProgram(this.program)}
}
