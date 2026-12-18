const club=team=>team==='LA'?'LAR':team==='ARZ'?'ARI':team

function ids(players,team,side){
 if(!Array.isArray(players)||players.length!==11)return null
 const found=new Set()
 for(const p of players){
  if(p?.side!==side||club(p.team)!==team||typeof p.gsis_id!=='string'||
     !/^00-(?!0000000)\d{7}$/.test(p.gsis_id)||found.has(p.gsis_id))return null
  found.add(p.gsis_id)
 }
 return found
}

const number=p=>/^\d{1,2}$/.test(p.jersey)?Number(p.jersey):Infinity
const byJersey=(a,b)=>number(a)-number(b)||a.gsis_id.localeCompare(b.gsis_id)

// These are two independent sets. Their order says nothing about who
// replaced whom, and the compared plays need not be consecutive.
export function changedPlayers(left,right){
 const team=club(left?.[0]?.team),side=left?.[0]?.side
 if(!team||!['offense','defense'].includes(side))return null
 const a=ids(left,team,side),b=ids(right,team,side)
 if(!a||!b)return null
 return {
  out:left.filter(p=>!b.has(p.gsis_id)).sort(byJersey),
  in:right.filter(p=>!a.has(p.gsis_id)).sort(byJersey)
 }
}
