import {names,calls,TICK,nearest,PRESSURE_YARDS,tick,capture,throwTo} from './engine.js'
import {laneInput} from './laneRead.js'
import {protectionReview} from './protectionReview.js'
import {compareMoves} from './branches.js'
import {compareCalls} from './short.js'
import {schedule,timedThrow,compareOutcome} from './timing.js'

// Branches may begin on a release or cut that falls between two ordinary
// 30 Hz samples. Prefix only the original frames before that exact tick.
export function fullTape(original,branch){
 const start=branch.frames[0].step
 return start?original.filter(s=>s.step<start).concat(branch.frames):branch.frames
}
function moveOrigin(g){
 const live=g.record.filter(s=>s.phase==='carry'&&s.carrier>=0&&s.carrier<=5&&!s.contact&&!s.skill)
 return live[Math.min(6,live.length-1)]
}
export function hasDecisions(g,drill){
 const {s}=g
 return !!(s.verdict&&!s.kick&&(drill||g.moves?.length||g.choices?.length||g.routeChoices?.length||
   (g.drop&&schedule(s,g.drop).length)||moveOrigin(g)||s.defend))
}
export function decisionList(g,drill=false){
 const {s,record,alt}=g
 if(!s.verdict||s.kick)return []
 const items=[]
 const original={id:'live',group:'Recorded',name:'Your snap',frames:record,verdict:s.verdict,
   note:'Recorded input from this snap.'}
 const add=(group,branches,describe,note,repeat=()=>false)=>{
  for(const branch of branches||[]){
   if(!branch?.frames?.length)continue
   const item={id:group+'-'+items.length,group,name:describe(branch),verdict:branch.verdict,
    frames:fullTape(record,branch),start:branch.frames[0].step,note,repeat:repeat(branch),source:branch}
   items.push(item)
  }
 }
 if(drill)add('Play call',compareCalls(s),v=>v.name,'Both calls use automatic movement against the same front.',v=>v.concept===s.concept)
 if(s.defend){
  add('Coverage',g.choices,v=>v.name,'The offense reads each coverage again. All defenders move automatically.',v=>v.i===s.scheme)
 }else{
  add('Target',g.choices,v=>'Throw to '+names[v.i],'Same drop through release. The ball carrier runs automatically after the catch.',v=>v.i===s.releaseInfo?.target)
  add('Routes',g.routeChoices,v=>v.name,'Automatic drop from the snap. Same call, target and throw command.',v=>v.kind==='hot')
  if(!drill&&g.drop)add('Protection',protectionReview(s,g.drop),v=>v.name,
   'Same rush, routes and recorded QB input. Extra time after a sack does not create a new throw.',v=>v.selected)
  if(g.lanes)add('Run lane',g.lanes,v=>v.name,'One handoff, three aiming points. Each guide runs through the gap and then upfield.',v=>v.gate.index===g.laneChoice)
  const origin=g.cutPoint||moveOrigin(g)
  if(origin)add('Run after possession',g.moves||compareMoves(origin),v=>v.name+' at '+origin.time.toFixed(2)+'s',
   'Same play until the move. Steering then switches to automatic.',v=>v.kind===(s.skill?.kind||'none'))
  // Build just the selected timing tapes. Keeping all 25 long branches in
  // memory at once would needlessly penalize a phone reviewing one throw.
  if(g.drop)for(const slot of schedule(s,g.drop))for(let i=1;i<=5;i++){
   const name=names[i]+' · '+slot.time.toFixed(2)+'s'
   items.push({id:'timing-'+i+'-'+slot.command,group:'Throw timing',name,slot,i,start:0,
    note:'Times are planned releases. Recorded QB movement ends at the original drop. Pressure may prevent the throw.'})
  }
 }
 const current=alt&&items.find(v=>v.source===alt||(v.source?.kind==='protection'&&v.source.side===alt.side||
   v.source?.kind==='call'&&v.source.concept===alt.concept||
   v.slot&&alt.kind==='timing'&&v.i===alt.i&&v.slot.command===alt.command))
 const alternatives=items.filter(v=>!v.repeat&&v.verdict)
 const guided=alternatives.filter(v=>v.group==='Run lane').sort((a,b)=>compareOutcome(a.verdict,b.verdict))[0]
 const suggested=current||guided||alternatives.slice().sort((a,b)=>s.defend?compareOutcome(b.verdict,a.verdict):compareOutcome(a.verdict,b.verdict))[0]||items[0]
 if(!suggested)return []
 return [original,...items.map(v=>({...v,suggested:v===suggested}))]
}
export function materialize(g,item){
 if(item.id==='live')return {...item,frames:g.actual}
 const source=item.slot?timedThrow(g.drop,item.slot,item.i,true):item.source
 const start=source.frames[0],last=source.frames.at(-1)
 // Only the two chosen simulations need a full physics tape. Re-run
 // them with the same commands as their original engines, on those
 // exact ticks. For a late decision reuse the actual drop or carry.
 const frames=g.actual.slice(0,start.step)
 const sim=capture(start)
 const steering=source.kind==='timing'||source.kind==='protection'
 const command=Number.isFinite(last.throwAt)?Math.round((last.throwAt-.18)/TICK):-1
 frames.push(capture(sim))
 while(!sim.verdict){
  if(sim.step===command&&!sim.defend)throwTo(sim,last.commandTarget??last.target)
  tick(sim,source.kind==='lane'?laneInput(sim,source.gate):steering&&sim.carrier===0&&sim.phase!=='carry'?g.drop.inputs[sim.step]:undefined)
  frames.push(capture(sim))
 }
 return {...item,frames,verdict:sim.verdict,source}
}

