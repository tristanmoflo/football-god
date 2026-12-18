import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {strFromU8,unzipSync} from 'fflate'
import csv from 'papaparse'
import {lineupsFor} from './src/lineups.js'
import {preview} from './src/preview.js'
import {rosterIdentity,sharedFilm,sharedCount,selectShared} from './src/sharedFilm.js'

const roster=[
 {game_id:'g',team:'SF',number:'0',gsis_id:'x',full_name:'Alpha',position:'WR'},
 {game_id:'g',team:'LAR',number:'2',gsis_id:'y',ftn_name:'Bravo',position:'CB'}
]
const names=['A. One','A One','A. Two'].map(full_name=>({...roster[0],full_name}))
const identify=rosterIdentity([...names,roster[1]])
assert.equal(identify(names[0]),identify(names[1]))
assert.notEqual(identify(names[0]),identify(names[2]))
assert.equal(identify(roster[1]),'LAR-y')
const [a,b]=[['SF',0,-2,20],['LA',2,1,24]]
const notes=[['SF',0,'Alpha','Inside'],['LAR',2,'Bravo','Outside']]
const frame=(points,angle='Wide')=>['Snap',angle,'01:10',points]
const row={event:'one',game_id:'g',season:2026,t:'SF',opp:'LAR',observations:notes,frames:[frame([a,b])]}
const listed=roster.map(p=>({...p,jersey:p.number,provider:'FTN'}))
const sample=(delta={},book=roster,list=listed)=>sharedFilm([{...row,...delta}],book,()=>list)
const [pair]=sample()
const [moment]=pair.moments
assert.equal(pair.identity,'SF-x/LAR-y')
assert.equal(moment.gap,5)
assert.equal(moment.a.obs,'Inside')
assert.equal(moment.b.obs,'Outside')
assert.equal(moment.listed,true)
assert.equal(sample({},roster,[listed[0]])[0].moments[0].listed,false)
assert.equal(sharedFilm([row],roster)[0].moments[0].listed,false)
assert.deepEqual(sharedCount([]),{events:0,games:0,listed:0,n:0})

// Each side needs a unique jersey, row in the game roster, note and point at the same instant.
for(const delta of [
 {exclude:true},{game_id:'other'},{opp:'SEA'},{frames:[]},{observations:[notes[0]]},
 {observations:notes.concat([notes[1]])},{frames:[frame([a,b,a])]},
 {frames:[frame([a]),frame([b],'End zone')]},{frames:[frame([a,['LA',2,NaN,24]])]},
 {frames:[frame([a,['LA',2,1,null]])]}
])assert.deepEqual(sample(delta),[])
assert.deepEqual(sample({},roster.concat(roster[1])),[])
assert.deepEqual(sample({},[roster[0],{...roster[1],gsis_id:''}]),[])
assert.deepEqual(sample({},roster,listed.concat(listed[0])),[])
assert.deepEqual(sample({},roster,[{...listed[1],gsis_id:'z'}]),[])
const demo=unzipSync(preview())
const parse=(files,name)=>csv.parse(strFromU8(files[name]),{header:true,skipEmptyLines:true}).data
assert.deepEqual(sharedFilm(JSON.parse(strFromU8(demo['season.json'])).rows,parse(demo,'Gamebook-Rosters.csv')),[])

// Follow a player across a number change and keep the new wearer of the old number separate.
const next={...row,season:2025,event:'three',game_id:'h',t:'LA',opp:'LA',
 observations:[['SF',0,'Charlie','Inside'],notes[1],['SF',3,'Alpha','Deep']],frames:[frame([a,b,['SF',3,2,5]])]}
const book=roster.concat(
 {...roster[0],game_id:'h',gsis_id:'z',full_name:'Charlie'},
 {...roster[1],game_id:'h'},
 {...roster[0],game_id:'h',number:'3',position:'TE'}
)
const two={...row,event:'two',frames:[...row.frames,['Throw','Wide','01:12',[a,b]]]}
const pairs=sharedFilm([next,row,two],book,r=>r===two?listed:[])
const ranked=selectShared(pairs)
assert.deepEqual(ranked[0].moments.map(m=>m.a.who.position),['TE','WR','WR','WR'])
assert.equal(selectShared(pairs,{year:'2026'})[0].sf.position,'WR')
assert.equal(selectShared(pairs,{search:'TE'})[0].events,1)
assert.deepEqual(ranked.map(p=>p.identity),['SF-x/LAR-y','SF-z/LAR-y'])
assert.deepEqual(sharedCount(ranked[0].moments),{events:3,games:2,listed:1,n:4})
for(const query of [{player:'SF-x'},{search:'  aLPha '},{search:'CB',unit:'SF'},{year:'2026'}]){
 assert.deepEqual(selectShared(pairs,query).map(p=>p.identity),[pair.identity])
}
assert.equal(selectShared(pairs,{player:'LAR-y',team:'LAR',year:'2025',unit:'OPP'}).length,2)
for(const query of [{phase:'Throw',unit:'OPP'},{year:'2025',unit:'SF'},{team:'ARI'},{player:'SF-y'}]){
 assert.deepEqual(selectShared(pairs,query),[])
}
const [throwOnly]=selectShared(pairs,{phase:'Throw'})
assert.deepEqual([throwOnly.games,throwOnly.events,throwOnly.listed,throwOnly.n,throwOnly.moments[0].index],[1,1,1,1,1])
assert.equal(ranked[0].moments.length,4)

