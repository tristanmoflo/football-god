import React from 'react'
import {similarDowns} from './downs.js'
import {rows,club,lineup,participation,readTable} from './data'
import {alignment} from './alignment'
import {changedPlayers} from './substitutions'
import {lineFor} from './lineData'
import {linePeers} from './lineStudy.js'
import './PairReport.css'

const scrimmage=new Set(['Run','Catch','Incomplete','INT','Scramble','Sack'])
const passes=new Set(['Catch','Incomplete','INT'])
const count=(v,min=1)=>/^\d+$/.test(v)&&+v>=min&&+v<=11?+v:null
const tag=v=>v?.replaceAll('_',' ').toLowerCase().replace(/^\w/,c=>c.toUpperCase())
const flag=v=>v==='TRUE'?'Yes':v==='FALSE'?'No':undefined
const hash=new Map([['R','Right'],['M','Middle'],['L','Left']])
const samePlay=(r,p)=>!!r.pid&&!!r.game_id&&p?.game_id===r.game_id&&p.play_id===r.pid
const charts=new Map()
function chartFor(r){
 if(!charts.has(r.season)){
  const file=r.season===2025?'2025/Charting-2025.csv':'Charting-2026.csv'
  charts.set(r.season,new Map(readTable(file).map(c=>[c.event,{
   id:c.play_id,game:c.game_id,box:count(c.n_defense_box),rush:count(c.n_pass_rushers),blitz:count(c.n_blitzers,0),
   hash:hash.get(c.starting_hash),backs:count(c.n_offense_backfield,0),
   motion:flag(c.is_motion),action:flag(c.is_play_action)
  }])))
 }
 const chart=charts.get(r.season).get(r.event)
 if(!r.pid||chart?.id!==r.pid||!chart.game)return
 // Charting uses nflverse season_week_away_home keys, including playoff weeks.
 const [year,week,...teams]=chart.game.split('_')
 if(+year===r.season&&+week===+r.w&&teams.length===2&&teams.includes('SF')&&
    teams.map(club).includes(club(r.opp)))return chart
}

const targets=new Map()
const yards=v=>/^-?\d+$/.test(v)?+v:null
function targetFor(r){
 if(!r.pid||!r.game_id||!passes.has(r.k))return
 if(!targets.has(r.season)){
  const index=new Map()
  for(const e of readTable(r.season===2025?'2025/Events.csv':'Events.csv')){
   if(+e.season!==r.season||e.official_event!=='1'||!passes.has(e.type)||!e.receiver_player_name)continue
   const key=e.game_id+'/'+e.source_play_id
   const air=yards(e.air_yards),yac=yards(e.yards_after_catch),credit=yards(e.receiving_yards)
   const lateral=e.lateral_reception==='1'?true:e.lateral_reception==='0'?false:null
   // On a lateral the first receiver's credit can differ from the play's net gain.
   const split=e.type==='Catch'&&air!=null&&yac!=null&&air+yac===credit
   index.set(key,index.has(key)?null:{event:e.event,team:e.team,type:e.type,
    receiver:e.receiver_player_name,air,credit,lateral,yac:split?yac:null})
  }
  targets.set(r.season,index)
 }
 const t=targets.get(r.season).get(r.game_id+'/'+r.pid)
 if(!t||t.event!==r.event||t.type!==r.k||club(t.team)!==club(r.t))return
 if(r.k==='Catch'&&!t.lateral&&r.y!==t.credit)return
 return {Target:t.receiver,'Air yards':t.air,YAC:t.yac,
  Lateral:t.yac==null||t.lateral==null?null:t.lateral?'Yes':'No'}
}

