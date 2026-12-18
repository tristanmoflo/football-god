import React,{useState} from 'react'
import {ArrowUpRight,ChevronRight} from 'lucide-react'
import {games,club,readTable,seasonWeek,result,num} from './data'
import {Link} from './Library'
import {useReportHistory} from './reportHistory'
import './Game.css'
const totals=[...readTable('Team-Totals.csv'),...readTable('2025/Gamebook-Totals.csv')]
function lines(t){
 return [
  ['Offensive plays',t.plays||t.offensive_plays],['Net yards',t.net_yards],['Yards per play',(+t.net_yards/(t.plays||t.offensive_plays)).toFixed(1)],
  ['Rush yards',t.rush_yards],['Net pass yards',t.net_pass_yards||t.net_pass],['First downs',t.first_downs],
  ['Third downs',t.third_made_attempted||[t.third_converted,t.third_attempts].join('-')],
  ['Fourth downs',t.fourth_made_attempted||[t.fourth_converted,t.fourth_attempts].join('-')]]
}
function Flow({game,go}){
 const last=game.at(-1),top=Math.ceil(Math.max(last.sf_after,last.opp_after)/7)*7||7
 const [selected,pick]=useState(null)
 const y=val=>183-155*val/top,x=i=>32+i*744/game.length
 const qtrs=Array.from(new Set(game.map(r=>r.q)))
 const scoring=game.filter(r=>r.points)
 const scoringPass=selected||scoring.at(-1)
 return <section className="gameCard"><div className="libHead"><h2>Score progression</h2><span className="sub">Event order · select a score</span></div>
 <svg viewBox="0 0 800 220" className="flow" aria-label="Cumulative score over the game's events">
 {Array.from({length:top/7+1},(_,i)=><g key={i}><path d={'M32 '+y(i*7)+'H776'} stroke="#303539"/><text x={6} y={y(i*7)+4}>{i*7}</text></g>)}
 {qtrs.map(q=>{const px=x(game.findIndex(r=>r.q===q));return <g key={q}><path d={'M'+px+' 20v165'} stroke="#646f76" strokeDasharray="3 5"/><text x={px} y={205}>{q===5?'OT':'Q'+q}</text></g>})}
 {['sf','opp'].map((side,i)=>{
 const color=i?'#77bcff':'#c1fa4b'
 return <g key={side}><path d={'M32 183'+game.map((r,n)=>'H'+x(n+1)+'V'+y(r[side+'_after'])).join('')} fill="none" strokeWidth="3" stroke={color}/>
 {scoring.filter(p=>p.scoring_team===(i?last.opp:'SF')).map(p=><circle key={p.event} cx={x(game.indexOf(p)+1)} cy={y(p[side+'_after'])} r={scoringPass===p?7:5} fill={color} stroke="#0d1013" strokeWidth={1.6} onClick={()=>pick(p)}><title>{p.event} · {result(p)}</title></circle>)}</g>
 })}
 </svg>
 {scoringPass&&<button className="scorePick" onClick={()=>go(scoringPass.event)}>{scoringPass.event} · {club(scoringPass.scoring_team)} +{scoringPass.points} · {result(scoringPass)} · Q{scoringPass.q} {scoringPass.clock} <ArrowUpRight size={16}/></button>}
 <div className="scoreEvents">{scoring.map(p=><button key={p.event} className={p.scoring_team==='SF'?'homeScore':'awayScore'} onClick={()=>go(p.event)} onMouseEnter={()=>pick(p)} onFocus={()=>pick(p)}><small>Q{p.q} · {p.clock}</small><b>{p.sf_after}–{p.opp_after}</b>{club(p.scoring_team)} +{p.points}</button>)}</div></section>
}
const filters={'3D':p=>!!p.frames,'Film':p=>p.film==='Partial','Third down':p=>p.down==3&&p.k!=='No play'&&!p.exclude,'Fourth down':p=>p.down==4&&p.k!=='No play'&&!p.exclude,'Scores':p=>p.points,'Coach accounts':p=>!!p.coach,'All events':()=>true}
export default function Game({row,go,resume={}}){
 const restore=games.has(resume?.id)
 const [id,set]=useState(restore?resume.id:row.game_id)
 const [scope,show]=useState(()=>{
  if(restore&&typeof resume.scope==='string'&&Object.hasOwn(filters,resume.scope))return resume.scope
  return games.get(id).some(filters['3D'])?'3D':'All events'
 })
 useReportHistory('#game',row,{id,scope})
 const game=games.get(id),last=game.at(-1),opp=club(last.opp)
 const refs=totals.filter(t=>(t.game_id||t.game)===id)
 const sf=refs.find(t=>t.team==='SF'),other=refs.find(t=>t.team!=='SF')
 const a=sf&&lines(sf),b=other&&lines(other)
 const filtered=game.filter(filters[scope])
 return <section className="gamesPanel">
 <div className="libHead"><h1>Game report</h1><select value={id} aria-label="Report game" onChange={e=>{set(e.target.value);show('All events')}}>{[...games].map(([key,[r]])=><option key={key} value={key}>{r.season} · {seasonWeek(r)} · SF vs {club(r.opp)}</option>)}</select></div>
 <div className="gameTotals"><b>SF {last.sf_after}</b><b>{opp} {last.opp_after}</b><span>Final</span><span>{game.length} events</span><span>{game.filter(filters.Film).length} partially viewed</span><span>{game.filter(filters['3D']).length} mapped</span></div>
 <div className="gameSplit">
 <Flow key={id} game={game} go={go}/>
 <section className="gameCard"><div className="libHead"><h2>Team totals</h2><Link href={sf?.source||sf?.gamebook}>Gamebook</Link></div>
 <div className="numbers"><strong>SF</strong><span></span><strong>{opp}</strong></div>
 {a&&b&&a.map(([key,v],i)=><div key={key} className="numbers"><b>{v}</b><span>{key}</span><b>{b[i][1]}</b></div>)}
 </section></div>
 <section className="gameCard"><div className="libHead"><h2>Open a play</h2><div className="gameFilters">{Object.entries(filters).map(([k,f])=><button key={k} className={k===scope?'current':''} onClick={()=>show(k)}>{k} · {game.filter(f).length}</button>)}</div></div>
 {!filtered.length&&<p className="empty">No events match this selection in {id}. Choose another filter to explore this game.</p>}
 {filtered.map(p=><button className="reportPlay" key={p.event} onClick={()=>go(p.event)}><b>#{num(p)}</b><span>Q{p.q} {p.clock}</span><span>{club(p.t)} · {result(p)}</span><span>{p.names.slice(0,3).join(' / ')}</span><span>{p.frames?p.frames.length+' stills':p.film}</span><ChevronRight size={15}/></button>)}</section>
 </section>
}
