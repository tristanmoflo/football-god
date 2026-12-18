import assert from 'node:assert/strict'
import {Box3} from 'three'
import {makeSnap,snap,tick,throwTo,EDGE,calls} from './src/drive/engine.js'
import {createAthlete} from './src/athlete.js'

function run(config,at=1,target=3,steer={}){
  const s=makeSnap(config)
  assert.equal(s.players.length,22)
  assert.equal(throwTo(s,target),false)
  tick(s)
  assert.equal(s.time,0)
  assert(snap(s))
  assert(!snap(s))
  let released=false
  while(!s.verdict&&s.time<18){
    tick(s,steer)
    if(s.time>=at&&!released)released=throwTo(s,target)
    if(s.step%24===0){
      assert(s.players.every(p=>Number.isFinite(p.x+p.z+p.stride+p.heading)&&Math.abs(p.z)<EDGE+.2))
      assert(Number.isFinite(s.ball.x+s.ball.y+s.ball.z))
    }
    if(s.phase==='flight')assert(s.ball.y>=1.42)
    if(released)assert(!throwTo(s,5))
  }
  assert(s.verdict)
  assert(s.verdict.spot>=0&&s.verdict.spot<=100)
  if(!s.verdict.over){
    assert(s.verdict.down<=4&&s.verdict.distance>0)
    if(s.verdict.first)assert.equal(s.verdict.down,1)
  }
  const done=JSON.stringify(s)
  tick(s)
  assert.equal(JSON.stringify(s),done)
  return s
}
const samples=new Set()
for(let seed=1;seed<=4;seed++)for(let concept=0;concept<calls.length;concept++)for(let target=1;target<=5;target++){
  const cfg={seed,concept,down:seed,distance:seed+1,spot:seed===4?97:25}
  const s=run(cfg,1.35,target)
  samples.add(s.verdict.play)
  assert.deepEqual(run(cfg,1.35,target).verdict,s.verdict)
  if(calls[concept].run)assert(!s.throw)
  if(s.releaseInfo)assert.equal(s.releaseInfo.windows.length,5)
}
assert(run({spot:2},99).verdict.safety)
assert(run({down:4},99).verdict.downs)
assert(run({spot:96,down:3,distance:4},1.2,2).distance===4)
assert(run({},99,1,{x:1}).carrier===0)
assert(samples.has('Complete')&&samples.has('Run')&&samples.has('Intercepted'))
const model=createAthlete({number:84,pose:'live'})
for(const pace of [0,3,6,9])for(let n=0;n<16;n++){
  model.userData.move({t:n/10,stride:n*Math.PI/8,pace,receiving:0})
  model.updateMatrixWorld()
  const b=new Box3().setFromObject(model,true)
  assert(b.min.y>-.025&&b.min.y<.22&&b.max.y>1.5&&b.max.y<2.35)
}
console.log('Drive checks passed',Array.from(samples))

import {capture,compareThrows} from './src/drive/engine.js'
assert.deepEqual(compareThrows(makeSnap()),[])
const distinct=new Set()
for(let seed=0;seed<8;seed++){
  const live=makeSnap({seed,concept:seed%3,spot:seed>5?94:25})
  snap(live)
  while(live.time<1.36)tick(live,{z:-.2})
  assert(throwTo(live,seed%5+1))
  while(live.phase==='windup')tick(live)
  const frame=capture(live)
  const frozen=JSON.stringify(live)
  const alt=compareThrows(frame)
  assert.equal(alt.length,5)
  assert.equal(JSON.stringify(live),frozen)
  assert.equal(JSON.stringify(frame),frozen)
  while(!live.verdict)tick(live)
  assert.deepEqual(alt[live.target-1].verdict,live.verdict)
  assert.deepEqual(alt[live.target-1].frames.at(-1),live)
  for(const a of alt){
    assert.equal(a.frames[0].time,frame.time)
    assert.deepEqual(a.frames[0].players,frame.players)
    assert.equal(a.frames[0].releaseInfo.atCatch,undefined)
    assert.equal(a.frames.at(-1).verdict,a.verdict)
    distinct.add(a.verdict.title)
  }
  assert.equal(JSON.stringify(frame),frozen)
}
assert(distinct.size>=3)
console.log('Same-release comparison checks passed', Array.from(distinct))

