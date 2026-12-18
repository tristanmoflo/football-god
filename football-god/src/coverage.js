import {disputedAlignment} from './alignment.js'

export function countCoverage(rows,lineup){
  let partial=0,mapped=0,moments=0,positions=0,notes=0,segments=0,fullLineups=0,wide=0,endZone=0,conflicts=0
  for(const r of rows){
    if(r.film==='Partial')partial++
    if(disputedAlignment(r))conflicts++
    segments+=r.views?.length||0
    notes+=r.observations?.length||0
    if(r.views?.some(v=>v[0]==='All-22 wide'))wide++
    if(r.views?.some(v=>v[0]==='All-22 end zone'))endZone++
    if(!r.frames?.length)continue
    mapped++
    moments+=r.frames.length
    for(const f of r.frames)positions+=f[3].length
    const list=lineup(r)
    if(list.length===22&&['offense','defense'].every(side=>{
      const ids=list.filter(p=>p.side===side&&/^\d+$/.test(p.jersey)).map(p=>Number(p.jersey))
      return new Set(ids).size===11
    }))fullLineups++
  }
  return {events:rows.length,partial,mapped,moments,positions,notes,segments,wide,endZone,conflicts,fullLineups}
}
