const club=t=>({LA:'LAR',ARZ:'ARI'})[t]||t
const gaps=new Map([['left end','LE'],['left tackle','LT'],['left guard','LG'],['up the middle','M'],
 ['right guard','RG'],['right tackle','RT'],['right end','RE']])
const present=x=>x!=null&&String(x).trim()!==''
const conflict=(a,b)=>present(a)&&present(b)&&String(a)!==String(b)
const integer=x=>present(x)&&Number.isInteger(+x)?+x:null
const count=(v,lo=0)=>{const n=integer(v);return n!=null&&n>=lo&&n<=11?n:null}
const flag=v=>['1','TRUE'].includes(String(v).toUpperCase())?true:['0','FALSE'].includes(String(v).toUpperCase())?false:null
const key=(game,team,name)=>[game,club(team),name].join('/')
function unique(list,id=x=>x.event){
 const result=new Map()
 for(const x of list){
  const k=id(x)
  result.set(k,result.has(k)?null:x)
 }
 return result
}
// Charting keys use the NFL game ID. Participation uses the internal game ID.
function chartFor(c,r,e){
 if(!c||!present(r.pid)||String(c.play_id)!==String(r.pid)||conflict(c.nflverse_play_id,r.pid)||
    conflict(c.season,r.season)||conflict(c.nflverse_game_id,e.nflverse_game_id))return
 if(c.game_id!==(e.nflverse_game_id||r.game_id))return
 return c
}
function participationFor(p,r,e){
 if(!p||!present(r.pid)||String(p.play_id)!==String(r.pid)||p.game_id!==r.game_id||
    conflict(p.nflverse_game_id,e.nflverse_game_id)||conflict(club(p.offense_team),club(r.t)))return
 return p
}
function alignment(r,c,p){
 const a=({U:'Under center',S:'Shotgun',P:'Pistol'})[c?.qb_location]
 const b=({'UNDER CENTER':'Under center',SHOTGUN:'Shotgun',PISTOL:'Pistol'})[p?.offense_formation]
 const tag=a||b||''
 return conflict(a,b)||tag==='Under center'&&r.gun===true?'':tag
}

export function collectRuns(rows,events=[],rosters=[],chart=[],participation=new Map()){
 const source=unique(events),tags=unique(chart)
 const roster=unique(rosters,p=>key(p.game_id,p.team,p.gamebook_name))
 const list=[]
 for(const r of rows){
  if(r.k!=='Run'||r.exclude||r.flag||!r.t||!r.event||!r.game_id||
     ![1,2,3,4].includes(+r.down)||!(+r.dist>0))continue
  const e=source.get(r.event)
  if(!e||flag(e.official_event)!==true||e.flag||e.type!=='Run'||r.game_id!==e.game_id||
     club(e.team)!==club(r.t)||conflict(e.source_play_id,r.pid)||conflict(e.season,r.season))continue
  const name=e.rusher_player_name?.trim(),yards=integer(e.rushing_yards)
  if(!name||yards==null)continue
  const team=club(r.t),player=roster.get(key(r.game_id,team,name))
  const runner=player?.full_name||player?.ftn_name||name
  const id=team+':'+(player?.gsis_id||name)
  const c=chartFor(tags.get(r.event),r,e),p=participationFor(participation.get(r.event),r,e)
  const chartBox=count(c?.n_defense_box,1),personnelBox=count(p?.defenders_in_box,1)
  const box=conflict(chartBox,personnelBox)?null:(chartBox??personnelBox)
  const formation=alignment(r,c,p)
  const shotgun=formation==='Shotgun'?true:formation==='Under center'?false:null
  const gap=gaps.get((e.direction||r.dir||'').trim().toLowerCase())||''
  // The earlier log lacks rush_touchdown. A score on a defensive recovery
  // must never be credited to the rusher who lost the ball.
  const td=flag(e.rush_touchdown)??(club(e.td_team)===team&&e.td_player_name===name)
  list.push({r,id,team,side:team==='SF'?'SF':'OPP',runner,gap,yards,first:flag(e.first_down_rush),td,box,
   // Neither season currently reports actual run blockers.
   blockers:count(c?.n_run_blockers),backs:count(c?.n_offense_backfield),formation,shotgun,
   motion:flag(c?.is_motion),action:flag(c?.is_play_action),sneak:flag(c?.is_qb_sneak),rpo:flag(c?.is_rpo),
   fumble:flag(e.fumble),lost:flag(e.fumble_lost)})
 }
 return list
}

export function runTotals(list){
 const t={n:list.length,yards:0,first:0,td:0,late:0,conversions:0,explosive:0,stuffed:0,fumbles:0,lost:0}
 for(const x of list){
  t.yards+=x.yards
  if(x.first)t.first++
  if(x.td)t.td++
  if(x.yards>=10)t.explosive++
  if(x.yards<=0)t.stuffed++
  if(x.fumble)t.fumbles++
  if(x.lost)t.lost++
  if(+x.r.down>=3&&typeof x.r.converted==='boolean'){
   t.late++
   if(x.r.converted)t.conversions++
  }
 }
 return t
}

function territory({r,team}){
 // Midfield belongs to neither side.
 const match=/^([A-Z]+) ([1-9]|[1-4]\d)$/.exec(r.spot)
 if(!match)return null
 const at=club(match[1])
 if(at===team)return 'own'
 if(at!==(team==='SF'?club(r.opp):'SF'))return null
 return +match[2]<=20?'red':'opponent'
}

// Keep every carry in each shared cell. Give both arms the same cell weight,
// so the busier lane cannot change the mix of situations in the comparison.
export function compareEdges(list){
 const cells=new Map()
 for(const x of list){
  const {r,team,id,gap,box,sneak}=x
  const arm=gap==='LE'||gap==='RE'?'edge':['LG','M','RG'].includes(gap)?'inside':null
  const zone=territory(x),dist=integer(r.dist)
  if(!arm||!zone||sneak!==false||count(box,1)==null||!id||!team||!r.season||
     ![1,2,3,4].includes(+r.down)||!(dist>0)||!Number.isFinite(x.yards)||typeof x.first!=='boolean')continue
  const band=dist<=2?1:dist<=6?2:dist<=10?3:4
  const k=[r.season,team,id,r.down,band,box,zone].join('|')
  if(!cells.has(k))cells.set(k,{edge:[],inside:[]})
  cells.get(k)[arm].push(x)
 }
 const matched=[]
 let weight=0
 for(const {edge,inside} of cells.values()){
  const w=Math.min(edge.length,inside.length)
  if(!w)continue
  weight+=w
  matched.push({edge,inside,weight:w})
 }
 function summary(arm){
  let n=0,yards=0,first=0,stuffed=0
  for(const cell of matched){
   const t=runTotals(cell[arm]),w=cell.weight/t.n
   n+=t.n
   yards+=w*t.yards
   first+=w*t.first
   stuffed+=w*t.stuffed
  }
  return {n,ypc:weight?yards/weight:null,firstRate:weight?first/weight:null,stuffedRate:weight?stuffed/weight:null}
 }
 return {edge:summary('edge'),inside:summary('inside'),groups:matched.length,weight,matched}
}
