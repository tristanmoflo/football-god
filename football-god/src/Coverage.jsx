import {useReportHistory} from './reportHistory'
import React,{useState,useRef,useLayoutEffect} from 'react'
import {ChevronRight,ArrowUpRight,Focus,FileSearch,Video} from 'lucide-react'
import {rows,files,games,lineup,club,seasonWeek,label,broadcastGaps,alignmentReviews,sourceFor,downText,sidelineWindows} from './data'
import {countCoverage} from './coverage'
import {disputedAlignment} from './alignment'
import {Link} from './Library'
import {timedSource,mediaTime,validSource} from './sources'
import './Coverage.css'

const totals=countCoverage(rows,lineup)
const summaries=[...games].map(([id,list])=>({id,list,r:list[0],...countCoverage(list,lineup)}))
const qty=n=>n.toLocaleString('en-US')
const status=r=>r.frames?.length?'Mapped':r.film==='Partial'?'Notes':r.exclude?'Disputed':'Unreviewed'
// A wide frame alone does not establish a sideline observation.
const sidelines=new Map()
let viewCount=0
for(const r of rows){
 const windows=sidelineWindows.get(r.event)?.filter(w=>
   w.observation&&w.media_in&&w.media_out&&mediaTime(w.media_in)>=0&&mediaTime(w.media_out)>=mediaTime(w.media_in)&&validSource(w.source))
 if(windows?.length){sidelines.set(r.event,windows);viewCount+=windows.length}
}
function SidelineViews({event}){
 return sidelines.get(event).map((w,i)=><div className="coverageView" key={i}>
   <div><strong>{club(w.team)} · {w.stage}</strong>
    <Link href={timedSource(w.source,w.media_in)}>Watch {w.media_in}{w.media_out!==w.media_in&&'–'+w.media_out}</Link>
   </div>
   <p>{w.observation}</p>
   <small>{w.confidence} {w.limits}</small>
 </div>)
}
const filters={
  'All events':()=>true,
  'Mapped':r=>!!r.frames?.length,
  'Notes only':r=>status(r)==='Notes',
  'Unreviewed':r=>r.film==='Unreviewed',
  'Conflicting tags':disputedAlignment,
  'Broadcast gaps':r=>broadcastGaps.has(r.event),
  'Sideline views':r=>sidelines.has(r.event)
}
// A cut in one video stays on the ledger when another source fills it.
const gaps=rows.filter(filters['Broadcast gaps'])
const waiting=gaps.filter(r=>!r.frames?.length&&r.film!=='Partial')
const metricList=[['Games',summaries.length],['Indexed events',totals.events],['Partly reviewed',totals.partial],
  ['Mapped plays',totals.mapped],['Sampled moments',totals.moments],['Positions',totals.positions],['Player notes',totals.notes]]
