import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createAthlete} from './src/athlete.js'
import {makeSnap,snap,tick,throwTo,calls,capture} from './src/drive/engine.js'
import {movement,visualBall} from './src/drive/motion.js'

const actor=createAthlete({pose:'live',number:17})
const head=actor.getObjectByName('Helmet')
const base=head.position.clone()
const ball=new Vector3()
let samples=0
const examples=[]
const turns=[0,0,0]
function pose(s,p){
 const state=movement(s,p,visualBall(s,ball))
 actor.userData.move(state)
 assert(head.position.equals(base))
 assert(Math.abs(head.rotation.y)<=1.131&&Math.abs(head.rotation.z)<=.521)
 return head.quaternion.toArray()
}
for(const concept of calls.keys()){
 const s=makeSnap({concept,scheme:concept%6})
 snap(s)
 while(!s.verdict){
  if(s.time>=.93&&!s.target)throwTo(s,1+concept%5)
  tick(s)
  if(s.step%8===0){
   const f=capture(s)
   for(const p of s.players){
    const q=pose(s,p)
    assert(q.every(Number.isFinite))
    if(s.phase==='flight'&&Math.abs(head.rotation.y)>.23){
     if(p.i===0)turns[0]++
     if(p.i===s.target)turns[1]++
     if(p.i>=15)turns[2]++
    }
    if(samples++%47===0)examples.push([f,p.i,q])
   }
   assert.deepEqual(capture(s),f)
  }
 }
}
for(const [f,i,q] of examples.reverse())assert.deepEqual(pose(f,f.players[i]),q)
assert(turns.every(n=>n>0))
console.log('Verified helmet motion and reverse seeks over',samples,'poses')
