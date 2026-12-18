import React from 'react'
import {ArrowLeft,ArrowRight,ChevronsRight} from 'lucide-react'
import {TEAM,boxScore,fgLength,minutes,plan} from './match.js'
import {possessions,trialFrom} from './series.js'
import {adjustmentText,normalize} from './audible.js'
import {names,calls} from './engine.js'
import {sideline} from './strategy.js'
import './match.css'

const sign=n=>(n>0?'+':'')+n.toFixed(1)
const team=away=>TEAM[Number(away)]
const result=m=>m.home===m.away?'Draw':m.home>m.away?'Victory':'Defeat'
const ballSide=m=>m.awayBall?'Defense':'Offense'
const periodName=m=>m.over?'Final':m.tryPlay?'Try':'Q'+m.q
const kickLabel=k=>k.kind==='Punt'?Math.round(k.net)+' net yards':k.good?'Good':k.result
const yardline=v=>Math.abs(v-50)<.05?'Midfield':(v>50?'Opp ':'Own ')+Number(Math.min(v,100-v).toFixed(1))

export function Score({m,now}){
  return <section className="gameScore" aria-label="Scoreboard">
    {TEAM.map((t,i)=><div key={i} className={'clubScore '+(i?'blue':'red')}>
      <i aria-hidden/>{t}<b>{i?m.away:m.home}</b>
      {!!i===m.awayBall&&!m.over&&<span aria-label="Has possession">●</span>}
    </div>)}
    <strong>{periodName(m)}</strong><time>{minutes(Math.max(0,m.seconds-(m.tryPlay?0:Math.floor(now||0))))}</time>
    <em>{m.over?result(m):ballSide(m)}</em>
  </section>
}

function Summary({m}){
  const home=boxScore(m,false),away=boxScore(m,true)
  const points=(q,i)=>m.records.reduce((n,r)=>n+(r.q===q&&+r.creditedAway===i?r.scored:0),0)
  return <>
    <table className="quarterScore">
      <thead><tr><th>Team</th>{[1,2,3,4].map(q=><th key={q}>{q}</th>)}<th>Total</th></tr></thead>
      <tbody>{TEAM.map((t,i)=><tr key={i}><th>{t}</th>{[1,2,3,4].map(q=><td key={q}>{q>m.q?'–':points(q,i)}</td>)}<td>{i?m.away:m.home}</td></tr>)}</tbody>
    </table>
    <div className="matchStats">{Object.keys(home).map(k=><div key={k}><b>{home[k]}</b><span>{k}</span><b>{away[k]}</b></div>)}</div>
  </>
}

function Ledger({m,series,practice}){
  const records=series?.snaps||m.records
  return <div className="matchPlays">
    {[...records].reverse().map((r,i)=>{
      const index=(series?.index??0)+records.length-i-1
      return <div key={index} className={r.scored?'scored':''}>
      <small>Q{r.q} · {minutes(r.time)} · {team(r.awayBall)} · {r.tryPlay?'Try':r.down+' & '+Math.ceil(r.distance-1e-6)+' · '+yardline(r.spot)}</small>
      <b>{r.call} · {r.title}{!r.kick&&!r.tryPlay&&typeof r.play==='string'&&r.play!==r.title&&' · '+r.play}</b><strong>{r.scored?'+'+r.scored+' '+team(r.creditedAway):r.kick?r.call==='Punt'?Math.round(r.net)+' net':'':r.turnover?'INT':sign(r.gain)+' yd'}</strong>
      {!r.kick&&<small>{r.scheme}{r.target?' · '+r.target+' at '+r.release.toFixed(2)+'s':''}{r.pressure!=null?' · QB space '+r.pressure.toFixed(1)+' yd':''}</small>}
      {r.adjustment&&<small>{adjustmentText(normalize(calls.findIndex(c=>c.name===r.call),r.adjustment),names)}</small>}
      {practice&&trialFrom(m,index)&&<button className="link" aria-label={'Practice snap '+(index+1)} onClick={()=>practice(index)}>Practice snap {index+1} <ArrowRight size={13}/></button>}
    </div>})}
  </div>
}

function FieldProgress({d}){
  const from=d.start.spot,to=d.end
  return <div className="fieldProgress" aria-hidden>
    <i style={{left:Math.min(from,to)+'%',width:Math.abs(to-from)+'%',background:to<from?'#ff8b79':undefined}}/>
    <span style={{left:from+'%'}}/><b style={{left:to+'%'}}/>
  </div>
}

