import React, {useEffect, useRef, useState} from 'react'
import {ArrowRight, ArrowUpRight, Crosshair, RotateCcw, X} from 'lucide-react'
import {club, downText, result, seasonWeek, startAt} from './data'
import './Drill.css'

function draw(pool) {
  const plays = [...new Map(pool.map(v => [v.r.event, v])).values()]
  const size = Math.min(10, plays.length)
  for (let i = 0; i < size; i++) {
    const j = i + Math.floor(Math.random() * (plays.length - i))
    ;[plays[i], plays[j]] = [plays[j], plays[i]]
  }
  return plays.slice(0, size)
}

const pct = p => Math.round(p * 100) + '%'
const call = (v, run) => run ? (v.y ? 'Run' : 'Dropback') : (v.y ? 'Converted' : 'Stopped')
const error = (p,y) => (p - y) ** 2
function playDetail(v,run) {
  const type = result(v.r)
  const yards = v.r.y == null ? '' : (v.r.y > 0 ? '+' : '') + v.r.y + ' yd'
  return [type === call(v,run) ? '' : type, yards].filter(Boolean).join(' · ')
}

function Situation({play}) {
  const {r, formation} = play
  const line = startAt(r), sticks = Math.min(100, line + Number(r.dist))
  return <div className="drillContext" id="drill-context">
    <div className="drillSpread">
      <span>{r.season} · {seasonWeek(r)} · Q{r.q} {r.clock}</span>
      <b>SF {r.sf_before} &nbsp;–&nbsp; {club(r.opp)} {r.opp_before}</b>
    </div>
    <div className="drillSituation">
      <strong>{club(r.t)} ball</strong><strong>{downText(r)}</strong><strong>{r.spot}</strong>
      <span>{formation || 'Alignment unknown'}</span>
    </div>
    <svg viewBox="-6 0 512 58" aria-hidden="true">
      <rect x="-6" width="512" height="58" rx="4" fill="#20362d"/>
      {Array.from({length:10}, (_,i) =>
        <rect key={i} x={i*50} width="25" height="58" fill="#345843" opacity=".45"/>)}
      {Array.from({length:21},(_,i)=>
        <path key={i} d={'M'+(i*25)+' 0v58'} stroke="#d8ffe9" opacity={i%2 ? .12 : .38}/>)}
      {Array.from({length:9},(_,i)=>
        <text key={i} x={(i+1)*50} y="35" textAnchor="middle" fontSize="15" fontWeight="700" fill="#bdd1c6" opacity=".65">
          {Math.min(i+1,9-i)*10}
        </text>)}
      <rect x={line*5} width={(sticks-line)*5} height="58" fill="#f7db5b" opacity=".15"/>
      <path d={'M'+sticks*5+' 0v58'} stroke="#f7db5b" strokeWidth="3"/>
      <path d={'M'+line*5+' 0v58'} stroke="#73c9ff" strokeWidth="3"/>
      <path d="M-6 -9L6 0L-6 9Z" transform={'translate('+line*5+' 29)'} fill="#b4e9ff" stroke="#11263a"/>
    </svg>
  </div>
}

