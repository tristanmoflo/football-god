// The archive is a fixed snapshot. A new array (e.g. a new import) gets a new index.
const indexes = new WeakMap()
const actions = new Set(['Run', 'Catch', 'Incomplete', 'INT', 'Sack', 'Scramble'])
const throws = new Set(['Catch', 'Incomplete', 'INT'])
const forms = new Set(['Under center', 'Shotgun', 'Pistol'])
const ordinals = ['', '1st', '2nd', '3rd', '4th']
const club = t => t === 'LA' ? 'LAR' : t === 'ARZ' ? 'ARI' : t
const side = t => t === 'SF' ? 'SF' : 'OPP'
const down = r => Number(r.down)
const firstTen = r => down(r) === 1 && Number(r.dist) === 10
const band = d => d <= 3 ? '1–3' : d <= 6 ? '4–6' : '7+'
const run = r => r.k === 'Run'
const converted = r => r.converted === true
const hasResult = r => typeof r.converted === 'boolean'
const normalPlay = r => actions.has(r.k) && down(r) >= 1 && down(r) <= 4 && +r.dist > 0
const fourthChoice = r => down(r) === 4 && +r.dist > 0 &&
  (normalPlay(r) || r.k === 'FG' || r.k === 'Punt')
const seasonLabel = (season, phase, team) =>
  `${season} ${phase === 'POST' ? 'postseason' : 'regular season'} · ${team === 'SF' ? 'SF' : team === 'OPP' ? 'Opponents vs SF' : team + ' vs SF'}`

function formation(r) {
  // A missing shotgun flag does not establish the QB's alignment.
  const name = r.chart?.split(' · ', 1)[0]
  return forms.has(name) ? name : null
}

function field(r) {
  if (r.spot === '50') return 'Midfield'
  const match = /^([A-Z]+) (\d+)$/.exec(r.spot)
  if (!match || !r.t || !r.opp || +match[2] > 50) return null
  const at = club(match[1])
  if (at !== 'SF' && at !== club(r.opp)) return null
  if (club(r.t) === at) return +match[2] <= 20 ? 'Own 1–20' : 'Own 21–49'
  return +match[2] <= 20 ? 'Red zone' : 'Opp. 21–49'
}

function score(r) {
  if (r.sf_before == null || r.opp_before == null) return null
  const margin = (r.sf_before - r.opp_before) * (r.t === 'SF' ? 1 : -1)
  if (!Number.isFinite(margin)) return null
  return margin > 8 ? 'Ahead by 9+' : margin < -8 ? 'Behind by 9+' : 'Within 8 or tied'
}

function getIndex(rows) {
  if (indexes.has(rows)) return indexes.get(rows)
  const index = { groups: new Map(), situations: new Map(), insights: new Map() }
  for (const r of rows) {
    if (r.exclude || r.flag || !r.event || !r.t) continue
    const key = [r.season, r.phase, side(r.t)].join('/')
    if (!index.groups.has(key)) index.groups.set(key, [])
    index.groups.get(key).push(r)
  }
  indexes.set(rows, index)
  return index
}

// Pointwise Wilson interval for a proportion. Plays on one drive can be correlated.
function interval(k, n) {
  if (!n) return null
  const z = 1.959963984540054
  const center = k + z * z / 2
  const half = z * Math.sqrt(k * (1 - k / n) + z * z / 4)
  return [k ? (center - half) / (n + z * z) : 0, k === n ? 1 : (center + half) / (n + z * z)]
}

function split(rows, test, label) {
  const n = rows.length
  const hits = rows.reduce((s, r) => s + Number(test(r)), 0)
  return { label, n, hits, rate: n ? hits / n : null, interval: interval(hits, n) }
}

