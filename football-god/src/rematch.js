import {alignment} from './alignment.js'
import {interval} from './analysis.js'

const club=t=>({LA:'LAR',ARZ:'ARI'})[t]||t
const normal=new Set(['Run','Catch','Incomplete','INT','Sack','Scramble'])
const pass=new Set(['Catch','Incomplete','INT'])
const eligible=r=>!r.exclude&&!r.flag&&r.t&&+r.down>=1&&+r.down<=4&&+r.dist>0&&normal.has(r.k)
const group=r=>r.down+'/'+(+r.dist<=3?'1–3':+r.dist<=6?'4–6':'7+')
const run=r=>r.k==='Run'
const avg=ns=>ns.length?ns.reduce((a,b)=>a+b,0)/ns.length:null
const yes=value=>value==='TRUE'||value==='FALSE'?value==='TRUE':null

// Use game order within each partition. Archive rows are newest season first.
export function meetings(rows,charts=[],stops=[]){
 const breaks=new Map()
 for(const s of stops){
   if(!breaks.has(s.next_event))breaks.set(s.next_event,[])
   breaks.get(s.next_event).push(s.kind)
 }
 const tags=new Map(charts.map(r=>[r.event,r]))
 const games=new Map()
 let prev,wait=[]
 for(const r of rows){
   const id=r.game_id,opp=club(r.opp)
   if(!games.has(id))games.set(id,{id,opp,year:r.season,info:r,snaps:[]})
   if(r.k==='Timeout'){
     if(prev?.r.game_id===id)wait.push('Timeout')
     continue
   }
   const before=prev
   const pauses=wait.concat(breaks.get(r.event)||[])
   wait=[]
   prev=null
   if(!eligible(r)||![opp,'SF'].includes(club(r.t)))continue
   const tag=tags.get(r.event)
   const consecutive=before&&before.r.game_id===id&&r.d!=null&&before.r.d===r.d&&club(before.r.t)===club(r.t)
   const item={r,tag,pauses,prev:consecutive?before:null}
   games.get(id).snaps.push(item)
   prev=item
 }
 const ordered=[...games.values()].sort((a,b)=>a.year-b.year||
   Number(a.info.phase==='POST')-Number(b.info.phase==='POST')||+a.info.w- +b.info.w)
 const rivals=new Map()
 for(const g of ordered){
   if(!rivals.has(g.opp))rivals.set(g.opp,[])
   rivals.get(g.opp).push(g)
 }
 return {ordered,rivals:new Map([...rivals].filter(([,v])=>v.length>1))}
}

export const metrics=[
 ['Run share',({r})=>run(r),'Designed runs among runs and dropbacks. Scrambles count as dropbacks.'],
 ['Shotgun',({r})=>alignment(r)?alignment(r)==='Shotgun':null,'Known alignments only. Pistol stays separate and conflicting shotgun tags are omitted.'],
 ['Motion',({tag})=>yes(tag?.is_motion),'Snaps with an explicit FTN motion tag.'],
 ['Play action',({r,tag})=>run(r)?null:yes(tag?.is_play_action),'Dropbacks with an explicit FTN play action tag.'],
 ['Short right',({r})=>pass.has(r.k)&&r.dir?r.dir==='short right':null,'Pass attempts with a reported direction. A direction can include several routes.'],
 ['Five or more rushers',({r,tag})=>!run(r)&&+tag?.n_pass_rushers>0?+tag.n_pass_rushers>=5:null,'Dropbacks with a positive rush count.'],
 ['Third-down conversions',({r})=>+r.down===3&&typeof r.converted==='boolean'?r.converted:null,'Third downs with a recorded conversion result.'],
 ['Run after run',({r,prev})=>prev&&run(prev.r)?run(r):null,'Next snap after a run in the same drive. Timeouts can intervene.'],
 ['Run after dropback',({r,prev})=>prev&&!run(prev.r)?run(r):null,'Next snap after a dropback in the same drive. Timeouts can intervene.'],
 ['Gains of 20+ yards',({r})=>r.y>=20,'Runs and dropbacks gaining at least 20 credited yards.']
]
export const snaps=(g,sf)=>g.snaps.filter(x=>(x.r.t==='SF')===sf)
export function rates(items){
 return metrics.map(([label,check,note])=>{
   const plays=items.map(x=>({r:x.r,prev:x.prev?.r,hit:check(x),pauses:x.pauses})).filter(x=>typeof x.hit==='boolean')
   const hits=plays.filter(x=>x.hit).length,n=plays.length
   return {label,n,hits,rate:n?hits/n:null,range:interval(hits,n),note,plays}
 })
}

