import {useReportHistory} from './reportHistory'
import React,{useMemo,useState} from 'react'
import {ArrowUpRight, ChevronRight, Download, Focus} from 'lucide-react'
import {club,seasonWeek,downText,download,result} from './data'
import {pocketStats,dimensions,matchRush,gameSensitivity} from './pocket.js'
import './Pocket.css'

import {sources} from './dropbacks'
const fmt=(n,d=1)=>n==null?'—':n.toFixed(d)
const delta=n=>n==null?'—':(n>0?'+':'')+fmt(n,2)
const pct=n=>n==null?'—':Math.round(n*100)+'%'
const totals=(x,y)=>y?x+' / '+y:'—'
const count=n=>n.toLocaleString('en-US')
const query={rush:'Rushers',blitz:'Blitzers',action:'Play action',motion:'Motion',pressure:'Pressure',coverage:'Coverage'}
const views={all:'All results',passes:'Pass attempts',sacks:'Sacks',picks:'Interceptions',late:'3rd or 4th down',mapped:'3D available'}
const checks={all:()=>true,passes:x=>x.pass,sacks:x=>x.taken,picks:x=>x.r.k==='INT',late:x=>+x.r.down>=3,mapped:x=>x.r.frames?.length}
function Stat({name,value,note}){
 return <div><small>{name}</small><strong>{value}</strong><span>{note}</span></div>
}
function Snapshot({list}){
 const s=pocketStats(list)
 return <div className="pocketNumbers">
 <Stat name="Dropbacks" value={count(s.n)} note={new Set(list.map(x=>x.r.game_id)).size+' games'}/>
 <Stat name="Net yards / play" value={fmt(s.net,2)} note={count(s.netN)+' with yardage'}/>
 <Stat name="Completions" value={pct(s.completions)} note={totals(s.complete,s.attempts)+' passes'}/>
 <Stat name="Sacks" value={pct(s.sackRate)} note={totals(s.sacks,s.n)+' dropbacks'}/>
 <Stat name="Conversions" value={totals(s.conversions,s.tries)} note="3rd and 4th downs"/>
 <Stat name="Pressure rate" value={pct(s.pressure)} note={s.tags?totals(s.pressures,s.tags)+' tagged':'No pressure data'}/>
 <Stat name="Avg. time to throw" value={s.clockN?fmt(s.seconds,2)+' s':'—'} note={s.clockN?count(s.clockN)+' timed passes':'No timing data'}/>
 </div>
}
function Splits({list,axis,setAxis,index,select}){
 const def=dimensions[axis]
 const groups=def.labels.map((label,i)=>({label,i,...pocketStats(list.filter(x=>def.group(x)===i))}))
 const max=Math.max(1,...groups.map(g=>g.n))
 return <section className="pocketChart">
   <div className="pocketBar"><h2>Dropback splits</h2>
   <select aria-label="Split by" value={axis} onChange={e=>setAxis(e.target.value)}>
    {Object.entries(query).map(([v,name])=><option key={v} value={v}>{name}</option>)}
   </select></div>
   <div className="pocketSplit heading"><span>{def.name}</span><span>Plays</span><span>Net / play</span><span>Sacks</span><span>INT</span></div>
   {groups.filter(g=>g.n).map(g=><button key={g.i} className="pocketSplit" aria-pressed={g.i===index}
     onClick={()=>select(index===g.i?-1:g.i)}>
     <span>{g.label}</span><span><i style={{width:100*g.n/max+'%'}}/>{count(g.n)}</span>
     <b>{fmt(g.net,2)}</b><span>{g.sacks}</span><span>{g.interceptions}</span>
   </button>)}
   <p className="fine">{axis==='coverage'?'The coverage label comes from 2025 participation. A missing label cannot establish the call.':axis==='pressure'?'2025 participation carries pressure tags. 2026 has no equivalent field.':
   'FTN lists rushers and blitzers separately. A bigger rush does not establish that pressure arrived.'} Select a row to filter the numbers and plays.</p>
 </section>
}

