import React,{useRef,useState} from 'react'
import {Gamepad2,RotateCcw} from 'lucide-react'
import {practiceLog,clearLog,statsFor,moveStats,readStats,alternateTargets,shells} from './practice'
import {useReportHistory} from '../reportHistory'
import {adjustmentText} from './audible.js'
import {laneStats,motionStats,pickedName} from './laneStats.js'
import {laneLabels} from './laneRead.js'
import {moveLabel} from './branches'
import {calls,names,PRESSURE_YARDS} from './engine'
import './practice.css'

const ratio=(a,b)=>b?a+' / '+b:'—'
const decimal=n=>n==null?'—':n.toFixed(1)
const avg=(val,suffix='')=>val==null?'—':decimal(val)+suffix
const signed=v=>(v>0?'+':'')+decimal(v)
const shell=r=>r.scheme??r.seed%4
const label=r=>['','1st','2nd','3rd','4th'][r.down]+' & '+(r.spot+r.distance>=99.999?'goal':Math.ceil(r.distance-1e-6))
function Band({title,rows}){
 const s=statsFor(rows)
 return <div className="practiceBand">
   <div><b>{title}</b><small>{s.throws} throws · {s.interceptions} INT</small></div>
   <div className="practiceMeter"><i style={{width:100*s.completions/(s.throws||1)+'%'}}/></div>
   <strong>{ratio(s.completions,s.throws)}</strong>
 </div>
}
function ReadReport({stats,throws,selected,review}){
 const {compared,available,converted,alternatives}=stats
 if(!compared)return null
 return <div className="practiceMoves practiceReads">
  <h2>Target decisions</h2>
  <p>All five throws start at your release time. Receivers run straight after the catch, so your live result can differ.</p>
  {available>0&&<div className="practiceReadScore">
   <strong>{ratio(converted,available)}</strong>
   <span>Your pick earned a first down or TD when at least one target did.</span>
  </div>}
  <small>{compared} of {throws} throws compared · {compared-available} with no first down or TD</small>
  {alternatives.length>0&&<>
    <p>When your pick fell short, these targets converted in replay. Select a target to retry those snaps. A snap can appear under several targets.</p>
    <div>{alternatives.map(({i,n})=>
     <button className="basic" key={i} aria-pressed={selected===i} aria-controls="practiceHistory"
      aria-label={'Review alternate throws to '+names[i]} onClick={()=>review(selected===i?0:i)}>
      {names[i]} <b>{n}</b>
     </button>)}</div>
  </>}
 </div>
}
function adjustmentStats(rows){
 const groups={'As drawn':[],'Audible only':[],'Hot route':[],'Line slide':[]}
 for(const r of rows){
   const mod=r.adjustment
   if(mod?.slide)groups['Line slide'].push(r)
   else if(mod&&Object.keys(mod.routes).length)groups['Hot route'].push(r)
   else if(mod&&mod.base!==mod.concept)groups['Audible only'].push(r)
   else groups['As drawn'].push(r)
 }
 if(groups['As drawn'].length===rows.length)return null
 return Object.entries(groups).filter(([name,snaps])=>name!=='Line slide'||snaps.length).map(([name,snaps])=>({name,...statsFor(snaps)}))
}
function AdjustmentReport({rows}){
 const summary=adjustmentStats(rows)
 if(!summary)return null
 return <div className="practiceMoves practiceAdjustments">
   <h2>Pre-snap adjustments</h2>
   <p>Conversions on 3rd and 4th down. Count each snap once. A line slide takes priority, then a hot route, then an audible.</p>
   <table aria-label="Pre-snap adjustments">
    <thead><tr><th scope="col">Call</th><th scope="col">Snaps</th><th scope="col">Yds / snap</th><th scope="col">Converted</th></tr></thead>
    <tbody>{summary.map(({name,n,avg,converted,attempts})=><tr key={name}>
      <th scope="row">{name}</th><td>{n}</td><td>{signed(avg)}</td><td>{ratio(converted,attempts)}</td>
    </tr>)}</tbody>
   </table>
   <small>Small samples and different game situations can skew these comparisons.</small>
 </div>
}
function MotionReport({rows}){
 const stats=motionStats(rows)
 if(!stats)return null
 return <div className="practiceMoves">
  <h2>Defender movement</h2>
  <p>All three guided lanes from {stats.n} distinct {stats.n===1?'handoff':'handoffs'}. A retry replaces your pick for that situation.</p>
  <table aria-label="Defender movement">
   <thead><tr><th scope="col">Distance</th><th scope="col">Picked</th><th scope="col">Avg yd</th><th scope="col">1st or TD</th></tr></thead>
   <tbody>{stats.bins.map(({label,n,picked,sum,converted})=><tr key={label}>
    <th scope="row">{label}</th><td>{ratio(picked,n)}</td><td>{n?signed(sum/n):'—'}</td><td>{ratio(converted,n)}</td>
   </tr>)}</tbody>
  </table>
  <small>Distance tracks the nearest defender at handoff against the moving lane center over the last 0.20 s. Steady means less than 0.10 yd change. Calls and fronts can skew these averages.</small>
 </div>
}
function LaneReport({rows,start}){
 const report=laneStats(rows)
 if(!report.n)return null
 const {n,top,opportunity,converted,extra,next}=report
 const r=next?.r
 return <section className="practiceLanes">
  <div>
   <h2>Block reads</h2>
   <div className="laneNumbers">
    <div><strong>{ratio(top,n)}</strong><small>Longest lane picked</small></div>
    <div><strong>{ratio(converted,opportunity)}</strong><small>Conversions when available</small></div>
    <div><strong>{decimal(extra/n)} yd</strong><small>Average gap to best lane</small></div>
   </div>
   {report.calls.map(call=><div key={call.id} className="practiceBand">
    <b>{calls[call.id].name}</b>
    <div className="practiceMeter"><i style={{width:100*call.top/call.n+'%'}}/></div>
    <strong>{ratio(call.top,call.n)}</strong>
   </div>)}
   <p>Each choice uses three guided runs from one handoff. A conversion counts here only if at least one lane earned it. Your live results include later cuts and steering.</p>
   <MotionReport rows={rows}/>
  </div>
  <div className="nextRead">
   {next?<><small>{next.miss?'Missed first down':'Another lane gained more'}</small>
    <h2>{calls[r.concept].name} · {label(r)}</h2>
    <p>{shells[shell(r)]} · {pickedName(r)} gained {decimal(r.lanes.trials[r.lanes.pick].gain)} yd. {laneLabels(r.concept)[next.best]} gained {decimal(r.lanes.trials[next.best].gain)} yd{next.miss?' and converted':''}.</p>
    <button className="basic" onClick={()=>start(r)}><RotateCcw size={14}/>Retry this read</button></>:<>
    {report.moving?<><h2>Best lanes found</h2><p>Your latest pick matched the longest run in each moving gap drill. Change the defensive look to test the read again.</p></>:
     <><h2>Follow the block</h2><p>Earlier runs used fixed aiming points. Try a new handoff to see how the lane moves with your blockers.</p></>}
    <a className="basic" href="#cutback">Read blocks</a></>}
  </div>
 </section>
}
function CarrierReport({rows}){
 const summary=moveStats(rows)
 if(!summary.length)return null
 return <div className="practiceMoves">
   <h2>Ball carrier moves</h2>
   <p>Average yards for the full snap and from the moment you made the move to the whistle.</p>
   <table aria-label="Ball carrier moves">
    <thead><tr><th scope="col">Move</th><th scope="col">Snaps</th><th scope="col">Full snap</th><th scope="col">After move</th></tr></thead>
    <tbody>{summary.map(({kind,name,n,avg,after})=><tr key={kind}>
      <th scope="row">{name}</th><td>{n}</td><td>{signed(avg)}</td><td>{after==null?'—':signed(after)}</td>
    </tr>)}</tbody>
   </table>
 </div>
}
export default function Practice({start,row,resume={}}){
 const [{rows,volatile},set]=useState(practiceLog)
 const [filter,pick]=useState(()=>[calls[resume.call]?resume.call:-1,shells[resume.def]?resume.def:-1])
 const [count,more]=useState(resume.count>=12&&resume.count<=204?resume.count:12)
 const [defending,role]=useState(resume.defending??!!rows.at(-1)?.defend)
 const [selected,select]=useState(resume.alternate||0)
 const history=useRef(null)
 const side=rows.filter(r=>!!r.defend===defending)
 const [call,def]=filter
 const shown=side.filter(r=>(call<0||call===r.concept)&&(def<0||def===shell(r)))
 const stats=statsFor(shown),throws=shown.filter(r=>r.release!=null)
 const reads=readStats(throws)
 const alternate=reads.alternatives.some(a=>a.i===selected)?selected:0
 const snaps=alternate?shown.filter(r=>alternateTargets(r).includes(alternate)):shown
 useReportHistory('#practice',row,{call,def,count,defending,alternate})
 const choose=(i,j)=>{pick([i,j]);more(12);select(0)}
 const review=i=>{
  select(i);more(12)
  history.current?.focus({preventScroll:true})
  history.current?.scrollIntoView({block:'start'})
 }
 return <main className="practice">
  <div className="practiceTitle">
   <div><h1>Practice report</h1><p>Drive Lab · {rows.length} simulated {rows.length===1?'snap':'snaps'} {volatile?'this session':'on this device'}</p></div>
   <a className="basic" href="#cutback">Read blocks</a>
   <a className="basic" href="#decisions">Replay library</a>
   <button className="basic" onClick={()=>start()}><Gamepad2 size={16}/>Play a drive</button>
  </div>
  {!rows.length?<div className="practiceIntro">
   <h2>Run your first play</h2>
   <p>Pick a concept, snap the ball and test a throw or handoff. Your results appear here after the whistle.</p>
   <p>Replays and alternate calls stay out of your totals.</p>
  </div>:<>
   <div className="practiceFilters">
    <select aria-label="Practice side" value={defending?'Defense':'Offense'} onChange={e=>{role(e.target.value==='Defense');choose(-1,-1)}}>
      <option>Offense</option><option>Defense</option>
    </select>
    <select aria-label="Practice call" value={call} onChange={e=>choose(+e.target.value,def)}><option value="-1">All calls</option>{calls.map((c,i)=><option key={i} value={i}>{c.name}</option>)}</select>
    <select aria-label="Practice defense" value={def} onChange={e=>choose(call,+e.target.value)}><option value="-1">All defenses</option>{shells.map((c,i)=><option key={i} value={i}>{c}</option>)}</select>
    <button className="link" onClick={()=>choose(-1,-1)} disabled={call<0&&def<0&&!alternate}>Reset</button>
   </div>
   <div className="practiceTotals">{(defending?[
    ['Snaps',stats.n],['Yards / snap',avg(stats.avg)],['Your tackles',stats.tackles],['Team sacks',stats.sacks],
    ['3rd & 4th stops',ratio(stats.attempts-stats.converted,stats.attempts)],['TDs allowed',stats.td],['Possessions won',stats.loss]
   ]:[
    ['Snaps',stats.n],['Yards / snap',avg(stats.avg)],['Completions',ratio(stats.completions,stats.throws)],
    ['Avg. release',avg(stats.release,'s')],['3rd & 4th down',ratio(stats.converted,stats.attempts)],['Touchdowns',stats.td],['Possessions lost',stats.loss]
   ]).map(([label,v])=><div key={label}><small>{label}</small><strong>{v}</strong></div>)}</div>
   {!defending&&<LaneReport rows={shown} start={start}/>}
   <div className="practicePanels">
    <section><h2>Yards per snap</h2><p>Select a matchup to filter the report.</p>
    <div className="matrixWrap"><div className="matchMatrix"><span/>{shells.map(d=><span key={d}>{d}</span>)}
     {calls.map(({name},i)=><React.Fragment key={name}><span>{name}</span>{shells.map((d,j)=>{
       const cell=statsFor(side.filter(r=>r.concept===i&&shell(r)===j))
       return <button key={j} aria-label={name+' vs '+d} aria-description={cell.n?signed(cell.avg)+' yards per snap over '+cell.n+' attempts':'No snaps'} aria-pressed={call===i&&def===j} disabled={!cell.n}
        style={{background:(defending&&cell.n?-cell.avg:cell.avg)>0?'rgba(181,244,77,'+Math.min(.4,.1+Math.abs(cell.avg)/40)+')':(defending&&cell.n?-cell.avg:cell.avg)<0?'#512c30':undefined}}
        onClick={()=>call===i&&def===j?choose(-1,-1):choose(i,j)}>
         {cell.n?<>{signed(cell.avg)}<small>{cell.n} {cell.n===1?'snap':'snaps'}</small></>:'—'}
       </button>
     })}</React.Fragment>)}
    </div></div></section>
    <section><h2>{defending?'Opponent passing':'Passing windows'}</h2><p>Completions by space at release</p>
     <Band title="Under 1 yd" rows={throws.filter(r=>r.space<1)}/>
     <Band title="1 to under 3 yd" rows={throws.filter(r=>r.space>=1&&r.space<3)}/>
     <Band title="3 yd or more" rows={throws.filter(r=>r.space>=3)}/>
     <p>Completions by nearest defender to QB</p>
     <Band title={'Under '+PRESSURE_YARDS+' yd'} rows={throws.filter(r=>r.pressure<PRESSURE_YARDS)}/>
     <Band title={PRESSURE_YARDS+' yd or more'} rows={throws.filter(r=>r.pressure>=PRESSURE_YARDS)}/>
     {!defending&&<ReadReport stats={reads} throws={throws.length} selected={alternate} review={review}/>}
     {!defending&&<AdjustmentReport rows={shown}/>}
     {!defending&&<CarrierReport rows={shown}/>}
    </section>
   </div>
   <section id="practiceHistory" tabIndex={-1} ref={history}><h2>Snap history</h2>
    {alternate>0&&<div className="practiceReadFilter">
      <b>{names[alternate]} converted in replay · {snaps.length} {snaps.length===1?'snap':'snaps'}</b>
      <button className="link" onClick={()=>review(0)}>Show all matches</button>
    </div>}
    <p>Retry any snap with the same down, field position, play call and defense.</p>
    {!shown.length&&<p>No practice snaps match these filters.</p>}
    {snaps.slice(-count).reverse().map((r,i)=><div className="practiceRow" key={i}>
     <div><b>{label(r)}</b><small>{r.spot<50?'Own ':'Opp '}{decimal(Math.min(r.spot,100-r.spot))}</small></div>
     <div>{calls[r.concept].name}<small>{shells[shell(r)]}</small>{r.adjustment&&<small>{adjustmentText(r.adjustment,names)}</small>}</div>
     <div>{r.target?names[r.target]+' · '+r.release.toFixed(2)+'s':calls[r.concept].run?'Handoff':'QB'}<small>{r.target?decimal(r.space)+' yd open':decimal(r.elapsed)+'s to whistle'}</small>
      {pickedName(r)&&<small className="practiceMove">{pickedName(r)}{r.lanes.manual?' · manual finish':''}</small>}
      {r.move&&<small className="practiceMove">{moveLabel(r.move.kind)} at {r.move.from.toFixed(2)}s</small>}
      {alternateTargets(r).length>0&&<small className="practiceAlternative">Converted in replay · {alternateTargets(r).map(i=>names[i]).join(', ')}</small>}
     </div>
     <div><b>{r.play}</b><small>{defending&&!r.td&&r.credit?'You · '+r.credit:r.interception?(defending?'Takeaway':'Possession lost'):signed(r.gain)+' yd'}</small></div>
     <button className="basic" aria-description={[label(r),calls[r.concept].name,shells[shell(r)],r.play].join(', ')} onClick={()=>start(r)}><RotateCcw size={13}/>Retry</button>
    </div>)}
    {count<snaps.length&&<button className="link" onClick={()=>more(count+12)}>Show earlier snaps</button>}
   </section>
   <footer>Only the last 200 live simulation results are kept here. Replay comparisons never add snaps to your totals. Interceptions count as zero yards. Possession changes include interceptions, turnovers on downs and safeties. Your tackles include sacks made by the defender you controlled at contact. Small samples and repeated trials can skew averages.
    <button className="link" onClick={()=>{if(confirm('Clear your practice results and practice replays on this device? The film study will stay saved.')){set(clearLog());choose(-1,-1)}}}>Clear practice results</button>
   </footer>
  </>}
 </main>
}
