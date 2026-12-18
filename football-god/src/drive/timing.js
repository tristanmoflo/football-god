import {capture,recordMoment,calls,names,snap,throwTo,tick,TICK} from './engine.js'

// Index by simulation tick. The game loop can process several ticks in one
// animation frame, and the quarterback can steer throughout the windup.
export function recordDrop(drop,s,input){
 if(!drop||s.phase==='contact'||s.carrier!==0||s.phase==='carry')return
 if(s.phase==='read'||s.phase==='windup')drop.first??=s.step
 drop.inputs[s.step]={x:input.x||0,z:input.z||0}
}
const interval=Math.round(.30/TICK)
const windup=Math.ceil(.18/TICK)
export function schedule(s,drop){
 if(s.defend||s.kick||calls[s.concept].run||!s.verdict||drop?.first==null)return []
 if(!s.releaseInfo&&!['Sack','Throw clock expired'].includes(s.verdict.play))return []
 const actual=s.releaseInfo?Math.round(s.releaseInfo.time/TICK)-windup:null
 const deadline=s.contact?.from??s.verdict.time
 // On a sack or expired clock sample the time just before the pocket shut.
 // On throws keep the exact release and shift the grid for quick throws.
 const anchor=actual??Math.round(deadline/TICK)-windup-1
 const earlier=Math.min(actual==null?3:2,Math.floor((anchor-drop.first)/interval))
 const first=anchor<drop.first?drop.first:anchor-earlier*interval
 return Array.from({length:5},(_,i)=>{
  const command=first+i*interval
  return {command,time:(command+windup)*TICK,original:command===actual}
 })
}

// A fresh branch retains the recorded QB control through the earlier
// release, then uses the game's neutral movement. It never advances the
// live snap. Only the selected branch needs a full 30 Hz recording.
export function timedThrow(drop,row,i,record=false){
 const s=capture(drop.start)
 if(s.phase==='ready')snap(s)
 const frames=record?[capture(s)]:undefined
 let marker=null
 while(!s.verdict){
  if(s.step===row.command)throwTo(s,i)
  tick(s,s.carrier===0&&s.phase!=='carry'?drop.inputs[s.step]:undefined)
  if(s.throw?.t===s.time){
   const defender=s.players.slice(11).reduce((a,b)=>gap(a,s.players[i])<=gap(b,s.players[i])?a:b)
   marker=defender.number
  }
  if(record&&recordMoment(s))frames.push(capture(s))
 }
 const at=s.releaseInfo
 const result=s.verdict
 const stoppedBy=s.breakup??(result.turnover?s.carrier:s.tackler)
 return {kind:'timing',i,command:row.command,name:names[i]+' · '+row.time.toFixed(2)+'s',frames,
  verdict:result,release:at?.time??null,space:at?.space,pressure:at?.pressure,arrival:at?.atCatch,
  marker,defender:s.players[stoppedBy]?.number,caught:!!at&&s.catchTime!=null}
}
function gap(a,b){return Math.hypot(a.x-b.x,a.z-b.z)}

// Prefer an actual score or conversion to yardage. This is a retrospective
// ordering of outcomes for one seed, not a probability or an optimal policy.
export function rank(v){
 if(v.touch)return 4
 if(v.first)return 3
 if(v.turnover||v.safety)return 0
 return v.downs?1:2
}
export function compareOutcome(a,b){
 return rank(b)-rank(a)||(rank(a)?b.gain-a.gain:0)
}
export function bestRead(choices,preferred){
 return choices?.filter(a=>!a.kind||a.release!==null)
  .sort((a,b)=>compareOutcome(a.verdict,b.verdict)||Number(b.i===preferred)-Number(a.i===preferred))[0]
}
export function readLabel(v,tryPlay=false){
 if(tryPlay)return v.touch?'2PT':'NO'
 if(v.touch)return 'TD'
 if(v.turnover)return v.spot===0?'PICK 6':'INT'
 if(v.safety)return 'SFY'
 if(v.play==='Incomplete')return 'INC'
 if(v.play==='Broken up')return 'PBU'
 if(v.play==='Sack')return 'SACK'
 // A rounded gain can appear to reach the line to gain on fourth down.
 if(v.downs)return 'SHORT'
 const y=Math.round(v.gain)
 return (y>0?'+':'')+y
}
