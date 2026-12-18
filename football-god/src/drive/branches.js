import {capture,recordMoment,skillMove,tick} from './engine.js'
export const moves=[['left','Cut left','J'],['burst','Burst','K'],['right','Cut right','L']]
export const moveLabel=kind=>moves.find(row=>row[0]===kind)?.[1]||'No move'

// Replay from the decision instant, keeping the positions, defensive
// leverage, velocities and score fixed. No future stick input is assumed.
export function compareMoves(origin){
 if(!origin||origin.defend||origin.phase!=='carry'||origin.skill||origin.kick||origin.contact||origin.verdict||
    !Number.isInteger(origin.carrier)||origin.carrier<0||origin.carrier>5)return []
 return ['none','left','burst','right'].map(kind=>{
   const s=capture(origin)
   if(kind!=='none')skillMove(s,kind)
   const frames=[capture(s)]
   while(!s.verdict){
     tick(s)
     if(recordMoment(s,origin.step))frames.push(capture(s))
   }
   return {name:moveLabel(kind),kind,frames,verdict:s.verdict}
 })
}
