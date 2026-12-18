import {unitName} from './lineups'
import React,{useEffect,useState,useRef} from 'react'
import {ArrowUpRight,ArrowLeftRight,ChevronRight,ChevronLeft,Link2,Unlink,RotateCcw,Play,Pause,Moon,Sun} from 'lucide-react'
import FilmMatches from './FilmMatches.jsx'
import PairReport,{DownReport} from './PairReport'
import {byID,mapped,rows,lineup,club,downText,result,gain,positionOf,viewAt,demo} from './data'
import {timedSource} from './sources'
import {setup} from './scene'
import {Plot,useLight,overlapNote} from './Viewer'
import {Link} from './Library'
import {pairedFrames,pairedTimes,phaseAddress,bookmarkedPhase} from './pairing'
import './Compare.css'

const hasClock=r=>!!r.frames?.length&&r.frame_times?.length===r.frames.length&&r.frame_times.every((t,i,v)=>Number.isFinite(t)&&(!i||t>=v[i-1]))
const choices=mapped.concat(rows.filter(r=>!r.frames&&r.season===2026&&lineup(r).length))
const enabled=new Set(choices.map(r=>r.event))

const presets=[
 ['Interceptions','W01-044','W01-051'],
 ['Goal-line scores','W06-027','W07-012'],
 ['McCaffrey in space','W07-008','W09-061'],
 ['Evans after the catch','W01-013','W06-019'],
 ['Atlanta opening drive','W07-006','W07-008'],
 ['Keeper and throw','W09-059','W09-061'],
 ['Denver late drive','W04-156','W04-159'],
 ['Evans on third down','W01-013','W01-016'],
 ['Fourth & two · coverage','W03-108','W10-117'],
 ['Third & ten · Lenoir','W04-159','W10-169'],
 ['Arizona · Wilson targets','W03-108','W03-113'],
 ['Seattle · loose balls','2025-REG-01-108','2025-REG-01-113'],
 ['Seattle · kick protection','2025-REG-01-108','2025-REG-01-126'],
 ['Third & twelve · pressure','W03-037','W11-022'],
 ['Mexico City · motion','W11-007','W11-008'],
 ['Raiders · first quarter','W09-010','W09-012'],
 ['Opening completions','W01-008','W01-009'],
 ['Evans · 3rd & 4','W01-008','W01-013'],
 ['Evans at the boundary','W01-074','W01-084'],
 ['Backfield action','W02-088','W02-097'],
 ['Red zone · 1st down','W14-032','W14-131'],
 ['Red zone · 2nd down','W14-033','W14-132'],
 ['Red zone · 3rd & 4','W14-034','W14-133'],
 ['Right-side spacing','W14-102','W14-105'],
 ['Third & two','W14-108','W15-032'],
 ['McCaffrey targets','W15-032','W15-079'],
 ['Fourth-quarter field goals','2025-REG-01-126','2025-REG-01-142'],
 ['Seattle · 4th & 2','2025-REG-01-103','2025-REG-01-121'],
 ['Seattle · TD passes','2025-REG-01-023','2025-REG-01-152'],
 ['Pearsall downfield','2025-REG-01-013','2025-REG-01-145'],
 ['Seattle opening drive','2025-REG-01-008','2025-REG-01-010'],
 ['Evans · 2nd & 10','W01-040','W11-039'],
 ['2nd & goal · run or pass','W01-036','W03-113'],
 ['Corum · first-down lanes','W01-022','W01-045'],
 ['Seattle · runs behind Ouzts','2025-REG-01-135','2025-REG-01-138'],
 ['Tonges in the red zone','2025-REG-01-147','2025-REG-01-152'],
 ['Runs at right guard','W01-069','W01-078'],
 ['Vikings · third and long','W11-046','W11-050'],
 ['One to go · handoff or pitch','W01-058','W11-051'],
 ['McCaffrey · short right','W01-072','2025-REG-01-085'],
 ['Seattle · final drive','2025-REG-01-157','2025-REG-01-160'],
 ['Rams · goal-line motion','W01-099','W01-100','shared'],
 ['Rams · play action to both flats','W01-091','W01-097','shared'],
 ['Saints · deep left vs Green','2025-REG-02-004','2025-REG-02-017','shared'],
 ['Granderson · run stop and sack','2025-REG-02-020','2025-REG-02-022','shared'],
 ['Seattle · short right on 1st & 10','2025-REG-01-098','2025-REG-01-146','shared'],
 ['Purdy · two scrambles left','W01-107','W01-109','shared'],
 ['Higbee · consecutive catches','W01-118','W01-119','shared'],
 ['McCaffrey · runs at left guard','2025-REG-01-065','2025-REG-01-066','shared'],
 ['Seattle · declined or enforced','2025-REG-01-048','2025-REG-01-133','shared'],
 ['Saints · two runs to the right','2025-REG-02-027','2025-REG-02-030','shared'],
 ['McCaffrey · quick out and corner','2025-REG-02-083','2025-REG-02-086','shared'],
 ['McCaffrey · right end vs New Orleans','2025-REG-02-042','2025-REG-02-057','shared'],
 ['Melbourne · two field goals','W01-123','W01-137','shared'],
 ['Melbourne · third down to the right','W01-129','W01-136','shared'],
 ['Rivers · closing carries','W01-143','W01-147','shared'],
 ['Seattle · same 22 up the middle','2025-REG-01-094','2025-REG-01-095','shared'],
 ['Robinson · consecutive carries','2025-REG-01-096','2025-REG-01-097','shared'],
 ['Seattle · two yards to go','2025-REG-01-099','2025-REG-01-102','shared'],
 ['Saints · same 22, pass and run','2025-REG-02-124','2025-REG-02-125','shared'],
 ['Saints · same 22 at right tackle','2025-REG-02-112','2025-REG-02-129','shared'],
 ['Saints · either side of the timeout','2025-REG-02-160','2025-REG-02-162','shared'],
 ['Saints · two third-and-ones','2025-REG-02-030','2025-REG-02-033','shared'],
 ['Saints · inside run to play action','2025-REG-02-032','2025-REG-02-033','shared'],
 ['Miami · shotgun fakes on second-and-ten','W02-003','W02-015','shared'],
 ['Miami · give or keep on second-and-eight','W02-005','W02-013','shared'],
 ['Purdy · two third-and-fives','2025-REG-01-041','W02-018','shared'],
 ['Miami and New Orleans · third-and-13','W02-010','2025-REG-02-054','shared'],
 ['Seattle · toss and wheel','2025-REG-01-026','2025-REG-01-028','shared'],
 ['Seattle · two tosses right','2025-REG-01-026','2025-REG-01-043','shared'],
 ['Seattle · fourth-down flag to first-and-goal','2025-REG-01-035','2025-REG-01-036','shared'],
 ['Saints · same kick units','2025-REG-02-034','2025-REG-02-050','shared'],
 ['Saints · Winters on third-and-long','2025-REG-02-039','2025-REG-02-054','shared'],
 ['Saints · Jones on second down','2025-REG-02-044','2025-REG-02-046','shared'],
 ['Saints · Pearsall against Yiadom','2025-REG-02-046','2025-REG-02-056','shared'],
 ['Miami · third-and-five to each back','W02-021','W02-036','shared'],
 ['Miami · two catches behind the line','W02-026','W02-036','shared'],
 ['Miami · third-and-nine to fourth-and-one','W02-031','W02-032','shared'],
 ['Seattle · Love and Purdy in space','2025-REG-01-049','2025-REG-01-064','shared'],
 ['Seattle · two short throws to Walker','2025-REG-01-054','2025-REG-01-056','shared'],
 ['Seattle · same SF eleven against Smith-Njigba','2025-REG-01-045','2025-REG-01-072','shared'],
 ['Saints · same 22 on the left side','2025-REG-02-064','2025-REG-02-066','shared'],
 ['Saints · Jennings short and deep with the same 22','2025-REG-02-075','2025-REG-02-079','shared'],
 ['Saints · Jones faces four twice','2025-REG-02-058','2025-REG-02-059','shared'],
 ['Miami and Seattle · third-and-goal retreats','W02-042','2025-REG-01-069','shared'],
 ['Miami · third down against five and three','W02-063','W02-078','shared'],
 ['Miami · two gains of 21 against four','W02-083','W02-085','shared'],
 ['Miami · consecutive first downs against six and four','W02-084','W02-085','shared'],
 ['Seattle · Darnold short left twice','2025-REG-01-090','2025-REG-01-092','shared'],
 ['Seattle · same 22 on two left-side throws','2025-REG-01-092','2025-REG-01-157','shared'],
 ['Seattle · both quarterbacks face five','2025-REG-01-089','2025-REG-01-092','shared'],
 ['Saints · same line under pressure against four','2025-REG-02-056','2025-REG-02-098','shared'],
 ['Saints · same 22 on third-and-six','2025-REG-02-079','2025-REG-02-117','shared'],
 ['Saints · third down against Cover 1','2025-REG-02-086','2025-REG-02-117','shared'],
 ['Saints · Pearsall and Bourne over the middle','2025-REG-02-111','2025-REG-02-114','shared'],
 ['Miami and New Orleans · red zone scores against five','W02-073','2025-REG-02-108','shared'],
 ['Seattle and New Orleans · field goal setups','2025-REG-01-081','2025-REG-02-118','shared'],
 ['Saints · four shared linemen, quick out vs sack','2025-REG-02-075','2025-REG-02-022','shared'],
 ['Seattle · Smith-Njigba wheels against Cover 4','2025-REG-01-028','2025-REG-01-074','shared'],
 ['Seattle · same 22, dig vs deep out','2025-REG-01-155','2025-REG-01-156','shared'],
 ['Seattle · out vs go from the same spot','2025-REG-01-156','2025-REG-01-157','shared'],
 ['Saints · second down, two throws behind the line','2025-REG-02-100','2025-REG-02-123','shared'],
 ['Saints · two scores from the three','2025-REG-02-108','2025-REG-02-148','shared'],
 ['Saints · Olave hitch vs wheel against Cover 1','2025-REG-02-121','2025-REG-02-147','shared'],
 ['Miami and New Orleans · 17 air yards on third-and-11','W02-083','2025-REG-02-131','shared'],
 ['Miami · Douglas on third down','W02-063','W02-118','shared'],
 ['Miami · two ways to move the chains on third-and-four','W02-111','W02-131','shared'],
 ['Saints · two first-down outs, Bourne and McCaffrey','2025-REG-02-151','2025-REG-02-124','shared'],
 ['Saints · same 22, Jennings corner vs slant','2025-REG-02-154','2025-REG-02-164','shared'],
 ['Saints · Bosa and Huff beat opposite edges','2025-REG-02-158','2025-REG-02-174','shared'],
 ['Saints · Cooks and Olave against Cover 6','2025-REG-02-167','2025-REG-02-169','shared'],
 ['Saints and Miami · Jones closes out two wins','2025-REG-02-178','W02-137','shared'],
 ['Arizona and Seattle · two six-yard catches vs Cover 3','2025-REG-03-003','2025-REG-01-141','shared'],
 ['Arizona · two one-yard runs, one conversion','2025-REG-03-004','2025-REG-03-005','shared'],
 ['Arizona · Conner and Benson on swing passes','2025-REG-03-009','2025-REG-03-013','shared'],
 ['Arizona and Seattle · Murray and Purdy escape right','2025-REG-03-011','2025-REG-01-022','shared'],
 ['Arizona and Los Angeles · 57 missed vs 56 made','2025-REG-03-014','W01-123','shared'],
 ['Arizona · McCaffrey on second down, right tackle vs middle','2025-REG-03-016','2025-REG-03-063','shared'],
 ['Arizona · Sweat closes on Jones, throw vs sack','2025-REG-03-017','2025-REG-03-033','shared'],
 ['Arizona · Conner on third and one, right guard vs left','2025-REG-03-021','2025-REG-03-060','shared'],
 ['Arizona · Higgins and McBride beat Cover 1','2025-REG-03-023','2025-REG-03-037','shared'],
 ['Arizona · Same 22, Murray scrambles vs throws on the move','2025-REG-03-026','2025-REG-03-029','shared'],
 ['Arizona · Same 22, Harrison at the sticks vs Benson underneath','2025-REG-03-040','2025-REG-03-045','shared'],
 ['Arizona · Murray escapes right vs left','2025-REG-03-011','2025-REG-03-042','shared'],
 ['Arizona · Ryland and Pineiro trade field goals','2025-REG-03-046','2025-REG-03-056','shared'],
 ['Arizona · Pearsall digs against Cover 1 and Cover 3','2025-REG-03-049','2025-REG-03-066','shared'],
 ['Arizona · Two 1.8-second throws against Cover 6','2025-REG-03-051','2025-REG-03-052','shared'],
 ['Arizona · Wilson stops McCaffrey on the toss and angle route','2025-REG-03-053','2025-REG-03-055','shared'],
 ['Arizona · Quick outs at three air yards, one first down','2025-REG-03-059','2025-REG-03-068','shared'],
 ['Arizona · McCaffrey gains five twice on third down, angle vs hitch','2025-REG-03-055','2025-REG-03-074','shared'],
 ['Arizona · Pineiro ties from 38 and takes the lead from 51','2025-REG-03-056','2025-REG-03-076','shared'],
 ['Arizona · McCaffrey on two 2.4-second throws, 2 vs 13 yards after catch','2025-REG-03-074','2025-REG-03-081','shared'],
 ['Arizona · Third and ten, Pearsall and Bourne on digs','2025-REG-03-066','2025-REG-03-084','shared'],
 ['Arizona · Harrison on first down, two deep digs against Cover 3','2025-REG-03-088','2025-REG-03-127','shared'],
 ['Arizona · Same 11 on third down, 13 air yards vs one','2025-REG-03-090','2025-REG-03-101','shared'],
 ['Arizona · Conner and McBride gain 15 and 14 after the catch, one first down','2025-REG-03-009','2025-REG-03-093','shared'],
 ['Arizona · Fourth down, Wilson at the sticks vs Pearsall deep','2025-REG-03-096','2025-REG-03-122','shared'],
 ['Arizona · Follow the outside blocks for Benson and McCaffrey','2025-REG-03-098','2025-REG-03-106','shared'],
 ['Arizona · Same 22, Ryland from 34 and 28 yards','2025-REG-03-046','2025-REG-03-102','shared'],
 ['Arizona · Pearsall on two 18-yard digs, Cover 1 vs 2-Man','2025-REG-03-049','2025-REG-03-104','shared'],
 ['Arizona · Same 11 for Jones, Bourne inside vs Pearsall outside','2025-REG-03-084','2025-REG-03-110','shared'],
 ['Arizona · Pearsall against Cover 1, out at ten yards vs go at 28','2025-REG-03-110','2025-REG-03-122','shared'],
 ['Arizona · Goal to go at the one, McCaffrey swing vs Juszczyk out','2025-REG-03-114','2025-REG-03-124','shared'],
 ['Arizona · Fourth down at the Arizona one, SF throws and Arizona punts','2025-REG-03-114','2025-REG-03-118','shared'],
 ['Miami · three rushers vs seven, catch vs grounding','W02-111','W02-114','shared']
].filter(([,a,b])=>[a,b].every(id=>enabled.has(id)))
// Some cuts start at different points in the play. Open these pairs on
// the first sample visible on both sides, leaving earlier frames seekable.
function openingPair(a,b,align=pairedFrames){
 const stops=align(a,b)
 const shared=presets.some(([,x,y,start])=>start==='shared'&&(
   (x===a.event&&y===b.event)||(x===b.event&&y===a.event)))
 const first=shared&&stops.find(stop=>stop.indices.every(i=>i>=0))
 return (first||stops[0]).indices
}
const info=r=>[r.event,club(r.t)+' · '+result(r),r.y!=null?gain(r)+' yd':null].filter(Boolean).join('    ')
const pointName=(r,[team,n])=>r.observations?.find(a=>a[0]===team&&a[1]===n)?.[2]||team
const keyOf=([t,n])=>t+n
const sides=['A','B']
function Personnel({row,other}){
 const group=lineup(row), against=lineup(other)
 if(!group.length)return null
 const compare=!!against.length&&row.game_id===other.game_id&&club(row.t)===club(other.t)
 return <details className="duoRoster" open={!row.frames}>
  <summary>{group[0].provider} lineup · {group.length} listed{compare?' · Changes highlighted':''}</summary>
  {['offense','defense'].map(side=>{
   const team=group.filter(p=>p.side===side)
   if(!team.length)return null
   const names=team.filter(p=>!compare||!against.some(v=>v.side===side&&v.gsis_id&&v.gsis_id===p.gsis_id))
   return <div key={side}>
    <b>{club(team[0].team)} {unitName(row,team[0])}</b>
    <div>{team.map((v,i)=><span key={i} title={v.reported_position?'Gamebook · '+v.position:undefined} className={compare&&names.includes(v)?'changed':''}>{v.jersey||'—'} {v.reported_position||v.position} <b>{v.full_name||'Unknown'}</b></span>)}</div>
    {!!compare&&<small>{names.map(p=>p.full_name).join(' · ')||'Same personnel'}</small>}
   </div>
  })}
  <p>Listed participants only. Positions on the field require separate film evidence.</p>
 </details>
}