const zip='../SF-Codex/SF-Charting.zip'
if(existsSync(zip)){
 const files=unzipSync(readFileSync(zip))
 const table=name=>parse(files,name)
 const both=name=>[name,'2025/'+name].flatMap(table)
 const data=JSON.parse(strFromU8(files['season.json']))
 const rows=data.rows.concat(data.history['2025'].rows)
 const rosters=both('Gamebook-Rosters.csv')
 const ftn=new Map(table('2025/Participation.csv').map(p=>[p.event,p]))
 const pro=new Map()
 for(const p of table('NFL-Pro-Lineups.csv')){
  if(!pro.has(p.event))pro.set(p.event,[])
  pro.get(p.event).push({...p,provider:'NFL Pro'})
 }
 const result=selectShared(sharedFilm(rows,rosters,r=>lineupsFor(r.event,ftn,pro)))

 // Reconstruct the cross-team product from the source tables, independently of season.json.
 const club=t=>t==='LA'?'LAR':t==='ARZ'?'ARI':t
 const key=(id,team,n)=>[id,club(team),n].join('/')
 const jerseys=new Map(rosters.map(p=>[key(p.game_id,p.team,p.number),p]))
 const names=new Map()
 const playerName=p=>(p.full_name||p.ftn_name||p.gamebook_name||'').replace(/[^a-zA-Z0-9]/g,'').toLowerCase()
 for(const p of rosters){
  const k=club(p.team)+'-'+p.gsis_id
  if(!names.has(k))names.set(k,new Set())
  names.get(k).add(playerName(p))
 }
 const obs=new Map()
 for(const name of ['Players.csv','2025/Players.csv']){
  for(const p of table(name))if(p.motion&&p.jersey)obs.set(key(p.event,p.team,p.jersey),p.motion)
 }
 const frames=new Map()
 for(const p of both('Coordinates.csv')){
  const frameKey=[p.event,p.phase,p.camera,p.frame].join('|')
  if(!frames.has(frameKey))frames.set(frameKey,{sf:[],opp:[]})
  const roster=jerseys.get(key(p.game_id,p.team,p.jersey))
  const id=roster?.gsis_id,base=club(p.team)+'-'+id
  const note=obs.get(key(p.event,p.team,p.jersey))
  assert(id&&note,frameKey)
  const f=ftn.get(p.event)
  const listed=f?[f.offense_players,f.defense_players].join(';').split(';').includes(id):
    pro.get(p.event)?.some(v=>v.gsis_id===id)
  frames.get(frameKey)[p.team==='SF'?'sf':'opp'].push({
   identity:names.get(base).size>1?club(p.team)+'-'+playerName(roster)+'-'+id:base,point:[p.team,+p.jersey,+p.depth_yards,+p.lateral_yards],
   note,provider:listed?(f?'FTN':'NFL Pro'):undefined
  })
 }
 const expected=new Map()
 for(const [frameKey,{sf,opp}] of frames){
  for(const a of sf)for(const b of opp){
   const id=a.identity+'/'+b.identity
   if(!expected.has(id))expected.set(id,new Map())
   const moments=expected.get(id)
   assert(!moments.has(frameKey))
   moments.set(frameKey,[a,b])
  }
 }
 assert.equal(result.length,expected.size)
 for(const p of result){
  const moments=expected.get(p.identity)
  assert(moments?.size>0)
  assert.equal(p.n,moments.size)
  const plays=new Set(),games=new Set(),verified=new Set()
  for(const m of p.moments){
   const {r,index,phase,angle,stamp}=m
   assert.deepEqual(r.frames[index].slice(0,3),[phase,angle,stamp])
   const frameKey=[r.event,phase,angle,stamp].join('|')
   const points=moments.get(frameKey)
   assert(points,frameKey)
   for(const [i,v] of [m.a,m.b].entries()){
    assert.deepEqual({identity:v.who.identity,point:v.point,note:v.obs,provider:v.list},points[i])
   }
   assert.equal(m.listed,points.every(v=>v.provider))
   plays.add(r.event)
   games.add(r.game_id)
   if(m.listed)verified.add(r.event)
   moments.delete(frameKey)
  }
  assert.deepEqual([p.events,p.games,p.listed],[plays.size,games.size,verified.size])
  expected.delete(p.identity)
 }
 assert.equal(expected.size,0)
 console.log('Shared film',result.length,'pairs',sharedCount(result.flatMap(p=>p.moments)))
}
