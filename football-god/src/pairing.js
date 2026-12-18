const early = new Set(['Setup','Motion','Snap'])
const finish = new Set(['Kick','Block','Contact','Down','Pile','Knee down','Score','Pylon','Boundary','Catch','Finish','Tackle','Contest','Recovery','Pursuit','Depth'])
function groupSamples(frames=[]){
  // A catch followed by a run is an intermediate moment. Classify the
  // contiguous start and finish so new labels can never reorder a play.
  let start=0,end=frames.length
  while(start<end&&early.has(frames[start][0]))start++
  while(end>start&&finish.has(frames[end-1][0]))end--
  const keys=frames.map((_,i)=>i)
  return {Setup:keys.slice(0,start),Development:keys.slice(start,end),Finish:keys.slice(end)}
}
export function pairedFrames(a,b){
  // Align first sampled setups and final results. Missing positions are never reused.
  const groups=[groupSamples(a.frames),groupSamples(b.frames)]
  const sequence = ['Setup','Development','Finish'].flatMap(phase=>{
    const sides = groups.map(g=>g[phase])
    const size = Math.max(...sides.map(list=>list.length))
    return Array.from({length:size},(_,i)=>({
      phase:phase+(size>1?' '+(i+1):''),
      indices:sides.map(list=>list[i-(phase==='Finish'?size-list.length:0)]??-1)
    }))
  })
  return sequence.length?sequence:[{phase:'Lineups',indices:[-1,-1]}]
}