function compare({ scope, label, metric, sample, baseline, baseLabel, test, cuts, selected, note }) {
  const { n, rate, interval: range } = split(sample, test, label)
  const base = split(baseline, test, baseLabel)
  const wins = [], losses = []
  for (const r of sample) (test(r) ? wins : losses).push(r.event)
  const games = new Set(sample.map(r => r.game_id)).size
  const drives = new Set(sample.map(r => r.game_id + '/' + r.d)).size
  const drivers = cuts.map(([name, include]) => split(sample.filter(include), test, name))
    .filter(d => d.label && d.n > 0 && d.n < n)
  const sampleText = n
    ? `${wins.length}/${n} across ${drives} drive${drives === 1 ? '' : 's'} in ${games} game${games === 1 ? '' : 's'}.`
    : 'No other qualifying plays.'
  const baseText = base.n ? ` ${baseLabel} · ${base.hits}/${base.n}.` : ''
  const small = n && (n < 20 || games < 3) ? ' Small sample.' : ''
  return {
    label, metric, scope, n, games, drives, samples: sample.map(r => r.event), wins, losses,
    rate, interval: range, drivers, base: base.rate, baseN: base.n, baseWins: base.hits,
    baseLabel, baseInterval: base.interval, baseSamples: baseline.map(r => r.event),
    delta: rate == null || base.rate == null ? null : rate - base.rate,
    summary: `${scope} · ${sampleText}${baseText}${small}`,
    caveat: [note, selected && 'The selected event is left out.', 'Flagged and disputed events are excluded.',
      'These are descriptive splits. The 95% Wilson intervals assume independent plays. Drives can repeat and groups can overlap.']
      .filter(Boolean).join(' ')
  }
}

function unavailable(reason) {
  return {
    label: 'No comparison', summary: reason, metric: '', scope: '', n: 0, games: 0, drives: 0,
    samples: [], wins: [], losses: [], rate: null, interval: null, drivers: [],
    base: null, baseN: 0, baseWins: 0, baseLabel: '', baseSamples: [], baseInterval: null,
    delta: null, caveat: reason
  }
}

const runNote = 'Only plays logged as runs count in the numerator. Sacks and scrambles stay in the denominator.'
const conversionNote = 'Conversions use the recorded down result. Kneels, spikes and aborted snaps are excluded.'
const choiceNote = 'Compares offensive plays with punts and field goal attempts. Aborted snaps are excluded.'
const kickBand = r => +r.kick < 40 ? 'Under 40 yards' : +r.kick < 50 ? '40–49 yards' : '50+ yards'
const goodFG = r => r.k === 'FG' && down(r) >= 1 && +r.kick > 0 && Boolean(r.goal)
const tryPlay = r => r.k === 'PAT' || r.k === 'Try'
const kickoff = r => r.k === 'Kickoff' && Number.isFinite(Number(r.kick)) && r.kick != null
const late = r => +r.q >= 4

function analyze(row, group) {
  if (row.exclude) return unavailable('This event is disputed and excluded from all rates.')
  if (row.flag || row.k === 'No play') return unavailable('Flagged events and nullified plays are outside these comparisons.')
  const scope = seasonLabel(row.season, row.phase, side(row.t))
  const peers = group.filter(r => r.event !== row.event)
  const cuts = [formation, field, score].map(axis => [axis(row), r => axis(r) === axis(row)])
  cuts.push([late(row) ? '4th quarter or OT' : 'Quarters 1–3', r => late(r) === late(row)],
    ['vs ' + club(row.opp), r => club(r.opp) === club(row.opp)])
  if (row.t !== 'SF') cuts[cuts.length - 1][0] = club(row.t) + ' offense'

  function match(label, metric, eligible, subset, test, baseLabel, note) {
    const baseline = peers.filter(eligible)
    return compare({ scope, label, metric, baseline, baseLabel, sample: baseline.filter(subset),
      test, cuts, selected: true, note })
  }

  const d = down(row)
  const distance = firstTen(row) ? '10' : band(+row.dist)
  const sameDistance = firstTen(row) ? firstTen : r => band(+r.dist) === distance
  const description = ordinals[d] + ' & ' + distance
  const allDowns = 'All ' + ordinals[d] + ' downs'
  if (normalPlay(row)) {
    const eligible = r => normalPlay(r) && down(r) === d && (d <= 2 || hasResult(r))
    if (d <= 2) return match(description + ' · run share', 'Run share', eligible, sameDistance,
      run, allDowns, runNote)
    return match(description + ' · conversions', 'Conversion rate', eligible, sameDistance,
      converted, 'All ' + ordinals[d] + '-down attempts', conversionNote)
  }
  if (row.k === 'Punt' && fourthChoice(row)) {
    return match(description + ' · go rate', 'Go rate', fourthChoice, sameDistance,
      normalPlay, allDowns, choiceNote)
  }
  if (goodFG(row)) return match('FG · ' + kickBand(row), 'Field goal make rate', goodFG,
    r => kickBand(r) === kickBand(row), r => r.goal === 'Good', 'All field goals',
    'Only attempts from scrimmage count. Fair-catch kicks are excluded.')
  if (tryPlay(row)) return match('Two-point share · ' + score(row), 'Two-point share', tryPlay,
    r => score(r) === score(row), r => r.k === 'Try', 'All tries',
    'The score is the margin immediately before the try. The rate counts attempts, regardless of outcome.')
  if (kickoff(row)) return match('Kickoffs of 65+ yards · ' + score(row), '65+ yard share', kickoff,
    r => score(r) === score(row), r => +r.kick >= 65, 'All kickoffs',
    'Gross kick distance alone says nothing about the return or coverage.')
  return unavailable('This event falls outside the play types used for the comparison.')
}

