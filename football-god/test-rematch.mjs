import {readFileSync,existsSync} from 'node:fs'
import {unzipSync,strFromU8} from 'fflate'
import assert from 'node:assert/strict'
import Papa from 'papaparse'
import {meetings,snaps,grade,evaluate,repeats,rates} from './src/rematch.js'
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
assert(!evaluate(meetings([...a,...b,...c.map(r=>({...r,season:2027}))]).ordered,true).length)
const file=new URL('../SF-Codex/SF-Charting.zip',import.meta.url)
if(existsSync(file)){
 const z=unzipSync(readFileSync(file)),s=JSON.parse(strFromU8(z['season.json']))
 const table=name=>Papa.parse(strFromU8(z[name]),{header:true,skipEmptyLines:true}).data
 const source=meetings([...s.rows,...s.history['2025'].rows],[...table('Charting-2026.csv'),...table('2025/Charting-2025.csv')],table('PDF-Stoppages.csv'))
 for(const sf of [true,false]){
  const tests=evaluate(source.ordered,sf)
  for(const t of tests){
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
