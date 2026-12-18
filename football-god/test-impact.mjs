import assert from 'node:assert/strict'
import {Vector3,PerspectiveCamera} from 'three'
import {makeSnap,snap,tick,throwTo,recordMoment,capture,calls} from './src/drive/engine.js'
import {impactCamera,impactStats,impactPlan} from './src/drive/impact.js'
const eye=new Vector3(),target=eye.clone(),point=eye.clone()
const cam=new PerspectiveCamera()
let n=0,projections=0,wide=0,high=0,clear=0,old=0,keys=0,crossed=0
function visible(s,p,x,y,z){
 for(const other of s.players){
  if(other===p)continue
  const dx=x-p.x,dz=z-p.z,qx=other.x-p.x,qz=other.z-p.z
  const u=(dx*qx+dz*qz)/(dx*dx+dz*dz)
  if(u>0&&u<1&&1-(s.collapse||0)*.35+u*(y-1)<1.9&&Math.hypot(qx-u*dx,qz-u*dz)<.37)return false
 }
 return true
}
for(const concept of calls.keys())for(const seed of [0,1,2,6,9,12,17,28,35,38,47,51,60]){
 const s=makeSnap({concept,seed,spot:seed===47?2:seed===6?94:25,distance:seed%9+1})
 const frames=[]
 snap(s)
 while(!s.verdict){
  if(s.time>1.15&&seed!==0)throwTo(s,1+seed%5)
  tick(s)
  if(recordMoment(s)||s.verdict)frames.push(capture(s))
 }
 const plan=impactPlan(frames),hit=impactStats(frames)
 if(!s.contact){assert.equal(hit,null);assert.equal(plan,null);continue}
 n++
 assert.equal(frames[hit.start].time,s.contact.from)
 assert.equal(hit.spot,s.verdict.spot)
 if(hit.cross>=0){crossed++;assert(hit.spot>=hit.line)}
 assert.equal(plan,impactPlan(frames))
 const key=frames[hit.start]
 for(const angle of [0,1,2])for(const aspect of [.52,.83,1.35,2.1,3.8]){
  cam.aspect=aspect
  impactCamera(key,plan,aspect,eye,target,angle)
  const before=eye.clone()
  for(const f of frames.slice(Math.max(0,hit.start-11)).reverse()){
   cam.fov=impactCamera(f,plan,aspect,eye,target,angle)
   cam.position.copy(eye)
   cam.lookAt(target)
   cam.updateProjectionMatrix();cam.updateMatrixWorld()
   assert(eye.y>1&&eye.x>=-9&&eye.x<=109&&Math.abs(eye.z)<=29)
   if(!f.contact)continue
   for(const i of [plan.runner,plan.tackler]){
    const p=f.players[i],r=f.players[plan.runner]
    if(angle===0&&aspect===1.35){
     clear+=visible(f,p,eye.x,eye.y,eye.z)
     old+=visible(f,p,r.x-4.15,2.1,r.z+5.45)
     keys++
    }
    for(const y of [.08,2.09-(f.collapse||0)*.75]){
     point.set(p.x,y,p.z).project(cam)
     assert(point.z>0&&point.z<1)
     wide=Math.max(wide,Math.abs(point.x));high=Math.max(high,Math.abs(point.y))
     projections++
    }
   }
  }
  impactCamera(key,plan,aspect,eye,target,angle)
  assert(eye.equals(before))
 }
}
console.log('Contact views',{n,projections,wide,high,clear,old,keys,crossed})
assert(wide<1&&high<1)
assert(clear>old&&clear/keys>.9)
assert(n>70&&projections>70000&&crossed>0)
