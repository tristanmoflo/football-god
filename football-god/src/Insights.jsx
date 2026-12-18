import React, { useMemo, useState } from 'react'
import {
  ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, Files, Info,
  ListFilter, NotebookText, Table2, X
} from 'lucide-react'
import { teamInsights } from './analysis.js'
import { useReportHistory } from './reportHistory'
import './Insights.css'

const pct = (rate, decimals = 1) => rate == null ? '—' : (rate * 100).toFixed(decimals) + '%'
const change = value => value == null ? '—' : (value < 0 ? '−' : value > 0 ? '+' : '') + (Math.abs(value) * 100).toFixed(1) + ' pp'
const club = name => name === 'LA' ? 'LAR' : name === 'ARZ' ? 'ARI' : name
const titles = {
  'Run share': ['Runs', 'Other plays'],
  'Conversion rate': ['Converted', 'Stopped'],
  'Go rate': ['Went for it', 'Kicked'],
  'Short-right share': ['Short right', 'Other plays']
}
const period = r => r.season + '/' + r.phase
const periodName = value => value.split('/')[0] + (value.endsWith('POST') ? ' postseason' : ' regular season')
const week = r => r.phase === 'POST' ? (+r.w === 19 ? 'WC' : 'DIV') : 'W' + String(r.w).padStart(2, '0')
const names = t => t === 'SF' ? '49ers offense' : t === 'OPP' ? 'All opponents' : t + ' vs SF'
const point = (value) => ({ '--ins-point': pct(value, 3) })
const pageSize = 6

function Select({ label, value, onChange, children, className = '' }) {
  return <label className={'ins-select ' + className}>
    <select aria-label={label} value={value} onChange={e => onChange(e.target.value)}>{children}</select>
    <ChevronDown size={15} aria-hidden />
  </label>
}

function Comparisons({ cards, selected, choose }) {
  return <div className="ins-index">
    <div className="ins-index-head ins-meta"><span>Situation</span><span>Rate</span></div>
    <Select className="ins-compact" label="Situation" value={selected.label} onChange={choose}>
      {cards.map(card => <option key={card.label} value={card.label}>{card.label} · {card.metric}</option>)}
    </Select>
    <div className="ins-index-list">
      {cards.map(c => <button type="button" key={c.label} aria-pressed={selected === c}
        onClick={() => choose(c.label)}>
        <span><b>{c.label}</b><small>{c.metric} · {c.wins.length}/{c.n}</small></span>
        <strong>{pct(c.rate, 0)}</strong>
        <ChevronRight size={15} aria-hidden />
      </button>)}
    </div>
  </div>
}

function RateRow({ label, rate, hits, n, range, comparison = false }) {
  return <div className={'ins-measure' + (comparison ? ' ins-other' : '')}>
    <div className="ins-measure-key"><b>{label}</b><span>{hits}/{n} plays</span></div>
    <div className="ins-scale">
      {range && <div className="ins-fill" style={point(rate)}>
        <i style={{ left: pct(range[0], 3), width: pct(range[1] - range[0], 3) }} />
      </div>}
    </div>
    <div className="ins-measure-value"><strong>{pct(rate)}</strong>
      <span>{range ? pct(range[0], 0) + '–' + pct(range[1], 0) : 'No sample'}</span></div>
  </div>
}

function Games({ games, picked, pick, label }) {
  const [hover, setHover] = useState(null)
  const active = games.find(g => g.key === (hover || picked))
  return <div className="ins-games">
    <div className="ins-section-heading">
      <h3>By game</h3>
      {active ? <span className="ins-readout">{week(active.r)} · {club(active.r.opp)} · {active.hits}/{active.n} · {pct(active.hits / active.n)}</span>
        : <span>Select a game to filter plays</span>}
    </div>
    <div className="ins-bars" aria-label={label + ' by game'}>
      {games.map(({key, r, hits, n}) => {
        const name = week(r) + ' ' + club(r.opp) + ' · ' + hits + '/' + n + ' · ' + pct(hits / n)
        return <button type="button" key={key} aria-label={name} title={name}
          aria-pressed={key === picked} onPointerEnter={() => setHover(key)}
          onPointerLeave={() => setHover(null)} onFocus={() => setHover(key)}
          onBlur={() => setHover(null)} onClick={() => pick(key === picked ? null : key)}>
          <span className="ins-game-pct">{pct(hits / n, 0)}</span>
          <span className="ins-column"><i style={{ height: pct(hits / n, 3) }} /></span>
          <b>{club(r.opp)}</b><span>{week(r)}</span>
        </button>
      })}
    </div>
  </div>
}

