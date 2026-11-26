import { MAX_ECHOES } from './face-echo-model.ts'
import type { EchoClone, EchoFace, FaceEchoWorld } from './face-echo-model.ts'
import type { VisionFrame } from './vision-runtime.ts'

const TILE=160,COLUMNS=12,ROWS=8,GRID=32,STRIDE=20
const vertex=`#version 300 es
precision highp float;
in vec2 uv;in vec4 rectangle;in vec4 meta;in vec4 eyeA;in vec4 eyeB;in vec4 nose;
uniform vec2 resolution;uniform float time;uniform bool shadow;
out vec2 vUv;flat out vec4 vMeta;flat out vec4 vEyeA;flat out vec4 vEyeB;flat out vec4 vNose;
void main(){
 float age=max(0.,time-meta.x),a=1.-exp(-age/6.);vec2 q=(uv-.5)*2.;
 q.x*=1.+sin(meta.y*31.+time*.43)*.36*a;
 q.y*=1.+cos(meta.y*23.+time*.37)*.38*a;
 q.x+=sin(q.y*3.2+meta.y*19.+time*.6)*.25*a;
 q.y+=sin(q.x*4.1+meta.y*37.-time*.35)*.20*a;
 float twist=meta.z+sin(time*.22+meta.y*18.)*.19*a;
 vec2 p=q*rectangle.zw*.5;
 p=vec2(p.x*cos(twist)-p.y*sin(twist),p.x*sin(twist)+p.y*cos(twist))+rectangle.xy;
 if(shadow)p+=vec2(4.,7.);
 gl_Position=vec4(p.x/resolution.x*2.-1.,1.-p.y/resolution.y*2.,0.,1.);
 vUv=uv;vMeta=meta;vEyeA=eyeA;vEyeB=eyeB;vNose=nose;
}`
const fragment=`#version 300 es
precision highp float;
uniform sampler2D portraits;uniform float time;uniform bool shadow;
in vec2 vUv;flat in vec4 vMeta;flat in vec4 vEyeA;flat in vec4 vEyeB;flat in vec4 vNose;
out vec4 color;
vec4 portrait(vec2 q){
 vec2 cell=vec2(mod(vMeta.w,12.),floor(vMeta.w/12.));
 vec2 bounded=clamp(q,vec2(.0032),vec2(.9968));
 return texture(portraits,(cell+bounded)/vec2(12.,8.));
}
float region(vec2 q,vec4 feature){return 1.-smoothstep(.60,1.,length((q-feature.xy)/feature.zw));}
void main(){
 float age=max(0.,time-vMeta.x),a=1.-exp(-age/6.);
 vec2 q=vUv;q.x+=sin(q.y*10.+vMeta.y*14.)*.017*a;
 vec4 base=portrait(q);if(base.a<.01)discard;
 if(shadow){color=vec4(0.,0.,0.,base.a*.2);return;}
 float swap=smoothstep(1.5,7.5,age)*a;
 vec4 eye=mod(floor(vMeta.y*91.),2.)<1.?vEyeA:vEyeB;
 vec2 fromNose=vNose.xy+(q-eye.xy)/eye.zw*vNose.zw;
 vec2 fromEye=eye.xy+(q-vNose.xy)/vNose.zw*eye.zw;
 vec3 rgb=mix(base.rgb,portrait(fromNose).rgb,region(q,eye)*swap);
 rgb=mix(rgb,portrait(fromEye).rgb,region(q,vNose)*swap);
 color=vec4(rgb,base.a);
}`

