import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createAthlete} from './src/athlete.js'
import {stepFeet} from './src/drive/footwork.js'
import {capture,makeSnap,snap,tick,TICK} from './src/drive/engine.js'
import {movement,visualBall} from './src/drive/motion.js'

const actor=createAthlete({pose:'live',number:24,seed:3})
const shoes=actor.getObjectsByProperty('name','Cleat')
assert.equal(shoes.length,2)
const point=new Vector3()
let plants=0,maxSlip=0
for(const [vx,vz] of [[2,0],[4,0],[7,0],[9,0],[-4,0],[0,4],[-3,3],[6,3]]){
 const pace=Math.hypot(vx,vz)
 const p={x:0,z:0,vx,vz,i:3,stride:0,heading:0}
 const last=[]
 let n=0,slip=0
 for(let k=0;k<360;k++){
  p.x+=TICK*vx;p.z+=TICK*vz;stepFeet(p,TICK)
  actor.position.set(p.x,0,p.z)
  actor.userData.move({t:k*TICK,pace,stride:p.stride,stepper:p})
  actor.updateMatrixWorld()
  shoes.forEach((shoe,i)=>{
   const a=shoe.getWorldPosition(new Vector3())
   if(k>90&&Math.max(a.y,last[i].y)<.104){
    n++
    slip+=a.distanceTo(last[i])/TICK
   }
   last[i]=a
   const vertices=shoe.geometry.getAttribute('position')
   for(let j=0;j<vertices.count;j++){
    const y=point.fromBufferAttribute(vertices,j).applyMatrix4(shoe.matrixWorld).y
    assert(y>=-.006&&y<1)
   }
  })
 }
 assert(n>80)
 assert(slip/n<.34,'foot slide at '+[vx,vz]+': '+slip/n)
 plants+=n
 maxSlip=Math.max(maxSlip,slip/n)
}
// A later footfall cannot change the coordinates of an earlier replay.
const draw=s=>{
 const p=s.players[16]
 actor.position.set(p.x,0,p.z)
 actor.rotation.y=p.heading
 actor.userData.move(movement(s,p,visualBall(s,point)))
 actor.updateMatrixWorld()
 return shoes.map(shoe=>shoe.matrixWorld.toArray())
}
const frames=[]
for(let scheme=0;scheme<6;scheme++){
 const s=makeSnap({scheme,seed:17,concept:3,defend:true,defender:16})
 snap(s)
 while(!s.verdict){
  tick(s,{x:-.65,z:Math.sin(s.time*6)})
  if(s.step%4===0)frames.push([capture(s),draw(s)])
 }
}
for(const [s,expected] of frames.reverse())assert.deepEqual(draw(s),expected)
console.log('Verified',plants,'grounded intervals, max mean slip',maxSlip.toFixed(3),'yd/s and',frames.length,'backward seeks')
