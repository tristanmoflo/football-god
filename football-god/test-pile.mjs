import {makeSnap,snap,tick,throwTo,calls,capture} from './src/drive/engine.js'
import {Vector3,Box3} from 'three'
import {createAthlete} from './src/athlete.js'
import {movement,visualBall} from './src/drive/motion.js'
import {lessons,lessonSource} from './src/drive/lessons.js'
import {encodeSnap,reconstruct} from './src/drive/recording.js'
import {decisionList,materialize} from './src/drive/decisions.js'
import assert from 'node:assert/strict'
const rig=createAthlete({pose:'live',number:25,seed:12}),ball=new Vector3()
const legs=rig.getObjectsByProperty('name','Lower leg')
const gap=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)
const pose=(s,p)=>{
 rig.userData.move(movement(s,p,visualBall(s,ball)))
 rig.updateMatrixWorld(true)
 return rig.getObjectsByProperty('name','Glove').map(o=>o.matrixWorld.elements.slice())
}
let assists=0,steps=0,late=0,knees=0,oldOverlap=0,newOverlap=0
for(const concept of calls.keys())for(let seed=0;seed<18;seed++){
 const s=makeSnap({concept,seed})
 snap(s)
 let legacy
 while(!s.verdict){
  if(s.time>1.3&&seed!==0)throwTo(s,1+seed%5)
  tick(s)
  if(!s.contact)continue
  if(!legacy){legacy=capture(s);legacy.classicWrap=true;continue}
  tick(legacy)
  const p=s.players[s.carrier],q=s.players[s.tackler]
  const clearance=t=>Math.min(...t.players.filter(x=>x.i!==s.carrier&&x.i!==s.tackler).map(x=>Math.min(gap(x,p),gap(x,q))))
  if(clearance(s)<.72)newOverlap++
  const lp=legacy.players[s.carrier],lq=legacy.players[s.tackler]
  if(legacy.players.some(x=>x!==lp&&x!==lq&&Math.min(gap(x,lp),gap(x,lq))<.72))oldOverlap++
  if(s.collapse>.8){late++;assert(clearance(s)>.79)}
  if(s.assist){
   const h=s.players[s.assist.i]
   assert(h.i>=11&&h!==q&&s.assist.from>=s.contact.from&&s.assist.closing>.94)
   assert(gap(h,p)<1.5)
   steps++
   if(s.verdict){
    assists++
    const before=pose(s,h)
    pose(s,p)
    assert.deepEqual(pose(s,h),before)
   }
  }else if(!legacy.verdict)assert.deepEqual(s.ball,legacy.ball)
  if(s.verdict&&s.collapse===1){
   pose(s,p)
   const z=new Box3().setFromObject(legs[+(s.contact.side===1)],true).min.y
   assert(z>-.012&&z<.015,'Knee above playing surface: '+z)
   knees++
  }
 }
}
assert(assists>=6&&late>1000&&knees>110&&newOverlap<.08*oldOverlap)
const lesson=lessons.find(v=>v.id==='finish')
const live=reconstruct(lessonSource(lesson),true)
assert.equal(live.s.players[live.s.assist.i].number,54)
assert(!live.s.verdict.first)
const clip=encodeSnap(live,'Practice')
assert.deepEqual(reconstruct(clip).s.assist,live.s.assist)
// Recreate the first recording format with no finish version or input digest.
function archived(cfg,mode){
 const s=makeSnap(cfg)
 s.classicWrap=true
 snap(s)
 const actual=[capture(s)]
 while(!s.verdict){tick(s);actual.push(capture(s))}
 const previous=encodeSnap({s,actual,record:actual,controls:[[0,null,null,s.startDefender,0,-1]]},mode)
 delete previous.cfg.finish
 delete previous.inputs
 const restored=reconstruct(previous)
 assert.deepEqual(restored.s.verdict,s.verdict)
 return restored
}
archived(clip.cfg,'Practice')
// Both choices would attract a second tackler under the new model.
for(const [cfg,mode,name] of [
 [{seed:2893,scheme:3,concept:1,spot:33,down:2,distance:5,defend:true},'Practice','Man free'],
 [{seed:6,scheme:0,concept:11,spot:72,down:3,distance:1},'Drill','Lead right']
]){
 const game=archived(cfg,mode)
 const choice=decisionList(game,mode==='Drill').find(item=>item.name===name)
 const last=materialize(game,choice).frames.at(-1)
 assert(last.classicWrap&&!last.assist,name)
 assert.deepEqual(last.verdict,choice.verdict)
}
console.log('Contact checks',{assists,steps,knees,late,newOverlap,oldOverlap})
