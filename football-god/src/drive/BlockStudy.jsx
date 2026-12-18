import React,{useEffect} from 'react'
import {ArrowLeft,ScanEye,Play,Pause,RotateCcw} from 'lucide-react'
import {studyBlock,leverage} from './blockStudy.js'
import {traceLane,trendText} from './laneMotion.js'
import {TICK} from './engine.js'
import './blockStudy.css'

export function InspectBlock({active,toggle}){
 return <button className="inspectBlock" title={active?'Back to lanes (Esc)':'Inspect blocks (B)'} onClick={toggle}>
  {active?<ArrowLeft size={16}/>:<ScanEye size={16}/>}{active?'Back to lanes':'Inspect blocks'}
 </button>
}
export function BlockBadge({frame,study}){
 const {a,b,tied,alignment}=leverage(frame,study)
 return <div className="blockBadge">
   <strong>#{a.number}</strong><span>vs</span><strong>#{b.number}</strong>
   <span>{tied?'Engaged · ':''}{alignment}</span>
 </div>
}
export function StudyTransport({study,change,read,frames,blocked}){
 const {playing,step,gate,above}=study
 const end=read.step
 useEffect(()=>{
  if(!playing||blocked)return
  let id,stamp,elapsed=0
  function loop(t){
   if(stamp!=null)elapsed+=Math.min(.1,(t-stamp)/1000)*.25
   stamp=t
   const ticks=Math.floor(elapsed/TICK)
   if(ticks>0){
    elapsed-=ticks*TICK
    change(prev=>{
     if(!prev?.playing)return prev
     const next=Math.min(end,prev.step+ticks)
     return {...prev,step:next,playing:next<end}
    })
   }
   id=requestAnimationFrame(loop)
  }
  id=requestAnimationFrame(loop)
  return ()=>cancelAnimationFrame(id)
 },[playing,blocked,end])
 const seek=next=>change({...study,step:next,playing:false})
 const pick=value=>{
  const [index,i]=value.split('/').map(Number)
  change({...studyBlock(frames,read,index,i),step,above})
 }
 return <div className="studyTransport">
   <select aria-label="Inspect lane and blocker" value={gate.index+'/'+study.blocker} onChange={e=>pick(e.target.value)}>
    {read.gates.flatMap((g,index)=>[g.left,g.right].filter(Number.isInteger).map(i=>
     <option value={index+'/'+i} key={index+'/'+i}>{index+1} · {g.label} · #{frames[0].players[i].number}</option>))}
   </select>
   <button onClick={()=>change({...study,step:step===end?0:step,playing:!playing})} aria-label={playing?'Pause block replay':'Play block replay'}>
    {playing?<Pause size={17}/>:step===end?<RotateCcw size={17}/>:<Play size={17}/>}
   </button>
   <input type="range" min="0" max={end} value={step} onChange={e=>seek(+e.target.value)} aria-label="Snap to handoff" aria-valuetext={frames[step].time.toFixed(3)+' seconds after snap'}/>
   <span>{Math.round(frames[step].time*1000)} ms</span>
   <button aria-pressed={!!above} onClick={()=>change({...study,above:!above})} aria-label="Overhead block view">{above?'Close-up':'Overhead'}</button>
 </div>
}
function LaneTrace({frames,read,study}){
 const trace=traceLane(frames,read,study.gate)
 if(!trace)return null
 const {path,start,delta}=trace
 const max=Math.max(1,...path)
 const x=i=>i*240/read.step
 const y=d=>45-40*d/max
 const line=path.map((d,i)=>x(i)+','+y(d)).join(' ')
 const here=path[study.step]
 return <div className="laneTrace">
  <header><span>#{study.gate.defender.number} to lane center</span><strong>{here.toFixed(2)} yd</strong></header>
  <svg viewBox="0 0 240 50" role="img" aria-label={'Distance from '+path[0].toFixed(2)+' yards at snap to '+path.at(-1).toFixed(2)+' at handoff'}>
   <rect x={x(start)} width={240-x(start)} height="45" fill="#bffd4713"/>
   <path d="M0 5H240 M0 25H240 M0 45H240" stroke="#647378" strokeOpacity=".36" strokeDasharray="3 4"/>
   <polyline points={line} fill="none" stroke="#91d8ff" strokeWidth="1.75" strokeLinejoin="round"/>
   <line x1={x(study.step)} x2={x(study.step)} y1="0" y2="45" stroke="#fff" strokeWidth=".8"/>
   <circle cx={x(study.step)} cy={y(here)} r="3" fill="#c3ff4a"/>
  </svg>
  <footer><span>Final 0.20 s</span><b>{trendText(delta)}</b></footer>
 </div>
}
export function BlockSide({study,read,frames,change}){
 const {a,b,tied,engaged,alignment,flow,separation}=leverage(frames[study.step],study)
 return <div className="blockSide">
  <small>Snap to handoff · ¼ speed</small>
  <h2>{study.gate.label}</h2>
  <p>#{b.number} was the nearest defender to this lane at the handoff. Watch whether #{a.number} can get across his path.</p>
  <div className="blockNames"><b>#{a.number} · Blocker</b><b>#{b.number} · Defender</b></div>
  <dl>
   <div><dt>#{b.number} vs #{a.number}</dt><dd>{alignment}</dd></div>
   <div><dt>Center to center</dt><dd>{separation.toFixed(2)} yd</dd></div>
   <div><dt>#{b.number} across field</dt><dd>{flow}</dd></div>
   <div><dt>#{a.number} at this instant</dt><dd>{tied?'Engaged with #'+b.number:engaged?'On #'+engaged.number:'No engagement'}</dd></div>
  </dl>
  <LaneTrace frames={frames} read={read} study={study}/>
  <p>Left and right follow the offense. The rings mark each player’s feet. Trails show where they came from.</p>
  {read.gates.map((gate,i)=><button key={i} aria-pressed={study.gate===gate}
   onClick={()=>change({...studyBlock(frames,read,i),step:study.step,above:study.above})}>
   <kbd>{i+1}</kbd>{gate.label}<span>#{gate.defender.number}</span></button>)}
  <p>The run stays paused. Return to the lanes to make your choice.</p>
 </div>
}