/** One play against other eligible events on the same side of the ball. */
export function situation(row, rows) {
  if (!row?.event || !Array.isArray(rows)) return unavailable('Select an event to see comparable plays.')
  const { situations, groups } = getIndex(rows)
  if (!situations.has(row.event)) {
    const group = groups.get([row.season, row.phase, side(row.t)].join('/')) || []
    if (situations.size >= 128) situations.delete(situations.keys().next().value)
    situations.set(row.event, analyze(row, group))
  }
  return situations.get(row.event)
}

/** Whole-period cards. OPP pools all opponents. A club abbreviation limits the offense to that team. */
export function teamInsights(rows, season = 2026, team = 'SF', phase = 'REG') {
  const { insights, groups } = getIndex(rows)
  team = club(team)
  const key = [season, phase, team].join('/')
  if (insights.has(key)) return insights.get(key)
  const group = groups.get([season, phase, side(team)].join('/')) || []
  const pool = team === 'OPP' ? group : group.filter(r => club(r.t) === team)
  const plays = pool.filter(normalPlay)
  const first = plays.filter(firstTen)
  const early = plays.filter(r => down(r) <= 2)
  const thirds = plays.filter(r => down(r) === 3 && hasResult(r))
  const fourths = pool.filter(fourthChoice)
  const cuts = ['Under center', 'Shotgun', 'Pistol'].map(f => [f, r => formation(r) === f])
  cuts.push(['Red zone', r => field(r) === 'Red zone'], ['Within 8 or tied', r => score(r) === 'Within 8 or tied'],
    ['4th quarter or OT', late])
  const cards = []
  function card(label, metric, sample, test, baseLabel, baseline, note) {
    if (sample.length) cards.push(compare({ scope: seasonLabel(season, phase, team), label, metric,
      sample, baseline, baseLabel, test, cuts, note }))
  }
  card('1st & 10 · under center', 'Run share', first.filter(r => formation(r) === 'Under center'),
    run, 'Shotgun on 1st & 10', first.filter(r => formation(r) === 'Shotgun'),
    'Only explicit alignment tags enter this split. ' + runNote)
  card('Early downs · red zone', 'Run share', early.filter(r => field(r) === 'Red zone'),
    run, 'Outside the red zone', early.filter(r => field(r) && field(r) !== 'Red zone'), runNote)
  card('Early downs · ahead by 9+', 'Run share', early.filter(r => score(r) === 'Ahead by 9+'),
    run, 'Within 8 or tied', early.filter(r => score(r) === 'Within 8 or tied'), runNote)
  for (const dist of ['1–3', '4–6', '7+']) {
    card('3rd & ' + dist + ' · conversions', 'Conversion rate', thirds.filter(r => band(+r.dist) === dist),
      converted, 'All 3rd-down attempts', thirds, conversionNote)
  }
  card('4th & 1–3 · go rate', 'Go rate', fourths.filter(r => +r.dist <= 3), normalPlay,
    'All 4th downs', fourths, choiceNote)
  if (+season === 2026 && team === 'SF' && phase === 'REG') {
    const short = thirds.filter(r => +r.dist === 2)
    const shortRight = r => throws.has(r.k) && r.dir === 'short right'
    const recent = short.filter(r => +r.w === 14 || +r.w === 15)
    card('3rd & 2 · Weeks 14–15', 'Short-right share', recent, shortRight, 'Weeks 1–13',
      short.filter(r => +r.w <= 13), 'Direction comes from the play log. Different routes can share a direction.')
    card('3rd & 2 · short right in Week 15', 'Conversion rate', recent.filter(r => +r.w === 15 && shortRight(r)),
      converted, 'Short right in Week 14', recent.filter(r => +r.w === 14 && shortRight(r)),
      'All three Week 14 attempts came on one drive. This comparison is retrospective.')
  }
  insights.set(key, cards)
  return cards
}
