import {calls} from './playbook.js'

export const protections=[['left','Slide left'],['base','Base'],['right','Slide right']]
export const protectionName=side=>protections.find(([value])=>value===side)?.[1]||'Base'
export const canSlide=concept=>!!calls[concept]&&!calls[concept].run&&!calls[concept].fake

// Five-man pass sets in the simulation. A half slide exchanges two gaps
// on one side. No eligible receiver is removed from the route concept.
export function passSet(players,shell,side){
 if(side!=='left'&&side!=='right')return null
 const sign=side==='left'?-1:1
 const jobs=[11,12,-1,13,14]
 const sets=[-3.52,-1.76,0,1.76,3.52]
 const edge=sign<0?0:4,guard=sign<0?1:3
 const slot=players[16]
 const pickup=(shell==='Slot pressure'||shell==='Zero blitz')&&slot.homeZ*sign>0
 // Initially widen even if the nickel bails. A six-man rush always
 // leaves one extra threat against the five available blockers.
 jobs[2]=jobs[guard]
 jobs[guard]=jobs[edge]
 jobs[edge]=pickup?16:-1
 sets[2]=sign*1.14
 sets[guard]=sign*2.86
 sets[edge]=sign*4.62
 return Object.freeze({side,sign,jobs:Object.freeze(jobs),sets:Object.freeze(sets)})
}
export function passLandmark(s,p){
 const slot=p.i-6,plan=s.passSet
 const floating=plan.jobs[slot]===-1
 const edge=slot===0||slot===4
 const width=floating?Math.max(3.65,4.62-Math.max(0,s.time-.73)*2.22)*plan.sign:plan.sets[slot]
 // Keep the outside shoulder free at the top of the pocket. The center
 // gains less depth to stop the inside rush from shortening the drop.
 const depth=Math.min(edge?2.95:slot===2?1.94:2.38,.42+s.time*(edge?1.36:.95))
 return [s.spot-depth,width]
}