// Jersey numbers, names and the number of people visible in a frame
// cannot establish whether the same eleven took both snaps.
function personnel(r){
 const offense=club(r.t),opp=club(r.opp)
 if(!r.pid||!r.game_id||!opp||opp==='SF'||(offense!=='SF'&&offense!==opp))return {}
 // opp always names SF's opponent, even when that team has the ball.
 const defense=offense==='SF'?opp:'SF'
 const listed=lineup(r),ftn=participation.get(r.event)
 if(listed.some(p=>!samePlay(r,p.provider==='FTN'?ftn:p)))return {}
 const seen=new Set(),units={}
 for(const [side,team] of Object.entries({offense,defense})){
  const players=listed.filter(p=>p.side===side)
  if(players.some(p=>seen.has(p.gsis_id)))return {}
  const ids=new Set(players.map(p=>p.gsis_id))
  for(const id of ids)if(id)seen.add(id)
  if(players.length!==11||ids.size!==11||players.some(p=>club(p.team)!==team||!/^00-(?!0000000)\d{7}$/.test(p.gsis_id)))continue
  if(players[0].provider==='FTN'&&+ftn['n_'+side]!==11)continue
  units[side]={team,players}
 }
 return units
}
function sharedPersonnel(a,b){
 if(club(a.t)!==club(b.t))return []
 const left=personnel(a),right=personnel(b),labels=[]
 for(const side of ['offense','defense']){
  if(!left[side]||left[side].team!==right[side]?.team)continue
  const delta=changedPlayers(left[side].players,right[side].players)
  if(!delta)continue
  const n=11-delta.out.length
  const unit=left[side].team+' '+side
  labels.push({unit,delta,label:n===11?'Same 11 on '+unit:unit+' · '+n+' of 11 in common'})
 }
 return labels
}

function tags(r){
 const c=chartFor(r)
 const p=participation.get(r.event)
 const out={Formation:alignment(r),Hash:c?.hash,'In backfield':c?.backs,'In the box':c?.box,
   Motion:c?.motion,'Play action':c?.action}
 if(r.k==='Run')return out
 if(c?.rush){
  out.Rushers=c.rush
  out.Blitzers=c.blitz
 }
 if(!samePlay(r,p)||club(p.offense_team)!==club(r.t))return out
 out.Coverage=tag(p.defense_coverage_type)
 out.Pressure=flag(p.was_pressure)
 out['Man / zone']=({ZONE_COVERAGE:'Zone',MAN_COVERAGE:'Man'})[p.defense_man_zone_type]
 if(passes.has(r.k)){
  out.Route=tag(p.route)
  if(+p.time_to_throw>0)out['Time to throw']=p.time_to_throw+' s'
 }
 return out
}

function PlayerChanges({changes}){
 return <div className="pairDelta">
  {changes.map(({unit,delta})=><section key={unit}>
   <h3>{unit}</h3>
   <div>{[delta.out,delta.in].map((players,i)=>
    <div key={i}>
     <h4>{i?'B':'A'} only</h4>
     <ul>{players.map(p=><li key={p.gsis_id}>
      <b>{p.jersey!==''&&p.jersey!=null?'#'+p.jersey:'–'}</b>
      <span>{p.full_name||'Unknown'}</span>
     </li>)}</ul>
    </div>)}</div>
  </section>)}
  <p>Players listed on one play only, sorted by jersey number. Individual matchups remain unverified.</p>
 </div>
}

const known=v=>v!=null&&v!==''
function LineLink({pair,openLine}){
 const [a,b]=pair.map(lineFor)
 if(!a||!b||a.team!==b.team)return null
 const same=a.unit===b.unit
 if(!same&&!linePeers(a,[b]).length)return null
 const names=g=>g.line.map(p=>p.full_name).sort().join(' · ')
 return <div className="pairLine">
  <div><strong>{same?'Same '+a.line.length+' listed linemen':'Four linemen in common'}</strong>
   <div>{same?'':'A · '}{names(a)}</div>
   {!same&&<div>B · {names(b)}</div>}
  </div>
  <button className="basic" onClick={()=>openLine({team:a.team,unit:a.unit,other:same?'':b.unit,focus:same?null:[a.r.event,b.r.event]})}>{same?'Study this unit':'Compare units'}</button>
 </div>
}
function PairReport({pair,openLine,openTargets}){
 if(!pair.every(r=>!r.exclude&&r.t&&scrimmage.has(r.k)))return null
 const [a,b]=pair.map(r=>({...tags(r),...targetFor(r)}))
 const fields=Object.keys(a).filter(k=>known(a[k])&&known(b[k])&&
  (k!=='Lateral'||a[k]==='Yes'||b[k]==='Yes'))
 const shared=sharedPersonnel(...pair)
 const changes=shared.filter(({delta})=>delta.out.length)
 if(!fields.length&&!shared.length)return null
 return <details className="pairReport">
  <summary>{fields.length?'Compare tags':'Personnel'}{shared.map(({label})=><span key={label}>{label}</span>)}</summary>
  <div className={'pairChart'+(fields.length&&changes.length?' hasChanges':'')}>
  {fields.length>0&&<table aria-label="Charted values available for both plays">
   <thead><tr><th scope="col">Charting</th>{pair.map((r,i)=><th scope="col" key={i}>{i?'B':'A'} · {club(r.t)}</th>)}</tr></thead>
   <tbody>{fields.map(k=><tr key={k} className={a[k]!==b[k]?'different':''}>
    <th scope="row">{k}</th><td>{a[k]}</td><td>{b[k]}</td>
   </tr>)}</tbody>
  </table>}
  {changes.length>0&&<PlayerChanges changes={changes}/>}
  </div>
  {openTargets&&pair.some(r=>targetFor(r)&&!r.flag)&&<button className="basic" onClick={()=>openTargets({side:pair.every(r=>r.t==='SF')?'SF':pair.every(r=>r.t!=='SF')?'OPP':'',year:pair[0].season===pair[1].season?String(pair[0].season):'',focus:pair.map(r=>r.event)})}>Study these targets</button>}
  {openLine&&<LineLink pair={pair} openLine={openLine}/>}
  <p>{fields.length>0||pair.some(r=>r.season===2025)?'FTN via nflverse. ':''}
   {shared.length&&pair.some(r=>r.season===2026)?'NFL Pro lineups. ':''}
   {fields.includes('Target')&&'Targets and yardage from nflverse play-by-play. '}
   {fields.includes('YAC')&&'YAC is yards after catch. '}
   {fields.includes('YAC')&&fields.includes('Lateral')&&'On laterals, YAC covers the first receiver only. '}
   {fields.length>0&&'Only shared fields appear. Highlighted values differ.'}</p>
 </details>
}
export default React.memo(PairReport)

