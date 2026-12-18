import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createAthlete} from './src/athlete.js'
import {engagement} from './src/drive/battle.js'
import {makeSnap,snap,tick,TICK} from './src/drive/engine.js'
import {movement,visualBall} from './src/drive/motion.js'

// Use the dimensions of live linemen. Measure the actual joints after IK,
// so a target beyond the leg's reach cannot hide a floating cleat.
const actor=createAthlete({pose:'live',number:63,seed:3})
actor.scale.set(1.13,1.025,1.13)
const boots=actor.getObjectsByProperty('name','Cleat')
assert.equal(boots.length,2)
const point=new Vector3()
const near=(a,b)=>Math.min(...a.flatMap(v=>b.map(w=>v.distanceTo(w))))
let pairs=0,knees=0,toes=0,poses=0,grounded=0,plants=0,travel=0
for(const concept of [0,2,4,5,6,7,10,12,3,8,9,11]){
 const s=makeSnap({concept,seed:concept*5})
 let last=[]
 snap(s)
 while(!s.verdict&&s.time<2.8){
  tick(s)
  if(s.time<.27)continue
  const current=[]
  const ball=visualBall(s,point)
  for(const p of s.players.slice(6,15)){
   const hit=engagement(s,p)
   if(!hit||hit.score<.92||hit.q.i>=15)continue
   actor.position.set(p.x,0,p.z)
   actor.rotation.y=p.heading
   actor.userData.move(movement(s,p,ball))
   actor.updateMatrixWorld()
   const ankles=boots.map(b=>b.getWorldPosition(new Vector3()))
   current[p.i]={ankles,other:hit.q.i,
    knees:boots.map(b=>b.parent.getWorldPosition(new Vector3())),
    toes:boots.map(b=>b.localToWorld(new Vector3(.17,-.068,0)))}
   poses++
   if(ankles.some(a=>a.y<.104))grounded++
   if(last[p.i])ankles.forEach((a,i)=>{
    const b=last[p.i].ankles[i]
    if(Math.max(a.y,b.y)>.104)return
    travel+=a.distanceTo(b)
    plants++
   })
  }
  // Count each offensive player's closest opposing knees and forefeet
  // once per tick. These distances flag proximity, not exact mesh overlap.
  for(const a of current.slice(6,11)){
   const b=a&&current[a.other]
   if(!b)continue
   pairs++
   if(near(a.knees,b.knees)<.20)knees++
   if(near(a.toes,b.toes)<.16)toes++
  }
  last=current
 }
}
const drift=travel/(plants*TICK)
console.log('Line stance',pairs,'pairs,',knees,'close knees,',toes,'close forefeet,',
 grounded+'/'+poses,'grounded,',drift.toFixed(3),'yd/s mean planted drift')
assert(pairs>8000&&plants>12000)
assert(knees/pairs<.05&&toes/pairs<.01)
assert(grounded/poses>.80&&drift<.60)
