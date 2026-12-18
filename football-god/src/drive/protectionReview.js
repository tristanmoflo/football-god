import {makeSnap,snap,tick,throwTo,nearest,recordMoment,capture,TICK,PRESSURE_YARDS} from './engine.js'
import {canSlide,protections} from './protection.js'
import {protect} from './audible.js'

// Apply the original quarterback input at 120 Hz until the drop ends.
// If protection buys extra time after a sack, no new throw is invented.
export function protectionReview(s,drop){
 if(!s?.verdict||s.kick||s.defend||!canSlide(s.concept)||!drop?.start)return []
 const selected=s.adjustment?.slide||'base'
 const command=Number.isFinite(s.throwAt)?Math.round((s.throwAt-.18)/TICK):null
 return protections.map(([side,name])=>{
   const original=drop.start
   const cfg=protect({...original,phase:'ready'},side)
   const sim=makeSnap(cfg)
   if(s.tryPlay)sim.tryPlay=true
   snap(sim)
   const frames=[capture(sim)]
   let stop=null,first=null,index=0,minGap=Infinity
   while(!sim.verdict){
     if(sim.step===command)throwTo(sim,s.commandTarget??s.target)
     tick(sim,sim.carrier===0&&sim.phase!=='carry'?drop.inputs[sim.step]:undefined)
     let save=false
     if(!stop){
       const {marker,distance}=nearest(sim,0)
       if(distance<=PRESSURE_YARDS&&!first){
         first={i:marker,time:sim.time,index:frames.length,gap:distance}
         save=true
       }
       if(distance<minGap)minGap=distance
       const signal=sim.throw?'Release':sim.contact?'Contact':sim.phase==='carry'?'Run':sim.verdict?'Whistle':null
       if(signal){
         stop={signal,time:sim.time,gap:distance,i:marker}
         index=frames.length
         save=true
       }
     }
     if(save||recordMoment(sim))frames.push(capture(sim))
   }
   return {side,selected:side===selected,kind:'protection',name,frames,verdict:sim.verdict,stop,first,minGap,index}
 })
}
