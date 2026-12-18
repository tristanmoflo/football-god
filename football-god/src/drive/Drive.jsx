import React,{useEffect,useRef,useState} from 'react'
import {ArrowRight,ArrowUpRight,Camera,Map,Moon,Pause,Play,RotateCcw,Sun,Timer,Volume2,VolumeX} from 'lucide-react'
import {makeSnap,snap,tick,TICK,PRESSURE_YARDS,throwTo,nearest,names,calls,capture,compareThrows} from './engine'
import {compareCoverages,skillMove,recordMoment} from './engine'
import {atMesh,canRead,laneInput,compareLanes,readFront} from './laneRead.js'
import {studyBlock} from './blockStudy.js'
import {InspectBlock,BlockBadge,StudyTransport,BlockSide} from './BlockStudy.jsx'
import {ReadControl,ReadOptions,RunGuides,ReadScout,ReadReview} from './RunRead.jsx'
import {recordControl,keepSnap} from './recording.js'
import {SplitButton,DecisionSplit} from './DecisionSplit.jsx'
import {hasDecisions} from './decisions.js'
import Timing from './Timing.jsx'
import {ShortHeader,Edge,Choice,ShortReview,ShortFoot} from './Short.jsx'
import {options as shortCalls,size as seriesSize,readEdge} from './short'
import {ImpactReport,ImpactAngles} from './ImpactReport.jsx'
import {LensControls,PlayerReport} from './PlayerLens.jsx'
import {newLens,reframe,seekLens} from './playerLens.js'
import {SpacingBar} from './Spacing.jsx'
import {recordDrop} from './timing'
import {advanceReplay} from './spacing'
import {compareRoutes} from './restore'
import {compareMoves,moves,moveLabel} from './branches'
import {lineup} from './playbook'
import {audible as callAudible,hot,hotRoutes,checks,adjustmentText} from './audible'
import {rushLeader} from './rushCam.js'
import {ProtectionReview,RushBar} from './Protection.jsx'
import {protect} from './audible'
import {canSlide,protections} from './protection'
import {Adjust} from './Adjust.jsx'
import {shells,cpuCall,changeDefender,defenderName,breakOnBall} from './defense'
import {DefenseControls,DefensiveCall,DefenseReview} from './Defense.jsx'
import {recordPractice} from './practice'
import {prepareKick} from './kick'
import {MatchHeader,MatchReview,MatchOptions,MatchLog,KickPanel} from './Match.jsx'
import {stadiumAudio} from './audio'
import {gameView} from './render'
import {wearer} from './helmet'
import {driveInput} from './input'
import {Radar,ReplayMoments} from './Radar.jsx'
import {demo,startAt,rows,club,downText,result} from '../data'
import {situation} from '../analysis'
import {forecasts} from '../forecast'
import './drive.css'

const yardage=y=>(y>0?'+':'')+(Math.round(y*10)/10)+' yd'
const field=x=>Math.abs(x-50)<.05?'Midfield':(x<50?'Own ':'Opp ')+Number(Math.min(x,100-x).toFixed(1))
const line=s=>['','1st','2nd','3rd','4th'][s.down]+' & '+(s.spot+s.distance>=99.999?'goal':Math.max(1,Math.ceil(s.distance-1e-6)))
const choices=[{name:'Own 25',spot:25,down:1,distance:10},{name:'Third & long',spot:42,down:3,distance:9},
 {name:'Red zone',spot:84,down:1,distance:10},{name:'Goal line',spot:97,down:3,distance:3}]
const views=['Wide','Pocket','Sky','Sideline','Field level','Helmet']
const tape=g=>g.alt?.frames||g.record
const outcome=(v,tryPlay)=>tryPlay?(v.touch?'Two points':'Try failed'):v.touch?'TD':v.turnover?'INT':v.safety?'Safety':
  v.play==='Incomplete'||v.play==='Broken up'?v.play:yardage(v.gain)+(v.first?' · 1st':'')
const defensivePhase={read:'Read the QB',windup:'Pass incoming',flight:'Play the ball',carry:'Pursuit'}
const heading={kick:'Kick in flight',contact:'Contact',ready:'Pre-snap',snap:'Snap',read:'Find a target',windup:'Releasing',flight:'In flight',fake:'Play fake',exchange:'Handoff',carry:'Run',dead:'Play over'}
const valid=r=>!demo&&!r.exclude&&+r.down>0&&+r.down<=4&&+r.dist>0&&startAt(r)>0&&startAt(r)<100
const Reference=React.memo(function Reference({row,go,fromRun}){
  if(!valid(row))return null
  const peers=situation(row,rows)
  const side=row.t==='SF'?'SF':'OPP'
  const test=forecasts(rows,row.season,side,'run').find(v=>v.r.event===row.event)
  return <section className="driveRef">
    <h3>Film reference</h3>
    <button className="link" onClick={()=>go(row.event)}>{row.event} · {club(row.t)} at {row.spot} <ArrowUpRight size={13}/></button>
    <p>{downText(row)} · {result(row)} {row.y!=null?yardage(row.y):''}</p>
    {test&&<p>Pre-snap run estimate <strong>{Math.round(100*test.p)}%</strong> from {test.games} earlier SF games{side==='OPP'?', all opponents pooled':''}.</p>}
    {peers.n>0&&<p>Retrospective · {peers.scope}<br/>{peers.label} <strong>{Math.round(peers.rate*100)}%</strong> in {peers.n} other plays.</p>}
    <small>{fromRun?'Same down, distance and spot. The initial practice call uses the recorded direction as a guide. The actual play design is unknown.':'Only the starting down, distance and spot carry over.'} All 22 athletes and their actions are fictional.</small>
  </section>
})

