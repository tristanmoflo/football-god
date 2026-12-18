import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {strFromU8,unzipSync} from 'fflate'
import csv from 'papaparse'
import {collectRuns,compareEdges,runTotals} from './src/rushStudy.js'

const row={event:'one',game_id:'g',pid:42,season:2025,k:'Run',t:'LA',spot:'LA 30',down:3,dist:2,converted:false}
const event={event:'one',game_id:'g',nflverse_game_id:'ext',source_play_id:'42',season:'2025',type:'Run',
 official_event:'1',team:'LAR',direction:'left end',rusher_player_name:'A.Test',rushing_yards:'3',
 first_down_rush:'0',fumble:'1',fumble_lost:'1',td_team:'SF',td_player_name:'B.Test'}
const roster={game_id:'g',team:'LA',gamebook_name:'A.Test',full_name:'Alex Test',gsis_id:'a'}
const chart={event:'one',game_id:'ext',play_id:'42',n_defense_box:'7',qb_location:'S',is_qb_sneak:'0',
 is_motion:'TRUE',is_play_action:'FALSE',n_offense_backfield:'2'}
const tags={game_id:'g',nflverse_game_id:'ext',offense_team:'LA',play_id:'42',defenders_in_box:'7',offense_formation:'SHOTGUN'}
const sample=(e={},r={},charts=[chart],p=tags,book=[roster])=>
 collectRuns([{...row,...r}],[{...event,...e}],book,charts,new Map([['one',p]]))
const [one]=sample()
assert.deepEqual(one,{r:row,id:'LAR:a',runner:'Alex Test',team:'LAR',side:'OPP',yards:3,gap:'LE',
 first:false,td:false,fumble:true,lost:true,box:7,blockers:null,backs:2,formation:'Shotgun',
 shotgun:true,motion:true,action:false,sneak:false,rpo:null})

// Crossing the line to gain before a lost fumble does not ensure a conversion.
// A teammate recovering the ball can convert beyond the rusher's credited yardage.
const [recovered]=sample({rushing_yards:'1',first_down_rush:'1',fumble_lost:'0',td_team:''},{down:4,converted:true})
assert.deepEqual(runTotals([one,recovered]),{n:2,yards:4,first:1,td:0,late:2,conversions:1,explosive:0,stuffed:0,fumbles:2,lost:1})
assert.equal(runTotals([sample({},{converted:null})[0],sample({},{down:2,converted:true})[0]]).late,0)
const score={td_team:'LA',td_player_name:'A.Test',fumble:'0',fumble_lost:'0',first_down_rush:'1'}
assert.equal(sample(score)[0].td,true)
assert.equal(sample({...score,rush_touchdown:'0'})[0].td,false)
assert.equal(sample({...score,td_player_name:'B.Test'})[0].td,false)
assert.equal(sample({direction:''})[0].gap,'')
for(const patch of [{rusher_player_name:' '},{rushing_yards:''},{rushing_yards:'1.5'},{team:'SF'},{season:'2026'},
 {game_id:'h'},{source_play_id:'43'},{official_event:'0'},{type:'Catch'},{flag:'Declined'}])assert.deepEqual(sample(patch),[])
for(const patch of [{exclude:true},{flag:'Penalty'},{k:'Kneel'},{down:0},{down:5},{dist:''}])assert.deepEqual(sample({},patch),[])
assert.deepEqual(collectRuns([row],[event,event]),[])
assert.equal(sample({},{},[],tags,[roster,roster])[0].id,'LAR:A.Test')

// A broken secondary join cannot erase an official carry or supply ambiguous tags.
for(const charts of [[chart,chart],[{...chart,game_id:'g'}],[{...chart,play_id:'99'}],[{...chart,season:'2026'}]]){
 const [x]=sample({},{},charts)
 assert.deepEqual([x.box,x.shotgun,x.sneak,x.motion],[7,true,null,null])
}
for(const patch of [{offense_team:'SF'},{game_id:'ext'},{play_id:'99'},{nflverse_game_id:'other'}]){
 const [x]=sample({},{},[],{...tags,...patch})
 assert.deepEqual([x.box,x.shotgun],[null,null])
}
const [conflict]=sample({},{},[chart],{...tags,defenders_in_box:'8',offense_formation:'UNDER CENTER'})
assert.deepEqual([conflict.box,conflict.formation,conflict.shotgun],[null,'',null])
const [unknown]=sample({},{},[{...chart,n_defense_box:'12',qb_location:'P',n_run_blockers:'',is_motion:''}],{})
assert.deepEqual([unknown.box,unknown.formation,unknown.shotgun,unknown.motion,unknown.blockers],[null,'Pistol',null,null,null])

const inside={...one,gap:'M'}
const empty={n:0,ypc:null,firstRate:null,stuffedRate:null}
assert.deepEqual(compareEdges([one]),{edge:empty,inside:empty,groups:0,weight:0,matched:[]})
for(const patch of [{gap:'LT'},{gap:'RT'},{gap:''},{id:'other'},{team:'SF'},{sneak:true},{sneak:null},
 {box:null},{box:8},{first:null},{yards:NaN}])assert.equal(compareEdges([one,{...inside,...patch}]).groups,0)
