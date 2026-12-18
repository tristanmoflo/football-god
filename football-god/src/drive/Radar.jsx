import React from 'react'
import {calls} from './engine'

// A fixed orientation across camera changes. The selected unit faces up.
// Keep both sides in frame even if a defender is left far behind on a breakaway.
export function Radar({state:s,frames,end}){
  const offense=!s.defend
  const side=offense?1:-1
  const focus=s.defend?s.defender:s.carrier>=0?s.carrier:s.target
  const xs=s.players.map(p=>p.x)
  const low=Math.min(s.ball.x,...xs)-3,high=Math.max(s.ball.x,...xs)+3
  const span=Math.max(35,high-low),center=(low+high)/2
  const y=x=>22-(x-center)*side*38/span
  const x=z=>30+side*z
  const history=frames.slice(Math.max(0,end-21),end+1)
  const trail=actor=>history.map(f=>{
    const p=actor===-1?f.ball:f.players[actor]
    return x(p.z)+','+y(p.x)
  }).join(' ')
  const line=(d,stroke,w)=>y(d)>1&&y(d)<43?<path key={d} d={'M3.3 '+y(d)+'H56.7'} stroke={stroke} strokeWidth={w}/>:null
  const read=offense&&!s.kick&&!calls[s.concept].run&&['ready','snap','fake','read'].includes(s.phase)
  const numbered=p=>read&&p.i>=1&&p.i<=5
  const dots=read?[...s.players].sort((a,b)=>Number(numbered(a))-Number(numbered(b))):s.players
  return <svg className="driveRadar" viewBox="0 0 60 44" role="img" aria-label="Live field map. Your team faces up. The green ring shows your player.">
    {Array.from({length:21},(_,i)=>line(i*5,i%20?'#475752':'#f8ffed',i%20?.16:.43))}
    <path d="M3.3 0V44 M56.7 0V44" stroke="#92aa97" strokeWidth=".24"/>
    <path d="M27 0V44 M33 0V44" stroke="#8a938c" strokeDasharray=".24 1" strokeWidth=".32"/>
    {line(s.spot,'#55cfff',.43)}{line(s.spot+s.distance,'#ffda3e',.43)}
    {history.length>1&&[-1,focus].map(n=><polyline key={n} points={trail(n)} fill="none" stroke={n<0?'#ffc249':'#bff856'} strokeWidth=".45"/>)}
    {dots.map(p=>{
      const mark=numbered(p)
      return <g transform={'translate('+x(p.z)+' '+y(p.x)+')'} key={p.i}>
        {focus===p.i&&<circle r="2" fill="none" stroke="#c1fa4b" strokeWidth=".55"/>}
        <circle r={mark?1.98:.88} fill={(p.i<11)!==!!(s.game&&s.defend)?'#f45063':'#e6eeff'} stroke="#0a1115" strokeWidth=".24"/>
        {mark&&<text textAnchor="middle" fill="#121619" fontSize="2.85" y="1" fontWeight="800">{p.i}</text>}
      </g>
    })}
    <ellipse rx=".67" ry=".97" cx={x(s.ball.z)} cy={y(s.ball.x)} fill="#ffb534" stroke="#171e22" strokeWidth=".28"/>
  </svg>
}

export function ReplayMoments({frames,index,jump,branch}){
  const moments=branch?[[branch,()=>frames[0].time]]:[
    ['Kick',f=>f.kick&&f.time>=f.kick.start?f.kick.start:null],['Fake',f=>f.phase==='fake'&&f.time>=.63?.63:null],['Release',f=>f.throw?.t],['Handoff',f=>!f.throw&&f.carrier===5?f.catchTime:null],
    ['Catch',f=>f.throw?f.catchTime:null],['Move',f=>f.skill?.from]
  ]
  moments.push(['Contact',f=>f.contact?.from],
    ['Whistle',f=>f.verdict?.time])
  return <div className="replayMoments" role="group" aria-label="Replay moments">
    {moments.map(([name,when])=>{
      const i=frames.findIndex(f=>when(f)!=null)
      if(i<0)return null
      return <button key={name} onClick={()=>jump(i)} aria-pressed={i===index}>{name}<small>{when(frames[i]).toFixed(2)}s</small></button>
    })}
  </div>
}
