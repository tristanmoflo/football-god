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
 for(const lane of read.gates){
  const [u,v]=project(lane,.14)
  const node=layer.children[lane.index]
  if(!node)continue
  const path='M'+x+' '+y+' Q'+(x+(u-x)*.55)+' '+(y+(v-y)*.34)+' '+u+' '+v
  for(const line of node.querySelectorAll('path'))line.setAttribute('d',path)
  node.querySelector('circle').setAttribute('cx',u)
  node.querySelector('circle').setAttribute('cy',v)
  const [dx,dy]=project(s.players[lane.defender.i],2.08)
  const left=Math.max(24,Math.min(width-24,dx)),top=Math.max(72,dy-22)
  node.querySelector('line').setAttribute('x1',left)
  node.querySelector('line').setAttribute('y1',top)
  node.querySelector('line').setAttribute('x2',dx)
  node.querySelector('line').setAttribute('y2',dy)
  node.querySelector('.readNumber').setAttribute('transform','translate('+left+' '+top+')')
  const index=node.querySelector('text')
  index.setAttribute('x',u);index.setAttribute('y',v)
 }
}