export default function Drill({pool, task, go}) {
  const modal = useRef(null), focus = useRef(null)
  const [deck, setDeck] = useState([])
  const [index, setIndex] = useState(0)
  const [guess, setGuess] = useState(50)
  const [answers, setAnswers] = useState([])
  const run = task === 'run'
  const play = deck[index]
  const shown = answers.length > index
  const done = deck.length > 0 && deck.length === answers.length
  const score = from => answers.length
    ? (answers.reduce((sum,v) => sum + error(v[from],v.y),0) / answers.length).toFixed(4)
    : '—'
  const mine = score('user'), theirs = score('p')
  function start() {
    setDeck(draw(pool))
    setIndex(0)
    setAnswers([])
    setGuess(50)
  }
  function review(event) {
    modal.current.close()
    go(event)
  }
  function advance() {
    if (done) start()
    else if (shown) {
      setIndex(index+1)
      setGuess(50)
    } else setAnswers([...answers, {...play, user:guess/100}])
  }
  useEffect(() => {
    if (!deck.length) return
    if (!modal.current.open) modal.current.showModal()
    focus.current?.focus()
  }, [deck, index, shown])

  return <>
    <button type="button" className="drillAction" disabled={!pool.length} onClick={start} aria-haspopup="dialog">
      <Crosshair size={16}/> Test yourself
    </button>
    <dialog ref={modal} className="drill" aria-labelledby="drill-title" onClose={()=>setDeck([])}
      onKeyDown={e=>e.stopPropagation()} onClick={e=>{if(e.target===modal.current)modal.current.close()}}>
      {play && <div className="drillBody">
        <div className="drillSpread">
          <h2 id="drill-title">Pre-snap challenge</h2>
          <span>Play {index+1} / {deck.length}</span>
          <button aria-label="Close challenge" onClick={()=>modal.current.close()}><X size={19}/></button>
        </div>
        <div className="drillProgress" aria-hidden="true">{deck.map((v,i)=>
          <i key={v.r.event} className={i<answers.length?'scored':i===index?'up':''}/>)}</div>
        <Situation play={play}/>
        <div aria-live="polite" aria-atomic="true">
          {shown ? <div className="drillReveal">
            <div className="drillSpread">
              <h3>{call(play,run)}</h3>
              <span>{playDetail(play,run)}</span>
              <button className="link" onClick={()=>review(play.r.event)}>Open play <ArrowUpRight size={14}/></button>
            </div>
            <p>{run?'Run':'Conversion'} probability &nbsp; You <b>{guess}%</b> · Model <b>{pct(play.p)}</b></p>
            <small>Model trained on {play.games} earlier games · {play.used?'Includes alignment':'Situation only'}</small>
          </div> : <div className="drillGuess">
            <div className="drillSpread">
              <label htmlFor="drill-guess">{run?'Chance of a run':'Chance of converting'}</label>
              <strong>{guess}%</strong>
            </div>
            <input id="drill-guess" type="range" aria-describedby="drill-context" aria-valuetext={guess+'%'}
              min="0" max="100" step="1" ref={focus} value={guess} onChange={e=>setGuess(+e.target.value)}
              onKeyDown={e=>{if(e.key==='Enter'&&!e.repeat){e.preventDefault();advance()}}}/>
            <div className="drillSpread"><small>{run?'Dropback':'Stopped'}</small><small>{run?'Run':'Converted'}</small></div>
            <small>{run?'Sacks and scrambles count as dropbacks.':'Only third- and fourth-down runs and dropbacks count.'}</small>
          </div>}
        </div>
        <div className="drillTotals">
          <span>Brier score<small>Lower is better</small></span>
          <span>You <b>{mine}</b></span>
          <span>Model <b>{theirs}</b></span>
        </div>
        {done && <div className="drillSummary">
          <h3>{mine===theirs?'Even scores':Number(mine)<Number(theirs)?'You were closer':'The model was closer'} this round</h3>
          <details><summary>Review {answers.length===1?'this play':'all '+answers.length+' plays'}</summary>
            {answers.map(v=><button key={v.r.event} onClick={()=>review(v.r.event)}>
              <b>{v.r.event}</b><span>{call(v,run)}</span><span>You {pct(v.user)} · Model {pct(v.p)}</span><ArrowUpRight size={14}/>
            </button>)}
          </details>
        </div>}
        <button className="drillAction" ref={shown?focus:null} onClick={advance}>
          {done?<><RotateCcw size={16}/>Play again</>:<>{shown?'Next play':'Reveal result'}<ArrowRight size={16}/></>}
        </button>
      </div>}
    </dialog>
  </>
}
