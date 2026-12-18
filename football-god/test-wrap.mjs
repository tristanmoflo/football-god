import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createAthlete} from './src/athlete.js'
import {calls,makeSnap,snap,throwTo,tick} from './src/drive/engine.js'
import {movement,visualBall} from './src/drive/motion.js'

const actors=new Map()
function rig(p){
 if(!actors.has(p.i)){
  const actor=createAthlete({pose:'live',number:p.number,seed:7+p.i})
  if(p.i<15)actor.scale.set(1.13,1.025,1.13)
  actors.set(p.i,{actor,pads:actor.getObjectByName('Pads'),arms:actor.getObjectsByProperty('name','Glove')})
 }
 return actors.get(p.i)
}

const ball=new Vector3(),elbow=new Vector3(),hand=new Vector3(),point=new Vector3()
const sides=new Set()
let samples=0,finishes=0
// Include lateral hits while the defender is still turning toward the runner.
for(const concept of calls.keys())for(const seed of [0,2,7,8,15,23,28,46,88]){
 const s=makeSnap({concept,seed})
 snap(s)
 while(!s.verdict){
  if(s.time>=(seed>32?1.3:.92))throwTo(s,1+seed%5)
  tick(s)
  if(!s.contact)continue
  const p=s.players[s.tackler],runner=s.players[s.carrier]
  const {actor,pads,arms}=rig(p)
  actor.position.set(p.x,0,p.z)
  actor.rotation.y=p.heading
  actor.userData.move(movement(s,p,visualBall(s,ball)))
  actor.updateMatrixWorld(true)
  let nearest=Infinity
  for(const [i,arm] of arms.entries()){
   arm.localToWorld(hand.set(.31,-.145,i?-.04:.04))
   nearest=Math.min(nearest,Math.hypot(hand.x-runner.x,hand.z-runner.z))
   pads.worldToLocal(hand)
   pads.worldToLocal(arm.localToWorld(elbow.set(0,0,0)))
   // A conservative ellipse inside the jersey, measured in torso space.
   for(let j=0;j<=10;j++){
    const {x,y,z}=point.lerpVectors(elbow,hand,j/10)
    if(y>.28&&y<.62&&((x-.001)/.156)**2+(z/.20)**2<1)
     assert.fail(`Forearm through pads at call ${concept}, seed ${seed}, tick ${s.step}, arm ${i}`)
   }
  }
  samples++
  if(s.verdict&&s.collapse===1){
   assert(nearest<.4,'A completed wrap must still reach the runner')
   sides.add(s.contact.side)
   finishes++
  }
 }
}
assert.equal(sides.size,2)
console.log('Verified tackle arm clearance on',samples,'frames and',finishes,'completed wraps')
