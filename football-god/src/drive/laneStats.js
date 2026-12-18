import {canRead,laneLabels} from './laneRead.js'

import {traceLane,trend} from './laneMotion.js'

// Save the three guided outcomes and a distance change for each. The live
// result already lives on the row and can include a late user override.
export function recordLanes(s,g){
 if(!g||!canRead(s)||!s.verdict||!Array.isArray(g.lanes)||g.lanes.length!==3)return
 const {laneChoice:pick}=g
 if(!Number.isInteger(pick)||pick<0||pick>2)return
 const trials=[]
 for(let i=0;i<3;i++){
  const branch=g.lanes[i],start=branch?.frames?.[0],v=branch?.verdict
  if(branch?.gate?.index!==i||start?.paths!==s.paths||start.step!==g.read?.step||
    !Number.isFinite(v?.gain)||typeof v.first!=='boolean'||typeof v.touch!=='boolean')return
  const delta=traceLane(g.actual,g.read,branch.gate)?.delta
  trials.push({gain:v.gain,converted:v.first||v.touch,...(delta==null?{}:{delta})})
 }
 return {pick,trials,manual:!!g.manual,version:g.read.version,perimeter:!!s.perimeter}
}
export function hasLanes(r){
 const a=r?.lanes
 return !!(r?.readBlocks&&canRead(r)&&!r.game&&a&&Number.isInteger(a.pick)&&a.pick>=0&&a.pick<3&&
  typeof a.manual==='boolean'&&Array.isArray(a.trials)&&a.trials.length===3&&
  a.trials.every(t=>Number.isFinite(t?.gain)&&Math.abs(t.gain)<=100&&typeof t.converted==='boolean'))
}
export const pickedName=r=>hasLanes(r)?laneLabels(r.concept,r.lanes.version??1)[r.lanes.pick]:''
const identity=r=>JSON.stringify([r.seed,r.scheme,r.concept,r.spot,r.down,r.distance,r.adjustment])
// Use the same tenth of a yard as the split-screen and practice cards.
// Crossing the line to gain wins even if both displays round to 4.0.
export function comparePicks(trials,pick){
 const best=trials.reduce((j,t,i)=>t.gain>trials[j].gain?i:j,0)
 const selected=trials[pick]
 const yards=Number((Number(trials[best].gain.toFixed(1))-Number(selected.gain.toFixed(1))).toFixed(1))
 const canConvert=trials.some(x=>x.converted)
 const miss=canConvert&&!selected.converted
 return {best,yards,canConvert,miss,longest:!miss&&yards===0}
}
export function laneStats(rows){
 const samples=rows.filter(hasLanes),recent=new Map()
 let opportunity=0,converted=0,top=0,extra=0,manual=0
 const byCall=new Map()
 for(const r of samples){
  const {pick,trials}=r.lanes,selected=trials[pick]
  const {best,yards,canConvert,miss,longest}=comparePicks(trials,pick)
  if(canConvert)opportunity++
  if(selected.converted)converted++
  if(longest)top++
  if(r.lanes.manual)manual++
  extra+=yards
  const call=byCall.get(r.concept)||{id:r.concept,n:0,top:0,extra:0}
  call.n++
  if(longest)call.top++
  call.extra+=yards
  byCall.set(r.concept,call)
  // Repeating the same situation replaces its recommendation. History
  // and rates still include every attempt.
  if(r.lanes.version===2)recent.set(identity(r),{r,best,miss,yards,longest})
 }
 const next=[...recent.values()].filter(x=>!x.longest)
  .sort((a,b)=>Number(b.miss)-Number(a.miss)||b.yards-a.yards)[0]
 return {n:samples.length,moving:recent.size,opportunity,converted,top,manual,extra,calls:[...byCall.values()],next}
}

// A repeated handoff is one situation. Only its most recent pick enters
// the decision column. Each distinct handoff contributes three trials.
export function motionStats(rows){
 const latest=new Map()
 for(const r of rows){
  if(!hasLanes(r)||r.lanes.version!==2||!r.lanes.perimeter||
     !r.lanes.trials.every(t=>Number.isFinite(t.delta)&&Math.abs(t.delta)<10))continue
  latest.set(identity(r),r.lanes)
 }
 if(!latest.size)return
 const bins=['Closing','Steady','Widening'].map(label=>({label,n:0,picked:0,sum:0,converted:0}))
 for(const {pick,trials} of latest.values())trials.forEach((t,i)=>{
  const bin=bins.find(b=>b.label===trend(t.delta))
  bin.n++
  bin.sum+=t.gain
  if(i===pick)bin.picked++
  if(t.converted)bin.converted++
 })
 return {n:latest.size,bins}
}
