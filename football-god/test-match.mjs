import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {unzipSync,strFromU8} from 'fflate'
import {makeSnap,snap,tick,throwTo,compareCoverages} from './src/drive/engine.js'
import {prepareKick} from './src/drive/kick.js'
import {boxScore,newMatch,plan,settlePlay,saveMatch,loadMatch} from './src/drive/match.js'
import {opponentModel} from './src/forecast.js'
const game=newMatch(5)
const mock=(m,v,other={})=>({...makeSnap(plan(m)),verdict:{play:'Run',title:'Run',time:4,gain:2,down:2,distance:8,spot:32,...v},...other})
const score={title:'Touchdown',touch:true,spot:100,first:true,over:true}
assert.equal(settlePlay(game,mock(game,{})).seconds,103)
assert.equal(settlePlay(game,mock(game,{}),true).seconds,113)
assert.equal(settlePlay(game,mock(game,{play:'Out of bounds'})).seconds,116)
const missed=settlePlay(game,mock(game,{turnover:true,spot:100,over:true}))
assert.equal(missed.spot,20)
assert.equal(missed.awayBall,true)
const turnover=settlePlay(game,mock(game,{downs:true,spot:58.3,over:true}))
assert(Math.abs(turnover.spot-41.7)<1e-6&&turnover.down===1)
const safety=settlePlay(game,mock(game,{title:'Safety',safety:true,over:true}))
assert(safety.awayBall&&safety.away===2&&safety.spot===40)
const expiring={...game,q:4,seconds:1}
const td=settlePlay(expiring,mock(expiring,score))
assert(td.tryPlay&&!td.over&&td.seconds===0&&td.home===6)
const two=settlePlay(td,mock(td,score))
assert(two.home===8&&two.over)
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
const fg={...game,spot:70}
const make=kick(fg,'FG',0,100),miss=kick(fg,'FG',9,98)
assert.equal(settlePlay(fg,make).home,3)
assert(!miss.kick.good&&settlePlay(fg,miss).spot===37)
assert.equal(settlePlay(fg,kick(fg,'Punt',0,100)).spot,20)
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
   m=next;snaps++
 }
 wins.add(Math.sign(m.home-m.away))
 assert(m.q===4&&m.seconds===0&&!m.tryPlay)
 for(const away of [true,false]){
   assert.equal(boxScore(m,away).Points,m.records.reduce((n,r)=>n+(r.creditedAway===away?r.scored:0),0))
 }
 assert.equal(m.records.reduce((t,r)=>t+r.seconds+r.huddle,0),m.length*4)
}
let saved
const prev=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
try{
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>saved,setItem:(key,v)=>{saved=v}}})
 assert(saveMatch(td))
 assert.equal(loadMatch().home,6)
 saved='{'
 assert.equal(loadMatch(),null)
}finally{
 if(prev)Object.defineProperty(globalThis,'localStorage',prev)
 else delete globalThis.localStorage
}
console.log('Verified 16 games and',snaps,'snaps, including game clocks, tries, possession, kick flight, scoring and local recovery')
