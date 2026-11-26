import { FACE_OVAL } from '../../src/rubber-face-model.ts'
import type { Landmark } from '../../src/magic-world.ts'
export function echoLandmarks(yaw=0,cx=.5,cy=.5,scale=1,roll=0):Landmark[]{
  const face=Array.from({length:478},()=>({x:cx,y:cy,z:0}))
  const put=(x:number,y:number)=>({x:cx+((x-.5)*Math.cos(roll)-(y-.5)*720/1280*Math.sin(roll))*scale,y:cy+((x-.5)*1280/720*Math.sin(roll)+(y-.5)*Math.cos(roll))*scale,z:0})
  FACE_OVAL.forEach((index,i)=>{const angle=i/FACE_OVAL.length*Math.PI*2;face[index]=put(.5+Math.sin(angle)*.20,.5-Math.cos(angle)*.34)})
  face[234]=put(.3,.5);face[454]=put(.7,.5)
  face[33]=put(.405,.405);face[133]=put(.465,.405);face[263]=put(.595,.405);face[362]=put(.535,.405)
  face[1]=put(.5+yaw*.4,.51)
  return face
}
