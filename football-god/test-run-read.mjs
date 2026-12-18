import assert from 'node:assert/strict'
import {makeSnap,snap,tick,capture,recordMoment,skillMove} from './src/drive/engine.js'
import {readFront,canRead,laneInput,compareLanes,lessonRun,atMesh} from './src/drive/laneRead.js'
import {decisionList,materialize} from './src/drive/decisions.js'
import {recordControl,encodeSnap,reconstruct,validClip} from './src/drive/recording.js'

const same=(a,b)=>{
 assert.equal(a.step,b.step)
 assert.deepEqual(a.verdict,b.verdict)
 assert.deepEqual(a.ball,b.ball)
 for(const p of a.players){
  const q=b.players[p.i]
  assert.equal(p.x,q.x);assert.equal(p.z,q.z)
 }
}
for(const cfg of [{concept:1},{concept:3,defend:true},{concept:9,kick:{}}]){
 const s=makeSnap(cfg)
 if(cfg.kick)s.kick=cfg.kick
 assert(!canRead(s))
 assert.equal(readFront(s),null)
}
let checks=0,comparisons=0
for(const concept of [3,8,9,11])for(const scheme of [0,1,2,3])for(const seed of [2,35,102]){
 const s=makeSnap({...lessonRun,scheme,concept,seed,spot:seed===35?1:seed===102?98:41})
 const laneChoice=seed%3
 assert(canRead(s))
 assert(!readFront(s))
 snap(s)
 const g={s,record:[capture(s)],actual:[capture(s)],controls:[],laneChoice}
 function step(input){
  recordControl(g,input)
  tick(s,input)
  g.actual.push(capture(s))
  if(recordMoment(s))g.record.push(capture(s))
 }
 while(!atMesh(s)&&!s.verdict)step({})
 assert(atMesh(s))
 const prior=JSON.stringify(s)
 const front=readFront(s)
 g.read=front
 assert.equal(front.gates.length,3)
 for(const [i,gate] of front.gates.entries()){
  assert.equal(i,gate.index)
  if(i)assert(gate.z>front.gates[i-1].z)
  assert.equal(gate.defender.distance,Math.min(...s.players.slice(11).map(p=>Math.hypot(p.x-gate.x,p.z-gate.z))))
 }
 g.lanes=compareLanes(s,front)
 assert.equal(JSON.stringify(s),prior)
 for(const b of g.lanes){
  same(b.frames[0],s)
  assert(b.frames.at(-1).verdict)
 }
 while(!s.verdict){
  const input=laneInput(s,front.gates[laneChoice])
  if(input.x!=null)assert(Math.abs(Math.hypot(input.x,input.z)-1)<1e-10)
  step(input)
 }
 same(s,g.lanes[laneChoice].frames.at(-1))
 const data=encodeSnap(g,'Practice')
 assert.equal(data.cfg.laneChoice,laneChoice)
 assert(!validClip({...data,cfg:{...data.cfg,laneChoice:3}}))
 assert(!reconstruct({...data,cfg:{...data.cfg,laneChoice:(laneChoice+1)%3}}))
 const restored=reconstruct(JSON.parse(JSON.stringify(data)))
 assert(restored)
 same(restored.s,s)
 assert.equal(restored.laneChoice,laneChoice)
 const lanes=decisionList(restored).filter(x=>x.group==='Run lane')
 assert.equal(lanes.length,3)
 for(const item of lanes){
  const tape=materialize(restored,item).frames
  for(const f of item.frames){same(f,tape[f.step]);comparisons++}
  for(let i=0;i<front.step;i++)same(tape[i],g.actual[i])
 }
 checks++
}
// A move on the exchange overwrites that recorded frame. Guided lanes
// must branch from the untouched handoff even after loading the clip.
{
 const s=makeSnap({...lessonRun,concept:3,scheme:0,spot:1})
 snap(s)
 const g={s,record:[capture(s)],actual:[capture(s)],controls:[],laneChoice:0}
 while(!s.verdict){
  if(atMesh(s)){
   g.cutPoint=capture(s)
   g.read=readFront(s)
   g.lanes=compareLanes(g.cutPoint,g.read)
   assert(skillMove(s,'left'))
   g.actual[s.step]=capture(s)
  }
  recordControl(g,{})
  tick(s)
  g.actual.push(capture(s))
  if(recordMoment(s))g.record.push(capture(s))
 }
 const restored=reconstruct(encodeSnap(g,'Practice'))
 assert.equal(restored.s.skill.kind,'left')
 for(const [i,lane] of g.lanes.entries()){
  assert(!restored.lanes[i].frames[0].skill)
  same(restored.lanes[i].frames.at(-1),lane.frames.at(-1))
 }
}
console.log('Run reads',checks,'saved handoffs and',comparisons,'branch samples verified')
