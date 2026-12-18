import T from 'node:assert/strict'
import {Group,PerspectiveCamera,Vector3} from 'three'
import {capture,makeSnap,snap,tick,throwTo,nearest} from './src/drive/engine.js'
import {advanceReplay,spacingAt,overhead,spacingLayer} from './src/drive/spacing.js'

const parent=new Group(),draw=spacingLayer(parent)
const [rings,trail]=parent.children[0].children
const matrix=m=>Array.from(m.instanceMatrix.array.subarray(0,m.count*16))
const eye=new Vector3(),target=new Vector3()
let frames=0
for(const concept of [0,1,3,7,9]){
 const s=makeSnap({concept,spot:concept===1?98:51,seed:47})
 snap(s)
 const tape=[capture(s)]
 while(!s.verdict){
  if(s.step===149)throwTo(s,4)
  tick(s)
  if(s.step%4===0||s.verdict||s.throw?.t===s.time||s.catchTime===s.time||s.contact?.from===s.time)tape.push(capture(s))
 }
 let index=0,elapsed=0
 while(index<tape.length-1){
  elapsed+=1/60
  index=advanceReplay(tape,index,elapsed-tape[index].time)
  T(tape[index].time<=elapsed+1e-8)
  T(index===tape.length-1||tape[index+1].time>elapsed+1e-9)
 }
 T(Math.abs(elapsed-s.time)<1/60+1e-7)
 const release=tape.find(f=>f.throw)
 if(s.releaseInfo)T.equal(release.time,s.releaseInfo.time)
 for(const f of tape){
  for(const aspect of [.65,1,1.77,3.8]){
   overhead(f,aspect,eye,target)
   const cam=new PerspectiveCamera(43,aspect,.12,380)
   cam.position.copy(eye);cam.lookAt(target);cam.updateMatrixWorld()
   for(const p of f.players){
    const q=new Vector3(p.x,1,p.z).project(cam)
    T(Math.abs(q.x)<.98&&Math.abs(q.y)<.98&&q.z<1)
   }
  }
  const i=frames++%6
  const before=JSON.stringify(f)
  draw(f,tape,i)
  const {distance,defender}=spacingAt(f,i)
  T.equal(22,rings.count)
  T(trail.count<=512)
  T.equal(distance,nearest(f,i).distance)
  T.equal(defender.i,nearest(f,i).marker)
  T.equal(JSON.stringify(f),before)
 }
 const sample=tape[Math.floor(tape.length/2)]
 draw(sample,tape,3)
 const state=matrix(trail)
 draw(tape.at(-1),tape,1)
 draw(sample,tape.slice(0,tape.indexOf(sample)+1),3)
 T.deepEqual(matrix(trail),state)
 draw(tape[0],tape,3)
 const start=matrix(trail)
 draw(tape[0],[tape[0]],3)
 T.deepEqual(matrix(trail),start)
 T(trail.count<=Math.ceil(spacingAt(tape[0],3).distance/.76))
 draw(sample,null,3)
 T.equal(parent.children[0].visible,false)
}
console.log('Verified exact replay timing, field coverage, nearest markers and reversible trails on',frames,'frames')
