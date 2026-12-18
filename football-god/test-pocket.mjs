import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {unzipSync,strFromU8} from 'fflate'
import Papa from 'papaparse'
import {newMatch,plan} from './src/drive/match.js'
import {rushScout,defensiveDraw,adjustedRush} from './src/drive/scout.js'
import {collectDropbacks,matchRush,pocketStats,gameSensitivity,dimensions} from './src/pocket.js'
const sample=Array.from({length:40},(_,i)=>({r:{game_id:String(i%4),down:1,season:2025},side:'SF',band:'7–10',zone:'middle',rush:i<30?4:i<38?5:6}))
const scout=rushScout([...sample,...sample.map(x=>({...x,side:'OPP'})),...sample.map(x=>({...x,rush:null}))])
const opening=scout({down:1,distance:10,spot:30})
assert.equal(opening.n,40)
assert.equal(opening.five,8)
assert.equal(opening.six,2)
assert.equal(opening.games,4)
assert.equal(scout({down:2,distance:10,spot:98}).scope,'All field situations')
assert.equal(rushScout(sample.slice(0,23)),null)
const simulated=sample.map((_,i)=>defensiveDraw(opening,(i+.5)/40,(i%4)/4))
assert.equal(simulated.filter(i=>i===5).length,2)
assert.equal(simulated.filter(i=>i===3).length,8)
assert.equal(new Set(simulated).size,6)
const row={r:{t:'SF',season:2026,down:3,game_id:'one'},band:'7–10',zone:'middle',passer:'A',rush:4,yards:0}
const tests=[row,{...row,yards:8},{...row,rush:5,yards:10},{...row,rush:6,yards:-2},
 {...row,rush:5,zone:'red'},{...row,rush:5,passer:'B'},{...row,rush:null},{...row,rush:0}]
const matched=matchRush(tests)
assert.equal(matched.possible,4)
assert.equal(matched.pairs.length,2)
assert.equal(matched.controls.length,2)
assert.equal(matched.diff,0)
const varied=[...tests.slice(0,3),...tests.slice(0,4).map(x=>({...x,band:'11+',yards:x.yards+6}))]
const compare=matchRush(varied)
assert(Math.abs(compare.controls.reduce((v,x)=>v+x.yards*compare.references.get(x).weight,0)-compare.baseline)<1e-10)
assert.equal(compare.references.get(varied[0]).weight,1/6)
assert.equal(compare.references.get(varied[3]).weight,1/3)
assert.equal(compare.references.get(varied[2]).four.length,2)
const distances=tests.slice(0,4).map((x,i)=>({...x,r:{...x.r,dist:i===3?8:7}}))
assert.equal(matchRush(distances,true).pairs.length,1)
assert.equal(matchRush(distances).pairs.length,2)
assert.equal(gameSensitivity(tests),null)
assert.equal(matchRush(tests.slice(1)).diff,null)
assert.equal(pocketStats([]).net,null)
assert.equal(pocketStats(tests).pressure,null)
const file=new URL('../SF-Codex/SF-Charting.zip',import.meta.url)
if(existsSync(file)){
 const z=unzipSync(readFileSync(file))
 const table=p=>Papa.parse(strFromU8(z[p]),{header:true,skipEmptyLines:true}).data
 const data=JSON.parse(strFromU8(z['season.json']))
 const rows=data.rows.concat(data.history['2025'].rows)
 const group=collectDropbacks(rows,[...table('Events.csv'),...table('2025/Events.csv')],[...table('Charting-2026.csv'),...table('2025/Charting-2025.csv')],new Map(table('2025/Participation.csv').map(r=>[r.event,r])))
 assert.equal(new Set(group.map(x=>x.r.event)).size,group.length)
 for(const x of group){
  assert(x.yards!=null&&Number.isFinite(x.yards))
  assert(!x.r.flag&&!x.r.exclude)
  if(x.r.season===2026)assert.equal(x.pressure,null)
  for(const d of Object.values(dimensions))assert(d.labels[d.group(x)])
 }
 for(const year of [2025,2026])for(const side of ['SF','OPP']){
  const list=group.filter(x=>x.side===side&&x.r.season===year)
  const {pairs,extra,baseline,diff,controls,references}=matchRush(list)
  const exact=matchRush(list,true)
  assert(exact.pairs.every(p=>p.four.every(y=>+p.x.r.dist===+y.r.dist)))
  assert(Math.abs(controls.reduce((v,x)=>v+x.yards*references.get(x).weight,0)-baseline)<1e-10)
  for(const {x,four} of pairs){
   assert(x.rush>=5&&four.length>=2)
   assert(four.every(p=>p.r.t===x.r.t&&p.passer===x.passer&&p.r.down===x.r.down&&p.rush===4&&p.zone===x.zone&&p.band===x.band))
  }
  assert(Math.abs(diff-(extra-baseline))<1e-10)
  const stats=pocketStats(list)
  assert.equal(stats.netN,stats.n)
  assert.equal(stats.attempts+stats.sacks+list.filter(x=>x.r.k==='Scramble').length,stats.n)
  assert.equal(stats.pressures,list.filter(x=>x.pressure===true).length)
 }
 const scout=rushScout(group)
 if(scout){
   for(const down of [1,2,3,4])for(const distance of [1,4,10,14])for(const spot of [8,37,80]){
     const p=scout({down,distance,spot})
     assert(p.n>=24&&p.n>=p.five+p.six)
     assert.deepEqual(p,rushScout(group.map(x=>({...x,yards:0,pressure:null})) )({down,distance,spot}))
   }
   const first=scout({down:1,distance:10,spot:30})
   console.log('First and 10 at own 30, rush sample',first)
 }
 console.log('Verified pressure tags, matched controls and outcome reconciliation across',group.length,'dropbacks')
}

const neutral=adjustedRush(opening,4,8)
assert.equal(neutral,.25)
assert.equal(adjustedRush(opening,2,2),neutral)
assert.equal(adjustedRush(opening,3,8),neutral-.04)
assert.equal(adjustedRush(opening,5,8),neutral+.04)
assert.equal(adjustedRush({five:0,six:4,n:10},0,8),.4)
assert.equal(adjustedRush({five:4,six:6,n:10},8,8),1)
for(const attempts of [0,3,4,5,8]){
 const records=Array.from({length:8},(_,i)=>({run:i>=attempts,call:i>=attempts?'Inside zone':'Verticals'}))
 let blitz=0
 for(let seed=0;seed<5000;seed++){
   const cfg=plan({...newMatch(seed),records},null,scout)
   assert.equal(cfg.rushRate,adjustedRush(opening,attempts,8))
   blitz+=Number([3,5].includes(cfg.scheme))
 }
 assert(Math.abs(blitz/5000-adjustedRush(opening,attempts,8))<.025)
}
