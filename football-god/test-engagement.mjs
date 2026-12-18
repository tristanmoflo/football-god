import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {movement,visualBall} from './src/drive/motion.js'
import {engagement} from './src/drive/battle.js'
import {createAthlete} from './src/athlete.js'
import {makeSnap,snap,tick,capture} from './src/drive/engine.js'
const snapshots=[]
let n=0,short=0,gloves=0,avg=0,mask=0,square=0,under=0
const models=Array.from({length:9},(_,i)=>{
 const actor=createAthlete({pose:'live',seed:13+i,number:i+60})
 actor.scale.set(1.13,1.025,1.13)
 return actor
})
for(const concept of [0,2,4,5,6,7,10,12,3,8,9,11]){
 const s=makeSnap({concept,seed:concept*5})
 snap(s)
 while(!s.verdict&&s.time<2.8){
  tick(s)
  if(s.step%5||s.time<.27)continue
  const point=visualBall(s,new Vector3())
  for(const [k,a] of models.entries()){
   const p=s.players[6+k];a.position.set(p.x,0,p.z);a.rotation.y=p.heading
   a.userData.move(movement(s,p,point));a.updateMatrixWorld(true)
  }
  for(const [k,a] of models.slice(0,5).entries()){
   const p=s.players[6+k],fit=engagement(s,p)
   if(!fit||fit.q.i>=15||fit.score<.92)continue
   const other=models[fit.q.i-6]
   const face=actor=>actor.userData.helmet.localToWorld(new Vector3(.048,.133,0))
   const gap=face(a).distanceTo(face(other))
   mask+=gap;short+=gap<.36;n++
   const chest=other.getObjectByName('Pads').localToWorld(new Vector3(.165,.52,0))
   const palms=a.getObjectsByProperty('name','Glove').map((g,j)=>g.localToWorld(new Vector3(.31,-.145,j?-.04:.04)))
   const dist=Math.min(...palms.map(hand=>hand.distanceTo(chest)))
   if(n%7===0)snapshots.push({state:capture(s),k,pos:palms[1]})
   avg+=dist;gloves+=dist<.34
   if(Math.abs(fit.z)<.35){square++;under+=dist<.34}
  }
 }
}
assert(n>1500&&short/n<.01&&gloves/n>.94&&avg/n<.19)
assert(square>1000&&under/square>.98)
for(const {state,k,pos} of snapshots.reverse()){
 const a=models[k],p=state.players[6+k]
 a.position.set(p.x,0,p.z);a.rotation.y=p.heading
 a.userData.move(movement(state,p,visualBall(state,new Vector3())))
 a.updateMatrixWorld(true)
 assert(a.getObjectsByProperty('name','Glove')[1].localToWorld(new Vector3(.31,-.145,-.04)).distanceTo(pos)<1e-6)
}
console.log('Verified',n,'line engagements and',snapshots.length,'reverse seeks')
