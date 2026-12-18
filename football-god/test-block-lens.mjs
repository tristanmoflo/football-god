import assert from 'node:assert/strict'
import {Vector3,PerspectiveCamera} from 'three'
import {engagement} from './src/drive/battle.js'
import {makeSnap,snap,tick} from './src/drive/engine.js'
import {newLens,playerCamera,reframe,seekLens} from './src/drive/playerLens.js'

const eye=new Vector3(),target=eye.clone(),a=eye.clone(),b=eye.clone()
const cam=new PerspectiveCamera()

// A shoulder-width cylinder around any nearer player, including the
// opponent in the engagement, can obscure the chest of the subject.
function visible(frame,p){
 const dx=p.x-eye.x,dz=p.z-eye.z
 for(const q of frame.players){
  if(q===p)continue
  const x=q.x-eye.x,z=q.z-eye.z
  const t=(dx*x+dz*z)/(dx*dx+dz*dz)
  if(t>0&&t<1&&Math.hypot(x-dx*t,z-dz*t)<.36)return false
 }
 return true
}

let contacts=0,views=0,clear=0,side=0,wide=0,both=0,focus=0
for(const concept of [0,2,4,5,6,7,10,12,3,8,9,11]){
 const s=makeSnap({concept,seed:concept*5})
 snap(s)
 while(!s.verdict&&s.time<2.8){
  tick(s)
  if(s.time<.3||s.step%8)continue
  for(const p of s.players.slice(6,11)){
   const hit=engagement(s,p)
   if(!hit||hit.score<.9||hit.q.i>=15)continue
   const other=engagement(s,hit.q)
   if(!other||other.q!==p||other.score<.9)continue
   contacts++
   for(const [first,second] of [[p,hit.q],[hit.q,p]]){
    const lens=newLens(s,first.i)
    const manual=Object.freeze(reframe(lens,.45,.06,.86))
    assert.equal(seekLens(manual,s),manual)
    for(const aspect of [16/9,.58]){
     cam.fov=playerCamera(s,lens,aspect,eye,target)
     cam.aspect=aspect
     cam.updateProjectionMatrix()
     cam.position.copy(eye)
     cam.lookAt(target)
     cam.updateMatrixWorld()
     a.set(first.x,1.3,first.z).project(cam)
     b.set(second.x,1.3,second.z).project(cam)
     const onScreen=Math.max(Math.abs(a.x),Math.abs(b.x),Math.abs(a.y),Math.abs(b.y))<1
     const dx=second.x-first.x,dz=second.z-first.z
     const x=eye.x-first.x,z=eye.z-first.z
     const cross=Math.abs(dx*z-dz*x)/(Math.hypot(x,z)*Math.hypot(dx,dz))
     const seen=visible(s,first),open=seen&&visible(s,second)
     // Projected horizontal separation as a fraction of image height.
     const apart=Math.abs(a.x-b.x)*aspect/2>=.20
     views++
     if(seen)focus++
     if(open)clear++
     if(cross>=Math.sin(Math.PI/3))side++
     if(onScreen&&apart)wide++
     if(onScreen&&apart&&open)both++
    }
   }
  }
 }
}
console.log('Block camera',contacts,'engagements,',views,'views,',focus,'clear focus,',
 clear,'both sightlines,',side,'side views,',wide,'separated,',both,'clear and separated')
// The single-subject camera kept both sightlines clear in 92.3% of
// these views, with 72.9% also showing at least .20 frame-height lateral
// separation. Allow some variation as the movement model evolves.
assert(contacts>=1000)
assert(focus/views>.995,'Selected lineman obscured')
assert(clear/views>.98,'Opponent hidden by an intervening player')
assert(side/views>.70,'Too many end-on views of the block')
assert(both/views>.82,'Both linemen must be visible and separated')
