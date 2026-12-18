// Lists are external evidence. Their order never assigns a player to a field coordinate.
export function lineupsFor(event, ftn, pro) {
  const listed = pro.get(event)
  if (listed) return listed
  const p = ftn.get(event)
  if (!p) return []
  return ['offense','defense'].flatMap(side=>{
    const fields = ['names','players','gamebook_numbers','positions'].map(k=>(p[side+'_'+k]||'').split(';'))
    return fields[1].flatMap((id,i)=>{
      if (!id && !fields[0][i]) return []
      return [{team:p[side+'_team'], jersey:fields[2][i]||'', full_name:fields[0][i], position:fields[3][i],
        gsis_id:id, side, provider:'FTN'}]
    })
  })
}

export function unitName(r, v) {
  const canon=t=>({LA:'LAR',ARZ:'ARI'})[t]||t
  const kicking=canon(v.team)===canon(r.t)
  if (['Kickoff','Punt'].includes(r.k)) return kicking?'kick team':'return team'
  if (['FG','PAT','XP'].includes(r.k)) return kicking?'kick team':'block team'
  return v.side
}
