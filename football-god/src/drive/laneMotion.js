import {laneCenter} from './laneRead.js'
import {TICK} from './engine.js'

// Keep the jersey selected at the exchange. Re-querying the nearest
// defender at each step can turn a change of identity into apparent motion.
const windowSteps=Math.round(.2/TICK)
export function laneDistance(frame,gate){
 const {players:p}=frame
 const left=p[gate.left],right=p[gate.right]
 const z=laneCenter(left,right)
 const d=p[gate.defender.i]
 return Math.hypot(d.x-gate.x,d.z-z)
}
export function traceLane(frames,read,gate){
 const start=read.step-windowSteps
 if(start<0||!frames||!gate)return
 const path=[]
 for(let i=0;i<=read.step;i++){
  const frame=frames[i]
  if(frame?.step!==i||frame.paths!==frames[read.step]?.paths)return
  const distance=laneDistance(frame,gate)
  if(!Number.isFinite(distance))return
  path.push(distance)
 }
 if(Math.abs(path.at(-1)-gate.defender.distance)>1e-8)return
 const delta=path.at(-1)-path[start]
 return {path,start,delta}
}
export const trend=d=>d<=-.1?'Closing':d>=.1?'Widening':'Steady'
export const trendText=d=>trend(d)+(Math.abs(d)>=.1?' '+Math.abs(d).toFixed(2)+' yd':'')