function playsByGame(card, events) {
  const hits = new Set(card.wins)
  const games = new Map()
  for (const id of card.samples) {
    const r = events.get(id)
    const key = r.game_id
    if (!games.has(key)) games.set(key, { key, r, hits: 0, n: 0 })
    const game = games.get(key)
    game.n++
    if (hits.has(id)) game.hits++
  }
  return [...games.values()].sort((a, b) => +a.r.w - b.r.w)
}

function Outcome({ r }) {
  const yards = r.y != null ? ' · ' + (r.y > 0 ? '+' : '') + r.y + ' yd' : ''
  return <span className="ins-outcome">{r.k}{yards}
    {r.converted === true ? ' · Converted' : r.converted === false ? ' · Stopped' : ''}</span>
}

function playLists(card, game, events) {
  const labels = titles[card.metric]
  return [
    ['samples', 'All plays'], ['wins', labels[0]], ['losses', 'Counterexamples'], ['baseSamples', 'Baseline']
  ].map(([key, title]) => ({
    key, title, ids: game ? card[key].filter(id => events.get(id).game_id === game.key) : card[key]
  }))
}

function Plays({ card, game, clear, events, go, log }) {
  const { lists, filter, page, select } = log
  const ids = lists.find(l => l.key === filter).ids
  const start = page * pageSize
  return <section className="ins-plays">
    <div className="ins-section-heading">
      <h3>Play log</h3>
      {game ? <button type="button" className="ins-clear" onClick={clear}>{week(game.r)} {club(game.r.opp)} <X size={14} aria-label="Clear game filter" /></button>
        : <span>Open a play in Film Room</span>}
    </div>
    <div className="ins-tabs">
      {lists.map(({key, title, ids}) => <button type="button" key={key} aria-pressed={key === filter}
        onClick={() => select(key, 0)}>{title} <span>{ids.length}</span></button>)}
    </div>
    <div className="ins-explain">{filter === 'losses' ? titles[card.metric][1] + ' in the selected situation' :
      filter === 'baseSamples' ? card.baseLabel : card.label}</div>
    {ids.slice(start, start + pageSize).map(id => {
      const r = events.get(id)
      return <button type="button" key={id} className="ins-play" onClick={() => go(id)}>
        <span className="ins-event">{id}</span>
        <span>{club(r.t)} vs {r.t === 'SF' ? club(r.opp) : 'SF'}</span>
        <span>{r.q > 4 ? 'OT' : 'Q' + r.q} · {r.clock}</span>
        <span>{r.down} &amp; {r.dist} · {r.spot}</span>
        <Outcome r={r} />
        <ArrowUpRight size={16} aria-hidden />
      </button>
    })}
    {!ids.length && <p className="ins-empty">No plays in this group{game ? ' for this game' : ''}.</p>}
    {ids.length > pageSize && <div className="ins-pagination">
      <span aria-live="polite">{start + 1}–{Math.min(start + pageSize, ids.length)} of {ids.length}</span>
      <button type="button" aria-label="Previous plays" disabled={!page} onClick={() => select(filter, page - 1)}><ChevronLeft size={16}/></button>
      <button type="button" aria-label="Next plays" disabled={start + pageSize >= ids.length} onClick={() => select(filter, page + 1)}><ChevronRight size={16}/></button>
    </div>}
  </section>
}

function Breakdown({ card, events, go, games, game, pick, log }) {
  const small = card.n < 20 || card.games < 3 || card.baseN < 20
  return <div className="ins-breakdown">
    <section className="ins-comparison">
      <div className="ins-header">
        <div>
          <h2>{card.metric}</h2>
          <p>{card.scope}<span>{card.games} {card.games === 1 ? 'game' : 'games'} · {card.drives} {card.drives === 1 ? 'drive' : 'drives'}</span></p>
        </div>
        <div className="ins-delta"><strong>{change(card.delta)}</strong><span>vs baseline</span></div>
      </div>
      <RateRow label={card.label} rate={card.rate} hits={card.wins.length} n={card.n} range={card.interval}/>
      <RateRow comparison label={card.baseLabel} rate={card.base} hits={card.baseWins} n={card.baseN} range={card.baseInterval}/>
      <div className="ins-legend"><span><i/> Rate</span><span><i/> 95% Wilson interval</span>
        {small && <b>Small sample</b>}
      </div>
      <Games games={games} picked={game?.key} pick={pick} label={card.metric} />
      <details className="ins-method">
        <summary><Info size={14} /> How to read this comparison <ChevronDown size={15}/></summary>
        <p>{card.caveat} The difference is in percentage points. Each game bar shows its own rate. Only games with qualifying plays appear.</p>
        <p>Alignment tags come from FTN Data via nflverse · CC BY-SA 4.0. {card.scope.startsWith('2026') && 'Week 15 lacks alignment tags in this archive. '}Play logs describe outcomes. The coach’s call can remain unknown.</p>
        {card.drivers.length > 0 && <div className="ins-splits">
          <b className="ins-meta">Within this sample</b>
          {card.drivers.map(d => <div key={d.label}><span>{d.label}</span><span>{d.hits}/{d.n}</span><b>{pct(d.rate)}</b></div>)}
        </div>}
      </details>
    </section>
    <Plays card={card} game={game} clear={() => pick(null)} events={events} go={go} log={log} />
  </div>
}

