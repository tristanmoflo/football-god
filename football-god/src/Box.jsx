import React,{useState,useRef,useLayoutEffect} from 'react'
import {ArrowUpRight,Download,ChevronLeft,ChevronRight} from 'lucide-react'
import {club,seasonWeek,label,downText,download} from './data'
import {groups,pairedLoss,splitBox} from './box'
import {fronts} from './boxData'
import {useReportHistory} from './reportHistory'
import './Box.css'

const pct=n=>n==null?'—':Math.round(n*100)+'%'
const num=n=>n==null?'—':n.toFixed(5)
const signed=n=>Math.abs(n)<.000005&&n!==0?(n>0?'+':'−')+'<.00001':(n>0?'+':'')+n.toFixed(5)
const order=['Largest effect','Chronological','Biggest misses']
const bands=['1–2','3–6','7–10','11+']
const def={down:'',band:'',formation:'',group:-1,game:'',sort:order[0],page:0}
const perPage=12
const gameName=r=>seasonWeek(r)+' · '+club(r.opp)
function Loss({test:t,game,select}){
 if(!t.n)return <section className="bxCard"><h2>Prediction test</h2><p>No graded snaps here. The first three games supply training data only.</p></section>
 const max=Math.max(.0001,...t.breakdown.map(v=>Math.abs(v.change)))
 return <section className="bxCard">
  <h2>Does the count help?</h2>
  <div className="bxErrors">
   <div><small>Without box</small><b>{num(t.base)}</b></div>
   <div><small>With box</small><b>{num(t.adjusted)}</b></div>
   <div><small>Games improved</small><b>{t.wins} / {t.breakdown.length}</b></div>
  </div>
  <p>On {t.n} graded snaps the box count {t.lift===0?'left prediction error unchanged':(t.lift>0?'lowered':'raised')+' prediction error by '+num(Math.abs(t.lift))}. Lower Brier scores are better.</p>
  {t.breakdown.length>1&&<p>{t.stable?'The direction holds when any one game is removed from scoring.':'Removing one game from scoring can erase or reverse the result.'}</p>}
  <div className="bxMatch bxHead"><span>Game</span><span>Snaps</span><div><span>Worse</span><span>Better</span></div><span>Benefit</span></div>
  {t.breakdown.map(({r,n,change})=><button key={r.game_id} className="bxMatch" onClick={()=>select(r.game_id)} aria-pressed={game===r.game_id}>
    <span>{gameName(r)}</span><span>{n}</span>
    <div><i className={change<0?'negative':''} style={{width:Math.abs(change)*50/max+'%'}}/></div>
    <span>{signed(change)}</span>
  </button>)}
  <p>Select a game to see its plays. Benefit is the original error minus the error with box count.</p>
 </section>
}

