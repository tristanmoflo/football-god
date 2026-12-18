import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {unzipSync,strFromU8} from 'fflate'
import {makeSnap,snap,tick,throwTo,compareCoverages,EDGE} from './src/drive/engine.js'
import {prepareKick} from './src/drive/kick.js'
import {boxScore,newMatch,plan,settlePlay,saveMatch,loadMatch,retryMatchSave} from './src/drive/match.js'
import {opponentModel} from './src/forecast.js'
import {possessions,trialFrom} from './src/drive/series.js'
const game=newMatch(5)
const checkdown=makeSnap(plan(newMatch(0)))
snap(checkdown)
while(!checkdown.throw&&!checkdown.verdict){
  if(checkdown.time>=.8)throwTo(checkdown,5)
  tick(checkdown,{x:1,z:0})
}
assert(checkdown.throw.b.x>checkdown.throw.a.x)
const inches={...newMatch(0),down:4,distance:.1}
const escaped=makeSnap(plan(inches))
snap(escaped)
while(!escaped.verdict)tick(escaped,{x:1,z:.23})
const escapedBox=boxScore(settlePlay(inches,escaped),false)
assert.equal(escaped.verdict.play,'Scramble')
assert.equal(escapedBox['Fourth down'],'1 / 1')
assert.equal(escapedBox['Sacks taken'],0)
assert.equal(escapedBox.Completions,'0 / 0')
const mock=(m,v,other={})=>({...makeSnap(plan(m)),verdict:{play:'Run',title:'Run',time:4,gain:2,down:2,distance:8,spot:32,...v},...other})
const score={title:'Touchdown',touch:true,spot:100,first:true,over:true}
assert.equal(settlePlay(game,mock(game,{})).seconds,103)
assert.equal(settlePlay(game,mock(game,{}),true).seconds,113)
assert.equal(settlePlay(game,mock(game,{play:'Out of bounds'})).seconds,116)
// A receiver driven over the sideline before knee-down still gets the catch,
// but the offense should not pay for a huddle.
const boundary=newMatch(106)
const catchAndRun=makeSnap({...plan(boundary),concept:1})
snap(catchAndRun)
while(!catchAndRun.verdict&&catchAndRun.time<18){
  if(catchAndRun.time>=1.25)throwTo(catchAndRun,2)
  tick(catchAndRun,catchAndRun.phase==='carry'?{x:.25,z:-1}:{})
}
assert(catchAndRun.contact&&Math.abs(catchAndRun.players[catchAndRun.carrier].z)>=EDGE)
assert(catchAndRun.verdict.outOfBounds)
const stopped=settlePlay(boundary,catchAndRun)
assert.equal(stopped.seconds,116)
assert(stopped.records[0].completed&&stopped.records[0].huddle===0)
assert.equal(settlePlay(boundary,catchAndRun,true).seconds,116)

