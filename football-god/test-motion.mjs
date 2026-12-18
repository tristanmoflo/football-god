import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {movement,visualBall} from './src/drive/motion.js'
import {createAthlete} from './src/athlete.js'
import {makeSnap,snap,tick,throwTo,capture} from './src/drive/engine.js'

const actor=createAthlete({pose:'live',number:12,seed:7})
const point=new Vector3()
const wrists=actor.getObjectsByProperty('name','Glove')
const palm=new Vector3(.31,-.145,-.04)
const scores={}
const records=[]
function check(s,i){
 const p=s.players[i]
 const ball=visualBall(s,point)
 const m=movement(s,p,ball)
 actor.position.set(p.x,0,p.z);actor.rotation.y=p.heading
 actor.userData.move(m)
 actor.updateMatrixWorld(true)
 const grip=wrists[1].localToWorld(palm.clone())
 assert(Number.isFinite(grip.length()))
 const distance=grip.distanceTo(ball)
 if(m.grip?.right===1){
  const key=s.phase+i
  scores[key]=Math.max(scores[key]||0,distance)
 }
 return grip
}
for(const concept of [0,3,7,8,9]){
 const s=makeSnap({concept,seed:0})
 snap(s)
 while(!s.verdict){
  if(s.time>=1.12)throwTo(s,3)
  tick(s)
  if(s.time>7)break
  const before=JSON.stringify(s)
  for(const p of s.players){
   const grip=check(s,p.i)
   if(p.i===0&&s.step%10===0)records.push({frame:capture(s),grip})
  }
  assert.equal(JSON.stringify(s),before)
 }
}
for(const {frame,grip} of records.reverse()){
 const error=check(frame,0).distanceTo(grip)
 assert(error<1e-6,'seek pose changed by '+error)
}
console.log('Maximum palm separation',scores)
for(const k of ['windup0','read0','carry5','carry3','contact5','contact3']){
 assert(scores[k]>.05&&scores[k]<.135,k+' lost grip')
}
