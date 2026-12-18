import React,{useState,useMemo} from 'react'
import {ArrowUpRight,Download,RotateCcw,X,Boxes} from 'lucide-react'
import {club,downText,download,participation,readTable} from './data'
import {sources} from './dropbacks'
import {collectTargets,targetTotals} from './targetStudy'
import {useReportHistory} from './reportHistory'
import './targetStudy.css'

let data
export function targets(){
 const both=file=>readTable(file).concat(readTable('2025/'+file))
 return data??=collectTargets(sources(),both('Events.csv'),both('Gamebook-Rosters.csv'),participation)
}
const defaults={side:'SF',year:'',player:'',downs:'',distance:'',pressure:'',route:'',zone:'',sticks:'',show:'',limit:30}
const directions=['left','middle','right'],depths=['Behind LOS','0–9 yd','10–19 yd','20+ yd']
const pct=(x,n)=>n?Math.round(100*x/n)+'%':'—'
const fraction=(x,n)=>n?x+'/'+n:'—'
const signed=x=>x==null?'—':(x>0?'+':'')+x
const count=n=>n.toLocaleString('en-US')
const text=s=>s.replaceAll('_',' ').toLowerCase().replace(/^./,c=>c.toUpperCase())
const zoneOf=x=>x.direction?x.depth+'-'+x.direction:'?'
const zoneLabel=z=>z==='?'?'Side unknown':depths[z[0]]+' · '+text(z.slice(2))
const bySticks=x=>x.sticks?'past':'short'
const cut={map:x=>x.r.frames?.length,catch:x=>x.caught,conversion:x=>+x.r.down>=3&&x.r.converted,miss:x=>!x.caught,lateral:x=>x.lateral,int:x=>x.r.k==='INT'}
function Pick({title,value,choices,set,untagged=false}){
 return <label>{title}<select aria-label={title} disabled={untagged} value={value} onChange={e=>set(e.target.value)}>
  {untagged?<option value="">Untagged</option>:choices.map(([key,label])=><option key={key} value={key}>{label}</option>)}
 </select></label>
}
const inScope=({side,year})=>x=>(!side||side===x.side)&&(!year||+year===x.r.season)
function availableFilters(q){
 const pool=targets().filter(inScope(q))
 const {player,pressure,route}=q
 return {...q,player:player&&pool.some(x=>x.id===player)?player:'',
  pressure:pressure&&pool.some(x=>x.pressure!=null)&&pool.some(x=>pressure==='?'?x.pressure==null:x.pressure===(pressure==='yes'))?pressure:'',
  route:route&&pool.some(x=>x.route)&&pool.some(x=>route==='?'?!x.route:x.route===route)?route:''}
}
function rememberScroll(){
 history.replaceState({...history.state,scroll:window.scrollY,workspace:document.querySelector('.workspace')?.scrollTop},'')
}
function zoneSummary(list){
 const bins=new Map()
 for(const x of list){
  const key=zoneOf(x)
  if(!bins.has(key))bins.set(key,[])
  bins.get(key).push(x)
 }
 return new Map([...bins].map(([key,v])=>[key,targetTotals(v)]))
}
function TargetMap({list,active,choose}){
 const zones=zoneSummary(list)
 const max=Math.max(1,...Array.from(zones.values(),v=>v.n))
 const content=z=>{
  const t=zones.get(z)||targetTotals([])
  return <button key={z} style={{'--density':Math.sqrt(t.n/max)}} disabled={!t.n} aria-pressed={active===z}
   aria-label={zoneLabel(z)+', '+t.n+' targets, '+t.catches+' catches'} onClick={()=>choose(active===z?'':z)}>
   <b>{t.n||'–'}</b><span>{t.n?pct(t.catches,t.n)+' caught':'No targets'}</span>
  </button>
 }
 return <section className="tgField">
  <div className="tgHeading"><h3>Throw location</h3><span>Fewer <i/> More targets</span></div>
  <div className="tgGrid">
   <small>Air yards</small>{directions.map(d=><small key={d}>{d}</small>)}
   {[3,2,1,0].map(n=><React.Fragment key={n}><span className="tgYard">{depths[n]}</span>
    {directions.map(d=>content(n+'-'+d))}</React.Fragment>)}
  </div>
  <div className="tgCaption">Select a zone to inspect the throws. Brighter zones have more targets.
  {zones.has('?')&&<button className="link" aria-pressed={active==='?'} onClick={()=>choose(active==='?'?'':'?')}>Side unknown · {zones.get('?').n}</button>}</div>
 </section>
}
function ChainStudy({list,active,choose}){
 const late=list.filter(x=>+x.r.down>=3&&typeof x.r.converted==='boolean')
 const split=['short','past'].map(k=>targetTotals(late.filter(x=>bySticks(x)===k)))
 return <section className="tgChains">
  <div className="tgHeading"><h3>Moving the chains</h3><span>3rd &amp; 4th down</span></div>
  <div className="tgLine"><span>Throw depth</span><span>Caught</span><span>Converted</span></div>
  {split.map((t,i)=>{
   const key=i?'past':'short'
   return <button key={key} aria-pressed={key===active} onClick={()=>choose(active===key?'':key)} className="tgLine" disabled={!t.n}>
    <strong>{i?'At or beyond':'Short of line'}</strong>
    {['catches','conversions'].map(result=><span key={result}><b>{pct(t[result],t.n)}</b> {fraction(t[result],t.n)}
     <em><i style={{width:pct(t[result],t.n)}}/></em></span>)}
   </button>
  })}
  <p>{!late.length?'No late downs in this selection.':<>Select a row for its plays. Depth is measured against the line to gain. Other open receivers are unknown.</>}</p>
 </section>
}
function exportSelection(q,plays){
 const records=plays.map(x=>({event:x.r.event,game:x.r.game_id,offense:x.team,receiver:x.receiver,id:x.id,passer:x.passer,
  down:+x.r.down,distance:+x.r.dist,air:x.air,direction:x.direction||null,yac:x.yac,receivingYards:x.credit,teamGain:x.r.y,
  lateral:x.lateral,result:x.r.k,converted:x.r.converted??null,route:x.route||null,pressure:x.pressure,mapped:!!x.r.frames?.length}))
 download('Football-God-targets.json',JSON.stringify({selection:q,totals:targetTotals(plays),records},null,2),'application/json')
}
export default function TargetStudy({row,go,resume}){
 const [q,set]=useState(()=>availableFilters({...defaults,...resume}))
 useReportHistory('#targets',row,q)
 const update=patch=>set(s=>({...s,focus:null,limit:30,...patch}))
 const change=patch=>update({zone:'',sticks:'',show:'',...patch})
 const changeScope=patch=>set(availableFilters({...q,focus:null,limit:30,zone:'',sticks:'',...patch}))
 const pool=useMemo(()=>targets().filter(inScope(q)),[q.side,q.year])
 const people=new Map(),routes=new Set()
 for(const x of pool){
  people.set(x.id,x.team+' · '+x.receiver)
  if(x.route)routes.add(x.route)
 }
 const players=[...people].sort((a,b)=>a[1].localeCompare(b[1]))
 const filtered=pool.filter(x=>(!q.player||x.id===q.player)&&(!q.downs||(q.downs==='late'?+x.r.down>=3:+x.r.down<=2))&&
  (!q.distance||x.band===q.distance)&&(!q.pressure||(q.pressure==='?'?x.pressure==null:x.pressure===(q.pressure==='yes')))&&
  (!q.route||(q.route==='?'?!x.route:x.route===q.route)))
 const area=filtered.filter(x=>!q.zone||q.zone===zoneOf(x))
 const group=area.filter(x=>!q.sticks||(+x.r.down>=3&&bySticks(x)===q.sticks))
 const plays=group.filter(x=>!q.show||cut[q.show]?.(x)).sort((a,b)=>
  Number(!!q.focus?.includes(b.r.event))-Number(!!q.focus?.includes(a.r.event))||Number(!!b.r.frames?.length)-Number(!!a.r.frames?.length))
 const t=targetTotals(group)
 const visible=group.filter(x=>x.r.frames?.length).length
 const passes=sources().filter(inScope(q)).filter(x=>x.pass).length
 const yacs=group.filter(x=>x.yac!=null).length
 const marks=[[count(t.n),'Targets'],[pct(t.catches,t.n),count(t.catches)+' caught'],[t.n?(t.air/t.n).toFixed(1):'—','Avg. depth'],[yacs?(t.yac/yacs).toFixed(1):'—','YAC / catch'],[count(t.int),'Intercepted'],[count(visible),'Mapped plays']]
 const comparison=plays.filter(x=>x.r.frames?.length).slice(0,2)
 return <main className="tgPage">
  <div className="tgTitle"><div><small>PASSING GAME &nbsp; / &nbsp; {q.side==='SF'?'SAN FRANCISCO':q.side?'OPPONENTS':'BOTH OFFENSES'}</small><h2>Receiving targets</h2></div>
   <button className="basic" onClick={()=>set(defaults)}><RotateCcw size={14}/>Reset</button></div>
  <div className="tgTools">
   <Pick title="Offense" value={q.side} set={side=>changeScope({side})} choices={[[ 'SF','San Francisco'],['OPP','Opponents'],['','Both sides']]}/>
   <Pick title="Season" value={q.year} set={year=>changeScope({year})} choices={[[ '','All years'],['2026','2026'],['2025','2025']]}/>
   <Pick title="Receiver" value={q.player} set={player=>change({player})} choices={[[ '','All receivers'],...players]}/>
   <Pick title="Down" value={q.downs} set={downs=>change({downs})} choices={[[ '','All downs'],['early','1st or 2nd'],['late','3rd or 4th']]}/>
   <Pick title="To gain" value={q.distance} set={distance=>change({distance})} choices={[[ '','Any distance'],...['1–2','3–6','7–10','11+'].map(v=>[v,v+' yd'])]}/>
   <Pick title="Pressure" untagged={!pool.some(x=>x.pressure!=null)} value={q.pressure} set={pressure=>change({pressure})} choices={[[ '','All plays'],['yes','Pressured'],['no','No pressure'],['?','Untagged']]}/>
   <Pick title="Route" untagged={!routes.size} value={q.route} set={route=>change({route})} choices={[[ '','All routes'],...[...routes].sort().map(v=>[v,text(v)]),['?','Untagged']]}/>
  </div>
  <div className="tgStats" aria-live="polite">{marks.map(([v,k])=><div key={k}><strong>{v}</strong><small>{k}</small></div>)}</div>
  <div className="tgPanels">
   <TargetMap list={filtered} active={q.zone} choose={zone=>change({zone})}/>
   <ChainStudy list={area} active={q.sticks} choose={sticks=>update({sticks,show:''})}/>
  </div>
  <div className="tgHeading tgEvidence"><h3>Supporting plays <small>{count(plays.length)}</small></h3>
   {q.zone&&<button className="basic" onClick={()=>change({})}>{zoneLabel(q.zone)} <X size={14}/></button>}
   {q.sticks&&<button className="basic" onClick={()=>update({sticks:''})}>{q.sticks==='short'?'Short':'At or beyond'} · 3rd &amp; 4th <X size={14}/></button>}
   <Pick title="Show" value={q.show} set={show=>update({show})} choices={[[ '','All outcomes'],['map','3D only'],['catch','Caught'],['miss','Not caught'],['conversion','Converted on 3rd or 4th'],['int','Intercepted'],['lateral','Lateral']]}/>
   {comparison.length===2&&<a className="basic" onClick={rememberScroll} href={'#compare/'+comparison.map(x=>x.r.event).join('/')+'/phase/0'}><Boxes size={15}/>Compare first two maps</a>}
   <button className="basic" disabled={!plays.length} onClick={()=>exportSelection(q,plays)}><Download size={15}/>Export JSON</button>
  </div>
  <div className="tgPlays">
   <div className="tgPlay"><span>Play</span><span>Receiver</span><span>Situation</span><span>Air</span><span>YAC</span><span>Result</span><span>Film</span></div>
   {plays.slice(0,q.limit).map(x=><button key={x.r.event} className="tgPlay" onClick={()=>go(x.r.event,'#targets',q)}>
    <span>{x.r.event}<small>vs {x.team==='SF'?club(x.r.opp):'SF'} · Q{x.r.q} {x.r.clock}</small></span>
    <span>{x.receiver}<small>{x.team} · {x.route?text(x.route):'Route untagged'}</small></span>
    <span>{downText(x.r)}<small>{x.r.spot} · {x.direction||'Side unknown'}</small></span>
    <span><i>Air </i>{signed(x.air)}</span><span><i>YAC </i>{signed(x.yac)}</span>
    <span>{x.caught?'Catch · '+signed(x.credit):x.r.k}<small>{x.lateral?'Lateral · '+signed(x.r.y)+' team':x.r.converted?'Converted':x.pressure==null?'Pressure untagged':x.pressure?'Pressured':'No pressure'}</small></span>
    <span>{x.r.frames?.length?'3D':x.r.film==='Partial'?'Notes':'Log'}<ArrowUpRight size={14}/></span>
   </button>)}
   {!plays.length?<p>No throws match these filters. <button className="link" onClick={()=>set(defaults)}>Reset filters</button></p>:plays.length>q.limit&&<button className="basic" onClick={()=>set({...q,limit:q.limit+30})}>Show more plays</button>}
  </div>
  <p>{count(pool.length)} of {count(passes)} unflagged pass attempts for this offense and season have a named target and measured depth. The source records left, middle or right. Air yards include missed throws. YAC and receiving yards belong to the initial receiver. Route and pressure data cover 2025 only.</p>
 </main>
}
