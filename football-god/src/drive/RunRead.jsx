import React from 'react'
import {GitFork,ArrowRight} from 'lucide-react'
import {comparePicks} from './laneStats.js'
import './runRead.css'

const numbers=gate=>gate.keys.map(n=>'#'+n).join(' / ')
export function RunGuides({read,choose}){
 return <svg className="readPaths" aria-hidden="true">
  {read.gates.map((gate,i)=><g key={i} onClick={()=>choose(i)}>
   <path className="readBorder"/><path className="readTrack"/>
   <circle r="16"/><text>{i+1}</text>
   <line/><g className="readNumber">
    <rect x="-20" y="-10" width="40" height="20" rx="4"/>
    <text>#{gate.defender.number}</text>
   </g>
  </g>)}
 </svg>
}
export function ReadOptions({read,choose}){
 return <div className="readOptions" role="group" aria-label="Choose your running lane">
  {read.gates.map((gate,i)=><button key={i} type="button" onClick={()=>choose(i)} aria-label={gate.label}>
   <kbd>{i+1}</kbd>
   <span><b>{gate.label}</b><small>{gate.keys.length===1?'Outside ':''}{numbers(gate)}</small></span>
   <span><b>#{gate.defender.number}</b><small>{gate.defender.distance.toFixed(1)} yd away</small></span>
  </button>)}
 </div>
}
export function ReadControl({enabled,toggle}){
 return <button className="readToggle" type="button" aria-pressed={enabled} onClick={toggle}>
  <GitFork size={16}/>Read blocks <b>{enabled?'On':'Off'}</b>
 </button>
}
export function ReadScout({read}){
 return <div className="readScout">
  <small>HANDOFF · {read.time.toFixed(2)}s</small>
  <h2>Pick your lane</h2>
  <p>Find the defender closest to each numbered aiming point. Look for a blocker between him and the ball.</p>
  {read.gates.map((gate,i)=><div key={i}>
    <b>{i+1}</b><span>{gate.label}<small>{gate.keys.length===1?'Outside ':'Between '}{numbers(gate)}</small></span>
    <span>#{gate.defender.number}<small>{gate.defender.distance.toFixed(1)} yd</small></span>
  </div>)}
  <p>Distances are measured at the exchange. Your aiming point moves with the blockers. Steer to take over at any time.</p>
 </div>
}
export function ReadReview({game:g,compare}){
 const choices=g.lanes
 const score=comparePicks(choices.map(({verdict:v})=>({gain:v.gain,converted:v.first||v.touch})),g.laneChoice)
 const best=choices[score.best],selected=choices[g.laneChoice]
 const delta=score.yards
 return <section className="readReview">
  <small>Same handoff · guided runs</small>
  {choices.map((a,i)=><div key={i}>
   <span>{a.name}{a===selected?' · picked':''}</span>
   <strong>{a.verdict.gain>0?'+':''}{a.verdict.gain.toFixed(1)} yd{a.verdict.touch?' · TD':a.verdict.first?' · 1st':''}</strong>
  </div>)}
  <p>{score.miss&&delta===0?best.name+' reached the line to gain by less than a tenth of a yard.':!score.longest?best.name+' gained '+delta.toFixed(1)+' more yards than '+selected.name.toLowerCase()+'.':'Your lane matched the longest guided run.'} {g.manual?'Your live run includes your own steering or move. ':''}
   {best.frames.at(-1).contact?'Watch #'+g.s.players[best.frames.at(-1).tackler].number+' close on '+best.name.toLowerCase()+'.':''}</p>
  <button className="basic" onClick={compare}>Compare lanes <ArrowRight size={14}/></button>
 </section>
}
