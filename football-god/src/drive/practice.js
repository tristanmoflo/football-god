import {calls,names} from './engine.js'
import {normalize} from './audible.js'
import {moves} from './branches.js'
import {hasLanes,recordLanes} from './laneStats.js'
import {clearPracticeClips} from './recording.js'
const key='football-god.practice.v1'
import {shells,isDefender,playerCredit} from './defense.js'
export {shells}
let memory=[]
let volatile=false
const receiver=i=>Number.isInteger(i)&&i>=1&&i<=5
function hasComparison(r){
  const targets=r.firstDownTargets
  return !r.defend&&receiver(r.target)&&Number.isFinite(r.release)&&!calls[r.concept]?.run&&
    Array.isArray(targets)&&targets.length<=5&&targets.every(receiver)&&new Set(targets).size===targets.length
}
// Require all five throws from the same release. A missing comparison and
// a comparison in which no one converted have different denominators.
function firstDownTargets(s,choices){
  const f=s.releaseInfo
  if(!f||s.defend||s.kick||calls[s.concept].run||!Array.isArray(choices)||choices.length!==5)return
  const targets=[],seen=new Set()
  for(const a of choices){
    const frame=a?.frames?.[0]
    if(!receiver(a?.i)||seen.has(a.i)||frame?.paths!==s.paths||frame?.time!==f.time||
      frame?.throw?.t!==f.time||frame?.releaseInfo?.target!==a.i||
      typeof a.verdict?.first!=='boolean'||typeof a.verdict.touch!=='boolean')return
    seen.add(a.i)
    if(a.verdict.first||a.verdict.touch)targets.push(a.i)
  }
  return targets.sort((a,b)=>a-b)
}
export function alternateTargets(r){
  return hasComparison(r)&&!r.firstDownTargets.includes(r.target)?r.firstDownTargets:[]
}
export function readStats(rows){
  const sample=rows.filter(hasComparison)
  const available=sample.filter(r=>r.firstDownTargets.length)
  const converted=available.filter(r=>r.firstDownTargets.includes(r.target)).length
  const counts=[0,0,0,0,0,0]
  for(const r of available)for(const i of alternateTargets(r))counts[i]++
  const alternatives=counts.flatMap((n,i)=>n?[{i,n}]:[]).sort((a,b)=>b.n-a.n)
  return {compared:sample.length,available:available.length,converted,alternatives}
}
function valid(r){
  return r&&(r.scheme==null&&!r.defend||Number.isInteger(r.scheme)&&!!shells[r.scheme])&&(!r.defend||r.defend===true&&isDefender(r.defender))&&Number.isInteger(r.seed)&&r.seed>=0&&Number.isInteger(r.concept)&&!!calls[r.concept]&&
    Number.isInteger(r.down)&&r.down>=1&&r.down<=4&&r.spot>0&&r.spot<100&&r.distance>0&&r.distance<=100&&
    Number.isInteger(r.target)&&!!names[r.target]&&[r.spot,r.distance,r.gain,r.elapsed,r.seed].every(Number.isFinite)&&
    [r.space,r.pressure,r.release].every(n=>r.target===0?n===null:Number.isFinite(n)&&n>=0)&&typeof r.play==='string'&&
    (r.move==null||!r.defend&&moves.some(([kind])=>kind===r.move.kind)&&
      Number.isFinite(r.move.from)&&r.move.from>=0&&r.move.from<=r.elapsed&&
      (r.move.gain==null||Number.isFinite(r.move.gain)))
}
export function practiceLog(){
  if(!volatile)try{
    const rows=JSON.parse(localStorage.getItem(key)||'[]')
    if(Array.isArray(rows))memory=rows.filter(valid).slice(-200).map(r=>{
      if(!hasComparison(r))delete r.firstDownTargets
      if(!hasLanes(r)){delete r.lanes;delete r.readBlocks}
      // Keep older moving-gap retries on the front they were scored on.
      if(r.lanes?.version===2&&!r.lanes.perimeter)r.legacyEdge=true
      if(r.adjustment)r.adjustment=r.defend?null:normalize(r.concept,r.adjustment)
      return r
    })
  }catch{volatile=true}
  return {rows:memory,volatile}
}
function save(rows){
  memory=rows
  try{localStorage.setItem(key,JSON.stringify(rows));volatile=false}catch{volatile=true}
  return {rows,volatile}
}
export const clearLog=()=>{clearPracticeClips();return save([])}
export function recordPractice(s,cutPoint,choices,game){
  if(!s.verdict)return
  const {spot,distance,down,concept,seed,time,releaseInfo:f,verdict:v}=s
  // Save only simulation parameters and outcomes, never player identities,
  // archive labels, games or observations from the film room.
  const row={spot,distance,down,concept,seed,game:!!s.game,defend:s.defend,defender:s.startDefender,scheme:s.scheme,
    credit:playerCredit(s),sack:v.play==='Sack',elapsed:time,play:v.title,gain:v.turnover?0:v.gain,
    first:v.first,td:v.touch,loss:v.turnover||v.downs||v.safety,interception:v.turnover,
    target:f?.target||0,release:f?.time??null,space:f?.space??null,pressure:f?.pressure??null,
    caught:s.catchTime!==null&&!!f}
  if(s.adjustment)row.adjustment=s.adjustment
  const lanes=recordLanes(s,game)
  if(lanes){row.readBlocks=true;row.lanes=lanes}
  const targets=firstDownTargets(s,choices)
  if(targets)row.firstDownTargets=targets
  if(s.skill&&!s.defend){
    const {kind,from}=s.skill
    // Measure field position from the actual input, including contact and
    // subsequent steering. Never save the replay or infer a missing origin.
    const x=cutPoint?.ball?.x
    const gain=cutPoint?.time===from&&Number.isFinite(x)?v.spot-Math.max(0,Math.min(x,100)):null
    row.move={kind,from,gain}
  }
  if(valid(row))return save([...practiceLog().rows.slice(-199),row])
}
export function moveStats(rows){
  return moves.flatMap(([kind,name])=>{
    const sample=rows.filter(r=>!r.defend&&r.move?.kind===kind)
    const n=sample.length
    if(!n)return []
    const avg=sample.reduce((sum,r)=>sum+r.gain,0)/n
    const after=sample.every(r=>Number.isFinite(r.move.gain))?sample.reduce((sum,r)=>sum+r.move.gain,0)/n:null
    return [{kind,name,n,avg,after}]
  })
}
export function statsFor(rows){
  const n=rows.length
  const count=fn=>rows.filter(fn).length
  const throws=rows.filter(r=>r.release!==null)
  const late=rows.filter(r=>r.down>=3)
  return {n,avg:n?rows.reduce((s,r)=>s+r.gain,0)/n:null,
    tackles:count(r=>!r.td&&(r.credit==='Tackle'||r.credit==='Sack')),sacks:count(r=>r.sack),
    first:count(r=>r.first),loss:count(r=>r.loss),td:count(r=>r.td),
    converted:late.filter(r=>r.first).length,attempts:late.length,
    completions:throws.filter(r=>r.caught).length,throws:throws.length,
    interceptions:throws.filter(r=>r.interception).length,
    release:throws.length?throws.reduce((s,r)=>s+r.release,0)/throws.length:null}
}
