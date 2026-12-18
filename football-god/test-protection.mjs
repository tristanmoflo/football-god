import assert from 'node:assert/strict'
import {makeSnap,tick,snap,throwTo,nearest,capture,calls,PRESSURE_YARDS,TICK} from './src/drive/engine.js'
import {normalize,protect,hot,audible} from './src/drive/audible.js'
import {recordDrop} from './src/drive/timing.js'
import {protectionReview} from './src/drive/protectionReview.js'
import {canSlide,protections} from './src/drive/protection.js'
import {compareRoutes} from './src/drive/restore.js'
import {trialFrom} from './src/drive/series.js'
import {shells} from './src/drive/defense.js'
assert.equal(protect(makeSnap({defend:true}),'left'),null)
assert.equal(protect(makeSnap({concept:3}),'left'),null)
assert.equal(protect(makeSnap({concept:7}),'left'),null)
assert.equal(protect(makeSnap(),1),null)
assert.equal(normalize(1,{concept:1,base:1,slide:'bogus'}),null)
let n=0,stops=0
for(const [concept,c] of calls.entries()){
 if(!canSlide(concept))continue
 for(const [scheme,shell] of shells.entries()){
  for(const [side] of protections){
   const initial=makeSnap({concept,scheme,seed:3+concept})
   const s=makeSnap(hot(protect(initial,side),1,'go'))
   const original=JSON.stringify(s)
   assert.equal(normalize(concept,s.adjustment).slide??'base',side)
   assert.equal(protect(s,'base').adjustment.routes[1],'go')
   assert.equal(audible(s,concept).adjustment,null)
   const record={seed:s.seed,call:c.name,scheme:shell,awayBall:false,spot:s.spot,distance:s.distance,down:s.down,adjustment:s.adjustment}
   const trial=trialFrom({records:[record]},0)
   assert.deepEqual(makeSnap(trial).passSet,s.passSet)
   if(s.passSet){
    const jobs=s.passSet.jobs.filter(i=>i>=0)
    assert.equal(jobs.length,new Set(jobs).size)
    assert.equal(jobs.includes(16),[3,5].includes(scheme)&&s.passSet.sign*s.players[16].homeZ>0)
    assert(Object.isFrozen(s.passSet.sets))
   }
   snap(s);assert.equal(protect(s,'left'),null)
   const drop={start:capture(s),inputs:[]}
   let first=null
   while(!s.verdict){
    if(s.step===189)throwTo(s,3)
    const control=s.phase==='read'&&s.time<.95?{x:-.19,z:.23}:{}
    recordDrop(drop,s,control)
    tick(s,control)
    if(!first&&!s.throw&&nearest(s,0).distance<=PRESSURE_YARDS)first=s.time
   }
   const final=JSON.stringify(s)
   const options=protectionReview(s,drop)
   assert.equal(options.length,3)
   const main=options.find(p=>p.selected)
   assert.equal(main.side,side)
   assert.equal(main.stop.time,s.releaseInfo?.time??s.contact.from)
   if(first&&first<main.stop.time)assert.equal(main.first.time,first)
   for(const p of options){
    assert(p.frames.every((f,j)=>!j||f.time>p.frames[j-1].time))
    assert.equal(p.frames[p.index].time,p.stop.time)
    if(p.first){
     assert.equal(p.frames[p.first.index].time,p.first.time)
     assert(nearest(p.frames[p.first.index],0).distance<=PRESSURE_YARDS)
    }
    assert.equal(p.frames[0].adjustment.routes[1],'go')
    for(const f of p.frames)assert(f.players.every(v=>Number.isFinite(v.x+v.z)))
   }
   if(s.releaseInfo)for(const branch of compareRoutes(s)){
    assert.deepEqual(branch.frames[0].passSet,s.passSet)
   }
   if(scheme===3&&!s.throw){
     const pickup=s.players[16].homeZ<0?'left':'right'
     assert(options.find(p=>p.side===pickup).stop.time>options[1].stop.time)
     stops++
   }
   assert.equal(JSON.stringify(s),final)
   assert.equal(JSON.stringify(makeSnap(hot(protect(initial,side),1,'go'))),original)
   n++
  }
 }
}
assert(stops>0)
// A quarterback can cross the line after a legal throw command but
// before the release. Keep the windup unless pressure ends the drop first.
{
 const s=makeSnap({concept:0,scheme:0,seed:3})
 snap(s)
 const drop={start:capture(s),inputs:[]}
 const control={x:1,z:0},command=116
 let runAt=null
 while(!s.verdict){
  if(s.step===command)assert.equal(throwTo(s,3),true)
  recordDrop(drop,s,control)
  tick(s,control)
  if(s.phase==='carry')runAt??=s.time
 }
 assert.equal(s.verdict.play,'Scramble')
 assert.equal(s.target,0)
 assert.equal(s.throw,null)
 assert(runAt>=s.throwAt&&runAt<s.throwAt+TICK)
 const plans=protectionReview(s,drop)
 assert.equal(plans.length,3)
 for(const plan of plans){
  const winding=plan.frames.find(f=>f.phase==='windup')
  if(plan.stop.time<=command*TICK){
   assert.equal(plan.selected,false)
   assert.equal(plan.stop.signal,'Contact')
   assert.equal(winding,undefined)
   continue
  }
  assert.equal(winding?.target,3)
  assert.equal(winding.throwAt,s.throwAt)
  if(plan.selected){
   assert.equal(plan.stop.signal,'Run')
   assert.equal(plan.stop.time,runAt)
  }
 }
}
console.log('Verified',n,'pass sets including',stops,'slot blitzes stopped before a throw')