function startSnap(cfg,match){
  const next=makeSnap(cfg)
  if(match){
    next.game=true
    next.tryPlay=!!cfg.tryPlay
    if(cfg.kick)prepareKick(next,cfg.kick,cfg.aim,cfg.power)
  }
  return next
}
export default function Drive({row,go,blocked,retry,report,match,startGame,saved,final,drill}){
  const presets=valid(row)?[{name:'From '+row.event,spot:startAt(row),down:+row.down,distance:+row.dist},...choices]:choices
  // Practice records from before explicit shells used the original four-call cycle.
  const starts=retry?[{...retry,scheme:retry.scheme??retry.seed%4,name:retry.readBlocks?'Lane drill':retry.runEvent?'Run · '+retry.runEvent:'Retry snap'},...presets]:presets
  const [split,compare]=useState(false)
  const [pan,lookSide]=useState(0)
  const [chosen,selectCall]=useState(false)
  const [guided,guide]=useState(!!retry?.readBlocks)
  const [start,choose]=useState(0),[night,lights]=useState(true),[view,setView]=useState('Wide')
  const [trace,setTrace]=useState(true),[speed,tempo]=useState(.75),[log,history]=useState([]),[fallback,flat]=useState(false)
  const [,paint]=useState(0)
  const sound=useRef(null),[audible,setAudible]=useState(false)
  const retryShell=retry&&!retry.defend?starts[0].scheme:null
  const [fixed,setFixed]=useState(retryShell)
  const snapButton=useRef(null)
  const [menu,openMenu]=useState(null)
  const [radar,showMap]=useState(true)
  const [focus,measure]=useState(0)
  const game=useRef(null),mount=useRef(null),display=useRef(null),controls=useRef({}),keyboard=useRef(new Set())
  const canvas=useRef(null)
  const pref=useRef(null),lastKey=useRef(0)
  if(!game.current)game.current={s:startSnap(drill?.config||match?.config||{seed:2,...starts[0]},match),record:[],paused:false,replay:-1}
  const [detail,inspect]=useState(null)
  const g=game.current,s=g.s,review=g.replay>=0
  const waiting=!!g.waiting,study=waiting?detail:null
  const shown=study?g.actual[study.step]:review?tape(g)[g.replay]:s
  function studyLane(index){
    if(!g.waiting||fallback)return
    inspect({...studyBlock(g.actual,g.read,index),step:study?.step??g.read.step,above:!!study?.above})
  }
  const runLab=!match&&!drill&&canRead(s)
  const ready=s.phase==='ready',dead=!!s.verdict,live=!dead&&!ready&&!review
  const update=()=>paint(n=>n+1)
  useEffect(()=>{sound.current?.pause(blocked||g.paused||review)},[audible,blocked,g.paused,review])
  useEffect(()=>()=>{sound.current?.dispose();sound.current=null},[])
  function toggleSound(){
    if(sound.current){
      sound.current.dispose()
      sound.current=null
    }else sound.current=stadiumAudio(g.s)
    setAudible(!!sound.current)
  }
  const [playerPath,setPlayerPath]=useState(false)
  const [lens,framePlayer]=useState(()=>newLens(s,0))
  const watching=view==='Player cam'&&review&&!fallback
  const measuring=view==='Spacing'&&review&&!fallback&&!s.kick
  const [rush,track]=useState(11)
  const rushing=view==='Pass rush'&&review&&!fallback&&!s.kick
  const [angle,turn]=useState(0)
  const hit=view==='Tackle cam'&&review&&!fallback&&!!tape(g).at(-1)?.contact
  const canMap=!waiting&&view!=='Tackle cam'&&!rushing&&!fallback&&!measuring&&!watching&&view!=='Broadcast'&&(!dead||review)
  pref.current={view,night,speed,study,blocked,trace:watching?playerPath:trace,match,focus,drill,chosen,pan,lens,rush,angle}
  function draw(){
    const block=g.waiting?pref.current.study:null
    const a=block?g.actual[block.step]:g.replay>=0?tape(g)[g.replay]:g.s
    if(display.current)display.current.draw(a,pref.current.view,pref.current.night,g.replay>=0&&pref.current.trace,g.replay>=0?tape(g):null,pref.current.match,pref.current.focus,false,{block,leadIn:block?g.actual:null,read:g.waiting&&!block?g.read:null,pending:!!pref.current.drill&&!pref.current.chosen,pan:pref.current.pan,lens:pref.current.lens,rush:pref.current.rush,angle:pref.current.angle})
    if(canvas.current)drawMap(canvas.current,a)
  }
  function load(config){
    compare(false)
    openMenu(null);lookSide(0)
    if(!g.beforeHit&&(view==='Ball cam'||view==='Tackle cam'||view==='Broadcast'||view==='Spacing'||view==='Pass rush'||view==='Player cam'))setView('Wide')
    if(g.beforeHit){setView(g.beforeHit.view);tempo(g.beforeHit.speed);g.beforeHit=null}
    inspect(null)
    g.origin=null;g.read=null;g.lanes=null;g.laneChoice=null;g.waiting=false;g.manual=false;g.armed=false
    g.s=startSnap(config,match);g.drop=null;g.alt=null;g.choices=null;g.release=null;g.cutPoint=null;g.moves=null;g.routeChoices=null;g.replay=-1;g.record=[];g.actual=[];g.paused=false;g.remainder=0;g.queued=0
    keyboard.current.clear();controls.current={};draw();update()
  }
  function pickShort(concept){
    if(!ready||!drill||!shortCalls.includes(concept))return
    selectCall(true)
    chooseCall({...drill.config,concept})
    requestAnimationFrame(()=>{
      snapButton.current?.focus({preventScroll:true})
      if(!matchMedia('(max-width:950px)').matches)return
      if(innerHeight<=430&&innerWidth>innerHeight)mount.current?.scrollIntoView({block:'start'})
      else snapButton.current?.parentElement.scrollIntoView({block:'nearest'})
    })
  }
  function chooseCall(config){
    if(!config||g.s.phase!=='ready')return
    load(config)
    // Let Space trigger the next action instead of choosing the same call again.
    snapButton.current?.focus({preventScroll:true})
  }
  function focusSnapAfterPointer(e){
    // Reset may remount the snap button. Keep keyboard activation on its original control.
    if(e.detail>0)requestAnimationFrame(()=>snapButton.current?.focus({preventScroll:true}))
  }
  function special(kind,options={}){
    if(!match||!ready||s.defend)return
    const tryPlay=match.m.tryPlay
    const spot=tryPlay?(kind?85:98):s.spot
    load({...match.config,spot,distance:tryPlay?100-spot:s.distance,
      concept:s.concept,kick:kind,aim:options.aim,power:options.power})
  }
  function reset(i=start){
    choose(i);history([])
    const cfg=starts[i],seed=cfg.seed??s.seed+1
    if(i===0&&retry){
      if(retry.readBlocks)guide(true)
      setFixed(retryShell);load(cfg);return
    }
    load({...cfg,seed,defend:s.defend,defender:s.startDefender,scheme:s.defend?s.scheme:fixed??seed%shells.length,
      concept:s.defend?cpuCall(seed,cfg.down,cfg.distance):s.concept})
  }
  function changeSide(defend){
    if(!ready||s.defend===defend)return
    history([])
    const i=retry&&start===0?1:start
    choose(i)
    const cfg=starts[i]
    const seed=defend?Math.floor(Math.random()*1000000):s.seed
    setFixed(null)
    load({...cfg,seed,defend,scheme:seed%shells.length,concept:defend?cpuCall(seed,cfg.down,cfg.distance):0})
  }
  function switchTo(index){
    if(g.s.kick||g.replay>=0||g.paused||!changeDefender(g.s,index))return
    draw();update()
  }
  function attack(){
    if(!g.s.kick&&g.replay<0&&!g.paused&&breakOnBall(g.s))update()
  }
  function cut(kind){
    if(g.paused||g.replay>=0||g.s.phase!=='carry'||g.s.skill||g.s.defend)return
    const origin=capture(g.s)
    if(!skillMove(g.s,kind))return
    // The input can occur between scheduled frames or on the tick of a handoff.
    if(g.record.at(-1)?.step===g.s.step)g.record.pop()
    g.actual[g.s.step]=capture(g.s)
    g.record.push(g.actual[g.s.step])
    g.cutPoint=origin
    if(g.read)g.manual=true
    update()
  }
  function advance(){
    if(!s.verdict)return
    if(drill){drill.next();return}
    if(match){
      const next=match.advance()
      if(next){load(next);mount.current?.closest('.driveBody')?.querySelector('.driveSide')?.scrollTo(0,0)}
      return
    }
    if(s.verdict.over){reset();return}
    const {down,distance,spot}=s.verdict
    history(v=>v.concat([{...s.verdict,call:calls[s.concept].name,downAtSnap:line(s)}]))
    const seed=s.seed+1
    load({down,distance,spot,seed,game:s.game,defend:s.defend,defender:s.startDefender,scheme:s.defend?s.scheme:fixed??seed%shells.length,
      concept:s.defend?cpuCall(seed,down,distance):s.concept})
  }
  function revealField(){
    if(innerWidth<=950)requestAnimationFrame(()=>{
      mount.current?.scrollIntoView({block:innerHeight<=430?'start':'nearest'})
    })
  }
  function jumpToMoment(i){
    replayAt(i)
    revealField()
  }
  function pickLane(index){
    if(!g.waiting||!g.read?.gates[index])return
    inspect(null)
    g.laneChoice=index;g.waiting=false;g.paused=false;g.remainder=0;g.last=performance.now()
    controls.current={};keyboard.current.clear()
    draw();update()
  }
  function hike(){
    if(drill&&!chosen||!snap(g.s))return
    g.armed=runLab&&guided
    openMenu(null)
    if(!g.s.kick&&!g.s.defend&&!calls[g.s.concept].run)g.drop={start:capture(g.s),inputs:[]}
    sound.current?.update(g.s)
    revealField()
    g.last=performance.now();g.remainder=0;g.record=[capture(g.s)];g.actual=[g.record[0]];g.controls=[];g.paused=false
    update()
  }
  function target(i){
    if(g.s.kick||g.s.defend||calls[g.s.concept].run||g.paused||g.replay>=0)return
    if(g.s.phase==='snap'||g.s.phase==='fake')g.queued=i
    else throwTo(g.s,i)
    update()
  }
  function replayAt(i,paused=true,alt=i<0?null:g.alt){
    if(i<0&&!g.beforeHit&&(view==='Ball cam'||view==='Tackle cam'||view==='Broadcast'||view==='Spacing'||view==='Pass rush'||view==='Player cam'))setView('Wide')
    if(i<0&&g.beforeHit){setView(g.beforeHit.view);tempo(g.beforeHit.speed);g.beforeHit=null}
    g.alt=alt
    if(i>=0&&view==='Tackle cam'&&!tape(g).at(-1)?.contact)setView('Broadcast')
    if(i>=0&&watching){
      const frame=tape(g)[i]
      framePlayer(prev=>seekLens(prev,frame))
    }
    if(i>=0&&!paused&&innerWidth<=950)mount.current?.scrollIntoView({block:'nearest'})
    g.replay=i;g.paused=paused;g.remainder=0;g.last=performance.now();draw();update()
  }
  function inspectPlan(plan,index){
    g.beforeHit??={view:views.includes(view)?view:'Wide',speed}
    const i=plan?.first?.i??plan?.stop.i??rushLeader(g.record)
    track(i);setView(fallback?'Wide':'Pass rush');tempo(.5)
    replayAt(index,!!plan,plan)
    revealField()
  }
  function inspectSpacing(){
    g.beforeHit??={view,speed}
    const index=g.record.findIndex(f=>f.throw||f.phase==='carry'||f.contact)
    const at=index<0?g.record.length-1:index
    measure(s.releaseInfo?.target||g.record[at].carrier||0)
    setView('Spacing');tempo(.5)
    replayAt(at,true,null)
    if(innerWidth<=950)mount.current?.scrollIntoView({block:'nearest'})
  }
  function inspectPlayer(){
    g.beforeHit??={view,speed}
    const at=g.record.findIndex(f=>f.catchTime!=null||f.contact||f.kick&&f.time>=f.kick.start)
    const index=at<0?Math.max(0,g.record.findIndex(f=>f.throw)):at
    const frame=g.record[index]
    const subject=frame.kick?0:frame.defend?frame.defender:frame.carrier>=0?frame.carrier:frame.target
    framePlayer(newLens(frame,subject))
    setView('Player cam');tempo(.35)
    replayAt(index,true,null)
    if(innerWidth<=950)mount.current?.scrollIntoView({block:'nearest'})
  }
  function chooseCamera(value){
    if(value==='Tackle cam')turn(0)
    if(value==='Pass rush')track(rushLeader(tape(g)))
    if(value==='Player cam')framePlayer(newLens(shown,rushing?rush:shown.kick?0:shown.defend?shown.defender:shown.carrier>=0?shown.carrier:shown.target))
    setView(value)
  }
  function reviewBroadcast(){
    g.beforeHit??={view,speed}
    setView('Broadcast');tempo(.5)
    replayAt(0,false,null)
  }
  function reviewFlight(){
    g.beforeHit??={view,speed}
    setView('Ball cam');tempo(.15)
    replayAt(Math.max(0,g.record.findIndex(f=>f.throw)-2),false,null)
  }
  function reviewHit(){
    g.beforeHit??={view,speed}
    turn(0);setView('Tackle cam');tempo(.35)
    replayAt(Math.max(0,g.record.findIndex(f=>f.contact)-15),false,null)
  }
  function pause(){
    if(g.waiting)return
    if(g.s.phase==='ready'||(g.s.verdict&&g.replay<0))return
    if(g.replay>=0&&g.paused&&g.replay===tape(g).length-1)return replayAt(0,false)
    g.paused=!g.paused;g.last=performance.now();update()
  }
  useEffect(()=>{
    try{display.current=gameView(mount.current,g.s)}
    catch(e){console.warn('Switching to tactical map',e);flat(true)}
    let raf=0,lastPaint=0
    function step(t){
      raf=requestAnimationFrame(step)
      if(g.paused||pref.current.blocked||(g.replay<0&&(g.s.phase==='ready'||g.s.verdict)))return
      const elapsed=Math.min(.09,Math.max(0,(t-g.last)/1000))
      g.last=t
      g.remainder+=elapsed*pref.current.speed
      if(g.replay>=0){
        const frames=tape(g)
        const next=advanceReplay(frames,g.replay,g.remainder)
        if(next===g.replay)return
        g.remainder-=frames[next].time-frames[g.replay].time
        g.replay=next
        if(next===frames.length-1)g.paused=true
      }else{
        const keys=keyboard.current
        const has=(a,b)=>+(keys.has(a)||keys.has(b))
        const x=has('w','arrowup')-has('s','arrowdown')
        const z=has('d','arrowright')-has('a','arrowleft')
        while(g.remainder>=TICK&&!g.s.verdict){
          if(g.queued&&throwTo(g.s,g.queued))g.queued=0
          let input=driveInput(g.s,display.current?pref.current.view:'Map',x,z,controls.current,display.current?.facing)
          if(g.read&&!g.manual&&Number.isInteger(g.laneChoice)){
            if(x||z||controls.current.x!=null||controls.current.z!=null)g.manual=true
            else input=laneInput(g.s,g.read.gates[g.laneChoice])
          }
          recordControl(g,input)
          if(g.drop)recordDrop(g.drop,g.s,input)
          tick(g.s,input);g.remainder-=TICK
          sound.current?.update(g.s)
          if(g.s.throw?.t===g.s.time)g.release=capture(g.s)
          if(g.s.verdict){
            if(g.s.defend&&!g.s.kick)g.choices=compareCoverages(g.s)
            else if(g.release)g.choices=compareThrows(g.release)
            if(g.s.adjustment&&g.release)g.routeChoices=compareRoutes(g.s)
            if(g.cutPoint)g.moves=compareMoves(g.cutPoint)
            if(g.read)g.lanes=compareLanes(g.origin,g.read)
            if(pref.current.drill)pref.current.drill.finish(g.s)
            else if(pref.current.match)pref.current.match.finish(g.s)
            else recordPractice(g.s,g.cutPoint,g.choices,g)
          }
          // Keep the live snap at physics resolution only until the next
          // snap. Ordinary replay and saved game records stay compact.
          if(!g.s.kick)g.actual[g.s.step]=capture(g.s)
          if(recordMoment(g.s))g.record.push(g.actual[g.s.step]??capture(g.s))
          if(g.armed&&atMesh(g.s)){
            g.origin=capture(g.s);g.read=readFront(g.origin)
            g.armed=false;g.waiting=true;g.paused=true;g.remainder=0
            keyboard.current.clear();controls.current={}
            break
          }
          if(g.s.verdict&&!g.s.kick)keepSnap(g,pref.current.drill?'Drill':pref.current.match?'Game':'Practice')
        }
      }
      draw()
      if(t-lastPaint>55||g.s.verdict||g.paused){update();lastPaint=t}
    }
    function blur(){
      keyboard.current.clear();controls.current={}
      if((!g.s.verdict&&g.s.phase!=='ready')||g.replay>=0){g.paused=true;update()}
    }
    raf=requestAnimationFrame(step)
    window.addEventListener('blur',blur)
    return ()=>{cancelAnimationFrame(raf);window.removeEventListener('blur',blur);display.current?.dispose();display.current=null}
  },[])
  useEffect(()=>{
    if(!retry?.readBlocks||!matchMedia('(max-width:950px) and (max-height:430px) and (orientation:landscape)').matches)return
    revealField()
  },[retry])
  useEffect(()=>{
    if(watching)mount.current?.closest('.driveBody')?.querySelector('.driveSide')?.scrollTo(0,0)
  },[watching])
  useEffect(()=>{if(view!=='Helmet')lookSide(0)},[view])
  useEffect(()=>{draw()},[waiting,study,pan,playerPath,lens,rush,angle,view,night,fallback,trace,radar,focus,chosen,s.defend,match?.m,match?.after])
  useEffect(()=>{if(blocked&&live&&!g.paused)pause()},[blocked])
  useEffect(()=>{
    const down=e=>{
      if(blocked||e.metaKey||e.ctrlKey||e.altKey||e.target.closest('input,select,dialog,textarea'))return
      const k=e.key.toLowerCase()
      if(g.waiting){
        if(!e.repeat&&k==='b'&&!fallback){e.preventDefault();if(study)inspect(null);else studyLane(0)}
        if(study&&k==='escape'){e.preventDefault();inspect(null)}
        if(/^[123]$/.test(k)&&!e.repeat){e.preventDefault();if(study)studyLane(+k-1);else pickLane(+k-1)}
        return
      }
      if(['arrowup','arrowdown','arrowright','arrowleft','w','a','s','d'].includes(k)){
        e.preventDefault();keyboard.current.add(k);return
      }
      if(e.repeat)return
      if(view==='Helmet'&&['[',']','\\'].includes(k)){
        const side=k==='['?-1:k===']'?1:0
        lookSide(v=>v===side?0:side);return
      }
      if(ready&&drill&&/^[1-5y]$/.test(k)){pickShort(shortCalls[Number(k)-1]);return}
      if(ready&&!drill&&!s.defend&&!s.kick){
        if(k==='l'&&canSlide(s.concept)){openMenu(menu==='line'?null:'line');return}
        if(menu==='line'&&/^[1-3]$/.test(k)){chooseCall(protect(s,protections[Number(k)-1][0]));return}
        if(k==='y'){openMenu(menu===0?null:0);return}
        if(k==='escape'){openMenu(null);return}
        if(menu>0){
          const route=hotRoutes.find(([, ,key])=>key.toLowerCase()===k)
          if(route||k==='0'){chooseCall(hot(s,menu,route?.[0]??null));return}
        }
        if(/^[1-5]$/.test(k)){
          if(menu===0)chooseCall(callAudible(s,checks(s.concept)[Number(k)-1]))
          else if(!calls[s.concept].run)openMenu(Number(k))
          return
        }
      }
      const move=moves.find(x=>x[2].toLowerCase()===k)
      if(move)cut(move[0])
      if(k==='q')switchTo()
      if(k==='e')attack()
      if(k===' '){
        if(e.target.closest('summary')||e.target.closest('button')&&e.target.matches(':focus-visible'))return
        e.preventDefault()
        if(ready)hike();else if(dead&&!review)advance();else pause()
      }
      if(k==='p'||k==='escape')pause()
      if(k==='m'&&canMap)showMap(v=>!v)
      if(k==='c')setView(v=>views[(views.indexOf(v)+1)%views.length])
      if(/^[1-5]$/.test(k))target(Number(k))
    }
    const up=e=>keyboard.current.delete(e.key.toLowerCase())
    window.addEventListener('keydown',down);window.addEventListener('keyup',up)
    return ()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up)}
  })
  function steer(e){
    if(!e.currentTarget.hasPointerCapture(e.pointerId))return
    const {x,y}=lastKey.current
    if(watching){
      const dx=x-e.clientX,dy=e.clientY-y
      lastKey.current={x:e.clientX,y:e.clientY}
      framePlayer(prev=>reframe(prev,dx*.009,dy*.007))
      return
    }
    const side=Math.max(-1,Math.min(1,(e.clientX-x)/60))
    const depth=Math.max(-1,Math.min(1,(y-e.clientY)/60))
    controls.current={x:depth,z:side}
  }
  const action=calls[s.concept],finished=s.verdict
  const pass=!s.kick&&!s.defend&&!action.run&&(s.phase==='read'||s.phase==='snap'||s.phase==='fake')
  const alt=g.alt
  const compareReady=dead&&hasDecisions(g,drill)
  const compareSnap=()=>{g.paused=true;compare(true)}
  const routeReplay=alt?.kind==='hot'||alt?.kind==='stock'
  const moveReplay=g.moves?.includes(alt)
  const now=waiting?'Choose a lane':g.read&&live&&!g.paused&&!s.contact&&!s.skill&&!g.manual?g.read.gates[g.laneChoice].label:alt?'What if · '+(alt.name||names[alt.i]):review?'Replay':g.paused&&live?'Paused':
    (shown.phase==='carry'&&shown.skill&&shown.time<shown.skill.from+shown.skill.duration?moveLabel(shown.skill.kind):null)||(s.defend&&defensivePhase[shown.phase])||heading[shown.phase]
  const drillResult=drill&&dead?(finished.over?finished.title:finished.first?'First down earned':'Short of the line'):''
  const attempts=log.length+(dead?1:0)
  const pressure=shown.phase==='read'?nearest(shown,0).distance:null
  const fromFilm=valid(row)&&(start===(retry?1:0)||start===0&&retry?.runEvent===row.event)
  return <div className={'drive'+(drill?' shortDrive':'')} data-choosing={!!drill&&ready}>
    {split&&<DecisionSplit game={g} drill={drill} display={display} night={night} match={match} close={()=>{if(!review)g.paused=false;compare(false)}}/>}
    <div className="driveHeader">
      {drill?<ShortHeader {...{drill,live}}/>:match?<MatchHeader {...{match,shown,live,review}}/>:<><h1>Drive lab</h1>
      <div className="driveRoles" role="group" aria-label="Side of ball">
        {[false,true].map(value=><button key={String(value)} aria-pressed={s.defend===value} disabled={!ready||log.length>0}
          onClick={()=>changeSide(value)}>{value?'Defense':'Offense'}</button>)}
      </div>
      <select aria-label="Start situation" disabled={live} value={start} onChange={e=>reset(+e.target.value)}>
        {starts.map((cfg,i)=><option key={i} value={i}>{cfg.name}</option>)}
      </select>
      <button className="basic" title="Reset drive" onClick={e=>{reset();focusSnapAfterPointer(e)}}><RotateCcw size={15}/></button>
      <button className="playGame" disabled={live} onClick={startGame}><Play size={14} fill="currentColor"/>{final?'Final score':saved?'Resume game':'Play game'}</button>
      {ready&&!guided&&!s.defend&&!runLab&&location.hash!=='#cutback'&&<a href="#cutback" className="shortLink">Read blocks</a>}
      <a href="#short" className="shortLink" hidden={live}>3rd &amp; short</a>
      {!live&&<a href="#decisions" className="dsLaunch" title="Watch recent decisions and examples">Replays</a>}</>}
      <div className="driveOptions">
        <Camera size={16}/>
        <select aria-label="Game camera" disabled={waiting} value={view} onChange={e=>chooseCamera(e.target.value)}>{review&&<><option>Ball cam</option><option>Broadcast</option>{!fallback&&tape(g).at(-1)?.contact&&<option>Tackle cam</option>}{!fallback&&<option>Player cam</option>}{!s.kick&&!fallback&&<option>Spacing</option>}{!s.kick&&!fallback&&!action.run&&<option>Pass rush</option>}</>}{views.map(v=><option key={v}>{v}</option>)}</select>
        <select aria-label="Simulation speed" value={speed} onChange={e=>tempo(+e.target.value)}>{[.15,.35,.5,.75,1,1.25].map(v=><option value={v} key={v}>{v}×</option>)}</select>
        {canMap&&<button className="basic" title="Field map (M)" aria-label="Field map" aria-pressed={radar} onClick={()=>showMap(v=>!v)}><Map size={16}/></button>}
        <button className="basic" title={audible?'Mute stadium':'Enable stadium sound'} aria-label="Stadium sound" aria-pressed={audible} onClick={toggleSound}>{audible?<Volume2 size={16}/>:<VolumeX size={16}/>}</button>
        <button className="basic" title="Change game lighting" onClick={()=>lights(!night)}>{night?<Moon size={16}/>:<Sun size={16}/>}</button>
      </div>
    </div>
    <div className="driveBody">
      <div className="driveMain">
        <div ref={mount} className="driveField" style={{touchAction:watching||live&&!g.paused?'none':'pan-y'}} data-orbit={watching} onPointerDown={e=>{
          if(watching&&!e.isPrimary||e.target.closest('button,select,.lensControls')||!watching&&(!live||g.paused))return
          e.currentTarget.setPointerCapture(e.pointerId);lastKey.current={x:e.clientX,y:e.clientY}
        }} onPointerMove={steer} onLostPointerCapture={()=>{controls.current={}}}>
          {watching&&<LensControls s={shown} lens={lens} change={framePlayer}/>}
          {waiting&&!fallback&&!study&&<RunGuides read={g.read} choose={pickLane}/>}
          {waiting&&!fallback&&<InspectBlock active={!!study} toggle={()=>study?inspect(null):studyLane(0)}/>}
          {study&&<BlockBadge frame={shown} study={study}/>}
          {radar&&canMap&&<Radar state={shown} frames={tape(g)} end={review?g.replay:g.record.length-1}/>}
          {!waiting&&view==='Helmet'&&!fallback&&(!dead||review)&&<div className="visorPan" role="group" aria-label="Helmet view">
            <button type="button" aria-label="Look left" aria-pressed={pan===-1} title="Look left  [" onClick={()=>lookSide(v=>v===-1?0:-1)}>‹</button>
            <button type="button" aria-label="Center helmet" aria-pressed={pan===0} onClick={()=>lookSide(0)}>#{shown.players[wearer(shown)].number}</button>
            <button type="button" aria-label="Look right" aria-pressed={pan===1} title="Look right  ]" onClick={()=>lookSide(v=>v===1?0:1)}>›</button>
          </div>}
          {fallback&&<canvas width="1140" height="620" ref={canvas}/>}
          <div className="driveHud"><span>{match?.m.tryPlay?'Try':line(s)}</span><b>{field(s.spot)}</b><span>{shown.kick?.kind||(drill&&ready&&!chosen?'Wing':shown.defend?shown.shell:calls[shown.concept].name)}</span>
            <em><Timer size={14}/>{shown.time.toFixed(2)}s</em>
          </div>
          {[1,2,3,4,5].map(i=><button key={i} className={'routePin'+(s.adjustment?.routes[i]?' newRoute':'')} data-player={i} aria-pressed={ready?menu===i:undefined} aria-label={(ready?'Set route for ':'Throw to ')+names[i]} hidden={fallback||!!s.kick||s.defend||action.run||(!ready&&!pass)} disabled={!!drill&&ready||(!pass&&!ready)||review||g.paused} onClick={()=>ready?openMenu(i):target(i)}>{i}</button>)}
          {drill&&<div className="shortMarker" data-short-spot={readEdge(s).marker} hidden>#{readEdge(s).number}</div>}
          {s.defend&&!s.kick&&<div className="controlTag" data-defender="true" hidden={fallback}>{defenderName(shown.players[shown.defender])}</div>}
          <div className="driveStatus" style={study?{display:'none'}:undefined} aria-live="polite" aria-atomic="true"><i/>{drillResult&&!review?<>{drillResult}<span className="drillAnnounce"> · {yardage(finished.gain)} · {drill.retry?'Unscored retry':'Rep '+(drill.index+1)+' of '+seriesSize}</span></>:now}{review&&shown.verdict&&' · '+(alt||s.tryPlay&&!s.kick?outcome(shown.verdict,s.tryPlay):shown.verdict.title)}{pressure!=null&&pressure<PRESSURE_YARDS&&<b>Pressure</b>}</div>
          {dead&&!review&&<div className="driveResult">
            <small>{match?.m.tryPlay?'Try':line(s)} · {s.kick?.kind||(s.defend?action.name:s.shell)}</small>
            <h2>{match?.m.tryPlay&&!s.kick?(finished.touch?'Two points':'Try failed'):finished.title}</h2><strong>{s.kick?(s.kick.kind==='Punt'?Math.round(s.kick.net)+' net yards':Math.round(117-s.spot)+' yd attempt'):finished.turnover?(s.defend?'Takeaway':'Possession lost'):yardage(finished.gain)}{!match?.m.tryPlay&&finished.first&&!finished.over?' · First down':''}</strong>
            <div className="driveReplays">
              <button onClick={()=>replayAt(0,false,null)}><Play size={14} fill="currentColor"/>Replay</button>
              {!fallback&&<button className="broadcast" onClick={reviewBroadcast}>Broadcast</button>}
              {s.throw&&!fallback&&<button onClick={reviewFlight}><Camera size={15}/>Flight</button>}
              {s.contact&&!fallback&&<button onClick={reviewHit}><Camera size={15}/>Tackle</button>}
            </div>
            {compareReady&&<SplitButton open={compareSnap}/>}
            {!fallback&&<div className="inspectTools">
              <button onClick={inspectPlayer}><Camera size={14}/>Player cam</button>
              {!s.kick&&<button className="inspectSpacing" onClick={inspectSpacing}><Map size={14}/>Inspect spacing</button>}
            </div>}
          </div>}
          {live&&!waiting&&g.paused&&<button className="driveResume" onClick={pause}><Play size={18} fill="currentColor"/> Resume</button>}
        </div>
        {drill&&ready&&<Choice s={s} choose={pickShort} selected={chosen}/>}
        {!drill&&ready&&!s.kick&&!s.defend&&<Adjust s={s} menu={menu} open={openMenu} apply={chooseCall}/>}
        {hit&&<ImpactAngles angle={angle} turn={turn} frames={tape(g)} frame={shown}/>}
        {rushing&&<RushBar s={shown} rush={rush} track={track} zoom={()=>chooseCamera('Player cam')}/>}
        {measuring&&<SpacingBar s={shown} focus={focus} choose={measure}/>}
        <div className="driveControls">
          {study?<StudyTransport study={study} change={inspect} read={g.read} frames={g.actual} blocked={blocked}/>:waiting?<ReadOptions read={g.read} choose={pickLane}/>:review?<><button aria-label="Play or pause replay" onClick={()=>g.replay===tape(g).length-1?replayAt(0,false):pause()}>{g.paused?<Play size={18}/>:<Pause size={18}/>}</button>
            <input aria-label="Replay time" type="range" min="0" max={tape(g).length-1} value={g.replay} onChange={e=>replayAt(+e.target.value)}/>
            {shown.throw&&!fallback&&!hit&&!rushing&&view!=='Broadcast'&&<button className="basic trace" aria-pressed={watching?playerPath:trace} onClick={()=>(watching?setPlayerPath:setTrace)(v=>!v)}>Path</button>}
            <button className="basic" onClick={()=>replayAt(-1,false)}>End replay</button></>:<>
            {ready?<button ref={snapButton} disabled={!!drill&&!chosen} className="driveSnap" onClick={hike}><Play size={16} fill="currentColor"/>{s.kick?s.defend?'Start kick':s.kick.kind==='Punt'?'Punt ball':'Kick ball':'Snap ball'} <kbd>Space</kbd></button>
              :dead?<button className="driveSnap" onClick={advance}>{drill?(drill.series.rows.length>=seriesSize?'View results':'Next rep'):match?(match.after?.over?'Final score':match.after?.tryPlay?'Play try':match.after?.awayBall!==match.m.awayBall?'Switch sides':'Next play'):finished.over?'New drive':'Next down'}<ArrowRight size={16}/></button>
              :<button className="basic" title="Pause or resume play" onClick={pause}>{g.paused?<Play size={16}/>:<Pause size={16}/>}</button>}
            {ready&&runLab?<ReadControl enabled={guided} toggle={e=>{guide(v=>!v);focusSnapAfterPointer(e)}}/>:!s.kick&&s.defend&&!dead?<DefenseControls s={s} choose={switchTo} onBreak={attack} paused={g.paused||!!s.contact}/>:!s.kick&&!s.defend&&!action.run&&(pass||ready&&!drill)?<div className="driveTargets">{names.slice(1).map((name,i)=>
              <button key={name} className={s.adjustment?.routes[i+1]?'newRoute':''} disabled={g.paused} aria-pressed={ready?menu===i+1:undefined} aria-label={ready?'Hot route for '+name:undefined} onClick={()=>ready?openMenu(i+1):target(i+1)}><b>{i+1}</b>{name}</button>)}</div>
            :!s.defend&&!s.kick&&!dead&&s.phase==='carry'?<div className="driveTargets runnerMoves" aria-label="Ball carrier moves">
              {moves.map(([key,name,hotkey])=><button key={key} aria-label={name} onClick={()=>cut(key)} disabled={!!s.skill||g.paused} aria-pressed={s.skill?.kind===key}><b>{hotkey}</b>{name}</button>)}
             </div>:<span>{drill&&dead?(drill.retry?'Unscored retry':drillResult):drill&&ready?(!chosen?'Choose a call':action.run?'Steer after the handoff':'Throw to TE with 3 after the fake'):dead&&match?(match.after?.over?'Game over':match.after?.tryPlay?'Conversion':match.after?.awayBall?'You defend':'You attack'):s.kick?(ready?'Special teams':heading[s.phase]):dead?(finished.over?'Drive complete':line(finished)+' · '+field(finished.spot)):ready?action.name+' · steer after the handoff':heading[s.phase]}</span>}
          </>}
        </div>
        {review&&<ReplayMoments branch={moveReplay?alt.name:null} frames={tape(g)} index={g.replay} jump={jumpToMoment}/>}
        <p className="driveHelp">{study?'1, 2 or 3 to inspect another lane. Drag the clock to rewind. Esc returns to the handoff.':waiting?'Choose 1, 2 or 3 to run. Press B to inspect the blocks before deciding.':runLab&&guided&&ready?'Snap the ball. Time stops at the handoff so you can choose a lane.':hit?'Lime marks forward progress. Blue marks initial contact when the runner gains ground.':rushing?'The lime ring marks 2.5 yards around the QB. Orange traces the selected defender over the last 1.6 seconds.':watching?(alt?now+' · ':'')+'Drag to orbit. Reset to find a clear angle. Use the movement chart to jump to peak speed or the closest opponent.':view==='Helmet'&&!fallback&&!dead?'Tap ‹ or › to look to either side. Tap the number to face forward. Keys [ and ] turn your view. Steering stays relative to the field.':drill&&ready?'1 · Lead right     2 · Fake flat     Space · Snap':drill&&dead&&!review?'Compare both calls in the review. Only your first attempt counts.':alt?.kind==='call'?'Automatic replay. End replay to return to your live result.':measuring?'Select an offensive player to measure the nearest defender in yards. Trails show recent movement. Proximity alone cannot establish an assignment.':alt?.kind==='protection'?'Protection replay from the snap. End replay to return to your original result.':alt?.kind==='timing'?'Timing replay from the snap. End replay to return to the original result.':routeReplay?'Same play, target and throw timing from the snap. Both replays use automatic movement.':moveReplay?'Same decision point with automatic steering. End replay to return to the original result.':alt&&s.defend?'The offense reads the new coverage from the snap. End replay to return to your drive.':alt?'Simulated from the original release. End replay to return to your drive.':review?'Scrub through the snap or press P to pause. Change your angle with C.':
          s.kick?'A kick ends at the posts, the returner or the turf. Press P to pause and C to change your angle.':
          s.defend?dead?'Replay any coverage to see how the quarterback responds. The original result stands.':'Steer with WASD, arrows or a drag. Q switches defenders. E attacks the ball. Release to return to assignment.':
          ready&&!action.run?'Select a receiver to change his route. Y opens audibles. '+(canSlide(s.concept)?'L opens pass protection. ':'')+'After the snap, use 1–5 or tap to throw.':
          live&&s.phase==='carry'?'One move per carry. J or L cuts to the left or right of the offense. K adds a burst. Steer with WASD, arrows or drag.':
          !finished&&action.run?'Take the handoff, then use J or L to cut, or K to burst. Steer with WASD, arrows or a drag on the field.':
          finished&&g.choices?'Choose a receiver in Decision review to test the same throw. Your drive keeps its original result.':
          'Snap with Space. Pass with 1–5 or tap a target. Steer with WASD, arrows or a drag on the field. The runner advances automatically. Press P to pause.'}</p>
      </div>
      <aside className="driveSide">
        {compareReady&&review&&<SplitButton open={compareSnap}/>}
        {hit&&<ImpactReport frames={tape(g)} jump={jumpToMoment}/>}
        {watching&&<PlayerReport branch={alt?now:null} frames={tape(g)} index={g.replay} lens={lens} jump={jumpToMoment}/>}
        {drill&&!finished&&<Edge {...{s,drill,chosen}}/>}
        {drill?.row&&finished&&<ShortReview {...{s,drill,alt}} replay={a=>replayAt(0,false,a)}/>}
        {match&&ready&&<MatchOptions {...{match,s,choose:special}}/>}
        {!finished&&s.kick&&<KickPanel s={s} choose={special} disabled={!ready}/>}
        {study?<BlockSide study={study} read={g.read} frames={g.actual} change={inspect}/>:waiting&&<ReadScout read={g.read} frames={g.actual}/>}
        {!waiting&&!drill&&!finished&&!s.kick&&<><div className="driveHead"><h2>{s.defend?'Coverage':'Play call'}</h2><span>{drill?'Rep '+(drill.index+1):'Snap '+((match?.m.records.length??log.length)+1)}</span></div>
        {s.defend?<DefensiveCall s={s} choose={scheme=>chooseCall({...s,scheme})} disabled={!ready}/>:<>
        {!match&&ready&&<label className="labShell">Practice against
          <select value={fixed??''} onChange={e=>{
            const pick=e.target.value===''?null:+e.target.value
            setFixed(pick);load({...s,scheme:pick??s.seed%shells.length})
            // Keep keyboard focus in the native select while arrowing through choices.
            if(!e.target.matches(':focus-visible'))snapButton.current?.focus({preventScroll:true})
          }}>
            <option value="">Rotate defense</option>
            {shells.map((name,i)=><option key={i} value={i}>{name}</option>)}
          </select>
        </label>}
        <Playbook s={s} ready={ready} load={chooseCall}/></>}</>}
        {finished&&(!drill||g.drop)&&<section className="driveDebrief">
          <div className="driveHead"><h2>Decision review</h2><span>{drill?'Rep '+(drill.index+1):'Snap '+((match?.m.records.length??log.length)+1)}</span></div>
          {s.adjustment&&<p className="activeChecks">{adjustmentText(s.adjustment,names)}</p>}
          {match&&<MatchReview {...{match,s}}/>}
          {!s.kick&&<div className="kv"><span>Defense</span><strong>{s.shell}</strong></div>}
          {g.lanes&&<ReadReview game={g} compare={compareSnap}/>}
          {g.drop&&!drill&&<ProtectionReview key={s.seed+'-'+s.step} s={s} drop={g.drop} alternate={alt} inspect={inspectPlan}/>}
          {g.drop&&<Timing s={s} drop={g.drop} choices={g.choices} alternate={alt} replay={a=>replayAt(0,false,a)}/>}
          {s.contact&&<div className="kv"><span>After contact</span><strong>{yardage(finished.spot-s.contact.x)}</strong></div>}
          {g.moves&&<>
            <p>Ball carrier · {moveLabel(s.skill.kind)} at {s.skill.from.toFixed(2)}s</p>
            <div className="driveAlternates runnerBranches">{g.moves.map(a=>
             <button key={a.kind} onClick={()=>replayAt(0,false,a)} aria-pressed={a===alt} aria-label={'Replay '+a.name}>
              <Play size={11} fill="currentColor"/><b>{a.name}{a.kind===s.skill.kind&&<small>Your move</small>}</b><span>{outcome(a.verdict,s.tryPlay)}</span>
             </button>)}</div>
            <small>Each replay starts as you make your move. Automatic steering takes over, so the result can differ from your live carry.</small>
          </>}
          {s.kick?null:s.defend?<DefenseReview s={s} choices={g.choices} alternate={alt} replay={a=>replayAt(0,false,a)}/>:s.releaseInfo?<><div className="kv"><span>Release</span><strong>{s.releaseInfo.time.toFixed(2)}s · {names[s.target]}</strong></div>
            <div className="kv"><span>Closest to QB</span><strong>{s.releaseInfo.pressure.toFixed(1)} yd</strong></div>
            {g.routeChoices?.length>0&&<>
              <p>Did the hot routes help?</p>
              <div className="driveAlternates">{g.routeChoices.map(a=>
                <button key={a.kind} aria-label={'Replay '+a.name} aria-pressed={a===alt} onClick={()=>replayAt(0,false,a)}>
                  <Play size={11} fill="currentColor"/><b>{a.name}</b>
                  <span className={a.verdict.turnover||a.verdict.downs?'lost':a.verdict.first?'won':''}>{outcome(a.verdict,s.tryPlay)}</span>
                </button>)}</div>
              <small>Both start at the snap with the same play, coverage, target and throw timing. Neither uses your steering. A sack can beat the throw.</small>
            </>}
            {g.choices&&<>
              <p>Replay a different throw</p>
              <div className="driveAlternates">
                {g.choices.map(a=><button key={a.i} aria-label={'Replay throw to '+names[a.i]} aria-description={outcome(a.verdict,s.tryPlay)} aria-pressed={a===alt} onClick={()=>replayAt(0,false,a)}>
                  <Play size={11} fill="currentColor"/><b>{names[a.i]}{a.i===s.target&&<small>Your pick</small>}</b>
                  <span className={a.verdict.turnover||a.verdict.downs?'lost':a.verdict.first?'won':''}>{outcome(a.verdict,s.tryPlay)}</span>
                </button>)}
              </div>
              <small>Each throw starts at {s.releaseInfo.time.toFixed(2)}s with the same coverage. Runners go straight ahead after a catch, even on your pick.</small>
              {alt&&(!alt.kind||routeReplay||alt.kind==='timing')&&<button className="link originalReplay" onClick={()=>replayAt(0,false,null)}>Replay original snap <ArrowRight size={14}/></button>}
            </>}
            <p>Separation at release</p>
            {s.releaseInfo.windows.map(w=><div key={w.i} className={'driveGap'+(s.target===w.i?' picked':'')}><span>{names[w.i]}</span><div><i style={{width:Math.min(100,w.space*10)+'%'}}/></div><b>{w.space.toFixed(1)} yd</b></div>)}
            <small>Space to the nearest defender. A clear throwing lane also depends on depth and timing.</small></>:<p>{finished.play==='Sack'?'First contact at '+(s.contact?.from??finished.time).toFixed(2)+'s. Try a quicker release.':'Ball carried for '+yardage(finished.gain)+'.'}</p>}
        </section>}
        {drill?<ShortFoot drill={drill}/>:match?<MatchLog match={match} ready={ready||dead}/>:<><section><div className="driveHead"><h3>Drive log</h3><span>{attempts} {attempts===1?'snap':'snaps'}</span></div>
          {attempts===0?<small>{s.defend?'Stop the offense on fourth down, force a safety or intercept a pass.':'Score before you turn the ball over or run out of downs.'}</small>:
          [...log,...(dead?[{...finished,call:action.name,downAtSnap:line(s)}]:[])].map((p,i)=>
           <div key={i} className="driveLog"><span>{p.downAtSnap}<small>{p.call}</small></span><b>{p.play}<small>{p.turnover?(s.defend?'Takeaway':'Turnover'):yardage(p.gain)}</small></b></div>)}
        </section>
        <button className="link" style={{marginTop:14}} onClick={report} disabled={live}>Practice report <ArrowRight size={14}/></button>
        {fromFilm&&<Reference row={row} go={go} fromRun={start===0&&retry?.runEvent===row.event}/>}</>}
      </aside>
    </div>
  </div>
}

