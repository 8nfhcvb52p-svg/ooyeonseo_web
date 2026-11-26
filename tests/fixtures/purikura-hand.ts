import type { Landmark } from '../../src/magic-world.ts'
export function puriFace():Landmark[]{
 const face=Array.from({length:478},()=>({x:.5,y:.42,z:0}))
 face[10]={x:.5,y:.16,z:0};face[152]={x:.5,y:.72,z:0};face[234]={x:.32,y:.42,z:0};face[454]={x:.68,y:.42,z:0};face[1]={x:.5,y:.46,z:0};return face
}
export function puriHand(kind:'open'|'v'|'fist',cx=.5,cy=.65):Landmark[]{
 const aspect=1280/720,hand=Array.from({length:21},()=>({x:cx,y:cy,z:0})),put=(i:number,x:number,y:number)=>{hand[i]={x:cx+x/aspect,y:cy+y,z:0}}
 put(0,0,.105);put(1,-.065,.07);put(2,-.10,.035);put(3,-.12,0);put(4,-.15,-.035)
 for(let f=0;f<4;f++){
  const i=5+f*4,x=(f-1.5)*.047,y=f===1?-.015:0,extended=kind==='open'||(kind==='v'&&f<2)
  put(i,x,y);put(i+1,x,y-.06)
  if(extended){const spread=kind==='v'?(f===0?-.035:.045):(f-1.5)*.014;put(i+2,x+spread*.5,y-.12);put(i+3,x+spread,y-.18)}
  else{put(i+2,x,y-.025);put(i+3,x,y+.035)}
 }
 return hand
}
export function puriPoseHands(kind:'flower'|'v'|'chin'|'none'):Landmark[][]{
 return kind==='flower'?[puriHand('open',.37,.75),puriHand('open',.63,.75)]:kind==='v'?[puriHand('v',.68,.52)]:kind==='chin'?[puriHand('fist',.5,.75)]:[]
}
export function puriPinch(x=.5,y=.5,pinch=false):Landmark[]{
 const hand=puriHand('open',x,y+.06),gap=pinch?.013:.12
 hand[4]={x:x-gap/2,y,z:0};hand[8]={x:x+gap/2,y,z:0};return hand
}
