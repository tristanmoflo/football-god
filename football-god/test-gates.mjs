import assert from 'node:assert/strict'
import {makeSnap,snap,tick,capture} from './src/drive/engine.js'
import {atMesh,readFront,laneInput} from './src/drive/laneRead.js'
import {shells} from './src/drive/defense.js'

// Measure the runner against the actual blockers as he crosses the
// front, not against the landmarks they occupied at the exchange.
for(const legacyEdge of [true,false]){
let attempts=0,crossed=0,inside=0,clearance=Infinity
for(const concept of [3,8,9,11])for(const scheme of shells.keys())for(let seed=1;seed<=20;seed++){
 const origin=makeSnap({legacyEdge,seed,concept,scheme,spot:41,down:3,distance:4})
 snap(origin)
 while(!atMesh(origin)&&!origin.verdict)tick(origin)
 const read=readFront(origin)
 assert.equal(read.version,2)
 for(const gate of read.gates){
  attempts++
  const s=capture(origin),p=s.players[5]
  let measured=false
  while(!s.verdict){
   tick(s,laneInput(s,gate))
   if(s.contact||s.verdict){measured=true;continue}
   for(const blocker of s.players.slice(6,11)){
    clearance=Math.min(clearance,Math.hypot(p.x-blocker.x,p.z-blocker.z))
   }
   if(measured||p.x<gate.x)continue
   crossed++
   const a=s.players[gate.left],b=s.players[gate.right]
   if(a&&b?(p.z-a.z)*(p.z-b.z)<=0:a?p.z>a.z:p.z<b.z)inside++
   measured=true
  }
 }
}
console.log('Moving gaps',{attempts,crossed,inside,clearance})
assert.equal(attempts,4*shells.length*20*3)
// The guide never moves through an arriving defender to fulfill the
// choice. Keep the prior configuration under test alongside the new one.
assert.equal(crossed,legacyEdge?892:920)
assert.equal(inside,crossed)
assert(clearance>.75)
}
