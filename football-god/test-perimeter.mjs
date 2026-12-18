import {makeSnap,snap,tick,capture} from './src/drive/engine.js'
import {atMesh,lessonRun,readFront,laneInput} from './src/drive/laneRead.js'
import {shells} from './src/drive/defense.js'
import assert from 'node:assert/strict'
import {engagement} from './src/drive/battle.js'
import {movement} from './src/drive/motion.js'

for(const legacyEdge of [true,false]){
let ties=0,any=0,all=0,hit=0,count=0,downs=0,lo=Infinity
for(const concept of [3,8,9,11])for(const scheme of shells.keys())for(let seed=1;seed<=10;seed++){
 const s=makeSnap({...lessonRun,concept,scheme,seed,legacyEdge})
 snap(s)
 while(!atMesh(s)&&!s.verdict){
  tick(s)
  check(s)
 }
 for(const gate of readFront(s).gates){
  const copy=capture(s)
  while(!copy.verdict){
   tick(copy,laneInput(copy,gate))
   check(copy)
  }
  const v=copy.verdict
  count++
  downs+=Number(!!v.first)
 }
}
function check(s){
 if(s.verdict||s.contact)return
 for(let i=1;i<=4;i++){
  const p=s.players[i],hit=engagement(s,p)
  if(hit?.score>=.45){
   assert(movement(s,p,s.ball).post?.hand)
   ties++
  }
 }
 for(let i=1;i<=4;i++)for(let j=11;j<22;j++){
  const a=s.players[i],b=s.players[j]
  const d=Math.hypot(a.x-b.x,a.z-b.z)
  if(d<.58){
   any++
   if(s.phase==='exchange'||s.phase==='snap')hit++
  }
  lo=Math.min(lo,d)
 }
 all++
}
console.log('Perimeter',{legacyEdge,any,all,hit,count,downs,lo,ties})
assert.equal(count,720)
if(legacyEdge){
 assert.equal(ties,0)
 assert(any>14000&&lo<.01)
}else{
 assert(ties>5000)
 assert.equal(any,0)
 assert(lo>.8)
}
}