import {practiceLog,statsFor,clearLog,recordPractice} from './src/drive/practice.js'
const store=new Map()
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)
}})
assert.equal(practiceLog().rows.length,0)
const pass=run({seed:2,down:3,distance:6,spot:23},1.3,1)
const rush=run({seed:3,concept:3,down:4,distance:1,spot:58})
for(const s of [pass,rush]){
 recordPractice(s)
 assert.equal(storedFields(s),true)
}
function storedFields(s){
 const r=practiceLog().rows.at(-1)
 const retry=makeSnap(r)
 return !('players' in r)&&!('event' in r)&&['down','distance','seed','spot','shell','concept'].every(k=>retry[k]===s[k])
}
const [practiceKey]=store.keys()
const saved=practiceLog().rows
store.set(practiceKey,JSON.stringify([...saved,{...saved[0],release:null},{...saved[1],target:2}]))
const report=statsFor(practiceLog().rows)
assert.equal(report.n,2)
assert.equal(report.throws,1)
assert.equal(report.attempts,2)
assert.equal(report.release,pass.releaseInfo.time)
for(let i=0;i<202;i++)recordPractice(pass)
assert.equal(practiceLog().rows.length,200)
assert.equal(clearLog().rows.length,0)
assert.equal(practiceLog().rows.length,0)
delete globalThis.localStorage
recordPractice(rush)
assert.equal(practiceLog().volatile,true)
assert.equal(practiceLog().rows.length,1)
console.log('Practice retry, retention and storage fallback checks passed')

import {steering} from './src/drive/engine.js'
const cut=(touch,batch)=>{
  const s=makeSnap({concept:3,seed:2})
  snap(s)
  while(!s.verdict)for(let i=0;i<batch;i++){
    const stick=touch?steering(s,0,0,{x:0,z:1}):steering(s,0,1,{})
    tick(s,stick)
  }
  return s.verdict
}
assert.deepEqual(cut(true,1),cut(false,8))
assert.deepEqual(cut(true,12),cut(false,1))

for(const wrap of [true,false])for(const lean of [-1,1])for(let i=0;i<32;i++){
 const u=i/31
 model.userData.move({t:u,stride:8*u,pace:7*(1-u),collapse:u,wrap,lean,receiving:0})
 model.updateMatrixWorld()
 const bounds=new Box3().setFromObject(model,true)
 assert(bounds.min.y>-.025&&bounds.min.y<.22&&bounds.max.y>1&&bounds.max.y<2.35)
}
for(let seed=0;seed<12;seed++){
 const s=makeSnap({seed,concept:3,spot:50})
 snap(s)
 let last=-Infinity,frames=0
 while(!s.verdict){
  tick(s)
  if(s.contact){
    if(!frames)assert.equal(s.contact.x,s.ball.x)
    assert.equal(s.progress,Math.max(last,s.ball.x))
    last=s.progress
    frames++
  }
 }
 assert(frames>=45&&frames<=82)
 assert.equal(s.collapse,1)
 assert.equal(s.verdict.spot,last)
 assert(s.time>s.contact.from)
}
console.log('Contact timing, kneeling poses and forward progress passed')

// The ball can reach a line while the runner's hips are still short of it.
const goal={spot:96,concept:3,down:4,distance:4}
for(const seed of [4,2]){
 const s=run({...goal,seed})
 assert(s.ball.x>=100&&s.players[s.carrier].x<100)
 assert(s.verdict.touch&&!s.verdict.downs)
 assert.equal(s.verdict.spot,100)
 assert.equal(!!s.contact,seed===2)
}
const chain=run({spot:25,concept:3,seed:2,down:4,distance:4},1,3,{z:.05})
assert(chain.players[chain.carrier].x<29&&chain.ball.x>=29)
assert(chain.verdict.first&&!chain.verdict.downs)
assert.equal(chain.verdict.spot,chain.progress)
const escape=run({spot:1,seed:0},1,5,{x:1,z:1})
assert(escape.players[0].x<0&&escape.ball.x>0)
assert.equal(escape.verdict.play,'Sack')
assert(!escape.verdict.safety&&escape.verdict.spot===escape.progress)
const sack=run({spot:25},99)
assert(sack.verdict.spot>sack.ball.x&&sack.verdict.spot===sack.contact.x)
const sideline=run({spot:25,concept:1,seed:4},99,5,{z:1})
assert.equal(sideline.verdict.play,'Out of bounds')
assert.equal(sideline.verdict.spot,sideline.ball.x)
const clock=run({spot:50,concept:1,seed:2},99,5,{x:-1})
assert.equal(clock.verdict.play,'Throw clock expired')
assert.equal(clock.verdict.spot,clock.ball.x)
const red={spot:97,seed:0,concept:0,down:4,distance:3}
assert(run(red,.85,1).verdict.touch)
const defended=run(red,.85,4)
assert(defended.ball.x>100&&defended.verdict.downs&&!defended.verdict.touch)
console.log('Ball spots passed for goals, fourth down, sacks, boundaries and contested catches')
