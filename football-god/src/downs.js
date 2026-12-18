import {distanceBand} from './pocket.js'
import {alignment,disputedAlignment} from './alignment.js'

const dropbacks=new Set(['Catch','Incomplete','INT','Sack','Scramble'])
function classify(r){
 if(!r||!r.t||r.exclude||typeof r.converted!=='boolean'||![3,4].includes(+r.down)||
    !Number.isInteger(+r.dist)||+r.dist<1||disputedAlignment(r))return
 const play=r.k==='Run'?'runs':dropbacks.has(r.k)?'dropbacks':''
 // A positive source marker works even without a chart. Never infer
 // under center from an absent marker, or let a pistol tag collapse.
 const formation=alignment(r)||(r.gun===true?'Shotgun':'')
 if(!play||!formation)return
 return [r.t==='SF'?'SF offense':'SF defense',+r.down,distanceBand(+r.dist),formation,play]
}
const same=(a,b)=>a&&b&&a.every((v,i)=>v===b[i])
const summary=list=>({n:list.length,made:list.filter(r=>r.converted).length})
const count=v=>Number.isInteger(v)&&v>0&&v<=11

// Shared chart tags are descriptive. Neither success, availability of
// footage nor the response in coverage selects the comparison group.
export function similarDowns(rows,pair,chart,omit=false){
 const [a,b]=pair
 const base=classify(a)
 if(!same(base,classify(b))||a.event===b.event)return
 const [side,down,band,formation,play]=base
 const [one,two]=pair.map(chart)
 const keys=['box',...(play==='runs'?[]:['rush'])].filter(k=>count(one?.[k])&&one[k]===two?.[k])
 const group=[],matches=[]
 let untagged=0
 for(const r of rows){
  if(omit&&(r.event===a.event||r.event===b.event))continue
  if(!same(base,classify(r)))continue
  group.push(r)
  const tags=keys.length?chart(r):null
  if(keys.some(k=>!count(tags?.[k])))untagged++
  else if(keys.every(k=>tags[k]===one[k]))matches.push(r)
 }
 const splits=play==='runs'?[]:[
  ['Throws',r=>!['Sack','Scramble'].includes(r.k)],
  ['Sacks',r=>r.k==='Sack'],['Scrambles',r=>r.k==='Scramble']
 ].map(([label,filter])=>({label,...summary(matches.filter(filter))}))
 const distances=[...new Set([...group,...pair].map(r=>+r.dist))].sort((a,b)=>a-b).map(d=>({
  d,...summary(matches.filter(r=>+r.dist===d)),picked:pair.some(r=>+r.dist===d)
 }))
 const filters=keys.map(k=>one[k]+(k==='box'?' in the box':one[k]===1?' rusher':' rushers'))
 return {side,down,band,formation,play,filters,untagged,group:summary(group),match:summary(matches),
  games:new Set(matches.map(r=>r.game_id)).size,splits,distances,
  film:matches.filter(r=>r.frames?.length&&r.event!==a.event&&r.event!==b.event)}
}
