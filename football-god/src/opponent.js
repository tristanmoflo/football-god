import {distanceBand} from './pocket.js'
import {calls} from './drive/playbook.js'
import {opponentModel} from './forecast.js'
import {rushScout} from './drive/scout.js'
import {meetings,snaps} from './rematch.js'

export const teamOf=t=>({LA:'LAR',ARZ:'ARI'})[t]||t
export const offense=r=>r.k==='Run'?'Run':['Catch','INT','Incomplete'].includes(r.k)?'Throw':'Other dropback'
export const directions=['left end','left tackle','left guard','up the middle','right guard','right tackle','right end']
export const targets=['deep left','deep middle','deep right','short left','short middle','short right']
export const area=r=>r.k==='Run'?directions.includes(r.dir)?r.dir:'Unlocated run':
 r.k==='Sack'||r.k==='Scramble'?r.k:targets.includes(r.dir)?r.dir:'Unlocated throw'
export const rushKey=n=>n==null?'Unknown':n<4?'Under 4':n<6?String(n):'6+'
export const leading=r=>Math.sign((r.sf_before-r.opp_before)*(r.t==='SF'?1:-1))

export function opponents(rows,dropbacks){
 const map=new Map()
 for(const g of meetings(rows).ordered){
  if(!map.has(g.opp))map.set(g.opp,{team:g.opp,games:[],attack:[],front:[]})
  const ref=map.get(g.opp)
  ref.games.push(g)
  ref.attack.push(...snaps(g,false).map(x=>x.r))
 }
 for(const v of dropbacks)if(v.side==='SF')map.get(teamOf(v.r.opp))?.front.push(v)
 return new Map([...map].filter(([,v])=>v.attack.length).sort(([a],[b])=>a.localeCompare(b)))
}

// Shape only the fictional call mix. These families group areas on the
// field, not individual assignments, protections or identified play calls.
const lane=r=>/left (end|tackle)/.test(r.dir)?-1:/right (end|tackle)/.test(r.dir)?1:0
const vertical=call=>call.name==='Verticals'||call.name==='Dagger'
function weighted(run,rows){
 const pool=calls.map((c,i)=>({i,c,w:2})).filter(x=>!!x.c.run===run)
 for(const r of rows){
   if(run!==(r.k==='Run')||!r.dir)continue
   if(!run&&!targets.includes(r.dir)||run&&!directions.includes(r.dir))continue
   const subset=pool.filter(x=>run?(x.c.lane||0)===lane(r):vertical(x.c)===r.dir.startsWith('deep'))
   for(const x of subset)x.w+=1/subset.length
 }
 const n=pool.reduce((a,x)=>a+x.w,0)
 return draw=>{
   let count=draw*n
   for(const item of pool)if((count-=item.w)<=0)return item.i
   return pool.at(-1).i
 }
}

export function attackProfile(list){
 const memo=new Map()
 return ({down,distance})=>{
   const band=distanceBand(Math.ceil(distance-1e-6)),key=down+'/'+band
   if(memo.has(key))return memo.get(key)
   const byDown=list.filter(r=>+r.down===down)
   const same=byDown.filter(r=>distanceBand(+r.dist)===band)
   const [items,scope]=same.length>=8?[same,'Same down and distance band']:byDown.length>=8?[byDown,'Same down']:[list,'All downs']
   const run=weighted(true,items),pass=weighted(false,items)
   const info={n:items.length,scope,runs:items.filter(r=>r.k==='Run').length,
     sample:items,choose:(isRun,draw)=>(isRun?run:pass)(draw)}
   memo.set(key,info)
   return info
 }
}

// A retrospective opponent setting. All real game outcomes stay out of
// the game clock, score, human inputs and held-out prediction reports.
export function gameProfile(rows,dropbacks,opponent){
 const pooled=rushScout(dropbacks)
 if(!opponent)return {model:opponentModel(rows),scout:pooled}
 const {team,attack,front}=opponent
 const baseline=opponentModel(rows.filter(r=>teamOf(r.opp)!==team))
 const direct=attackProfile(attack)
 const model=baseline&&{
   n:baseline.n,games:baseline.games,team,direct,
   estimate(state){
     const x=direct(state)
     return (x.runs+16*baseline.estimate(state))/(x.n+16)
   }
 }
 const teamScout=rushScout(front,true)
 return {model,scout:teamScout||pooled,pooledRush:!teamScout,team}
}
