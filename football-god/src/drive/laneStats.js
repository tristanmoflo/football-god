import {canRead,laneLabels} from './laneRead.js'

// Store only three simulation outcomes and the selected lane. The live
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
  trials.push({gain:v.gain,converted:v.first||v.touch})
 }
 return {pick,trials,manual:!!g.manual}
}
export function hasLanes(r){
 const a=r?.lanes
 return !!(r?.readBlocks&&canRead(r)&&!r.game&&a&&Number.isInteger(a.pick)&&a.pick>=0&&a.pick<3&&
  typeof a.manual==='boolean'&&Array.isArray(a.trials)&&a.trials.length===3&&
  a.trials.every(t=>Number.isFinite(t?.gain)&&Math.abs(t.gain)<=100&&typeof t.converted==='boolean'))
}
export const pickedName=r=>hasLanes(r)?laneLabels(r.concept)[r.lanes.pick]:''
const identity=r=>JSON.stringify([r.seed,r.scheme,r.concept,r.spot,r.down,r.distance,r.adjustment])
export function laneStats(rows){
 const samples=rows.filter(hasLanes),recent=new Map()
 let opportunity=0,converted=0,top=0,extra=0,manual=0
 const byCall=new Map()
 for(const r of samples){
  const {pick,trials}=r.lanes,selected=trials[pick]
  const best=trials.reduce((j,t,i)=>t.gain>trials[j].gain?i:j,0)
  const yards=trials[best].gain-selected.gain
  const canConvert=trials.some(x=>x.converted)
  const miss=canConvert&&!selected.converted
  const longest=!miss&&yards<.05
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
  recent.set(identity(r),{r,best,miss,yards,longest})
 }
 const next=[...recent.values()].filter(x=>!x.longest)
  .sort((a,b)=>Number(b.miss)-Number(a.miss)||b.yards-a.yards)[0]
 return {n:samples.length,opportunity,converted,top,manual,extra,calls:[...byCall.values()],next}
}
