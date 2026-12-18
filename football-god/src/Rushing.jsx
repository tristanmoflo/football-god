import React,{useMemo,useState} from 'react'
import {ArrowUpRight,Boxes,Download,Gamepad2,RotateCcw,X} from 'lucide-react'
import {rows,club,downText,download,participation,readTable,startAt} from './data'
import {compareEdges,collectRuns,runTotals} from './rushStudy'
import {useReportHistory} from './reportHistory'
import './targetStudy.css'
import './rushing.css'

let data
export function carries(){
 const both=file=>readTable(file).concat(readTable('2025/'+file))
 return data??=collectRuns(rows,both('Events.csv'),both('Gamebook-Rosters.csv'),
  readTable('Charting-2026.csv').concat(readTable('2025/Charting-2025.csv')),participation)
}
// Practice imports only the situation. The simulation makes its own play call.
export function runTrial(event){
 const x=carries().find(x=>x.r.event===event)
 if(!x)return null
 const {r,gap}=x,spot=startAt(r)
 if(!(spot>0&&spot<100))return null
 const concept=gap==='LE'||gap==='LT'?9:gap==='RE'?8:gap==='RT'?11:3
 return {spot,down:+r.down,distance:+r.dist,seed:2,scheme:2,concept,runEvent:event}
}
const lanes={LE:'Left end',LT:'Left tackle',LG:'Left guard',M:'Middle',RG:'Right guard',RT:'Right tackle',RE:'Right end'}
const defaults={side:'SF',year:'',player:'',down:'',yardage:'',box:'',look:'',gap:'',show:'',limit:30}
const count=n=>n.toLocaleString('en-US')
const rate=n=>n==null?'—':(100*n).toFixed(1)+'%'
const ypc=t=>t.n?(t.yards/t.n).toFixed(1):'—'
const hasMap=x=>!!x.r.frames?.length
const cuts={map:hasMap,first:x=>x.first,td:x=>x.td,late:x=>+x.r.down>=3&&x.r.converted,loss:x=>x.yards<=0,big:x=>x.yards>=10,fumble:x=>x.fumble,lost:x=>x.lost}
const band=d=>d<=2?'1–2':d<=6?'3–6':d<=10?'7–10':'11+'
const looks={motion:x=>x.motion,still:x=>x.motion===false,sneak:x=>x.sneak,other:x=>x.sneak===false}
function Pick({title,value,choices,set}){
 return <label>{title}<select aria-label={title} value={value} onChange={e=>set(e.target.value)}>
  {choices.map(([key,label])=><option key={key} value={key}>{label}</option>)}
 </select></label>
}
function remember(){
 history.replaceState({...history.state,scroll:window.scrollY,workspace:document.querySelector('.workspace')?.scrollTop},'')
}
function RunMap({list,active,choose}){
 const bins=Object.keys(lanes).map(k=>[k,runTotals(list.filter(x=>x.gap===k))])
 const max=Math.max(1,...bins.map(([,t])=>t.n))
 const missing=list.filter(x=>!x.gap).length
 const toggle=k=>choose(k===active?'':k)
 return <section className="rgMap">
  <div className="tgHeading"><h3>Run direction</h3><span>Carries · yards per carry</span></div>
  <div className="rgTurf">
   <div className="rgBins">{bins.map(([k,t])=><button key={k} type="button" disabled={!t.n} aria-pressed={active===k}
    style={{'--density':Math.sqrt(t.n/max)}} onClick={()=>toggle(k)} title={lanes[k]}
    aria-label={lanes[k]+', '+t.n+' carries, '+ypc(t)+' yards per carry'}>
    <small>{k}</small><b>{t.n||'–'}</b><span>{ypc(t)}</span></button>)}</div>
   <svg viewBox="0 0 700 150" preserveAspectRatio="none" aria-hidden="true">
    <g stroke="#c6ffca29">{[58,107].map(y=><path key={y} d={'M0 '+y+'h700'}/>)}
     {[93,607].map(x=><path key={x} strokeWidth="9" strokeDasharray="1 9" d={'M'+x+' 0v150'}/>)}</g>
    {bins.map(([k,t],i)=>{
     const x=50+100*i,lit=!active||active===k
     return t.n?<g key={k} fill={lit?'#c3fc4a':'#76917c'} opacity={lit ? .56+.44*t.n/max : .38}>
      <path d={'M350 131 C350 94 '+x+' 92 '+x+' 13'} fill="none" stroke="currentColor"
       color={lit?'#c3fc4a':'#76917c'} strokeWidth={2+7*t.n/max}/>
      <path d={'M'+x+' 3l-10 15h20z'}/></g>:null
    })}
    {[200,275,350,425,500].map(x=><rect key={x} x={x-16} y="44" width="32" height="27" rx="8" fill="#e1e9e9" stroke="#09201b" strokeWidth="4"/>)}
    <circle cx="350" cy="128" r="15" fill="#c3fc4a" stroke="#142016" strokeWidth="4"/>
   </svg>
  </div>
  <div className="tgCaption">Offense faces up. E = end, T = tackle, G = guard, M = middle. Gamebook directions are schematic.
   {!!missing&&<button className="link" aria-pressed={active==='?'} onClick={()=>toggle('?')}>{missing} unknown</button>}</div>
 </section>
}
function Matches({m,narrowed}){
 const {edge,inside,groups,matched}=m
 const pair=useMemo(()=>{
  let fallback
  for(const group of matched){
   const inside=group.inside.filter(hasMap)
   if(!inside.length)continue
   for(const a of group.edge.filter(hasMap)){
    const b=inside.find(x=>x.r.game_id===a.r.game_id)
    if(b)return [a,b]
    fallback??=[a,inside[0]]
   }
  }
  return fallback
 },[matched])
 return <section className="rgMatch">
  <div className="tgHeading"><h3>Outside vs. inside</h3><span>{groups} matched groups</span></div>
  {narrowed&&<p className="rgScope">Includes all directions and outcomes for the filters above.</p>}
  {groups?<div className="rgTable">
   <span>Weighted results</span><strong>End</strong><strong>Guard + middle</strong>
   {[['Carries',edge.n,inside.n],['Yards / carry',edge.ypc.toFixed(2),inside.ypc.toFixed(2)],
     ['First downs',rate(edge.firstRate),rate(inside.firstRate)],['No gain or loss',rate(edge.stuffedRate),rate(inside.stuffedRate)]]
    .map(([k,a,b])=><React.Fragment key={k}><span>{k}</span><b>{a}</b><b>{b}</b></React.Fragment>)}
  </div>:<p>No comparable runs in this selection. Try widening the filters.</p>}
  {pair&&<a href={'#compare/'+pair.map(x=>x.r.event).join('/')+'/phase/0'} className="basic" onClick={remember}><Boxes size={14}/>Compare {pair[0].runner} runs</a>}
  <details><summary>How the comparison works</summary>
   <p>Same season, team, runner, down, distance band, defenders in the box and territory (own side, opponent side outside the 20, or red zone). Each group’s weight equals its smaller carry count. Counts above are unweighted.</p>
   <p>All lanes in the current filters, before selecting direction or outcome. Excludes tackles, sneaks, midfield and missing tags. This cannot tell us which call would have worked better.</p>
  </details>
 </section>
}
function save(q,list){
 const records=list.map(({r,...x})=>({...x,event:r.event,season:r.season,down:r.down,distance:r.dist,spot:r.spot,converted:r.converted??null,mapped:hasMap({r})}))
 download('Football-God-runs.json',JSON.stringify({selection:q,totals:runTotals(list),records},null,2),'application/json')
}
export default function Rushing({row,go,resume,practice}){
 const [q,set]=useState(()=>({...defaults,...resume}))
 useReportHistory('#rushing',row,q)
 const update=patch=>set(s=>({...s,focus:null,limit:30,...patch}))
 const change=patch=>update({gap:'',show:'',...patch})
 const pool=useMemo(()=>carries().filter(x=>(!q.side||x.side===q.side)&&(!q.year||+x.r.season===+q.year)),[q.side,q.year])
 const players=[...new Map(pool.map(x=>[x.id,x.team+' · '+x.runner]))].sort((a,b)=>a[1].localeCompare(b[1]))
 const filtered=useMemo(()=>pool.filter(x=>(!q.player||x.id===q.player)&&(!q.down||+x.r.down===+q.down)&&
  (!q.yardage||band(+x.r.dist)===q.yardage)&&(!q.box||String(x.box??'?')===q.box)&&
  (!q.look||(looks[q.look]?looks[q.look](x):x.formation===q.look))),[pool,q.player,q.down,q.yardage,q.box,q.look])
 const m=useMemo(()=>compareEdges(filtered),[filtered])
 const list=filtered.filter(x=>(!q.gap||q.gap===(x.gap||'?'))&&(!q.show||cuts[q.show](x))).sort((a,b)=>hasMap(b)-hasMap(a))
 const t=runTotals(list)
 const metrics=[[count(t.n),'Carries'],[count(t.yards),'Rush yards'],[ypc(t),'Yards / carry'],[t.first+' / '+t.td,'First downs / TD'],[t.late?t.conversions+'/'+t.late:'—','3rd & 4th converted'],[t.explosive+' / '+t.stuffed,'10+ yd / ≤0 yd']]
 return <main className="tgPage rgPage">
  <div className="tgTitle"><div><small>RUN GAME &nbsp; / &nbsp; {q.side==='SF'?'SAN FRANCISCO':q.side?'OPPONENTS':'BOTH OFFENSES'}</small><h2>Rushing lanes</h2></div>
   <button className="basic" onClick={()=>set(defaults)}><RotateCcw size={14}/>Reset</button></div>
  <div className="tgTools">
   <Pick title="Offense" value={q.side} set={side=>change({side,player:''})} choices={[[ 'SF','San Francisco'],['OPP','Opponents'],['','Both sides']]}/>
   <Pick title="Season" value={q.year} set={year=>change({year,player:''})} choices={[[ '','All years'],['2026','2026'],['2025','2025']]}/>
   <Pick title="Runner" value={q.player} set={player=>change({player})} choices={[[ '','All runners'],...players]}/>
   <Pick title="Down" value={q.down} set={down=>change({down})} choices={[[ '','All downs'],['1','First'],['2','Second'],['3','Third'],['4','Fourth']]}/>
   <Pick title="To gain" value={q.yardage} set={yardage=>change({yardage})} choices={[[ '','Any distance'],...['1–2','3–6','7–10','11+'].map(v=>[v,v+' yd'])]}/>
   <Pick title="Box count" value={q.box} set={box=>change({box})} choices={[[ '','All boxes'],...[...new Set(carries().map(x=>x.box).filter(Boolean))].sort((a,b)=>a-b).map(n=>[n,n+' in box']),['?','Untagged']]}/>
   <Pick title="Pre-snap / type" value={q.look} set={look=>change({look})} choices={[[ '','All runs'],['motion','Motion'],['still','No motion'],['sneak','Sneak'],['other','Non-sneak'],...['Under center','Shotgun','Pistol'].map(k=>[k,k])]}/>
  </div>
  <div className="tgStats" aria-live="polite">{metrics.map(([v,k])=><div key={k}><strong>{v}</strong><small>{k}</small></div>)}</div>
  <div className="tgPanels">
   <RunMap list={filtered} active={q.gap} choose={gap=>change({gap})}/>
   <Matches m={m} narrowed={!!(q.gap||q.show)}/>
  </div>
  <div className="tgHeading tgEvidence"><h3>Supporting runs <small>{count(list.length)}</small></h3>
   {q.gap&&<button className="basic" onClick={()=>update({gap:''})}>{lanes[q.gap]||'Unknown'} <X size={14}/></button>}
   <Pick title="Show" value={q.show} set={show=>update({show})} choices={[[ '','All outcomes'],['map','3D only'],['first','First downs'],['td','Rushing TD'],['late','Converted on 3rd or 4th'],['loss','No gain or loss'],['big','10+ yards'],['fumble','Fumbles'],['lost','Fumbles lost']]}/>
   <a className="basic" href="#cutback" onClick={remember}><Gamepad2 size={16}/>Read blocks</a>
   <a className="basic" href="#decisions/finish" onClick={remember}><Gamepad2 size={16}/>Cut vs. burst</a>
   <button className="basic" disabled={!list.length} onClick={()=>save(q,list)}><Download size={15}/>Export JSON</button>
  </div>
  <p>{list.filter(hasMap).length} mapped · {t.fumbles} fumbles · {t.lost} lost. Practice carries over down, distance and field position. The teams and play calls are simulated.</p>
  <div className="rgRows">
   {list.slice(0,q.limit).map(x=><div className="rgRow" key={x.r.event}>
    <button className="rgPlay" onClick={()=>go(x.r.event,'#rushing',q)}>
     <span>{x.r.event}<small>vs {x.team==='SF'?club(x.r.opp):'SF'} · Q{x.r.q} {x.r.clock}</small></span>
     <span>{x.runner}<small>{x.team} · {lanes[x.gap]||'Unknown'}</small></span>
     <span>{downText(x.r)}<small>{x.r.spot}</small></span>
     <span>{x.box==null?'Box unknown':x.box+' in box'}<small>{x.formation||'Untagged'}{x.motion?' · Motion':''}</small></span>
     <span>{x.yards>0?'+':''}{x.yards} yd<small>{x.lost?'Lost fumble':x.fumble?'Fumble':x.td?'TD':x.first?'First down':''}</small></span>
     <span>{hasMap(x)?'3D':x.r.film==='Partial'?'Notes':'Log'}<ArrowUpRight size={14}/></span>
    </button>
    {startAt(x.r)>0&&startAt(x.r)<100&&<button className="basic" aria-label={'Practice '+x.r.event} onClick={()=>{
     const snap=runTrial(x.r.event)
     if(snap){remember();practice(snap,{runEvent:x.r.event,event:x.r.event},x.r)}
    }}><Gamepad2 size={15}/>Practice</button>}
   </div>)}
   {!list.length?<p>No runs match. <button className="link" onClick={()=>set(defaults)}>Reset filters</button></p>:list.length>q.limit&&<button className="basic" onClick={()=>set({...q,limit:q.limit+30})}>Show more runs</button>}
  </div>
  <p>Unflagged official runs with a named rusher and recorded yards. {count(filtered.filter(x=>x.box!=null).length)} of {count(filtered.length)} have box counts before lane and outcome filters. Untagged plays are excluded when filtering for a specific tag. Select a lane to narrow the totals and supporting runs.</p>
 </main>
}
