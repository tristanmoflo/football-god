const early = new Set(['Setup','Set','Shift','Motion','Stance','Alignment','Aligned','Motion at snap','Motion inside'])
const originalFinish = new Set(['Kick','Block','Contact','Down','Pile','Knee down','Score','Pylon','Boundary','Catch','Finish','Tackle','Contest','Recovery','Pursuit','Depth'])
const finish=new Set([...originalFinish,'Out','Landing','Sack','Incomplete','Stop'])
const after = new Set(['After play','Spot','After tackle','Rise'])
export const isSnap=label=>label==='Snap'||label==='Snap and drop'
const timed=r=>r.frames?.length&&r.frame_times?.length===r.frames.length&&
  r.frame_times.every((t,i,v)=>Number.isFinite(t)&&(!i||t>=v[i-1]))
function groupSamples(row,legacy){
  const frames=row.frames||[],times=timed(row)?row.frame_times:null
  // A catch followed by a run is an intermediate moment. Only the contiguous
  // start and end of the original play qualify as setup and finish.
  // A set or cross can happen on either side of the snap.
  const preSnap=i=>times&&times[i]!==0?times[i]<0:early.has(frames[i][0])
  let snap=0,end=frames.length
  while(snap<end&&preSnap(snap))snap++
  let start=snap
  while(start<end&&(legacy?frames[start][0]==='Snap':isSnap(frames[start][0])))start++
  // A later shot of the spot or the player getting up must not displace
  // the tackle, boundary or other final action on the opposite side.
  while(!legacy&&end>start&&after.has(frames[end-1][0]))end--
  let lastAction=end
  const outcomes=legacy?originalFinish:finish
  while(lastAction>start&&outcomes.has(frames[lastAction-1][0]))lastAction--
  return frames.map((_,i)=>i<snap?'Setup':i<start?'Snap':i<lastAction?'Development':i<end?'Finish':'After play')
}

// Find shared landmarks in chronological order before filling the intervals.
// A post-kick return on one side must not shift Kick against Down on the other.
// Prefer Snap and Motion over a generic Setup if labels occur in opposite orders.
function landmarks(a,b,groups){
  const n=a.length,m=b.length
  const best=Array.from({length:n+1},()=>Array(m+1).fill(0))
  const weight=label=>label==='Snap'?3:label==='Motion'?2:1
  const shared=(i,j)=>a[i]===b[j]&&
    (groups[0][i]==='Setup')===(groups[1][j]==='Setup')
  for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--){
    const match=shared(i,j)?weight(a[i])+best[i+1][j+1]:0
    best[i][j]=Math.max(match,best[i+1][j],best[i][j+1])
  }
  const pairs=[]
  let i=0,j=0
  while(i<n&&j<m){
    const x=a[i],y=b[j]
    if(shared(i,j)){pairs.push([i++,j++]);continue}
    const left=best[i+1][j],right=best[i][j+1]
    if(left>right||left===right&&x<y)i++
    else j++
  }
  return pairs
}

export function pairedFrames(a,b,legacy=false){
  // Canonicalize only explicit snap labels. Time zero can also be a set
  // or an exchange. Keep the original frame labels intact for each card.
  const labels=[a,b].map(r=>(r.frames||[]).map(([label])=>!legacy&&isSnap(label)?'Snap':label))
  const groups=[a,b].map(r=>groupSamples(r,legacy))
  const sequence=[]
  const lengths=labels.map(f=>f.length)
  const anchors=landmarks(...labels,groups)
  let from=[0,0]
  for(const stop of [...anchors,lengths]){
    for(const phase of ['Setup','Snap','Development','Finish','After play']){
      const sides=groups.map((g,k)=>g.flatMap((v,i)=>i>=from[k]&&i<stop[k]&&v===phase?[i]:[]))
      const size=Math.max(...sides.map(list=>list.length))
      for(let i=0;i<size;i++)sequence.push({phase,
        indices:sides.map(list=>list[i-(phase==='Finish'?size-list.length:0)]??-1)})
    }
    if(stop!==lengths)sequence.push({phase:labels[0][stop[0]],indices:stop})
    from=stop.map(i=>i+1)
  }
  const counts=new Map(),seen=new Map()
  for(const {phase} of sequence)counts.set(phase,(counts.get(phase)||0)+1)
  for(const item of sequence){
    const label=item.phase
    if(counts.get(label)>1){
      seen.set(label,(seen.get(label)||0)+1)
      item.phase=label+' '+seen.get(label)
    }
  }
  return sequence.length?sequence:[{phase:'Lineups',indices:[-1,-1]}]
}

// Align on the recorded seconds relative to each snap. A missing sample stays
// blank, and a second observation at a given time consumes its own slot.
export function pairedTimes(a,b){
  if(!timed(a)||!timed(b))return pairedFrames(a,b)
  const x=a.frame_times,y=b.frame_times,sequence=[]
  let i=0,j=0
  while(i<x.length||j<y.length){
    const t=Math.min(x[i]??Infinity,y[j]??Infinity)
    const phase=(t<0?'−':t>0?'+':'')+Math.abs(t)+' s'
    sequence.push({phase,indices:[x[i]===t?i++:-1,y[j]===t?j++:-1]})
  }
  return sequence
}

// Carry the two sample numbers in new links. Earlier links only recorded
// the ordinal, so recover their original samples before applying a new cut.
export function phaseAddress(items,index){
 const key=items[index].indices
 return 'phase/'+index+(index?'/'+key.join(','):'')
}
export function bookmarkedPhase(a,b,items,value,anchor){
 const i=Number(value)
 if(!Number.isSafeInteger(i)||i<=0)return items[0]
 const desired=/^(?:-1|\d+),(?:-1|\d+)$/.test(anchor||'')?anchor.split(',').map(Number):
   pairedFrames(a,b,true)[i]?.indices
 const fallback=items[Math.min(i,items.length-1)]
 if(!desired)return fallback
 const exact=items.find(p=>p.indices.every((n,k)=>n===desired[k]))
 if(exact)return exact
 // A formerly empty side may now be filled. Prefer the same recorded
 // sample on the left, or the right if only it was present.
 for(let k=0;k<2;k++){
  if(desired[k]<0)continue
  const retained=items.find(p=>p.indices[k]===desired[k])
  if(retained)return retained
 }
 return fallback
}
