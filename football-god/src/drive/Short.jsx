import React,{useState,useLayoutEffect} from 'react'
import {ArrowRight,ChevronLeft,Play,Repeat2,ScanLine} from 'lucide-react'
import {calls} from './engine'
import {shells} from './defense'
import {options,size,loadShort,saveShort,newSeries,situationFor,readEdge,compareCalls,summarize,totals,converts} from './short'
import {byID,demo,club,downText,label as playLabel,rows} from '../data'
import {shortSpot,collectShort} from '../shortStudy.js'
import {fronts} from '../boxData'
import {splitBox} from '../box'
import './short.css'

const pair=['2025-REG-02-030','2025-REG-02-033']
const signed=value=>(value>0?'+':'')+value.toFixed(1)+' yd'
const label=v=>v.touch?'TD':v.turnover?'INT':v.play==='Broken up'?'Broken up':v.play==='Incomplete'?'Incomplete':
  (v.play==='Sack'?'Sack · ':'')+signed(v.gain)+(v.first?' · 1st':'')
const trace=s=>s.rows.map(r=>r.live?'won':'stopped')
const Return=()=> <a className="shortBack" href="#drive"><ChevronLeft size={15}/>Drive lab</a>
const title=source=>+source?.down===4?'Fourth & short':'Third & short'
const fromSpot=x=>x===50?'Midfield':x<50?'Own '+x:'Opp '+(100-x)
const Film=React.memo(function Film({source,reviewed}){
 if(demo)return null
 if(source){
  const offense=club(source.t)
  const peers=collectShort(rows,[]).filter(p=>p.down===String(source.down)&&p.yards===String(source.dist)&&p.unit===(offense==='SF'?'SF':'OPP'))
  return <section className="shortFilm">
   <h3>Study situation</h3>
   <a href={'#'+source.event}>{source.event} · {offense} at {source.spot} <ArrowRight size={14}/></a>
   <p>{downText(source)} · Q{source.q} {source.clock}</p>
   {reviewed&&<p><b>Game record</b> · {playLabel(source)} · {source.converted?'Converted':'Stopped'}</p>}
   <p>{offense==='SF'?'SF':'SF opponents'} converted <b>{peers.filter(v=>v.made).length} of {peers.length}</b> on this down and distance across all field positions in the loaded study.</p>
   <small>Only the down, distance and field position carry over. All six defenses, both calls and the athletes are simulated.</small>
   <div><a href="#short-study">Short-yardage dashboard <ArrowRight size={14}/></a></div>
  </section>
 }
 const history=fronts().filter(v=>v.unit==='SF'&&v.formation==='Under center'&&+v.r.down===3&&+v.r.dist===1)
 const {n,runs}=splitBox(history)
 return <section className="shortFilm">
  <h3>49ers film</h3>
  {n>0&&<p>SF ran <b>{runs} of {n}</b> eligible third-and-one plays from under center in the loaded study with a box count.</p>}
  {pair.every(id=>byID.get(id)?.frames?.length)&&<a href={'#compare/'+pair.join('/')+'/phase/2'}>Two third-and-ones at New Orleans <ArrowRight size={14}/></a>}
  <div><a href="#short-study">Short-yardage dashboard <ArrowRight size={14}/></a></div>
  <small>Only the down, distance and field positions carry over. The calls and athletes in this drill are fictional.</small>
 </section>
})
export function ShortHeader({drill,live}){
 return <>
  <h1>{title(drill.source)}</h1>
  <div className="shortTrack" aria-label="Series progress">
    <strong>{drill.retry?'Retry':'Rep'} {drill.index+1}/{size}</strong>
    {Array.from({length:size},(_,i)=><i key={i} className={trace(drill.series)[i]||(drill.index===i?'current':'')}/>)}
  </div>
  {!live&&<Return/>}
 </>
}
export function Edge({s,drill,chosen}){
 const {number,width,box,deep}=readEdge(s)
 return <div className="shortEdge">
   <div className="driveHead"><h2>Read the flat</h2><ScanLine size={19}/></div>
   <div className="shortMeter"><b>{box} in box</b><b>{deep} deep</b><b>Need {s.distance} yd</b></div>
   <p>Find <strong>#{number}</strong> on the offense’s left. Check his starting width against the tight end and count the defenders inside.</p>
   <details><summary>Show coaching cue</summary>
     <p>#{number} starts <b>{Math.abs(width).toFixed(1)} yd {width>0?'outside':'inside'}</b> the tight end.
     {width>0?' If he holds outside, he can close the flat. Check the right edge for the run.':
     ' If he steps toward the back, the tight end can escape left. Watch him through the fake.'}</p>
   </details>
   <p>{s.phase==='ready'&&!chosen?'Choose a run behind the slot or fake the handoff and find the tight end. Then snap.':calls[s.concept].note}</p>
   <small>{drill.retry?'This retry leaves your score unchanged.':'Only the live snap counts for your conversion score.'} At the whistle you can replay both calls against this defense.</small>
 </div>
}

