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
 if(m.grip?.right===1&&!m.grip.wrap){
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
console.log('Verified invariant hand poses on',records.length,'sampled frames')
// A receiver contacted one tick after the catch used to move the ball
// over half a yard to the far shoulder and back in two ticks.
{
 const s=makeSnap({seed:20813,concept:5,spot:5,scheme:2})
 snap(s)
 let prior,checked=0
 while(!s.verdict){
  if(s.time>1.3)throwTo(s,4)
  tick(s,s.phase==='carry'?{x:1,z:0}:{})
  if(!s.catchTime)continue
  const b=visualBall(s,new Vector3())
  if(prior&&s.contact&&s.time-s.contact.from<.12){
   assert(b.distanceTo(prior)<.12,'catch to tackle pop')
   checked++
  }
  prior=b
 }
 assert(checked>=14)
 assert.deepEqual(prior.toArray(),[s.ball.x,s.ball.y,s.ball.z])
}
for(const k of ['windup0','read0','carry5','carry3','contact5','contact3']){
 assert(scores[k]>.05&&scores[k]<.135,k+' lost grip')
}

import {broadcast} from './src/drive/broadcast.js'
import {prepareKick} from './src/drive/kick.js'
import {calls} from './src/drive/engine.js'
import {shells} from './src/drive/defense.js'
let lenses=0
function cameraCheck(s){
 const frames=[capture(s)]
 snap(s)
 while(!s.verdict){
  tick(s)
  if(s.step%4===0||s.verdict)frames.push(capture(s))
 }
 const eye=new Vector3(),target=new Vector3()
 for(const aspect of [.72,1.8,2.4]){
  const shot=f=>{
   const fov=broadcast(frames,f,aspect,eye,target)
   assert(fov>=20&&fov<45)
   assert(eye.y>0&&eye.x>=-9&&eye.x<=109&&Math.abs(eye.z)<=31)
   assert(eye.distanceTo(target)>2.5)
   return [fov,...eye.toArray(),...target.toArray()]
  }
  const snapshots=frames.map(shot)
  for(let i=frames.length-1;i>=0;i--)assert.deepEqual(shot(frames[i]),snapshots[i])
  lenses+=frames.length
 }
}
for(const concept of calls.keys())for(const scheme of shells.keys()){
 const spot=[1,30,99][(concept+scheme)%3]
 cameraCheck(makeSnap({defend:true,game:true,concept,scheme,spot,seed:concept*13+scheme}))
}
for(const k of ['FG','PAT','Punt'])cameraCheck(prepareKick(makeSnap({spot:k==='Punt'?3:65,game:true}),k))
console.log('Verified camera placement and reverse seeks across',lenses,'replay frames')
