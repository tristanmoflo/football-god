import assert from 'node:assert/strict'
import {pairLabels} from './src/pairLabels.js'
let n=0
for(const [w,h] of [[298,278],[536,240],[532,290],[838,480]]){
 for(let x=0;x<=w;x+=13)for(let x2=0;x2<=w;x2+=11){
  for(const [y,y2] of [[0,0],[1,40],[52,110],[h-10,h],[h/2,h/2],[h/2+21,h/2]]){
   const [a,b]=pairLabels([{x,y,w:127},{x:x2,y:y2,w:116}],w,h)
   assert(Math.abs(a.x-b.x)>=a.half+b.half+7.999||Math.abs(a.y-b.y)>=29)
   for(const p of [a,b]){
    assert(p.x-p.half>=5.99&&p.x+p.half<=w-5.99)
    assert(p.y>=72&&p.y<=h-31)
   }
   n++
  }
 }
}
console.log('Verified both shared labels stay visible in',n,'projected layouts')
