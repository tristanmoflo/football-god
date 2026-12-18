import {readFileSync,existsSync} from 'node:fs'
import {strFromU8,unzipSync} from 'fflate'
import csv from 'papaparse'
import assert from 'node:assert/strict'
import {aggregate,collectShort,initial,splitShort} from './src/shortStudy.js'

const row={event:'a',t:'SF',opp:'LAR',game_id:'2026-REG-01',w:'1',season:2026,down:'3',dist:'1',
 spot:'SF 25',q:1,clock:'13:12',sf_before:0,opp_before:0,chart:'Under center · motion',k:'Catch',converted:true,pid:'123'}
const tag={event:'a',game_id:'2026_01_SF_LA',play_id:'123',starting_hash:'L',n_defense_box:'7',is_motion:'TRUE',is_play_action:'FALSE'}
const one=(delta={},tags=[tag])=>collectShort([{...row,...delta}],tags)[0]
assert.deepEqual(one(),{r:row,season:'2026',unit:'SF',down:'3',yards:'1',made:true,
 formation:'Under center',hash:'Left',motion:'Yes',box:'7',mapped:false,call:'Other dropback'})
for(const change of [
 {exclude:true},{flag:'Penalty'},{k:'Punt'},{k:'Kneel'},{event:''},{game_id:''},{t:''},
 {converted:1},{converted:null},{converted:'false'},{spot:''},{clock:'bad'},{sf_before:null},{opp_before:null},
 ...[1,2,3.5,5,''].map(down=>({down})),...[-1,0,1.5,4,'',undefined,'bad'].map(dist=>({dist}))
])assert.equal(one(change),undefined,JSON.stringify(change))

// Losing a chart join must preserve both the play and its known result.
const unknown={...one(),hash:'Unknown',motion:'Unknown',box:'Unknown',call:'Untagged dropback'}
for(const tags of [[],[tag,tag],[tag,{...tag,play_id:'456'},tag],
 ...[{event:'b'},{play_id:'456'},...['2025_01_SF_LA','2026_02_SF_LA','2026_01_SF_ARI','2026_01_LA_SEA',
 '2026_01_SF_LA_extra',''].map(game_id=>({game_id}))].map(delta=>[{...tag,...delta}])
])assert.deepEqual(one({},tags),unknown)
assert.equal(one({pid:''},[{...tag,play_id:''}]).call,'Untagged dropback')
assert.equal(one({opp:'ARI'},[{...tag,game_id:'2026_01_ARZ_SF'}]).hash,'Left')
for(const n_defense_box of ['',undefined,'5.6',-1,0,12,'bad']){
 assert.deepEqual(one({},[{...tag,n_defense_box,starting_hash:'?',is_motion:'',is_play_action:'?'}]),unknown)
}
assert.equal(one({gun:true}).formation,'Unknown')
assert.equal(one({chart:''}).formation,'Unknown')
for(const k of ['Catch','Incomplete','INT','Scramble','Sack','Run']){
 assert.equal(one({k},[{...tag,is_play_action:'TRUE'}]).call,k==='Run'?'Run':'Play action')
}
assert.equal(one({k:'Run'},[]).call,'Run')

assert.equal(one({chart:'Shotgun'}).formation,'Shotgun')
assert.equal(one({chart:'Pistol',gun:true}).formation,'Pistol')
assert.equal(one({},[{...tag,starting_hash:'R'}]).hash,'Right')
assert.equal(one({},[{...tag,n_defense_box:'1'}]).box,'1')
assert.equal(one({},[{...tag,n_defense_box:'11'}]).box,'11')

