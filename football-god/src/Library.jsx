import StudyNote from './StudyNote.jsx'
import {rosterIdentity} from './sharedFilm'
import {carries} from './Rushing.jsx'
import {targets} from './TargetStudy.jsx'
import {runTotals} from './rushStudy'
import {targetTotals} from './targetStudy'
import {useReportHistory} from './reportHistory'
import {validSource} from './sources.js'
import {unitName} from './lineups'
import React,{useState,useMemo,useEffect,useRef,useLayoutEffect} from 'react'
import {ArrowUpRight,ChevronLeft,ChevronRight,Download,Files,Search,Users,ChevronDown,BookOpen} from 'lucide-react'
import {byID,rows,readTable,readFile,files,bytes,download,club,lineup,matches,seasonWeek,downText,result,gain} from './data'
const qty=n=>n.toLocaleString('en-US')
const searchBar=(s,set,what)=><label className="searchField"><Search size={15}/><input placeholder={what} value={s} onChange={e=>set(e.target.value)}/></label>
export const jump=(id,go)=><button className="jump" onClick={()=>go(id)} key={id}>{id} <ArrowUpRight size={13}/></button>
export function Link({href,children,className}){
 if(!validSource(href))return null
 return <a target="_blank" rel="noreferrer" className={className} href={href}>{children}<ArrowUpRight size={14}/></a>
}
// Route only exact archive names and study links. The original source
// stays accessible when a link label also identifies an indexed play.
const noteTokens=/(\[[^\]\n]+\]\([^\s()]+\)|https:\/\/[^\s;)]+|\b(?:W\d{2}|2025-(?:REG|POST)-\d{2})-\d{3}A?\b)/g
function Rich({text,go,open}){
 return text.split(noteTokens).map((part,i)=>{
  if(byID.has(part))return <React.Fragment key={i}>{jump(part,go)}</React.Fragment>
  const md=part.match(/^\[([^\]\n]+)\]\(([^\s()]+)\)$/)
  const href=md?md[2]:part
  if(md&&files.includes(href))return <button key={i} className="jump" onClick={()=>open(href)}>{md[1]} <BookOpen size={13}/></button>
  if(!validSource(href))return part
  const url=new URL(href)
  const caption=md?md[1]:url.hostname
  const local=url.origin==='https://football-god.vercel.app'&&url.pathname==='/'&&/^#(?:compare\/|rushing$)/.test(url.hash)
  const withID=md&&caption.split(noteTokens).some(s=>byID.has(s))
  const label=withID?'Source':caption
  return <React.Fragment key={i}>
   {withID&&<><Rich text={caption} go={go} open={open}/>{' '}</>}
   {local?<a href={url.hash} target="_blank" rel="noreferrer">{label}<ArrowUpRight size={14}/></a>:<Link href={href}>{label}</Link>}
  </React.Fragment>
 })
}
function SourceCell({text}){
 return text.split(' | ').map((part,i)=><React.Fragment key={i}>
  {i>0&&' · '}{validSource(part)?<Link href={part}>{new URL(part).hostname}</Link>:part}
 </React.Fragment>)
}
function Sheet({file,go,initial,reveal,open,rememberQuery}){
 const pane=useRef(null)
 useEffect(()=>{
  if(!reveal||innerWidth>900)return
  const frame=requestAnimationFrame(()=>pane.current?.scrollIntoView({block:'start'}))
  return ()=>cancelAnimationFrame(frame)
 },[file,reveal])
 const [q,search]=useState(initial||''),[pg,page]=useState(0)
 function latest(){
  const heading=Array.from(pane.current.querySelectorAll('.studyNote h4')).at(-1)
  if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});heading.scrollIntoView({block:'start'})}
 }
 useEffect(()=>{
  if(file!=='SF-Gameplan.md'||initial)return
  const frame=requestAnimationFrame(latest)
  return ()=>cancelAnimationFrame(frame)
 },[file,initial])
 const csv=file.endsWith('.csv')
 const data=useMemo(()=>csv?readTable(file):readFile(file),[file])
 const filtered=useMemo(()=>!csv?data.split('\n').filter(l=>l.toLowerCase().includes(q.toLowerCase())):!q?data:data.filter(r=>Object.values(r).join(' ').toLowerCase().includes(q.toLowerCase())),[data,q])
 const cols=csv?Object.keys(data[0]||{}):[]
 const total=csv?filtered.length:0
 const size=45
 return <section className="filePane" ref={pane}>
 <div className="libHead"><h2>{file}</h2><button className="basic" onClick={()=>download(file,readFile(file))}><Download size={15}/> Save file</button></div>
 <div className="fileControls">{searchBar(q,v=>{search(v);page(0);rememberQuery(file,v)},csv?'Filter rows':'Find a line')}
 {!q&&file==='SF-Gameplan.md'&&<button className="basic" onClick={latest}>Latest review</button>}
 {csv&&<><span>{qty(total)} rows</span>
 <button className="basic" title="Earlier rows" disabled={!pg} onClick={()=>page(pg-1)}><ChevronLeft size={15}/></button>
 <span>{pg+1}/{Math.max(1,Math.ceil(total/size))}</span>
 <button className="basic" title="More rows" disabled={(pg+1)*size>=total} onClick={()=>page(pg+1)}><ChevronRight size={15}/></button></>}</div>
 {file==='Formation-Cross-Season.csv'&&<p className="fine" style={{padding:'0 14px 10px'}}>This source table retains raw FTN alignment labels. Insights and pre-snap forecasts omit alignment when the play log and FTN disagree. Check Alignment-conflicts for the individual events.</p>}
 <div className="sheet" key={pg+'-'+q}>{csv?<table><thead><tr>{cols.map(c=><th key={c}>{c.replaceAll('_',' ')}</th>)}</tr></thead>
 <tbody>{filtered.slice(pg*size,pg*size+size).map((r,i)=><tr key={i}>{cols.map(c=><td key={c}>{byID.has(r[c])?jump(r[c],go):/^https:\/\//i.test(r[c])?<SourceCell text={r[c]}/>:r[c]||'—'}</td>)}</tr>)}</tbody></table>:file.endsWith('.json')?<pre>{filtered.join('\n').slice(0,25000)}{data.length>25000?'\n\nPreview limited to 25,000 characters. Save the file for complete JSON.':''}</pre>:<StudyNote lines={filtered} inline={text=><Rich text={text} go={go} open={open}/>}/>}
 {!filtered.length&&<p className="empty">No matches in this file.</p>}</div>
 </section>
}
export function Evidence({focus,go,openFile,rememberQuery}){
 const file=files.includes(focus?.file)?focus.file:'READ-FIRST.md'
 const [s,search]=useState('')
 const pinned=['SF-Gameplan.md','Film-queue.md']
 const list=[...pinned.filter(f=>files.includes(f)),...files.filter(f=>!pinned.includes(f))].filter(f=>f.toLowerCase().includes(s.toLowerCase()))
 const observed=rows.filter(r=>r.film==='Partial').length
 return <div className="library"><aside className="catalog"><div className="libHead"><h2>Evidence</h2><Files size={18}/></div>
 <p className="sub">{qty(rows.length)} events · {observed} partially viewed<br/>{files.length} files including project notes</p>
 <button className="basic wide" onClick={()=>download('SF-Charting.zip',bytes)}><Download size={14}/> Save chart archive</button>
 {searchBar(s,search,'Find a file')}
 <nav>{list.map(f=><button className={f===file?'current':''} key={f} onClick={()=>openFile(f)}>{f}</button>)}</nav>
 <span className="fine">FTN Data via nflverse · <Link href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</Link></span></aside>
 <Sheet key={file+'|'+(focus?.query||'')} file={file} go={go} rememberQuery={rememberQuery} open={f=>{search('');openFile(f)}} reveal={!!focus?.file||file!=='READ-FIRST.md'} initial={file===focus?.file?focus.query:''}/></div>
}
const directory=new Map()
const rosters=['Gamebook-Rosters.csv','2025/Gamebook-Rosters.csv'].flatMap(f=>readTable(f))
const identify=rosterIdentity(rosters)
for(const roster of rosters){
  const team=club(roster.team),name=roster.full_name||roster.ftn_name||roster.gamebook_name
  const identity=identify(roster)
  if(!directory.has(identity))directory.set(identity,{identity,name,team,roles:new Set(),entries:[],plays:[]})
  const p=directory.get(identity)
  p.entries.push(roster)
  if(roster.position)p.roles.add(roster.position)
}
const jerseys=new Map()
for(const p of directory.values()){
 for(const d of p.entries)jerseys.set([d.game_id,p.team,d.number].join('/'),p)
}
export const lookup=(r,team,n)=>jerseys.get([r.game_id,club(team),n].join('/'))
export function listedPlayer(r,v){
 const p=lookup(r,v.team,v.jersey)
 if(!p)return null
 if(v.gsis_id)return p.identity.endsWith('-'+v.gsis_id)?p:null
 return v.provider==='NFL Pro'&&p.name===v.full_name?p:null
}
for(const r of rows){
 const found=new Map()
 function add(team,n,note,src){
  const p=lookup(r,team,n)
  if(p&&!found.has(p))found.set(p,{r,n,note,src})
 }
 r.observations?.forEach(o=>add(o[0],o[1],o[3],'Film'))
 r.mentions?.forEach(o=>add(o[0],o[1],o[3].replaceAll('_',' ').replaceAll('|',' · '),'Record'))
 for(const player of lineup(r)){
  const p=listedPlayer(r,player)
  if(p)add(player.team,player.jersey,'Listed on '+unitName(r,player),player.provider)
 }
 for(const [p,obs] of found)p.plays.push(obs)
}
const players=[...directory.values()].sort((a,b)=>b.plays.length-a.plays.length||a.name.localeCompare(b.name))
// Use a roster identifier and club for both reports. A display name alone
// cannot disambiguate teammates or a player changing clubs.
function PlayerReports({person,year,report,children}){
 const id=person.entries[0]?.gsis_id
 const gsis=person.identity===person.team+'-'+id?id:null
 const player=person.team+':'+gsis
 const [runs,passes]=useMemo(()=>{
  const match=x=>x.id===player&&(!year||+x.r.season===+year)
  return gsis?[runTotals(carries().filter(match)),targetTotals(targets().filter(match))]:[{n:0},{n:0}]
 },[player,year,gsis])
 const filters={player,year,side:person.team==='SF'?'SF':'OPP'}
 if(!runs.n&&!passes.n&&!children)return null
 return <div className="personReports">
  {!!runs.n&&<button className="basic" onClick={()=>report('Run game',filters)}>Run game <span>{runs.n} {runs.n===1?'carry':'carries'} · {runs.yards} yd</span> <ArrowUpRight size={14}/></button>}
  {!!passes.n&&<button className="basic" onClick={()=>report('Targets',filters)}>Targets <span>{passes.catches}/{passes.n} caught · {passes.credit} yd</span> <ArrowUpRight size={14}/></button>}
  {children}
 </div>
}
export function Players({row,go,shared,hasShared,report,resume={}}){
 const [person,pick]=useState(()=>directory.get(resume.id)||lookup(row,...(row.observations?.[0]||row.mentions?.[0]||[]))||players[0])
 const [s,set]=useState(resume.s||''),[team,choose]=useState(resume.team||''),[filter,setFilter]=useState(resume.filter||''),[year,period]=useState(resume.year||'')
 const sheet=useRef(null),catalog=useRef(null),pane=useRef(null)
 const selection={id:person.identity,s,team,filter,year}
 const restoring=Object.entries(selection).every(([k,v])=>resume[k]===v)
 useReportHistory('#players',row,restoring?resume:selection)
 useLayoutEffect(()=>{
  if(resume.offset)sheet.current.scrollTop=resume.offset
  if(resume.catalog)catalog.current.scrollTop=resume.catalog
  if(resume.pane)pane.current.scrollTop=resume.pane
  function savePosition(){
   if(history.state?.route!=='#players')return
   const {filters}=history.state
   try{
    history.replaceState({...history.state,scroll:window.scrollY,workspace:document.querySelector('.workspace')?.scrollTop,
     filters:{...filters,offset:sheet.current.scrollTop,catalog:catalog.current.scrollTop,pane:pane.current.scrollTop}},'')
   }catch{ /* Filters remain usable if the browser throttles scroll updates. */ }
  }
  document.addEventListener('click',savePosition,true)
  return ()=>document.removeEventListener('click',savePosition,true)
 },[])
 function selectPlayer(p){
  pick(p);setFilter('');period('')
  pane.current.scrollTop=0
  if(innerWidth<900)pane.current.scrollIntoView({block:'start'})
 }
 const items=players.filter(p=>(!team||p.team===team)&&[p.name,...p.roles,p.team,...p.entries.map(d=>d.gamebook_name)].join(' ').toLowerCase().includes(s.toLowerCase()))
 const selected=person.plays.filter(p=>(!filter||p.src===filter)&&(!year||+p.r.season===+year))
 return <div className="library"><aside className="catalog"><div className="libHead"><h2>Players</h2><span>{items.length}</span></div>
 {searchBar(s,set,'Name or position')}
 <select aria-label="Team" value={team} onChange={e=>choose(e.target.value)}><option value="">All teams</option>{Array.from(new Set(players.map(p=>p.team))).sort().map(t=><option key={t}>{t}</option>)}</select>
 <nav ref={catalog}>{items.map(p=><button key={p.identity} className={p.identity===person.identity?'current':''} onClick={()=>selectPlayer(p)}><span>{p.name}</span><small>{p.team}</small></button>)}</nav>
 </aside><section className="filePane playerPane" ref={pane}>
 <div className="libHead"><h1>{person.name}</h1> <b>{person.team} · {[...person.roles].join(' / ')||'Roster'}</b></div>
 <div className="tally">{[['Roster listings',person.entries.length],['Linked plays',person.plays.length],['Film notes',person.plays.filter(p=>p.src==='Film').length]].map(([key,value])=><div key={key}><small>{key}</small><b>{qty(value)}</b></div>)}</div>
 <p className="sub">The strongest available source appears once for each play. Film observations take priority, followed by credited roles and reported participation from FTN or NFL Pro. A game roster alone cannot establish an appearance.</p>
 <PlayerReports person={person} year={year} report={report}>
  {hasShared(person.identity)&&<button className="basic" onClick={()=>shared(person.identity)}>Shared film <ArrowUpRight size={14}/></button>}
 </PlayerReports>
 <details><summary>Game-day rosters · {person.entries.length}</summary>{person.entries.map(e=><p key={e.game_id}><Link href={e.source}>{e.game_id} · #{e.number} · {e.listed}</Link> {e.offense_snaps&&'Offense '+e.offense_snaps+' / Defense '+e.defense_snaps+' / Special teams '+e.st_snaps}</p>)}</details>
 <div className="fileControls"><select aria-label="Source" value={filter} onChange={e=>setFilter(e.target.value)}><option value="">All evidence</option><option>Film</option><option>Record</option><option>FTN</option><option>NFL Pro</option></select>
 <select aria-label="Player season" value={year} onChange={e=>period(e.target.value)}><option value="">Both seasons</option><option>2026</option><option>2025</option></select><span>{selected.length} events</span></div>
 <div key={person.identity+filter+year} className="sheet" ref={sheet}>{!selected.length&&<p className="empty">No linked plays in this selection.</p>}
 {selected.map(({r,n,note,src})=><button className="personPlay" key={r.event} onClick={()=>go(r.event)}><span><b>{r.event}</b><small>Q{r.q} · {r.clock} · {club(r.opp)}</small></span><span>#{n} · {result(r)}<small>{src}</small></span><span>{note}</span><ArrowUpRight size={17}/></button>)}
 </div></section></div>
}
