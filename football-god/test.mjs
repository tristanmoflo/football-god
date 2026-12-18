import {readFileSync,existsSync} from 'node:fs'
import {strFromU8, unzipSync} from 'fflate'
import assert from 'node:assert/strict'
import {preview} from './src/preview.js'
import {situation,teamInsights} from './src/analysis.js'
const fixture=JSON.parse(strFromU8(unzipSync(preview())['season.json']))
assert(fixture.rows.every(r=>r.film==='Illustration'&&r.frames[0][3].length===22))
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
