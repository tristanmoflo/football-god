import React,{useMemo} from 'react'
import {Aperture,Focus,Minus,Plus,RotateCcw,RotateCw,UserRound} from 'lucide-react'
import {slot,playerTrace,newLens,reframe,range} from './playerLens.js'
import './playerLens.css'

export function LensControls({s,lens,change}){
 const pick=i=>change({...newLens(s,i),solo:lens.solo,depth:lens.depth})
 const button=(name,Icon,dx=0,distance=1,disabled=false)=><button type="button" aria-label={name} title={name} disabled={disabled}
   onClick={()=>change(prev=>reframe(prev,dx,0,distance))}><Icon size={16}/></button>
 return <div className="lensControls" role="group" aria-label="Player camera controls">
  <select value={lens.player} aria-label="Follow player" onChange={e=>pick(+e.target.value)}>
   {[0,11].map(start=><optgroup key={start} label={s.kick?(start?'Receiving':'Kicking'):(start?'Defense':'Offense')}>
    {s.players.slice(start,start+11).map(p=><option key={p.i} value={p.i}>#{p.number} · {slot(s,p.i)}</option>)}
   </optgroup>)}
  </select>
  {button('Orbit left',RotateCcw,-Math.PI/6)}
  {button('Orbit right',RotateCw,Math.PI/6)}
  {button('Zoom out',Minus,0,1.28,lens.radius>=range.max)}
  {button('Zoom in',Plus,0,1/1.28,lens.radius<=range.min)}
  <button type="button" aria-pressed={lens.depth} title="Depth of field" aria-label="Depth of field" onClick={()=>change({...lens,depth:!lens.depth})}><Aperture size={16}/></button>
  <button type="button" aria-pressed={lens.solo} title="Isolate player" aria-label="Isolate player" onClick={()=>change({...lens,solo:!lens.solo})}><UserRound size={16}/></button>
  <button type="button" title="Reset player camera" aria-label="Reset player camera" onClick={()=>change(newLens(s,lens.player))}><Focus size={16}/></button>
 </div>
}
function Plot({samples,index,field,color}){
 const start=samples[0].time,duration=samples.at(-1).time-start||1
 const top=Math.max(1,...samples.map(p=>p[field]))
 const x=p=>100*(p.time-start)/duration,y=p=>31-28*p[field]/top
 const line=samples.map(p=>x(p)+','+y(p)).join(' ')
 return <svg viewBox="0 0 100 34" preserveAspectRatio="none" aria-hidden="true">
   <polygon points={'0,34 '+line+' 100,34'} fill={color} fillOpacity=".095"/>
   <polyline points={line} fill="none" stroke={color} vectorEffect="non-scaling-stroke" strokeWidth="1.6"/>
   <path d={'M'+x(samples[index])+' 0v34'} stroke="#fff" vectorEffect="non-scaling-stroke"/>
 </svg>
}
export function PlayerReport({frames,index,lens,jump,branch}){
 const i=lens.player
 const {samples,peak,nearest}=useMemo(()=>playerTrace(frames,i),[frames,i])
 const s=frames[index],p=s.players[i],m=samples[index]
 const label=k=>'#'+s.players[k].number+' '+slot(s,k)
 return <section className="playerReport">
  <div className="driveHead"><h2>{label(i)}</h2><span>{m.time.toFixed(2)} s</span></div>
  {branch&&<b className="lensBranch">{branch}</b>}
  <div className="lensMetric"><span>Speed</span><strong>{m.speed.toFixed(1)} mph</strong></div>
  <Plot field="speed" {...{samples,index}} color="#c0f84c"/>
  <button onClick={()=>jump(peak)}>Peak {samples[peak].speed.toFixed(1)} mph <b>{samples[peak].time.toFixed(2)} s</b></button>
  <div className="lensMetric"><span>To {label(m.rival)}</span><strong>{m.gap.toFixed(1)} yd</strong></div>
  <Plot field="gap" {...{samples,index}} color="#72def8"/>
  <button onClick={()=>jump(nearest)}>Closest · {label(samples[nearest].rival)} <b>{samples[nearest].time.toFixed(2)} s</b></button>
  <div className="lensMetric"><span>{frames[0].time>0?'Since '+frames[0].time.toFixed(2)+' s':'Distance traveled'}</span><strong>{m.travel.toFixed(1)} yd</strong></div>
  <div className="lensMetric"><span>From scrimmage</span><strong>{p.x>s.spot?'+':''}{(p.x-s.spot).toFixed(1)} yd</strong></div>
  <small>Simulated movement in this replay. The gap follows the nearest opponent, who can change during the snap.{lens.solo?' Other players are hidden in this view.':''}</small>
 </section>
}