export default function Box({row,go,resume={}}){
 const [state,set]=useState({...def,year:String(row.season),unit:row.t==='SF'?'SF':'OPP',...resume})
 const {year,unit,down,band,formation,group,game,sort,page}=state
 const root=useRef()
 const season=fronts().filter(x=>String(x.r.season)===year&&x.unit===unit)
 const pool=season.filter(x=>(!down||+x.r.down===+down)&&(!band||x.band===band)&&(!formation||x.formation===formation))
 const slice=pool.filter(x=>group<0||x.group===group)
 const test=pairedLoss(slice)
 const filtered=slice.filter(x=>!game||x.r.game_id===game)
 const focus=filtered[0]?.r
 const maxPage=Math.max(0,Math.ceil(filtered.length/perPage)-1)
 const index=Math.min(maxPage,page)
 useReportHistory('#box',row,state)
 useLayoutEffect(()=>{if(page!==index)set(s=>({...s,page:index}))},[page,index])
 const ranked=filtered.slice()
 if(sort===order[0])ranked.sort((a,b)=>(b.lift==null?-1:Math.abs(b.lift))-(a.lift==null?-1:Math.abs(a.lift)))
 if(sort===order[2])ranked.sort((a,b)=>(b.lift==null?-1:Math.abs(b.y-b.adjusted))-(a.lift==null?-1:Math.abs(a.y-a.adjusted)))
 function update(diff){set({...state,page:0,game:'',...diff})}
 function select(id){
  update({game:game===id?'':id})
  if(innerWidth<970)root.current?.scrollIntoView({block:'start'})
 }
 function save(){
  const plays=ranked.map(({r,...v})=>({event:r.event,game:r.game_id,offense:club(r.t),down:+r.down,distance:+r.dist,result:r.k,...v}))
  download('box-'+year+'-'+unit+'.json',JSON.stringify({credit:'FTN Data via nflverse · CC BY-SA 4.0',filters:state,
    definitions:{y:'1 for designed run, 0 for dropback',base:'Run probability without box',adjusted:'Run probability with box',lift:'Reduction in squared error',n:'Earlier eligible plays',prior:'Earlier games'},
    plays},null,2),'application/json')
 }
 return <main className="boxStudy">
 <div className="bxTitle"><h1>Box count</h1>
   <select aria-label="Box season" value={year} onChange={e=>update({year:e.target.value})}><option>2026</option><option>2025</option></select>
   <select aria-label="Box offense" value={unit} onChange={e=>update({unit:e.target.value})}><option value="SF">49ers offense</option><option value="OPP">Against SF</option></select>
   <select aria-label="Box down" value={down} onChange={e=>update({down:e.target.value})}><option value="">All downs</option>{['1st','2nd','3rd','4th'].map((d,i)=><option value={i+1} key={d}>{d} down</option>)}</select>
   <select aria-label="Box distance" value={band} onChange={e=>update({band:e.target.value})}><option value="">Any distance</option>{bands.map(b=><option key={b} value={b}>{b} yards</option>)}</select>
   <select aria-label="QB alignment" value={formation} onChange={e=>update({formation:e.target.value})}><option value="">All alignments</option>{['Under center','Shotgun','Pistol'].map(f=><option key={f}>{f}</option>)}</select>
   <button className="link" onClick={()=>update(def)}>Reset filters</button>
 </div>
 <div className="bxGrid">
 <div>
  <section className="bxCard">
   <h2>Run rate by defenders in the box</h2>
   <p>{pool.length} of {season.length} tagged snaps · Select a count to narrow the prediction test and play list.</p>
   <div className="bxBar bxHead"><span>Box</span><span>Runs</span><span>Rate</span><div><span>0%</span><span>100%</span></div><span>95% range</span></div>
   {groups.map((name,i)=>{
    const {runs,n,rate,range}=splitBox(pool.filter(x=>x.group===i))
    return <button className="bxBar" key={name} disabled={!n} aria-pressed={i===group} onClick={()=>update({group:group===i?-1:i})}>
      <span>{name}</span><span>{runs} / {n}</span><b>{pct(rate)}</b>
      <div>{range&&<><i style={{left:range[0]*100+'%',width:(range[1]-range[0])*100+'%'}}/><em style={{left:rate*100+'%'}}/></>}</div>
      <span>{range?pct(range[0])+'–'+pct(range[1]):'—'}</span>
    </button>
   })}
   <p>Dots show observed run rates. The line gives the Wilson interval for each group. Game situation, formation and repeated snaps can affect these comparisons.</p>
   <details><summary>What the test measures</summary>
   <p>The box is the area near the line between and just outside the tackles. FTN charting supplies the count. The test uses recorded alignments at the snap. It cannot establish when a quarterback decided to change a play.</p>
   <p>Both models use the same snaps with an undisputed QB alignment and a recorded count of 1–11. Excludes flagged plays, missing distances and disputed events. Scrambles and sacks count as dropbacks. Charting by FTN Data via nflverse · CC BY-SA 4.0.</p>
   <p>Each game after the first three is scored using at least 20 eligible snaps from earlier games in this season, separately for SF and all opponents pooled. Both ridge logistic models use down, distance, field position, score, clock situation and QB alignment. One adds defenders minus six. The penalty is 3 per coefficient and 0.25 for the intercept.</p>
   <p>Filters narrow the results after fitting. The Brier score averages squared probability errors. Removing a game from scoring retains it in later training samples. This sensitivity check does not establish a general advantage.</p>
   </details>
  </section>
  <Loss test={test} game={game} select={select}/>
 </div>
 <section className="bxCard bxList" ref={root}>
  <div className="bxTitle"><h2>{game&&focus?gameName(focus):group>=0?groups[group]+' in the box':'All counts'} · {filtered.length}</h2>
   <button className="link" onClick={save} disabled={!filtered.length}><Download size={15}/>Export</button></div>
  <div className="bxTitle">
   <select value={sort} aria-label="Box play order" onChange={e=>update({sort:e.target.value,game})}>{order.map(k=><option key={k}>{k}</option>)}</select>
   {game&&<button className="link" onClick={()=>select(game)}>All games</button>}
  </div>
  <p>Run probability without and with the count. “Training” marks snaps before the first test.</p>
  <div className="bxRow bxHead"><span>Play</span><span>Box</span><span>Without</span><span>With</span><i/></div>
  {!filtered.length&&<p>No eligible plays. Clear a filter to widen the sample.</p>}
  {ranked.slice(index*perPage,index*perPage+perPage).map(({r,count,base,adjusted,formation})=>
   <button key={r.event} className="bxRow" onClick={()=>go(r.event,'#box',state)}>
    <span><small>{r.event} · Q{r.q} {r.clock} · {downText(r)} · {formation}</small>
     <b>{label(r)}</b></span><span>{count}</span>
    {base==null?<em>Training</em>:<><span>{pct(base)}</span><span>{pct(adjusted)}</span></>}<ArrowUpRight size={14}/>
   </button>)}
   {maxPage>0&&<div className="bxPager">
    <button aria-label="Earlier box plays" disabled={!index} onClick={()=>set({...state,page:index-1})}><ChevronLeft size={17}/></button>
    <span>{index+1} / {maxPage+1}</span>
    <button aria-label="Later box plays" disabled={index>=maxPage} onClick={()=>set({...state,page:index+1})}><ChevronRight size={17}/></button>
   </div>}
 </section>
 </div>
 </main>
}
