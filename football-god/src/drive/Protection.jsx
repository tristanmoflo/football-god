import {positions} from './defense.js'
import React,{useMemo,useState} from 'react'
import {ChevronDown,Shield} from 'lucide-react'
import {protect} from './audible'
import {canSlide,protections} from './protection'
import {protectionReview} from './protectionReview'
import './protection.css'

const clock=t=>t.toFixed(2)+'s'
const gap=d=>d.toFixed(1)+' yd'
export function LinePlan({s,apply}){
 const side=s.adjustment?.slide||'base'
 const sign=side==='left'?-1:side==='right'?1:0
 const slots=['LT','LG','C','RG','RT']
 const defenders=s.players.slice(11).filter(p=>Math.abs(p.homeZ)<6.2&&p.homeX-s.spot<=3)
 return <section className="linePlan">
  <div>{protections.map(([id,label],i)=><button key={id} onClick={()=>apply(protect(s,id))} aria-pressed={side===id}>
   <kbd>{i+1}</kbd>{label}</button>)}</div>
  <svg viewBox="0 0 338 86" role="img" aria-label="Defensive alignment and five initial pass sets, seen from behind the quarterback">
   <path d="M6 38H332" stroke="#709ab8" strokeWidth="1.25" strokeDasharray="4 4"/>
   {defenders.map(p=><g key={p.i} transform={'translate('+(169+p.homeZ*24)+' '+(34-(p.homeX-s.spot)*7)+')'}>
     <circle r="10.5" fill="#253b55" stroke="#87cbff"/>
     <text y="3.6">{p.number}</text></g>)}
   {slots.map((label,j)=>{
     const x=169+35*(j-2),slide=sign&&(j-2)*sign>=0
     const move=slide?sign*22:0
     return <g key={label}>
      <rect x={x-13} y="43" width="26" height="18" rx="3" fill={slide?'#475729':'#342426'} stroke={slide?'#c3fc49':'#ff8681'}/>
      <text x={x} y="56">{label}</text>
      <path d={'M'+x+' 63l'+move+' 15m-4 -1 4 2 3 -5'} fill="none" stroke={slide?'#c3fc49':'#e5e9f0'} strokeWidth="1.7"/>
     </g>
   })}
  </svg>
  <p>{sign?'The center, guard and tackle widen '+side+'. Watch for a free rusher inside.':'Base sets both tackles on the ends. Slide toward a crowded edge to pick up an extra rusher.'} All five receivers keep their routes.</p>
 </section>
}

function Choices({s,drop,alternate,inspect}){
 const plans=useMemo(()=>protectionReview(s,drop),[s,drop])
 const main=plans.find(p=>p.selected)
 const max=Math.max(...plans.map(p=>p.stop.time))
 return <section>
   <p>First defender within 2.5 yards of the QB. Select a row to pause at that instant, or at the end of a clean drop.</p>
   {plans.map(plan=>{
    const {side,first,stop,selected}=plan
    const time=first?.time??stop.time
    const player=plan.frames[0].players[first?.i??stop.i]
    return <button className="protectionRow" aria-pressed={alternate?.kind==='protection'&&alternate.side===side} aria-label={'Review '+plan.name+' protection'}
      onClick={()=>inspect(plan,first?.index??plan.index)} key={side}>
     <span><b>{plan.name}{selected?' · Your call':''}</b><strong>{first?'#'+player.number+' at '+clock(first.time):'Clean to '+clock(stop.time)}</strong></span>
     <svg viewBox="0 0 280 10" preserveAspectRatio="none" aria-hidden="true">
      <rect width="280" height="8" fill="#26353d"/>
      <rect width={280*stop.time/max} height="8" fill="#e89265"/>
      <rect width={280*time/max} height="8" fill="#93ccfb"/>
      <path d={'M'+Math.min(279,280*time/max)+' 0v9'} stroke="white" strokeWidth="2"/>
     </svg>
     <span>{stop.signal} · {clock(stop.time)}<small>Closest · {gap(plan.minGap)}</small></span>
    </button>
   })}
   <p>Blue shows time before pressure. Orange shows time after it. Same defense, routes and QB controls through your drop. {Number.isFinite(s.throwAt)?'The throw command stays at '+clock(s.throwAt-.18)+'.':'No throw was called.'} The QB stops steering when your inputs end.</p>
   {main&&<button className="link" onClick={()=>inspect(null,0)}>Replay original snap</button>}
 </section>
}
export function ProtectionReview(props){
 const [open,toggle]=useState(false)
 if(!canSlide(props.s.concept))return null
 return <div className="protectionReview">
  <button className="protectionToggle" aria-expanded={open} onClick={()=>toggle(!open)}><Shield size={15}/>Compare protection<ChevronDown size={16}/></button>
  {open&&<Choices {...props}/>}
 </div>
}

export function RushBar({s,rush,track,zoom}){
 const qb=s.players[0],player=s.players[rush]
 const d=Math.hypot(player.x-qb.x,player.z-qb.z)
 return <div className="rushBar">
  <span>QB #{qb.number}</span>
  <select value={rush} aria-label="Track defender" onChange={e=>track(+e.target.value)}>
   {s.players.slice(11).map(q=><option key={q.i} value={q.i}>#{q.number} · {positions[q.i-11]}</option>)}
  </select>
  <b data-close={d<=2.5}>{gap(d)}</b>
  <button className="basic" onClick={zoom}>Close-up</button>
 </div>
}
