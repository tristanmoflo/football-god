// Each row belongs to exactly one game. Fit before admitting that game's outcomes.
const plays = new Set(['Run', 'Catch', 'Incomplete', 'INT', 'Scramble', 'Sack'])
import {alignment} from './alignment.js'
const canon = team => ({ LA: 'LAR', ARZ: 'ARI' })[team] || team
const sigmoid = x => 1 / (1 + Math.exp(-x))
const score = (weights, features) => sigmoid(weights.reduce((sum, w, j) => sum + w * features[j], 0))

function sample(r, target) {
  if (r.exclude || r.flag || !plays.has(r.k) || !r.t || !r.event || !r.game_id) return
  const conversion = target === 'convert'
  const down = +r.down, yards = +r.dist
  if (![1,2,3,4].includes(down) || !(yards > 0)) return
  if (conversion && (down < 3 || typeof r.converted !== 'boolean')) return
  const [side, yard] = String(r.spot).split(' ')
  const field = r.spot === '50' ? 50 : canon(side) === canon(r.t) ? +yard : 100 - yard
  const [m,s] = String(r.clock).split(':').map(Number)
  const margin = (r.sf_before - r.opp_before) * (r.t === 'SF' ? 1 : -1)
  if (r.sf_before == null || r.opp_before == null || ![field, margin, m, s, +r.q].every(Number.isFinite)) return
  const lastTwo = (r.q == 2 || r.q == 4) && m * 60 + s <= 120
  const late = r.q == 4 && m * 60 + s <= 480
  const lead = Math.max(-2, Math.min(2, margin / 10))
  const x = [1, +(down === 2), +(down === 3), +(down === 4), Math.log(yards / 5),
    +(yards <= 2), (field - 50) / 35, +(field >= 80), lead, +lastTwo, +late, late ? lead : 0]
  const formation = alignment(r)
  const z = formation && x.concat(+(formation === 'Shotgun'), +(formation === 'Pistol'))
  return { r, down, formation, x, z, y: conversion ? +r.converted : +(r.k === 'Run') }
}

// Ridge logistic regression with a fixed penalty and a weak prior on the intercept.
// Solve the positive definite Newton system by elimination.
function fit(train, key) {
  const n = train[0][key].length
  const w = new Float64Array(n)
  for (let iter = 0; iter < 12; iter++) {
    const h = Array.from({ length: n }, (_, i) => {
      const row = new Float64Array(n + 1)
      row[i] = i ? 3 : 0.25
      row[n] = -row[i] * w[i]
      return row
    })
    for (const point of train) {
      const x = point[key], p = score(w, x)
      for (let i = 0; i < n; i++) {
        if (!x[i]) continue
        h[i][n] += (point.y - p) * x[i]
        const a = x[i] * p * (1 - p)
        for (let j = 0; j < n; j++) h[i][j] += a * x[j]
      }
    }
    for (let i = 0; i < n; i++) {
      const pivot = h[i][i]
      for (let k = i; k <= n; k++) h[i][k] /= pivot
      for (let j = 0; j < n; j++) {
        if (j === i) continue
        const mult = h[j][i]
        for (let k = i; k <= n; k++) h[j][k] -= h[i][k] * mult
      }
    }
    let delta = 0
    for (let i = 0; i < n; i++) {
      w[i] += h[i][n]
      delta = Math.max(delta, Math.abs(h[i][n]))
    }
    if (delta < 1e-7) break
  }
  return w
}

export function backtest(rows, season, offense, target) {
  const games = new Map(), train = [], results = []
  for (const r of rows) {
    if (+r.season !== +season || (r.t === 'SF') !== (offense === 'SF')) continue
    const point = sample(r, target)
    if (!point) continue
    if (!games.has(r.game_id)) games.set(r.game_id, [])
    games.get(r.game_id).push(point)
  }
  const ordered = Array.from(games.values()).sort((a,b) => +a[0].r.w - +b[0].r.w)
  for (const [index, game] of ordered.entries()) {
    if (index >= 3) {
      const context = fit(train, 'x')
      const tagged = train.filter(v => v.z)
      const aligned = tagged.length >= 20 && fit(tagged, 'z')
      const counts = Array.from({length:5}, () => ({n:2, yes:1}))
      for (const v of train) { counts[v.down].n++; counts[v.down].yes += v.y }
      for (const v of game) {
        const base = counts[v.down].yes / counts[v.down].n
        const situ = score(context, v.x)
        const used = !!(aligned && v.z)
        const p = used ? score(aligned, v.z) : situ
        results.push({r:v.r, formation:v.formation, y:v.y, base, situ, p, used,
          games:index, n:train.length, tagged:tagged.length })
      }
    }
    train.push(...game)
  }
  return results
}

export function summarize(set) {
  if (!set.length) return null
  const mean = f => set.reduce((sum, v) => sum + f(v), 0) / set.length
  const brier = key => mean(v => (v[key] - v.y) ** 2)
  return {n:set.length, p:mean(v=>v.p), actual:mean(v=>v.y), base:brier('base'),
    situ:brier('situ'), model:brier('p'), tagged:set.filter(v=>v.used).length}
}

// Shared estimator for paired, equally sampled formation and box-count tests.
export {sample as forecastPoint,fit as fitForecast,score as probability}
const cache = new WeakMap()
export function forecasts(rows, season, side, target) {
  if (!cache.has(rows)) cache.set(rows, new Map())
  const byKey = cache.get(rows)
  const key = [season, side, target].join('/')
  if (!byKey.has(key)) byKey.set(key, backtest(rows, season, side, target))
  return byKey.get(key)
}

// A separate, retrospective fit for a fictional opponent. No simulated
// outcomes or real future-game estimates enter the historical backtest.
export function opponentModel(rows){
  const pool=rows.filter(r=>r.phase!=='LAB'&&r.t!=='SF')
    .map(r=>sample(r,'run')).filter(Boolean)
  if(pool.length<60)return null
  const w=fit(pool,'x')
  return {
    n:pool.length,games:new Set(pool.map(v=>v.r.game_id)).size,
    estimate({q,seconds,down,distance,spot,home,away}){
      const onOffense={q,down,dist:Math.max(1,distance),t:'CPU',k:'Run',event:'match',game_id:'match',
        spot:'CPU '+spot,clock:Math.floor(seconds/60)+':'+seconds%60,sf_before:home,opp_before:away}
      return score(w,sample(onOffense,'run').x)
    }
  }
}
