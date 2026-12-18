import assert from 'node:assert/strict'
import {Vector3,PerspectiveCamera} from 'three'
import {makeSnap,snap,tick,throwTo,recordMoment,capture} from './src/drive/engine.js'
import {prepareKick} from './src/drive/kick.js'
import {newLens,seekLens,playerCamera,playerTrace,reframe,slot} from './src/drive/playerLens.js'
const eye=new Vector3(),target=eye.clone(),sample=eye.clone()
const cam=new PerspectiveCamera()
let count=0
for(const kind of ['Run','Pass','Punt','FG','PAT']){
 const s=makeSnap({game:true,concept:kind==='Run'?11:0,spot:kind==='Punt'?3:90,scheme:1,seed:9})
 if(!['Run','Pass'].includes(kind))prepareKick(s,kind)
 snap(s)
 const tape=[capture(s)]
 while(!s.verdict){
  if(kind==='Pass'&&s.step===127)throwTo(s,3)
  tick(s)
  if(recordMoment(s))tape.push(capture(s))
 }
 const before=JSON.stringify(tape)
 for(let i=0;i<22;i++){
  const lens=newLens(s,i)
  assert(slot(s,i).length)
  const {samples,peak,nearest}=playerTrace(tape,i)
  assert.equal(samples[peak].speed,Math.max(...samples.map(v=>v.speed)))
  assert.equal(samples[nearest].gap,Math.min(...samples.map(v=>v.gap)))
  assert.equal(samples[0].travel,0)
  for(const [index,samplePoint] of samples.entries()){
   const p=tape[index].players[i]
   assert.equal(samplePoint.time,tape[index].time)
   assert.notEqual(i<11,samplePoint.rival<11)
   assert.equal(samplePoint.gap,Math.min(...tape[index].players.filter(p=>(p.i<11)!==(i<11)).map(q=>Math.hypot(p.x-q.x,p.z-q.z))))
   assert(Math.abs(samplePoint.speed-Math.hypot(p.vx,p.vz)*45/22)<1e-8)
   if(index)assert(samplePoint.travel>=samples[index-1].travel)
   if(index%6)continue
   for(const aspect of [.52,1,1.9,3.8]){
    const f=tape[index]
    for(const angle of [lens,reframe(lens,1.57,-1,0),reframe(lens,-2,3,100)]){
     cam.fov=playerCamera(f,angle,aspect,eye,target)
     cam.aspect=aspect;cam.updateProjectionMatrix();cam.position.copy(eye);cam.lookAt(target);cam.updateMatrixWorld()
     assert(eye.y>=.169&&eye.x>=-10.7&&eye.x<=110.7&&Math.abs(eye.z)<=29.2)
     assert(eye.distanceTo(target)>1.5)
     sample.copy(target).project(cam)
     assert(Math.abs(sample.x)+Math.abs(sample.y)<1e-5)
     if(angle===lens)for(const y of [.08,1.88]){
      if(f.collapse&&[f.carrier,f.tackler].includes(i))continue
      sample.set(p.x,y,p.z).project(cam)
      assert(Math.abs(sample.x)<1&&Math.abs(sample.y)<1)
     }
     count++
    }
   }
  }
 }
 assert.equal(JSON.stringify(tape),before)
}
console.log('Verified',count,'player camera projections, gap, speed and path length across both sides and special teams')
const frame={players:[{x:0,z:0,heading:.48},{x:1.55,z:0}]}
const initial={...newLens(frame,0),yaw:0}
const clear=seekLens(initial,frame)
assert.notEqual(clear.yaw,initial.yaw)
assert.equal(seekLens(clear,frame),clear)
for(const frozen of [reframe(initial,.01,0),{...initial,solo:true}]){
 assert.equal(seekLens(frozen,frame),frozen)
}
assert.equal(seekLens(initial,{players:[frame.players[0],{x:-1,z:0}]}),initial)
