import {alignment} from './alignment.js'

const scrimmage=new Set(['Run','Catch','Incomplete','INT','Sack','Scramble'])
const club=t=>t==='LA'?'LAR':t==='ARZ'?'ARI':t
const ordinal=['','1st','2nd','3rd','4th']
const integer=x=>Number.isInteger(x)?x:typeof x==='string'&&/^\d+$/.test(x)?+x:0

// The play type is only an eligibility check. Do not rank using the call,
// result, personnel visible in a frame or post-snap tags in the chart.
function setup(r){
 if(typeof r?.event!=='string'||!r.event||r.exclude||r.flag||!scrimmage.has(r.k))return
 if(r.film==='Source only'||r.film==='Illustration')return
 const down=integer(r.down),dist=integer(r.dist),team=club(r.t),opp=club(r.opp)
 if(down<1||down>4||dist<=0||typeof opp!=='string'||!opp||opp==='SF')return
 if(team!=='SF'&&team!==opp)return
 // Distance from the offense's own goal normalizes both field directions.
 let field=50
 if(r.spot!=='50'){
  const m=/^([A-Z]+) (\d{1,2})$/.exec(r.spot)
  if(!m||+m[2]<1||+m[2]>50)return
  const side=club(m[1])
  if(side!=='SF'&&side!==opp)return
  field=team===side?+m[2]:100-m[2]
 }
 if(field+dist>100)return
 return {down,dist,team,opp,field,goal:field+dist===100,shape:typeof r.chart==='string'?alignment(r):''}
}

// Retrieval weights, not fitted probabilities. One yard to go weighs as
// much as eight field yards. Prefer goal-to-go peers, verified matching
// formations and the same opponent without requiring these in thin samples.
function gap(a,b){
 return 8*Math.abs(a.dist-b.dist)+Math.abs(a.field-b.field)
  +(a.goal===b.goal?0:16)+(a.shape&&a.shape===b.shape?0:8)+(a.opp===b.opp?0:4)
}

function explain(source,a,{row,b}){
 const reasons=[ordinal[a.down]+(a.dist===b.dist?' & '+a.dist:' down')],differences=[]
 const length=b.dist-a.dist,shift=b.field-a.field
 if(length)differences.push(Math.abs(length)+' yd '+(length>0?'more':'less')+' to go')
 if(a.goal&&b.goal)reasons.push('Goal to go')
 if(a.goal!==b.goal)differences.push(b.goal?'Goal to go':'First down available')
 if(!shift)reasons.push('Same field position')
 else differences.push(Math.abs(shift)+' yd '+(shift>0?'closer to':'farther from')+' goal')
 if(a.shape&&b.shape){
  if(a.shape===b.shape)reasons.push(a.shape)
  else differences.push(a.shape+' → '+b.shape)
 }
 if(a.opp===b.opp)reasons.push('Same opponent')
 else differences.push(a.opp+' → '+b.opp+(a.team==='SF'?' defense':' offense'))
 if(source.season&&row.season&&source.season!==row.season)differences.push(String(row.season))
 return {row,reasons,differences}
}

// The selected event need not have a map. Every result must have one.
export function similarPlays(source,mapped,limit=5){
 const a=setup(source)
 if(!a||!Array.isArray(mapped)||!Number.isInteger(limit)||limit<1)return []
 const matches=[]
 for(const row of mapped){
  if(!Array.isArray(row?.frames)||!row.frames.length||row.event===source.event)continue
  const b=setup(row)
  if(!b||a.down!==b.down||(a.team==='SF')!==(b.team==='SF'))continue
  matches.push({row,b,score:gap(a,b)})
 }
 matches.sort((l,r)=>l.score-r.score||(l.row.event<r.row.event?-1:l.row.event>r.row.event?1:0))
 return matches.slice(0,Math.min(limit,5)).map(m=>explain(source,a,m))
}
