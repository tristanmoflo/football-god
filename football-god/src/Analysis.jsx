import FilmMatches from './FilmMatches.jsx'
import {disputedAlignment} from './alignment.js'
import {unitName} from './lineups'
import React,{useState} from 'react'
import {ArrowUpRight,Play,ChevronRight,ChevronDown,FileText,Download} from 'lucide-react'
import {timedSource} from './sources'
import {sidelineWindows,alignmentReviews,broadcastGaps,angles,byID,club,downText,download,gain,participation,lineup,result,rows,sourceFor,stops} from './data'
import {Link,lookup,jump,listedPlayer} from './Library'
import {Plot} from './Viewer'
import {Estimate} from './Forecast.jsx'
import {situation} from './analysis'
const pct=n=>n===null?'—':Math.round(100*n)+'%'
function Compare({r,go}){
 const c=situation(r,rows)
 return <div className="readout"><h3>{c.label}</h3>
 {c.n>0&&<><div className="bigstat">{pct(c.rate)} <small>{c.wins.length} / {c.n}</small></div><div className="meter"><i style={{width:pct(c.rate)}}/></div>
 <p>Baseline {pct(c.base)} · 95% interval for the sample {c.interval.map(pct).join('–')}</p></>}
 <p>{c.summary}</p>
 {c.n>0&&<><p className="fine">{c.caveat}</p>
 {c.drivers.map(d=><div className="kv" key={d.label}><span>{d.label}</span><b>{d.hits}/{d.n} · {pct(d.rate)}</b></div>)}
 {[['Matches',c.wins],['Counterexamples',c.losses]].map(([title,ids])=><details key={title}><summary>{title} · {ids.length}</summary>{ids.map(id=>jump(id,go))}</details>)}</>}</div>
}
function Lineup({r,players,frame,openPlayer,setSelected,data}){
 const provider=players[0].provider
 const file=provider==='FTN'?'Participation':'NFL-Pro-Lineups'
 const linked=players.filter(v=>r.observations?.some(a=>club(a[0])===club(v.team)&&String(a[1])===v.jersey))
 return <div className="readout listed">
  <div className="bar"><h3>{provider} · {players.length} listed</h3><button className="link" onClick={()=>data(file)}>Source table <ArrowUpRight size={14}/></button></div>
  <p>{players.length!==22&&'Source list has '+players.length+' participants. '}{linked.length} with film notes. Highlighted jerseys have a position in this moment.</p>
  {['offense','defense'].map(side=>{
   const group=players.filter(v=>v.side===side)
   if(!group.length)return null
   return <section key={side}>
    <h3>{club(group[0].team)} {unitName(r,group[0])} · {group.length}</h3>
    {group.map((v,i)=>{
     const person=listedPlayer(r,v)
     const point=frame?.[3].find(a=>club(a[0])===club(v.team)&&String(a[1])===v.jersey)
     const seen=linked.includes(v)
     return <div className="listedRow" key={i}>
      <button className="jersey" title={point?'Focus on field':'No sampled position'} disabled={!point} onClick={()=>setSelected(point[0]+point[1])}>{v.jersey||'—'}</button>
      <button className="athlink" disabled={!person} onClick={()=>openPlayer(person)}>{v.full_name||person?.name||'Unknown'}</button>
      <small title={v.reported_position?'Gamebook · '+v.position:undefined}>{v.reported_position||v.position||'—'}</small>
      <span title={seen?'Film note available':'Participation list only'}>{seen?'Film':'Listed'}</span>
     </div>
    })}
   </section>
  })}
  <Link href={players[0].source}>Open {provider}</Link>
  <p className="fine">Roster position and listed participation do not identify the assignment. Unmatched identities stay unlinked.</p>
 </div>
}
export default function Analysis({openForecast,row:r,idx,go,openFile,openPlayer,setSelected,selected}){
 const [tab,choose]=useState('Evidence'),[all,show]=useState(false)
 const frame=r.frames?.[idx],p=participation.get(r.event),angle=angles.get(r.event)
 const players=lineup(r)
 const obs=r.observations||[],people=obs.length?obs:r.mentions||[],links=sourceFor(r)
 const prefix=r.season===2025?'2025/':''
 const extra=stops.filter(s=>s.next_event===r.event)
 const data=(name)=>openFile(prefix+name+'.csv',r.event)
 const gap=broadcastGaps.get(r.event),review=alignmentReviews.get(r.event)
 const sidelines=sidelineWindows.get(r.event)||[]
 const staff=r.chart?.split(' · ')||[]
 return <aside className="aside analysis">
 <div className="bar"><h2>Play analysis</h2><button title="Export play JSON" onClick={()=>download(r.event+'.json',JSON.stringify({play:r,sidelines,broadcastGap:gap,alignmentReview:review,alignmentConflict:disputedAlignment(r),sources:links,angles:angle,participation:p,lineup:players,stoppages:extra,credit:'FTN Data via nflverse · CC BY-SA 4.0'},null,2),'application/json')}><Download size={16}/></button></div>
 <div className="facts">{[['Result',result(r)],['Down',downText(r)],['Alignment',disputedAlignment(r)?'Conflicting':staff[0]||(r.gun?'Shotgun':'Unknown')],['Field position',r.spot||'—']].map(([k,v],i)=><div key={k}><small>{k}</small><b>{i?v:<mark>{v}</mark>}</b></div>)}</div>
 <div className="tabs">{['Evidence',...(players.length?['Lineup']:[]),'Calls','Trends'].map(v=><button className={tab===v?'active':''} key={v} onClick={()=>choose(v)}>{v}</button>)}</div>
 <div className="sideBody" key={tab+r.event}>
 {disputedAlignment(r)&&<div className="card">
   <h3>Alignment conflict</h3>
   <p>The play log mentions shotgun. FTN lists the quarterback under center. The pre-snap model skips the alignment tag for this play.</p>
   {review&&<p>{review.evidence} <Link href={timedSource(review.source,review.timestamp)}>Watch {review.timestamp}</Link></p>}
   <button className="link" onClick={()=>data('Events')}>Play log <ArrowUpRight size={14}/></button>
   <button className="link" onClick={()=>data('Charting-'+r.season)}>FTN entry <ArrowUpRight size={14}/></button>
 </div>}
 {sidelines.length>0&&tab==='Evidence'&&<div className="card">
   <div className="bar"><h3>Sideline · {sidelines.length} {sidelines.length===1?'view':'views'}</h3>
   <button className="link" onClick={()=>choose('Calls')}>Review <ChevronRight size={14}/></button></div>
   <p>{[...new Set(sidelines.map(w=>w.stage))].join(' · ')} · {sidelines.map(w=>w.team+' '+(w.media_in===w.media_out?w.media_in:w.media_in+'–'+w.media_out)).join(' · ')}</p>
 </div>}
 {gap&&tab==='Evidence'&&<div className="card">
   <h3>{r.frames?.length?'Mapped from a second source':'Broadcast gap'}</h3><p>{gap.reason}</p>
   <Link href={gap.source}>Check this edit</Link>
 </div>}
 {tab==='Evidence'?<>
 <div className="card"><div className="bar"><h3>Field plot</h3><span>{club(r.t)} →</span></div>
 <Plot row={r} frame={frame}/>
 <div className="legend"><b/>Line of scrimmage <b/>To gain {r.y!=null&&r.y!==0&&!frame&&<><b/>Credit</>}</div></div>
 <FilmMatches source={r} frame={idx}/>
 {people.length>0?<section className="card"><div className="bar"><h3>{r.phase==='LAB'?'Positions':obs.length?'On film':'Credited roles'} · {people.length}</h3>{people.length>4&&<button className="link" onClick={()=>show(!all)}>{all?'Less':'View all'}</button>}</div>
 <div className="roster">{people.slice(0,all?undefined:4).map(([t,n,name,note])=>{
 const found=lookup(r,t,n)
 const inFrame=frame?.[3].some(a=>a[0]===t&&a[1]===n)
 const located=inFrame||r.frames?.some(f=>f[3].some(a=>a[0]===t&&a[1]===n))
 return <div key={t+n} className={selected===t+n?'focused':''}><button disabled={!located} className={'jersey '+(t==='SF'?'red':'blue')} onClick={()=>setSelected(selected===t+n?'':t+n)} title={inFrame?'Focus on field':located?'See other moments':'No sampled position'}>{n}</button><button className="athlink" onClick={()=>openPlayer(found)} disabled={!found} title={note}><span>{name||t+' #'+n}<small>{club(t)}</small></span>{all?<p>{note}</p>:<small>{note}</small>}</button></div>
 })}</div></section>:<div className="readout"><h3>Play record</h3><p>{r.names.join(' · ')||'No player credits'}</p>{p&&<button className="link" onClick={()=>data('Participation')}>Participation list <ArrowUpRight size={14}/></button>}</div>}
 <div className="card"><h3>Coverage</h3>
 {[['All-22 wide',angle?.wide],['End zone',angle?.end_zone],['Broadcast',angle?.broadcast],['Sidelines',angle?.sidelines]].map(([k,v])=><div className="kv" key={k}><span>{k}</span><b>{v||'Unknown'}</b></div>)}
 {r.views?.length>0&&<button className="link" onClick={()=>data('Film-Review')}>Frame log <ChevronRight size={14}/></button>}</div>
 </>:tab==='Lineup'?<Lineup {...{r,players,frame,openPlayer,setSelected,data}}/>:tab==='Calls'?<div className="readout">
 <h3>Reported charting</h3><p>{r.chart||'No alignment tags available.'}</p>
 {p&&<>{[['Offense',p.offense_formation],['Personnel',p.offense_personnel],['Coverage',p.defense_coverage_type],['Box',p.defenders_in_box],['Route',p.route]].map(([key,value])=><div className="kv" key={key}><span>{key}</span><b>{value||'Unknown'}</b></div>)}</>}
 <p className="fine">FTN Data via nflverse · CC BY-SA 4.0. Counts and read labels cannot establish a coach’s call.</p>
 <button className="link" onClick={()=>data('Charting-'+r.season)}>Charting fields <ArrowUpRight size={14}/></button>
 <h3>Coach account</h3><p>{r.coach?r.note:'No attributed explanation linked.'}</p><Link href={r.coach}>Read account</Link>
 <h3>Sideline</h3><p>{angle?.sidelines||'Unknown'} · exact call and signal meaning unknown.</p>
 {sidelines.map((v,i)=><section className="sideObservation" key={i}>
    <div className="bar"><b>{v.stage} · {v.team}</b>
      <Link href={timedSource(v.source,v.media_in)}>{v.media_in}{v.media_in!==v.media_out&&'–'+v.media_out}</Link>
    </div>
    <p>{v.observation}</p>
    <small>{v.confidence} {v.limits}</small>
  </section>)}
 {extra.map((v,i)=><p key={i}>{v.team} {v.kind} · Q{v.quarter} {v.clock}</p>)}
 <button className="link" onClick={()=>data('Sidelines')}>Sideline notes <ArrowUpRight size={14}/></button><button className="link" onClick={()=>data('Calls')}>Call log <ArrowUpRight size={14}/></button>
 </div>:<><Estimate row={r} open={openForecast}/><Compare r={r} go={go}/></>}
 </div>
 <div className="sources">{links.replay&&<Link className="watch" href={links.replay}><Play size={14} fill="currentColor"/> NFL+ replay</Link>}
 <div><Link href={links.book}>Gamebook {r.page?'p.'+r.page:''}</Link><Link href={links.clip}>{links.clip?.includes('nfl.com/videos/')?'NFL clip':links.clip?.includes('youtube.com/watch')?'NFL highlights':'Team clip'}</Link><button className="link" onClick={()=>data('Events')}>Record <ArrowUpRight size={13}/></button></div></div>
 </aside>
}
