import {calls,names} from './engine.js'
const key='football-god.practice.v1'
import {shells,isDefender,playerCredit} from './defense.js'
export {shells}
let memory=[]
let volatile=false
function valid(r){
  return r&&(r.scheme==null&&!r.defend||Number.isInteger(r.scheme)&&!!shells[r.scheme])&&(!r.defend||r.defend===true&&isDefender(r.defender))&&Number.isInteger(r.seed)&&r.seed>=0&&Number.isInteger(r.concept)&&!!calls[r.concept]&&
    Number.isInteger(r.down)&&r.down>=1&&r.down<=4&&r.spot>0&&r.spot<100&&r.distance>0&&r.distance<=100&&
    Number.isInteger(r.target)&&!!names[r.target]&&[r.spot,r.distance,r.gain,r.elapsed,r.seed].every(Number.isFinite)&&
    [r.space,r.pressure,r.release].every(n=>r.target===0?n===null:Number.isFinite(n)&&n>=0)&&typeof r.play==='string'
}
export function practiceLog(){
  if(!volatile)try{
    const rows=JSON.parse(localStorage.getItem(key)||'[]')
    if(Array.isArray(rows))memory=rows.filter(valid).slice(-200)
  }catch{volatile=true}
  return {rows:memory,volatile}
}
function save(rows){
  memory=rows
  try{localStorage.setItem(key,JSON.stringify(rows));volatile=false}catch{volatile=true}
  return {rows,volatile}
}
export const clearLog=()=>save([])
export function recordPractice(s){
  if(!s.verdict)return
  const {spot,distance,down,concept,seed,time,releaseInfo:f,verdict:v}=s
  // Save only simulation parameters and outcomes, never player identities,
  // archive labels, games or observations from the film room.
  const row={spot,distance,down,concept,seed,game:!!s.game,defend:s.defend,defender:s.startDefender,scheme:s.scheme,
    credit:playerCredit(s),sack:v.play==='Sack',elapsed:time,play:v.title,gain:v.turnover?0:v.gain,
    first:v.first,td:v.touch,loss:v.turnover||v.downs||v.safety,interception:v.turnover,
    target:f?.target||0,release:f?.time??null,space:f?.space??null,pressure:f?.pressure??null,
    caught:s.catchTime!==null&&!!f}
  if(valid(row))return save([...practiceLog().rows.slice(-199),row])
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
