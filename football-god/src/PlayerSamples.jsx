import React from 'react'
import {Focus, X} from 'lucide-react'
import {timedSource} from './sources'
import {club} from './data'
import './samples.css'

const signed=x=>x>0?'+'+x:String(x)
export default function PlayerSamples({row,active,idx,jump,clear}){
 const [team,jersey,name,note]=active
 const samples=row.frames.map(([phase,angle,stamp,points])=>({
  phase,angle,stamp,point:points.find(p=>p[0]===team&&p[1]===jersey)
 }))
 const seen=samples.filter(s=>s.point)
 const {angle,stamp,point}=samples[idx]
 const source=timedSource(row.view_sources?.[angle],stamp)
 // Each mini-field uses the same depth range on this play. No path is inferred between samples.
 const depths=seen.map(s=>s.point[2])
 const back=Math.min(0,...depths)-5,front=Math.max(0,...depths)+5
 const width=Math.max(62,front-back),left=(back+front-width)/2
 const clock=row.frame_times?.[idx]
 return <section className="samples" aria-label="Player observations">
  <div className="sampleHeader">
   <button onClick={clear} title="Clear player focus"><Focus size={16}/> <strong>{club(team)} #{jersey} · {name}</strong> <X size={14}/></button>
   <span>{seen.length} of {samples.length} located</span>
  </div>
  <div className="sampleList">
   {samples.map(({point:p,phase},i)=><button type="button" disabled={!p} key={i} aria-pressed={i===idx} onClick={()=>jump(i)}
     aria-label={phase+(p?' · '+signed(p[2])+' yards from scrimmage':' · No estimate')}>
    <span>{phase}</span>
    <svg aria-hidden="true" viewBox={left+' -2 '+width+' 57.33'}>
     <rect x={left} y="0" width={width} height="53.33" fill="#263e35" stroke="#698279"/>
     {[...Array(15)].map((_,k)=><path key={k} d={'M'+((k-7)*10)+' 0v53.33'} stroke="#bfd3be35" strokeWidth=".8"/>)}
     <path d={'M'+left+' 23.6h'+width+'M'+left+' 29.7h'+width} strokeDasharray="1 2" stroke="#d7fada6b"/>
     <path d="M0 0v53.33" stroke="#41c8ff" strokeWidth="1.5"/>
     {p?<g fill="#c1fa4b"><circle cx={p[2]} cy={p[3]} r="4" fillOpacity=".25" stroke="#c1fa4b88"/><circle cx={p[2]} cy={p[3]} r="2.4"/></g>
      :<text x={left+width/2} y="31" fontSize="18" textAnchor="middle" fill="white">?</text>}
    </svg>
    <b>{p?signed(p[2])+' yd':'No data'}</b>
   </button>)}
  </div>
  <div className="sampleMeasure" aria-live="polite">
   <b>{point?signed(point[2])+' yd from scrimmage · '+point[3]+' yd from offense’s left sideline':'No position recorded in this moment'}</b>
   <span>{clock!=null?signed(clock)+' s from snap · ':''}±4 yd / ±1 s</span>
   {source?.startsWith('https://')&&<a href={source} target="_blank" rel="noreferrer">{angle} {stamp} ↗</a>}
  </div>
  <p>{note}</p>
 </section>
}