export function Choice({s,choose,selected}){
 return <div className="shortPick" role="group" aria-label="Choose a short-yardage call">
   {options.map((i,n)=><button key={i} aria-pressed={selected&&s.concept===i} onClick={()=>choose(i)}>
    <kbd>{n+1}</kbd>{calls[i].name}<small>{n?'Fake right · throw left':'Run behind the slot'}</small>
   </button>)}
 </div>
}

export function ShortReview({s,drill,alt,replay}){
 const {other,picked,live}=drill.row
 const choices=drill.choices
 const pass=choices[1]
 const unused=choices.find(a=>a.concept!==s.concept)
 return <div className="shortReview">
   <div className="driveHead"><h2>{live?'Converted':'Stopped'}</h2><b>{drill.retry?'Unscored retry':drill.series.rows.filter(x=>x.live).length+'/'+drill.series.rows.length+' live'}</b></div>
   <p>{calls[s.concept].name} vs {s.shell} · {label(s.verdict)}</p>
   <div className="shortBranches">{choices.map(a=>
    <button key={a.concept} className={converts(a.verdict)?'converted':''} aria-pressed={alt===a} onClick={()=>replay(a)}>
      <Play size={12}/><span>{a.name}{s.concept===a.concept&&<small>Your call</small>}</span><b>{label(a.verdict)}</b>
    </button>)}
   </div>
   <p>{picked===other?picked?'Both calls converted in the replays.':'Neither replay converted.':picked?'Your call was the only replay that converted.':unused.name+' was the only replay that converted.'}
    {picked!==live&&(live?' You converted with your own inputs.':' Your replay converted with automatic controls.')}</p>
   <small>Both replays use automatic steering against the same defense. {pass.release?'The QB released to the tight end at '+pass.release.toFixed(2)+'s with '+pass.space.toFixed(1)+' yd of separation.':'Pressure prevented the throw.'}</small>
   <button className="shortAgain" onClick={drill.again}><Repeat2 size={15}/>Retry this look</button>
 </div>
}
export function ShortFoot({drill}){
 return <>{!drill.saved&&<p role="status">Browser storage unavailable. Keep this tab open to retain your progress.</p>}<Film source={drill.source} reviewed={!!drill.row}/></>
}
function Score({series,retry,restart,saved,source}){
 const stats=totals(series.rows)
 return <main className="shortScore">
  <Return/>
  <div className="shortTitle"><h1>{title(source)}</h1><button className="playGame" onClick={restart}>New series <ArrowRight size={16}/></button></div>
  <div className="shortMetrics">
    <div><strong>{stats.live}/{size}</strong><b>Live conversions</b></div>
    <div><strong>{stats.split?stats.correct+'/'+stats.split:'—'}</strong><b>Call reads</b></div>
  </div>
  <p>A call read counts only when one automatic replay converted and the other failed. The live score includes your steering, throw and timing on all six original snaps.</p>
  {!saved&&<p role="status">Browser storage unavailable. Keep this tab open to retain your progress.</p>}
  <div className="shortLog">
    {series.rows.map((r,i)=>{
     const cfg=situationFor(series.seed,i,shortSpot(source))
     return <button key={i} onClick={()=>retry(i)}>
       <b>{i+1}</b><span>{calls[r.call].name}<small>{fromSpot(cfg.spot)} · {shells[cfg.scheme]}</small></span>
       <span className={r.live?'won':''}>{r.live?'Converted':'Stopped'}<small>{r.play} · {signed(r.gain)}</small></span>
       <span>{r.picked===r.other?'Tie':r.picked?'Right call':'Other call'}<small>Replay read</small></span>
       <em>Retry <Repeat2 size={15}/></em>
     </button>
    })}
  </div>
  <Film source={source} reviewed/>
 </main>
}
export function ShortSeries({children,source}){
 const [series,setSeries]=useState(()=>loadShort(source?.event))
 const [index,show]=useState(()=>series.rows.length)
 const [saved,persist]=useState(true)
 const [retry,practice]=useState(0)
 const [analysis,review]=useState(null)
 const key=series.seed+'/'+index+'/'+retry
 useLayoutEffect(()=>{window.scrollTo(0,0);document.querySelector('.workspace')?.scrollTo(0,0)},[key])
 function store(next){
  persist(saveShort(next,source?.event))
  setSeries(next)
 }
 function repeat(i){practice(n=>n+1);show(i);review(null)}
 function advance(){show(series.rows.length);practice(0);review(null)}
 if(index===size)return <Score {...{series,saved,source}} retry={repeat} restart={()=>{store(newSeries());review(null);practice(0);show(0)}}/>
 const drill={series,index,retry,saved,source,...analysis,config:situationFor(series.seed,index,shortSpot(source)),
   finish(s){
    const choices=compareCalls(s),row=summarize(s,choices)
    if(!retry&&index===series.rows.length)store({...series,rows:series.rows.concat(row)})
    review({choices,row})
   },
   next:advance,again:()=>repeat(index)}
 return children(drill,key)
}
