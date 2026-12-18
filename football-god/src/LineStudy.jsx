import React,{useState,useMemo,useRef,useLayoutEffect} from 'react'
import {Download,ArrowUpRight,RotateCcw} from 'lucide-react'
import {club,downText,label,download} from './data'
import {lineDrops} from './lineData'
import {groupLines,linePeers,matchedLines,lineSensitivity,lineFilm} from './lineStudy.js'
import {useReportHistory} from './reportHistory'
import './lineStudy.css'

const start={team:'SF',year:'',rush:'',player:'',unit:'',other:'',filter:'All',side:'Both',cell:'',details:false,limit:40}
const clear={focus:null,film:'',filter:'All',side:'Both',cell:'',details:false,limit:40}
const count=(n,label)=>n+' '+label+(n===1?'':'s')
const pct=n=>n==null?'—':(100*n).toFixed(1)+'%'
const gap=n=>n==null?'—':(n>0?'+':'')+(100*n).toFixed(1)+' pp'
const unique=a=>[...new Set(a)].sort()
const surname=p=>p.full_name.replace(/ (?:Jr\.?|Sr\.?|II|III|IV)$/,'').split(' ').at(-1)
const shared=(g,p)=>g?.line.some(v=>v.gsis_id===p.gsis_id)
const different=(g,other)=>g.line.find(p=>!shared(other,p))
const situation=d=>[d.r.season,d.passer,d.r.down+['','st','nd','rd','th'][d.r.down]+' & '+d.band,d.rush+' rush',d.action?'Play action':'No play action'].join(' · ')
const method='Same team, season, passer, down, distance band (1–2, 3–6, 7–10, 11+), rush count and play action. Each group of plays receives the smaller of the two sample sizes as its weight. Only tagged plays with known inputs and at least one rusher qualify. Opponent, game state and assignments can differ.'
const filters={All:()=>true,Pressure:d=>d.pressure===true,Sacks:d=>d.taken,'3D':d=>d.r.frames?.length,'No tag':d=>d.pressure==null}
function Pick({title,value,change,children}){
 return <label>{title}<select aria-label={title} value={value} onChange={e=>change(e.target.value)}>{children}</select></label>
}
function FilmLinks({a,b,groups,match,q,update}){
 const options=useMemo(()=>linePeers(a,groups).map(peer=>({peer,clips:lineFilm(peer===b?match:matchedLines(a,peer))})).filter(o=>o.clips.length),[a,b,groups,match])
 if(!options.length)return null
 const current=options.find(o=>o.peer===b)
 if(!current){
  const next=options[0]
  return <div className="olFilm"><span>Unit A has matched film with another line.</span>
   <button className="basic" onClick={()=>update({...clear,other:next.peer.unit})}>Compare with {different(next.peer,a).full_name} · {count(next.clips.length,'pair')}</button></div>
 }
 const {clips}=current
 const key=({left,right})=>left.r.event+'/'+right.r.event
 const target=q.film||q.focus?.join('/')
 const clip=clips.find(v=>key(v)===target)||clips[0]
 const {left,right}=clip
 const desc=d=>d.r.event+' · '+(d.pressure?'Pressure':'Clean')+' · '+d.r.k
 function select(v){update({...clear,film:v})}
 return <div className="olFilm">
  <Pick title="Matched film" value={key(clip)} change={select}>
   {clips.map(c=><option key={key(c)} value={key(c)}>{desc(c.left)} vs {desc(c.right)}</option>)}
  </Pick>
  <a className="basic" href={'#compare/'+key(clip)+'/phase/0'}>Compare in 3D <ArrowUpRight size={15}/></a>
  <small>{situation(left)} · {count(clips.length,'pair')} available. A play may appear in several pairs.</small>
 </div>
}
function Unit({g,other,side}){
 const s=g.stats
 const order=[...g.line].sort((a,b)=>Number(shared(other,b))-Number(shared(other,a))||surname(a).localeCompare(surname(b)))
 return <article className={'olUnit ol'+side}>
  <div className="olHead"><span className="olBadge">{side}</span><strong>{other?different(g,other).full_name:g.team+' · '+g.line.length+' listed linemen'}</strong><small>{count(s.n,'drop')} · {g.games} {g.games===1?'game':'games'}</small></div>
  <div className="olFive">{order.map(p=><div key={p.gsis_id} className={other&&!shared(other,p)?'olDiff':''}><small>{p.full_name.split(' ')[0]}</small>{p.full_name.slice(p.full_name.indexOf(' ')+1)}</div>)}</div>
  <div className="olNums">
   <div>Pressure<strong>{pct(s.pressure)}</strong><small>{s.pressures} / {s.tags} tagged</small></div>
   <div>Sacks<strong>{pct(s.sackRate)}</strong><small>{s.sacks} / {count(s.n,'drop')}</small></div>
   <div>Net yd / drop<strong>{s.net?.toFixed(2)??'—'}</strong><small>{s.netN} measured</small></div>
   <div>Time to throw<strong>{s.seconds==null?'—':s.seconds.toFixed(2)+'s'}</strong><small>{count(s.clockN,'throw')}</small></div>
  </div>
 </article>
}
function exportLine(list,q,match,units){
 const plays=list.map(({d,side})=>({side,event:d.r.event,game:d.r.game_id,offense:d.team,passer:d.passer,down:d.r.down,distance:d.r.dist,rushers:d.rush,playAction:d.action,pressure:d.pressure,result:d.r.k,net:d.yards,seconds:d.throwTime,mapped:!!d.r.frames?.length,line:d.line}))
 const groups=units.map(g=>({id:g.unit,stats:g.stats,games:g.games}))
 const summary=match&&{weight:match.weight,counts:match.n,rates:match.rates,difference:match.delta,omitGame:match.sensitivity}
 download('O-line-'+q.team+'.json',JSON.stringify({method,filters:q,groups,summary,plays},null,2),'application/json')
}
export default function LineStudy({row,go,resume}){
 const [q,set]=useState({...start,...resume})
 useReportHistory('#line',row,q)
 const update=patch=>set(prev=>({...prev,...patch}))
 const reset=patch=>update({...clear,unit:'',other:'',...patch})
 const records=lineDrops()
 const {base,groups,people,tags}=useMemo(()=>{
  const base=records.filter(d=>d.team===q.team&&(!q.year||String(d.r.season)===q.year)&&(!q.rush||(q.rush==='?'?d.rush==null:d.rush!=null&&String(d.rush)===q.rush)))
  const groups=groupLines(base)
  const people=[...new Map(groups.flatMap(g=>g.line.map(p=>[p.gsis_id,p.full_name]))).entries()].sort((a,b)=>a[1].localeCompare(b[1]))
  return {base,groups,people,tags:groups.reduce((n,g)=>n+g.stats.tags,0)}
 },[q.team,q.year,q.rush])
 const choices=groups.filter(g=>!q.player||g.line.some(p=>p.gsis_id===q.player))
 const a=choices.find(g=>g.unit===q.unit)||choices[0],peers=linePeers(a,groups)
 const b=peers.find(g=>g.unit===q.other)||peers[0]
 const rail=useRef(null)
 useLayoutEffect(()=>{
  const list=rail.current
  const selected=list?.querySelector('[aria-pressed=true]')
  if(!selected)return
  const rect=selected.getBoundingClientRect(),box=list.getBoundingClientRect()
  if(rect.left<box.left||rect.right>box.right)list.scrollLeft+=rect.left-box.left-2
  if(rect.top<box.top||rect.bottom>box.bottom)list.scrollTop+=rect.top-box.top-2
 },[a])
 const match=useMemo(()=>b?{...matchedLines(a,b),sensitivity:lineSensitivity(a,b)}:null,[a,b])
 const show=match&&match.weight>0
 const units=[a,b].filter(Boolean)
 const plays=units.flatMap((g,i)=>{
  const side=i?'B':'A'
  if(q.side!=='Both'&&q.side!==side)return []
  const rows=q.cell==='all'?match?.cells.flatMap(c=>c.rows[i]):q.cell?match?.cells[+q.cell]?.rows[i]:g.rows
  return (rows||[]).filter(filters[q.filter]||filters.All).map(d=>({d,side}))
 }).sort((a,b)=>b.d.r.season-a.d.r.season||a.d.r.event.localeCompare(b.d.r.event))
 const linked=groups.reduce((n,g)=>n+g.stats.n,0)
 const pick=(key,value)=>reset({[key]:value,player:''})
 const refine=patch=>update({limit:40,...patch})
 return <section className="olPage">
  <div className="olTitle"><div><small>PASS PROTECTION / {q.team}</small><h2>Offensive line</h2></div>
   <div><b>{linked} / {base.length}</b> dropbacks linked<br/>{count(tags,'pressure tag')} · {base.length-linked} without a verified unit</div></div>
  <div className="olTools">
   <Pick title="Offense" value={q.team} change={v=>pick('team',v)}>{unique(records.map(d=>d.team)).map(t=><option key={t}>{t}</option>)}</Pick>
   <Pick title="Season" value={q.year} change={v=>pick('year',v)}><option value="">All seasons</option>{unique(records.map(d=>d.r.season)).reverse().map(y=><option key={y}>{y}</option>)}</Pick>
   <Pick title="Rushers" value={q.rush} change={v=>pick('rush',v)}><option value="">All counts</option>{unique(records.map(d=>d.rush).filter(v=>v!=null)).map(n=><option value={n} key={n}>{count(n,'rusher')}</option>)}<option value="?">Unknown</option></Pick>
   <Pick title="Player in A" value={q.player} change={v=>reset({player:v})}><option value="">All linemen</option>{people.map(([id,n])=><option key={id} value={id}>{n}</option>)}</Pick>
   <button onClick={()=>set(start)}><RotateCcw size={14}/> Reset</button>
  </div>
  {a?<div className="olGrid">
   <div className="olRail"><h3>Unit A <small>{choices.length} {choices.length===1?'unit':'units'}</small></h3>
   <div ref={rail} className="olChoices">{choices.map(g=><button key={g.unit} aria-pressed={a===g} onClick={()=>reset({unit:g.unit})}>
    <span>{g.line.map(surname).join(' · ')}</span><small>{count(g.stats.n,'drop')} · {pct(g.stats.pressure)} pressure</small>
   </button>)}</div></div>
   <div className="olMain">
    {b&&<div className="olPeer"><b>Four shared linemen</b><Pick title="Unit B" value={b.unit} change={v=>update({...clear,other:v})}>{peers.map(g=><option key={g.unit} value={g.unit}>{different(g,a).full_name} for {surname(different(a,g))} · {count(g.stats.n,'drop')}</option>)}</Pick></div>}
    <div className="olPair"><Unit g={a} other={b} side="A"/>{b&&<Unit g={b} other={a} side="B"/>}</div>
    {!b&&<p>{a.line.length===5?'No other five-man unit shares exactly four linemen in this sample.':'Comparison requires exactly five listed linemen. This group has '+a.line.length+'.'}</p>}
    <p>These are unit results. The participation list does not identify a blocker’s assignment or who allowed pressure. Names are sorted by surname, with the change highlighted.</p>
    {b&&<div className="olMatch">
     <h3>Pressure in similar situations</h3>
     {show?<><div className="olBars">{match.rates.map((rate,i)=><div className={i?'olB':'olA'} key={i}>
      <span className="olBadge">{i?'B':'A'}</span><span className="olTrack"><i style={{width:pct(rate)}}/></span><strong>{pct(rate)}</strong><small>{count(match.n[i],'play')}</small></div>)}</div>
     <div className="olDelta"><b>A − B &nbsp; {gap(match.delta)}</b><span>{count(match.cells.length,'shared situation')} · {count(match.weight,'weighted drop')} per unit</span></div>
     <p>Leaving one game out at a time{match.sensitivity.valid?' gives a gap of '+gap(match.sensitivity.lo)+' to '+gap(match.sensitivity.hi)+'.':' removes all matches.'} {match.sensitivity.valid} of {match.sensitivity.games} omissions retained matches. This range measures sensitivity to the games included.</p></>:<p>No shared situations with enough data for a comparison.</p>}
     <FilmLinks {...{a,b,groups,match,q,update}}/>
     <details open={q.details} onToggle={e=>{if(e.currentTarget.open!==q.details)update({details:e.currentTarget.open})}}><summary>How the comparison works</summary><p>{method} The gap is in percentage points (pp). Small samples can swing sharply.</p></details>
    </div>}
    <div className="olEvidence"><h3>Supporting plays <small>{plays.length} {plays.length===1?'play':'plays'}</small></h3>
     <button disabled={!plays.length} onClick={()=>exportLine(plays,q,match,units)}><Download size={15}/>Export JSON</button></div>
    <div className="olTools olRefine">
     {b&&<Pick title="Unit" value={q.side} change={v=>refine({side:v})}>{['Both','A','B'].map(v=><option key={v}>{v}</option>)}</Pick>}
     <Pick title="Show" value={q.filter} change={v=>refine({filter:v})}>{Object.keys(filters).map(v=><option key={v}>{v}</option>)}</Pick>
     {show&&<Pick title="Situation" value={q.cell} change={v=>refine({cell:v})}><option value="">All dropbacks</option><option value="all">All shared situations</option>{match.cells.map((c,i)=><option key={i} value={i}>{situation(c.rows[0][0])} · A {c.hits[0]}/{c.rows[0].length} · B {c.hits[1]}/{c.rows[1].length}</option>)}</Pick>}
    </div>
    {plays.slice(0,q.limit).map(({d,side})=><button key={d.r.event} className={'olPlay ol'+side} onClick={()=>go(d.r.event,'#line',q)}>
     <span className="olBadge">{side}</span><span><b>{d.r.event}</b> vs {q.team==='SF'?club(d.r.opp):'SF'} · Q{d.r.q} {d.r.clock}</span><span>{downText(d.r)} · {label(d.r)}</span>
     <small>{d.pressure==null?'No tag':d.pressure?'Pressure':'Clean'}{d.r.frames?.length?' · 3D':''}</small><ArrowUpRight size={16}/>
    </button>)}
    {!plays.length?<p>No dropbacks match these filters.</p>:plays.length>q.limit&&<button className="olMore" onClick={()=>update({limit:q.limit+40})}>Show more plays</button>}
   </div>
  </div>:<p>No verified units for this selection. Try another season, offense or rush count.</p>}
  <p>Sources include gamebooks, FTN participation and NFL Pro. A verified group requires 11 unique offensive players and at least five listed linemen whose IDs and jersey numbers match that game’s roster. Pressure uses explicit tags only. Net yards include sacks and scrambles. Throw time uses timed passes only.</p>
 </section>
}
