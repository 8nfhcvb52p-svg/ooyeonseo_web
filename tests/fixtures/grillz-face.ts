import { INNER_UPPER, INNER_LOWER } from '../../src/grillz-model.ts'
import type { Landmark } from '../../src/magic-world.ts'
export function grillzFace(open = .3, cx = .5, cy = .61, angle = 0): Landmark[] {
  const face=Array.from({length:478},()=>({x:cx,y:cy,z:0})),width=.15,gap=open*width*1280/720
  const transform=(x:number,y:number)=>({x:cx+x*Math.cos(angle)-y*720/1280*Math.sin(angle),y:cy+x*1280/720*Math.sin(angle)+y*Math.cos(angle),z:0})
  INNER_UPPER.forEach((index,i)=>{const u=i/(INNER_UPPER.length-1)*2-1;face[index]=transform(u*width*.44,-gap*.5*Math.sqrt(Math.max(0,1-u*u)))})
  INNER_LOWER.forEach((index,i)=>{const u=i/(INNER_LOWER.length-1)*2-1;face[index]=transform(u*width*.44,gap*.5*Math.sqrt(Math.max(0,1-u*u)))})
  face[61]=transform(-width*.5,0);face[291]=transform(width*.5,0)
  return face
}