function Research({ season, openFile }) {
  const files = +season === 2026 ? [
    ['2026-Rematches.md', 'Rams & Seahawks rematches'],
    ['2026-Rematch-Tests.csv', 'Rematch tests'],
    ['2026-Accounting.md', 'Scoring & yardage']
  ] : [
    ['2025/Formation-Rematches.csv', 'Formation rematches'],
    ['2025/Gamebook-Totals.csv', 'Gamebook totals'],
    ['2025/README.md', '2025 coverage']
  ]
  return <section className="ins-research">
    <div className="ins-meta"><Files size={15}/> Research</div>
    {[...files, ['Formation-Cross-Season.csv', 'Formations by season · raw FTN']].map(([file, label]) =>
      <button type="button" key={file} onClick={() => openFile(file)}>
        {file.endsWith('.md') ? <NotebookText size={15}/> : <Table2 size={15}/>}
        <span>{label}</span><ArrowUpRight size={15}/>
      </button>)}
  </section>
}

export default function Insights({ row, rows, go, openFile, resume = {} }) {
  const [state, set] = useState(resume)
  const { periods, events } = useMemo(() => ({
    periods: [...new Set(rows.map(period))].sort().reverse(),
    events: new Map(rows.map(r => [r.event, r]))
  }), [rows])
  const seasonPhase = periods.includes(state.seasonPhase) ? state.seasonPhase : period(row || rows[0])
  const [season, phase] = seasonPhase.split('/')
  const teams = useMemo(() => [...new Set(rows.filter(r => period(r) === seasonPhase).map(r => club(r.opp)))].sort(), [rows, seasonPhase])
  const team = state.team === 'OPP' || teams.includes(state.team) ? state.team : 'SF'
  const cards = teamInsights(rows, season, team, phase)
  const selected = cards.find(c => c.label === state.choice) || cards[0]
  const context = { seasonPhase, team, choice: selected?.label }
  const games = useMemo(() => selected ? playsByGame(selected, events) : [], [selected, events])
  const game = games.find(g => g.key === state.picked)
  const lists = selected ? playLists(selected, game, events) : []
  const list = lists.find(l => l.key === state.filter) || lists[0]
  const filter = list?.key
  const page = Number.isInteger(state.page) && state.page >= 0 && state.page * pageSize < list?.ids.length ? state.page : 0
  const pick = picked => set({ ...context, picked })
  const select = (filter, page) => set({ ...context, picked: game?.key, filter, page })
  useReportHistory('#trends', row, { ...context, picked: game?.key, filter, page })
  return <div className="ins-root">
    <div className="ins-shell">
      <div className="ins-toolbar">
        <h1>Decision trends</h1>
        <div className="ins-controls">
          <ListFilter size={17} aria-hidden />
          <Select label="Season and phase" value={seasonPhase} onChange={value => set({ ...context, seasonPhase: value })}>
            {periods.map(p => <option value={p} key={p}>{periodName(p)}</option>)}
          </Select>
          <Select label="Offense" value={team} onChange={value => set({ ...context, team: value })}>
            {['SF', 'OPP', ...teams].map(t => <option value={t} key={t}>{names(t)}</option>)}
          </Select>
        </div>
      </div>
      {selected ? <div className="ins-body">
        <aside className="ins-aside">
          <Comparisons cards={cards} selected={selected} choose={choice => set({ ...context, choice })}/>
          <Research season={season} openFile={openFile}/>
        </aside>
        <Breakdown key={[seasonPhase, team, selected.label].join('/')} card={selected} events={events} go={go}
          games={games} game={game} pick={pick} log={{ lists, filter, page, select }}/>
      </div> : <p className="ins-empty">No qualifying plays in this selection.</p>}
    </div>
  </div>
}