const empty={n:0,hits:0,games:0,mapped:0,rate:null,range:null}
assert.deepEqual(aggregate([]),empty)
assert.equal(aggregate([one()]).range[1],1)
assert.equal(aggregate([one({converted:false})]).range[0],0)
assert.deepEqual(splitShort([one(),unknown],{...initial,box:'Unknown',motion:'Unknown',hash:'Unknown'}).list,[unknown])
const sample=[one(),one({converted:false,frames:[{}]}),one({k:'Run'}),one({k:'Sack',converted:false},[{...tag,is_play_action:''}]),
 one({down:4,dist:3,game_id:'game2'},[{...tag,is_play_action:'TRUE'}]),
 one({t:'LAR'}),one({season:2025},[{...tag,game_id:'2025_01_SF_LA'}]),one({chart:'Pistol'}),one({},[{...tag,n_defense_box:'11'}]),
 one({},[{...tag,is_motion:'FALSE'}]),one({},[{...tag,starting_hash:'M'}])]
const filters={...initial,season:'2026',formation:'Under center',box:'7',motion:'Yes',hash:'Left'}
assert.equal(splitShort(sample,initial).summary.n,sample.length-1)
const full=splitShort(sample,filters)
assert.deepEqual(full.list,sample.slice(0,5))
assert.equal(full.summary.games,2)
assert.deepEqual(splitShort(sample,{...filters,down:'4'}).list,[sample[4]])
assert.deepEqual(splitShort(sample,{...filters,yards:'1'}).list,sample.slice(0,4))
assert.deepEqual(splitShort(sample,{...filters,unit:'OPP'}).list,[sample[5]])
assert.deepEqual(splitShort(sample,{...filters,hash:'Middle'}).list,[sample[10]])
assert.deepEqual(full.matrix.map(v=>[v.down,v.yards,v.n,v.hits]),[
 ['3','1',4,2],['3','2',0,0],['3','3',0,0],['4','1',0,0],['4','2',0,0],['4','3',1,1]])
const spot={...filters,down:'3',yards:'1',call:'Other dropback'}
const drill=splitShort(sample,{...spot,only3d:true,stopped:true})
assert.deepEqual(drill.matrix,full.matrix)
assert.deepEqual(drill.calls.map(v=>[v.name,v.n,v.hits]),[['Run',1,1],['Other dropback',2,1],['Untagged dropback',1,0]])
assert.deepEqual(drill.list,[sample[1]])
assert.deepEqual(drill.summary,splitShort(sample,spot).summary)
const {range,...counts}=drill.summary
assert.deepEqual(counts,{n:2,hits:1,games:1,mapped:1,rate:0.5})
assert(Math.abs(range[0]-0.094531205734)<1e-10&&Math.abs(range[1]-0.905468794266)<1e-10)
const absent=splitShort(sample,{...spot,call:'Play action'})
assert.deepEqual(absent.summary,empty)
assert.deepEqual(absent.calls.find(v=>v.name==='Play action'),{name:'Play action',...empty})
assert.deepEqual(splitShort(sample,{...filters,stopped:true}).list,[sample[1],sample[3]])
assert.deepEqual(splitShort(sample,{...filters,only3d:true}).list,[sample[1]])

