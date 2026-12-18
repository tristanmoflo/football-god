import {capture,recordMoment,makeSnap,snap,throwTo,tick,TICK} from './engine.js'

// Replay the throw command, not the flight. A neutral drop may get the
// quarterback sacked before his original release. Let the defense earn it.
export function compareRoutes(s){
  if(!s?.verdict||s.defend||s.kick||!s.throw||!s.releaseInfo||
    !Object.keys(s.adjustment?.routes??{}).length)return []
  const {target}=s.releaseInfo
  // throwTo schedules release 180 ms after input, between simulation ticks.
  const commandStep=Math.round((s.throwAt-.18)/TICK)
  return [['Your routes','hot'],['Original routes','stock']].map(([name,kind])=>{
    // Both branches start with the final audible, even after a change of call.
    const alt=makeSnap({...s,defender:s.startDefender,adjustment:kind==='hot'?s.adjustment:{base:s.concept,concept:s.concept,slide:s.adjustment.slide}})
    if('tryPlay' in s)alt.tryPlay=s.tryPlay
    snap(alt)
    const frames=[capture(alt)]
    while(!alt.verdict){
      if(alt.step===commandStep)throwTo(alt,target)
      tick(alt)
      if(recordMoment(alt))frames.push(capture(alt))
    }
    return {name,kind,frames,verdict:alt.verdict}
  })
}
