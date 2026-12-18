import assert from 'node:assert/strict'
import {makeSnap,snap,tick,TICK,recordMoment,capture} from './src/drive/engine.js'
import {prepareKick} from './src/drive/kick.js'
import {advanceReplay} from './src/drive/spacing.js'
import {playerTrace} from './src/drive/playerLens.js'

// Check every simulation tick. The first step downfield can fall between
// two regular replay samples and disappear in a 30 Hz regression test.
let checks=0
for(const [kind,spot] of [['Punt',3],['Punt',45],['Punt',87],['Punt',99.8],['FG',68],['PAT',85]]){
 const s=prepareKick(makeSnap({game:true,seed:9,spot}),kind)
 const coverage=s.players.filter(p=>p.i>0&&p.i<11&&p.i!==5)
 const {start}=s.kick
 snap(s)
 const frames=[capture(s)]
 while(!s.verdict){
  const prior=coverage.map(p=>p.x)
  tick(s)
  if(recordMoment(s))frames.push(capture(s))
  if(kind!=='Punt')continue
  for(const [j,p] of coverage.entries()){
   const step=p.x-prior[j]
   assert(step>=-1e-10&&step<=p.top*TICK+1e-10,'Punt coverage speed at '+s.time+' for #'+p.number)
   assert(Math.abs(p.vx-step/TICK)<1e-9)
   if(spot<50&&s.time>start+.1+TICK&&s.time<start+.3)assert(Math.abs(p.vx-p.top)<1e-9)
   checks++
  }
 }
 const i=frames.findIndex(f=>f.time>=start)
 assert(i>0&&i<frames.length-1)
 const kick=frames[i]
 assert(kick.time-start<TICK)
 assert.equal(kick.phase,'kick')
 assert.equal(advanceReplay(frames,i-1,kick.time-frames[i-1].time),i)
 assert.equal(frames.at(-1).time,s.time)
 for(let j=1;j<frames.length;j++)assert(frames[j].time>frames[j-1].time)
 if(kind==='Punt')for(const p of coverage){
  const {samples}=playerTrace(frames,p.i)
  assert(Math.abs(samples.at(-1).travel-(p.x-p.homeX))<1e-9)
 }
}
console.log('Verified kick frame timing and',checks,'individual punt coverage steps')
