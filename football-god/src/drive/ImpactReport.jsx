import React,{useMemo} from 'react'
import {SkipForward} from 'lucide-react'
import {impactStats} from './impact.js'
import './impact.css'

const signed=x=>(x>.005?'+':'')+x.toFixed(2)+' yd'
export function ImpactAngles({frames,frame,angle,turn}){
 const hit=useMemo(()=>impactStats(frames),[frames])
 const now=frame.time-hit.from
 return <div className="hitAngles" role="group" aria-label="Tackle angles">
  {['Contact','Reverse','Overhead'].map((name,i)=><button key={i} onClick={()=>turn(i)} aria-pressed={angle===i}>{name}</button>)}
  <span>{now<0?(-now).toFixed(2)+'s to hit':signed((frame.progress??frame.ball.x)-hit.first)}</span>
 </div>
}
export function ImpactReport({frames,jump}){
 const h=useMemo(()=>impactStats(frames),[frames])
 const last=frames.at(-1),v=last.verdict
 const held=h.spot-last.ball.x
 const margin=h.spot-h.line
 const won=h.first<h.line&&h.spot>=h.line
 return <section className="hitReport">
  <div className="driveHead"><h2>At contact</h2><span>Simulation</span></div>
  <div className="hitDuel"><b>#{h.runnerNumber} <small>Carrier</small></b><span>vs</span><b>#{h.tacklerNumber} <small>Tackler</small></b></div>
  {last.assist&&<div className="kv"><span>Assist · +{(last.assist.from-h.from).toFixed(2)}s</span><strong>#{last.players[last.assist.i].number}</strong></div>}
  <div className="kv"><span>Closing speed</span><strong>{(h.closing*3600/1760).toFixed(1)} mph</strong></div>
  <div className="kv"><span>Contact to whistle</span><strong>{h.duration.toFixed(2)} s</strong></div>
  <div className="kv"><span>After contact</span><strong>{signed(h.yards)}</strong></div>
  <div className="hitMarks">
   <button onClick={()=>jump(h.start)}>First contact <span>{h.from.toFixed(2)}s <SkipForward size={14}/></span></button>
   {last.assist&&<button onClick={()=>jump(frames.findIndex(f=>f.assist))}>Second defender <span>{last.assist.from.toFixed(2)}s <SkipForward size={14}/></span></button>}
   {h.best!==h.start&&<button onClick={()=>jump(won&&h.cross>=0?h.cross:h.best)}>{won&&h.cross>=0?'Line reached':'Forward progress'} <span>{frames[won&&h.cross>=0?h.cross:h.best].time.toFixed(2)}s <SkipForward size={14}/></span></button>}
   <button onClick={()=>jump(frames.length-1)}>Whistle <span>{last.time.toFixed(2)}s <SkipForward size={14}/></span></button>
  </div>
  <p>{v?.touch?'The ball reached the goal line.':won?'The carrier reached the line to gain during the tackle.':margin<0?Math.abs(margin).toFixed(2)+' yd short of the line to gain.':'The ball was past the line to gain at first contact.'}
   {held>.015&&' The whistle spot preserves '+held.toFixed(2)+' yd of forward progress after the ball moved back.'}</p>
  <small>Closing speed measures how fast the gap closed along the line between the two players.</small>
 </section>
}
