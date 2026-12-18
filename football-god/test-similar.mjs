import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {unzipSync,strFromU8} from 'fflate'
import {similarPlays} from './src/similar.js'

const a=Object.freeze({event:'source',season:2026,t:'SF',opp:'LAR',k:'Run',spot:'LA 28',down:'3',dist:'4',chart:'Under center'})
const candidate=(event,extras)=>Object.freeze({...a,event,frames:[['Snap']],...extras})
const b=candidate('b',{k:'Sack',opp:'LA',spot:'LAR 28'})
const c=candidate('c',{k:'INT',spot:'LAR 33'})
const d=candidate('d',{dist:5})
const ids=matches=>matches.map(x=>x.row.event)
assert.deepEqual(ids(similarPlays(a,[d,b,c, a,candidate('source')])),['b','c','d'])
assert.deepEqual(similarPlays(a,[b])[0].differences,[])
assert.deepEqual(ids(similarPlays(a,[d,c,b],1)),['b'])
const ties=['g','b','f','e','d','c','a'].map(event=>candidate(event))
assert.deepEqual(ids(similarPlays(a,ties,9)),['a','b','c','d','e'])
assert.deepEqual(ids(similarPlays(a,ties.reverse())),['a','b','c','d','e'])

// Before a snap a disputed flag disqualifies the play, but a formation
// conflict only disqualifies the tag. A missing tag earns no match credit.
for(const extra of [{k:'No play'},{k:'Punt'},{k:'PAT'},{k:'Kneel'},{k:'Aborted'},{k:'Spike'},
 {k:'Timeout'},{exclude:true},{flag:'Holding'},{film:'Source only'},{event:''},{opp:''},
 {down:0},{down:true},{down:5},{dist:''},{dist:0},{dist:'0'},{dist:1.5},{dist:undefined},
 {dist:29},{t:'SEA'},{spot:'SEA 28'},{spot:'SF 0'},{spot:'SF 51'},{spot:''}]){
 const bad=candidate('bad',extra)
 assert.deepEqual(similarPlays(b,[bad]),[])
 assert.deepEqual(similarPlays(bad,[b]),[])
}
assert.deepEqual(similarPlays(a,[{...b,frames:[]},{...c,frames:null},{...d,down:'2'},{...d,t:'LA'}]),[])
for(const extra of [{gun:true},{chart:null},{chart:'Unknown'}]){
 const uncertain=candidate('a',extra)
 const matches=similarPlays(a,[uncertain,b])
 assert.deepEqual(ids(matches),['b','a'])
 assert(!matches[1].reasons.includes('Under center'))
 assert(!similarPlays(uncertain,[b])[0].reasons.includes('Under center'))
}
const away=candidate('sf-defense',{t:'LA',spot:'LAR 28'})
const other=candidate('opponent',{t:'SEA',opp:'SEA',spot:'SEA 28',season:2025})
const nearby=candidate('nearby',{t:'LA',spot:'LAR 29'})
const matches=similarPlays(away,[other,b,nearby])
assert.deepEqual(ids(matches),['nearby','opponent'])
assert(matches[1].differences.includes('LAR → SEA offense'))
assert(matches[1].differences.includes('2025'))
assert(matches[1].reasons.includes('Same field position'))
assert(similarPlays(a,[candidate('opp',{opp:'ARI',spot:'ARZ 28'})])[0].differences.includes('LAR → ARI defense'))
const red=candidate('goal-a',{spot:'LA 4'})
const goalPeer=candidate('goal-b',{spot:'LA 5',dist:5})
const yardFarther=candidate('nong',{spot:'LA 5'})
assert.deepEqual(ids(similarPlays(red,[yardFarther,goalPeer])),['goal-b','nong'])
assert.deepEqual(ids(similarPlays(a,[candidate('field',{spot:'50'})])),['field'])

const archive=new URL('../SF-Codex/SF-Charting.zip',import.meta.url)
if(existsSync(archive)){
 const data=JSON.parse(strFromU8(unzipSync(readFileSync(archive))['season.json']))
 const rows=data.rows.concat(data.history[2025].rows)
 const mapped=rows.filter(r=>r.frames?.length)
 const allowed=['Run','Catch','INT','Sack','Incomplete','Scramble']
 const qualified=r=>allowed.includes(r.k)&&!r.exclude&&!r.flag&&+r.dist>0&&+r.down>0
 // Change every eligible result, score, outcome and all non-formation tags
 // and reverse the input. All rankings and explanations must be identical.
 const scramble=r=>qualified(r)?{...r,k:r.k==='Run'?'Catch':'Run',y:99,td:true,converted:true,
  sf_after:99,opp_after:9,chart:(r.chart||'').split(' · ')[0]+' · screen · contested'}:r
 const altered=mapped.map(scramble).reverse()
 const details=matches=>matches.map(({row,reasons,differences})=>[row.event,reasons,differences])
 let n=0,total=0
 for(const r of rows){
  const found=similarPlays(r,mapped)
  if(!qualified(r)){
   assert.equal(found.length,0)
   continue
  }
  assert.equal(found.length,Math.min(5,mapped.filter(x=>qualified(x)&&x.event!==r.event&&x.down===r.down&&(x.t==='SF')===(r.t==='SF')).length))
  assert.equal(new Set(ids(found)).size,found.length)
  for(const {row} of found){
   assert(qualified(row)&&row.event!==r.event&&row.frames.length)
   assert.equal(row.down,r.down)
   assert.equal(r.t==='SF',row.t==='SF')
  }
  assert.deepEqual(details(found),details(similarPlays(scramble(r),altered)))
  if(found.length)n++
  total+=found.length
 }
 console.log('Verified outcome-independent recommendations across',n,'source plays and',total,'matches')
}