// An interception in the passer's end zone scores for the defense. In the
// opposite end zone the same catch is a touchback.
const backedUp={...newMatch(2),spot:.5,down:4}
const pick=makeSnap({...plan(backedUp),concept:2})
snap(pick)
while(!pick.verdict&&pick.time<18){
  if(pick.time>=.48)throwTo(pick,3)
  tick(pick,{x:0,z:1})
}
assert(pick.verdict.turnover&&pick.ball.x<0&&!pick.verdict.safety)
const pickSix=settlePlay(backedUp,pick)
assert.equal(pickSix.records[0].title,'Interception touchdown')
assert(pickSix.away===6&&pickSix.home===0&&pickSix.records[0].creditedAway)
assert(pickSix.awayBall&&pickSix.tryPlay&&pickSix.spot===85)
assert.equal(boxScore(pickSix,false).Interceptions,1)
assert.equal(boxScore(pickSix,false)['Fourth down'],'0 / 1')
const reverse=settlePlay({...backedUp,awayBall:true},{...pick,defend:true})
assert(reverse.home===6&&!reverse.awayBall&&reverse.tryPlay&&!reverse.records[0].creditedAway)
const missed=settlePlay(game,mock(game,{turnover:true,spot:100,over:true}))
assert.equal(missed.spot,20)
assert.equal(missed.awayBall,true)
assert.equal(missed.away,0)
const turnover=settlePlay(game,mock(game,{downs:true,spot:58.3,over:true}))
assert(Math.abs(turnover.spot-41.7)<1e-6&&turnover.down===1)
const safety=settlePlay(game,mock(game,{title:'Safety',safety:true,over:true}))
assert(safety.awayBall&&safety.away===2&&safety.spot===40)
const expiring={...game,q:4,seconds:1}
const td=settlePlay(expiring,mock(expiring,score))
assert(td.tryPlay&&!td.over&&td.seconds===0&&td.home===6)
const two=settlePlay(td,mock(td,score))
assert(two.home===8&&two.over)
// Harbor must go for two when a kick would lose at the final whistle.
const trailing={...newMatch(10),q:4,seconds:1,spot:98,distance:2,awayBall:true,home:8}
const expired=settlePlay(trailing,mock(trailing,score))
assert(expired.tryPlay&&expired.seconds===0&&expired.away===6)
const choice=plan(expired)
assert(choice.defend&&!choice.kick&&choice.spot===98&&choice.distance===2)
const conversion=makeSnap(choice)
snap(conversion)
while(!conversion.verdict&&conversion.time<18)tick(conversion)
const tie=settlePlay(expired,conversion)
assert(tie.over&&tie.home===8&&tie.away===8&&!tie.tryPlay)
assert.equal(tie.records.at(-1).seconds,0)
assert.equal(plan({...expired,home:7}).kick,'PAT')
assert.equal(plan({...expired,awayBall:false,home:4}).kick,'PAT')
const atHalf={...game,q:2,seconds:3}
const third=settlePlay(atHalf,mock(atHalf,{}))
assert(third.q===3&&third.seconds===120&&third.down===1&&third.awayBall)
const kick=(m,kind,aim,power)=>{
 const s=prepareKick(makeSnap(plan(m)),kind,aim,power)
 snap(s)
 while(!s.verdict&&s.time<10)tick(s)
 assert(s.verdict&&s.time<10)
 if(kind!=='Punt')assert.equal(s.kick.good,s.ball.y>=10/3&&Math.abs(s.ball.z)<37/12&&s.ball.x>=109.999)
 return s
}
const k=kick(td,'PAT',0,96)
assert(k.kick.good&&settlePlay(td,k).home===7)
const afterPick=settlePlay(pickSix,kick(pickSix,'PAT',0,96))
assert(afterPick.away===7&&!afterPick.awayBall&&afterPick.spot===30)
const fg={...game,spot:70}
const make=kick(fg,'FG',0,100),miss=kick(fg,'FG',9,98)
assert.equal(settlePlay(fg,make).home,3)
assert(!miss.kick.good&&settlePlay(fg,miss).spot===37)
assert.equal(settlePlay(fg,kick(fg,'Punt',0,100)).spot,20)
// At the final whistle Harbor can still tie from the opponent's 40.
const lastShot={...game,awayBall:true,spot:60,down:4,distance:8,q:4,seconds:1,home:3}
for(const home of [0,1,2,3])assert.equal(plan({...lastShot,home}).kick,'FG')
assert.equal(plan({...lastShot,home:4}).kick,null)
assert.equal(plan({...lastShot,away:4}).kick,null)
assert.equal(plan({...lastShot,awayBall:false}).kick,null)
assert.equal(plan({...lastShot,q:2,away:7,down:1,seconds:12}).kick,'FG')
assert.equal(plan({...lastShot,q:3}).kick,'Punt')
assert.equal(plan({...lastShot,seconds:13}).kick,null)
assert.equal(plan({...lastShot,spot:51}).kick,'FG')
assert.equal(plan({...lastShot,spot:50.99}).kick,null)
assert.equal(kick({...lastShot,spot:61},'FG').kick.power,96)
assert.equal(kick({...lastShot,awayBall:false},'FG').kick.power,96)
assert.equal(kick(lastShot,'FG',0,87).kick.power,87)
for(const spot of [60,51]){
 const results=new Set()
 for(let seed=0;seed<128;seed++){
   const m={...lastShot,spot,seed}
   const s=kick(m,plan(m).kick)
   assert.equal(s.kick.power,100)
   const finish=settlePlay(m,s)
   assert(finish.over&&finish.seconds===0&&finish.home===3)
   assert.equal(finish.away,s.kick.good?3:0)
   results.add(finish.away)
 }
 assert.equal(results.size,2)
}
let model=null
const path=new URL('../SF-Codex/SF-Charting.zip',import.meta.url)
if(existsSync(path)){
 const data=JSON.parse(strFromU8(unzipSync(readFileSync(path))['season.json']))
 const rows=data.rows.concat(data.history['2025'].rows)
 model=opponentModel(rows)
 assert(model.n>1000&&model.games>=25)
 const ref=plan(game,model).runRate
 assert(ref>0&&ref<1)
 assert.equal(plan(game,opponentModel(rows.filter(r=>r.t!=='SF'))).runRate,ref)
 assert.notEqual(plan({...game,down:3,distance:18},model).runRate,ref)
}
assert.equal(opponentModel([]),null)
const wins=new Set()
let snaps=0
for(let i=1;i<=16;i++){
 let m=newMatch(913*i,60)
 while(!m.over){
   const cfg=plan(m,model)
   const s=makeSnap({...cfg,game:true})
   if(cfg.kick)prepareKick(s,cfg.kick)
   else if(!s.defend&&s.down===4)prepareKick(s,s.spot>=62?'FG':'Punt')
   snap(s)
   while(!s.verdict&&s.time<18){
     if(!s.kick&&!s.defend&&s.time>1.3)throwTo(s,i%5+1)
     tick(s)
   }
   assert(s.verdict)
   if(s.defend&&!s.kick&&!snaps)assert(compareCoverages(s).every(a=>a.frames[0].game))
   const next=settlePlay(m,s)
   assert(next.tryPlay||m.tryPlay||next.seconds<m.seconds||next.q>m.q)
   assert(next.spot>0&&next.spot<100&&next.down>=1&&next.down<=4&&next.distance>0)
   assert(next.records.length===m.records.length+1&&next.records.length<510)
   const trial=trialFrom(next,m.records.length)
   if(s.kick||m.tryPlay)assert.equal(trial,null)
   else{
     const fresh=makeSnap(trial)
     for(const k of ['seed','scheme','defend','startDefender','game','concept','spot','down','distance'])assert.equal(fresh[k],s[k],k)
   }
   m=next;snaps++
 }
 wins.add(Math.sign(m.home-m.away))
 assert(m.q===4&&m.seconds===0&&!m.tryPlay)
 for(const away of [true,false]){
   assert.equal(boxScore(m,away).Points,m.records.reduce((n,r)=>n+(r.creditedAway===away?r.scored:0),0))
 }
 const drives=possessions(m)
 assert.deepEqual(drives.flatMap(d=>d.snaps),m.records)
 assert.equal(drives.reduce((n,d)=>n+d.elapsed,0),m.length*4)
 assert.equal(drives.reduce((n,d)=>n+d.points,0),m.home+m.away)
 assert.equal(m.records.reduce((t,r)=>t+r.seconds+r.huddle,0),m.length*4)
}
let saved
const prev=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
try{
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>saved,setItem:(key,v)=>{saved=v}}})
 assert(saveMatch(td))
 assert.equal(loadMatch().home,6)
 for(const valid of [tie,afterPick,stopped]){
   assert(saveMatch(valid))
   assert.deepEqual(loadMatch(),JSON.parse(saved))
 }
 for(const damage of [{release:undefined},{pressure:'nearby'},{seconds:null},{huddle:'13'},{scheme:{}}]){
   saved=JSON.stringify({...stopped,records:[{...stopped.records[0],...damage}]})
   assert.equal(loadMatch(),null)
 }
 saved='{'
 assert.equal(loadMatch(),null)

 // A blocked write must not revive the last stored game on a Lab round trip.
 assert(saveMatch(td))
 const stale=saved
 let full=true
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
   getItem:()=>saved,
   setItem:(key,v)=>{if(full)throw Error('Quota exceeded');saved=v}
 }})
 assert(!saveMatch(two))
 assert.equal(saved,stale)
 assert.deepEqual(loadMatch(),two)
 assert(!retryMatchSave())
 assert.deepEqual(loadMatch(),two)
 const restart=newMatch(15,60)
 assert(!saveMatch(restart))
 assert.deepEqual(loadMatch(),restart)
 full=false
 assert(retryMatchSave())
 assert.deepEqual(JSON.parse(saved),restart)
 assert.deepEqual(loadMatch(),restart)

 // If another whistle succeeds, a later retry cannot regress the score.
 full=true
 assert(!saveMatch(td))
 full=false
 assert(saveMatch(two))
 assert(retryMatchSave())
 assert.deepEqual(loadMatch(),JSON.parse(JSON.stringify(two)))
 const disk=globalThis.localStorage
 Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw Error('Storage disabled')}})
 assert(!saveMatch(tie))
 assert.deepEqual(loadMatch(),tie)
 assert(!retryMatchSave())
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:disk})
 assert(retryMatchSave())
 assert.deepEqual(JSON.parse(saved),JSON.parse(JSON.stringify(tie)))
}finally{
 if(prev)Object.defineProperty(globalThis,'localStorage',prev)
 else delete globalThis.localStorage
}
console.log('Verified 16 games and',snaps,'snaps, including game clocks, tries, possession, kick flight, scoring and local recovery')