export class FaceEchoRenderer {
  private gl:WebGL2RenderingContext
  private canvas:HTMLCanvasElement
  private program:WebGLProgram
  private vao:WebGLVertexArrayObject
  private grid:WebGLBuffer
  private indices:WebGLBuffer
  private instances:WebGLBuffer
  private texture:WebGLTexture
  private uniforms:Record<string,WebGLUniformLocation>={}
  private source=document.createElement('canvas')
  private tile=document.createElement('canvas')
  private values=new Float32Array(MAX_ECHOES*STRIDE)
  private indexCount=0
  private width=1
  private height=1
  constructor(canvas:HTMLCanvasElement){
    this.canvas=canvas
    const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,depth:false,stencil:false,premultipliedAlpha:false})
    if(!gl)throw new Error('Face Echo needs WebGL 2')
    this.gl=gl;this.program=gl.createProgram()!
    for(const [type,code]of[[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]as const){
      const shader=gl.createShader(type)!;gl.shaderSource(shader,code);gl.compileShader(shader)
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader)||'Face Echo shader failed')
      gl.attachShader(this.program,shader);gl.deleteShader(shader)
    }
    gl.linkProgram(this.program)
    if(!gl.getProgramParameter(this.program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(this.program)||'Face Echo linking failed')
    gl.useProgram(this.program)
    for(const name of['resolution','time','shadow','portraits'])this.uniforms[name]=gl.getUniformLocation(this.program,name)!
    this.vao=gl.createVertexArray()!;gl.bindVertexArray(this.vao)
    const points:number[]=[],triangles:number[]=[]
    for(let y=0;y<=GRID;y++)for(let x=0;x<=GRID;x++)points.push(x/GRID,y/GRID)
    for(let y=0;y<GRID;y++)for(let x=0;x<GRID;x++){
      const i=y*(GRID+1)+x;triangles.push(i,i+1,i+GRID+1,i+1,i+GRID+2,i+GRID+1)
    }
    this.grid=gl.createBuffer()!;gl.bindBuffer(gl.ARRAY_BUFFER,this.grid);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(points),gl.STATIC_DRAW)
    const uv=gl.getAttribLocation(this.program,'uv');gl.enableVertexAttribArray(uv);gl.vertexAttribPointer(uv,2,gl.FLOAT,false,8,0)
    this.indices=gl.createBuffer()!;gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.indices);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(triangles),gl.STATIC_DRAW);this.indexCount=triangles.length
    this.instances=gl.createBuffer()!;gl.bindBuffer(gl.ARRAY_BUFFER,this.instances);gl.bufferData(gl.ARRAY_BUFFER,this.values.byteLength,gl.DYNAMIC_DRAW)
    ;['rectangle','meta','eyeA','eyeB','nose'].forEach((name,i)=>{
      const location=gl.getAttribLocation(this.program,name);gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,4,gl.FLOAT,false,STRIDE*4,i*16);gl.vertexAttribDivisor(location,1)
    })
    this.texture=gl.createTexture()!;gl.bindTexture(gl.TEXTURE_2D,this.texture)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,TILE*COLUMNS,TILE*ROWS,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
    gl.uniform1i(this.uniforms.portraits,0);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
    this.tile.width=this.tile.height=TILE
  }
  resize(width:number,height:number){
    this.width=Math.max(1,width);this.height=Math.max(1,height)
    const ratio=Math.min(devicePixelRatio,1.6)
    this.canvas.width=Math.round(this.width*ratio);this.canvas.height=Math.round(this.height*ratio)
    this.gl.viewport(0,0,this.canvas.width,this.canvas.height);this.gl.uniform2f(this.uniforms.resolution,this.width,this.height)
  }
  captureFrame(frame:VisionFrame){
    if(this.source.width!==frame.width||this.source.height!==frame.height){this.source.width=frame.width;this.source.height=frame.height}
    const ctx=this.source.getContext('2d')!
    if('data'in frame)ctx.putImageData(frame,0,0);else ctx.drawImage(frame,0,0)
  }
  capturePortrait(face:EchoFace,clone:EchoClone){
    const ctx=this.tile.getContext('2d')!,points=face.oval
    ctx.clearRect(0,0,TILE,TILE);ctx.save();ctx.beginPath()
    const last=points.at(-1)!,first=points[0];ctx.moveTo((last.x+first.x)*TILE/2,(last.y+first.y)*TILE/2)
    points.forEach((p,i)=>{const next=points[(i+1)%points.length];ctx.quadraticCurveTo(p.x*TILE,p.y*TILE,(p.x+next.x)*TILE/2,(p.y+next.y)*TILE/2)})
    ctx.closePath();ctx.clip();ctx.translate(TILE,0);ctx.scale(-1,1)
    const b=face.bounds
    ctx.drawImage(this.source,b.x*this.source.width,b.y*this.source.height,b.width*this.source.width,b.height*this.source.height,0,0,TILE,TILE)
    ctx.restore()
    const gl=this.gl;gl.bindTexture(gl.TEXTURE_2D,this.texture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)
    gl.texSubImage2D(gl.TEXTURE_2D,0,(clone.slot%COLUMNS)*TILE,Math.floor(clone.slot/COLUMNS)*TILE,gl.RGBA,gl.UNSIGNED_BYTE,this.tile)
  }
  draw(world:FaceEchoWorld){
    const gl=this.gl;gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)
    if(!world.clones.length)return
    const base=Math.min(330,Math.max(190,this.height*.34))
    world.clones.forEach((clone,i)=>{
      const age=world.time-clone.born,travel=1-Math.exp(-Math.max(0,age)*4.8),pop=Math.min(1,.3+Math.max(0,age)*5)
      const x=(clone.origin.x+(clone.x-clone.origin.x)*travel)*this.width,y=(clone.origin.y+(clone.y-clone.origin.y)*travel)*this.height
      const h=base*clone.size*pop,w=h*clone.aspect
      const offset=i*STRIDE
      this.values.set([x,y,w,h,clone.born,clone.seed,clone.angle,clone.slot],offset)
      clone.features.forEach((p,j)=>this.values.set([p.x,p.y,p.rx,p.ry],offset+8+j*4))
    })
    gl.bindBuffer(gl.ARRAY_BUFFER,this.instances);gl.bufferSubData(gl.ARRAY_BUFFER,0,this.values.subarray(0,world.clones.length*STRIDE))
    gl.uniform1f(this.uniforms.time,world.time)
    gl.uniform1i(this.uniforms.shadow,1);gl.drawElementsInstanced(gl.TRIANGLES,this.indexCount,gl.UNSIGNED_SHORT,0,world.clones.length)
    gl.uniform1i(this.uniforms.shadow,0);gl.drawElementsInstanced(gl.TRIANGLES,this.indexCount,gl.UNSIGNED_SHORT,0,world.clones.length)
  }
  dispose(){const gl=this.gl;gl.deleteTexture(this.texture);gl.deleteBuffer(this.grid);gl.deleteBuffer(this.indices);gl.deleteBuffer(this.instances);gl.deleteVertexArray(this.vao);gl.deleteProgram(this.program);this.source.width=0;this.tile.width=0}
}
