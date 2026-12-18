import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createAthlete} from './src/athlete.js'
import {makeSnap,snap,tick,recordMoment,capture,TICK} from './src/drive/engine.js'
import {prepareKick,dropTime} from './src/drive/kick.js'
import {visualBall,movement} from './src/drive/motion.js'

// Evaluate the actual boot and glove vertices, including finger morphs.
// The ball in football.js has a .158 yd half length and a tapered radius.
const point=new Vector3()
function clearance(mesh,ball,vertical){
 let gap=Infinity,low=Infinity
 for(let i=0;i<mesh.geometry.attributes.position.count;i++){
   mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld)
   low=Math.min(low,point.y)
   point.sub(ball)
   const axis=Math.abs(vertical?point.y:point.x)
   const across=Math.hypot(vertical?point.x:point.y,point.z)
   const q=axis/.158
   const distance=q>1?Math.hypot(axis-.158,across):across-.099*Math.sqrt(1-q*q)*(1-.39*q*q)
   gap=Math.min(gap,distance)
 }
 assert(low>-.006,'Mesh below turf')
 return gap
}
const kicker=createAthlete({pose:'live',number:12,seed:7})
const holder=createAthlete({pose:'live',number:28,seed:12})
const [plant,boot]=kicker.getObjectsByProperty('name','Cleat')
const hands=kicker.getObjectsByProperty('name','Glove')
const hold=holder.getObjectsByProperty('name','Glove')
const ball=new Vector3()
function pose(s){
 visualBall(s,ball)
 for(const [actor,i] of [[kicker,0],[holder,5]]){
   const p=s.players[i]
   actor.position.set(p.x,0,p.z)
   actor.rotation.y=p.heading
   actor.userData.move(movement(s,p,ball))
   actor.updateMatrixWorld()
 }
 return [plant,boot,...hands,...hold].flatMap(o=>[...o.matrixWorld.elements,...(o.morphTargetInfluences||[])])
}
let checks=0,frames=0
for(const [kind,spot] of [['Punt',1],['Punt',45],['FG',68],['PAT',85]]){
 const s=prepareKick(makeSnap({game:true,spot}),kind)
 const {start,launch,height}=s.kick
 const punt=kind==='Punt'
 const tape=[]
 let impact=false,anchor
 snap(s)
 while(s.time<start+.3){
   tick(s)
   const matrix=pose(s)
   if(recordMoment(s))tape.push([capture(s),matrix])
   const t=s.time-start
   const gap=clearance(boot,ball,!punt)
   if(Math.abs(t)<.1){
     const sole=plant.getWorldPosition(new Vector3())
     anchor??=sole
     assert(sole.distanceTo(anchor)<1e-8&&Math.abs(.098-sole.y)<1e-8)
   }
   if(s.time===start){
     assert(recordMoment(s)&&s.phase==='kick')
     assert.deepEqual(ball.toArray(),[launch,height,0])
     assert(Math.abs(gap)<.01,kind+' missed ball by '+gap)
     impact=true
   }else if(t<0)assert(gap>.01,'Boot passed through ball before launch')
   if(punt&&t>=-dropTime&&t<=0){
     const y=height+.5*10.728*(dropTime**2-(dropTime+t)**2)
     assert(Math.abs(y-ball.y)<1e-8)
   }
   if(punt&&s.time>=.64&&t<=-dropTime){
     for(const glove of hands)assert(Math.abs(clearance(glove,ball,false))<.025)
   }
   if(!punt&&s.time>=.4&&t<=0)assert(Math.abs(clearance(hold[0],ball,true))<.025)
   checks++
 }
 assert(impact&&Math.abs(tape.find(([q])=>q.phase==='kick')[0].time-start)<TICK)
 for(const [sample,matrix] of tape.reverse())assert.deepEqual(pose(sample),matrix)
 frames+=tape.length
}
console.log('Verified kick contact across',checks,'steps and',frames,'reverse seeks')
