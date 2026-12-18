import assert from 'node:assert/strict'
import {makeSnap,snap,tick,throwTo,skillMove,capture,TICK,EDGE} from './src/drive/engine.js'

// Use the actual exchange, catch and scramble transitions against all 11 defenders.
function atCarry(concept=3,seed=0){
  const s=makeSnap({concept,seed})
  assert.equal(s.skill,null)
  assert(!skillMove(s,'left'))
  snap(s)
  while(s.phase!=='carry'&&!s.verdict&&s.time<4){
    assert(!skillMove(s,'burst'))
    if(concept===1&&s.time>=.88)throwTo(s,3)
    tick(s,concept===0?{x:1}:{})
  }
  assert.equal(s.phase,'carry')
  assert.equal(s.carrier,concept===0?0:concept===1?3:5)
  return s
}

function finish(s){
  while(!s.verdict&&s.time<18)tick(s)
  assert(s.verdict&&Number.isFinite(s.verdict.gain))
  assert(!skillMove(s,'right'))
  return s
}

const handoff=atCarry()
for(const patch of [{defend:true},{kick:{}},{carrier:-1},{carrier:6},{phase:'contact'}]){
  assert(!skillMove({...handoff,...patch},'left'))
}
for(const kind of ['spin','constructor',null,1])assert(!skillMove(handoff,kind))
assert.equal(handoff.skill,null)

function run(kind,control={}){
  const s=capture(handoff),p=s.players[5]
  if(kind)assert(skillMove(s,kind))
  for(let i=0;i<66;i++){
    const {x,z,vx,vz}=p
    tick(s,control)
    assert.equal(s.phase,'carry')
    assert(Math.hypot(p.vx-vx,p.vz-vz)<=22*TICK+1e-9)
    assert(Math.hypot(p.x-x,p.z-z)<=p.top*1.07*TICK)
    assert(Number.isFinite(p.heading+p.stride+s.ball.x+s.ball.z))
  }
  return p
}
const baseline=run(),left=run('left'),right=run('right'),fast=run('burst')
assert(left.z<baseline.z-1&&right.z>baseline.z+1)
assert(fast.x>baseline.x+.35&&fast.vx>baseline.vx)
assert(run('burst',{x:.7,z:1}).z>fast.z+1)
assert(run('left',{x:.7,z:1}).vz>left.vz)
assert.deepEqual(run('right',{x:NaN,z:Infinity}),right)

for(const concept of [0,1,3,8,9]){
  const start=atCarry(concept)
  for(const kind of ['left','right','burst']){
    const s=capture(start)
    assert(skillMove(s,kind))
    assert.deepEqual(s.players,start.players)
    assert.deepEqual(s.ball,start.ball)
    assert.equal(start.skill,null)
    const event=s.skill
    assert(Object.isFrozen(event))
    assert.deepEqual(event,{kind,from:start.time,duration:kind==='burst'?.75:.55})
    assert(!skillMove(s,'left'))
    for(let i=0;i<12;i++)tick(s)
    const frame=capture(s)
    finish(s)
    assert.equal(s.skill,event)
    assert.equal(frame.skill,event)
    assert.deepEqual(finish(frame),s)
    assert(s.contact&&s.verdict.spot>=s.contact.x-1e-8)
  }
}

// An expired move stays in the replay and cannot be spent again. Compare to
// a control snap starting at that exact position and velocity.
const spent=capture(handoff)
skillMove(spent,'burst')
for(let i=0;i<92;i++)tick(spent)
assert.equal(spent.phase,'carry')
assert(!skillMove(spent,'left'))
const fresh=capture(spent)
fresh.skill=null
assert.deepEqual(finish(spent).verdict,finish(fresh).verdict)

// A defender already in reach can still bring the carrier down mid-burst.
const tight=atCarry(8,3)
assert(skillMove(tight,'burst'))
finish(tight)
assert(tight.contact.from<tight.skill.from+tight.skill.duration)
const boundary=capture(handoff)
Object.assign(boundary.players[5],{z:EDGE-.01,vz:3})
assert(skillMove(boundary,'right'))
tick(boundary)
assert(boundary.verdict.outOfBounds)
console.log('Carrier cuts, burst, steering, contact and replay checks passed')
