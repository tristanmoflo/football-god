import React from 'react'
import {canSlide} from './protection'
import {LinePlan} from './Protection.jsx'
import {Radio,Shield,RotateCcw,X,Waypoints} from 'lucide-react'
import {calls,names} from './engine'
import {audible,hot,hotRoutes,checks,look,adjustmentText} from './audible'
import {fronts} from '../boxData'
import {demo} from '../data'
import {distanceBand} from '../pocket'
import {splitBox} from '../box'
import './adjust.css'

function SymbolRoute({code,left}){
 if(!code)return null
 const [path,end,angle]={
   go:['M9 17V3','9 3',0],slant:['M15 17V13L4 4','4 4',-50],
   out:['M4 17V5H16','16 5',90],in:['M15 17V5H3','3 5',-90],
   curl:['M12 17V3L5 10','5 10',-135],corner:['M4 17V10L14 3','14 3',55],
   flat:['M3 16L7 9L16 8','16 8',85]
 }[code]
 return <svg aria-hidden="true" width="18" height="19" viewBox="0 0 19 19" style={{transform:left?'scaleX(-1)':''}}>
   <path d={path} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/>
   <path d="M0 -3 3 2 -3 2Z" fill="currentColor" transform={'translate('+end+') rotate('+angle+')'}/>
 </svg>
}
function FrontRead({s,box}){
 const formation=calls[s.concept].under?'Under center':calls[s.concept].set==='Pistol'?'Pistol':'Shotgun'
 const band=distanceBand(Math.ceil(s.distance-1e-6))
 const tagged=demo?[]:fronts().filter(v=>v.unit==='SF'&&+v.r.down===s.down&&v.formation===formation&&v.band===band)
 const same=splitBox(tagged.filter(v=>v.count===box))
 const other=splitBox(tagged.filter(v=>v.count!==box))
 const show=v=>v.n?v.runs+'/'+v.n+' runs · '+Math.round(v.rate*100)+'%':'No matching snaps'
 return <section className="frontRead">
   <p>The box spans about five yards on either side of center and five yards deep. Deep defenders start at least ten yards back. Check the outside leverage before the snap.</p>
   {!demo&&<><b>SF offense · 2025–26 · {formation} · Down {s.down} · {band} yards</b>
    <div><span>{box} in box</span><strong>{show(same)}</strong></div>
    <div><span>Other counts</span><strong>{show(other)}</strong></div>
    <small>Historical FTN tags. The simulation estimates the count from alignment. Small samples and game situations can skew the rates.</small></>}
 </section>
}
// 0 is the audible list, 1–5 name a receiver. A null menu is closed.
export function Adjust({s,menu,open,apply}){
 const c=calls[s.concept],mod=s.adjustment
 const {box,deep}=look(s)
 const active=menu!==null
 return <div className="preSnap">
  <div className="preRow">
   <button onClick={()=>open(menu===0?null:0)} aria-label="Audible" aria-expanded={menu===0}><Radio size={14}/>Audible <kbd>Y</kbd></button>
   {!c.run&&<button onClick={()=>open(menu>0?null:1)} aria-label="Hot routes" aria-expanded={menu>0}><Waypoints size={14}/>Hot routes <kbd>1–5</kbd></button>}
   {canSlide(s.concept)&&<button aria-label="Pass protection" aria-expanded={menu==='line'} onClick={()=>open(menu==='line'?null:'line')}><Shield size={14}/>Line <kbd>L</kbd></button>}
   <button className="preRead" aria-label="Read the defense" aria-expanded={menu==='box'} onClick={()=>open(menu==='box'?null:'box')} title="Box counts defenders within five yards of the line and just outside the tackles. Deep counts those at least ten yards back.">{box} box · {deep} deep</button>
   {mod&&<button className="resetPre" onClick={()=>apply(audible(s,mod.base))} title="Reset to original call" aria-label="Reset to original call"><RotateCcw size={14}/></button>}
  </div>
  {active?<div className="prePanel">
   <div><strong>{menu==='line'?'Pass protection':menu==='box'?'Read the defense':menu===0?(c.set||'Doubles')+' · Audible':names[menu]+' · Hot route'}</strong>
    <button aria-label="Close adjustments" onClick={()=>open(null)}><X size={15}/></button>
   </div>
   {menu==='line'?<LinePlan {...{s,apply}}/>:menu==='box'?<FrontRead s={s} box={box}/>:menu===0?<div className="preCalls">{checks(s.concept).map((id,n)=><button key={id}
     onClick={()=>apply(audible(s,id))} aria-pressed={id===s.concept} aria-label={'Audible to '+calls[id].name}>
     <kbd>{n+1}</kbd>{calls[id].name}</button>)}</div>:
     <div className="preRoutes">{[...hotRoutes,[null,'Original','0']].map(([key,title,letter])=>
       <button key={letter} onClick={()=>apply(hot(s,menu,key))} aria-pressed={(mod?.routes[menu]??null)===key}
         aria-label={names[menu]+' route '+title}><SymbolRoute code={key} left={s.players[menu].homeZ<0}/>{title}<kbd>{letter}</kbd></button>)}</div>}
  </div>:mod&&<p className="activeChecks">{adjustmentText(mod,names)}</p>}
 </div>
}
