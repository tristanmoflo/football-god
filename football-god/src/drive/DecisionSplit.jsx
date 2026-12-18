import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {ArrowLeftRight,ArrowRight,ChevronLeft,ChevronRight,Pause,Play,RotateCcw,X,Columns2} from 'lucide-react'
import {calls,names,nearest,TICK} from './engine'
import {gameView} from './render'
import {rushLeader} from './rushCam'
import {decisionList,materialize,dualTape,rowAt,turningPoint,describeFrame} from './decisions.js'
import {Radar} from './Radar'
import './split.css'

const clock=t=>t.toFixed(2)+'s'
const exact=t=>t.toFixed(3)+'s'
const gain=x=>(x>.049?'+':'')+x.toFixed(1)+' yd'
function outcome(v,attempt){
 if(attempt)return v.touch?'Two points':'Try failed'
 if(v.turnover||v.safety||v.touch)return v.title
 return v.play+' · '+gain(v.gain)+(v.first?' · 1st':v.downs?' · Downs':'')
}
function rusherGap(s,i){
 const qb=s.players[0],p=s.players[i]
 return '#'+p.number+' to QB · '+Math.hypot(p.x-qb.x,p.z-qb.z).toFixed(1)+' yd'
}
function measure(s){
 if(s.verdict)return 'Whistle · '+clock(s.time)
 if(s.phase==='flight')return names[s.target]+' · '+nearest(s,s.target).distance.toFixed(1)+' yd to defense'
 if(s.phase==='contact')return 'Contact · '+clock(s.contact.from)
 if(s.carrier>=11)return 'Return · #'+s.players[s.carrier].number
 if(s.carrier>=0)return (s.carrier===0?'QB':names[s.carrier])+' · '+nearest(s,s.carrier).distance.toFixed(1)+' yd to defense'
 return describeFrame(s)
}
function Select({side,item,options,other,choose,attempt}){
 return <div className={'dsPick ds'+side}><b>{side}</b>
  <select aria-label={'Decision '+side} value={item.id} onChange={e=>choose(e.target.value)}>
   {Object.entries(options).map(([group,items])=><optgroup key={group} label={group}>{items.map(o=>
    <option key={o.id} value={o.id} disabled={o.id===other.id}>{o.name}{o.repeat?' · automatic':''}</option>)}</optgroup>)}
  </select><span>{outcome(item.verdict,attempt)}</span>
 </div>
}
function Track({events,at,duration,jump,side}){
 return <div className={'dsTrack ds'+side}><b>{side}</b>
  <div className="dsLine">
   <i style={{width:100*events.at(-1).time/duration+'%'}}/>
   <span style={{left:100*at/duration+'%'}}/>
   {events.map(m=><button key={m.name} style={{left:100*m.time/duration+'%'}} title={side+' · '+m.name+' at '+clock(m.time)} aria-label={side+' '+m.name+' at '+clock(m.time)}
    onClick={()=>jump(m.step)} data-finished={m.time<=at}/>)}
  </div>
  <div className="dsMarkers">{events.slice(1).map(m=>
   <button key={m.name} onClick={()=>jump(m.step)}>{m.name} <strong>{clock(m.time)}</strong></button>)}</div>
 </div>
}
export function SplitButton({open}){
 return <button className="dsStart" onClick={open}><Columns2 size={16}/>Compare decisions</button>
}
export function DecisionSplit({game,drill,night,match,display,close,head,lesson,cue}){
 const dialog=useRef(null),stage=useRef(null),view=useRef(null),g=game
 const items=useMemo(()=>{
  const list=decisionList(g,drill)
  if(lesson)list[0]={...list[0],name:lesson.name,group:'Example'}
  return list
 },[g,drill,lesson])
 const [keys,select]=useState(()=>{
  const preferred=lesson&&items.find(o=>o.group===lesson.group&&o.name.startsWith(lesson.target))
  return [items[0].id,(preferred||items.find(o=>o.suggested)).id]
 })
 const groups=useMemo(()=>{
  const byGroup={}
  for(const item of items)(byGroup[item.group]??=[]).push(item)
  return byGroup
 },[items])
 const tapes=useMemo(()=>keys.map(id=>{
  const item=materialize(g,items.find(v=>v.id===id))
  const focus=lesson?.id==='protection'&&item.frames[0].players.find(p=>p.i>=11&&p.number===24)
  return {...item,rush:focus?focus.i:rushLeader(item.frames)}
 }),[keys,items,g,lesson])
 const replay=useMemo(()=>dualTape(...tapes),[tapes])
 const {rows,duration,moments,separation}=replay
 const keyMoment=useMemo(()=>{
  const assist=lesson?.id==='finish'&&moments.flat().find(v=>v.name==='Assist')
  return assist?rowAt(rows,assist.step+Math.round(.17/TICK)):turningPoint(replay)
 },[lesson,replay,moments,rows])
 const [at,seek]=useState(keyMoment)
 const index=Math.min(at,rows.length-1)
 const {time,frames}=rows[index]
 const [camera,angle]=useState(lesson?.camera||'Follow'),[rate,speed]=useState(.5)
 const [flat,showMap]=useState(!!display&&!display.current)
 const [playing,play]=useState(false),[size,resize]=useState(0)
 const [stacked,stack]=useState(false)
 const tick=useRef(0)
 const last=rows.length-1
 const jump=step=>{play(false);seek(rowAt(rows,step))}
 const nudge=inc=>{play(false);seek(i=>Math.max(0,Math.min(last,i+inc)))}
 const toggle=()=>{
  if(playing){play(false);return}
  if(index===last)seek(0)
  play(true)
 }
 function change(i,key){
  const next=keys.slice();next[i]=key
  play(false);select(next)
 }
 useLayoutEffect(()=>{
  const d=dialog.current
  d.showModal()
  let standalone
  try{
   if(!display)standalone=gameView(stage.current,game.s)
   view.current=(standalone||display?.current)?.sideBySide(stage.current)
  }catch{showMap(true)}
  const check=()=>{
   stack(stage.current.clientWidth<stage.current.clientHeight*1.14)
   resize(n=>n+1)
  }
  check()
  const observer=new ResizeObserver(check)
  observer.observe(stage.current)
  return ()=>{observer.disconnect();view.current?.dispose();standalone?.dispose();view.current=null;d.close()}
 },[display])
 useLayoutEffect(()=>{
  view.current?.show(frames,tapes,camera,night,match,stacked)
 },[frames,tapes,camera,size,stacked,night,match])
 useLayoutEffect(()=>{seek(keyMoment)},[replay,keyMoment])
 const cursor=useRef(index)
 cursor.current=index
 useEffect(()=>{
  if(!playing)return
  let prev=performance.now(),timeAt=rows[cursor.current].time
  const loop=t=>{
   timeAt+=Math.max(0,Math.min(.11,(t-prev)/1000))*rate
   prev=t
   const next=rowAt(rows,timeAt/TICK+1e-6)
   seek(next)
   if(next===last){play(false);return}
   tick.current=requestAnimationFrame(loop)
  }
  const blur=()=>play(false)
  window.addEventListener('blur',blur)
  tick.current=requestAnimationFrame(loop)
  return ()=>{window.removeEventListener('blur',blur);cancelAnimationFrame(tick.current)}
 },[playing,rate,rows])
 const frameKey=e=>{
  if(e.target.closest('input,select')||e.ctrlKey||e.altKey||e.metaKey)return
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){nudge(e.key==='ArrowRight'?1:-1);e.preventDefault()}
  if(e.key.toLowerCase()==='p'||e.key===' '&&!e.target.closest('button')){if(!e.repeat)toggle();e.preventDefault()}
 }
 const notes=[...new Set(tapes.filter(t=>t.id!=='live').map(t=>t.note))]
 const relevant=!lesson||tapes.some(t=>t.id==='live')&&tapes.some(t=>t.group===lesson.group&&t.name.startsWith(lesson.target))
 const {s}=game
 const raw=tapes[1].verdict.gain-tapes[0].verdict.gain
 const gap=Math.abs(raw)<.05?0:raw
 const net=!s.tryPlay&&tapes.every(t=>!t.verdict.turnover&&!t.verdict.safety)
 return <dialog className="ds" aria-label="Compare decisions" ref={dialog} onCancel={e=>{e.preventDefault();close()}} onKeyDown={frameKey}>
  <div className="dsWrap">
   <div className="dsTop">
    <h2>{head?'Replay library':'Compare decisions'}</h2>{head}<span>{calls[s.concept].name} · {s.shell}</span>
    {!flat&&<select value={camera} aria-label="Comparison camera" onChange={e=>angle(e.target.value)}>
     {['Follow','Locked',...(tapes.some(t=>t.frames.at(-1)?.contact)?['Tackle cam']:[]),'Field level','Pocket','Pass rush','Helmet','Sideline','Sky','Spacing','Ball cam'].map(v=><option key={v}>{v}</option>)}
    </select>}
    <button className="dsExit" aria-label="Close comparison" title="Return to your snap" onClick={close}><X size={20}/></button>
   </div>
   <div className="dsChoices">
    {tapes.map((item,i)=><Select key={i} side={i?'B':'A'} options={groups} item={item} other={tapes[1-i]} choose={v=>change(i,v)} attempt={s.tryPlay}/>)}
    <button className="dsSwap" aria-label="Swap decisions" onClick={()=>{play(false);select(v=>[v[1],v[0]])}}><ArrowLeftRight size={16}/></button>
   </div>
   <div className="dsField" ref={stage} data-stacked={stacked}>
    {frames.map((s,i)=><div className={'dsPane ds'+(i?'B':'A')} key={i}>
     {flat&&<Radar state={s} frames={tapes[i].frames} end={tapes[i].frames.indexOf(s)}/>}
     <div><b>{i?'B':'A'}</b><strong>{describeFrame(s)}</strong><small>{exact(s.time)}</small></div>
     <span>{!flat&&camera==='Tackle cam'&&s.contact?'#'+s.players[s.carrier].number+' vs #'+s.players[s.tackler].number+(s.assist?' + #'+s.players[s.assist.i].number:'')+' · '+gain((s.progress??s.ball.x)-s.contact.x):!flat&&camera==='Pass rush'?rusherGap(s,tapes[i].rush):measure(s)}</span>
    </div>)}
   </div>
   <div className="dsScrub">
    <button aria-label="Previous comparison frame" onClick={()=>nudge(-1)} disabled={!index}><ChevronLeft size={18}/></button>
    <button className="dsPlay" aria-label={playing?'Pause comparison':'Play comparison'} onClick={toggle}>{playing?<Pause size={17}/>:index===last?<RotateCcw size={17}/>:<Play size={16} fill="currentColor"/>}</button>
    <button aria-label="Next comparison frame" onClick={()=>nudge(1)} disabled={index===last}><ChevronRight size={18}/></button>
    <strong>{exact(time)} <small>/ {clock(duration)}</small></strong>
    <input type="range" min="0" max={last} value={index} aria-label="Comparison time" aria-valuetext={exact(time)} onChange={e=>{play(false);seek(+e.target.value)}}/>
    <select aria-label="Comparison speed" value={rate} onChange={e=>speed(+e.target.value)}>{[.15,.35,.5,.75,1,1.25].map(v=><option key={v} value={v}>{v}×</option>)}</select>
    <button className="dsTurn" onClick={()=>{play(false);seek(keyMoment)}}>Key moment <ArrowRight size={15}/></button>
   </div>
   <div className="dsTracks">
    {moments.map((events,i)=><Track key={i} events={events} at={time} duration={duration} jump={jump} side={i?'B':'A'}/>)}
   </div>
   <div className="dsNote">
    {separation&&<button className="dsFork" onClick={()=>{play(false);seek(separation.index)}} title="First time the ball or the same player is at least half a yard apart in the two simulations">First ½ yd apart · {separation.who} · {clock(rows[separation.index].time)}</button>}
    {net&&<strong>B − A &nbsp; {gain(gap)}</strong>}
    <span>{cue&&relevant&&<b>{cue} </b>}{notes.join(' ')} <em>{head?'Simulation only.':'Simulation only. Your result stands.'}</em></span>
   </div>
  </div>
 </dialog>
}
