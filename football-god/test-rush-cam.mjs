import assert from 'node:assert/strict'
import {Vector3,PerspectiveCamera,Group} from 'three'
import {makeSnap,snap,tick,throwTo,nearest,recordMoment,capture} from './src/drive/engine.js'
import {lineView,rushLeader,rushOverlay} from './src/drive/rushCam.js'
const eye=new Vector3(),target=eye.clone(),sample=eye.clone()
const cam=new PerspectiveCamera(43,1,.12,380)
const group=new Group(),trace=rushOverlay(group)
const markers=group.children[0].children.find(o=>o.isInstancedMesh)
let n=0
for(const scheme of [0,2,3,5])for(const spot of [1,54,94]){
 const s=makeSnap({spot,seed:3,scheme})
 const frames=[]
 snap(s)
 while(!s.verdict){
  if(s.step===150)throwTo(s,4)
  tick(s)
  if(recordMoment(s))frames.push(capture(s))
 }
 const index=frames.findIndex(f=>f.contact||f.throw)
 const key=frames.slice(0,index+1).map(f=>nearest(f,0)).sort((a,b)=>a.distance-b.distance)[0].marker
 assert.equal(rushLeader(frames),key)
 for(const aspect of [.54,1,1.9,3.55])for(const frame of frames.filter((_,i)=>!(i%7)))for(let i=11;i<22;i++){
   cam.fov=lineView(frame,i,aspect,eye,target)
   cam.aspect=aspect;cam.updateProjectionMatrix();cam.position.copy(eye);cam.lookAt(target);cam.updateMatrixWorld()
   assert(eye.y>4&&eye.x>=-9.26)
   for(const p of [frame.players[0],frame.players[i]])for(const y of [.05,1.99]){
     sample.set(p.x,y,p.z).project(cam)
     assert(Math.abs(sample.x)<1&&Math.abs(sample.y)<1)
     n++
   }
 }
 for(const frame of frames.slice().reverse()){
   trace(frame,frames,key)
   const past=frames.filter(f=>f.time<=frame.time&&f.time>=frame.time-1.6)
   assert.equal(markers.count,past.length)
   const a=markers.instanceMatrix.array
   past.reverse().forEach((f,j)=>{
     assert(Math.abs(a[j*16+12]-f.players[key].x)<1e-4)
     assert(Math.abs(a[j*16+14]-f.players[key].z)<1e-4)
   })
 }
 trace(s,null,key);assert(!group.children[0].visible)
}
console.log('Verified',n,'pass rush projections and reversible defender trails')
