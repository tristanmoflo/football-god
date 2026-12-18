import React,{useState,useEffect,useMemo,useRef,useLayoutEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {Search,Clapperboard,ChartNoAxesColumnIncreasing,Users,Files,ChevronDown,ChevronRight,ChevronLeft,X,SlidersHorizontal,Columns2,FolderOpen,Gamepad2} from 'lucide-react'
import '@fontsource/barlow-condensed/latin-800-italic.css'
import '@fontsource/barlow-condensed/latin-700-italic.css'
import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/inter/latin-700.css'
import './style.css'
import {rows,byID,club,seasons,seasonWeek,games,gain,num,downText,result,label,matches,hosted,demo,mapped,files} from './data'
import LineStudy from './LineStudy.jsx'
import {lessonRun} from './drive/laneRead.js'
import Rushing,{runTrial} from './Rushing.jsx'
import TargetStudy from './TargetStudy.jsx'
import StudySync from './StudySync.jsx'
import SharedFilm,{sharedPairs} from './SharedFilm.jsx'
import ShortStudy from './ShortStudy.jsx'
import {shortSpot} from './shortStudy.js'
import Compare,{readPair,initialComparison} from './Compare'
import Practice from './drive/Practice.jsx'
import {loadMatch,saveMatch,newMatch} from './drive/match'
import {trialFrom} from './drive/series'
import {practiceLog} from './drive/practice'
import Coverage from './Coverage.jsx'
import Pocket from './Pocket.jsx'
import Box from './Box.jsx'
import Rematch from './Rematch.jsx'
import Opponent from './Opponent.jsx'
import ReplayLibrary,{replayTrial} from './drive/ReplayLibrary.jsx'
import {lessonRoute} from './drive/lessons'
import GameRoom from './drive/GameRoom.jsx'
import Game from './Game'
import Viewer from './Viewer'
import Analysis from './Analysis.jsx'
import Insights from './Insights'
import Forecast from './Forecast.jsx'
import {Players,Evidence} from './Library'
import {replaceStudy,forgetStudy} from './loader'
function Index({row:r,pick,close}){
 const [q,search]=useState(''),[side,team]=useState(''),[kind,show]=useState(''),[period,quarter]=useState('')
 const [shut,fold]=useState([])
 const list=useRef(),active=useRef()
 const game=games.get(r.game_id)
 const filtered=game.filter(p=>(!side||side===p.t)&&(!period||p.q==period)&&matches(p,q)&&(!kind||(
 kind==='Film'?p.film==='Partial':kind==='3D'?p.frames:kind==='Scores'?p.points:kind==='Coaches'?p.coach:p.k===kind)))
 useLayoutEffect(()=>{
  if(!active.current)return
  const el=list.current,btn=active.current
  el.scrollTop=btn.offsetTop-el.clientHeight*.38
 },[r.event,q,side,kind,period,shut])
 function reset(){search('');team('');show('');quarter('');fold([])}
 return <aside className="aside index">
 <div className="bar"><h2>Play index <small>{filtered.length}</small></h2><button title="Clear filters" onClick={reset}><SlidersHorizontal size={16}/></button><button className="phone" aria-label="Close play index" onClick={close}><X size={19}/></button></div>
 <label className="searchField"><Search size={15}/><input value={q} onChange={e=>search(e.target.value)} placeholder="Search this game" aria-label="Search this game"/>{q&&<button onClick={()=>search('')}><X size={13}/></button>}</label>
 <div className="filters"><select aria-label="Quarter" value={period} onChange={e=>quarter(e.target.value)}><option value="">All Qtrs</option>{[...new Set(game.map(x=>x.q))].map(x=><option value={x} key={x}>Q{x}</option>)}</select>
 <select aria-label="Play type" value={kind} onChange={e=>show(e.target.value)}><option value="">All plays</option>{['Film','3D','Scores','Coaches',...new Set(game.map(p=>p.k))].map(k=><option key={k}>{k}</option>)}</select>
 <select aria-label="Play team" value={side} onChange={e=>team(e.target.value)}><option value="">Both</option><option>SF</option><option value={r.opp}>{club(r.opp)}</option></select></div>
 <div className="playRow columns"><span>#</span><span>Team</span><span>Clock</span><span>Outcome</span><span>Yds</span></div>
 <div ref={list} className="playList">
 {Array.from(new Set(filtered.map(p=>p.q))).map(n=>{
 const subset=filtered.filter(x=>x.q===n),hidden=shut.includes(n)
 return <React.Fragment key={n}><button className="quarter" onClick={()=>fold(hidden?shut.filter(k=>k!==n):[...shut,n])}>{hidden?<ChevronRight size={15}/>:<ChevronDown size={15}/>}{n===5?'Overtime':'Quarter '+n}<small>{subset.length}</small></button>
 {!hidden&&subset.map(p=><button key={p.event} data-id={p.event} ref={p===r?active:null} title={label(p)} className={'playRow '+(p===r?'chosen':'')} onClick={()=>pick(p.event)}><span>{num(p)}</span><span>{club(p.t)}</span><span>{p.clock}</span><span>{result(p)}{p.film==='Partial'&&<i title="Film reviewed in part"/>}</span><span>{gain(p)}</span></button>)}</React.Fragment>
 })}
 {!filtered.length&&<div className="empty">No plays match.<br/><button className="link" onClick={reset}>Clear filters</button></div>}
 </div>
 <div className="indexFoot"><i/>Partial film review <button className="link" onClick={()=>{reset();show('Film')}}>Show</button></div>
 </aside>
}
function Finder({go,close,initial}){
 const [cap,more]=useState(initial==='3D'?Math.max(100,mapped.length):100),[s,set]=useState(''), [only3D,choose3D]=useState(initial==='3D')
 const list=only3D?rows.filter(r=>r.frames&&matches(r,s)):s?rows.filter(r=>matches(r,s)):rows.filter(r=>r.frames||r.film==='Partial')
 const dialog=useRef()
 useEffect(()=>{dialog.current.showModal()},[])
 return <dialog ref={dialog} onCancel={close} onClick={e=>{if(e.target===dialog.current)close()}}>
 <div className="finder"><label className="searchField"><Search/><input autoFocus value={s} placeholder="Find a play, player or concept" onChange={e=>set(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&list[0])go(list[0].event)}}/><button aria-label="Close search" onClick={close}><X size={18}/></button></label>
 <div className="bar"><h3>{s||only3D?list.length+' results':'Film selections'}{demo?' · Practice':' · Both seasons'}</h3><button onClick={()=>choose3D(!only3D)} className="link">{only3D?'Show all':'3D only'}</button></div>
 <nav>{list.slice(0,cap).map(p=><button key={p.event} onClick={()=>go(p.event)}><b>{p.event}</b><span>{label(p)}<small>{p.season} · SF / {club(p.opp)} · Q{p.q} {p.clock} {p.frames?' · 3D':''}</small></span><ChevronRight size={16}/></button>)}
 {list.length>cap&&<button className="link" onClick={()=>more(n=>n+100)}>Show {Math.min(100,list.length-cap)} more results</button>}</nav></div></dialog>
}
const trialKey=s=>[s.seed,s.down,s.distance,s.spot,s.concept,s.defend,s.defender,s.scheme,...(s.readBlocks?['read']:[]),...(s.adjustment?[JSON.stringify(s.adjustment)]:[])].join('/')
const reports={'#shared':'Shared film','#short-study':'Short yardage','#box':'Box count','#practice':'Practice','#trends':'Decision trends','#forecast':'Pre-snap','#game':'Game report','#scout':'Opponent scout','#coverage':'Study coverage','#rush':'Pass rush','#line':'O-line','#targets':'Targets','#rushing':'Run game','#rematches':'Rematches'}
const noteRoutes={'#gameplan':'SF-Gameplan.md','#film-queue':'Film-queue.md'}
const fileRoute=name=>Object.keys(noteRoutes).find(k=>noteRoutes[k]===name)||'#evidence/'+encodeURIComponent(name)
function fileAt(hash){
 if(!demo&&(hash.startsWith('#evidence/')||noteRoutes[hash]))return files.find(name=>fileRoute(name)===hash)
}
function readLocation(){
 const hash=location.hash
 const documentName=fileAt(hash)
 const pair=readPair(hash)
 const source=!demo&&hash.startsWith('#short/')?byID.get(hash.slice(7)):undefined
 const scenario=shortSpot(source)?source:null
 const short=hash==='#short'||!!scenario
 const tab=documentName?'Evidence':pair?'Compare':hash==='#players'?'Players':(hash==='#drive'||hash==='#cutback'||hash==='#match'||short||lessonRoute(hash))?'Drive':reports[hash]&&(!demo||hash==='#practice')?'Insights':'Film room'
 const saved=history.state?.route===hash&&(tab!=='Film room'||history.state.matches||Number.isInteger(history.state.frame))?history.state:null
 const play=scenario||pair?.first||byID.get(saved?.event)||byID.get(hash.slice(1))||byID.get('W01-044')||rows[0]
 let retry=hash==='#drive'&&saved?.trial?practiceLog().rows.find(s=>trialKey(s)===saved.trial):null
 if(hash==='#cutback')retry=lessonRun
 if(!demo&&hash==='#drive'&&saved?.runEvent)retry=runTrial(saved.runEvent)
 if(hash==='#drive'&&saved?.replay)retry=replayTrial(saved.replay)
 if(hash==='#drive'&&Number.isInteger(saved?.snap)){
  const game=loadMatch()
  if(game?.over&&game.seed===saved.gameSeed)retry=trialFrom(game,saved.snap)
 }
 const frame=tab==='Film room'&&play.event===saved?.event&&Number.isInteger(saved.frame)&&play.frames?.[saved.frame]?saved.frame:0
 const library=lessonRoute(hash)?{choice:hash.split('/')[1]||saved?.clip}:null
 return {tab,pair,frame,library,documentName,report:reports[hash]||'Study coverage',game:hash==='#match',short,scenario,play,saved,retry}
}
function App(){
 const [entry,enter]=useState(readLocation)
 const [r,set]=useState(entry.play)
 const [retry,repeat]=useState(entry.retry)
 function practice(snap,origin,source){
  if(source){set(source);setIdx(0);setSelected('')}
  history.pushState({route:'#drive',event:r.event,...(origin||{trial:snap?trialKey(snap):null})},'','#drive')
  enter({tab:'Drive',play:source||r,game:false})
  repeat(snap||null);nav('Drive');window.scrollTo(0,0)
 }
 const [tab,nav]=useState(entry.tab),[dialog,find]=useState(false),[drawer,open]=useState(false)
 const [report,setReport]=useState(entry.tab==='Insights'?entry.report:'Decision trends')
 useLayoutEffect(()=>{
  if(tab===entry.tab&&(!reports[location.hash]||report===entry.report))return
  if(entry.documentName||location.hash==='#players'||lessonRoute(location.hash)||location.hash.startsWith('#compare/')||location.hash==='#cutback'||location.hash==='#drive'||location.hash==='#match'||location.hash==='#short'||location.hash.startsWith('#short/')||reports[location.hash]){
   history.replaceState(null,'','#'+r.event)
   enter({tab:'Film room',play:r})
  }
 },[tab,report,entry,r])
 const [folder,setFolder]=useState(false)
 const [focus,file]=useState(entry.documentName?{file:entry.documentName,query:entry.saved?.query}:null)
 const [idx,setIdx]=useState(entry.frame),[selected,setSelected]=useState('')
 const saved=entry.saved?.route===location.hash?entry.saved:null
 useLayoutEffect(()=>{
  if(tab==='Film room'&&saved?.matches&&r.event===saved.event){
   const menu=document.querySelector('.analysis .filmMatches')
   const {id,list,panel}=saved.matches
   const target=Array.from(menu?.querySelectorAll('a')||[]).find(a=>a.dataset.match===id)
   if(target){
    menu.open=true
    menu.closest('.sideBody')?.scrollTo(0,list||0)
    menu.closest('.analysis')?.scrollTo(0,panel||0)
    window.scrollTo(0,saved.scroll||0)
    target.focus({preventScroll:true})
    target.scrollIntoView({block:'nearest'})
    return
   }
  }
  if(Number.isFinite(saved?.workspace))document.querySelector('.workspace')?.scrollTo(0,saved.workspace)
  if(Number.isFinite(saved?.scroll))window.scrollTo(0,saved.scroll)
  else if(innerWidth<900)window.scrollTo(0,0)
 },[tab,report,saved])
 // Remember the selected sample in this history entry only. A shared
 // play URL still opens at the first available sample on another device.
 useLayoutEffect(()=>{
  const route='#'+r.event
  if(tab!=='Film room'||location.hash!==route||!r.frames?.[idx])return
  const previous=history.state?.route===route?history.state:{}
  if(previous.frame===idx)return
  try{
   history.replaceState({...previous,route,event:r.event,frame:idx},'',route)
  }catch{
   // Rapid scrubbing may temporarily exceed the browser's write limit.
  }
 },[tab,r,idx])
 useEffect(()=>{
  if(selected&&tab==='Film room'&&innerWidth<900)document.querySelector('.screen')?.scrollIntoView({block:'nearest'})
 },[selected,tab])
 const game=games.get(r.game_id),i=game.indexOf(r)
 function go(id,save=true,moment,opponents){
  if(!byID.has(id))return
  const frame=Number.isInteger(moment)&&byID.get(id).frames?.[moment]?moment:0
  if(save){
   const route='#'+id
   const next={route,event:id,frame,opponents}
   if(location.hash!==route)history.pushState(next,'',route)
   else history.replaceState(next,'',route)
   enter({tab:'Film room',play:byID.get(id),frame,saved:next})
  }
  set(byID.get(id));nav('Film room');setIdx(frame);setSelected('');find(false);open(false)
  document.querySelector('.viewer')?.scrollTo(0,0)
  if(innerWidth<900)window.scrollTo(0,0)
 }
 // Keep the drill-down's starting point in the current tab. The URL itself
 // remains a plain report or play link that can open with a different study.
 function inspect(id,route,filters,frame){
  if(!byID.has(id))return
  const state={route,filters,event:r.event,scroll:window.scrollY,workspace:document.querySelector('.workspace')?.scrollTop}
  if(location.hash===route||route.startsWith('#compare/')&&location.hash.startsWith('#compare/'))history.replaceState(state,'',route)
  else history.pushState(state,'',route)
  go(id,true,frame,route==='#shared'?filters.pair:undefined)
 }
 function openCompare(){
  const route=initialComparison(r)
  history.pushState({route,event:r.event},'',route)
  enter(readLocation());nav('Compare');window.scrollTo(0,0)
 }
 function openReport(name,filters){
  const route=Object.keys(reports).find(hash=>reports[hash]===name)
  if(!route||location.hash===route&&tab==='Insights')return
  const state={route,event:r.event,filters}
  history.pushState(state,'',route)
  enter({tab:'Insights',play:r,report:name,saved:state})
  setReport(name);nav('Insights');window.scrollTo(0,0)
 }
 function launch(team,filters){
  const route='#scout'
  const context={route,filters,event:r.event,scroll:window.scrollY,workspace:document.querySelector('.workspace')?.scrollTop}
  if(location.hash===route)history.replaceState(context,'',route)
  else history.pushState(context,'',route)
  // Seed the pending game once. Future selections and reloads read the
  // latest saved opponent, not the profile originally used to launch it.
  if(team){
    const game=loadMatch()||newMatch()
    if(!game.records.length)saveMatch({...game,opponent:team})
  }
  const state={route:'#match',event:r.event}
  history.pushState(state,'',state.route)
  enter({tab:'Drive',play:r,game:true,saved:state})
  repeat(null);nav('Drive');window.scrollTo(0,0)
 }
 const study={row:r,go:inspect,openFile,resume:saved?.filters}
 function rememberQuery(name,query){
  const route=fileRoute(name)
  if(location.hash===route){
   try{history.replaceState({...history.state,route,query},'')}catch{}
  }
 }
 function openFile(name,query=''){
  if(!demo&&files.includes(name)){
   const route=fileRoute(name),state={route,event:r.event,query}
   if(location.hash===route)history.replaceState(state,'',route)
   else history.pushState(state,'',route)
   enter(readLocation())
  }
  file({file:name,query});nav('Evidence')
 }
 function openPlayer(p){
  if(tab==='Players')return
  const route='#players',state={route,event:r.event,filters:p?{id:p.identity}:{}}
  history.pushState(state,'',route)
  enter({tab:'Players',play:r,saved:state});nav('Players')
 }
 function move(by){const p=game[i+by];if(p)go(p.event)}
 useEffect(()=>{
  const pop=()=>{
   const next=readLocation()
   enter(next);repeat(next.retry);go(next.play.event,false,next.frame);nav(next.tab)
   if(next.tab==='Insights')setReport(next.report)
   if(next.tab==='Evidence')file({file:next.documentName,query:next.saved?.query})
  }
  const key=e=>{
   if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();find(true);return}
   if(dialog||e.target.closest('input,select,textarea,dialog'))return
   if(e.key==='Escape')open(false)
   if(tab==='Film room'&&['ArrowLeft','ArrowRight'].includes(e.key))move(e.key==='ArrowLeft'?-1:1)
  }
  window.addEventListener('hashchange',pop);window.addEventListener('keydown',key)
  return ()=>{window.removeEventListener('hashchange',pop);window.removeEventListener('keydown',key)}
 })
 const opp=club(r.opp),season=seasons[r.season]
 return <>
 <header>
 <button className="brand" onClick={()=>go(demo?rows[0].event:'W01-044')} aria-label="Football God home">
 <svg viewBox="0 0 58 36" fill="currentColor" width="45"><path d="M0 34 14 2h28l-3.4 7H20l-2.5 6H30l-3.2 7H14.5L9 34zM33 12h24l-3 7H38l-4 9h8l1.5-3H39l2-4.5h12L46.5 35H21.8z"/></svg><b>Football God</b></button>
 <nav>{[['Film room',Clapperboard],...(mapped.length>=2?[['Compare',Columns2]]:[]),['Drive',Gamepad2],['Insights',ChartNoAxesColumnIncreasing],['Players',Users],['Evidence',Files]].map(([k,Icon])=><button key={k} aria-current={tab===k?'page':undefined} className={tab===k?'active':''} onClick={()=>{if(k==='Film room'&&tab==='Players')go(r.event,true,idx);else if(k==='Players')openPlayer(null);else if(k==='Drive'&&tab!=='Drive')practice();else if(k==='Compare'&&tab!==k)openCompare();else if(k==='Insights'&&tab!==k)openReport(demo?'Practice':report);else if(k==='Evidence'&&tab!==k)openFile('READ-FIRST.md');else nav(k);open(false)}}><Icon size={19}/>{k}</button>)}</nav>
 <button className="global" title="Search both seasons" onClick={()=>find(true)}><Search size={16}/><span>Search plays, players…</span><kbd>⌘ K</kbd></button>
 {hosted&&<button className="switchStudy" onClick={()=>setFolder(!folder)} title="Manage local study"><FolderOpen size={18}/></button>}
 {folder&&<section className="studyMenu"><div className="bar"><h3>Device library</h3><button onClick={()=>setFolder(false)}><X size={16}/></button></div><p>{demo?'Practice mode':rows.length.toLocaleString('en-US')+' events · '+mapped.length+' plays in 3D'}</p><p className="sub">Your study stays on this device and opens automatically here.</p>
 <label className="basic">{demo?'Connect study':'Update study'}<input type="file" accept=".zip" hidden onChange={e=>replaceStudy(e.target.files[0])}/></label>{!demo&&<button className="link" onClick={forgetStudy}>Forget on this device</button>}</section>}
 </header>
 {hosted&&<StudySync busy={tab==='Drive'||!!dialog||folder||drawer}/>}
 {!['Compare','Drive'].includes(tab)&&!(tab==='Insights'&&!demo&&['Shared film','O-line','Targets','Run game','Practice'].includes(report))&&<section className="scorebar">
 <div className="gameSelect">{demo?<span className="demoFlag">Practice mode</span>:<><select value={r.season} title="Season" onChange={e=>go(seasons[e.target.value].rows[0].event)}>{Object.keys(seasons).reverse().map(y=><option key={y}>{y}</option>)}</select>
 <select title="Game" value={r.game_id} onChange={e=>go(games.get(e.target.value)[0].event)}>{[...games].filter(([id])=>id.startsWith(r.season)).map(([id,[p]])=><option value={id} key={id}>{seasonWeek(p)} · {club(p.opp)}</option>)}</select></>}</div>
 <div className="score"><span className="sf">SF</span><b>{r.sf_before}</b><em>vs</em><span>{opp}</span><b>{r.opp_before}</b></div>
 <div className="clock">Q{r.q} <b>{r.clock}</b></div>
 <div className="down">{downText(r)}</div><div className="spot">{r.spot||'—'}</div>
 <div className="skip"><button className="basic sceneList" title="Browse 3D plays" onClick={()=>find('3D')}>3D · {mapped.length}</button><button className="phone basic" aria-expanded={drawer&&tab==='Film room'} onClick={()=>{if(tab==='Players')go(r.event,true,idx);else nav('Film room');open(tab!=='Film room'||!drawer)}}>Plays</button><button className="basic" disabled={!i} title="Previous play" onClick={()=>move(-1)}><ChevronLeft size={16}/><span>Prev</span></button><button className="basic" disabled={i===game.length-1} title="Next play" onClick={()=>move(1)}><span>Next</span><ChevronRight size={16}/></button></div>
 </section>}
 {tab==='Film room'?<div className={'dashboard'+(drawer?' drawer':'')}>
 <Index row={r} key={r.game_id} pick={go} close={()=>open(false)}/>
 <Viewer {...{row:r,idx,setIdx,selected,setSelected}} opponents={saved?.opponents&&sharedPairs().find(pair=>pair.identity===saved.opponents)}/>
 <Analysis openForecast={()=>openReport('Pre-snap')} key={r.event} {...{row:r,idx,go,openFile,openPlayer,selected,setSelected}}/>
 </div>:<div className="workspace" key={tab}>{tab==='Drive'&&entry.library?<ReplayLibrary start={practice} choice={entry.library.choice} choose={choice=>enter({...entry,library:{choice}})}/>:tab==='Drive'?<GameRoom trial={(m,i)=>practice(trialFrom(m,i),{gameSeed:m.seed,snap:i})} key={retry?.readBlocks?'cutback':entry.short?'short/'+(entry.scenario?.event||''):entry.game?'game':'lab'} short={entry.short} scenario={entry.scenario} game={entry.game} setGame={game=>{
  const route=game?'#match':'#drive'
  history.replaceState({route,event:r.event},'',route)
  enter({play:r,tab:'Drive',game})
  repeat(null)
 }} row={r} go={go} retry={retry} report={()=>openReport('Practice')} blocked={!!dialog||folder}/>:tab==='Compare'?<Compare key={entry.pair?.hash} openLine={filters=>openReport('O-line',filters)} openTargets={filters=>openReport('Targets',filters)} {...study} bookmark={entry.pair}/>:tab==='Insights'&&demo?<Practice start={practice} row={r} resume={study.resume}/>:tab==='Insights'?<><div className="reportNav">{['Decision trends','Pre-snap','Box count','Short yardage','Pass rush','Targets','Run game','O-line','Opponent scout','Rematches','Game report','Shared film','Study coverage','Practice'].map(name=><button key={name} aria-current={report===name?'page':undefined} className={report===name?'current':''} onClick={()=>openReport(name)}>{name}</button>)}</div>{report==='Run game'?<Rushing {...study} practice={practice}/>:report==='Targets'?<TargetStudy {...study}/>:report==='O-line'?<LineStudy {...study}/>:report==='Shared film'?<SharedFilm {...study}/>:report==='Short yardage'?<ShortStudy {...study}/>:report==='Box count'?<Box {...study}/>:report==='Opponent scout'?<Opponent {...study} launch={launch}/>:report==='Rematches'?<Rematch {...study}/>:report==='Pass rush'?<Pocket {...study}/>:report==='Study coverage'?<Coverage {...study}/>:report==='Practice'?<Practice start={practice} row={r} resume={study.resume}/>:report==='Pre-snap'?<Forecast resume={study.resume} row={r} go={go} openFile={openFile}/>:report==='Game report'?<Game resume={study.resume} row={r} go={go}/>:<Insights resume={study.resume} {...{row:r,rows,go,openFile}}/>}</>:tab==='Evidence'?<Evidence {...{go,focus,openFile,rememberQuery}}/>:<Players row={r} resume={study.resume} report={openReport} go={go} hasShared={id=>sharedPairs().some(p=>p.sf.identity===id||p.opp.identity===id)} shared={player=>openReport('Shared film',{player})}/>}</div>}
 {dialog&&<Finder initial={dialog} close={()=>find(false)} go={go}/>}</>
}
createRoot(document.getElementById('root')).render(<App/>)