export function markers(frames){
 const at=[]
 const add=(name,frame)=>{if(frame)at.push({name,step:frame.step,time:frame.time})}
 add('Snap',frames[0])
 add('Pressure',frames.find(s=>!calls[s.concept].run&&s.carrier===0&&!s.contact&&!s.throw&&nearest(s,0).distance<=PRESSURE_YARDS))
 add('Release',frames.find(s=>s.throw))
 add('Handoff',frames.find(s=>s.phase==='carry'&&!s.throw&&s.carrier===5))
 add('Catch',frames.find(s=>s.throw&&s.catchTime!=null&&s.carrier>=0&&s.carrier<11))
 add('Pick',frames.find(s=>s.throw&&s.carrier>=11))
 add('Move',frames.find(s=>s.skill))
 add('Contact',frames.find(s=>s.contact))
 add('Assist',frames.find(s=>s.assist))
 add('End',frames.at(-1))
 return at.sort((a,b)=>a.step-b.step)
}
// Merge on integer simulation ticks. The earlier snap stays frozen at its
// last recorded position. Neither pane can show a future catch or sack.
export function dualTape(left,right){
 const tapes=[left,right],cursor=[0,0]
 const steps=[...new Set(tapes.flatMap(v=>v.frames.map(f=>f.step)))].sort((a,b)=>a-b)
 const moments=tapes.map(v=>markers(v.frames))
 const rows=steps.map(step=>{
  const frames=tapes.map(({frames},i)=>{
   while(frames[cursor[i]+1]?.step<=step)cursor[i]++
   return frames[cursor[i]]
  })
  return {step,time:step*TICK,frames}
 })
 const separation=firstSeparation(rows)
 return {rows,moments,duration:rows.at(-1).time,separation}
}
// Match the same athlete across both tapes. Stop before either play
// freezes. This describes a visible difference, not a causal judgment.
export function firstSeparation(rows){
 for(const [index,{frames:[a,b]}] of rows.entries()){
  if(a.step!==b.step)break
  for(let i=-1;i<22;i++){
   const p=i<0?a.ball:a.players[i],q=i<0?b.ball:b.players[i]
   if(Math.hypot(p.x-q.x,p.z-q.z,(p.y||0)-(q.y||0))>=.5)
    return {index,who:i<0?'Ball':'#'+p.number}
  }
 }
 return null
}
export function rowAt(rows,step){
 let low=0,high=rows.length-1
 while(low<high){
  const mid=Math.ceil((low+high)/2)
  if(rows[mid].step<=step)low=mid
  else high=mid-1
 }
 return low
}
export function turningPoint({moments,rows}){
 const key=m=>m.filter(v=>!['Snap','End'].includes(v.name))
 const [a,b]=moments.map(key)
 const first=[...a,...b].sort((v,w)=>v.step-w.step).find(v=>!a.some(f=>f.name===v.name&&f.step===v.step)||!b.some(f=>f.name===v.name&&f.step===v.step))
 const at=first||a.find(m=>m.name==='Release')||a.at(-1)
 return at?rowAt(rows,at.step):Math.floor(rows.length/2)
}
export function describeFrame(s){
 if(s.verdict)return 'Final'
 if(s.phase==='contact')return 'Contact'
 if(s.phase==='flight')return 'In flight'
 if(s.phase==='carry')return 'Run'
 if(s.phase==='windup')return 'Throwing'
 if(s.phase==='fake')return 'Play fake'
 if(s.phase==='exchange')return 'Exchange'
 return s.phase==='snap'?'Snap':'Drop'
}
