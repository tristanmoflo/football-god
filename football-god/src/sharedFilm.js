const club=t=>({LA:'LAR',ARZ:'ARI'})[t]||t
const id=(game,team,n)=>[game,club(team),String(n)].join('/')
const surname=v=>v.full_name||v.ftn_name||v.gamebook_name
// Occasionally the same feed identifier is attached to different players
// on a club. Split conflicting names while keeping punctuation variants together.
export function rosterIdentity(rosters){
 const base=r=>club(r.team)+'-'+r.gsis_id
 const name=r=>(surname(r)||'').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g,'')
 const seen=new Map(),conflicts=new Set()
 for(const r of rosters){
  if(!r.gsis_id||!name(r))continue
  const k=base(r)
  if(seen.has(k)&&seen.get(k)!==name(r))conflicts.add(k)
  seen.set(k,name(r))
 }
 return r=>!r.gsis_id?club(r.team)+'-'+r.game_id+'-'+r.number:
  conflicts.has(base(r))?club(r.team)+'-'+name(r)+'-'+r.gsis_id:base(r)
}
function once(map,key,value){
 map.set(key,map.has(key)?null:value)
}
// A shared moment needs two observed jerseys at the very same frame.
// Neither a participation list nor a second angle supplies a missing point.
export function sharedFilm(rows,rosters,listed=()=>[]){
 const jerseys=new Map(),players=new Map(),pairs=new Map()
 const identify=rosterIdentity(rosters)
 for(const v of rosters){
  if(v.gsis_id&&v.number&&surname(v))once(jerseys,id(v.game_id,v.team,v.number),v)
 }
 for(const r of rows){
  if(r.exclude||!r.frames?.length)continue
  const notes=new Map()
  for(const obs of r.observations||[])once(notes,id(r.game_id,obs[0],obs[1]),obs)
  const appearances=new Map()
  for(const a of listed(r))if(a.gsis_id)once(appearances,id(r.game_id,a.team,a.jersey),a)
  for(const [index,[phase,angle,stamp,points]] of r.frames.entries()){
   const observed=new Map()
   for(const p of points)once(observed,id(r.game_id,p[0],p[1]),p)
   const sides=[[],[]]
   for(const [key,p] of observed){
    const roster=jerseys.get(key),obs=notes.get(key),appears=appearances.get(key)
    if(!p||!roster||!obs||!Number.isFinite(p[2])||!Number.isFinite(p[3]))continue
    if(appearances.has(key)&&appears?.gsis_id!==roster.gsis_id)continue
    const team=club(p[0]),identity=identify(roster)
    if(team!=='SF'&&team!==club(r.opp))continue
    if(!players.has(key))players.set(key,{identity,team,name:surname(roster),position:roster.position})
    sides[team==='SF'?0:1].push({who:players.get(key),point:p,obs:obs[3],list:appears?.provider})
   }
   for(const a of sides[0])for(const b of sides[1]){
    const identity=a.who.identity+'/'+b.who.identity
    if(!pairs.has(identity))pairs.set(identity,{identity,sf:a.who,opp:b.who,moments:[]})
    const dx=b.point[2]-a.point[2],dz=b.point[3]-a.point[3]
    pairs.get(identity).moments.push({a,b,r,index,phase,angle,stamp,gap:Math.hypot(dx,dz),listed:!!a.list&&!!b.list})
   }
  }
 }
 return [...pairs.values()]
}
export function sharedCount(moments){
 const events=new Set(),games=new Set(),verified=new Set()
 for(const m of moments){
  events.add(m.r.event)
  games.add(m.r.game_id)
  if(m.listed)verified.add(m.r.event)
 }
 return {events:events.size,games:games.size,listed:verified.size,n:moments.length}
}
export function selectShared(pairs,query={}){
 const q=(query.search||'').trim().toLowerCase()
 const result=[]
 for(const pair of pairs){
  if(query.team&&query.team!==pair.opp.team)continue
  if(query.player&&![pair.sf.identity,pair.opp.identity].includes(query.player))continue
  const moments=pair.moments.filter(m=>(!q||[m.a.who,m.b.who].some(p=>[p.name,p.position,p.team].join(' ').toLowerCase().includes(q)))&&
    (!query.year||String(m.r.season)===query.year)&&
    (!query.phase||query.phase===m.phase)&&(!query.unit||query.unit===(m.r.t==='SF'?'SF':'OPP')))
  if(moments.length)result.push({...pair,sf:moments[0].a.who,opp:moments[0].b.who,moments,...sharedCount(moments)})
 }
 return result.sort((a,b)=>b.events-a.events||b.n-a.n||a.sf.name.localeCompare(b.sf.name)||a.opp.name.localeCompare(b.opp.name))
}
