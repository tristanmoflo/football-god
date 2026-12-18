import React,{useState,useRef,useMemo,useLayoutEffect} from 'react'
import {ArrowUpRight,Download,ChevronRight,RotateCcw,Gamepad2} from 'lucide-react'
import {rows,readTable,download,label,club,downText} from './data'
import {collectShort,initial,splitShort,shortSpot} from './shortStudy.js'
import {useReportHistory} from './reportHistory'
import './ShortStudy.css'

const pct=n=>n==null?'—':Math.round(n*100)+'%'
const limits=v=>v.range?v.range.map(pct).join(' – '):'No sample'
const ordinal=down=>down==='3'?'3rd':'4th'
const route='#short-study'
function Select({name,field,choices,query,onChange,all}){
 return <label>{name}
  <select value={query[field]} onChange={e=>onChange({[field]:e.target.value})}>
   {all&&<option value="">{all}</option>}
   {choices.map(o=>{const [key,text]=Array.isArray(o)?o:[o,o];return <option value={key} key={key}>{text}</option>})}
  </select>
 </label>
}
function Meter({stats}){
 return <span className="ydTrack">
  {stats.n>0&&<><i style={{left:pct(stats.range[0]),right:pct(1-stats.range[1])}}/><b style={{left:pct(stats.rate)}}/></>}
 </span>
}
const snapshot=v=>({event:v.r.event,game:v.r.game_id,offense:v.r.t,quarter:v.r.q,clock:v.r.clock,
  down:v.down,yardsToGo:v.yards,spot:v.r.spot,call:v.call,formation:v.formation,box:v.box,
  motion:v.motion,hash:v.hash,converted:v.made,mapped:v.mapped})
