import Drill from './Drill.jsx'
import React, {useState} from 'react'
import {ArrowUpRight, ChevronLeft, ChevronRight} from 'lucide-react'
import {club, rows, downText, result, files, readTable} from './data'
import {forecasts, summarize} from './forecast'
import {useReportHistory} from './reportHistory'
import './Forecast.css'

const seasons = [...new Set(rows.map(r=>String(r.season)))]
const audit = files.includes('Pre-snap-audit.csv') ? readTable('Pre-snap-audit.csv') : []
const pct = p => (p * 100).toFixed(1) + '%'
const week = r => r.phase === 'POST' ? (+r.w === 19 ? 'WC' : 'DIV') : 'W' + r.w.padStart(2,'0')
const sideOf = r => r.t === 'SF' ? 'SF' : 'OPP'
const outcome = (v, task) => task === 'run' ? result(v.r) : v.y ? 'Converted' : 'Stopped'
const bin = p => Math.min(4, Math.floor(p * 5))

export function Estimate({row, open}) {
  const tests = ['run', 'convert'].map(t => forecasts(rows, row.season, sideOf(row), t).find(v => v.r.event === row.event))
  const first = tests[0]
  if (row.phase === 'LAB') return null
  return <div className="readout">
    <h3>Pre-snap estimate</h3>
    {first ? <>
      {tests.map((v,i)=>v && <div key={i} className="kv"><span>{i ? 'Conversion' : 'Run'}<br/><small>{v.used ? v.formation : 'Situation only'} · {v.used ? v.tagged : v.n} training plays</small></span><b>{pct(v.p)}</b></div>)}
      <p>{first.games} earlier SF games{sideOf(row)==='OPP'?' · all opponents pooled':''}</p>
      <p className="fine">Assumes an eligible scrimmage play. Kicks and penalties are excluded.</p>
    </> : <p>Requires three prior games in this season and an eligible run or dropback.</p>}
    <button className="link" onClick={open}>See pre-snap results <ArrowUpRight size={14}/></button>
  </div>
}

