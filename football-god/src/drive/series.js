import {normalize} from './audible.js'
import {calls} from './engine.js'
import {shells,isDefender} from './defense.js'

// A try is part of the scoring sequence, including after a defensive TD.
// It never earns a new possession or adds to scrimmage yardage.
export function possessions(m){
 const drives=[]
 let d
 m.records.forEach((r,i)=>{
   if(!r.tryPlay&&(!d||d.away!==r.awayBall||d.start.q<=2&&r.q>=3||d.closed)){
     d={start:r,index:i,away:r.awayBall,gain:0,snaps:[],points:0,elapsed:0}
     drives.push(d)
   }
   if(!d)return
   d.snaps.push(r)
   d.elapsed+=r.seconds+r.huddle
   d.points+=r.scored
   if(r.scored)d.credited=r.creditedAway
   if(r.tryPlay)return
   if(!r.kick)d.gain+=r.gain
   d.finish=r
   d.closed=!!(r.kick||r.turnover||r.scored||r.title==='Turnover on downs')
 })
 for(const d of drives){
   const r=d.finish
   d.end=Math.max(0,Math.min(100,r.spot+(r.kick?0:r.gain)))
   d.outcome=d.closed?(r.call==='Punt'?'Punt':r.title):r.q<3?'Halftime':'Final whistle'
 }
 return drives
}

// Restore the formation and original defensive call. There are no recorded
// controller inputs. This is a new practice attempt, never an edited score.
export function trialFrom(m,index){
 const r=m?.records[index]
 if(!r||r.kick||r.tryPlay||!Number.isInteger(r.seed)||r.seed<0)return null
 const concept=calls.findIndex(c=>c.name===r.call),scheme=shells.indexOf(r.scheme)
 if(concept<0||scheme<0||![1,2,3,4].includes(r.down)||!(r.spot>0&&r.spot<100&&r.distance>0&&r.distance<=100))return null
 const defender=Number.isInteger(r.defender)&&isDefender(r.defender)?r.defender:19
 const adjustment=!r.awayBall&&normalize(concept,r.adjustment)
 return {...(adjustment&&{adjustment}),game:true,down:r.down,distance:r.distance,spot:r.spot,seed:r.seed,scheme,concept,defend:r.awayBall,defender}
}
