import assert from 'node:assert/strict'
import {makeSnap,snap,tick,throwTo,skillMove,EDGE} from './src/drive/engine.js'
import {compareMoves} from './src/drive/branches.js'

// Reach the decision through live controls, including steering before the cut.
function playTo(concept,delay){
  const s=makeSnap({concept,seed:0,down:4,distance:3})
  snap(s)
  while(s.phase!=='carry'&&!s.verdict&&s.time<4){
    if(concept===1&&s.time>=.88)throwTo(s,3)
    tick(s,concept===0?{x:1}:{})
  }
  for(let i=0;i<delay;i++)tick(s,{x:.9,z:.24})
  assert.equal(s.phase,'carry')
  return s
}

const start=playTo(3,1)
assert.deepEqual(compareMoves(null),[])
for(const patch of [{phase:'read'},{skill:{}},{defend:true},{verdict:{}},{contact:{}},
                    {kick:{}},{carrier:-1},{carrier:2.5},{carrier:11}]){
  assert.deepEqual(compareMoves({...start,...patch}),[])
}

// Compare each replay with an independent snap. At 120 Hz a move can
// happen between 30 Hz frames. The first frame must be the exact decision.
let checked=0
for(const [concept,delay] of [[3,1],[0,38],[1,13],[8,78],[9,13]]){
  const origin=playTo(concept,delay)
  const before=structuredClone(origin)
  const trials=compareMoves(origin)
  assert.deepEqual(origin,before)
  assert.deepEqual(trials.map(t=>t.kind),['none','left','burst','right'])
  assert.deepEqual(trials.map(t=>t.name),['No move','Cut left','Burst','Cut right'])
  if(concept===0)assert.deepEqual(trials.map(t=>t.verdict.first),[false,false,true,false])
  if(concept===8)assert.deepEqual(trials.map(t=>t.verdict.first),[false,true,false,false])
  for(const {kind,frames,verdict} of trials){
    const live=playTo(concept,delay)
    if(kind!=='none')assert(skillMove(live,kind))
    for(let i=0;i<frames.length;i++){
      if(i){
        assert(!live.verdict)
        const delta=frames[i].step-live.step
        assert(delta>0&&delta<=4)
        for(let j=0;j<delta&&!live.verdict;j++)tick(live)
        assert((live.step-origin.step)%4===0||live.verdict||live.time===live.contact?.from)
      }
      assert.deepEqual(frames[i],live)
      checked++
    }
    assert(live.verdict)
    assert.deepEqual(verdict,live.verdict)
  }
  // A later live cut and held input cannot change the finished replays.
  assert(skillMove(origin,'right'))
  while(!origin.verdict)tick(origin,{x:.75,z:1})
  assert.deepEqual(trials,compareMoves(before))
}

// Even if the whistle comes before the next recorded frame, keep the spot.
Object.assign(start.players[5],{z:EDGE-.01,vz:3})
for(const {frames,verdict} of compareMoves(start)){
  assert.deepEqual(frames.map(f=>f.step),[start.step,start.step+1])
  assert(verdict.outOfBounds)
}
console.log('Verified',checked,'carrier replay frames against independent live snaps')
