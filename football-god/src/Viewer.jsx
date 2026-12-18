import React,{useState,useEffect,useRef} from 'react'
import {Play,Pause,SkipBack,SkipForward,Maximize,Minimize,RotateCcw,Layers,ScanLine,Camera,Eye,Focus,Moon,Sun,Check} from 'lucide-react'
import {timedSource,validSource} from './sources'
import {setup} from './scene'
import PlayerSamples from './PlayerSamples'
import {startAt,club,downText,label,num,gain,participation} from './data'
export function overlapNote(frame){
 const points=frame?.[3]||[]
 const pairs=points.flatMap(([t,n,d,l],i)=>points.slice(i+1).filter(p=>p[2]===d&&p[3]===l)
  .map(p=>club(t)+' #'+n+' / '+club(p[0])+' #'+p[1]))
 return pairs.length?'Same estimated spot · '+pairs.join(' · '):''
}
export function Plot({row,frame,large=false}){
 const x=startAt(row),points=frame?.[3]||[]
 const mark=(v,c,w=1)=>v!=null&&<path d={'M'+v+' 0v53.33'} stroke={c} strokeWidth={w}/>
 return <svg className={large?'flatField':'plot'} viewBox="-12 -2 124 57.33" aria-label="Field position from the offense's goal line">
 <rect x="-12" y="-2" width="124" height="57.33" fill="#192a22"/>
 <rect x="-10" width="120" height="53.33" fill="#284437" stroke="#a9cdb5" strokeWidth=".22"/>
 {Array.from({length:20},(_,i)=><rect key={i} x={5*i} y="0" width="5" height="53.33" fill={i%2?'#305637':'#355d3d'} stroke="#ccebc266" strokeWidth=".16"/>)}
 {Array.from({length:99},(_,i)=><path key={i} d={'M'+(i+1)+' .8v1M'+(i+1)+' 51.5v1M'+(i+1)+' 23v.85M'+(i+1)+' 29.4v.85'} stroke="#fff9" strokeWidth=".18"/>)}
 {[6,49].map(y=>Array.from({length:9},(_,i)=><text key={i+'-'+y} x={10*(i+1)} y={y} textAnchor="middle" fontSize="3.5" fontFamily="var(--display)" fontWeight="700" fill="#fff">{Math.min(i+1,9-i)*10}</text>))}
 {x!=null&&<>{mark(x,'#41c8ff',.65)}{+row.dist>0&&mark(Math.min(100,x+Number(row.dist)),'#f8d452',.65)}
 {row.y!=null&&!points.length&&row.y!==0&&mark(x+row.y,'#c1fa4b',1.1)}</>}
 {points.map(([t,n,d,l])=><g key={t+n}><circle cx={x+d} cy={l} r={large?1.6:1.1} stroke="white" strokeWidth=".25" fill={t==='SF'?'#df273b':'#1761d4'}/>{large&&<text x={x+d} y={l+.55} fill="white" fontSize="1.5" fontWeight="700" textAnchor="middle">{n}</text>}</g>)}
 </svg>
}
export function defaultLight(){
 try{return localStorage.getItem('fg-light')==='night'}catch{return false}
}
export function useLight(){
 const [night,change]=useState(defaultLight)
 return [night,()=>{try{localStorage.setItem('fg-light',night?'day':'night')}catch{}change(!night)}]
}
export default function Viewer({row:r,idx,setIdx,selected,setSelected,opponents}){
 const [camera,setCam]=useState('3D view'), [lines,setLines]=useState(true),[fallback,setFallback]=useState(false)
 const [playing,run]=useState(false),[speed,setSpeed]=useState(1),[expand,expandTo]=useState(false)
 const [night,toggleLight]=useLight(),[layers,setLayers]=useState(false),[tags,setTags]=useState(true)
 const ref=useRef(),scene=useRef(),player=useRef()
 const practice=r.phase==='LAB'
 const frames=r.frames||[],frame=frames[idx],view=r.views?.[idx]
 const common=opponents?.moments.filter(m=>m.r===r)
 const at=common?.find(m=>m.index===idx)
 const phases=frames.length?frames.map(f=>f[0]):r.views?.map((v,i)=>v[0]+' '+v[1])||[]
 const n=phases.length, canPlay=n>1,dt=r.frame_times?.[idx]
 const step=i=>{setIdx(i);if(practice)setSelected('')}
 const pick=i=>{step(i);run(false)}
 const focusMoment=i=>{
  setSelected('');pick(i)
  if(innerWidth<900||innerHeight<600)requestAnimationFrame(()=>{
    player.current?.querySelector('.screen')?.scrollIntoView({block:'nearest'})
  })
 }
 useEffect(()=>{
  try{scene.current=setup(ref.current,key=>setSelected(old=>old===key?'':key))}
  catch(err){console.warn('Using diagram view',err);setFallback(true)}
  return ()=>{scene.current?.dispose()}
 },[])
 useEffect(()=>{scene.current?.load(r,frame,camera,selected,lines,at)},[r,frame,camera,selected,lines,at])
 useEffect(()=>{scene.current?.settings(night,tags)},[night,tags])
 useEffect(()=>{run(false);player.current?.scrollTo(0,0)},[r])
 useEffect(()=>{
  if(selected){run(false);player.current?.querySelector('.story')?.scrollTo(0,0)}
 },[selected])
 useEffect(()=>{
  function hot(e){
   if(e.key==='Escape'){if(layers)setLayers(false);else expandTo(false)}
   if(e.target.closest('input,select,button,textarea,dialog'))return
   if(e.code==='Space'&&canPlay){e.preventDefault();if(idx===n-1)step(0);run(p=>!p)}
  }
  window.addEventListener('keydown',hot)
  return ()=>window.removeEventListener('keydown',hot)
 })
 useEffect(()=>{
  if(!playing)return
  const stop=scene.current?.pan(3200/speed)
  const tick=setTimeout(()=>{if(idx+1>=n)run(false);else step(idx+1)},(frames.length?3200:5200)/speed)
  return ()=>{clearTimeout(tick);stop?.()}
 },[playing,idx,speed,n,camera,selected,lines,r])
 const active=r.observations?.find(o=>o[0]+o[1]===selected)
 const context=participation.get(r.event)
 const notes=frames.length?r.views||[]:view?[view]:[]
 const missing=startAt(r)==null
 const description=r.exclude?'Only the original log lists this event. Excluded from totals.':r.k==='Timeout'?'Administrative event. The charged team is recorded.':r.film==='Unreviewed'?'This event has no sampled film yet. The field marks show recorded yard lines only.':'Only the observations below were recorded.'
 return <main className={'viewer'+(expand?' expanded':'')} ref={player}>
 <div className="screen" onPointerDown={e=>{if(!e.target.closest(".screenActions"))setLayers(false)}}>
 <div ref={ref} className="canvas"/>
 {fallback&&<Plot row={r} frame={frame} large/>}
 <div className="screenTop"><span className="status"><i/>{practice?'Illustration':selected&&!frame?.[3].some(p=>p[0]+p[1]===selected)?'No estimate · #'+(active?.[1]??'—'):frame?'Estimated positions':missing?'No field action':'Field position only'}</span>
 {!fallback&&<div className="screenActions"><div className="camGroup">{['3D view','Overhead'].map(v=><button className={camera===v?'active':''} key={v} onClick={()=>{setCam(v);scene.current.align()}}>{v}</button>)}</div>
 <button title="Cycle between low and end zone cameras" className={['Low','End zone'].includes(camera)?'active':''} onClick={()=>setCam(camera==='Low'?'End zone':'Low')}><Camera size={17}/>{['Low','End zone'].includes(camera)?camera:''}</button>
 <button title="Reset camera" onClick={()=>{setSelected('');scene.current.align()}}><RotateCcw size={16}/></button>
 <button title="View settings" aria-expanded={layers} className={layers?'active':''} onClick={()=>setLayers(!layers)}><Layers size={16}/></button>
 {layers&&<div className="viewPrefs">
 <button onClick={toggleLight} aria-pressed={night}>{night?<Moon size={15}/>:<Sun size={15}/>} Stadium lights {night&&<Check size={15}/>}</button>
 <button onClick={()=>setLines(!lines)} aria-pressed={lines}><ScanLine size={15}/> Yard lines {lines&&<Check size={15}/>}</button>
 <button onClick={()=>setTags(!tags)} aria-pressed={tags}><Eye size={15}/> Player labels {tags&&<Check size={15}/>}</button>
 </div>}</div>}</div>
 {missing&&<div className="fieldAlert">{description}</div>}
 <div className="lower"><span>{practice?'Formation study':frame?frame[1]+'  /  '+frame[2]+(dt!=null?'  ·  '+(dt>0?'+':'')+dt+'s':'')+'   ·   ±4 yd':r.spot&& !missing?club(r.t)+'   →   '+r.spot+'   ·   '+downText(r):r.event}</span>
 <span>{fallback?'Diagram mode':!frame?'No tracked positions':frame[3].length+' of 22 located'}</span></div>
 </div>
 <div className="transport">
 {canPlay?<><button className="play" title="Play sampled moments" onClick={()=>{if(idx===n-1)step(0);run(!playing)}}>{playing?<Pause fill="currentColor"/>:<Play fill="currentColor"/>}</button>
 <button title="Previous moment" onClick={()=>pick(idx-1)} disabled={!idx}><SkipBack size={15} fill="currentColor"/></button>
 <button title="Next moment" onClick={()=>pick(idx+1)} disabled={idx===n-1}><SkipForward size={15} fill="currentColor"/></button>
 <div className="timeline" data-long={n>4}>{phases.map((p,i)=><button key={i} className={idx===i?'on':''} title={p} aria-label={frames.length?p:'View '+(i+1)} aria-pressed={i===idx} onClick={()=>pick(i)}><i/><span>{frames.length?p:'View '+(i+1)}</span><b aria-hidden="true">{i+1}</b></button>)}</div>
 <select aria-label="Slide speed" value={speed} onChange={e=>setSpeed(+e.target.value)}>{[.5,1,1.5,2].map(v=><option key={v} value={v}>{v}×</option>)}</select></>:<div className="noTimeline"><ScanLine size={18}/>{frame?frame[0]+' · '+frame[1]+' · '+frame[2]:view?view[0]+'  ·  '+view[1]+' – '+view[2]:r.film+'  /  '+r.event}</div>}
 <button title={expand?'Exit expanded view':'Expand viewer'} onClick={()=>expandTo(!expand)}>{expand?<Minimize size={18}/>:<Maximize size={18}/>}</button>
 </div>
 <article className="story" key={r.event}>
 {!!common?.length&&<div className="pairFocus">
   <div><strong>{opponents.sf.name}</strong> · <strong>{opponents.opp.name}</strong>
    <small>{at?'~'+Math.round(at.gap)+' yd apart · ±4 yd per marker':'No shared position estimate for this frame'}</small>
   </div>
   {common.map(m=><button key={m.index} aria-pressed={m===at&&!selected} onClick={()=>focusMoment(m.index)}>{m.phase} · {m.stamp}</button>)}
  </div>}
 <div className="headline"><b className={'teamFlag '+((r.scoring_team||r.t)==='SF'?'sf':'')}>{club(r.scoring_team||r.t)}</b><h1>{label(r)}</h1></div>
 <div className="metas">Play {num(r)} <em/> Q{r.q} &nbsp; {r.clock} <em/> {downText(r)} <em/> {r.spot||'—'} {r.y!=null&&<><em/>{gain(r)} YD</>}</div>
 {overlapNote(frame)&&<p className="warn">{overlapNote(frame)}</p>}
 {active&&!practice&&frames.length>0&&<PlayerSamples row={r} active={active} idx={idx} jump={pick} clear={()=>setSelected('')}/>}
 {active&&(practice||!frames.length)&&<button className="selection" onClick={()=>setSelected('')}><Focus size={18}/><span><strong>{active[2]}</strong> · {active[3]}</span> ×</button>}
 {notes.map(([cam,a,b,txt],i)=><div key={i} className="obs"><b>{i+1}</b><p><strong>{validSource(r.view_sources?.[cam])?<a href={timedSource(r.view_sources[cam],a)} target="_blank" rel="noreferrer">{cam} ↗</a>:cam} <small>{a}–{b}</small></strong> {txt}</p></div>)}
 {!practice&&!notes.length&&<p>{description}</p>}
 {r.note&&<div className="note"><strong>{r.coach?'Record & reported account':'Event record'}</strong> {r.note}</div>}
 {r.segments?.map(([i,what,team,who,from,to,detail])=><p key={i} className="segment"><b>{i} · {what}</b> {team} {who} &nbsp; {from} {to?'→ '+to:''} {detail}</p>)}
 {r.flag&&<p className="warn">{r.flag}</p>}
 {r.review&&<p>Review · {r.review}</p>}
 {context?.offense_personnel&&<p>Listed personnel · {context.offense_personnel} against {context.defense_personnel}</p>}
 {!practice&&<div className="fine">{frames.length?'Estimated stills · ±1 second · generic figures · no interpolation. ':''}FTN Data via nflverse · CC BY-SA 4.0</div>}
 </article>
 </main>
}