export default function ShortStudy({row,resume,go}){
 const all=useMemo(()=>collectShort(rows,[...readTable('2025/Charting-2025.csv'),...readTable('Charting-2026.csv')]),[])
 const [query,apply]=useState(()=>({...initial,...resume}))
 const results=useRef(null)
 const {summary:v,matrix,calls,list}=useMemo(()=>splitShort(all,query),[all,query])
 useLayoutEffect(()=>{if(Number.isFinite(resume?.offset))results.current.scrollTop=resume.offset},[resume])
 useReportHistory(route,row,query,results)
 function rememberList(){
  const state={route,filters:{...query,offset:results.current.scrollTop},event:row.event,
   scroll:window.scrollY,workspace:document.querySelector('.workspace')?.scrollTop}
  if(location.hash===route)history.replaceState(state,'',route)
 }
 function change(fields){
  results.current.scrollTop=0
  apply({...query,offset:0,call:'',...fields})
 }
 const select={query,onChange:change}
 const choose=(down,yards)=>change({down,yards})
 const scope=query.down?ordinal(query.down)+' & '+query.yards:'All six situations'
 const exportRows=()=>download('short-yardage.json',JSON.stringify({filters:query,summary:v,
   definition:'Unflagged third and fourth downs with 1–3 yards to go, a recorded conversion result and valid game context. Scrambles and sacks count as dropbacks. Summary precedes list-only filters.',
   visible:list.map(snapshot)},null,2),'application/json')
 return <main className="yardsReport">
  <div className="ydTitle">
   <h1>Short yardage</h1>
   <button className="basic" onClick={()=>change(initial)}><RotateCcw size={14}/> Reset</button>
   <a className="shortLink" href="#short">Practice third &amp; short <ArrowUpRight size={14}/></a>
  </div>
  <div className="ydFilters">
   <Select {...select} field="unit" name="Offense" choices={['SF',['OPP','Opponents']]}/>
   <Select {...select} field="season" name="Season" all="Both" choices={['2026','2025']}/>
   <Select {...select} field="formation" name="Alignment" all="All looks" choices={['Under center','Pistol','Shotgun','Unknown']}/>
   <Select {...select} field="box" name="In the box" all="All counts" choices={[...new Set(all.map(v=>v.box))].sort((a,b)=>(+a||12)-(+b||12))}/>
   <Select {...select} field="motion" name="Motion" all="Either" choices={['Yes','No','Unknown']}/>
   <Select {...select} field="hash" name="Hash" all="Any" choices={['Left','Middle','Right','Unknown']}/>
  </div>
  <div className="ydGrid">
   <div>
    <section>
     <div className="ydHead"><h2>Conversion rate</h2><button className="link" onClick={()=>choose('','')}>All six</button></div>
     <div className="ydMatrix">{matrix.map(m=><button key={m.down+m.yards} disabled={!m.n}
      onClick={()=>choose(m.down,m.yards)} aria-pressed={m.down===query.down&&m.yards===query.yards}>
      <strong>{ordinal(m.down)} &amp; {m.yards}</strong><b>{pct(m.rate)}</b><span>{m.hits} / {m.n}</span>
      <i style={{width:pct(m.rate||0)}}/>
     </button>)}</div>
     <p>Pick a down and distance to see how each call fared. The six cells keep the filters above.</p>
    </section>
    <section className="ydTypes">
     <div className="ydHead"><h2>{scope}</h2><button className="link" onClick={()=>change({})}>All calls</button></div>
     {calls.map(c=><button key={c.name} aria-pressed={c.name===query.call} onClick={()=>change({call:c.name===query.call?'':c.name})}>
       <strong>{c.name}</strong><span>{c.hits} / {c.n}</span><b>{pct(c.rate)}</b>
       <Meter stats={c}/><small>{limits(c)}</small>
     </button>)}
     {!calls.length&&<p>No calls match these filters.</p>}
     <p>Dots show observed conversions. Bars show 95% Wilson intervals. Plays in the same game can be correlated. The groups faced different defenses and field positions.</p>
    </section>
   </div>
   <section>
    <div className="ydHead"><h2>{query.call||'All calls'} · {scope}</h2>
      <button className="basic" disabled={!list.length} onClick={exportRows} title="Export listed plays" aria-label="Export listed plays"><Download size={15}/></button>
    </div>
    <div className="ydNumbers">{[['Converted',v.hits+' / '+v.n],['Rate',pct(v.rate)],['Games',v.games],['Mapped',v.mapped]].map(([k,n])=><div key={k}><small>{k}</small><b>{n}</b></div>)}</div>
    <div className="ydToggle"><strong aria-live="polite">{list.length} listed</strong>
     {[['only3d','3D only'],['stopped','Stops only']].map(([key,title])=><label key={key}><input type="checkbox" checked={query[key]}
      onChange={e=>change({call:query.call,[key]:e.target.checked})}/>{title}</label>)}
    </div>
    <div className="ydList" ref={results}>
     {!list.length&&<p>No plays match. Clear a filter to widen the sample.</p>}
     {list.map(item=>{
       const {r}=item
       return <div key={r.event} className="ydEntry"><button onClick={()=>go(r.event,route,{...query,offset:results.current.scrollTop})}>
        <span><small>{r.event} · {club(r.t)} at {r.spot} · Q{r.q} {r.clock} {item.mapped?' · 3D':''}</small>
        <b>{label(r)}</b>
        <small>{downText(r)} · {item.call} · {item.formation} · Box {item.box}</small></span>
        <em className={item.made?'converted':''}>{item.made?'Converted':'Stopped'}</em><ChevronRight size={14}/>
       </button>
       {shortSpot(r)&&<a href={'#short/'+r.event} aria-label={'Practice '+r.event} title="Practice this down, distance and field position" onClick={rememberList}>
        <Gamepad2 size={17}/><span>Practice</span>
       </a>}
       </div>
     })}
    </div>
    <p>Practice loads the same spot, down and distance against six simulated defenses. Use Back to return to this list.</p>
    <p>List filters leave the rates above unchanged. Includes unflagged plays with a recorded conversion and complete game context. Dropbacks include scrambles and sacks. Motion, hash, box and play action come from FTN via nflverse. A missing tag stays unknown.</p>
   </section>
  </div>
 </main>
}