const fraction=v=>v.n?v.made+'/'+v.n:'—'
export function DownReport({pair,compare}){
 const [omit,setOmit]=React.useState(false)
 const report=React.useMemo(()=>similarDowns(rows,pair,chartFor,omit),[pair,omit])
 if(!report)return null
 const {side,down,band,formation,play,filters,match,group,untagged,splits,distances,film,games}=report
 const title=[side,down===3?'3rd & '+band:'4th & '+band,formation+' '+play,...filters].join(' · ')
 return <details className="pairReport downReport">
  <summary>Similar downs <span>{match.n?fraction(match)+' converted':'No other matches'}</span><small>{title}</small></summary>
  <div className="downBody">
   <div className="downMain">
    <div role="status" aria-atomic="true">
     <strong>{fraction(match)}</strong>
     <div>Conversions in {games} {games===1?'game':'games'}</div>
     <span className="downSelection">B · {pair[1].event}</span>
    </div>
    <label><input type="checkbox" checked={omit} onChange={e=>setOmit(e.target.checked)}/> Exclude these two plays</label>
   </div>
   <div><h3>By yards to go</h3>
    <div className="downStats">{distances.map(v=><div key={v.d} className={v.picked?'chosen':''}>
      <span>{v.d} yd</span><b>{fraction(v)}</b>
      <i><i style={{width:(v.n?100*v.made/v.n:0)+'%'}}/></i>
    </div>)}</div>
   </div>
   {splits.length>0&&<div><h3>By outcome</h3>
    <div className="downStats">{splits.map(v=><div key={v.label}><span>{v.label}</span><b>{fraction(v)}</b>
      <i><i style={{width:(v.n?100*v.made/v.n:0)+'%'}}/></i>
    </div>)}</div>
   </div>}
  </div>
  <p>{group.n} {formation.toLowerCase()} {play} in this range. {filters.length>0&&<>{untagged} missing required tags. {match.n} {match.n===1?'matches':'match'} {filters.join(' and ')}. </>}
   Counts include official attempts with flags and plays without film. {play==='dropbacks'&&'Rush count is known only after the snap. '}Highlighted distances are the yards needed on A and B.</p>
  {film.length>0&&<label className="downFilms">Keep A and replace B
   <select value="" onChange={e=>{const next=film.find(r=>r.event===e.target.value);if(next)compare(pair[0],next)}}>
    <option value="" disabled>{film.length} other mapped {film.length===1?'play':'plays'}</option>
    {film.map(r=><option key={r.event} value={r.event}>{r.event} · {club(r.t)} · {r.dist} yd to go · {r.k} · {r.converted?'Converted':'Stopped'}</option>)}
   </select>
  </label>}
 </details>
}
