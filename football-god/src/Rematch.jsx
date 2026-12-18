import {useReportHistory} from './reportHistory'
import React,{useMemo,useState} from 'react'
import {ChevronRight,Download,ArrowRight} from 'lucide-react'
import {rows,stops,club,readTable,downText,seasonWeek,result,download} from './data'
import {meetings,snaps,metrics,rates,evaluate,grade,gameBreakdown,repeats} from './rematch'
import './Rematch.css'

const when=g=>g.year+' · '+seasonWeek(g.info)
const pct=n=>n==null?'—':Math.round(n*100)+'%'
const signed=(n,d=1)=>(n>0?'+':'')+n.toFixed(d)
const band=x=>x.range?x.range.map(pct).join(' – '):'No eligible snaps'
const summary=r=>result(r)+(r.y!=null?' · '+r.y+' yd':'')
const which=(games,target)=>games.find(g=>g.id===target)
const titles={LAR:'Rams',SEA:'Seahawks',NYG:'Giants',ARI:'Cardinals',ATL:'Falcons'}
function Rate({x}){
 return <span><i style={{width:pct(x.rate||0)}}/><b>{pct(x.rate)}</b><small>{x.hits}/{x.n}</small></span>
}
function Snaps({sample,open,miss,showPrior}){
 const subset=sample.plays.filter(x=>!miss||!x.hit)
 return <div className="remSnaps">
  {!subset.length&&<p>No matching snaps.</p>}
  {subset.map(({r,hit,prev,pauses})=><button key={r.event} onClick={()=>open(r.event)}>
    <i className={hit?'hit':''} aria-label={hit?'Meets condition':'Other outcome'}/>
    <span><b>{r.event}</b> {r.frames?' · 3D':''}<small>Q{r.q} {r.clock} · {r.spot}</small></span>
    <span>{downText(r)}<small>{summary(r)}</small>
     {showPrior&&prev&&<small>After {prev.event}{pauses.length?' · Stop':''}</small>}</span><ChevronRight size={14}/>
  </button>)}
 </div>
}
function Repeated({sets,open}){
 if(!sets.length)return <p>No repeated three-snap starts in these two games.</p>
 return <>{sets.map((sequences,i)=><div className="remPlays" key={i}>
    {sequences.map(sequence=><div key={sequence[0].r.event} className="remSequence">
      {sequence.map(({r,pauses},j)=><button key={r.event} onClick={()=>open(r.event)}>
       <small>{r.event}</small>
       <b>{downText(r)}</b>
       <span>{summary(r)}</span>
       {r.chart&&<small>{r.chart}</small>}
       {j>0&&pauses.length>0&&<small className="remStop">Before snap · {pauses.join(', ')}</small>}
       <small>{r.names?.[0]} {r.dir||''}</small>
      </button>)}
    </div>)}
  </div>)}</>
}
function Sensitivity({omissions,total}){
 if(!omissions.length)return null
 const changes=omissions.map(x=>x.delta)
 const flips=changes.filter(d=>d*total.delta<0).length
 return <details className="remSensitivity">
   <summary>Leave one game out
    <span>Change in Brier score ranges from {signed(Math.min(...changes),4)} to {signed(Math.max(...changes),4)}.</span>
    {total.delta!==0&&<b>The result reverses in {flips} of {omissions.length} cases.</b>}
   </summary>
   <p>Each row removes one game from scoring and averages the remaining snaps. Predictions stay fixed. A negative change favors prior meetings.</p>
   <table>
     <thead><tr><th>Game omitted</th><th>Snaps left</th><th>Base</th><th>With history</th><th>Change</th></tr></thead>
     <tbody>{omissions.map(({game,label,n,base,updated,delta})=><tr key={game}>
       <th scope="row">{label}{delta*total.delta<0&&<small>Result reversed</small>}</th>
       <td>{n}</td><td>{base.toFixed(4)}</td><td>{updated.toFixed(4)}</td><td>{signed(delta,4)}</td>
     </tr>)}</tbody>
   </table>
 </details>
}
const situation=c=>['','1st','2nd','3rd','4th'][c.down]+' & '+c.range
const context=r=>{
 const margin=(r.sf_before-r.opp_before)*(r.t==='SF'?1:-1)
 return (r.q===5?'OT':'Q'+r.q)+' '+r.clock+' · '+(!Number.isFinite(margin)?'—':margin?signed(margin,0):'Tied')
}
function Holdout({tests,game,pick,open,cut,choose,rank,sort}){
 const total=grade(tests.flatMap(t=>t.examples))
 const t=tests.find(t=>t.later.id===game)||tests.at(-1)
 if(!t)return null
 const parts=gameBreakdown(t)
 const selected=parts.find(c=>c.key===cut)
 const focus=selected||parts[0]
 const listed=selected?.examples||t.examples
 const order=rank?[...listed].sort((a,b)=>Math.abs(b.actual-b.updated)-Math.abs(a.actual-a.updated)):listed
 const better=tests.filter(x=>x.delta<0).length
 const omissions=tests.length<2?[]:tests.map(omitted=>({
   game:omitted.later.id,label:omitted.later.opp+' · '+when(omitted.later),
   ...grade(tests.filter(x=>x!==omitted).flatMap(x=>x.examples))
 }))
 function save(){
  const output=tests.flatMap(item=>item.examples.map(({r,...v})=>({event:r.event,team:r.t,period:r.q,clock:r.clock,sfBefore:r.sf_before,opponentBefore:r.opp_before,priorMeetings:item.history.map(g=>g.id),down:r.down,distance:r.dist,...v})))
  download('rematch-predictions.json',JSON.stringify({target:'1 = designed run, 0 = dropback',brier:total,omittedFromScoring:omissions,examples:output},null,2),'application/json')
 }
 return <div className="remTesting">
   <div className="remTitle"><h2>Did the previous meeting help?</h2>
   <button className="basic" onClick={save}><Download size={15}/>Save predictions</button></div>
   <p>Adding earlier head-to-head snaps {total.delta<0?'reduced':total.delta>0?'increased':'did not change'} run prediction error{total.delta!==0&&' by '+Math.abs(total.delta).toFixed(4)} across {total.n} plays. It helped in {better} of {tests.length} rematches.</p>
   <div className="remGrade">
     <div><small>Other opponents</small><b>{total.base.toFixed(4)}</b></div>
     <div><small>With prior meetings</small><b>{total.updated.toFixed(4)}</b></div>
     <div><small>With a direct match</small><b>{total.covered} / {total.n}</b></div>
   </div>
   <p>Lower Brier scores mean smaller errors. The test covers all same-season rematches for the selected side. Each row holds out the entire game.</p>
   <Sensitivity omissions={omissions} total={total}/>
   <div className="remBoard">
    <div><div className="remTest labels"><span>Test game</span><span>Snaps</span><span>Base</span><span>With history</span><span>Change</span></div>
     {tests.map(v=><button className="remTest" key={v.later.id} aria-pressed={t===v} onClick={()=>{pick(v.later.id);choose('')}}>
       <span>{v.later.opp}<small>{when(v.later)}</small></span>
       <span>{v.n}</span><span>{v.base.toFixed(4)}</span><span>{v.updated.toFixed(4)}</span>
       <strong className={v.delta<0?'gain':''}>{signed(v.delta,4)}</strong>
     </button>)}
     <details><summary>How the test works</summary>
       <p>Group by down and yards to go (1–3, 4–6, 7+). Estimate run share from other earlier opponents in the same season, adding one run and one dropback in each group. The second estimate combines eight plays at that baseline rate with every earlier snap against this opponent in the group. With no direct match, both predictions are identical.</p>
       <p>For each snap, square the difference between the predicted probability and the result (run = 1). The Brier score averages those errors. Plays within a drive can be related. This small retrospective test cannot establish a lasting advantage.</p>
     </details>
    </div>
    <div><h3>{t.later.opp} · {when(t.later)}</h3><p>Prior meetings · {t.history.map(when).join(', ')}</p>
      <div className="remFocus">
       <div className="remFocusHead">
        <select value={selected?.key||''} aria-label="Filter by down and distance" onChange={e=>choose(e.target.value)}>
         <option value="">All situations · {t.n}</option>
         {parts.map(c=><option key={c.key} value={c.key}>{situation(c)} · {c.now.n}</option>)}
        </select>
        <label><input type="checkbox" checked={rank} onChange={e=>sort(e.target.checked)}/>Biggest misses first</label>
       </div>
       {focus.prior.n>0?<><button className="remImpact" onClick={()=>choose(selected?'':focus.key)}>
         <span>{selected?'Selected':'Largest shift'} · {situation(focus)}</span>
         <b>{selected?'Clear filter':'See '+focus.now.n+' snaps'}</b>
       </button>
       <div className="remScore">
         {[[focus.prior,'Prior'],[focus.now,'Test game']].map(([src,name])=>
          <div key={name}><small>{name}</small><b>{src.runs}/{src.n} runs</b><small>{src.known?'Led on '+src.ahead+'/'+src.known:'Score unknown'}</small></div>)}
       </div>
       <p>Run estimate {pct(focus.base)} → {pct(focus.updated)}. This group contributed {signed(focus.contribution,4)} to the game’s change in error. Score and clock are excluded from both estimates.</p>
       </>:<p>No earlier meeting covered {situation(focus)}. The baseline stands.</p>}
      </div>
      <div className="remForecast labels"><span>Snap</span><span>Base</span><span>Updated</span><span>Result</span></div>
      <div className="remScroll" key={[cut,rank,t.later.id].join()}>{order.map(x=><button key={x.r.event} className="remForecast" onClick={()=>open(x.r.event)}>
        <span>{x.r.event}<small>{context(x.r)}</small><small>{downText(x.r)} · {x.seen?x.count+'/'+x.seen+' prior runs':'No direct match'}</small></span>
        <span>{pct(x.base)}</span><b>{pct(x.updated)}</b><span>{x.actual?'Run':'Dropback'}</span>
      </button>)}</div>
    </div>
   </div>
 </div>
}