function Matchup({list,select,pick,match,exact,setExact}){
 const {pairs,controls,possible,extra,baseline,diff,games}=match
 const range=useMemo(()=>gameSensitivity(list,exact),[list,exact])
 return <section className="rushEffect">
   <div className="pocketBar"><h2>Five or more vs four</h2><select value={exact?'exact':'band'} aria-label="Match distance" onChange={e=>setExact(e.target.value==='exact')}>
     <option value="band">Distance bands</option><option value="exact">Exact yards to go</option>
   </select></div>
   <p><strong>{delta(diff)}</strong> {pairs.length?'yd / dropback':'No overlapping situations'}</p>
   <div className="rushBars">{[['5+ rushers',extra,'extra',pairs.length],['Four · weighted',baseline,'four',controls.length]].map(([label,n,id,size])=>
     <button key={id} disabled={!size} aria-pressed={pick===id} onClick={()=>select(pick===id?'':id)}>
       <span>{label} · {size}</span><b>{fmt(n,2)}</b>
       <small><i style={{width:Math.abs(n)*100/Math.max(1,Math.abs(extra),Math.abs(baseline))+'%',background:n<0?'#fc8a86':undefined}}/></small>
     </button>)}
   </div>
   <p className="fine">{pairs.length} of {possible} extra-rusher plays matched across {games} games. {range&&'Leaving out one game at a time gives '+delta(range.min)+' to '+delta(range.max)+' yards. This range shows sensitivity to the games selected.'}</p>
   <details><summary>How the comparison works</summary>
     <p>Each play facing five or more needs at least two four-man rushes in the same season, on the same offense, with the same passer, down, field zone and {exact?'yards to go':'distance band'}. Each eligible play gets equal weight. Its reference is the mean of its four-man peers.</p>
     <p>The four-rusher count shows unique controls. Their weighted mean can differ from the simple average. {!exact&&'Distance bands are 1–2, 3–6, 7–10 and 11+ yards.'} Zones are the two endmost 20-yard areas and midfield. Coverage and game situation can still differ. The comparison uses all plays in the top filters and cannot establish cause.</p>
   </details>
 </section>
}

function Counterparts({x,group,go,expanded}){
 const peers=group.four||group.extra
 return <details className="pocketPeers" open={expanded}>
  <summary>{group.four?peers.length+' four-man matches · '+fmt(group.base,2)+' yd avg · '+delta(group.delta)+' yd difference':
    peers.length+' matches facing 5+ · '+fmt(100*group.weight,2)+'% of weighted average'}</summary>
  {peers.map(({r,yards,rush})=><div key={r.event}>
    <button onClick={()=>go(r.event)}><b>{r.event}</b> {club(r.opp)} · {downText(r)} at {r.spot} · {rush} rush · {result(r)} · {yards} yd <ArrowUpRight size={13}/></button>
    {x.r.frames&&r.frames&&<a href={'#compare/'+x.r.event+'/'+r.event+'/phase/0'} target="_blank" rel="noreferrer">Compare in 3D</a>}
  </div>)}
 </details>
}

