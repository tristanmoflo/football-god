import {readFileSync,existsSync} from 'node:fs'
import {unzipSync,strFromU8} from 'fflate'
import assert from 'node:assert/strict'
import Papa from 'papaparse'
import {opponents,gameProfile,attackProfile,teamOf,directions,targets,area} from './src/opponent.js'
import {collectDropbacks} from './src/pocket.js'
import {newMatch,plan} from './src/drive/match.js'
import {calls} from './src/drive/playbook.js'
import {rushScout,defensiveDraw} from './src/drive/scout.js'
import {opponentModel} from './src/forecast.js'
const test=Array.from({length:8},(_,i)=>({k:'Run',down:2,dist:5,dir:'right end'}))
const entry=attackProfile(test)({down:2,distance:5})
assert.equal(entry.n,8)
assert.equal(entry.runs,8)
assert.equal(calls[entry.choose(true,.5)].name,'Wide zone')
const front=Array.from({length:30},(_,i)=>({r:{season:2025,game_id:'one',down:2},side:'SF',rush:4,coverage:i<8?'COVER_3':'2_MAN',zone:'red',band:'3–6'}))
const rule={down:2,spot:90,distance:4}
const cov=rushScout(front,true)(rule)
assert.equal(cov.cover.length,8)
assert.equal(defensiveDraw(cov,.4,.7),4)
assert(!rushScout(front.slice(1),true)(rule).cover)
assert(!rushScout(front)(rule).cover)
const file=new URL('../SF-Codex/SF-Charting.zip',import.meta.url)
if(existsSync(file)){
 const z=unzipSync(readFileSync(file)),s=JSON.parse(strFromU8(z['season.json']))
 const table=name=>Papa.parse(strFromU8(z[name]),{header:true,skipEmptyLines:true}).data
 const rows=[...s.rows,...s.history['2025'].rows]
 const plays=collectDropbacks(rows,table('Events.csv').concat(table('2025/Events.csv')),
  table('Charting-2026.csv').concat(table('2025/Charting-2025.csv')),new Map(table('2025/Participation.csv').map(p=>[p.event,p])))
 const book=opponents(rows,plays)
 assert(book.has('LAR')&&!book.has('LA'))
 const used=new Set()
 let matched=0,tagged=0,pooled=0
 for(const [team,dossier] of book){
   assert(dossier.front.every(e=>teamOf(e.r.opp)===team&&e.r.t==='SF'))
   for(const r of dossier.attack){
     assert(!used.has(r.event)&&teamOf(r.t)===team&&!r.flag&&!r.exclude)
     used.add(r.event)
   }
   const located=dossier.attack.filter(r=>directions.includes(area(r)))
   assert.equal(located.length,dossier.attack.filter(r=>r.k==='Run'&&directions.includes(r.dir)).length)
   assert(dossier.attack.every(r=>!targets.includes(area(r))||['INT','Catch','Incomplete'].includes(r.k)))
   assert(dossier.attack.filter(r=>r.k==='Scramble').every(r=>area(r)==='Scramble'))
   const {model,scout,pooledRush}=gameProfile(rows,plays,dossier)
   assert(model&&scout)
   if(pooledRush)pooled++
   const baseline=opponentModel(rows.filter(r=>teamOf(r.opp)!==team))
   for(let down=1;down<=4;down++)for(const distance of [2,6,9,14])for(const spot of [10,50,82]){
     const m={...newMatch(7),down,distance,spot}
     const a=plan({...m,awayBall:true},model,scout)
     const direct=model.direct(m)
     assert.equal(a.runRate,(direct.runs+16*baseline.estimate({...m,seconds:900}))/(direct.n+16))
     assert(a.runRate>=0&&a.runRate<=1)
     const d=plan(m,model,scout)
     assert(d.profile.n>=24)
     if(!pooledRush)assert(d.profile.n<=dossier.front.length)
     if(d.profile.cover)tagged++
     matched++
   }
 }
 assert.equal(used.size,opponentModel(rows).n)
 console.log('Verified',book.size,'opponent profiles',used.size,'plays',matched,'situations',tagged,'with coverage',pooled,'pooled')
}
