import React,{useEffect,useState,useRef} from 'react'
import {ArrowUpRight,ArrowLeftRight,ChevronRight,ChevronLeft,Link2,Unlink,RotateCcw,Play,Pause,Moon,Sun} from 'lucide-react'
import {byID,mapped,club,downText,result,gain,positionOf,viewAt,demo} from './data'
import {setup} from './scene'
import {Plot,useLight} from './Viewer'
import {Link} from './Library'
import './Compare.css'

const presets=[
 ['Interceptions','W01-044','W01-051'],
 ['Evans at the boundary','W01-074','W01-084'],
 ['Backfield action','W02-088','W02-097'],
 ['Red zone · 3rd & 4','W14-034','W14-133'],
 ['Right-side spacing','W14-102','W14-105'],
 ['Third & two','W14-108','W15-032'],
 ['McCaffrey targets','W15-032','W15-079'],
 ['Seattle opening drive','2025-REG-01-008','2025-REG-01-010']
].filter(([,a,b])=>[a,b].every(id=>byID.get(id)?.frames?.length))
const info=r=>[r.event,club(r.t)+' · '+result(r),r.y!=null?gain(r)+' yd':null].filter(Boolean).join('    ')
const pointName=(r,[team,n])=>r.observations?.find(a=>a[0]===team&&a[1]===n)?.[2]||team
const keyOf=([t,n])=>t+n
const sides=['A','B']
const phaseGroup=(f,i,r)=>demo?["Setup","Development","Finish"][i]:f[0]==='Setup'?'Setup':i<r.frames.length-1||['Exchange','Pocket','Release','Inside','Backfield','Rush','Crossers','Loose ball'].includes(f[0])?'Development':'Finish'
export function pairedFrames(a,b){
 // Find matching phases. A missing phase never inherits a position from its neighbor.
 return ['Setup','Development','Finish'].flatMap(phase=>{
  const perSide=[a,b].map(r=>r.frames.flatMap((f,i)=>phaseGroup(f,i,r)===phase?[i]:[]))
  return Array.from({length:Math.max(...perSide.map(list=>list.length))},(_,n)=>({phase,indices:perSide.map(list=>list[n]??-1)}))
 })
}

function Canvas({row,frame,camera,selected,select,channel,reset,night}){
 const mount=useRef(null),scene=useRef(null)
 const [flat,showFlat]=useState(false)
 useEffect(()=>{
  try{scene.current=setup(mount.current,select,channel)}
  catch{showFlat(true)}
  return ()=>scene.current?.dispose()
 },[])
 useEffect(()=>{scene.current?.settings(night,true)},[night])
 useEffect(()=>{if(frame)scene.current?.load(row,frame,camera,selected,true)},[row,frame,camera,reset,selected])
 return <div className="duoScreen">
  <div className="canvas" style={{visibility:frame?'visible':'hidden'}} ref={mount}/>
  {!frame?<div className="missingPhase">No sample for this phase</div>:flat?<Plot row={row} frame={frame} large/>:null}
 </div>
}