export default function Pocket({row,go,openFile,resume}){
 const all=sources()
 const [season,year]=useState(['','2025','2026'].includes(resume?.season)?resume.season:String(row.season))
 const [side,unit]=useState(resume?.side==='OPP'?'OPP':'SF')
 const [down,phase]=useState(['1','2','3','4'].includes(resume?.down)?resume.down:'')
 const [axis,pivot]=useState(Object.keys(query).includes(resume?.axis)?resume.axis:'rush')
 const [index,select]=useState(Number.isInteger(resume?.index)&&dimensions[axis].labels[resume.index]?resume.index:-1)
 const [matched,peer]=useState(['extra','four'].includes(resume?.matched)?resume.matched:'')
 const [mode,filter]=useState(Object.keys(views).includes(resume?.mode)?resume.mode:'all')
 const [cap,more]=useState(Number.isInteger(resume?.cap)&&resume.cap>=18?Math.min(all.length,resume.cap):18)
 const base=useMemo(()=>all.filter(x=>x.side===side&&(!season||String(x.r.season)===season)),[season,side])
 const players=[...new Set(base.map(x=>x.passer))].sort()
 const [passer,player]=useState(players.includes(resume?.passer)?resume.passer:'')
 const list=useMemo(()=>base.filter(x=>(!down||+x.r.down===+down)&&(!passer||x.passer===passer)),[base,passer,down])
 const [exact,setExact]=useState(resume?.exact===true)
 const match=useMemo(()=>matchRush(list,exact),[list,exact])
 const change=(fn,v)=>{fn(v);select(-1);peer('');more(18);filter('all')}
 const def=dimensions[axis]
 useReportHistory('#rush',row,{season,side,down,passer,axis,index,matched,mode,cap,exact,expanded:resume?.expanded})
 const selected=matched==='extra'?match.pairs.map(p=>p.x):matched?match.controls:
   index<0?list:list.filter(x=>def.group(x)===index)
 const shown=selected.filter(checks[mode])
 const label=matched?(matched==='extra'?'Matched 5+':'Matched four · unweighted'):def.labels[index]||'All dropbacks'
 function inspect(id,expanded){
   go(id,'#rush',{season,side,down,passer,axis,index,matched,mode,cap,exact,expanded})
 }
 function exportSelection(){
   const samples=shown.map(x=>{
     const {r,...e}=x
     const ref=matched&&match.references.get(x)
     const comparison=ref?{
       weight:ref.weight??1/match.pairs.length,
       fourManAverage:ref.base,
       difference:ref.delta,
       counterparts:(ref.four||ref.extra).map(p=>({event:p.r.event,rushers:p.rush,yards:p.yards}))
     }:undefined
     return {event:r.event,team:r.t,opponent:r.opp,down:r.down,distance:r.dist,result:r.k,...e,comparison}
   })
   const matching=matched?{distance:exact?'exact':'band',extra:match.extra,weightedFour:match.baseline,
    difference:match.diff,weightScope:'All matched plays before filtering the log'}:undefined
   download('dropbacks.json',JSON.stringify({label,season,side,down,passer,mode,axis,matching,credit:'FTN Data via nflverse · CC BY-SA 4.0',samples},null,2),'application/json')
 }
 return <main className="pocket">
  <div className="pocketBar">
   <h1>Pass rush</h1>
   <select aria-label="Rush season" value={season} onChange={e=>{change(year,e.target.value);player('')}}><option value="">Both seasons</option><option>2026</option><option>2025</option></select>
   <select aria-label="Possession" value={side} onChange={e=>{change(unit,e.target.value);player('')}}><option value="SF">49ers offense</option><option value="OPP">Against SF</option></select>
   <select aria-label="Passer" value={passer} onChange={e=>change(player,e.target.value)}><option value="">All passers</option>{players.map(n=><option key={n}>{n}</option>)}</select>
   <select aria-label="Filter down" value={down} onChange={e=>change(phase,e.target.value)}><option value="">All downs</option>{[1,2,3,4].map(d=><option key={d} value={d}>{['','1st','2nd','3rd','4th'][d]} down</option>)}</select>
   <button className="basic" onClick={()=>{change(year,String(row.season));phase('');player('');unit('SF');pivot('rush');setExact(false)}}>Reset</button>
  </div>
  <div className="rushGrid">
   <Splits list={list} axis={axis} setAxis={v=>change(pivot,v)} index={index} select={v=>{change(peer,'');select(v)}}/>
   <Matchup list={list} match={match} exact={exact} setExact={v=>change(setExact,v)} pick={matched} select={v=>{change(select,-1);peer(v)}}/>
  </div>
  <div className="pocketBar"><h2>{label}</h2>
    {(matched||index!==-1)&&<button className="link" onClick={()=>change(peer,'')}>Clear selection</button>}
  </div>
  {matched==='four'&&<p className="fine">This summary counts each four-man rush once. The comparison above weights those plays to match the situations faced against five or more. Expand a play below to see its weight.</p>}
  {matched==='extra'&&<p className="fine">Expand any play below to inspect its four-man comparisons and yardage difference.</p>}
  <Snapshot list={selected}/>
  {season!=='2025'&&<p className="fine">Coverage, pressure and time to throw are available for 2025 only. Missing rush counts stay out of matched comparisons.</p>}
  <div className="pocketBar"><h2>Play log · {count(shown.length)}</h2>
    <select aria-label="Log results" value={mode} onChange={e=>{filter(e.target.value);more(18)}}>{Object.entries(views).map(([v,name])=><option key={v} value={v}>{name}</option>)}</select>
    <button className="basic" disabled={!shown.length} onClick={exportSelection}><Download size={14}/>Save selection</button>
  </div>
  {!shown.length&&<p>No plays match these filters.</p>}
  {shown.slice(0,cap).map(x=>{
   const r=x.r
   return <React.Fragment key={r.event}><button className="pocketPlay" onClick={()=>inspect(r.event)}>
   <span><b>{r.event}</b> {r.frames&&<Focus size={14}/>}<small>{seasonWeek(r)} · {club(r.opp)} · Q{r.q} {r.clock}</small></span>
   <span>{downText(r)}<small>{club(r.t)} at {r.spot}</small></span>
   <span>{x.passer}<small>{x.throwTime>0?fmt(x.throwTime,2)+' s to throw':x.action?'Play action':x.motion?'Motion':'—'}</small></span>
   <span>{x.rush==null?'No rush count':x.rush+' rush · '+(x.blitz??'—')+' blitz'}<small>{x.pressure==null?'No pressure tag':x.pressure?'Pressured':'No pressure'}{x.coverage?' · '+x.coverage:''}</small></span>
   <span>{result(r)}<small>{x.yards==null?'—':x.yards+' yd'}</small></span><ChevronRight size={15}/>
  </button>
  {matched&&<Counterparts x={x} group={match.references.get(x)} expanded={resume?.expanded===r.event} go={id=>inspect(id,r.event)}/>}
  </React.Fragment>})}
  {shown.length>cap&&<button className="link" onClick={()=>more(cap+30)}>Show {Math.min(30,shown.length-cap)} more</button>}
  <p className="fine">Regular season and postseason where available. Dropbacks include scrambles and sacks. Excludes flagged plays, disputed events and downs without a positive distance. Incompletions and interceptions count as zero yards. FTN Data via nflverse · CC BY-SA 4.0.</p>
  <div className="pocketBar">{['Charting-2026.csv','2025/Charting-2025.csv','2025/Participation.csv'].map(f=><button className="link" key={f} onClick={()=>openFile(f,'')}>{f}<ArrowUpRight size={13}/></button>)}</div>
 </main>
}
