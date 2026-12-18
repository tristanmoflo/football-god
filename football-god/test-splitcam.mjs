import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {lineView,rushLeader} from './src/drive/rushCam.js'
import {lessons,lessonSource} from './src/drive/lessons.js'
import {reconstruct} from './src/drive/recording.js'
import {decisionList,materialize,dualTape} from './src/drive/decisions.js'

const cam=new PerspectiveCamera(43,1,.12,380),point=new Vector3()
const eye=new Vector3(),target=new Vector3(),reverseEye=new Vector3(),reverseTarget=new Vector3()
let ticks=0,projections=0,distinct=false
for(const lesson of lessons){
 const game=reconstruct(lessonSource(lesson),true)
 const items=decisionList(game,lesson.mode==='Drill')
 const alt=items.find(t=>t.group===lesson.group&&t.name.startsWith(lesson.target))
 const tapes=[items[0],alt].map(item=>materialize(game,item))
 const pairs=[tapes.map(({frames})=>rushLeader(frames))]
 // Compare the automatic picks and the lesson's pinned slot defender.
 if(lesson.id==='protection')pairs.push(tapes.map(({frames})=>frames[0].players.find(p=>p.i>=11&&p.number===24).i))
 const {rows}=dualTape(...tapes)
 for(const [i,j] of pairs)for(const {frames:[a,b]} of rows){
  distinct||=i!==j
  for(const aspect of [.52,.75,.9,1,1.18,1.5,2.1,3.55]){
   cam.fov=lineView(a,i,aspect,eye,target,b,j)
   assert.equal(cam.fov,lineView(b,j,aspect,reverseEye,reverseTarget,a,i))
   assert(eye.equals(reverseEye)&&target.equals(reverseTarget))
   assert(eye.y>4&&eye.x>=-9.26)
   cam.aspect=aspect;cam.updateProjectionMatrix()
   cam.position.copy(eye);cam.lookAt(target);cam.updateMatrixWorld()
   for(const p of [a.players[0],a.players[i],b.players[0],b.players[j]])for(const y of [0,2.2]){
    point.set(p.x,y,p.z).project(cam)
    assert(Math.abs(point.x)<1&&Math.abs(point.y)<1&&Math.abs(point.z)<1,lesson.id+' '+a.step+' '+b.step)
    projections++
   }
  }
  ticks++
 }
}
assert(distinct)
console.log('Verified shared pass rush framing on',ticks,'ticks and',projections,'projections')
