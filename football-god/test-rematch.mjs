import {readFileSync,existsSync} from 'node:fs'
import {unzipSync,strFromU8} from 'fflate'
import assert from 'node:assert/strict'
import Papa from 'papaparse'
import {meetings,snaps,grade,evaluate,repeats,rates,gameBreakdown} from './src/rematch.js'
function series(w,opp,kinds){
 return kinds.map((k,i)=>({w,season:2026,phase:'REG',opp,t:'SF',game_id:'g'+w,event:w+'-'+i,k,down:1,dist:10,d:1,y:0}))
}
const a=series(1,'LA',['Run','Timeout','Catch','Catch']), b=series(2,'SEA',['Run','Run','Run','No play','Catch'])
const c=series(3,'LAR',['Run','Incomplete','Catch'])
const data=meetings([...c,...b,...a])
const test=evaluate(data.ordered,true)[0]
assert.equal(test.later.id,'g3')
assert.deepEqual(test.history.map(x=>x.id),['g1'])
assert.equal(test.examples[0].base,4/6)
assert.equal(test.examples[0].updated,(1+8*4/6)/11)
const different=evaluate(meetings([...a,...b,...c.map(r=>({...r,k:'Run'}))]).ordered,true)[0]
assert.deepEqual(test.examples.map(x=>x.updated),different.examples.map(x=>x.updated))
assert.notEqual(test.updated,different.updated)
assert.equal(repeats(data.rivals.get('LAR').flatMap(g=>snaps(g,true)))[0].length,2)
assert.equal(rates(snaps(data.ordered[1],true)).find(r=>r.label==='Run after dropback').n,0)
const flagged=b.map((r,i)=>i===1?{...r,flag:'Defensive offside declined'}:r)
const clean=snaps(meetings(flagged).ordered[0],true)
assert.deepEqual(clean.map(x=>x.r.event),['2-0','2-2','2-4'])
assert.equal(clean[1].prev,null)
assert(!evaluate(meetings([...a,...b,...c.map(r=>({...r,season:2027}))]).ordered,true).length)
const file=new URL('../SF-Codex/SF-Charting.zip',import.meta.url)
if(existsSync(file)){
 const z=unzipSync(readFileSync(file)),s=JSON.parse(strFromU8(z['season.json']))
 const table=name=>Papa.parse(strFromU8(z[name]),{header:true,skipEmptyLines:true}).data
 const source=meetings([...s.rows,...s.history['2025'].rows],[...table('Charting-2026.csv'),...table('2025/Charting-2025.csv')],table('PDF-Stoppages.csv'))
 const rams=source.rivals.get('LAR')
 const week10=snaps(rams.find(g=>g.id==='2025-REG-10'),false)
 const pair=repeats(week10).find(group=>group.some(seq=>seq[0].r.event==='2025-REG-10-157'))
 assert.deepEqual(pair.map(seq=>seq.map(x=>x.r.event)),[
  ['2025-REG-10-142','2025-REG-10-143','2025-REG-10-144'],
  ['2025-REG-10-157','2025-REG-10-159','2025-REG-10-161']
 ])
 assert.deepEqual(pair[1].map(x=>x.pauses),[[],['Timeout'],['Timeout']])
 assert.deepEqual(pair.map(seq=>seq.map(x=>x.r.y)),[[3,5,16],[3,5,1]])
 assert.deepEqual(pair.map(seq=>seq[2].r.k),['Catch','Run'])
 assert.equal(pair[0][2].r.td,true)
 const week14=rams.find(g=>g.id==='2026-REG-14')
 assert(!snaps(week14,true).some(x=>x.r.event==='W14-021'))
 assert.deepEqual(snaps(week14,false).find(x=>x.r.event==='W14-033').pauses,['Team timeout'])
 for(const sf of [true,false]){
  const tests=evaluate(source.ordered,sf)
  // Keep the six original holdouts fixed when future games enter the archive.
  const initial=tests.filter(t=>t.later.year===2025||t.later.year===2026&&t.later.info.w<=14)
  const pooled=grade(initial.flatMap(t=>t.examples))
  const omitted=sf?'2025-REG-11':'2025-POST-02'
  const remaining=grade(initial.filter(t=>t.later.id!==omitted).flatMap(t=>t.examples))
  assert.equal(remaining.n,sf?281:305)
  assert.equal(remaining.delta.toFixed(5),sf?'-0.00029':'0.00348')
  assert(remaining.delta*pooled.delta<0)
  if(sf){
   const ari=gameBreakdown(initial.find(t=>t.later.id==='2025-REG-11'))[0]
   assert.equal(ari.key,'1/7+')
   assert.deepEqual(ari.prior,{runs:6,n:24,known:24,ahead:2})
   assert.deepEqual(ari.now,{runs:13,n:24,known:24,ahead:24})
  }
  for(const t of tests){
   const cuts=gameBreakdown(t)
   assert(Math.abs(cuts.reduce((sum,c)=>sum+c.contribution,0)-t.delta)<1e-12)
   assert.equal(cuts.flatMap(c=>c.examples).length,t.n)
   assert(cuts.every(c=>c.prior.n===c.examples[0].seen&&c.prior.runs===c.examples[0].count))
   for(const g of t.history.concat(t.other)){
    assert.equal(t.later.year,g.year)
    assert(source.ordered.indexOf(g)<source.ordered.indexOf(t.later))
   }
   assert(t.examples.every(x=>x.base>0&&x.base<1&&x.updated>0&&x.updated<1&&x.r.game_id===t.later.id))
  }
  for(const meetings of source.rivals.values()){
   const items=meetings.flatMap(g=>snaps(g,sf))
   for(const group of repeats(items))for(const seq of group){
    assert(seq.every(x=>x.r.game_id===seq[0].r.game_id&&x.r.d===seq[0].r.d))
   }
   for(const r of rates(items))if(r.n)assert(r.range[0]<=r.rate&&r.range[1]>=r.rate)
  }
  console.log('Same season rematches',sf?'SF':'OPP',tests.length,grade(tests.flatMap(t=>t.examples)))
 }
}
