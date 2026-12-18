import assert from 'node:assert/strict'
import {makeSnap,tick,snap} from './src/drive/engine.js'
import {lessonRun,readFront,atMesh,laneInput,compareLanes} from './src/drive/laneRead.js'
import {comparePicks,pickedName,laneStats,hasLanes,recordLanes} from './src/drive/laneStats.js'
import {practiceLog,recordPractice,clearLog} from './src/drive/practice.js'
const store=new Map()
const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}})
function play(laneChoice,distance=4){
 const s=makeSnap({...lessonRun,distance});snap(s)
 while(!atMesh(s))tick(s)
 const read=readFront(s),lanes=compareLanes(s,read)
 while(!s.verdict)tick(s,laneInput(s,read.gates[laneChoice]))
 const g={read,lanes,laneChoice}
 assert(!recordLanes(s,{...g,lanes:lanes.slice(1)}))
 assert(!recordLanes(s,{...g,read:{...read,step:1}}))
 assert(!recordLanes(s,{...g,laneChoice:3}))
 recordPractice(s,null,null,g)
 return practiceLog().rows.at(-1)
}
for(const [a,b,longest,gap] of [[3.46,3.44,false,.1],[3.49,3.46,true,0],[4.01,3.99,false,0]]){
 const report=comparePicks([a,b,2].map(gain=>({gain,converted:gain>=4})),1)
 assert.equal(report.longest,longest)
 assert.equal(report.yards,gap)
}
const miss=play(1)
assert(hasLanes(miss))
assert.equal(pickedName(miss),'Press right')
assert(!hasLanes({...miss,defend:true}))
assert(!hasLanes({...miss,game:true}))
assert(!hasLanes({...miss,lanes:{...miss.lanes,trials:[null,null,null]}}))
const old={...miss,lanes:{...miss.lanes,version:undefined}}
assert.equal(laneStats([old]).moving,0)
assert.equal(laneStats([old]).next,undefined)
assert.equal(laneStats([miss,old]).next.r,miss)
assert.equal(laneStats([old,miss]).moving,1)
const long=play(2,12)
let stats=laneStats([miss,long,{concept:8}])
assert.equal(stats.n,2)
assert.equal(stats.opportunity,1)
assert.equal(stats.converted,0)
assert.equal(stats.next.r,miss)
assert.equal(stats.next.best,0)
play(0)
stats=laneStats(practiceLog().rows)
assert.equal(stats.next.r.distance,12)
assert.equal(stats.converted,1)
assert.equal(stats.top,1)
play(0,12)
stats=laneStats(practiceLog().rows)
assert.equal(stats.next,undefined)
assert.equal(stats.top,2)
assert.equal(stats.n,4)
assert.equal(stats.opportunity,2)
assert.equal(stats.calls[0].n,4)
clearLog()
assert.equal(laneStats(practiceLog().rows).n,0)
if(previous)Object.defineProperty(globalThis,'localStorage',previous)
else delete globalThis.localStorage
console.log('Practice read selection, opportunity counts, recommendations and retries passed')
