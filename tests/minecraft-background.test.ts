import test from 'node:test'
import assert from 'node:assert/strict'
import { MinecraftBackground } from '../src/minecraft-background.ts'
const width=16,height=12
function frame(color:number[]) { const data=new Uint8ClampedArray(width*height*4);for(let i=0;i<width*height;i++)data.set([...color,255],i*4);return data }
function mask(person:boolean) { const data=new Uint8Array(width*height);if(person)for(let y=2;y<10;y++)for(let x=4;x<12;x++)data[y*width+x]=255;return {width,height,data} }
const center=(pixels:Uint8ClampedArray)=>Array.from(pixels.slice((6*width+8)*4,(6*width+8)*4+4))
test('removal restores previously visible background instead of sampling the person',()=>{
  const bg=new MinecraftBackground()
  bg.update(mask(false),frame([60,110,150]))
  const image=frame([60,110,150]);for(let y=2;y<10;y++)for(let x=4;x<12;x++)image.set([240,80,20,255],(y*width+x)*4)
  assert.deepEqual(center(bg.update(mask(true),image)),[60,110,150,255])
  assert.equal(bg.pixels[3],0,'visible surroundings are not covered')
})
test('unseen background is reconstructed from visible neighbors, never the human color',()=>{
  const bg=new MinecraftBackground(), image=frame([60,110,150])
  for(let y=2;y<10;y++)for(let x=4;x<12;x++)image.set([240,80,20,255],(y*width+x)*4)
  assert.deepEqual(center(bg.update(mask(true),image)),[60,110,150,255])
})
test('background updates keep new scenery, and dimensions/reset cannot reuse another camera plate',()=>{
  const bg=new MinecraftBackground();bg.update(mask(false),frame([60,110,150]));bg.update(mask(false),frame([20,50,80]))
  assert.deepEqual(center(bg.update(mask(true),frame([240,80,20]))),[20,50,80,255])
  bg.clear();assert.equal(bg.width,0);assert.equal(bg.pixels.length,0)
  assert.throws(()=>bg.update(mask(true),new Uint8ClampedArray(3)))
})
