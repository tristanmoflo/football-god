import {readFileSync,existsSync} from 'node:fs'
import {strFromU8, unzipSync} from 'fflate'
import assert from 'node:assert/strict'
import {backtest,summarize} from './src/forecast.js'
import {pairedFrames} from './src/pairing.js'
import {lineupsFor,unitName} from './src/lineups.js'
import {preview} from './src/preview.js'
import {situation,teamInsights} from './src/analysis.js'
import {timedSource} from './src/sources.js'
const feed='https://www.youtube.com/watch?v=fixture'
assert.equal(timedSource(feed,'02:03.8'),feed+'&t=123s')
assert.equal(timedSource(feed+'&t=0','01:04:36'),feed+'&t=3876s')
assert.equal(timedSource('https://www.nfl.com/games/example','01:35'),'https://www.nfl.com/games/example')
assert.equal(timedSource(undefined,'01:45'),undefined)
import {alignment,disputedAlignment} from './src/alignment.js'
assert(disputedAlignment({gun:true,chart:'Under center · motion'}))
assert.equal(alignment({gun:true,chart:'Under center'}),'')
assert.equal(alignment({gun:true,chart:'Pistol'}),'Pistol')
assert.equal(alignment({gun:false,chart:'Shotgun'}),'Shotgun')
const fixture=JSON.parse(strFromU8(unzipSync(preview())['season.json']))
assert(fixture.rows.every(r=>r.film==='Illustration'&&r.frames[0][3].length===22))
const moments=(...names)=>({frames:names.map(label=>[label])})
assert.deepEqual(pairedFrames(moments('Motion','Snap','Catch','Run','Down'),moments('Setup','Pocket','Contact')).map(p=>p.indices),
  [[0,0],[1,-1],[2,1],[3,-1],[4,2]])
const synthetic = Array.from({length:5},(_,i)=>Array.from({length:16},(_,j)=>({
 event:i+'-'+j,game_id:'game'+i,season:2026,w:String(i+1),t:'SF',opp:'LA',q:2,clock:'3:40',
 down:'3',dist:'4',spot:'LA 48',sf_before:6,opp_before:10,k:j%2?'Run':'Sack',converted:j%3===0,
 chart:j%2?'Under center':'Shotgun · Play action'
}))).flat()
for(const kind of ['run','convert']){
 const predictions=backtest(synthetic,2026,'SF',kind)
 assert.equal(predictions.length,32)
 assert(predictions[0].p<predictions[1].p || kind==='convert')
 assert.equal(predictions[0].games,3)
 assert.equal(predictions[0].n,48)
 assert.equal(predictions[0].base,kind==='run'?0.5:19/50)
 const changed=synthetic.map(r=>+r.w<4?r:{...r,k:'Incomplete',converted:false,chart:r.chart.split(' · ')[0]+' · Screen'})
 const contaminate=synthetic.flatMap(r=>[{...r,season:2025,k:'Run'},{...r,t:'LA',k:'Sack'}])
 const shifted=backtest([...changed,...contaminate],2026,'SF',kind)
 for(const key of ['base','situ','p']){
  assert.deepEqual(shifted.slice(0,16).map(v=>v[key]),predictions.slice(0,16).map(v=>v[key]))
 }
 const fallback=backtest(synthetic.map(r=>({...r,chart:''})),2026,'SF',kind)
 assert(fallback.every(v=>!v.used && v.situ===v.p))
}
assert.equal(unitName({k:'Kickoff',t:'SF'},{team:'SEA',side:'offense'}),'return team')
assert.equal(unitName({k:'Kickoff',t:'SF'},{team:'SF',side:'defense'}),'kick team')
assert.equal(unitName({k:'FG',t:'LA'},{team:'LAR',side:'offense'}),'kick team')
const sampleFTN=new Map([['test',{offense_team:'SF',offense_gamebook_numbers:'9;;47',offense_players:'a;b;c',offense_names:'A;B;C',defense_team:'LA',defense_players:'z'}]])
const listed=lineupsFor('test',sampleFTN,new Map())
assert.deepEqual(listed.map(v=>v.gsis_id),['a','b','c','z'])
assert.deepEqual(listed.map(v=>v.jersey),['9','','47',''])
assert.equal(lineupsFor('test',sampleFTN,new Map([['test',[{provider:'NFL Pro'}]]]))[0].provider,'NFL Pro')
assert.deepEqual(lineupsFor('missing',sampleFTN,new Map()),[])
const html=readFileSync('dist/index.html','utf8')
assert(!html.includes('Open your film study'))
assert(!html.includes('chatgpt.com/library'))
assert(!html.includes('https://www.nfl.com/games/'))
assert(html.length<2300000)
const path='../SF-Codex/SF-Charting.zip'
if(existsSync(path)){
 const bytes=readFileSync(path)
 assert(!html.includes(bytes.toString('base64').slice(0,200)))
 const root=JSON.parse(strFromU8(unzipSync(bytes)['season.json']))
 const all=[...root.rows,...root.history['2025'].rows]
 const ids=new Set(all.map(r=>r.event))
 assert.equal(ids.size,all.length)
 for(const year of [2025,2026])for(const team of ['SF','OPP'])for(const t of ['run','convert']){
  const tests=backtest(all,year,team,t)
  assert.equal(new Set(tests.map(v=>v.r.event)).size,tests.length)
  assert(tests.every(v=>v.r.season===year&&((v.r.t==='SF')===(team==='SF'))&&!v.r.exclude&&!v.r.flag))
  assert(tests.every(v=>v.games>=3&&[v.situ,v.p,v.base].every(n=>n>0&&n<1)))
  assert(tests.every(v=>t==='run'||(+v.r.down>=3&&typeof v.r.converted==='boolean')))
  assert(tests.every(v=>v.r.season!==2026||v.r.w!=='15'||!v.used))
  assert(tests.filter(v=>disputedAlignment(v.r)).every(v=>!v.used&&v.p===v.situ))
  const stats=summarize(tests)
  console.log(year,team,t,tests.length,'Brier',...[stats.base,stats.situ,stats.model].map(v=>v.toFixed(4)))
 }
 const withFrames=all.filter(r=>r.frames).concat([{}])
 for(const a of withFrames)for(const b of withFrames){
  const series=pairedFrames(a,b)
  assert(series.length)
  for(const [side,r] of [a,b].entries()){
   assert.deepEqual(series.map(s=>s.indices[side]).filter(i=>i!==-1),(r.frames||[]).map((f,i)=>i))
  }
 }
 let cards=0,positions=0
 function validate(c){
  assert.equal(c.n,c.samples.length)
  assert.equal(c.wins.length+c.losses.length,c.n)
  assert(c.samples.every(k=>ids.has(k)))
  if(c.n)assert(c.interval[0]<=c.rate&&c.interval[1]>=c.rate)
 }
 for(const row of all){
  const c=situation(row,all)
  validate(c)
  assert(!c.samples.includes(row.event))
  for(const [phase,angle,t,points] of row.frames||[]){
   assert(phase&&angle&&t&&points.length)
   assert(points.every(([team,no,d,l])=>row.observations.some(p=>p[0]===team&&p[1]===no)&&Number.isFinite(d)&&l>=0&&l<54))
   positions+=points.length
  }
 }
 for(const [year,phase] of [[2026,'REG'],[2025,'REG'],[2025,'POST']]){
  const teams=new Set(['SF','OPP',...all.filter(r=>r.season===year&&r.phase===phase).map(r=>r.opp)])
  for(const t of teams)for(const c of teamInsights(all,year,t,phase)){validate(c);cards++}
 }
 console.log(all.length,'plays,',cards,'comparisons,',positions,'positions')
}
console.log('Public build and sample isolation passed')

