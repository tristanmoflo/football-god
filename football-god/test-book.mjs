import assert from 'node:assert/strict'
import {makeSnap,snap,tick,calls,throwTo,EDGE} from './src/drive/engine.js'
import {shells} from './src/drive/defense.js'
import {lineup,selectConcept} from './src/drive/playbook.js'
import {newMatch,plan} from './src/drive/match.js'

for(const run of [false,true]){
 const pool=calls.map((_,i)=>i).filter(i=>!!calls[i].run===run)
 assert.deepEqual(pool,pool.map((_,i)=>selectConcept(run,(i+.5)/pool.length)))
}
const observed=new Set()
for(let seed=0;seed<256;seed++){
 const cfg=plan({...newMatch(seed),awayBall:true})
 observed.add(cfg.concept)
}
assert.equal(observed.size,calls.length)
let checks=0
for(const [concept,c] of calls.entries()){
 assert.equal(c.routes.length,5)
 assert(c.run||Number.isFinite(c.time)&&c.read.every(i=>i>0&&i<=5))
 for(const scheme of shells.keys())for(const spot of [1,37,97,99,99.9,99.99]){
  const s=makeSnap({spot,seed:1+scheme*217,concept,scheme,defend:true})
  const start=lineup(c)
  for(const [i,[x,z]] of start.entries()){
   assert.equal(s.players[i].x,spot+x)
   assert.equal(s.players[i].z,z)
  }
  for(const p of s.players)for(const y of s.players.slice(p.i+1)){
   assert(Math.hypot(p.x-y.x,p.z-y.z)>.82,'overlap in '+c.name+' vs '+s.shell)
  }
  assert(s.paths.every(path=>path.length>=2&&path.every(p=>Math.abs(p.z)<EDGE&&p.x<=107)))
  snap(s)
  let exchange=false
  while(!s.verdict&&s.time<18){
    tick(s)
    if(s.phase==='fake')assert(!throwTo(s,2))
    if((s.phase==='fake'&&s.step===76)||(c.run&&s.time===s.catchTime)){
      const [a,b]=[s.players[0],s.players[5]]
      const separation=Math.hypot(a.x-b.x,a.z-b.z)
      assert(separation>.5&&separation<1.2,c.name+' at exchange '+separation)
      exchange=true
    }
  }
  assert(s.verdict)
  assert.equal(exchange,!!(c.run||c.fake))
  if(c.run)assert(s.carrier===5&&!s.throw)
  if(c.fake&&s.releaseInfo)assert(s.releaseInfo.time>=.98)
  checks++
 }
}
console.log('Verified',checks,'live formation, coverage and field position combinations')

// These pressure looks used to guarantee a sack in every game. The QB
// must sometimes get the ball out and still be vulnerable to a late read.
for(const [name,scheme] of [['Dagger',3],['Boot left',3],['Boot left',5]]){
 const concept=calls.findIndex(c=>c.name===name)
 let sacks=0,passes=0
 for(let seed=0;seed<30;seed++){
   const s=makeSnap({spot:25,down:1,distance:10,seed,scheme,concept,defend:true,game:true})
   snap(s)
   while(!s.verdict&&s.time<18)tick(s)
   if(s.verdict.play==='Sack')sacks++
   if(s.releaseInfo)passes++
 }
 assert(sacks>0&&passes>0,name+' vs '+shells[scheme]+' needs both outcomes')
}