export default function Rematch({row,go,resume={}}){
 const {rivals,ordered}=useMemo(()=>meetings(rows,readTable('Charting-2026.csv').concat(readTable('2025/Charting-2025.csv')),stops),[])
 const first=rivals.has(club(row.opp))?club(row.opp):rivals.keys().next().value
 const [opp,rival]=useState(rivals.has(resume.opp)?resume.opp:first)
 const [sf,side]=useState(resume.sf!==false)
 const [earlier,from]=useState(resume.earlier),[later,to]=useState(resume.later)
 const [metric,index]=useState(metrics[resume.metric]?resume.metric:0),[miss,filter]=useState(!!resume.miss)
 const [mode,show]=useState(resume.mode||'Rates'),[held,pick]=useState(resume.held)
 const [cut,choose]=useState(resume.cut||''),[rank,sort]=useState(!!resume.rank)
 const tests=useMemo(()=>evaluate(ordered,sf),[ordered,sf])
 useReportHistory('#rematches',row,{opp,sf,earlier,later,metric,miss,mode,held,cut,rank})
 if(!rivals.size)return <main className="rematch">No repeated opponents available.</main>
 const games=rivals.get(opp)
 const b=which(games.slice(1),later)||games.at(-1)
 const prior=games.slice(0,games.indexOf(b))
 const a=which(prior,earlier)||prior.at(-1)
 const left=snaps(a,sf),right=snaps(b,sf),A=rates(left),B=rates(right)
 function open(id){
   go(id,'#rematches',{opp,sf,earlier:a.id,later:b.id,metric,miss,mode,held,cut,rank})
 }
 return <main className="rematch">
  <div className="remTitle"><h1>Rematches</h1>
   <select aria-label="Rematch offense" value={sf?'SF':'OPP'} onChange={e=>side(e.target.value==='SF')}>
    <option value="SF">49ers offense</option><option value="OPP">Against SF</option>
   </select>
   <div className="remTabs">{['Rates','Sequences','Run test'].map(label=>
    <button key={label} aria-pressed={mode===label} onClick={()=>show(label)}>{label}</button>)}</div>
  </div>
  {mode==='Run test'?<Holdout {...{tests,open,pick,cut,choose,rank,sort}} game={held||b.id}/>:<>
   <div className="remMeet">
    <select aria-label="Opponent to compare" value={opp} onChange={e=>{rival(e.target.value);from(null);to(null)}}>
      {[...rivals.keys()].map(k=><option key={k} value={k}>{titles[k]||k}</option>)}
    </select>
    <select aria-label="First meeting" value={a.id} onChange={e=>from(e.target.value)}>
     {prior.map(g=><option key={g.id} value={g.id}>{when(g)}</option>)}
    </select><ArrowRight size={16}/>
    <select aria-label="Later meeting" value={b.id} onChange={e=>{to(e.target.value);from(null)}}>
     {games.slice(1).map(g=><option key={g.id} value={g.id}>{when(g)}</option>)}
    </select>
    <span>{left.length} vs {right.length} qualifying snaps</span>
   </div>
   {mode==='Sequences'?<section className="remPatterns"><h2>Same start, next decision</h2>
    <p>Read across each row. Two snaps match on down, distance, run or dropback and yards gained. The next down and distance also match. Each row stays within a single drive. Logged timeouts can intervene. Repeats can occur in either game or across both.</p>
    <Repeated sets={repeats([...left,...right])} open={open}/>
    </section>:<div className="remBoard"><section>
      <div className="remLine labels"><span>Tendency</span><span>{when(a)}</span><span>{when(b)}</span><span>Change</span></div>
      {A.map((v,i)=><button key={v.label} className="remLine" aria-pressed={i===metric} onClick={()=>index(i)}>
        <span>{v.label}</span><Rate x={v}/><Rate x={B[i]}/><b>{v.n&&B[i].n?signed((B[i].rate-v.rate)*100)+' pp':'—'}</b>
      </button>)}
      <p>Changes are in percentage points. The ranges use 95% Wilson intervals for individual rates. Shared drives, different game situations and multiple comparisons limit interpretation.</p>
     </section>
     <section>
      <div className="remTitle"><h2>{A[metric].label}</h2><label><input type="checkbox" checked={miss} onChange={e=>filter(e.target.checked)}/> Counterexamples</label></div>
      <p>{A[metric].note}</p>
      {[A[metric],B[metric]].map((v,i)=><div key={i} className="remGroup">
        <h3>{when(i?b:a)} · {v.hits} of {v.n}</h3><p>{pct(v.rate)} · {band(v)}</p>
        <Snaps sample={v} open={open} miss={miss} showPrior={v.label.includes('after')}/>
      </div>)}
     </section>
    </div>}
  </>}
  <p>Excludes all flagged plays, including declined penalties. Disputed entries, non-scrimmage events and plays with missing distances are also excluded. Film availability does not affect inclusion. Charting by FTN Data via nflverse · CC BY-SA 4.0.</p>
 </main>
}