const zip='../SF-Codex/SF-Charting.zip'
if(existsSync(zip)){
 const files=unzipSync(readFileSync(zip))
 const data=JSON.parse(strFromU8(files['season.json']))
 const parse=file=>csv.parse(strFromU8(files[file]),{header:true,skipEmptyLines:true}).data
 const rows=data.rows.concat(data.history['2025'].rows)
 const charts=['Charting-2026.csv','2025/Charting-2025.csv'].flatMap(parse)
 const book=collectShort(rows,charts)
 assert.equal(new Set(book.map(p=>p.r.event)).size,book.length)
 for(const [season,prefix] of [['2025','2025/'],['2026','']]){
  // Rebuild the denominator and results from source event flags, independently of season.json.
  const source=parse(prefix+'Events.csv').filter(e=>!e.flag&&['3','4'].includes(e.down)&&['1','2','3'].includes(e.distance)
    &&['Run','Catch','Incomplete','INT','Sack','Scramble'].includes(e.type))
  const mapped=new Set(parse(prefix+'Coordinates.csv').map(v=>v.event))
  const byPlay=new Map(parse(prefix+'Charting-'+season+'.csv').map(v=>[v.game_id+'/'+v.play_id,v]))
  const expected=source.map(e=>{
   const field=e.down==='3'?'third_down_':'fourth_down_'
   assert.equal(+e[field+'converted'] + +e[field+'failed'],1)
   const c=byPlay.get(e.nflverse_game_id+'/'+e.source_play_id)??{}
   if(c.event)assert.equal(c.event,e.event)
   const formation=c.qb_location==='U'&&e.shotgun_mentioned==='True'?'Unknown':
     ({U:'Under center',S:'Shotgun',P:'Pistol'})[c.qb_location]||'Unknown'
   return {event:e.event,season,unit:e.team==='SF'?'SF':'OPP',down:e.down,yards:e.distance,
    made:e[field+'converted']==='1',mapped:mapped.has(e.event),formation,
    motion:({TRUE:'Yes',FALSE:'No'})[c.is_motion]||'Unknown',hash:({L:'Left',M:'Middle',R:'Right'})[c.starting_hash]||'Unknown',
    box:c.n_defense_box||'Unknown',call:e.type==='Run'?'Run':({TRUE:'Play action',FALSE:'Other dropback'})[c.is_play_action]||'Untagged dropback'}
  })
  assert.equal(book.filter(v=>v.season===season).length,source.length)
  for(const unit of ['SF','OPP']){
   const group=expected.filter(v=>v.unit===unit)
   const {list,matrix,calls,summary}=splitShort(book,{...initial,season,unit})
   assert(group.length>0)
   const truth=new Map(group.map(v=>[v.event,v]))
   assert.equal(list.length,group.length)
   const games=new Set(source.filter(e=>truth.has(e.event)).map(e=>e.game_id))
   assert.equal(summary.games,games.size)
   for(const {r,...item} of list)assert.deepEqual({event:r.event,...item},truth.get(r.event))
   for(const [key,total] of [['n',group.length],['hits',group.filter(v=>v.made).length],['mapped',group.filter(v=>v.mapped).length]]){
    assert.equal(summary[key],total)
    for(const table of [matrix,calls])assert.equal(table.reduce((sum,v)=>sum+v[key],0),total)
   }
   for(const key of ['formation','motion','box','hash']){
    for(const value of new Set(group.map(v=>v[key]))){
     const filtered=splitShort(book,{...initial,season,unit,[key]:value})
     const events=group.filter(v=>v[key]===value).map(v=>v.event)
     assert.deepEqual(filtered.list.map(v=>v.r.event).sort(),events.sort())
     assert.equal(filtered.matrix.reduce((sum,v)=>sum+v.n,0),events.length)
    }
   }
   for(const cell of matrix){
    const query={...initial,season,unit,down:cell.down,yards:cell.yards}
    const subset=group.filter(v=>v.down===cell.down&&v.yards===cell.yards)
    assert.equal(cell.n,subset.length)
    assert.equal(cell.hits,subset.filter(v=>v.made).length)
    for(const {name,n,hits} of splitShort(book,query).calls){
     const plays=subset.filter(v=>v.call===name)
     assert.equal(n,plays.length)
     assert.equal(hits,plays.filter(v=>v.made).length)
     const filtered=splitShort(book,{...query,call:name,only3d:true,stopped:true})
     assert.deepEqual(filtered.list.map(v=>v.r.event).sort(),plays.filter(v=>v.mapped&&!v.made).map(v=>v.event).sort())
    }
   }
   console.log('Short yardage',season,unit,summary.hits+'/'+summary.n,'mapped',summary.mapped)
  }
 }
}
for(const dist of ['01','1.0'])assert.equal(one({dist}).yards,'1')
assert.equal(one({},[{...tag,starting_hash:'constructor'}]).hash,'Unknown')