function Panel({side,row,idx,choose,channel,camera,reset,go,step,locked,night}){
 const [key,setKey]=useState('')
 const frame=row.frames[idx]
 const point=frame?.[3].find(p=>keyOf(p)===key)
 const active=point?key:''
 const view=viewAt(row,idx)
 const choosePoint=k=>setKey(old=>old===k?'':k)
 useEffect(()=>{setKey('')},[row,reset])
 const counts=['SF',row.opp].map(team=>[club(team),frame?.[3].filter(a=>club(a[0])===club(team)).length])
 const note=row.observations?.find(p=>keyOf(p)===active)
 return <section className="duoPanel">
  <div className="duoTop">
   <span className="duoLetter">{sides[side]}</span>
   <select aria-label={'Play '+sides[side]} value={row.event} onChange={e=>choose(e.target.value)}>
    {mapped.map(p=><option key={p.event} value={p.event}>{info(p)}</option>)}
   </select>
   <button className="link" onClick={()=>go(row.event)}>Film room <ArrowUpRight size={15}/></button>
  </div>
  <div className="duoInfo"><b>{club(row.t)} → {row.spot}</b><span>{downText(row)}</span><span>Q{row.q} {row.clock}</span><span>SF {row.sf_before} · {club(row.opp)} {row.opp_before}</span></div>
  <Canvas {...{row,frame,camera,selected:active,select:choosePoint,channel,reset,night}}/>
  <div className="duoPhases">{row.frames.map(([label],i)=><button key={i} className={idx===i?'current':''} onClick={()=>step(i)}>{label}{row.frame_times&&<small>{row.frame_times[i]>0?'+':''}{row.frame_times[i]}s</small>}</button>)}</div>
  {frame&&<div className="duoNote">
   <div className="duoSource">{view&&<Link href={row.view_sources?.[frame[1]]}>{frame[1]} · {frame[2]}</Link>}
   <span>{counts.map(([team,n])=>team+' '+n+'/11').join('  ·  ')}</span></div>
   <p>{view?.[3]||row.note}</p>
   {point&&<div className="duoFocus"><button onClick={()=>setKey('')}>×</button>
    <b>{club(point[0])} #{point[1]} · {pointName(row,point)}</b>
    <span>Depth {point[2]} yd · {point[3]} yd from left sideline</span>
    <p>{note?.[3]}</p></div>}
   <div className="duoPlayers">{frame[3].map(p=><button title={pointName(row,p)} className={(p[0]==='SF'?'sf':'opp')+(active===keyOf(p)?' current':'')} key={keyOf(p)} onClick={()=>choosePoint(keyOf(p))}>{p[1]} <small>{positionOf(row,p[0],p[1])}</small></button>)}</div>
  </div>}
  {!frame&&<p className="duoNote">This angle does not have a position estimate at {locked?'the matching phase':'this point'}. Choose a sampled moment above.</p>}
 </section>
}
export default function Compare({row,go}){
 const original=row.frames?row:mapped[0]
 const match=presets.find(([,a,b])=>original.event===a||original.event===b)
 const other=match?byID.get(match[1]===original.event?match[2]:match[1]):mapped.find(r=>r!==original)
 const [pair,setPair]=useState([original,other])
 const [cursor,seek]=useState(()=>pairedFrames(original,other)[0].indices),[locked,lock]=useState(true)
 const [camera,view]=useState('3D view'),[reset,refit]=useState(0),[run,play]=useState(false)
 const [night,toggle]=useLight()
 const bus=useRef({senders:[],linked:true})
 bus.current.linked=locked
 const phases=pairedFrames(...pair)
 const index=Math.max(0,phases.findIndex(p=>p.indices.every((v,i)=>v===cursor[i])))
 const indices=locked?phases[index].indices:cursor
 function both(a,b){
  play(false);setPair([a,b]);seek(pairedFrames(a,b)[0].indices);refit(v=>v+1)
 }
 function to(i){play(false);seek(phases[i].indices)}
 function step(side,i){
  play(false)
  if(locked)to(phases.findIndex(p=>p.indices[side]===i))
  else seek(cursor.map((v,j)=>j===side?i:v))
 }
 useEffect(()=>{
  if(!run)return
  const id=setTimeout(()=>{if(index===phases.length-1)play(false);else seek(phases[index+1].indices)},3300)
  return ()=>clearTimeout(id)
 },[index,run])
 return <div className="duo">
  <div className="duoTitle"><h1>Compare plays</h1>
   <select aria-label="Study pair" value={presets.find(([,a,b])=>pair[0].event===a&&pair[1].event===b)?.[0]||''} onChange={e=>{const [,a,b]=presets.find(p=>p[0]===e.target.value);both(byID.get(a),byID.get(b))}}>
    <option value="" disabled>Custom pair</option>{presets.map(([name])=><option key={name}>{name}</option>)}
   </select>
   <button className="basic" title="Swap plays" onClick={()=>both(pair[1],pair[0])}><ArrowLeftRight size={16}/></button>
   <div className="duoCams">{['3D view','End zone','Overhead','Low'].map(v=><button key={v} className={camera===v?'current':''} onClick={()=>view(v)}>{v}</button>)}</div>
   <button className="basic" title="Stadium lights" aria-pressed={night} onClick={toggle}>{night?<Moon size={15}/>:<Sun size={15}/>}</button>
   <button className="basic" title="Reset both cameras" onClick={()=>refit(v=>v+1)}><RotateCcw size={15}/></button>
  </div>
  <div className="duoControls">
   <button aria-pressed={locked} onClick={()=>{play(false);if(locked)seek(indices.map((v,j)=>v===-1?(index===0?0:pair[j].frames.length-1):v));else to(Math.max(0,phases.findIndex(p=>p.indices[0]===indices[0])));lock(!locked);refit(v=>v+1)}}>{locked?<Link2 size={16}/>:<Unlink size={16}/>}{locked?'Linked':'Independent'}</button>
   {locked?<><button aria-label="Earlier phase" disabled={!index} onClick={()=>to(index-1)}><ChevronLeft size={19}/></button>
   <button aria-label="Play comparisons" className="duoPlay" onClick={()=>{if(index===phases.length-1)seek(phases[0].indices);play(!run)}}>{run?<Pause size={14}/>:<Play size={14} fill="currentColor"/>}</button>
   <button aria-label="Later phase" disabled={index===phases.length-1} onClick={()=>to(index+1)}><ChevronRight size={19}/></button>
   <div className="duoRail">{phases.map((p,i)=><button key={i} className={i===index?'current':''} onClick={()=>to(i)}>{demo?['Formation','Front','Depth'][i]:p.phase}</button>)}</div></>:<span>Choose each moment separately. Drag either camera to orbit.</span>}
  </div>
  <div className="duoPair">{pair.map((r,i)=><Panel key={i} row={r} side={i} idx={indices[i]} camera={camera} locked={locked} reset={reset} night={night} go={go}
   step={j=>step(i,j)} choose={id=>i?both(pair[0],byID.get(id)):both(byID.get(id),pair[1])}
   channel={{attach:fn=>bus.current.senders[i]=fn,send:v=>{if(bus.current.linked)bus.current.senders[1-i]?.(v)}}}/>)}</div>
  <p className="fine">{demo?'Practice formations only.':'Positions are estimated within roughly four yards. Times are relative to each snap, with about one second of uncertainty. Linked views pair comparable phases, even when their times differ. Only sampled players appear.'}</p>
 </div>
}
