import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createAthlete} from './src/athlete.js'
import {makeSnap,snap,tick,capture} from './src/drive/engine.js'
import {movement,visualBall} from './src/drive/motion.js'

// The right tackle nearly stops before a second collision sends him
// backward. The loaded cleat should stay down across that impulse.
const actor=createAthlete({pose:'live',number:74,seed:3})
actor.scale.set(1.13,1.025,1.13)
const [left,right]=actor.getObjectsByProperty('name','Cleat')
function position(s){
 const p=s.players[10]
 actor.position.set(p.x,0,p.z)
 actor.rotation.y=p.heading
 actor.userData.move(movement(s,p,visualBall(s,new Vector3())))
 return right.getWorldPosition(new Vector3())
}
const s=makeSnap({concept:12,seed:60})
snap(s)
const frames=[]
while(!s.verdict&&s.step<300){
 tick(s)
 if(s.step<225||s.step>245)continue
 const p=s.players[10]
 frames.push({frame:capture(s),point:position(s),swing:left.getWorldPosition(new Vector3()),speed:Math.hypot(p.vx,p.vz)})
}
assert.equal(frames.length,21)
assert(frames[6].speed<.5&&frames[7].speed>2.5)
const drift=Math.max(...frames.map(({point})=>point.distanceTo(frames[0].point)))
assert(frames.every(({point})=>point.y<.104))
assert(drift<.01,'Planted cleat moved '+drift+' yards')
assert(frames[7].swing.distanceTo(frames[6].swing)<.06,'Free leg jumped on contact')
for(const {frame,point,swing} of frames.reverse()){
 assert.deepEqual(position(frame),point)
 assert.deepEqual(left.getWorldPosition(new Vector3()),swing)
}
console.log('Verified planted cleat across a second collision and',frames.length,'backward seeks')
