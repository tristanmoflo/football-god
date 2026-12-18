import React,{useState,useLayoutEffect,useMemo,useRef} from 'react'
import {ArrowUpRight,Download,ChevronRight,RotateCcw} from 'lucide-react'
import {rows,club,readTable,lineup,download,downText,label} from './data'
import {sharedFilm,selectShared} from './sharedFilm.js'
import {Link} from './Library.jsx'
import {timedSource} from './sources.js'
import {useReportHistory} from './reportHistory'
import './sharedFilm.css'

let cache
export function sharedPairs(){
 return cache??=sharedFilm(rows,[...readTable('Gamebook-Rosters.csv'),...readTable('2025/Gamebook-Rosters.csv')],lineup)
}
const route='#shared'
const start={search:'',team:'',phase:'',year:'',unit:'',player:'',pair:'',moment:'',offset:0,limit:70}
const momentID=m=>m.r.event+'/'+m.index
const names=p=>p.sf.name+' · '+p.opp.name
const when=m=>'Q'+m.r.q+' '+m.r.clock
const signed=x=>x>0?'+'+x:String(x)
const position=p=>signed(p[2])+' yd from line · '+p[3]+' yd from left'
const source=m=>timedSource(m.r.view_sources?.[m.angle],m.stamp)
const key=p=>club(p[0])+' #'+p[1]
function FrameMap({m}){
 const {a,b,r}=m,points=r.frames[m.index][3],goal=+r.dist||0
 const lo=Math.min(-6,...points.map(p=>p[2]-6)),hi=Math.max(9,Math.min(goal,25)+4,...points.map(p=>p[2]+6))
 const width=Math.max(59,hi-lo)
 const left=(lo+hi-width)/2
 const marks=Array.from({length:Math.ceil(width/5)},(_,i)=>(Math.floor(left/5)+1+i)*5)
 return <svg viewBox={[left,-2,width,57.33].join(' ')} role="img" aria-label={key(a.point)+' and '+key(b.point)+' at '+m.phase+'. Offense moves right.'}>
  <rect x={left} y="0" width={width} height="53.33" fill="#16342c"/>
  <g stroke="#c1dccd" strokeWidth=".15" opacity=".52">
   {marks.map(x=><path key={x} d={'M'+x+' 0v53.33'}/>)}
   {[.2,23.6,29.7,53.1].map(y=><path key={y} d={'M'+left+' '+y+'h'+width} strokeDasharray={y>1&&y<53?'.16 .84':''} strokeWidth=".66"/>)}
  </g>
  <path d="M0 0v53.33" stroke="#57b6fb" strokeWidth=".48"/>
  {goal>0&&<path d={'M'+goal+' 0v53.33'} stroke="#efc351" strokeWidth=".45"/>}
  {points.map((p,i)=><circle key={i} cx={p[2]} cy={p[3]} r=".84" fill={p[0]==='SF'?'#ff8b89':'#9dc5e5'} opacity=".65"/>)}
  <path d={'M'+a.point.slice(2).join(' ')+'L'+b.point.slice(2).join(' ')} stroke="#f8f8e6" strokeDasharray=".75 .6" strokeWidth=".31"/>
  {[a,b].map(({point:p,who},j)=>{
   const tone=j?'#71dffb':'#c3fc49'
   const delta=m.gap<5?(j?3.5:-3.5)*(b.point[2]<a.point[2]?-1:1):0
   return <g key={who.identity}>
    <title>{who.name+' · '+position(p)}</title>
    <circle cx={p[2]} cy={p[3]} r="4" fill={tone} fillOpacity=".14" stroke={tone} strokeWidth=".19" strokeDasharray=".8 .48"/>
    <path d={'M'+p[2]+' '+p[3]+'h'+delta} stroke={tone} strokeWidth=".32"/>
    <circle cx={p[2]} cy={p[3]} r=".8" fill={tone}/>
    <circle cx={p[2]+delta} cy={p[3]} r="2.16" fill={tone} stroke="#11221e" strokeWidth=".15"/>
    <text x={p[2]+delta} y={p[3]+.82} fontSize="2.46" fontFamily="monospace" fontWeight="bold" fill="#0b181b" textAnchor="middle">{p[1]}</text>
   </g>
  })}
 </svg>
}
function Detail({pair,m,select,open}){
 const events=useRef(null),phases=useRef(null)
 const {r,a,b,phase}=m
 useLayoutEffect(()=>{
   const el=events.current,active=el.querySelector('[aria-pressed=true]')
   if(!active)return
   const box=el.getBoundingClientRect(),at=active.getBoundingClientRect()
   if(at.top<box.top||at.bottom>box.bottom)el.scrollTop+=at.top-box.top-(el.clientHeight-at.height)/2
 },[r,pair.identity])
 function chooseEvent(v){
   select(v)
   const box=phases.current.getBoundingClientRect()
   if(box.top<100||box.bottom>innerHeight)phases.current.scrollIntoView({block:'center'})
 }
 const clock=r.frame_times?.[m.index]
 const peers=pair.moments.filter(v=>v.r.event===r.event)
 return <div className="sharedDetail">
  <div className="sharedTitle"><h2>{names(pair)}</h2>
   <button className="basic" onClick={()=>open(m)}>Open in 3D <ArrowUpRight size={14}/></button>
  </div>
  <div className="sharedStats">{[['Events',pair.events],['Shared moments',pair.n],['Games',pair.games],['Both listed',pair.listed]].map(([k,v])=><div key={k}><small>{k}</small><b>{v}</b></div>)}</div>
  <div className="sharedTitle"><h3>{r.event} · {when(m)} · SF {r.sf_before} – {club(r.opp)} {r.opp_before}</h3><span>{club(r.t)} at {r.spot} · {downText(r)}</span></div>
  <h2>{label(r)}</h2>
  <div ref={phases} className="sharedPhases">{peers.map(v=><button key={v.index} onClick={()=>select(v)} aria-pressed={v===m}>{v.phase} · {v.stamp}</button>)}</div>
  <div className="sharedSlice">
   <div className="sharedMap">
    <FrameMap m={m}/>
    <span>Offense → · Blue line of scrimmage{+r.dist>0?' · Gold target':''}</span>
   </div>
   <div className="sharedNotes">
    <h3>{phase}{clock!=null?' · '+signed(clock)+'s':''} · ~{Math.round(m.gap)} yd apart</h3>
    {[a,b].map(p=><article key={p.who.identity}>
     <b>{key(p.point)} · {p.who.name} {p.who.position}</b>
     <small>{position(p.point)}</small><p>{p.obs}</p>
    </article>)}
    <Link href={source(m)}>{m.angle} · {m.stamp}</Link>
   </div>
  </div>
  <p>Markers have about four yards of uncertainty each. The time can be off by a second. Overlapping circles cannot establish contact. The notes describe the play as a whole.</p>
  <h3>Shared moments by event</h3>
  <div ref={events} className="sharedEvents">{pair.moments.filter((v,i,t)=>!i||t[i-1].r.event!==v.r.event).map(v=>{
    const moments=pair.moments.filter(p=>p.r===v.r)
    return <button key={v.r.event} aria-pressed={v.r===r} onClick={()=>chooseEvent(v)}>
     <span>{v.r.event}<small>{when(v)} · {downText(v.r)}</small></span><b>{label(v.r)}</b>
     <span>{moments.length} shared<small>{v.listed?'Both listed':'Film only'}</small></span>
    </button>
  })}</div>
 </div>
}
function exportMoments(pair){
 const data=pair.moments.map(m=>({event:m.r.event,frame:m.index,phase:m.phase,angle:m.angle,media:m.stamp,source:source(m),
   secondsFromSnap:m.r.frame_times?.[m.index],players:[m.a,m.b].map(p=>({...p.who,number:p.point[1],depth:p.point[2],fromLeft:p.point[3],list:p.list||null,observation:p.obs}))}))
 download('shared-film.json',JSON.stringify({scope:'Same frame only. Approximate locations in yards, ±4 yards and ±1 second. No assignment implied.',data},null,2))
}
export default function SharedFilm({row,go,resume}){
 const pairs=sharedPairs()
 const [query,apply]=useState(()=>({...start,...resume}))
 const results=useRef(null)
 const filters=useMemo(()=>({
  team:[...new Set(pairs.map(p=>p.opp.team))].sort(),
  phase:[...new Set(pairs.flatMap(p=>p.moments.map(m=>m.phase)))].sort(),
  player:[...new Map(pairs.flatMap(p=>[p.sf,p.opp]).map(p=>[p.identity,p])).values()].sort((a,b)=>a.name.localeCompare(b.name))
 }),[pairs])
 const matches=useMemo(()=>selectShared(pairs,query),[pairs,query])
 const pair=matches.find(p=>p.identity===query.pair)||matches[0]
 const m=pair?.moments.find(v=>momentID(v)===query.moment)||pair?.moments[0]
 useLayoutEffect(()=>{results.current.scrollTop=query.offset||0},[query.offset])
 useReportHistory(route,row,query,results)
 function filter(delta){apply({...query,pair:'',moment:'',offset:0,limit:70,...delta});results.current.scrollTop=0}
 const change=(pair,m)=>apply({...query,pair:pair.identity,moment:m?momentID(m):'',offset:results.current.scrollTop})
 const open=m=>go(m.r.event,route,{...query,pair:pair.identity,moment:momentID(m),offset:results.current.scrollTop},m.index)
 return <main className="sharedReport">
  <div className="sharedTitle"><h1>Shared film</h1>
   <button className="basic" onClick={()=>filter(start)}><RotateCcw size={14}/> Reset</button>
   <button className="basic" onClick={()=>exportMoments(pair)} disabled={!pair}><Download size={14}/> Export pair</button>
  </div>
  <p>Find two opponents in the same frame. Their positions alone can’t tell us who covered or blocked whom. <strong>Both listed</strong> counts events where the lineup provider confirms both players.</p>
  <div className="sharedFilters">
   <label>Player<select value={query.player} onChange={e=>filter({player:e.target.value})}><option value="">All players</option>
    {filters.player.map(p=><option key={p.identity} value={p.identity}>{p.name} · {p.team}</option>)}
   </select></label>
   {Object.entries({year:['Season','2026','2025'],team:['Opponent',...filters.team],unit:['On offense','SF','OPP'],phase:['Moment',...filters.phase]}).map(([field,[name,...options]])=><label key={field}>{name}
    <select value={query[field]} onChange={e=>filter({[field]:e.target.value})}><option value="">All</option>
     {options.map(o=><option value={o} key={o}>{o==='OPP'?'Opponent':o}</option>)}
    </select>
   </label>)}
  </div>
  <div className="sharedGrid">
   <aside>
    <div className="sharedTitle"><h2>Player pairs</h2><b aria-live="polite">{matches.length.toLocaleString()}</b></div>
    <input type="search" aria-label="Search pairs" placeholder="Search name or position" value={query.search} onChange={e=>filter({search:e.target.value})}/>
    <div className="sharedList" ref={results}>{matches.slice(0,query.limit).map(p=>
     <button key={p.identity} aria-pressed={p===pair} onClick={()=>change(p)}>
      <span>{p.sf.name} <i>{[...new Set(p.moments.map(m=>m.a.who.position))].join(' / ')}</i><small>{p.opp.name} · {p.opp.team}</small></span>
      <span>{p.events} {p.events===1?'event':'events'}<small>{p.n} {p.n===1?'moment':'moments'}</small></span>
      <ChevronRight size={15}/>
     </button>)}
     {matches.length>query.limit&&<button onClick={()=>apply({...query,offset:results.current.scrollTop,limit:query.limit+70})}>More pairs</button>}
    </div>
   </aside>
   {pair?<Detail {...{pair,m,open}} select={v=>change(pair,v)}/>:<p>No shared moments for this selection. Clear a filter to widen the search.</p>}
  </div>
 </main>
}