export function Final({m,restart,leave,practice}){
  const drives=possessions(m)
  const [picked,pick]=React.useState(null)
  const series=drives[picked]
  const log=React.useRef(null)
  function selectSeries(i){
    pick(i===picked?null:i)
    if(innerWidth<=700&&i!==picked)requestAnimationFrame(()=>log.current?.scrollIntoView({block:'start'}))
  }
  return <div className="matchEnd">
    <div className="matchFinalTop"><div><small>FINAL · FOUR QUARTERS</small><h1>{result(m)}</h1></div><Score m={m}/>
    <button className="driveSnap" onClick={restart}>Rematch <ArrowRight size={16}/></button>
    <button className="basic" onClick={leave}>Drive Lab</button></div>
    <div className="matchColumns">
      <section><h2>Possessions</h2>
        <p>Both teams move right. Bars show net yards on offense. Choose a possession to inspect each snap.</p>
        <div className="seriesScale"><span>Own goal</span><span>50</span><span>End zone</span></div>
        <div className="seriesList">
        {drives.map((d,i)=><button key={i} aria-pressed={i===picked} className={d.away?'visiting':''} onClick={()=>selectSeries(i)}>
          <div><b>{team(d.away)}</b> · Q{d.start.q} {minutes(d.start.time)}<strong>{d.outcome}</strong></div>
          <FieldProgress d={d}/>
          <div>{yardline(d.start.spot)} · {sign(d.gain)} yd · {minutes(d.elapsed)}
           {d.points>0&&<strong>+{d.points} {team(d.credited)}</strong>}</div>
        </button>)}
        </div>
        <h2>Box score</h2><Summary m={m}/>
      </section>
      <section ref={log}>
        <div className="seriesTitle"><h2>Game log</h2>{series&&<button className="link" onClick={()=>pick(null)}>Show all snaps</button>}</div>
        {series&&<h3>{team(series.away)} · Q{series.start.q} {minutes(series.start.time)}</h3>}
        {m.records.some((r,i)=>trialFrom(m,i))&&<p>Try a different decision in Drive Lab from the same spot, call and coverage. The final score stays saved.</p>}
        <Ledger {...{m,series,practice}}/>
      </section>
    </div>
  </div>
}

export function MatchHeader({match,shown,live,review}){
 const {m,after,leave}=match
 return <>
  <button className="basic leaveGame" title="Return to Drive Lab" disabled={live&&!review} onClick={leave}><ArrowLeft size={15}/> Lab</button>
  <Score m={review?m:after||m} now={review||!after?shown.time:0}/>
 </>
}
export function MatchLog({match,ready}){
 const {m,after,storage}=match,box=after||m
 return <section className="gameLog">
  <details><summary>Box score · {box.records.length} snaps</summary><Summary m={box}/></details>
  {box.records.length>0&&<details><summary>Game log</summary><Ledger m={box}/></details>}
  {match.profile.team&&<details><summary>{match.profile.team} profile</summary>
   <small>Harbor uses all available meetings with {match.profile.team}. Historical run lanes and throw depth influence the simulated play mix. Actual reads and outcomes happen on the field. This is a retrospective practice setting.</small>
  </details>}
  <details><summary>Game rules</summary>
   <small>You play as Forge in red. Switch sides at each change of possession. Four {m.length/60}-minute quarters, then a final score. Ties stand. A running clock costs 13 seconds between plays, or three in hurry-up. The clock stops for incomplete passes, out of bounds and possession changes. Halftime starts Harbor at its 30. A safety gives the defense two points and possession at its 40.</small>
   <small>Kickoffs use automatic placement at the 30. Interceptions stop at the catch. Punts end at the landing spot or a touchback. Extra points and two-point attempts use an untimed down. This is a fictional simulation.</small>
  </details>
  {ready&&box.records.length>0&&<button className="link" onClick={match.reset}>Restart game</button>}
  <small>{storage?'Saves after each whistle on this device.':'Browser storage unavailable. Keep this game open.'}</small>
 </section>
}

export function KickPanel({s,choose,disabled}){
 const k=s.kick
 return <>
   <div className="driveHead"><h2>{k.kind==='Punt'?'Punt':k.kind==='FG'?'Field goal':'Extra point'}</h2><span>{k.kind!=='Punt'&&Math.round(fgLength(s.spot))+' yd'}</span></div>
   <div className="windGauge">Crosswind <b>{k.wind<0?'←':'→'} {Math.abs(k.wind).toFixed(1)} yd/s²</b></div>
   {!s.defend?<>{[['aim','Aim',-9,9,.5],['power','Power',55,100,1]].map(([key,title,min,max,step])=>
    <label key={key} className="kickSlider">{title} <b>{k[key]}{key==='aim'?'°':'%'}</b>
    <input type="range" min={min} max={max} step={step} disabled={disabled} value={k[key]} aria-label={title} onChange={e=>choose(k.kind,{...k,[key]:+e.target.value})}/></label>)}
   <p>{k.kind==='Punt'?'Place the punt before the goal line. A touchback gives Harbor its 20.':'Aim against the crosswind. Leave enough power to clear the bar.'}</p>
   </>:<p>Harbor has sent out the kicking unit. Start the play to follow the kick.</p>}
 </>
}

