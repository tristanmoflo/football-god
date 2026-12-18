import React from 'react'
import {ArrowRight,Play} from 'lucide-react'
import {calls,names} from './engine'
import {defenderName,playerCredit,shells,shellNotes} from './defense'

function Board({scheme}){
  const high=scheme===1?[0]:scheme===3?[-9,3]:scheme===4?[-15,0,15]:scheme===5?[]:[-8,8]
  const under=scheme===4?[-15,-5,5,15]:[-16,-7,5,16,1.2]
  return <svg viewBox="-23 -1 46 21" aria-hidden="true">
    <path d="M-23 4H23" stroke="#698a9a" strokeWidth=".29"/>
    {[-16,-8,4,16].map(x=><circle key={x} cx={x} cy="2" r=".7" fill="#cdd4db"/>)}
    {[-3.6,-1.6,1,3.55].map(x=><g key={x}>
      <circle cx={x} cy="5.5" r=".68" fill="currentColor"/><path d={'M'+x+' 5V2'} stroke="currentColor" strokeWidth=".38"/></g>)}
    {under.map((x,i)=><g key={x}>
      <circle cx={x} cy="8" r=".77" fill="currentColor"/>
      {(scheme===3&&i===1||scheme===5&&(i===1||i===4))?<path d={'M'+x+' 8l1 -3 -1 -5'} fill="none" stroke="#ff9d65" strokeWidth=".7"/>:
        scheme===1||scheme===3||scheme===5?<path d={'M'+x+' 7.5L'+x*.95+' 2'} stroke="currentColor" strokeDasharray=".75" strokeWidth=".44"/>:
        <ellipse cx={x} cy={scheme===0&&(i===0||i===3)?12:9} rx="4" ry="2.5" fill="currentColor" fillOpacity=".16" stroke="currentColor" strokeWidth=".32"/>}
    </g>)}
    {high.map(x=><g key={x}><ellipse cx={x} cy={scheme===3&&x<0?11:16} rx={scheme===1?10:7} ry="3" fill="currentColor" fillOpacity=".14" stroke="currentColor" strokeWidth=".32"/>
      <circle cx={x} cy={scheme===3&&x<0?10:14} r=".79" fill="currentColor"/></g>)}
    {scheme===5&&[-9,2].map(x=><g key={x}>
      <circle cx={x} cy="11.5" r=".74" fill="currentColor"/>
      <path d={'M'+x+' 11L'+(x+2)+' 2'} stroke="currentColor" strokeDasharray=".75" strokeWidth=".44"/>
    </g>)}
    {scheme===1&&<circle cx="-3" cy="10" r=".7" fill="currentColor"/>}
  </svg>
}

export function DefensiveCall({s,choose,disabled}){
  return <>
    <div className="playCalls defensiveCalls">{shells.map((name,i)=>
      <button key={i} disabled={disabled} aria-pressed={i===s.scheme} onClick={()=>choose(i)}>
       <Board scheme={i}/><b>{name}</b>
      </button>)}</div>
    <p>{shellNotes[s.scheme]}</p>
    <small>When you release the controls, your defender returns to his assignment. Break on ball commits him to a short pursuit.</small>
  </>
}

const yards=n=>(n>0?'+':'')+(Math.round(10*n)/10)+' yd'
export function DefenseReview({s,choices,alternate,replay}){
 const impact=playerCredit(s)
 const play=s.verdict
 const actor=play.touch?null:s.tackler??s.breakup??(play.turnover?s.carrier:null)
 return <>
   <div className="kv"><span>Offense</span><strong>{calls[s.concept].name}</strong></div>
   {s.releaseInfo&&<div className="kv"><span>QB release</span><strong>{s.releaseInfo.time.toFixed(2)}s · {names[s.target]}</strong></div>}
   {actor!=null&&<div className="kv"><span>{play.turnover?'Interception':s.breakup?'Breakup':play.play==='Sack'?'Sack':'Tackle'}</span><strong>{defenderName(s.players[actor])}</strong></div>}
   <p>{impact?'You made the '+impact.toLowerCase()+'. ':''}
    {s.tryPlay?(play.touch?'Two points allowed.':'Try stopped.'):play.turnover||play.downs||play.safety?'Possession ended.':play.touch?'Touchdown allowed.':play.first?'The offense moved the chains.':
     yards(play.distance)+' to go.'}</p>
   <h3>Try another coverage</h3>
   <div className="driveAlternates">{choices.map(a=>
     <button key={a.i} aria-label={'Replay '+a.name} aria-description={s.tryPlay?(a.verdict.touch?'Two points':'Try failed'):a.verdict.title+' · '+yards(a.verdict.gain)} aria-pressed={a===alternate} onClick={()=>replay(a)}>
      <Play size={11} fill="currentColor"/><b>{a.name}</b>
      <span className={a.verdict.first?'lost':'won'}>{s.tryPlay?(a.verdict.touch?'2PT':'NO'):a.verdict.turnover?'INT':a.verdict.touch?'TD':a.verdict.safety?'Safety':yards(a.verdict.gain)}</span>
     </button>)}</div>
   <small>Same offense and starting spot. The computer reads each coverage again and controls all defenders, including yours.</small>
   {alternate&&<button className="link originalReplay" onClick={()=>replay(null)}>Replay original snap <ArrowRight size={14}/></button>}
 </>
}

export function DefenseControls({s,choose,paused,onBreak}){
 const cooldown=s.cooldown-s.time
 return <div className="defenseControls">
   <select aria-label="Controlled defender" value={s.defender} disabled={paused} onChange={e=>{choose(+e.target.value);e.target.blur()}}>
    {s.players.slice(11).map(p=><option key={p.i} value={p.i}>{defenderName(p)}</option>)}
   </select>
   <button className="basic" onClick={()=>choose()} disabled={paused} title="Switch to a defender near the ball (Q)">Switch <kbd>Q</kbd></button>
   <button className="basic" onClick={onBreak} disabled={s.phase==='ready'||paused||cooldown>0} title="Break on ball (E)">{cooldown>0?cooldown.toFixed(1)+'s':'Break on ball'} <kbd>E</kbd></button>
 </div>
}
