const club=t=>({LA:'LAR',ARZ:'ARI'})[t]||t
const number=v=>v!=null&&String(v).trim()&&Number.isFinite(+v)?+v:null
const conflict=(a,b)=>a!=null&&a!==''&&b!=null&&b!==''&&String(a)!==String(b)
const rosterKey=(game,team,name)=>[game,club(team),name].join('/')

export function collectTargets(dropbacks,events=[],rosters=[],participation=new Map()){
 const source=new Map(),players=new Map()
 for(const e of events)source.set(e.event,source.has(e.event)?null:e)
 for(const p of rosters){
  if(!p.gamebook_name)continue
  const key=rosterKey(p.game_id,p.team,p.gamebook_name)
  players.set(key,players.has(key)?null:p)
 }
 const targets=[]
 for(const d of dropbacks){
  if(!d.pass)continue
  const {r}=d,e=source.get(r.event)
  const name=e?.receiver_player_name?.trim(),air=number(e?.air_yards)
  // Keep blanks out of the zero-yard band. Do not join conflicting play keys.
  if(!name||air==null||conflict(e.game_id,r.game_id)||conflict(e.source_play_id,r.pid)||
     conflict(club(e.team),club(r.t))||conflict(e.type,r.k))continue
  const team=club(r.t),player=players.get(rosterKey(r.game_id,team,name))
  const id=team+':'+(player?.gsis_id||name)
  const receiver=player?.full_name||player?.ftn_name||name
  const p=participation.get(r.event)
  const route=conflict(p?.game_id,r.game_id)||conflict(p?.play_id,r.pid)?'':p?.route||''
  const direction=(e.direction||r.dir||'').toLowerCase().match(/\b(left|middle|right)\s*$/)?.[1]||''
  const depth=air<0?0:air<10?1:air<20?2:3
  const caught=r.k==='Catch'
  // On a lateral the play gain can include yards by another player.
  targets.push({...d,id,receiver,team,air,route,direction,depth,sticks:air>=+r.dist,caught,
   yac:caught?number(e.yards_after_catch):null,credit:caught?number(e.receiving_yards):null,
   lateral:e.lateral_reception==='1'||e.lateral_reception===1||e.lateral_reception===true})
 }
 return targets
}

export function targetTotals(list){
 const t={n:list.length,catches:0,int:0,air:0,yac:0,credit:0,late:0,conversions:0,sticks:0}
 for(const x of list){
  if(x.caught)t.catches++
  if(x.r.k==='INT')t.int++
  if(x.sticks)t.sticks++
  t.air+=x.air
  t.yac+=x.yac??0
  t.credit+=x.credit??0
  if(+x.r.down>=3&&typeof x.r.converted==='boolean'){
   t.late++
   if(x.r.converted)t.conversions++
  }
 }
 return t
}
