import assert from 'node:assert/strict'
import {makeSnap,snap,tick,capture,TICK} from './src/drive/engine.js'
import {lessonRun,readFront,atMesh,laneInput,compareLanes} from './src/drive/laneRead.js'
import {motionStats,recordLanes} from './src/drive/laneStats.js'
import {traceLane,trend} from './src/drive/laneMotion.js'
import {shells} from './src/drive/defense.js'
const rows=[]
for(const concept of [3,8,9,11])for(const scheme of shells.keys()){
 const cfg={...lessonRun,concept,scheme}
 const s=makeSnap(cfg)
 snap(s)
 const actual=[capture(s)]
 while(!atMesh(s)&&!s.verdict){tick(s);actual.push(capture(s))}
 const read=readFront(s)
 const before=JSON.stringify(s)
 const lanes=compareLanes(s,read)
 for(const gate of read.gates){
  const {path,start,delta}=traceLane(actual,read,gate)
  assert.equal((read.step-start)*TICK,.2)
  assert.equal(path.length,read.step+1)
  assert.equal(path.at(-1),gate.defender.distance)
  assert(!traceLane(actual.slice(0,-1),read,gate))
  assert.equal(delta,path.at(-1)-path[start])
  const p=actual[start].players,d=p[gate.defender.i]
  const z=gate.left==null?p[gate.right].z-2.55:gate.right==null?p[gate.left].z+2.55:(p[gate.left].z+p[gate.right].z)/2
  assert.equal(path[start],Math.hypot(d.x-gate.x,d.z-z))
 }
 assert.equal(JSON.stringify(s),before)
 while(!s.verdict)tick(s,laneInput(s,read.gates[1]))
 const history=recordLanes(s,{actual,read,lanes,laneChoice:1})
 assert(history.trials.every(t=>Number.isFinite(t.delta)))
 rows.push({...cfg,lanes:history})
}
assert.deepEqual([-.1,-.099,0,.099,.1].map(trend),['Closing','Steady','Steady','Steady','Widening'])
const first=rows[0],again={...first,lanes:{...first.lanes,pick:2}}
assert.deepEqual(motionStats([first,again]),motionStats([again]))
for(const t of [NaN,Infinity,'2',null,undefined]){
 const bad=structuredClone(first)
 bad.lanes.trials[0].delta=t
 assert.equal(motionStats([bad]),undefined)
}
const {bins,n}=motionStats([...rows,...rows])
assert.equal(n,rows.length)
assert.equal(bins.reduce((a,b)=>a+b.n,0),3*n)
assert.equal(bins.reduce((a,b)=>a+b.picked,0),n)
assert(bins.every(b=>b.n>0))
console.log('Snap to handoff trajectories and deduplicated practice decisions',n,bins.map(b=>[b.label,b.n]))
