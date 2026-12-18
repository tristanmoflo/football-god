import {footTarget} from './footwork.js'
import {movement} from './motion.js'

// Visual evidence of a hard push, sampled at the simulation rate. The
// athlete can change direction before the next rendered frame. Keep the
// launch in field coordinates and replace records instead of editing them.
export function trackPush(s){
  const p=s.players[5]
  const half=p.stride/Math.PI
  const step=Math.floor(half),side=step%2?1:-1
  const sole=side>0?p.rightPlant:p.leftPlant
  if(!sole)return
  const load=s.footLoad
  if((half-step)*.5<sole.duration){
    if(load?.step!==step)s.footLoad=Object.freeze({step,vx:p.vx,vz:p.vz})
    return
  }
  if(load?.step!==step)return
  s.footLoad=null
  const speed=Math.hypot(p.vx,p.vz)
  if(speed<2.8)return
  // Only an accelerating step or a turn off the outside leg tears turf.
  const dx=p.vx-load.vx,dz=p.vz-load.vz
  const c=Math.cos(sole.heading),sn=Math.sin(sole.heading)
  const ahead=Math.max(0,speed-Math.hypot(load.vx,load.vz))
  const across=Math.max(0,-side*(dx*sn+dz*c))
  const push=Math.hypot(ahead,across)
  if(push<.72)return
  // The leg rig can release a fixed ankle early on a crossing step.
  // Use that same foot target and the roll of the sole at toe-off.
  const pose=movement(s,p,s.ball),foot=footTarget(pose,step%2,1)
  const hipZ=foot.z+side*(.118+.13*Math.max(0,-side*(pose.plant||0)))
  const toe=.15*Math.cos(foot.pitch)+.094*Math.sin(foot.pitch)
  const yaw=p.heading+foot.yaw,cos=Math.cos(p.heading),sin=Math.sin(p.heading)
  const x=p.x+cos*foot.x+sin*hipZ+Math.cos(yaw)*toe+Math.sin(yaw)*side*.022
  const z=p.z-sin*foot.x+cos*hipZ-Math.sin(yaw)*toe+Math.cos(yaw)*side*.022
  if(Math.abs(x-50)>59.8||Math.abs(z)>26.6)return
  s.scuff=Object.freeze({
    from:s.time,x,z,step,force:Math.min(1,push/2.1),
    angle:sole.heading+Math.PI+side*Math.atan2(across,ahead+.75)
  })
}
