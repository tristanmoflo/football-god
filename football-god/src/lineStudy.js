import {pocketStats} from './pocket.js'
const canon=t=>({LA:'LAR',ARZ:'ARI'})[t]||t
const unitId=p=>p.gsis_id
const rosterKey=(game,p)=>[game,canon(p.team),p.gsis_id].join('/')
const isLine=p=>/^(?:C|[LR]?[GT]|OL)$/.test(p.position)

// A listing is evidence of participation. Position labels identify which
// players to include and never determine where they lined up on the field.
export function lineRecords(dropbacks,lineup,rosters){
 const byGame=new Map()
 for(const p of rosters){
  if(!p.gsis_id)continue
  const k=rosterKey(p.game_id,p)
  byGame.set(k,byGame.has(k)?null:p)
 }
 return dropbacks.map(d=>{
  const team=canon(d.r.t),all=lineup(d.r).filter(p=>p.side==='offense')
  const ids=new Set(all.map(unitId))
  const valid=all.length===11&&ids.size===11&&all.every(p=>p.gsis_id&&p.full_name&&canon(p.team)===team&&p.position)
  const picked=all.filter(isLine)
  const ok=valid&&picked.every(p=>{
   const player=byGame.get(rosterKey(d.r.game_id,p))
   return player?.number&&player.number===p.jersey
  })
  if(!ok||picked.length<5)return {...d,team,reason:all.length?'Incomplete or conflicting':'No lineup'}
  const line=picked.sort((a,b)=>a.gsis_id.localeCompare(b.gsis_id))
  return {...d,team,line,unit:[team,...line.map(unitId)].join('/')}
 })
}

export function groupLines(records){
 const units=new Map()
 for(const d of records){
  if(!d.unit)continue
  const {unit,line,team}=d
  if(!units.has(unit))units.set(unit,{unit,line,team,rows:[]})
  units.get(unit).rows.push(d)
 }
 return [...units.values()].map(g=>({...g,stats:pocketStats(g.rows),games:new Set(g.rows.map(d=>d.r.game_id)).size}))
  .sort((a,b)=>b.rows.length-a.rows.length||a.unit.localeCompare(b.unit))
}
export function linePeers(a,all){
 if(!a||a.line.length!==5)return []
 const ids=new Set(a.line.map(unitId))
 return all.filter(b=>b.team===a.team&&b.line.length===5&&b.line.filter(p=>ids.has(unitId(p))).length===4)
}
const stratum=d=>[d.r.season,d.team,d.passer,d.r.down,d.band,d.rush,d.action].join('|')
const usable=d=>typeof d.pressure==='boolean'&&d.rush>0&&d.action!=null&&d.passer!=='Unknown'&&d.band
// Use the smaller count for both groups in each shared situation. No
// unmatched plays or missing pressure tags enter either adjusted rate.
export function matchedLines(a,b,exclude=''){
 const groups=new Map()
 for(const [side,unit] of [a,b].entries())for(const d of unit.rows){
  if(d.r.game_id===exclude||!usable(d))continue
  const key=stratum(d)
  if(!groups.has(key))groups.set(key,[[],[]])
  groups.get(key)[side].push(d)
 }
 const cells=[],values=[0,0],n=[0,0]
 let weight=0
 for(const rows of groups.values()){
  const w=Math.min(...rows.map(side=>side.length))
  if(!w)continue
  weight+=w
  const hits=rows.map(side=>side.filter(d=>d.pressure).length)
  rows.forEach((side,i)=>{values[i]+=w*hits[i]/side.length;n[i]+=side.length})
  cells.push({rows,hits,w})
 }
 const rates=values.map(v=>weight?v/weight:null)
 return {n,rates,weight,cells,delta:weight?rates[0]-rates[1]:null}
}
export function lineSensitivity(a,b){
 const games=new Set([...a.rows,...b.rows].filter(usable).map(d=>d.r.game_id))
 const deltas=[...games].map(g=>matchedLines(a,b,g).delta).filter(v=>v!=null)
 return {games:games.size,valid:deltas.length,lo:deltas.length?Math.min(...deltas):null,hi:deltas.length?Math.max(...deltas):null}
}

// A viewer needs both mapped plays. Pair counts are navigation aids, not
// additional observations for the pressure-rate estimator.
export function lineFilm(match){
 const pairs=[]
 for(const [index,c] of match.cells.entries()){
  const [a,b]=c.rows.map(side=>side.filter(d=>d.r.frames?.length))
  for(const left of a)for(const right of b)pairs.push({left,right,index,
   contrast:left.pressure!==right.pressure,
   sameGame:left.r.game_id===right.r.game_id,
   distance:Math.abs(left.r.dist-right.r.dist)})
 }
 return pairs.sort((a,b)=>b.contrast-a.contrast||b.sameGame-a.sameGame||a.distance-b.distance)
}
