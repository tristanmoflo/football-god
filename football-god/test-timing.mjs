import assert from 'node:assert/strict'
import {capture,makeSnap,snap,throwTo,tick,calls,TICK,compareThrows} from './src/drive/engine.js'
import {hot} from './src/drive/audible.js'
import {recordDrop,schedule,timedThrow,bestRead,compareOutcome,readLabel} from './src/drive/timing.js'

let throws=0,sacks=0,late=0,early=0,passed=0
for(const scheme of [0,1,2,3,4,5])for(const concept of calls.keys()){
 if(calls[concept].run)continue
 const n=scheme+concept,spot=[9,44,74,96][n%4],seed=37+n
 const config=hot(makeSnap({scheme,concept,spot,seed,down:4}),2,'corner')
 const s=makeSnap(config)
 snap(s)
 const drop={start:capture(s),inputs:[]}
 let at
 while(!s.verdict){
  if(s.step>=[0,125,225,900][n%4]&&s.phase==='read')throwTo(s,1+seed%5)
  const input={z:Math.cos(s.time*3)*.65,x:Math.sin(s.time*6)*.72}
  recordDrop(drop,s,input)
  tick(s,input)
  if(s.throw?.t===s.time)at=capture(s)
 }
 const before=JSON.stringify([s,drop])
 const rows=schedule(s,drop)
 if(!rows.length){
  assert(!at&&!['Sack','Throw clock expired'].includes(s.verdict.play))
  continue
 }
 assert.equal(rows.length,5)
 assert.equal(rows.filter(r=>r.original).length,Number(!!at))
 if(at)throws++
 else sacks++
 const options=at&&compareThrows(at)
 for(const row of rows){
  if(row.time<s.releaseInfo?.time)early++
  if(row.time>s.releaseInfo?.time)late++
  for(let i=1;i<=5;i++){
   const result=timedThrow(drop,row,i)
   const replay=timedThrow(drop,row,i,true)
   assert.deepEqual(result.verdict,replay.verdict)
   assert(replay.frames[0].time===0&&replay.frames.at(-1).verdict)
   if(row.original){
    assert.equal(result.release,at.time)
    assert.deepEqual(result.verdict,options[i-1].verdict)
    assert.equal(result.space,options[i-1].space)
    assert.equal(result.pressure,at.releaseInfo.pressure)
    if(i===s.target){
     const f=replay.frames.find(f=>f.time===at.time)
     assert.deepEqual(f.players,at.players)
     assert.deepEqual(f.throw,at.throw)
    }
   }
   if(result.release!=null)assert(Math.abs(result.release-row.time)<TICK/2)
   passed++
  }
 }
 assert.equal(JSON.stringify([s,drop]),before)
}
assert(throws&&sacks&&early&&late)
const attempt=makeSnap({scheme:0,concept:1,game:true,seed:1,spot:98,distance:2,down:1})
attempt.tryPlay=true
snap(attempt)
while(!attempt.throw){
 assert(!attempt.verdict)
 if(attempt.step===110)assert(throwTo(attempt,3))
 tick(attempt)
}
const attempts=compareThrows(attempt)
assert.deepEqual(attempts.map(a=>readLabel(a.verdict,true)),['NO','NO','2PT','2PT','2PT'])
assert(attempts.every(a=>a.frames.every(f=>f.tryPlay)))

// Use the engine's exact spot before displaying rounded yards or points.
function gridThrow(concept,seed,target,command=139,tryPlay=false){
 const start=makeSnap({concept,seed,scheme:0,spot:tryPlay?98:1,down:tryPlay?1:4,distance:tryPlay?2:10})
 start.tryPlay=tryPlay
 return timedThrow({start,inputs:[]},{command,time:(command+Math.ceil(.18/TICK))*TICK},target).verdict
}
const short=gridThrow(6,17,5)
assert(short.downs&&Math.round(short.gain)===10)
assert.equal(readLabel(short),'SHORT')
assert.equal(readLabel(gridThrow(6,17,2)),'PBU')
const pickSix=gridThrow(0,2,3)
assert(pickSix.turnover&&pickSix.spot===0)
assert.equal(readLabel(pickSix),'PICK 6')
assert.equal(readLabel(pickSix,true),'NO')
const endZonePick=gridThrow(2,1017,1,201,true)
assert(endZonePick.turnover&&endZonePick.spot===100)
assert.equal(readLabel(endZonePick),'INT')
assert.equal(readLabel(endZonePick,true),'NO')

const gain={gain:9},pick={gain:44,turnover:true},first={gain:1,first:true},td={gain:1,touch:true}
assert(compareOutcome(td,first)<0&&compareOutcome(first,gain)<0&&compareOutcome(gain,pick)<0)
assert.equal(bestRead([{i:1,verdict:first},{i:2,verdict:first}],2).i,2)
assert.equal(bestRead([{kind:'timing',release:null,verdict:gain}]),undefined)
console.log('Verified',passed,'timing branches from',throws,'throws and',sacks,'sacks or clock expirations')
