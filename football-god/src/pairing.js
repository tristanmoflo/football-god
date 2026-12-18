const early = new Set(['Setup','Snap'])
const finish = new Set(['Kick','Block','Contact','Down','Knee down','Pylon','Boundary','Catch','Finish','Tackle','Contest','Recovery','Pursuit','Depth'])
function phaseGroup([name]) {
  if (early.has(name)) return 'Setup'
  if (finish.has(name)) return 'Finish'
  return 'Development'
}
export function pairedFrames(a,b){
  // Align first sampled setups and final results. Missing positions are never reused.
  const sequence = ['Setup','Development','Finish'].flatMap(phase=>{
    const sides = [a,b].map(r=>(r.frames||[]).flatMap((f,i)=>phaseGroup(f)===phase?[i]:[]))
    const size = Math.max(...sides.map(list=>list.length))
    return Array.from({length:size},(_,i)=>({
      phase:phase+(size>1?' '+(i+1):''),
      indices:sides.map(list=>list[i-(phase==='Finish'?size-list.length:0)]??-1)
    }))
  })
  return sequence.length?sequence:[{phase:'Lineups',indices:[-1,-1]}]
}
