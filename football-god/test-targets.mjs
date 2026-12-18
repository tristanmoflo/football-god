import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {strFromU8,unzipSync} from 'fflate'
import csv from 'papaparse'
import {collectDropbacks} from './src/pocket.js'
import {collectTargets,targetTotals} from './src/targetStudy.js'

const row={event:'one',game_id:'g',pid:42,t:'LA',down:3,dist:10,k:'Catch',converted:true}
const drop={r:row,pass:true,yards:24}
const event={event:'one',game_id:'g',source_play_id:'42',team:'LAR',type:'Catch',receiver_player_name:'A.Test',
 air_yards:'6',yards_after_catch:'-3',receiving_yards:'3',lateral_reception:'1',direction:'short left'}
const roster={game_id:'g',team:'LA',gamebook_name:'A.Test',gsis_id:'x',full_name:'Alex Test'}
const tags={game_id:'g',play_id:'42',route:'CURL'}
const sample=(e={},d=drop,p=tags)=>collectTargets([d],[{...event,...e}],[roster],new Map([['one',p]]))
const [one]=sample()
assert.equal(one.id,'LAR:x')
assert.equal(one.receiver,'Alex Test')
assert.equal(one.team,'LAR')
assert.equal(one.route,'CURL')
assert.equal(one.direction,'left')
assert(one.lateral&&one.caught&&!one.sticks)
// The receiver's yards stop at the lateral. Conversion is a play outcome.
assert.deepEqual(targetTotals([one]),{n:1,catches:1,int:0,air:6,yac:-3,credit:3,late:1,conversions:1,sticks:0})
assert.deepEqual(targetTotals([]),{n:0,catches:0,int:0,air:0,yac:0,credit:0,late:0,conversions:0,sticks:0})
for(const [air,depth] of [[-1,0],[0,1],[9,1],[10,2],[19,2],[20,3]]){
 const [x]=sample({air_yards:String(air)})
 assert.equal(x.depth,depth)
 assert.equal(x.sticks,air>=10)
}
for(const patch of [{receiver_player_name:' '},{air_yards:''},{air_yards:'?'},{game_id:'h'},
 {source_play_id:'43'},{team:'SF'},{type:'INT'}])assert.deepEqual(sample(patch),[])
assert.deepEqual(sample({},{...drop,pass:false}),[])
assert.deepEqual(collectTargets([drop],[event,event]),[])
assert.equal(sample({},drop,{...tags,play_id:'43'})[0].route,'')
assert.equal(sample({},drop,{...tags,game_id:'h'})[0].route,'')
const [incomplete]=sample({direction:'',type:'Incomplete',lateral_reception:'0'},
 {...drop,r:{...row,k:'Incomplete',converted:false},yards:0})
assert.equal(incomplete.direction,'')
assert.equal(incomplete.yac,null)
assert.equal(incomplete.credit,null)
assert(!incomplete.lateral&&!incomplete.caught)

const zip=new URL('../SF-Codex/SF-Charting.zip',import.meta.url)
if(existsSync(zip)){
 const files=unzipSync(readFileSync(zip))
 const table=name=>csv.parse(strFromU8(files[name]),{header:true,skipEmptyLines:true}).data
 const both=name=>[name,'2025/'+name].flatMap(table)
 const data=JSON.parse(strFromU8(files['season.json']))
 const rows=data.rows.concat(data.history['2025'].rows)
 const events=both('Events.csv')
 const ftn=new Map(table('2025/Participation.csv').map(p=>[p.event,p]))
 const drops=collectDropbacks(rows,events,table('Charting-2026.csv').concat(table('2025/Charting-2025.csv')),ftn)
 const targets=collectTargets(drops,events,both('Gamebook-Rosters.csv'),ftn)
 const sf=targets.filter(t=>t.team==='SF')
 assert.equal(drops.filter(d=>d.pass).length,2130)
 assert.equal(new Set(targets.map(t=>t.r.event)).size,targets.length)
 assert.equal(new Set(targets.map(t=>t.id)).size,241)
 assert.equal(new Set(targets.map(t=>t.id.split(':')[1])).size,231)
 assert.equal(new Set(sf.map(t=>t.id)).size,25)
 assert.deepEqual(targetTotals(targets),{n:2067,catches:1448,int:41,air:15739,yac:7061,credit:15343,late:554,conversions:240,sticks:890})
 assert.deepEqual(targetTotals(sf),{n:995,catches:710,int:23,air:7420,yac:3628,credit:8045,late:272,conversions:136,sticks:443})
 const matrix=list=>[0,1,2,3].map(depth=>['left','middle','right'].map(direction=>
  list.filter(t=>t.depth===depth&&t.direction===direction).length))
 assert.deepEqual(matrix(targets),[[141,30,150],[417,256,408],[172,141,143],[91,49,68]])
 assert.deepEqual(matrix(sf),[[58,16,68],[211,145,168],[94,80,66],[40,28,21]])
 assert.deepEqual(targets.filter(t=>!t.direction).map(t=>t.r.k),['INT'])
 assert.equal(targets.filter(t=>t.lateral).length,5)
 assert.equal(targets.filter(t=>t.pressure==null).length,877)
 assert.equal(targets.filter(t=>t.route).length,1186)
 for(const t of targets){
  assert(t.receiver&&t.id.startsWith(t.team+':'))
  assert.equal(t.pressure==null,t.r.season===2026)
  if(t.r.season===2026)assert.equal(t.route,'')
  if(t.caught){
   assert(Number.isFinite(t.yac)&&Number.isFinite(t.credit))
   assert.equal(t.credit,t.air+t.yac)
   assert.equal(t.lateral,t.credit!==t.yards)
  }else assert(t.yac===null&&t.credit===null)
 }
 for(const [sticks,late,conversions] of [[false,78,19],[true,194,117]]){
  const result=targetTotals(sf.filter(t=>t.sticks===sticks))
  assert.equal(result.late,late)
  assert.equal(result.conversions,conversions)
 }
 console.log('Verified',targets.length,'named targets, receiver identities, field zones, laterals and conversion totals')
}
