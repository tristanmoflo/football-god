import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createAthlete} from './src/athlete.js'
import {makeSnap,snap,tick,throwTo,recordMoment,capture} from './src/drive/engine.js'
import {visualBall,movement} from './src/drive/motion.js'

const actor=createAthlete({pose:'live',seed:19,number:89})
const gloves=actor.getObjectsByProperty('name','Glove')
const point=new Vector3()
for(const glove of gloves){
 const geometry=glove.geometry
 const delta=geometry.morphAttributes.position[0]
 assert.equal(geometry.attributes.position.count,delta.count)
 let changes=0
 for(let j=0;j<delta.count;j++){
   const d=point.fromBufferAttribute(delta,j).length()
   assert(d<.12)
   if(d>.001)changes++
 }
 assert(changes>350&&changes<delta.count)
}
function pose(frame,i){
 const state=movement(frame,frame.players[i],visualBall(frame,point))
 actor.userData.move(state)
 const spread=gloves.map(g=>g.morphTargetInfluences[0])
 assert(spread.every(x=>Number.isFinite(x)&&x>=0&&x<=1))
 return spread
}
const s=makeSnap({concept:0,seed:2})
snap(s)
const frames=[]
let released=false,caught=false,secured=false
while(!s.verdict){
 if(s.step===102)throwTo(s,3)
 tick(s)
 if(!recordMoment(s))continue
 const qb=pose(s,0),target=pose(s,3)
 if(s.throw?.t===s.time){assert(qb[1]>.95);released=true}
 if(s.catchTime===s.time){assert(Math.min(...target)>.9);caught=true}
 if(s.catchTime!=null&&s.time>s.catchTime+.1){assert(Math.max(...target)<.3);secured=true}
 frames.push({frame:capture(s),qb,target})
}
assert(released&&caught&&secured)
for(const {frame,qb,target} of frames.reverse()){
 assert.deepEqual(pose(frame,3),target)
 assert.deepEqual(pose(frame,0),qb)
}
console.log('Verified catch, release and finger poses across',frames.length,'replay frames')
const sideline=makeSnap({concept:12,seed:0,spot:85})
snap(sideline)
while(!sideline.verdict){
 if(sideline.step===120)throwTo(sideline,3)
 tick(sideline,sideline.phase==='carry'?{x:.01,z:-1}:{})
}
assert(sideline.verdict.outOfBounds)
const final=capture(sideline)
assert.equal(final.carrier,3)
const held=movement(final,final.players[3],visualBall(final,point))
assert(held.carrying&&held.grip?.right===1&&held.grip.tuck===1)
assert(!movement({...final,catchTime:null},final.players[3],point).carrying)
