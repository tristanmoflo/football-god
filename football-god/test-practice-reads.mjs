import assert from 'node:assert/strict'
import {makeSnap,snap,tick,capture,throwTo,compareThrows} from './src/drive/engine.js'
import {recordPractice,practiceLog,readStats,alternateTargets} from './src/drive/practice.js?read-log'

function run(concept,spot=23){
 const s=makeSnap({concept,scheme:0,seed:1,spot,down:2,distance:7})
 snap(s)
 let choices
 while(!s.verdict){
  if(s.step===110)throwTo(s,3)
  tick(s)
  if(s.time===s.throw?.t)choices=compareThrows(capture(s))
 }
 return {s,choices}
}

const disk=new Map(),key='football-god.practice.v1'
const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
try{
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:k=>disk.get(k),setItem:(k,v)=>disk.set(k,v)
 }})
 const none=run(0),hit=run(1),miss=run(2),rush=run(3),goal=run(2,96)
 const save=({s,choices})=>recordPractice(s,null,choices).rows.at(-1)
 const legacy=save({s:miss.s})
 assert(!('firstDownTargets' in legacy))
 for(const trial of [none,hit,miss,rush,goal])save(trial)
 const saved=practiceLog().rows
 assert.deepEqual(saved.map(r=>r.firstDownTargets),[undefined,[],[2,3,4,5],[1,4],undefined,[1,5]])
 assert(goal.choices.filter(c=>c.verdict.touch).length===2)
 assert.deepEqual(saved[3],{...legacy,firstDownTargets:[1,4]})
 assert.deepEqual(readStats(saved),{
  compared:4,available:3,converted:1,alternatives:[{i:1,n:2},{i:4,n:1},{i:5,n:1}]
 })
 assert.deepEqual(readStats(saved.filter(r=>r.concept===1)),{
  compared:1,available:1,converted:1,alternatives:[]
 })
 assert.deepEqual(saved.filter(r=>alternateTargets(r).includes(4)),[saved[3]])
 // Live yards can diverge from the automatic carry. Keep both denominators separate.
 assert.equal(readStats([{...saved[2],first:false}]).converted,1)
 assert.equal(readStats([{...saved[3],first:true}]).converted,0)
 assert.deepEqual(alternateTargets(saved[2]),[])
 const choices=miss.choices
 for(const bad of [null,[],choices.slice(1),[...choices.slice(1),choices[4]],hit.choices,
                   [{...choices[0],frames:[]},...choices.slice(1)]]){
  assert.deepEqual(save({s:miss.s,choices:bad}),legacy)
 }
 assert.deepEqual(save({s:miss.s,choices:[...choices].reverse()}),saved[3])
 const invalid=[null,{},'12',[2,2],[6],[0],['2'],[-1],[1.5]].map(firstDownTargets=>({...legacy,firstDownTargets}))
 disk.set(key,JSON.stringify([...invalid,{...saved[3],defend:true,defender:19},...saved]))
 const rows=practiceLog().rows
 assert.deepEqual(rows.slice(-saved.length),saved)
 assert(rows.slice(0,invalid.length+1).every(r=>!('firstDownTargets' in r)))
 assert.deepEqual(readStats(rows),readStats(saved))
 assert.doesNotMatch(disk.get(key),/frames|releaseInfo|players|windows|paths|inputs/)
}finally{
 if(original)Object.defineProperty(globalThis,'localStorage',original)
 else delete globalThis.localStorage
}
console.log('Verified practice release comparisons, replay shortlist, incomplete data and legacy rows')
