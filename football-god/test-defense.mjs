import assert from 'node:assert/strict'
import {calls,makeSnap,snap,tick,compareCoverages} from './src/drive/engine.js'
import {changeDefender,breakOnBall,cpuCall,defenseStick,isDefender,shells} from './src/drive/defense.js'
import {recordPractice,statsFor,clearLog} from './src/drive/practice.js'

assert.equal(changeDefender(makeSnap(),19),false)
assert.equal(breakOnBall(makeSnap()),false)
assert.deepEqual(defenseStick('Wide',1,-1,{}),{x:-1,z:1})
assert.deepEqual(defenseStick('Sideline',0,0,{x:1,z:-1}),{x:-1,z:-1})
assert.equal(new Set(Array.from({length:50},(_,seed)=>cpuCall(seed,1,10))).size,calls.length)
for(let defender=11;defender<22;defender++){
 const s=makeSnap({defend:true,defender})
 assert(!changeDefender(s,10)&&!changeDefender(s,22))
 assert(!breakOnBall(s))
 assert(snap(s))
 assert(breakOnBall(s))
 assert(!breakOnBall(s))
 assert(changeDefender(s))
 assert(s.defender!==defender&&isDefender(s.defender))
 assert.equal(s.startDefender,defender)
 assert(changeDefender(s,defender))
 while(s.time<.6)tick(s)
 assert(s.burst<s.time)
 assert(!breakOnBall(s))
}
const outcomes=new Set()
let varied=false
clearLog()
for(let seed=0;seed<32;seed++){
 const config={spot:seed>23?97:25,down:seed%4+1,distance:seed%10+1,seed,
    defend:true,concept:seed%4,defender:11+seed%11,scheme:(seed+1)%4}
 const s=makeSnap(config)
 snap(s)
 while(!s.verdict&&s.time<18)tick(s)
 assert(s.verdict)
 assert(!changeDefender(s,19))
 const before=JSON.stringify(s)
 const branches=compareCoverages(s)
 assert.equal(JSON.stringify(s),before)
 assert.equal(branches.length,shells.length)
 assert.deepEqual(branches[s.scheme].verdict,s.verdict)
 for(const [i,b] of branches.entries()){
   assert(b.frames.every(f=>f.spot===s.spot&&f.seed===seed&&f.concept===s.concept&&f.shell===shells[i]))
   if(b.frames.at(-1).throw)assert.equal(b.frames.find(f=>f.throw).time,b.frames.at(-1).throw.t)
   assert.deepEqual(b.frames.at(-1).verdict,b.verdict)
   outcomes.add(b.verdict.play)
 }
 if(new Set(branches.map(b=>b.read)).size>1)varied=true
 const log=recordPractice(s).rows
 const again=makeSnap(log.at(-1))
 for(const k of ['scheme','shell','seed','concept','defender','defend','down','spot','distance'])assert.equal(again[k],s[k])
 assert.equal(statsFor(log).n,seed+1)
}
assert(varied)
assert(outcomes.has('Run')&&outcomes.has('Complete')&&outcomes.has('Broken up'))
console.log('Verified all defenders, coverage branches and defensive retries',Array.from(outcomes))
const crossing=makeSnap({spot:96,distance:4,down:4,concept:3,seed:2,scheme:2,defend:true,defender:12})
snap(crossing)
while(!crossing.verdict)tick(crossing)
assert(crossing.verdict.touch&&crossing.tackler===crossing.defender)
const goal=recordPractice(crossing).rows.at(-1)
assert.equal(goal.credit,null)
assert.equal(statsFor([{...goal,credit:'Tackle'}]).tackles,0)
