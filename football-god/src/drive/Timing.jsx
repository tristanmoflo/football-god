import React,{useEffect,useMemo,useState} from 'react'
import {ChevronDown,Play,Timer} from 'lucide-react'
import {names} from './engine'
import {schedule,timedThrow,bestRead,readLabel} from './timing'
import './timing.css'

const receivers=names.slice(1)
const clock=t=>t.toFixed(2)+'s'
const gain=v=>(v.gain>0?'+':'')+v.gain.toFixed(1)+' yd'
function outcome(v,tryPlay){
 if(tryPlay)return v.touch?'Two points':'Try failed'
 if(v.touch)return 'Touchdown'
 if(v.turnover||v.safety)return v.title
 if(['Incomplete','Broken up'].includes(v.play))return v.play
 return gain(v)+(v.first?' · first down':v.downs?' · short on fourth':'')
}
function reason(branch){
 if(branch.release==null){
  if(branch.verdict.play==='Sack')return 'Pressure reached the QB before the ball could come out.'
  if(branch.verdict.play==='Throw clock expired')return 'The throw clock expired before release.'
  return 'The QB could no longer throw at this time.'
 }
 const {marker,defender,space,arrival,pressure,verdict:v}=branch
 const start='#'+marker+' was '+space.toFixed(1)+' yd from the receiver at release. '
 if(v.turnover)return start+'#'+defender+' intercepted the pass.'
 if(v.play==='Broken up')return start+'#'+defender+' broke up the pass.'
 if(v.play==='Incomplete')return start+'The throw missed. The nearest defender was '+pressure.toFixed(1)+' yd from the QB.'
 if(arrival!=null)return start+'The nearest defender was '+arrival.toFixed(1)+' yd away at the catch.'
 return start
}
function gridLabel(branch,tryPlay){
 const t=branch.verdict
 return branch.release==null?'—':readLabel(t,tryPlay)
}
function tone(v){
 return v.turnover||v.safety||v.downs?'loss':v.first?'first':v.gain>0?'plus':''
}

function WindowGrid({s,drop,rows,alternate,replay}){
 const [results,setResults]=useState([])
 useEffect(()=>{
  let index=0,frame
  function next(){
   const row=rows[index++]
   const values=receivers.map((_,n)=>timedThrow(drop,row,n+1))
   setResults(v=>v.concat([values]))
   if(index<rows.length)frame=requestAnimationFrame(next)
  }
  frame=requestAnimationFrame(next)
  return ()=>cancelAnimationFrame(frame)
 },[drop,rows])
 const selected=alternate?.kind==='timing'?alternate:null
 const lead=bestRead(results.flat(),s.target)
 const picked=selected||lead
 const canPlay=lead&&results.length===rows.length
 function play(branch){
  const row=rows.find(r=>r.command===branch.command)
  replay(timedThrow(drop,row,branch.i,true))
 }
 return <div className="windowGrid">
  <table aria-label="Simulated throws by release time and target" aria-busy={results.length<rows.length}>
   <thead><tr><th scope="col">Sec</th>{receivers.map(n=><th key={n} scope="col">{n}</th>)}</tr></thead>
   <tbody>{rows.map((row,k)=><tr key={row.command}>
    <th scope="row" className={row.original?'actualTime':''}>{row.time.toFixed(2)}</th>
    {results[k]?results[k].map(a=>{
     const v=a.verdict,original=row.original&&a.i===s.target
     const active=selected?.i===a.i&&selected.command===row.command
     return <td key={a.i}>
      <button className={(original?'actualThrow ':'')+tone(v)} aria-pressed={active}
       aria-label={'Replay '+names[a.i]+' at '+clock(row.time)}
       aria-description={(original?'Your target and time. ':'')+(a.release==null?'No release':outcome(v,s.tryPlay))}
       onClick={()=>play(a)}>{gridLabel(a,s.tryPlay)}</button>
     </td>
    }):<td colSpan="5">Testing…</td>}
   </tr>)}</tbody>
  </table>
  <small>{s.releaseInfo?'Gold outline = your throw. ':''}{s.tryPlay?'2PT = success. NO = try failed.':'Green = first down or TD. PBU = breakup.'} Dash = no release.</small>
  {canPlay&&picked?<div className="windowPick" aria-live="polite">
   <div>{selected?'Replay':'Top result'} · {picked.name}</div>
   <b>{picked.release==null?picked.verdict.play:outcome(picked.verdict,s.tryPlay)}</b>
   <p>{reason(picked)}</p>
   <button onClick={()=>play(lead)}><Play size={12}/>Replay top result · {lead.name}</button>
  </div>:results.length===rows.length?<p>No legal release in these five windows.</p>:null}
  <small>{s.tryPlay?'Simulated two-point attempts.':'Simulated yards on this snap.'} QB steering follows your inputs until either release, then goes neutral. Runners go straight ahead. Ranked by scores, first downs, possession and yards.</small>
 </div>
}

export default function Timing({s,drop,choices,alternate,replay}){
 const [open,setOpen]=useState(false)
 const rows=useMemo(()=>schedule(s,drop),[s,drop])
 if(!rows.length)return null
 const top=choices&&bestRead(choices,s.target)
 const conversions=choices?.filter(a=>a.verdict.first).length
 const verdict=top?.verdict
 return <div className="readReview">
  {top?<p><strong>At {clock(s.releaseInfo.time)}</strong> · {conversions} of 5 {s.tryPlay?'scored two points.':'earned a first down or TD.'}
   {' '}{top.i===s.target?'Your target matched the top result.':names[top.i]+' led the replays with '+outcome(verdict,s.tryPlay)+'.'}</p>:
   <p>The pocket closed before a throw. Check whether an earlier release was available.</p>}
  <button className="windowToggle" aria-expanded={open} onClick={()=>setOpen(!open)}>
   <Timer size={15}/>Test throw timing<ChevronDown size={16}/>
  </button>
  {open&&<WindowGrid {...{s,drop,rows,alternate,replay}}/>}
 </div>
}
