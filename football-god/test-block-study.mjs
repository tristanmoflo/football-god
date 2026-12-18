import assert from 'node:assert/strict'
import * as T from 'three'
import {makeSnap,snap,tick,capture} from './src/drive/engine.js'
import {atMesh,lessonRun,readFront} from './src/drive/laneRead.js'
import {shells} from './src/drive/defense.js'
import {studyBlock,leverage,blockCamera} from './src/drive/blockStudy.js'
import {blockArt} from './src/drive/blockArt.js'

const layer=new T.Group(),mark=blockArt(layer),cam=new T.PerspectiveCamera(43,1,.12,380),point=new T.Vector3(),aim=new T.Vector3()
let pairs=0,poses=0,out=0,maxX=0,maxY=0
for(const concept of [3,8,9,11])for(const scheme of shells.keys())for(const spot of [1,41,98]){
 const s=makeSnap({...lessonRun,concept,scheme,spot})
 snap(s)
 const frames=[capture(s)]
 while(!atMesh(s)&&!s.verdict){tick(s);frames.push(capture(s))}
 const before=JSON.stringify(s)
 const read=readFront(s)
 assert.equal(frames.length,read.step+1)
 for(const gate of read.gates){
  for(const key of [gate.left,gate.right].filter(Number.isInteger)){
   const study=studyBlock(frames,read,gate.index,key)
   pairs++
   assert.equal(study.blocker,key)
   assert.equal(study.opponent,gate.defender.i)
   for(const above of [false,true])for(const aspect of [.72,1.58,3.8]){
    const view={...study,above}
    cam.aspect=aspect;cam.updateProjectionMatrix()
    for(let i=study.step;i>=0;i-=2){
     const f=frames[i],{a,b,separation,offset}=leverage(f,view)
     assert.equal(a.i,key)
     assert.equal(b.number,gate.defender.number)
     assert.equal(offset,+Math.abs(b.z-a.z).toFixed(1))
     assert(Number.isFinite(separation))
     blockCamera(f,view,aspect,cam.position,aim)
     cam.lookAt(aim);cam.updateMatrixWorld()
     assert(cam.position.x>=-9.001&&cam.position.x<=109.001&&Math.abs(cam.position.z)<26.41)
     for(const p of [a,b])for(const h of [.05,1.72]){
      point.set(p.x,h,p.z).project(cam)
      if(Math.abs(point.x)>=1||Math.abs(point.y)>=1||Math.abs(point.z)>=1)out++
      maxX=Math.max(maxX,Math.abs(point.x));maxY=Math.max(maxY,Math.abs(point.y))
      poses++
     }
    }
   }
   for(const frame of [s,frames[0],frames[13],s]){
    mark(frame,study,frames)
    const ring=layer.children[0].children[0]
    assert.equal(ring.position.x,frame.players[key].x)
    assert.equal(ring.position.z,frame.players[key].z)
   }
   mark(s,null,null)
   assert(!layer.children[0].visible)
  }
 }
 assert.equal(JSON.stringify(s),before)
}
console.log('Snap to handoff',{pairs,poses,out,maxX,maxY})
assert.equal(out,0)
