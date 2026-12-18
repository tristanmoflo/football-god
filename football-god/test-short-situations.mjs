import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {strFromU8,unzipSync} from 'fflate'
import csv from 'papaparse'
import {collectShort,shortSpot} from './src/shortStudy.js'
import {makeSnap,snap,tick} from './src/drive/engine.js'
import {situationFor,loadShort,saveShort,size,compareCalls,readEdge,summarize} from './src/drive/short.js'

const row={event:'A',t:'SF',opp:'LAR',game_id:'2026-REG-01',w:'1',season:2026,down:'4',dist:'2',
 spot:'LAR 19',q:1,clock:'13:12',sf_before:0,opp_before:0,k:'Run',converted:true}
const original={down:4,distance:2,spot:81}
assert.deepEqual(shortSpot(row),original)
for(const [t,opp,spot,x] of [
 ['SF','LA','LAR 19',81],['LA','SF','LAR 19',19],['ARI','SF','ARZ 7',7],
 ['SF','ARI','ARZ 7',93],['ARZ','SF','SF 7',93],['SF','LA','50',50]
])assert.deepEqual(shortSpot({...row,t,opp,spot}),{...original,spot:x})
for(const delta of [{exclude:true},{flag:'Penalty'},{down:'2'},{down:'5'},{dist:'0'},{dist:4},{dist:2.5},
 {k:'Punt'},{converted:null},{spot:''},{spot:'SF 0'},{spot:'SF 60'},{spot:'LAR 1'},{spot:'SF 3.5'},{spot:'MIA 10'}]){
 assert.equal(shortSpot({...row,...delta}),undefined,JSON.stringify(delta))
}
for(const delta of [{spot:0},{spot:99},{spot:1.2},{down:2},{distance:0},{distance:4}]){
 assert.throws(()=>situationFor(1,0,{...original,...delta}),RangeError)
}

// Neither the original call and outcome nor the score or tags may pick the simulated defense.
const hidden={...row,converted:false,k:'Sack',y:-7,chart:'Shotgun · play action',sf_before:21,opp_before:16,
 q:4,clock:'0:08',scheme:2,concept:1,seed:4,frames:[],n_defense_box:'9',coverage:'Man'}
assert.deepEqual(shortSpot(hidden),original)
for(const seed of [0,135,0x7fffffff])for(let i=0;i<size;i++){
 const expected={...situationFor(seed,i),...original}
 assert.deepEqual(situationFor(seed,i,shortSpot(hidden)),expected)
 assert.deepEqual(situationFor(seed,i,{...hidden,...original}),expected)
}

let simulations=0
const outcomes=new Set()
function run(config,index){
 const settings=situationFor(329,index,config)
 assert.deepEqual(settings,{...situationFor(329,index),...config})
 const live=makeSnap(settings)
 assert.equal(live.ball.x,config.spot)
 assert(Number.isFinite(readEdge(live).width))
 assert.equal(readEdge(live).number,live.shell==='Cover 3'?24:52)
 assert(snap(live))
 for(let i=0;i<2000&&!live.verdict;i++)tick(live)
 assert(live.verdict)
 const choices=compareCalls(live)
 assert.equal(choices.length,2)
 assert.deepEqual(choices[0].verdict,live.verdict)
 for(const {frames,verdict:v} of choices){
  const first=frames[0]
  for(const key of ['spot','distance','down','seed','scheme'])assert.equal(first[key],settings[key])
  assert(v.spot>=0&&v.spot<=100)
  assert.equal(v.gain,v.spot-config.spot)
  assert.equal(v.first,v.gain>=config.distance-1e-6&&!v.turnover&&!v.safety)
  assert.equal(v.downs,config.down===4&&!v.first&&!v.turnover&&!v.touch&&!v.safety)
  outcomes.add(v.title)
  simulations++
 }
 return summarize(live,choices)
}
let result
for(const [down,distance,spot] of [[4,1,1],[3,2,2],[4,2,49],[3,3,50],[3,3,97],[4,2,98],[4,1,99]]){
 for(let i=0;i<size;i++)result=run({down,distance,spot},i)
}
for(const label of ['Touchdown','Turnover on downs','Safety'])assert(outcomes.has(label))

// A scored rep belongs only to its source event, even when device storage is unavailable.
const memory=new Map()
const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
const a={seed:0,rows:[result]},b={seed:1,rows:[result,result]},base={seed:2,rows:[result]}
try{
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  setItem:(k,v)=>memory.set(k,v),getItem:k=>memory.get(k)??null
 }})
 assert(saveShort(base))
 assert(saveShort(a,'W01-001'))
 assert(saveShort(b,'2025-REG-01-001'))
 assert.deepEqual(loadShort(),base)
 assert.deepEqual(loadShort('W01-001'),a)
 assert.deepEqual(loadShort('2025-REG-01-001'),b)
 assert.equal(loadShort('W01-002').rows.length,0)
 assert(!saveShort({...a,seed:-1},'W01-001'))
 assert.deepEqual(loadShort('W01-001'),a)
 const write=globalThis.localStorage.setItem
 globalThis.localStorage.setItem=()=>{throw new Error('Storage disabled')}
 assert(!saveShort(b,'W01-001'))
 assert(!saveShort(a,'W01-002'))
 assert.deepEqual(loadShort('W01-001'),b)
 assert.deepEqual(loadShort('W01-002'),a)
 assert.deepEqual(loadShort(),base)
 assert.deepEqual(loadShort('2025-REG-01-001'),b)
 globalThis.localStorage.setItem=write
 assert(saveShort(a,'W01-001'))
 assert(saveShort(b,'W01-002'))
 assert.deepEqual(loadShort('W01-001'),a)
 assert.deepEqual(loadShort('W01-002'),b)
}finally{
 if(previous)Object.defineProperty(globalThis,'localStorage',previous)
 else delete globalThis.localStorage
}

const zip='../SF-Codex/SF-Charting.zip'
if(existsSync(zip)){
 const files=unzipSync(readFileSync(zip),{filter:f=>['season.json','Events.csv','2025/Events.csv'].includes(f.name)})
 const data=JSON.parse(strFromU8(files['season.json']))
 const rows=data.rows.concat(data.history['2025'].rows)
 const actual=collectShort(rows,[]).map(v=>v.r.event).sort()
 // Independently use nflverse's possession and field-side codes, including MID 50.
 const expected=new Map()
 for(const file of ['Events.csv','2025/Events.csv']){
  for(const e of csv.parse(strFromU8(files[file]),{header:true,skipEmptyLines:true}).data){
   if(e.flag||!['3','4'].includes(e.down)||!['1','2','3'].includes(e.distance)||
     !['Run','Catch','Incomplete','INT','Scramble','Sack'].includes(e.type))continue
   const [side,yard]=e.nflverse_spot.split(' ')
   assert(side===e.nflverse_posteam||side===e.nflverse_defteam||e.nflverse_spot==='MID 50',e.event)
   const spot=side===e.nflverse_defteam?100-Number(yard):Number(yard)
   expected.set(e.event,{spot,down:+e.down,distance:+e.distance})
  }
 }
 assert.deepEqual(actual,[...expected.keys()].sort())
 let count=0
 for(const r of rows){
  const config=shortSpot(r)
  assert.deepEqual(config,expected.get(r.event),r.event)
  if(config)run(config,count++%size)
 }
 assert.equal(count,expected.size)
 console.log('Verified',count,'individual short-yardage starts against both seasons of field-side data')
}
console.log('Verified',simulations,'short-yardage simulations, field limits and per-play saves')