function Playbook({s,ready,load}){
 const [group,show]=useState('All')
 const call=calls[s.concept]
 const accepts=c=>group==='All'||(group==='Run'?c.run:!c.run)
 return <div className="offenseBook">
   <div className="callGroups" aria-label="Filter calls" role="group">
     {['All','Pass','Run'].map(v=><button key={v} disabled={!ready} aria-pressed={v===group} onClick={()=>show(v)}>{v}</button>)}
   </div>
   <div className="callCue"><strong>{call.set||'Doubles'} · {call.name}</strong><p>{call.note}</p></div>
   <div className="playCalls">{[0,1,2,3,4,5,6,10,7,8,9,11,12].map(i=>{const c=calls[i];return accepts(c)&&<button key={i} disabled={!ready} aria-label={c.name} aria-description={(c.set||'Doubles')+' · '+c.note} aria-pressed={i===s.concept} onClick={()=>load({...s,concept:i,adjustment:null})}>
     <Diagram index={i}/><b>{c.name}</b><small>{c.set||'Doubles'} · {c.run?'Run':c.fake?'Fake':'Pass'}</small></button>})}</div>
 </div>
}

function Diagram({index}){
 const c=calls[index]
 return <svg viewBox="-25 -17 50 26" aria-hidden="true">
   <path d="M-25 0H25" stroke="#698a9a" strokeWidth=".29"/>
   {[-3,-1.5,0,1.5,3].map(x=><circle key={x} cx={x} r=".55" fill="#e1edee"/>)}
   <circle cx="0" cy={-lineup(c)[0][0]} r=".75" fill="#ffb465"/>
   {c.routes.map((path,i)=>{
     const [depth,x]=lineup(c)[i+1],y=-depth
     return <g key={i}><circle cx={x} cy={y} r=".82" fill="currentColor"/>
       <polyline points={[[x,y],...path.map(([d,z])=>[z,-Math.min(16,d)])].map(a=>a.join(',')).join(' ')} stroke="currentColor" fill="none" strokeOpacity={c.run&&i!==4?.36:1} strokeWidth={c.run&&i===4?1.2:.49}/></g>
   })}
 </svg>
}