import './test-drive.mjs'
import './test-cuts.mjs'
import './test-branches.mjs'
import './test-move-log.mjs'

import './test-defense.mjs'

import {countCoverage} from './src/coverage.js'
const tracked={film:'Partial',views:[['All-22 wide']],frames:[['Snap','','',[[1],[2]]]],observations:[[1]],gun:true,chart:'Under center'}
const players=['offense','defense'].flatMap(side=>Array.from({length:11},(_,i)=>({jersey:String(i),side})))
assert.deepEqual(countCoverage([tracked,{film:'Partial'},{film:'Unreviewed'}],()=>players),
 {events:3,partial:2,mapped:1,moments:1,positions:2,notes:1,segments:1,wide:1,endZone:0,conflicts:1,fullLineups:1})
assert.equal(countCoverage([tracked],()=>[...players.slice(1),players[1]]).fullLineups,0)
assert.equal(countCoverage([tracked],()=>players.slice(1)).fullLineups,0)
// The loader temporarily installs an asynchronous browser-storage stub.
// Let the static practice tests finish before replacing their globals.
await import('./test-loader.mjs')
import './test-input.mjs'
import './test-pairing.mjs'
import './test-substitutions.mjs'
import './test-pair-report.mjs'
import './test-downs.mjs'
import './test-notes.mjs'
import './test-match.mjs'
import './test-strategy.mjs'
import './test-pocket.mjs'
import './test-line-study.mjs'
import './test-book.mjs'
import './test-audibles.mjs'
import './test-restore.mjs'
import './test-timing.mjs'
import './test-sideline.mjs'
import './test-board.mjs'
import './test-rematch.mjs'

import './test-motion.mjs'
import './test-vision.mjs'
import './test-spacing.mjs'
import './test-replay-times.mjs'
import './test-practice-reads.mjs'
import './test-similar.mjs'
import './test-wrap.mjs'
import './test-impact.mjs'
import './test-pile.mjs'
import './test-opponent.mjs'
import './test-box.mjs'
import './test-short.mjs'
import './test-helmet.mjs'
import './test-short-study.mjs'
import './test-short-situations.mjs'
import './test-footwork.mjs'
import './test-player-lens.mjs'
import './test-gloves.mjs'
import './test-shared-film.mjs'
import './test-paired-phases.mjs'
import './test-kick-motion.mjs'
import './test-pair-labels.mjs'
import './test-kick-contact.mjs'
import './test-engagement.mjs'
import './test-stance.mjs'
import './test-plant.mjs'
import './test-block-lens.mjs'
import './test-decisions.mjs'
import './test-recording.mjs'
import './test-run-read.mjs'
import './test-crease.mjs'
import './test-gates.mjs'
import './test-block-study.mjs'
import './test-perimeter.mjs'
import './test-scuffs.mjs'
import './test-lane-stats.mjs'
import './test-targets.mjs'
import './test-rush-study.mjs'
import './test-splitcam.mjs'
import './test-protection.mjs'
import './test-rush-cam.mjs'
import './test-lane-motion.mjs'
