import assert from 'node:assert/strict'
import {makeSnap,snap,tick,capture} from './src/drive/engine.js'
import {atMesh,readFront,laneInput} from './src/drive/laneRead.js'
import {reconstruct,encodeSnap,recordControl} from './src/drive/recording.js'

const overlap=[0,0],quarterback=[0,0],min=[Infinity,Infinity]
let clips=0,snaps=0
for(const legacyGaps of [true,false]){
 const key=Number(legacyGaps)
 for(const concept of [3,8,9,11])for(let seed=1;seed<=40;seed++)for(const lane of [null,0,1,2]){
  const s=makeSnap({legacyGaps,concept,seed,spot:41,down:3,distance:4})
  snap(s)
  const keep=legacyGaps&&seed===2
  const g={s,record:[capture(s)],actual:[capture(s)],controls:[]}
  let gate
  while(!s.verdict){
   // Compare both contact models against the same original, fixed target.
   if(atMesh(s)&&lane!==null)gate=readFront(s,1).gates[lane]
   const input=laneInput(s,gate)
   if(keep)recordControl(g,input)
   const prev={...s.players[5]}
   tick(s,input)
   if(keep){g.actual.push(capture(s));g.record=g.actual}
   if(s.phase!=='carry'||s.contact)continue
   const r=s.players[5]
   const gap=p=>Math.hypot(p.x-r.x,p.z-r.z)
   const spacing=Math.min(...s.players.slice(6,11).map(gap))
   if(spacing<.62)overlap[key]++
   if(gap(s.players[0])<.62)quarterback[key]++
   min[key]=Math.min(min[key],spacing)
   assert(Math.hypot(r.x-prev.x,r.z-prev.z)<.135)
   if(r.squeeze)assert(r.squeeze<=1&&Math.abs(r.squeezeSide)<=1)
  }
  if(keep){
   const clip=encodeSnap(g,'Practice')
   assert.equal(clip.cfg.finish,2)
   const restored=reconstruct(clip)
   assert(restored?.s.legacyGaps&&!restored.s.classicWrap)
   assert.deepEqual(restored.s.verdict,s.verdict)
   clips++
  }
  if(!legacyGaps)snaps++
 }
}
assert(min[0]>.75&&min[1]<.2)
assert(overlap[0]===0&&overlap[1]>500)
assert(quarterback[0]===0&&quarterback[1]>50)
console.log('Runner clearance',{snaps,overlap,quarterback,min,clips})