function drawMap(c,s){
  const ctx=c.getContext('2d')
  ctx.fillStyle='#153629';ctx.fillRect(0,0,c.width,c.height)
  const x=v=>(v+10)*9.5,z=v=>310+v*10
  for(let i=0;i<=100;i+=5){ctx.fillStyle='#708c7a';ctx.fillRect(x(i),43,1,534)}
  for(const [d,color] of [[s.spot,'#63d5fc'],[s.spot+s.distance,'#ffd651']]){ctx.fillStyle=color;ctx.fillRect(x(d),43,3,534)}
  if(s.phase==='ready'&&!s.kick&&!s.defend)s.paths.forEach((path,i)=>{
    if(calls[s.concept].run&&i!==4)return
    ctx.strokeStyle=s.adjustment?.routes[i+1]?'#ffb73d':'#e5ff83'
    ctx.lineWidth=s.adjustment?.routes[i+1]?3:2
    ctx.beginPath();for(const point of path)ctx.lineTo(x(point.x),z(point.z));ctx.stroke()
  })
  for(const p of s.players){ctx.fillStyle=(p.i<11)!==!!(s.game&&s.defend)?'#e93355':'white';ctx.beginPath();ctx.arc(x(p.x),z(p.z),6,0,6.29);ctx.fill()}
  if(s.defend){
    const p=s.players[s.defender]
    ctx.strokeStyle='#c2ff4a';ctx.lineWidth=3;ctx.beginPath();ctx.arc(x(p.x),z(p.z),11,0,6.29);ctx.stroke()
  }
  ctx.fillStyle='#fac669';ctx.beginPath();ctx.arc(x(s.ball.x),z(s.ball.z),5,0,6.29);ctx.fill()
}