export default function Coverage({row,go,openFile,resume}){
 const details=useRef(null),results=useRef(null)
 const [chosen,pick]=useState(games.has(resume?.chosen)?resume.chosen:row.game_id)
 const [filter,setFilter]=useState(Object.hasOwn(filters,resume?.filter)?resume.filter:'All events')
 const [waitingOnly,setWaitingOnly]=useState(filter==='Broadcast gaps'&&resume?.waitingOnly===true)
 function show(next){
  setFilter(next)
  setWaitingOnly(false)
 }
 useLayoutEffect(()=>{
  if(Number.isFinite(resume?.offset))results.current.scrollTop=resume.offset
 },[resume])
 const selection={chosen,filter,waitingOnly}
 useReportHistory('#coverage',row,selection,results)
 const game=summaries.find(g=>g.id===chosen)||summaries[0]
 const {list,r}=game
 const side=filter==='Sideline views'
 const isGap=filter==='Broadcast gaps'
 const inspect=filter==='Conflicting tags'||isGap||side
 const subset=isGap?(waitingOnly?waiting:gaps):(inspect?rows:list).filter(filters[filter])
 const reveal=()=>{if(innerWidth<=960)requestAnimationFrame(()=>details.current?.scrollIntoView({block:'start'}))}
 const select=key=>{pick(key);show('All events');reveal()}
 const tableKey=(inspect?'all':chosen)+filter+(waitingOnly?'-waiting':'')
 return <main className="coverage">
   <div className="coverageTop"><h1>Study coverage</h1>
     <div style={{display:'flex',gap:16}}>
      {files.includes('Film-queue.md')&&<button className="link" onClick={()=>openFile('Film-queue.md')}>Film queue <ArrowUpRight size={13}/></button>}
      <button className="link" onClick={()=>openFile('READ-FIRST.md')}>Source notes <ArrowUpRight size={13}/></button>
     </div>
   </div>
   <div className="coverageTotals">{metricList.map(([name,value])=><div key={name}><small>{name}</small><strong>{qty(value)}</strong></div>)}</div>
   <div className="coverageGrid">
    <section>
      <h2>Game index</h2>
      <div className="coverageKey"><i className="mapped"/>Mapped <i className="notes"/>Notes only <i/>No review</div>
      {[2026,2025].map(year=><React.Fragment key={year}>
       <h3>{year} season</h3>
       <div className="coverageGames">{summaries.filter(g=>g.r.season===year).map(g=>
        <button key={g.id} aria-label={year+' '+seasonWeek(g.r)+' '+club(g.r.opp)} aria-pressed={!inspect&&g.id===game.id} onClick={()=>select(g.id)}>
         <small>{seasonWeek(g.r)}</small><b>{club(g.r.opp)}</b>
         <span className="coverageDots" aria-hidden="true">{g.list.map(v=><i key={v.event} className={status(v).toLowerCase()}/>)}</span>
         <span>{g.mapped} mapped</span>
        </button>)}</div>
      </React.Fragment>)}
      <p>Each mark represents an indexed event in game order, including stoppages. Only sampled positions appear in the field view.</p>
      <div className="coverageChecks">
       <button aria-pressed={filter==='Conflicting tags'} onClick={()=>{show('Conflicting tags');reveal()}}><Focus size={17}/>Conflicting tags <b>{totals.conflicts}</b><ChevronRight size={15}/></button>
       <button aria-pressed={isGap} onClick={()=>{show('Broadcast gaps');reveal()}}><FileSearch size={17}/>Broadcast gaps <b>{gaps.length}</b><ChevronRight size={15}/></button>
       <button aria-pressed={side} onClick={()=>{show('Sideline views');reveal()}}><Video size={17}/>Sideline views <b>{viewCount}</b><ChevronRight size={15}/></button>
      </div>
    </section>
    <section ref={details}>
     <div className="coverageTop"><h2>{inspect?'Both seasons':r.season+' · '+seasonWeek(r)+' · SF / '+club(r.opp)}</h2>
      <select aria-label="Review status" value={filter} onChange={e=>show(e.target.value)}>{Object.keys(filters).map(k=><option key={k}>{k}</option>)}</select>
     </div>
     {!inspect?<><div className="coverageStats">{[['Events',game.events],['Reviewed in part',game.partial],['Mapped',game.mapped],['Segments',game.segments],['All-22 wide',game.wide],['End zone',game.endZone]].map(([k,v])=>
       <div key={k}><small>{k}</small><b>{v}</b></div>)}</div>
       <p>{game.fullLineups} of {game.mapped} mapped plays have both 11-player lists. A listed player can be off camera.</p>
     </>:side?<p>Only timed sideline observations appear here. Each link opens the source at the recorded moment. A gesture alone cannot establish a play call or its recipient.</p>:
       isGap?<div className="coverageGaps">
         <p>Each linked edit skips a play. Other sources show at least part of {gaps.length-waiting.length} of these plays.</p>
         <label><input type="checkbox" checked={waitingOnly} onChange={e=>setWaitingOnly(e.target.checked)} aria-controls="coverageResults"/>
           Only plays awaiting footage <b>{waiting.length}</b>
         </label>
       </div>:<p>The log mentions shotgun and FTN lists under center. The pre-snap model leaves out this tag even when a later film check supports one source.</p>}
     <div className="coverageStrip"><b aria-live="polite">{subset.length} {subset.length===1?'event':'events'}{side&&' · '+viewCount+(viewCount===1?' view':' views')}</b>
      {inspect?<button className="link" onClick={()=>show('All events')}>Back to {club(r.opp)}</button>:
      <Link href={sourceFor(r).book?.split('#')[0]}>Gamebook</Link>}</div>
     <div className="coverageList" id="coverageResults" key={tableKey} ref={results}>
      {!subset.length&&<p>{side?'This study has no timed sideline observations.':waitingOnly?'No listed gaps are awaiting footage.':'No events match this filter. Choose another game or review status.'}</p>}
      {subset.map(v=>{
        const gap=broadcastGaps.get(v.event),review=alignmentReviews.get(v.event)
        return <article key={v.event}>
         <button onClick={()=>go(v.event,'#coverage',{...selection,offset:results.current.scrollTop})}><div>
          {side&&<small>{v.season} · {seasonWeek(v)} · SF / {club(v.opp)}</small>}
          <small>{v.event} · Q{v.q} {v.clock} · {downText(v)}</small>
          <b>{label(v)}</b></div>
          <span className={'covStatus '+status(v).toLowerCase()}>{v.frames?.length?v.frames.length+' moments':status(v)}</span><ChevronRight size={14}/>
         </button>
         {side&&<SidelineViews event={v.event}/>}
         {!side&&review&&<p>{review.evidence} <Link href={timedSource(review.source,review.timestamp)}>Watch {review.timestamp}</Link></p>}
         {!side&&gap&&<p>{gap.reason} <Link href={gap.source}>Source</Link>{v.frames?.length>0&&<> · <b>Mapped from a second source</b></>}</p>}
        </article>
      })}
     </div>
    </section>
   </div>
 </main>
}
