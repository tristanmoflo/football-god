import {calls,capture,recordMoment,tick} from './engine.js'

// Read the visible leverage at the exchange. No simulation of a future
// frame or knowledge of a defensive play call enters the three choices.
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi))
const lanes={
 3:[['Left edge',null,6],['Inside',7,8],['Right edge',10,null]],
 8:[['Cut back',6,7],['Press right',9,10],['Bounce',3,null]],
 9:[['Bounce',null,6],['Follow pull',6,7],['Cut back',8,10]],
 11:[['Cut back',6,7],['Lead gap',9,10],['Bounce',10,null]]
}
const movingLanes={
 ...lanes,
 8:[['Cut back',null,6],...lanes[8].slice(1)],
 9:[lanes[9][0],['Left crease',6,7],lanes[9][2]],
 11:[['Cut back',null,6],...lanes[11].slice(1)]
}
export const laneLabels=(concept,version=2)=>(version===2?movingLanes:lanes)[concept]?.map(([name])=>name)||[]
export const canRead=s=>!!(s&&!s.kick&&!s.defend&&lanes[s.concept]&&calls[s.concept].run)
export const atMesh=s=>canRead(s)&&s.carrier===5&&s.phase==='carry'&&s.time===s.catchTime&&!s.contact&&!s.verdict
export const lessonRun={concept:8,scheme:2,seed:2,spot:41,down:3,distance:4,readBlocks:true}
export function laneCenter(a,b){
 return a&&b?(a.z+b.z)/2:a?a.z+2.55:b.z-2.55
}
export function readFront(s,version=2){
 if(!atMesh(s))return null
 const p=s.players
 const gates=(version===2?movingLanes:lanes)[s.concept].map(([label,left,right],index)=>{
  const a=p[left],b=p[right]
  const z=laneCenter(a,b)
  const x=s.spot+.6
  const defender=p.slice(11).reduce((best,d)=>{
   const distance=Math.hypot(d.x-x,d.z-z)
   return distance<best.distance?{number:d.number,i:d.i,distance}:best
  },{distance:Infinity})
  const keys=[a,b].filter(Boolean).map(blocker=>blocker.number)
  return {label,index,x,z,keys,defender,version,left,right}
 })
 return {step:s.step,time:s.time,version,gates}
}

// Use only current blocker positions and lateral velocities. Project
// their midpoint a fraction of a second ahead and bound the lead so a
// sudden shed or a changing double team can still close the crease.
export function movingAim(s,gate){
 const p=s.players[5],depth=gate.x-p.x
 const a=s.players[gate.left],b=s.players[gate.right]
 const z=a&&b?(a.z+b.z)*.5:a?a.z+2.45:b.z-2.45
 const flow=a&&b?(a.vz+b.vz)*.5:(a||b).vz
 const horizon=clamp(depth/Math.max(4,p.vx),.04,.93)
 return z+clamp(flow*horizon*1.2,-1.7,1.7)
}
// Give the runner a heading, never a new position, speed or guaranteed
// result. Carry the chosen line through the front, then get vertical.
// Live stick input cancels the guide for the rest of the snap.
export function laneInput(s,gate){
 if(!gate||s.phase!=='carry'||s.carrier!==5||s.contact||s.verdict)return {}
 const p=s.players[5],depth=gate.x-p.x
 const edge=gate.keys.length===1
 if(gate.version===2){
  const shift=movingAim(s,gate)-p.z-p.vz*.05
  const side=clamp(shift/Math.max(edge?1.5:.9,depth*(edge ? .67 : .8)),-2.8,2.8)*clamp((depth+2)/1.8,0,1)
  const scale=Math.hypot(1,side)
  return {x:1/scale,z:side/scale}
 }
 // Preserve fixed-aim comparisons recorded before moving reads.
 const drift=calls[s.concept].lane===1?Math.min(1.65,Math.max(0,s.time-s.catchTime)*2.1):0
 const dz=gate.z+drift-p.z
 const track=clamp((depth+2)/1.8,0,1)
 const side=clamp((dz-p.vz*.135)/Math.max(edge?1.5:1.9,depth*(edge ? .72 : .86)),-1.85,1.85)*track
 const scale=Math.hypot(1,side)
 return {x:1/scale,z:side/scale}
}
export function compareLanes(origin,read){
 if(!atMesh(origin)||read?.step!==origin.step)return []
 return read.gates.map(gate=>{
  const s=capture(origin),frames=[capture(s)]
  while(!s.verdict){
   tick(s,laneInput(s,gate))
   if(recordMoment(s,origin.step))frames.push(capture(s))
  }
  return {name:gate.label,kind:'lane',gate,frames,verdict:s.verdict}
 })
}
