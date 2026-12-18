import assert from 'node:assert/strict'
import {capture,compareCoverages,compareThrows,makeSnap,recordMoment,snap,throwTo,tick,TICK} from './src/drive/engine.js'
import {hot} from './src/drive/audible.js'
import {compareMoves} from './src/drive/branches.js'
import {compareRoutes} from './src/drive/restore.js'
import {advanceReplay} from './src/drive/spacing.js'
import {recordDrop,schedule,timedThrow} from './src/drive/timing.js'

// ReplayMoments jumps to the first frame carrying each event. Verify those
// frames against simulation timestamps independently of the recording policy.
let tapes=0
const offGrid=new Set()
function check(name,{frames,verdict},tryPlay=false){
  const first=frames[0],last=frames.at(-1)
  assert.deepEqual(last.verdict,verdict,name)
  assert.equal(last.time,verdict.time,name)
  const steps=new Set()
  for(const [i,f] of frames.entries()){
    assert.equal(f.tryPlay,tryPlay,name)
    if(i)assert(f.time>frames[i-1].time,name+' duplicate or reversed time')
    steps.add(f.step)
  }
  // Extra snapshots should not shift the regular 30 Hz recording cadence.
  for(let n=first.step;n<last.step;n+=4)assert(steps.has(n),name+' missing tick '+n)
  for(const [event,when] of [
    ['release',f=>f.throw?.t], [last.throw?'catch':'handoff',f=>f.catchTime],
    ['contact',f=>f.contact?.from], ['whistle',f=>f.verdict?.time]
  ]){
    const time=when(last)
    // A cut replay starts with an earlier release and catch already in state.
    if(time==null||time<first.time)continue
    const index=frames.findIndex(f=>when(f)!=null)
    const label=name+' '+event
    assert.equal(frames[index].time,time,label)
    assert.equal(advanceReplay(frames,0,time-first.time),index,label)
    if(index)assert(advanceReplay(frames,0,time-first.time-TICK)<index,label+' appeared early')
    if((frames[index].step-first.step)%4)offGrid.add(event)
  }
  tapes++
}

function play(config,pass=false){
  let s=makeSnap({game:true,spot:26,...config})
  if(pass)s=makeSnap(hot(s,2,'slant'))
  s.tryPlay=!!config.tryPlay
  snap(s)
  const frames=[capture(s)],drop={start:capture(s),inputs:[]}
  let release,cut
  while(!s.verdict){
    if(pass&&s.step===109)assert(throwTo(s,3))
    recordDrop(drop,s,{})
    tick(s)
    if(s.throw?.t===s.time)release=capture(s)
    if(!cut&&s.phase==='carry'&&s.time>s.catchTime)cut=capture(s)
    if(recordMoment(s))frames.push(capture(s))
  }
  check('live '+s.verdict.play,{frames,verdict:s.verdict},s.tryPlay)
  return {s,release,cut,drop}
}

const pass=play({concept:0,scheme:0,seed:1},true)
assert(pass.release&&pass.cut)
const restored=compareRoutes(pass.s)
assert.equal(restored.length,2)
for(const a of restored)check('routes '+a.kind,a)
const throws=compareThrows(pass.release)
assert.equal(throws.length,5)
for(const a of throws)check('target '+a.i,a)

const run=play({concept:3,scheme:0,seed:0})
for(const origin of [pass.cut,run.cut]){
  assert(origin.step%4,'cut must start between regular samples')
  const moves=compareMoves(origin)
  assert.equal(moves.length,4)
  for(const a of moves)check('cut '+a.kind,a)
}

const sack=play({concept:0,scheme:3,seed:1})
assert.equal(sack.s.verdict.play,'Sack')
assert(!sack.release)
for(const {s,drop} of [pass,sack]){
  const rows=schedule(s,drop)
  assert.equal(rows.length,5)
  for(const row of rows)check('timing '+row.command,timedThrow(drop,row,3,true))
}

for(const tryPlay of [false,true]){
  const {s}=play({defend:true,concept:0,scheme:0,seed:0,tryPlay,spot:tryPlay?98:26,distance:tryPlay?2:10})
  const coverages=compareCoverages(s)
  assert(coverages.length>1)
  for(const a of coverages)check('coverage '+a.name,a,tryPlay)
}
assert.deepEqual(offGrid,new Set(['release','catch','handoff','contact','whistle']))
console.log('Verified exact event timestamps and playback seeks on',tapes,'replay tapes')
