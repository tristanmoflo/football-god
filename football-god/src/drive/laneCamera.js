// Look over the runner's shoulder. Reserve an equal margin outside the
// leftmost and rightmost gates even on a narrow, rotated phone.
export function readCamera(s,read,aspect,eye,target){
 const p=s.players[5],a=read.gates[0],b=read.gates.at(-1)
 const middle=(a.z+b.z)/2
 const span=(b.z-a.z+4.4)/Math.max(.35,aspect)
 const distance=Math.max(14.4,span*1.35)
 const x=(p.x+a.x)/2+1.6
 const behind=Math.min(x+8,distance*.68)
 eye.set(x-behind,Math.sqrt(distance*distance-behind*behind),middle)
 target.set(x,0,middle)
}
export function drawLanes(s,read,layer,cam,vec,width,height){
 if(!layer||!read||!width||!height)return
 const project=(p,y)=>{
  vec.set(p.x,y,p.z).project(cam)
  return [width*(1+vec.x)/2,height*(1-vec.y)/2]
 }
 const [x,y]=project(s.players[5],.15)
 const gates=read.gates.map(g=>project(g,.14))
 const heads=read.gates.map(g=>project(s.players[g.defender.i],2.08))
 // The compact landscape scoreboard ends 36px below the top edge.
 const compact=gates[0][1]<130&&globalThis.matchMedia?.('(max-width:950px) and (max-height:430px) and (orientation:landscape)')?.matches
 const labels=[]
 for(const lane of read.gates){
  const [u,v]=gates[lane.index]
  const node=layer.children[lane.index]
  if(!node)continue
  const path='M'+x+' '+y+' Q'+(x+(u-x)*.55)+' '+(y+(v-y)*.34)+' '+u+' '+v
  for(const line of node.querySelectorAll('path'))line.setAttribute('d',path)
  node.querySelector('circle').setAttribute('cx',u)
  node.querySelector('circle').setAttribute('cy',v)
  const index=node.querySelector('text')
  index.setAttribute('x',u);index.setAttribute('y',v)
  // Two lanes can key the same defender. Keep both buttons and show
  // one leader at the player's actual helmet, even when the tag moves.
  const tag=node.querySelector('.readNumber'),line=node.querySelector('line')
  const shared=read.gates.find(g=>g.defender.i===lane.defender.i)!==lane
  tag.setAttribute('visibility',shared?'hidden':'visible')
  line.setAttribute('visibility',shared?'hidden':'visible')
  if(shared)continue
  const [dx,dy]=heads[lane.index]
  const [left,top]=placeLabel(dx,dy,width,gates,heads,labels,compact?50:72)
  labels.push([left,top])
  line.setAttribute('x1',left)
  line.setAttribute('y1',top)
  line.setAttribute('x2',dx)
  line.setAttribute('y2',dy)
  tag.setAttribute('transform','translate('+left+' '+top+')')
 }
}

// Keep the 40 × 20 number clear of other tags, helmets and the three
// touch targets. Slide sideways when the scoreboard limits headroom.
function placeLabel(dx,dy,width,gates,heads,labels,topLimit){
 const x=Math.max(24,Math.min(width-24,dx)),y=Math.max(topLimit,dy-22)
 // Very short landscape fields can leave no space above the lane row.
 for(const top of [y,gates[0][1]+32]){
  for(let offset=0;offset<=64;offset+=4){
   for(const left of [x+offset,x-offset]){
    if(left<24||left>width-24)continue
    if(labels.some(([a,b])=>Math.abs(a-left)<44&&Math.abs(b-top)<24))continue
    if(gates.some(([a,b])=>Math.abs(a-left)<40&&Math.abs(b-top)<30))continue
    if(heads.some(([a,b])=>Math.abs(a-left)<26&&Math.abs(b-top)<16))continue
    return [left,top]
   }
  }
 }
 return [x,y]
}
