import assert from 'node:assert/strict'
import {makeSnap,snap,tick,capture,skillMove} from './src/drive/engine.js'
// Isolate the in-memory fallback from tests that intentionally disable storage.
import {practiceLog,recordPractice,moveStats} from './src/drive/practice.js?move-log'

function run(kind,concept=3,scheme=0){
  const s=makeSnap({concept,scheme,seed:0})
  snap(s)
  while(s.phase!=='carry'&&!s.verdict&&s.time<4)tick(s)
  assert.equal(s.phase,'carry')
  const origin=capture(s)
  if(kind)assert(skillMove(s,kind))
  while(!s.verdict&&s.time<18)tick(s)
  assert(s.verdict)
  return {s,origin}
}

const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
const disk=new Map(),key='football-god.practice.v1'
try{
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>disk.get(k),setItem:(k,v)=>disk.set(k,v)
  }})
  // A pre-move record survives a round trip and contributes no move samples.
  const legacy=recordPractice(run(null).s).rows[0]
  assert(!('move' in legacy))
  assert.deepEqual(moveStats([legacy]),[])
  const expected=[]
  for(const {s,origin} of [run('right'),run('left'),run('burst',9),run('left',8,1)]){
    recordPractice(s,origin)
    expected.push({kind:s.skill.kind,from:origin.time,gain:s.verdict.spot-origin.ball.x})
  }
  const saved=JSON.parse(disk.get(key))
  assert.deepEqual(saved.slice(1).map(r=>r.move),expected)
  assert.deepEqual(practiceLog(),{rows:saved,volatile:false})
  const [,right,a,burst,b]=saved
  const summary=moveStats(saved)
  assert.deepEqual(summary.map(m=>[m.kind,m.n]),[['left',2],['burst',1],['right',1]])
  assert.equal(summary[0].avg,(a.gain+b.gain)/2)
  assert.equal(summary[0].after,(a.move.gain+b.move.gain)/2)
  const filtered=moveStats(saved.filter(r=>r.concept===3&&r.scheme===0))
  assert.deepEqual(filtered.map(m=>[m.kind,m.n,m.after]),[['left',1,a.move.gain],['right',1,right.move.gain]])

  // Invalid move data must not lose adjacent valid and legacy rows.
  const invalid=[{kind:'spin'},{from:-1},{from:a.elapsed+1},{from:null},{gain:'4'}]
    .map(patch=>({...a,move:{...a.move,...patch}}))
  invalid.push({...a,defend:true,defender:19})
  disk.set(key,JSON.stringify([legacy,...invalid,...saved.slice(1)]))
  assert.deepEqual(practiceLog().rows,saved)

  // A missing or stale input frame cannot be treated as zero yards.
  const {s,origin}=run('burst',9)
  for(const point of [undefined,{...origin,time:origin.time+1},{...origin,ball:{x:NaN}}]){
    recordPractice(s,point)
    assert.equal(practiceLog().rows.at(-1).move.gain,null)
  }
  const mixed=moveStats(practiceLog().rows).find(m=>m.kind==='burst')
  assert.equal(mixed.n,4)
  assert.equal(mixed.avg,burst.gain)
  assert.equal(mixed.after,null)
}finally{
  if(previous)Object.defineProperty(globalThis,'localStorage',previous)
  else delete globalThis.localStorage
}
console.log('Practice move storage, validation, filters and missing origins passed')