// Two completed plays with the same down, distance, run/dropback and
// credited gain lead to the same third situation. No play outcome after
// those first two is part of the match key.
export function repeats(items){
 const groups=new Map()
 const descriptor=r=>[+r.down,+r.dist,run(r)?'run':'dropback',r.y??0].join('/')
 for(const x of items){
   if(!x.prev?.prev)continue
   const {r}=x,first=x.prev.prev.r,second=x.prev.r
   const k=[descriptor(first),descriptor(second),+r.down,+r.dist].join('|')
   if(!groups.has(k))groups.set(k,[])
   groups.get(k).push([x.prev.prev,x.prev,x])
 }
 return [...groups.values()].filter(g=>g.length>1).sort((a,b)=>b.length-a.length)
}

// Test each later meeting once. No plays from the held-out game or a
// different season enter either estimator. Compare the same unit against
// other opponents with a version that also uses its prior matchup history.
export function evaluate(ordered,sf){
 const tests=[]
 for(const [i,later] of ordered.entries()){
   const earlier=ordered.slice(0,i).filter(g=>g.year===later.year)
   const history=earlier.filter(g=>g.opp===later.opp)
   const other=earlier.filter(g=>g.opp!==later.opp)
   if(!history.length||!other.length)continue
   const pool=other.flatMap(g=>snaps(g,sf)),prior=history.flatMap(g=>snaps(g,sf))
   const table=new Map()
   const examples=snaps(later,sf).map(({r})=>{
     const k=group(r)
     if(!table.has(k)){
       const ref=pool.filter(x=>group(x.r)===k)
       const same=prior.filter(x=>group(x.r)===k)
       const base=(ref.filter(x=>run(x.r)).length+1)/(ref.length+2)
       const count=same.filter(x=>run(x.r)).length
       const updated=(count+8*base)/(same.length+8)
       table.set(k,{base,updated,seen:same.length,count,n:ref.length})
     }
     const estimate=table.get(k)
     return {r,...estimate,actual:+run(r)}
   })
   if(examples.length)tests.push({later,history,other,examples,...grade(examples)})
 }
 return tests
}
export function grade(xs){
 const error=key=>avg(xs.map(x=>(x.actual-x[key])**2))
 const base=error('base'),updated=error('updated')
 return {n:xs.length,covered:xs.filter(x=>x.seen>0).length,base,updated,delta:xs.length?updated-base:null}
}

// Retrospective only. Rank the parts of a held-out game by their signed
// contribution to the change in mean squared prediction error. Never feed
// these counts, scores or outcomes back into the estimates.
export function gameBreakdown(test){
 const game=test.examples
 if(!game.length)return []
 const sf=game[0].r.t==='SF'
 const history=test.history.flatMap(g=>snaps(g,sf))
 const stats=items=>{
   const known=items.filter(({r})=>Number.isFinite(r.sf_before)&&Number.isFinite(r.opp_before))
   const leading=known.filter(({r})=>sf?r.sf_before>r.opp_before:r.opp_before>r.sf_before)
   return {runs:items.filter(x=>run(x.r)).length,n:items.length,known:known.length,ahead:leading.length}
 }
 const groups=[...new Set(game.map(x=>group(x.r)))]
 return groups.map(key=>{
   const [down,range]=key.split('/')
   const prior=history.filter(x=>group(x.r)===key)
   const now=game.filter(x=>group(x.r)===key)
   const contribution=grade(now).delta*now.length/game.length
   return {key,down,range,contribution,prior:stats(prior),now:stats(now),examples:now,
     base:now[0].base,updated:now[0].updated}
 }).sort((a,b)=>Math.abs(b.contribution)-Math.abs(a.contribution))
}