function Canvas({row,frame,camera,selected,select,channel,reset,night,stamp}){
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
  {!frame?<div className="missingPhase">{stamp?'No sample at '+stamp:'No sample for this phase'}</div>:flat?<Plot row={row} frame={frame} large/>:null}
 </div>
}

function Panel({side,row,other,idx,choose,channel,camera,reset,go,step,locked,night,stamp}){
 const [key,setKey]=useState('')
 const frame=row.frames?.[idx]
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
    {choices.map(p=><option key={p.event} value={p.event}>{info(p)}{p.frames?'':' · Lineup'}</option>)}
   </select>
   <button className="link" onClick={()=>go(row.event)}>Film room <ArrowUpRight size={15}/></button>
  </div>
  <div className="duoInfo"><b>{club(row.t)} → {row.spot}</b><span>{downText(row)}</span><span>Q{row.q} {row.clock}</span><span>SF {row.sf_before} · {club(row.opp)} {row.opp_before}</span></div>
  {row.frames?<Canvas {...{row,frame,camera,selected:active,select:choosePoint,channel,reset,night,stamp}}/>:<div className="duoUnavailable"><Plot row={row}/><span>Recorded field position · No mapped film for this play</span></div>}
  <Personnel row={row} other={other}/>
  <div className="duoPhases">{row.frames?.map(([label],i)=><button key={i} aria-current={idx===i?'step':undefined} className={idx===i?'current':''} onClick={()=>step(i)}>{label}{row.frame_times&&<small>{row.frame_times[i]>0?'+':''}{row.frame_times[i]}s</small>}</button>)}</div>
  {frame&&<div className="duoNote">
   <div className="duoSource">{view&&<Link href={timedSource(row.view_sources?.[frame[1]],frame[2])}>{frame[1]} · {frame[2]}</Link>}
   <span>{counts.map(([team,n])=>team+' '+n+'/11').join('  ·  ')}</span></div>
   <p>{view?.[3]||row.note}</p>
   {overlapNote(frame)&&<p className="warn">{overlapNote(frame)}</p>}
   {point&&<div className="duoFocus"><button onClick={()=>setKey('')}>×</button>
    <b>{club(point[0])} #{point[1]} · {pointName(row,point)}</b>
    <span>Depth {point[2]} yd · {point[3]} yd from left sideline</span>
    <p>{note?.[3]}</p></div>}
   <div className="duoPlayers">{frame[3].map(p=><button title={pointName(row,p)} className={(p[0]==='SF'?'sf':'opp')+(active===keyOf(p)?' current':'')} key={keyOf(p)} onClick={()=>choosePoint(keyOf(p))}>{p[1]} <small>{positionOf(row,p[0],p[1])}</small></button>)}</div>
  </div>}
  {!frame&&row.frames&&<p className="duoNote">This angle does not have a position estimate at {stamp||(locked?'the matching phase':'this point')}. Choose a sampled moment above.</p>}
 </section>
}
// A bookmark contains only play keys and the selected stop. The browser
// resolves them against its own local archive when the page opens.
export function readPair(hash){
 const [kind,a,b,mode,value,anchor]=hash.slice(1).split('/')
 if(kind!=='compare'||!enabled.has(a)||!enabled.has(b))return null
 const first=byID.get(a),second=byID.get(b)
 const timed=mode==='time'&&!demo&&[first,second].every(hasClock)
 const items=(timed?pairedTimes:pairedFrames)(first,second)
 const stop=timed?items.find(({indices:[i,j]})=>(i<0?second.frame_times[j]:first.frame_times[i])===Number(value)):bookmarkedPhase(first,second,items,value,anchor)
 return {first,second,sync:timed?'time':'phase',cursor:(stop||items[0]).indices,hash}
}
const cameras=['3D view','End zone','Overhead','Low']
export function initialComparison(row){
 const original=enabled.has(row.event)?row:mapped[0]
 const match=presets.find(([,a,b])=>original.event===a||original.event===b)
 const other=match?byID.get(match[1]===original.event?match[2]:match[1]):mapped.find(r=>r!==original)
 const cursor=openingPair(original,other)
 const items=pairedFrames(original,other)
 const step=items.findIndex(p=>p.indices.every((v,i)=>v===cursor[i]))
 return '#compare/'+original.event+'/'+other.event+'/'+phaseAddress(items,step)
}
export default function Compare({row,go,bookmark,resume,openLine,openTargets}){
 const {first:original,second:other}=bookmark||readPair(initialComparison(row))
 const [pair,setPair]=useState([original,other])
 const independent=Array.isArray(resume?.independent)&&resume.independent.length===2&&pair.every((p,i)=>{
  const idx=resume.independent[i]
  return p.frames?Number.isInteger(idx)&&idx>=0&&idx<p.frames.length:idx===-1
 })
 const [cursor,seek]=useState(()=>independent?resume.independent:bookmark?.cursor||openingPair(original,other))
 const [locked,lock]=useState(!independent)
 const [camera,view]=useState(cameras.includes(resume?.camera)?resume.camera:cameras[0]),[reset,refit]=useState(0),[run,play]=useState(false)
 const [night,toggle]=useLight()
 const bus=useRef({senders:[],linked:true})
 bus.current.linked=locked
 const [sync,chooseSync]=useState(bookmark?.sync||'phase')
 const canTime=!demo&&pair.every(hasClock)
 const timed=canTime&&sync==='time'
 const phases=timed?pairedTimes(...pair):pairedFrames(...pair)
 const index=Math.max(0,phases.findIndex(p=>p.indices.every((v,i)=>v===cursor[i])))
 const indices=locked?phases[index].indices:cursor
 const stop=timed?(pair[0].frame_times[indices[0]]??pair[1].frame_times[indices[1]]):index
 const href='#compare/'+pair[0].event+'/'+pair[1].event+'/'+(timed?'time/'+stop:phaseAddress(phases,index))
 const inspect=(id,frame)=>go(id,href,{camera,independent:locked?null:cursor},frame)
 // Keep the address copyable while seeking or replacing one side. The
 // history entry preceding this comparison still points to the film list.
 useEffect(()=>{
  if(!location.hash.startsWith('#compare/'))return
  const filters={camera,independent:locked?null:cursor}
  const prior=history.state?.route===location.hash?history.state:{}
  if(location.hash===href&&JSON.stringify(prior.filters)===JSON.stringify(filters))return
  try{
   history.replaceState({...prior,route:href,event:pair[0].event,filters},'',href)
  }catch{
   // Browsers can throttle history writes during rapid scrubbing.
  }
 },[href,locked,cursor,camera])
 function changeSync(mode){
  play(false)
  const side=indices[0]>=0?0:1
  const sequence=(mode==='time'?pairedTimes:pairedFrames)(...pair)
  const match=sequence.find(p=>p.indices[side]===indices[side])
  seek((match||sequence[0]).indices)
  chooseSync(mode)
 }
 function both(a,b){
  play(false);bus.current.orbit=null
  const align=sync==='time'&&hasClock(a)&&hasClock(b)?pairedTimes:pairedFrames
  setPair([a,b]);seek(locked?openingPair(a,b,align):[a,b].map(r=>r.frames?.length?0:-1));refit(v=>v+1)
 }
 function toggleLink(){
  play(false);bus.current.orbit=null
  if(locked)seek(indices.map((v,j)=>{
   if(v!==-1||!pair[j].frames)return v
   for(let delta=1;delta<phases.length;delta++){
    for(const n of [index-delta,index+delta]){
     const position=phases[n]?.indices[j]
     if(position>=0)return position
    }
   }
   return 0
  }))
  else{
   const side=indices[0]>=0?0:1
   to(Math.max(0,phases.findIndex(p=>p.indices[side]===indices[side])))
  }
  lock(!locked);refit(v=>v+1)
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
   {locked&&<a href={href} className="basic" target="_blank" rel="noreferrer" title="Open this comparison in a new tab" aria-label="Open this comparison in a new tab"><ArrowUpRight size={16}/></a>}
   <button className="basic" title="Swap plays" onClick={()=>both(pair[1],pair[0])}><ArrowLeftRight size={16}/></button>
   <div className="duoCams">{cameras.map(v=><button key={v} aria-pressed={camera===v} className={camera===v?'current':''} onClick={()=>{bus.current.orbit=null;view(v);refit(n=>n+1)}}>{v}</button>)}</div>
   <button className="basic" title="Stadium lights" aria-pressed={night} onClick={toggle}>{night?<Moon size={15}/>:<Sun size={15}/>}</button>
   <button className="basic" title="Reset both cameras" onClick={()=>{bus.current.orbit=null;refit(v=>v+1)}}><RotateCcw size={15}/></button>
  </div>
  <div className="duoControls">
   <button aria-pressed={locked} onClick={toggleLink}>{locked?<Link2 size={16}/>:<Unlink size={16}/>}{locked?'Linked':'Independent'}</button>
   {locked?<>{canTime&&<select aria-label="Align plays by" value={sync} onChange={e=>changeSync(e.target.value)}>
    <option value="phase">Play phase</option><option value="time">Snap clock</option>
   </select>}<button aria-label="Earlier phase" disabled={!index} onClick={()=>to(index-1)}><ChevronLeft size={19}/></button>
   <button aria-label={run?'Pause comparisons':'Play comparisons'} className="duoPlay" disabled={phases.length===1} onClick={()=>{if(index===phases.length-1)seek(phases[0].indices);play(!run)}}>{run?<Pause size={14}/>:<Play size={14} fill="currentColor"/>}</button>
   <button aria-label="Later phase" disabled={index===phases.length-1} onClick={()=>to(index+1)}><ChevronRight size={19}/></button>
   <div className="duoRail">{phases.map((p,i)=><button key={i} aria-current={i===index?'step':undefined} className={i===index?'current':''} onClick={()=>to(i)}>{demo?['Formation','Front','Depth'][i]:phases.length>3?p.phase.replace('Development','Mid'):p.phase}</button>)}</div></>:<span>Choose each moment separately. Drag either camera to orbit.</span>}
  </div>
  {!demo&&<FilmMatches key={pair[0].event} source={pair[0]} other={pair[1]} compare={both}/>}
  {!demo&&<DownReport key={pair[0].event} pair={pair} compare={both}/>}
  {!demo&&<PairReport pair={pair} openLine={openLine} openTargets={openTargets}/>}
  {pair.some(r=>r.down==='3'&&+r.dist===1)&&<a className="shortLink compareDrill" href="#short">Practice third &amp; short <ArrowUpRight size={14}/></a>}
  <div className="duoPair">{pair.map((r,i)=><Panel key={i} stamp={locked&&timed?phases[index].phase:null} row={r} side={i} other={pair[1-i]} idx={indices[i]} camera={camera} locked={locked} reset={reset} night={night} go={id=>inspect(id,indices[i])}
   step={j=>step(i,j)} choose={id=>i?both(pair[0],byID.get(id)):both(byID.get(id),pair[1])}
   channel={{attach:fn=>bus.current.senders[i]=fn,last:()=>bus.current.linked&&bus.current.orbit,
    send:v=>{if(bus.current.linked){bus.current.orbit=v;bus.current.senders[1-i]?.(v)}}}}/>)}</div>
  <p className="fine">{demo?'Practice formations only.':'Positions are estimated within roughly four yards. Times are relative to each snap, with about one second of uncertainty. Snap clock pairs equal recorded times. Play phase pairs similar moments that can occur at different times. Unmatched samples stay blank. Body poses are illustrative.'}</p>
 </div>
}
