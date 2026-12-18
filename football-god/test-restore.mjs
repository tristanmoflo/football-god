import assert from 'node:assert/strict'
import {makeSnap,snap,tick,throwTo} from './src/drive/engine.js'
import {audible,hot} from './src/drive/audible.js'
import {compareRoutes} from './src/drive/restore.js'

// Each live throw uses stick input. Check every replay frame against a
// fresh unsteered simulation with a command at the known input tick.
const trials=[
  // huddle, final call, shell, spot, receiver, command step
  [0,1,4,43,2,117],
  [9,7,2,81,5,96],  // first read after a play fake
  [4,5,1,98,1,86],  // two-point try
  [6,10,5,73,4,107],
  [0,0,0,35,3,155],
  [0,1,4,43,2,34]   // first read after a regular snap
]
for(const [base,concept,scheme,spot,target,step] of trials){
  const config={concept:base,scheme,spot,seed:37,defender:21,game:true,down:3,distance:7}
  const changed=audible(makeSnap(config),concept)
  const adjusted=hot(hot(changed,target,'slant'),target===5?4:5,'flat')
  const start=cfg=>{
    const s=makeSnap(cfg)
    s.tryPlay=spot===98
    snap(s)
    return s
  }
  const live=start(adjusted)
  while(!live.verdict){
    if(live.step===step)assert(throwTo(live,target))
    tick(live,{z:1})
  }
  const before=structuredClone(live)
  const results=compareRoutes(live)
  assert.deepEqual(results.map(r=>[r.name,r.kind]),[['Your routes','hot'],['Original routes','stock']])
  assert.deepEqual(compareRoutes(live),results)
  assert.deepEqual(live,before)
  for(const {kind,frames,verdict} of results){
    const expected=start(kind==='hot'?adjusted:{...config,concept})
    for(const frame of frames){
      while(expected.step<frame.step&&!expected.verdict){
        if(expected.step===step)assert(throwTo(expected,target))
        tick(expected)
      }
      assert.deepEqual(frame,expected)
      assert(frame.step%4===0||frame.verdict||frame.time===frame.throw?.t||frame.time===frame.catchTime||frame.time===frame.contact?.from)
    }
    const last=frames.at(-1)
    assert.equal(frames.find(f=>f.throw)?.time,last.throw.t)
    assert.deepEqual(last.verdict,verdict)
    assert.deepEqual(verdict,expected.verdict)
    assert.equal(last.releaseInfo.time,live.releaseInfo.time)
    assert.equal(last.releaseInfo.target,target)
  }
}

// Rolling away from a blitz bought time in the live snap. Neither
// unsteered branch can get this throw off.
const late=makeSnap(hot(makeSnap({scheme:5}),2,'corner'))
snap(late)
while(!late.verdict){
  if(late.step===325)assert(throwTo(late,2))
  tick(late,{z:1})
}
assert(late.releaseInfo)
const sacks=compareRoutes(late)
assert.equal(sacks.length,2)
for(const {frames,verdict} of sacks){
  assert.equal(verdict.play,'Sack')
  assert(frames.at(-1).step<325)
  assert.equal(frames.at(-1).releaseInfo,null)
}
for(const invalid of [null,{defend:true},{kick:{}},{verdict:null},{throw:null},{releaseInfo:null},
  {adjustment:null},{adjustment:{base:1,concept:0,routes:{}}}]){
  assert.deepEqual(compareRoutes(invalid&&{...late,...invalid}),[])
}
console.log('Verified paired route replays, timing, audible baselines, try state and pre-throw sacks')
