import { INNER_UPPER, INNER_LOWER } from './grillz-model.ts'
import type { Landmark, Point } from './magic-world.ts'

export function insideMouth(x: number,y: number,polygon:Point[]) {
  let inside=false
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
    const a=polygon[i],b=polygon[j]
    if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)inside=!inside
  }
  return inside
}
/** Bright neutral clusters inside the inner lips; skin, lips and the background
 * are excluded. This is a visual trigger, not a dental classifier. */
export function teethScore(pixels: Uint8ClampedArray,width:number,height:number,polygon:Point[]):number {
  let sampled=0,bright=0,min=255,max=0
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    if(!insideMouth(x+.5,y+.5,polygon))continue
    sampled++
    const i=(y*width+x)*4,r=pixels[i],g=pixels[i+1],b=pixels[i+2]
    const luminance=.2126*r+.7152*g+.0722*b
    min=Math.min(min,luminance);max=Math.max(max,luminance)
    if(luminance>125&&Math.min(r,g,b)>75&&Math.max(r,g,b)-Math.min(r,g,b)<88&&g>r*.65)bright++
  }
  return sampled>=8&&max-min>22?bright/sampled:0
}

export function detectTeeth(face: Landmark[] | null,frame: ImageBitmap | ImageData,canvas: OffscreenCanvas | HTMLCanvasElement):number {
  if(!face||face.length<416)return 0
  const polygon=[...INNER_UPPER,...[...INNER_LOWER].reverse()].map(i=>face[i])
  const minX=Math.max(0,Math.floor(Math.min(...polygon.map(p=>p.x))*frame.width)),minY=Math.max(0,Math.floor(Math.min(...polygon.map(p=>p.y))*frame.height))
  const maxX=Math.min(frame.width,Math.ceil(Math.max(...polygon.map(p=>p.x))*frame.width)),maxY=Math.min(frame.height,Math.ceil(Math.max(...polygon.map(p=>p.y))*frame.height))
  if(maxX-minX<3||maxY-minY<2)return 0
  canvas.width=maxX-minX;canvas.height=maxY-minY
  const ctx=canvas.getContext('2d',{willReadFrequently:true}) as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
  if('data'in frame)ctx.putImageData(frame,-minX,-minY);else ctx.drawImage(frame,minX,minY,maxX-minX,maxY-minY,0,0,maxX-minX,maxY-minY)
  const image=ctx.getImageData(0,0,maxX-minX,maxY-minY)
  return teethScore(image.data,image.width,image.height,polygon.map(p=>({x:p.x*frame.width-minX,y:p.y*frame.height-minY})))
}
