import assert from 'node:assert/strict'
import * as T from 'three'
import {makeSnap,snap,tick,throwTo,recordMoment,capture,calls} from './src/drive/engine.js'
import {shells} from './src/drive/defense.js'
import {helmetPose,wearer,fitCage,cage,helmetShadow,setMounted} from './src/drive/helmet.js'
import {prepareKick} from './src/drive/kick.js'
import {createAthlete} from './src/athlete.js'
import {movement,visualBall} from './src/drive/motion.js'

const actor=createAthlete({pose:'live',number:21,seed:9})
const cam=new T.PerspectiveCamera(80,1,.044,380)
const frame=cage(cam)
let samples=0
const wearers=new Set()
function check(s,aspect,pan,inspect){
 const expected=s.defend?s.defender:s.carrier<0?0:s.carrier
 assert.equal(wearer(s),expected)
 wearers.add(expected)
 const p=s.players[expected]
 const ball=new T.Vector3(),eye=ball.clone(),target=ball.clone()
 visualBall(s,ball)
 actor.position.set(p.x,0,p.z)
 actor.rotation.y=p.heading
 actor.userData.move(movement(s,p,ball))
 const head=actor.userData.helmet
 const fov=helmetPose(s,head,aspect,eye,target,pan)
 assert(fov>=62&&fov<=99)
 assert([eye,target].every(v=>v.toArray().every(Number.isFinite)))
 assert(eye.y>.29&&eye.y<2.38)
 assert(Math.abs(Math.hypot(target.x-eye.x,target.z-eye.z)-8)<1e-6)
 const base=head.getWorldPosition(new T.Vector3())
 assert(Math.abs(eye.distanceTo(base)-Math.hypot(.175,.145))<1e-5)
 if(inspect){
   cam.fov=fov;cam.aspect=aspect;cam.updateProjectionMatrix()
   cam.position.copy(eye);cam.lookAt(target);cam.updateMatrixWorld()
   inspect(ball.project(cam))
 }
 samples++
 return [...eye.toArray(),...target.toArray()]
}
for(const aspect of [.57,1,1.75,2.4]){
 cam.fov=85;cam.aspect=aspect;cam.updateProjectionMatrix()
 fitCage(frame,cam)
 for(const mesh of frame.children){
  const pts=mesh.geometry.attributes.position
  for(let i=0;i<pts.count;i++){
   const v=new T.Vector3().fromBufferAttribute(pts,i).multiply(frame.scale)
   assert(v.z< -cam.near)
   v.project(cam)
   assert(Math.abs(v.x)>.61||Math.abs(v.y)>.65)
  }
 }
}
for(const concept of calls.keys())for(const scheme of shells.keys())for(const defend of [false,true]){
 const s=makeSnap({concept,scheme,defend,defender:11+concept%11,seed:scheme*11+concept,spot:scheme%2?89:42})
 const frames=[]
 const first=check(s,1.3,0)
 const left=check(s,1.3,-1),right=check(s,1.3,1)
 assert.deepEqual(left.slice(0,3),right.slice(0,3))
 assert((left[5]-right[5])*(defend?-1:1)<0)
 assert.deepEqual(first,check(s,1.3,0))
 snap(s)
 while(!s.verdict){
  if(!s.defend&&s.step===125)throwTo(s,3)
  tick(s)
  if(recordMoment(s))frames.push(capture(s))
 }
 const tape=frames.map(f=>check(f,.75,0))
 for(let i=frames.length-1;i>=0;i-=3)assert.deepEqual(check(frames[i],.75,0),tape[i])
}
assert(wearers.has(0)&&wearers.has(3)&&wearers.has(5)&&wearers.has(21))

// Keep the full silhouette in the key light. Hands remain visible, even
// when the backpedaling defender's pads would otherwise fill the lens.
const light=new T.DirectionalLight()
light.shadow.camera.layers.enable(helmetShadow)
for(const mounted of [true,true,false]){
 setMounted(actor,mounted)
 actor.traverse(o=>{
   if(!o.isMesh)return
   assert(o.visible&&o.castShadow&&o.layers.test(light.shadow.camera.layers))
   assert.equal(o.layers.test(cam.layers),!mounted||!['Helmet','Pads'].includes(o.name))
 })
}

// The first 50 ms can be under the kicker's chin. From there through the
// whistle the ball should clear the visor, even on an overhead punt.
let tracked=0
for(const [kind,spot,seed] of [['Punt',35,1],['Punt',1,1],['Punt',1,41],['FG',65,1],['PAT',85,5]]){
 for(const defend of [false,true])for(const aspect of [.57,16/9,2.4]){
   const s=prepareKick(makeSnap({game:true,defend,spot,seed}),kind)
   const tape=[]
   let last
   function inspect(q){
     if(last)assert(last.angleTo(cam.quaternion)<.06,'Abrupt turn during kick')
     last=cam.quaternion.clone()
     if(s.time<s.kick.start+.05)return
     assert(q.z>0&&q.z<1&&Math.abs(q.x)<.61&&Math.abs(q.y)<.65,'Kick left the visor')
     tracked++
   }
   check(s,aspect,0,inspect)
   snap(s)
   while(!s.verdict){
     tick(s)
     const pose=check(s,aspect,0,inspect)
     if(recordMoment(s))tape.push([capture(s),pose])
   }
   for(const [sample,pose] of tape.reverse())assert.deepEqual(check(sample,aspect,0),pose)
 }
}
console.log('Verified',samples,'helmet poses, reverse seeks, possession changes, shadows and',tracked,'kick sightlines')