for(const patch of [{season:2026},{down:4},{spot:'SF 21'},{spot:'50'},{spot:'SF 20'},{dist:3}]){
 assert.equal(compareEdges([one,{...inside,r:{...row,...patch}}]).groups,0)
}
for(const spot of ['50','LA 50','SF 0','XX 31','']){
 assert.equal(compareEdges([one,inside].map(x=>({...x,r:{...row,spot}}))).groups,0)
}
const pairs=(a,b)=>compareEdges([{...one,r:{...row,...a}},{...inside,r:{...row,...b}}]).groups
for(const [a,b,n] of [[1,2,1],[2,3,0],[3,6,1],[6,7,0],[7,10,1],[10,11,0],[11,22,1]]){
 assert.equal(pairs({dist:a},{dist:b}),n)
}
assert.equal(pairs({spot:'SF 1'},{spot:'SF 20'}),1)
assert.equal(pairs({spot:'SF 20'},{spot:'SF 21'}),0)
assert.equal(pairs({spot:'LA 1'},{spot:'LAR 49'}),1)

// The busier lane changes between groups. All carries count within a group.
const run=(box,gap,yards)=>({...one,box,gap,yards,first:yards>=2,fumble:false,lost:false})
const carries=[run(6,'LE',0),run(6,'RE',4),run(6,'LG',1),
 run(7,'RE',-2),run(7,'LE',10),run(7,'RG',0),run(7,'LG',2),run(7,'M',4),run(7,'M',6)]
const matched=compareEdges(carries)
assert.deepEqual(matched.matched.map(c=>[c.edge.length,c.inside.length,c.weight]),[[2,1,1],[2,4,2]])
assert.equal(matched.weight,3)
assert.deepEqual(matched.edge,{n:4,ypc:10/3,firstRate:.5,stuffedRate:.5})
assert.deepEqual(matched.inside,{n:5,ypc:7/3,firstRate:.5,stuffedRate:1/6})
assert.equal(runTotals(carries).explosive,1)
assert.equal(runTotals(carries).stuffed,3)

const zip=new URL('../SF-Codex/SF-Charting.zip',import.meta.url)
if(existsSync(zip)){
 const files=unzipSync(readFileSync(zip))
 const table=name=>csv.parse(strFromU8(files[name]),{header:true,skipEmptyLines:true}).data
 const both=name=>[name,'2025/'+name].flatMap(table)
 const data=JSON.parse(strFromU8(files['season.json']))
 const rows=data.rows.concat(data.history['2025'].rows)
 const events=both('Events.csv')
 const tags=new Map(table('2025/Participation.csv').map(p=>[p.event,p]))
 const runs=collectRuns(rows,events,both('Gamebook-Rosters.csv'),table('Charting-2026.csv').concat(table('2025/Charting-2025.csv')),tags)
 const sf=runs.filter(x=>x.side==='SF')
 assert.equal(new Set(runs.map(x=>x.r.event)).size,runs.length)
 assert.equal(new Set(runs.map(x=>x.id)).size,111)
 assert.deepEqual(runTotals(runs),{n:1546,yards:6386,first:389,td:51,late:215,conversions:130,explosive:133,stuffed:259,fumbles:14,lost:6})
 assert.deepEqual(runTotals(sf),{n:822,yards:3378,first:212,td:29,late:111,conversions:70,explosive:82,stuffed:139,fumbles:8,lost:2})
 assert.deepEqual(['LE','LT','LG','M','RG','RT','RE',''].map(g=>sf.filter(x=>x.gap===g).length),[100,79,102,253,112,80,95,1])
 assert.equal(runs.filter(x=>x.box!=null).length,1501)
 assert.equal(sf.filter(x=>x.box!=null).length,792)
 const byID=new Map(events.map(e=>[e.event,e]))
 for(const x of runs){
  const e=byID.get(x.r.event)
  assert.equal(x.blockers,null)
  assert.equal(x.yards,+e.rushing_yards)
  assert.equal(x.td,e.td_player_name===e.rusher_player_name&&e.touchdown==='True')
  if(+x.r.down>=3)assert.equal(x.r.converted,e.third_down_converted==='1'||e.fourth_down_converted==='1')
 }
 for(const [list,groups,weight,edge,inside] of [[runs,91,184,194,315],[sf,52,137,142,240]]){
  const m=compareEdges(list)
  assert.deepEqual([m.groups,m.weight,m.edge.n,m.inside.n],[groups,weight,edge,inside])
  const plays=m.matched.flatMap(c=>c.edge.concat(c.inside))
  assert.equal(new Set(plays).size,edge+inside)
  assert(plays.every(x=>x.sneak===false&&x.box>0&&x.r.spot!=='50'))
 }
 console.log('Verified',runs.length,'rushing plays, scoring credit, conversion flags and matched run directions')
}
