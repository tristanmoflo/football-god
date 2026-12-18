import assert from 'node:assert/strict'
import {makeSnap,snap,tick,calls,EDGE,throwTo,compareThrows,capture} from './src/drive/engine.js'
import {audible,hot,hotRoutes,checks,look} from './src/drive/audible.js'
import {trialFrom} from './src/drive/series.js'
import {newMatch,settlePlay} from './src/drive/match.js'

let checked=0
for(const [concept,c] of calls.entries()){
 for(let scheme=0;scheme<6;scheme++){
  const initial=makeSnap({concept,scheme})
  assert(checks(concept).length>=2)
  for(const [id,dest] of calls.entries()){
    const change=audible(initial,id)
    if(c.set!==dest.set){assert.equal(change,null);continue}
    const revised=makeSnap(change)
    assert.equal(revised.concept,id)
    assert.deepEqual(revised.players,initial.players)
    assert.equal(revised.scheme,scheme)
    assert.deepEqual(look(initial),look(revised))
    assert.deepEqual(makeSnap(audible(revised,concept)),initial)
  }
  if(c.run){assert.equal(hot(initial,5,'flat'),null);continue}
  for(let i=1;i<=5;i++)for(const [kind] of hotRoutes){
    const base=makeSnap({concept,scheme,spot:[1,15,51,80,96,99.9][scheme]})
    const changed=makeSnap(hot(base,i,kind))
    assert.deepEqual(changed.players,base.players)
    assert(Object.isFrozen(changed.adjustment.routes))
    assert.equal(changed.adjustment.routes[i],kind)
    for(const [j,path] of changed.paths.entries()){
      if(i!==j+1)assert.deepEqual(path,base.paths[j])
      assert(path.length>1&&path.every((p,k)=>p.x<=107&&Math.abs(p.z)<EDGE&&(!k||p.s>path[k-1].s)))
    }
    assert.deepEqual(makeSnap(hot(changed,i,null)),base)
    checked++
  }
 }
}
const s0=makeSnap({scheme:2})
for(const s of [{...s0,defend:true},{...s0,kick:{}},{...s0,phase:'dead'},{...s0,phase:'read'}]){
 assert.equal(hot(s,1,'curl'),null)
 assert.equal(audible(s,2),null)
}
for(const bad of [0,-1,'1',1.25,6,NaN])assert.equal(hot(s0,bad,'go'),null)
assert.equal(hot(s0,3,'invalid'),null)
const s=makeSnap(hot(hot(audible(s0,1),2,'slant'),5,'flat'))
assert.equal(s.adjustment.base,0)
const initial=capture(s)
snap(s)
let release
while(!s.verdict){
 if(s.phase==='read'&&s.time>.9)throwTo(s,2)
 tick(s)
 if(s.throw&&!release)release=capture(s)
}
assert(release)
assert(compareThrows(release).every(a=>a.frames.every(f=>f.adjustment===s.adjustment)))
const final=settlePlay(newMatch(),s,false)
const retry=makeSnap(trialFrom(JSON.parse(JSON.stringify(final)),0))
assert.deepEqual(retry.paths,initial.paths)
assert.deepEqual(retry.adjustment,initial.adjustment)
console.log('Verified',checked,'hot route assignments, formation locks, alternate throws and game retries')
