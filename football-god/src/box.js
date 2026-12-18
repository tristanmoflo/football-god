import {forecastPoint,fitForecast,probability} from './forecast.js'
import {interval} from './analysis.js'
import {distanceBand} from './pocket.js'

export const groups=['5 or fewer','6','7','8 or more']
export const bucket=n=>n<=5?0:n>=8?3:n-5
export const validBox=v=>Number.isInteger(+v)&&+v>=1&&+v<=11
export function boxStudy(rows,charts){
 const chart=new Map(charts.map(c=>[c.event,c]))
 const byYear=new Map(),plays=[]
 for(const r of rows){
   const point=forecastPoint(r,'run')
   if(!point)continue
   const unit=r.t==='SF'?'SF':'OPP'
   const key=r.season+'/'+unit
   if(!byYear.has(key))byYear.set(key,new Map())
   const games=byYear.get(key)
   if(!games.has(r.game_id))games.set(r.game_id,{week:+r.w,items:[]})
   const n=chart.get(r.event)?.n_defense_box
   if(!validBox(n)||!point.z)continue
   const count=+n
   games.get(r.game_id).items.push({...point,unit,count,augmented:[...point.z,count-6]})
 }
 // A play with an unclear alignment or missing box is withheld from both
 // sides. Each pair is trained on exactly the same earlier plays.
 for(const games of byYear.values()){
   const train=[]
   const schedule=[...games.values()].sort((a,b)=>a.week-b.week)
   for(const [prior,game] of schedule.entries()){
     const test=prior>=3&&train.length>=20
     const context=test&&fitForecast(train,'z')
     const full=test&&fitForecast(train,'augmented')
     for(const v of game.items){
       const {r,count,unit,formation,y}=v
       const base=test?probability(context,v.z):null
       const adjusted=test?probability(full,v.augmented):null
       const lift=test?(base-y)**2-(adjusted-y)**2:null
       plays.push({r,count,unit,formation,y,prior,n:train.length,base,adjusted,lift,
         group:bucket(count),band:distanceBand(+r.dist)})
     }
     train.push(...game.items)
   }
 }
 return plays
}
export function splitBox(items){
 const runs=items.reduce((a,x)=>a+x.y,0),n=items.length
 return {n,runs,rate:n?runs/n:null,range:interval(runs,n)}
}

export function pairedLoss(items){
 const graded=items.filter(v=>v.lift!=null),games=new Map()
 const error=key=>graded.reduce((a,v)=>a+(v[key]-v.y)**2,0)/graded.length
 for(const v of graded){
   const k=v.r.game_id
   const g=games.get(k)||{r:v.r,lift:0,n:0}
   g.lift+=v.lift;g.n++
   games.set(k,g)
 }
 const n=graded.length
 if(!n)return {n,breakdown:[]}
 const base=error('base'),adjusted=error('adjusted')
 const sum=graded.reduce((a,v)=>a+v.lift,0)
 const breakdown=[...games.values()].map(g=>({...g,change:g.lift/g.n,without:n>g.n?(sum-g.lift)/(n-g.n):null}))
 const stable=breakdown.length>1&&breakdown.every(g=>Math.sign(g.without)===Math.sign(sum))
 return {n,base,adjusted,lift:sum/n,stable,breakdown,wins:breakdown.filter(g=>g.lift>0).length}
}
