import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {unzipSync,strFromU8} from 'fflate'
import Papa from 'papaparse'
import {collectDropbacks,matchRush,pocketStats,gameSensitivity,dimensions} from './src/pocket.js'
const row={r:{t:'SF',season:2026,down:3,game_id:'one'},band:'7–10',zone:'middle',passer:'A',rush:4,yards:0}
const tests=[row,{...row,yards:8},{...row,rush:5,yards:10},{...row,rush:6,yards:-2},
 {...row,rush:5,zone:'red'},{...row,rush:5,passer:'B'},{...row,rush:null},{...row,rush:0}]
const matched=matchRush(tests)
assert.equal(matched.possible,4)
assert.equal(matched.pairs.length,2)
assert.equal(matched.controls.length,2)
assert.equal(matched.diff,0)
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
  const {pairs,extra,baseline,diff}=matchRush(list)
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
 console.log('Verified pressure tags, matched controls and outcome reconciliation across',group.length,'dropbacks')
}