export function MatchOptions({match,s,choose}){
 const {m,quick,hurry,model,config}=match
 const opted=s.kick?.kind
 const tip=sideline(m,quick),p=config.profile
 return <div className="matchOptions">
   {m.records.length===0&&<label className="periodSelect">Quarter length
    <select aria-label="Quarter length" value={m.length} onChange={e=>match.length(+e.target.value)}>{[60,120,180].map(n=><option key={n} value={n}>{n/60} min</option>)}</select></label>}
   {match.dossiers.size>0&&(m.records.length===0?
    <label className="periodSelect">Harbor profile
     <select aria-label="Harbor profile" value={match.profile.team||''} onChange={e=>match.select(e.target.value)}>
      <option value="">All opponents</option>
      {[...match.dossiers].map(([team,v])=><option key={team} value={team}>{team} · {v.games.length} {v.games.length===1?'game':'games'}</option>)}
     </select>
    </label>:match.profile.team&&<div className="gameOpponent">{match.profile.team} tendencies · Harbor</div>)}
   {!s.defend&&<div className="matchCalls">
     <button aria-pressed={!opted} onClick={()=>choose(null)}>{m.tryPlay?'Go for two':'Play'}</button>
     {m.tryPlay?<button aria-pressed={opted==='PAT'} onClick={()=>choose('PAT')}>Extra point</button>:<>
       {fgLength(s.spot)<=66&&<button aria-pressed={opted==='FG'} onClick={()=>choose('FG')}>FG · {Math.round(fgLength(s.spot))} yd</button>}
       <button aria-pressed={opted==='Punt'} onClick={()=>choose('Punt')}>Punt</button>
     </>}
   </div>}
   {!m.tryPlay&&!opted&&!s.defend&&<button className="matchTempo" onClick={()=>hurry(!quick)} aria-pressed={quick}><ChevronsRight size={16}/>Hurry-up <b>{quick?'3s':'13s'} huddle</b></button>}
   {s.defend&&!m.tryPlay&&!opted&&<div className="scouting">
     <strong>Run tendency · {Math.round(config.runRate*100)}%</strong>
     <div><i style={{width:100*config.runRate+'%'}}/></div>
     {config.attack?<small>{config.attack.scope} · {model.team} ran on {config.attack.runs}/{config.attack.n} plays. Combined with 16 plays at the estimated rate for other opponents. Late deficits favor passing.</small>:
      <small>{model?'Fit to '+model.n.toLocaleString('en-US')+' opponent snaps in '+model.games+' SF games. Game time scaled to regulation.':'Built-in computer tendencies.'} Late deficits favor passing.</small>}
   </div>}
   {p&&!opted&&!tip&&<details className="scoutDetail">
     <summary>5+ rushers · {Math.round(100*(p.five+p.six)/p.n)}% in study</summary>
     <small>{p.scope}. {match.profile.pooledRush?'Fewer than 24 eligible plays for '+match.profile.team+'. Using all opponents. ':''}{match.profile.pooledRush||!match.profile.team?'Opponents':match.profile.team} sent five on {p.five} plays and six or more on {p.six} of {p.n} SF dropbacks with at least four rushers across {p.games} games.</small>
     <small>Harbor has a <b>{Math.round(100*config.rushRate)}% chance</b> of sending five or more now. Six or more maps to a six-man blitz. {p.cover?'Four-man coverage uses '+p.cover.length+' Cover 1, 2 and 3 tags from the study.':'Coverage rotates separately.'}</small>
     {config.read&&<small>Simulation rule · Each extra pass over runs in the last {config.read.total} plays adds two percentage points to the five-man chance. Each extra run takes two away.</small>}
   </details>}
   {tip&&<div className="scouting" role="status"><strong>{tip.heading}</strong><small>{tip.detail}</small></div>}
   {!tip&&!s.defend&&config.read&&!opted&&<small>Harbor has seen {config.read.attempts} pass calls in your last {config.read.total} plays. Its coverage can adjust.</small>}
 </div>
}
export function MatchReview({match,s}){
 const {after}=match
 if(!after)return null
 const r=after.records.at(-1)
 return <div className="matchNotice">
   <strong>{after.over?result(after):after.tryPlay?(after.awayBall?(plan(after).kick?'Harbor kicks the extra point':'Harbor goes for two'):'Try for one or two'):team(after.awayBall)+' ball · '+yardline(after.spot)}</strong>
   <small>{s.kick?kickLabel(s.kick)+' · ':''}{r.seconds}s play{r.huddle?' + '+r.huddle+'s huddle':''}{r.q!==after.q?' · '+(after.q===3?'Halftime':'End of Q'+r.q):''}</small>
 </div>
}
