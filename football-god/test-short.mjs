import assert from 'node:assert/strict'
import {calls,makeSnap,snap,tick,throwTo} from './src/drive/engine.js'
import {options,size,situationFor,readEdge,compareCalls,totals,summarize,saveShort,loadShort,validSession} from './src/drive/short.js'
import {shells} from './src/drive/defense.js'
assert.deepEqual(options.map(i=>calls[i].name),['Lead right','Fake flat'])
assert.equal(size,shells.length)
for(const seed of [-1,1.3,1e10,null])assert.throws(()=>situationFor(seed,0))
for(const i of [-1,3.8,6])assert.throws(()=>situationFor(1,i))
const cases=new Set(),results=[]
let count=0
for(const seed of [0,1,7,30,51,120,0x7fffffff]){
 const schemes=new Set()
 for(let index=0;index<size;index++){
  const config=situationFor(seed,index)
  schemes.add(config.scheme)
  const [a,b]=options.map(concept=>makeSnap({...config,concept}))
  assert.deepEqual(a.players,b.players)
  assert.deepEqual(readEdge(a),readEdge({...b,shell:'Hidden',scheme:undefined}))
  const initial=readEdge(a)
  assert(initial.marker>=11&&a.players[initial.marker].number===initial.number)
  assert.deepEqual(compareCalls(a),[])
  snap(a);snap(b)
  while(!a.verdict||!b.verdict){
   if(b.step===138)throwTo(b,3)
   tick(a);tick(b)
   if(b.step<=76){
    for(const i of [0,5]){
     assert.equal(a.players[i].x,b.players[i].x)
     assert.equal(a.players[i].z,b.players[i].z)
    }
   }
  }
  assert.deepEqual(readEdge(a),initial)
  const original=structuredClone(a)
  const choices=compareCalls(a)
  assert.deepEqual(a,original)
  for(const [i,s] of [a,b].entries()){
   const alt=choices[i]
   assert.deepEqual(alt.verdict,s.verdict)
   assert.deepEqual(alt.frames.at(-1),s)
   const f=alt.frames.find(p=>p.throw)
   if(i===1)assert.equal(f.time,160/120)
   const row=summarize(s,choices)
   assert.equal(row.picked,row.live)
   cases.add(row.picked+'/'+row.other)
   if(!i)results.push(row)
   count++
  }
 }
 assert.equal(schemes.size,shells.length)
}
assert(cases.has('true/false')&&cases.has('false/true')&&cases.has('true/true'))
const series={seed:0,rows:results.slice(0,6)}
assert(validSession(series))
assert(!validSession({...series,rows:results}))
assert(!validSession({...series,rows:[{...results[0],call:1}]}))
assert(!validSession({...series,rows:[{...results[0],picked:1}]}))
assert.deepEqual(totals([{live:true,picked:true,other:true},{live:false,picked:true,other:false},{live:true,picked:false,other:true}]),{live:2,correct:1,split:2})
assert(!saveShort(series))
assert.deepEqual(loadShort(),series)
const memory=new Map()
globalThis.localStorage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)}
assert(saveShort(series))
assert.deepEqual(loadShort(),series)
memory.set([...memory.keys()][0],'corrupt')
assert.equal(loadShort().rows.length,0)
delete globalThis.localStorage
console.log('Verified',count,'paired short-yardage replays, mesh, isolated score and session restore')
