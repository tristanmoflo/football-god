// Label the two projected helmet positions together. Preserve left-to-right
// order and draw each leader to its actual point, including at the boundary.
export function pairLabels(points,width,height){
 const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi))
 const margin=6,gap=8
 const a=points.map(({x,y,w})=>{
  const half=Math.min(w/2,(width-2*margin-gap)/4)
  return {x:clamp(x,margin+half,width-margin-half),y:clamp(y-9,Math.min(72,height-31),height-31),half}
 })
 if(a.length===2){
  const [l,r]=a[0].x<=a[1].x?a:[a[1],a[0]]
  const needed=l.half+r.half+gap
  if(r.x-l.x<needed&&Math.abs(l.y-r.y)<29){
   l.x=clamp((l.x+r.x-needed)/2,margin+l.half,width-margin-r.half-needed)
   r.x=l.x+needed
  }
 }
 return a
}
