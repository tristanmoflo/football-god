import assert from 'node:assert/strict'
import {makeSnap,calls,snap,tick,throwTo,skillMove,capture,compareThrows,compareCoverages,recordMoment,TICK} from './src/drive/engine.js'
import {compareMoves} from './src/drive/branches.js'
import {canSlide} from './src/drive/protection.js'
import {compareRoutes} from './src/drive/restore.js'
import {options} from './src/drive/short.js'
import {hot} from './src/drive/audible.js'
import {recordDrop} from './src/drive/timing.js'
import {decisionList,hasDecisions,materialize,dualTape,rowAt,turningPoint} from './src/drive/decisions.js'
const groups=new Set()
let tested=0,total=0,steps=0
for(let round=0;round<3;round++)for(const [concept,c] of calls.entries()){
 const drill=options.includes(concept)&&round===0
 const cfg={concept,scheme:(concept+round)%6,seed:concept*7+round,defend:round===2}
 const s=makeSnap(round===1&&canSlide(concept)?hot(makeSnap(cfg),1,'go'):cfg)
 snap(s)
 const g={s,record:[capture(s)],actual:[capture(s)]}
 if(!s.defend&&!c.run)g.drop={start:capture(s),inputs:[]}
 while(!s.verdict){
  if(round===1&&!g.cutPoint&&s.phase==='carry'){
   const at=capture(s)
   if(skillMove(s,'left')){
    g.cutPoint=at
    if(g.record.at(-1)?.step===s.step)g.record.pop()
    g.actual[s.step]=capture(s)
    g.record.push(g.actual[s.step])
   }
  }
  if(!s.defend&&s.step===(round===0?153:191)&&concept!==2)throwTo(s,3)
  const input={x:s.phase==='carry'?.94:0,z:s.step%180<90?.18:-.14}
  if(g.drop)recordDrop(g.drop,s,input)
  tick(s,input)
  g.actual.push(capture(s))
  if(recordMoment(s))g.record.push(g.actual[s.step])
  if(s.throw?.t===s.time)g.release=capture(s)
 }
 if(s.defend)g.choices=compareCoverages(s)
 else if(g.release)g.choices=compareThrows(g.release)
 if(s.adjustment&&g.release)g.routeChoices=compareRoutes(s)
 if(g.cutPoint)g.moves=compareMoves(g.cutPoint)
 const snapBefore=JSON.stringify(s)
 const items=decisionList(g,drill)
 assert.equal(hasDecisions(g,drill),items.length>1)
 if(!items.length)continue
 assert.equal(new Set(items.map(item=>item.id)).size,items.length)
 assert.equal(items.filter(v=>v.suggested).length,1)
 const left=materialize(g,items[0])
 for(const branch of items.slice(1)){
  if(branch.slot&&branch.i!==3&&concept!==0)continue
  const right=materialize(g,branch)
  groups.add(right.group)
  const context=[concept,round,right.group,right.name].join('/')
  assert.deepEqual(right.verdict,right.source.verdict,context)
  for(const sample of right.source.frames){
   const f=right.frames[sample.step]
   assert.equal(f.time,sample.time,context)
   assert.equal(f.phase,sample.phase,context)
   assert.deepEqual(f.ball,sample.ball,context)
   for(let p=0;p<22;p++){
    assert.equal(f.players[p].x,sample.players[p].x,context)
    assert.equal(f.players[p].z,sample.players[p].z,context)
   }
  }
  const pair=dualTape(left,right),{rows,separation,moments}=pair
  assert.equal(rows.length-1,Math.max(left.frames.length,right.frames.length)-1)
  assert(turningPoint(pair)>=0&&turningPoint(pair)<rows.length)
  if(separation)assert(separation.index<=Math.min(left.frames.length,right.frames.length)-1)
  for(const events of moments)for(const e of events)assert.equal(rows[rowAt(rows,e.step)].time,e.time)
  for(let i=rows.length-1;i>=0;i--){
   const {step,time,frames}=rows[i]
   assert.equal(step,i)
   assert.equal(time,step*TICK)
   for(const [side,v] of frames.entries()){
    if(v.verdict)assert.equal(v,[left,right][side].frames.at(-1))
    else assert.equal(v.time,time,context)
   }
   steps++
  }
  tested++
 }
 assert.equal(JSON.stringify(s),snapBefore)
 total++
}
for(const name of ['Protection','Target','Throw timing','Run after possession','Play call','Routes','Coverage'])assert(groups.has(name),name)
console.log('Verified',tested,'two-way replays across',total,'snaps,',steps,'physics ticks and',groups.size,'decision families')