export default function Forecast({row, go, openFile, resume={}}) {
  const [season, setSeason] = useState(seasons.includes(resume.season) ? resume.season : String(row.season))
  const [side, setSide] = useState(['SF','OPP'].includes(resume.side) ? resume.side : sideOf(row))
  const [task, setTask] = useState(resume.task==='convert' ? 'convert' : 'run')
  const [sort, order] = useState(resume.sort==='time' ? 'time' : 'miss')
  const data = forecasts(rows, season, side, task)
  const playoffs = data.some(v=>v.r.phase==='POST')
  const [period, setPhase] = useState(['REG','POST'].includes(resume.phase) ? resume.phase : 'all')
  const phase = playoffs ? period : 'all'
  const pool = data.filter(v=>phase==='all'||v.r.phase===phase)
  const games = [...new Set(pool.map(v=>v.r.game_id))].map(id=>{
    const plays = pool.filter(v=>v.r.game_id===id)
    return {id, r:plays[0].r, ...summarize(plays)}
  })
  const [chosen, pick] = useState(()=>games.some(g=>g.id===resume.chosen) ? resume.chosen : '')
  const selected = pool.filter(v=>!chosen||v.r.game_id===chosen)
  const stats = summarize(selected)
  const bins = Array.from({length:5}, (_,i)=>summarize(selected.filter(v=>bin(v.p)===i)))
  const [bucket, band] = useState(()=>Number.isInteger(resume.bucket)&&bins[resume.bucket] ? resume.bucket : -1)
  const list = selected.filter(v=>bucket===-1||bin(v.p)===bucket)
  if (sort==='miss') list.sort((a,b)=>Math.abs(b.p-b.y)-Math.abs(a.p-a.y))
  const step = 8
  const [page, turn] = useState(()=>Number.isInteger(resume.page)&&resume.page>=0&&resume.page*step<list.length ? resume.page : 0)
  const start = page * step
  useReportHistory('#forecast',row,{season,side,task,phase,chosen,bucket,page,sort})
  const change = (fn, value) => {fn(value); turn(0); band(-1); if(fn!==pick)pick('')}
  const metric = task === 'run' ? 'run' : 'conversion'
  const record = !chosen && phase==='all' && audit.find(a=>a.season===season&&a.side===side&&a.task===task&&
    +a.test_plays===stats?.n&&Math.abs(+a.brier_alignment_with_fallback-stats.model)<1e-6&&Math.abs(+a.brier_situation-stats.situ)<1e-6)
  const delta = stats && stats.model - stats.situ
  return <main className="fc">
    <div className="fcFilters">
      <h1>Pre-snap test</h1><Drill pool={list} task={task} go={go}/>
      <select aria-label="Prediction" value={task} onChange={e=>change(setTask,e.target.value)}>
        <option value="run">Run or dropback</option><option value="convert">3rd & 4th down conversion</option>
      </select>
      <select aria-label="Offense" value={side} onChange={e=>change(setSide,e.target.value)}>
        <option value="SF">49ers offense</option><option value="OPP">Opponents vs SF</option>
      </select>
      <select aria-label="Test season" value={season} onChange={e=>{change(setSeason,e.target.value);setPhase('all')}}>
        {seasons.map(y=><option key={y}>{y}</option>)}
      </select>
      {playoffs&&<select aria-label="Test period" value={phase} onChange={e=>change(setPhase,e.target.value)}>
        <option value="all">Full season</option><option value="REG">Regular season</option><option value="POST">Playoffs</option>
      </select>}
    </div>
    {!stats ? <p className="empty">This selection needs three earlier games and eligible plays to test.</p> : <>
    <div className="fcGrid">
      <section className="fcBox">
        <div className="bar"><h2>Prediction error</h2><small>Brier score · lower is better</small></div>
        {[[stats.base,'Down only'],[stats.situ,'Situation'],[stats.model,'+ Alignment']].map(([val,key],i)=>
          <div key={key} className="fcScore"><b>{key}</b><div><i style={{width:pct(val/Math.max(.32,stats.model,stats.base,stats.situ)),background:i===2?'var(--lime)':''}}/></div><strong>{val.toFixed(4)}</strong></div>)}
        <p className="fcChange">{stats.tagged===0?'No charted alignment here. Both estimates use the game situation.':
          'Adding alignment '+(Math.abs(delta)<.00005?'left error unchanged':(delta<0?'lowered':'raised')+' error by '+Math.abs(delta).toFixed(4))+' on this sample.'}</p>
        <small>{stats.n} plays tested · {stats.tagged} with alignment · first 3 games reserved for training</small>
        {record&&<details className="fcAudit">
          <summary>{record.games_lower_error} of {record.test_games} games improved with alignment</summary>
          <p>Lower error in {record.games_lower_error}, higher in {record.games_higher_error}, unchanged in {record.games_equal_error}.</p>
          <p>95% range for the change in error, with games resampled 20,000 times and estimates held fixed, is {(+record.paired_game_bootstrap_low95).toFixed(5)} to {(+record.paired_game_bootstrap_high95).toFixed(5)}. Negative values favor using alignment. Games share training data, and this range omits uncertainty in fitting the model.</p>
          <button className="link" onClick={()=>openFile('Pre-snap-audit.csv')}>See audit table <ArrowUpRight size={14}/></button>
        </details>}
      </section>
      <section className="fcBox">
        <div className="bar"><h2>Calibration</h2><small>Mean {metric} probability vs result</small></div>
        <div className="fcBin"><small>Forecast</small><small className="fcLegend">Predicted</small><small>Actual</small><small>Plays</small></div>
        {bins.map((b,i)=><button key={i} aria-pressed={bucket===i} disabled={!b} className="fcBin" onClick={()=>{turn(0);band(bucket===i?-1:i)}}>
          <span>{20*i}–{20*(i+1)}%</span>
          <span>{b?pct(b.p):'—'}<i style={{width:pct(b?.p||0)}}/></span>
          <span>{b?pct(b.actual):'—'}<i style={{width:pct(b?.actual||0)}}/></span><span>{b?.n||0}</span>
        </button>)}
      </section>
    </div>
    <section className="fcBox fcWeeks">
      <div className="bar"><h2>By game</h2><span><i/>Predicted <i/>Actual {metric} rate</span>
        <button className="link" onClick={()=>change(pick,'')}>{chosen?'Clear game':'All games'} · {games.length}</button></div>
      <div className="fcBars">{games.map(g=>
        <button key={g.id} aria-pressed={chosen===g.id} onClick={()=>change(pick,chosen===g.id?'':g.id)}
         title={g.n+' plays · forecast '+pct(g.p)+' · actual '+pct(g.actual)+' · Brier '+g.model.toFixed(4)}>
          <span>{Math.round(g.actual*100)}%</span>
          <div><i style={{height:pct(g.p)}}/><i style={{height:pct(g.actual)}}/></div>
          <b>{club(g.r.opp)}</b><small>{week(g.r)}</small>
        </button>)}</div>
    </section>
    <section className="fcBox">
      <div className="fcFilters">
        <h2>{list.length} {list.length===1?'play':'plays'} {chosen?'· '+week(selected[0].r)+' '+club(selected[0].r.opp):''}</h2>
        {bucket>=0&&<button className="link" onClick={()=>{turn(0);band(-1)}}>{20*bucket}–{20*(bucket+1)}% ×</button>}
        <select aria-label="Play order" value={sort} onChange={e=>{turn(0);order(e.target.value)}}><option value="miss">Biggest misses</option><option value="time">Game order</option></select>
        <button aria-label="Previous plays" disabled={!page} onClick={()=>turn(page-1)}><ChevronLeft size={17}/></button>
        <small>{page+1} / {Math.ceil(list.length/step)}</small>
        <button aria-label="Next plays" disabled={start+step>=list.length} onClick={()=>turn(page+1)}><ChevronRight size={17}/></button>
      </div>
      <div className="fcTable">
        <div className="fcRow"><span>Game</span><span>Time</span><span>Down</span><span>Spot</span><span>Alignment</span><span>Situation</span><span>Predicted {metric}</span><span>Actual</span></div>
        {list.slice(start,start+step).map(v=><button key={v.r.event} className="fcRow" onClick={()=>go(v.r.event)}
          title={v.r.event+' · '+v.n+' prior plays in '+v.games+' games · '+v.tagged+' tagged'}>
          <b>{week(v.r)} {club(v.r.opp)}</b><span>Q{v.r.q} {v.r.clock}</span><span>{downText(v.r)}</span><span>{v.r.spot}</span>
          <span>{v.formation||'Uncharted'}</span><span>{pct(v.situ)}</span><strong data-label={metric}>{pct(v.p)}</strong><span>{outcome(v,task)}</span><ArrowUpRight size={15}/>
        </button>)}
      </div>
    </section>
    <details className="fcMethod"><summary>How the test works</summary>
      <p>Each test game uses only earlier games in that season. The first three train the model. Playoff tests can use earlier regular-season games. Opponents are pooled separately from San Francisco.</p>
      <p>The down baseline adds one success and one failure per down. The situation model uses down, yards to go, field position, pre-snap score and clock. The alignment model trains on tagged snaps and adds the FTN shotgun, pistol or under-center label. It falls back to situation alone for missing or conflicting tags, or fewer than 20 tagged training plays.</p>
      <p>Both models use ridge logistic regression. Brier score averages the squared difference between each probability and the actual zero or one. Calibration groups show the mean prediction and observed frequency. Small samples can swing widely.</p>
      <p>Only runs and dropbacks with valid situations count. Sacks and scrambles count as dropbacks. Conversions require a third- or fourth-down attempt with a recorded result. Flags, disputed rows, punts and kicks are excluded. These retrospective estimates assume a qualifying play. The actual call remains unknown. FTN Data via nflverse · CC BY-SA 4.0.</p>
    </details>
    </>}
  </main>
}
