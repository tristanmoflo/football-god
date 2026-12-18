// Fixed-step contact through knee-down. The whistle spot is the furthest
// forward progress held during the wrap, even on a hit that drives him back.
import {finishContact} from './pile.js'
import {stepFeet} from './footwork.js'
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const turn=(p,to,dt)=>{
  const d=to-p.heading
  p.heading+=clamp(Math.atan2(Math.sin(d),Math.cos(d)),-dt*7,dt*7)
}
const mass=p=>p.i>=11&&p.i<=14?129:p.i===3?112:p.i===5||p.i===19?105:94
export function wrap(s,runner,defender,label){
  const m=mass(runner),d=mass(defender)
  const vx=(runner.vx*m+defender.vx*d)/(m+d)
  const vz=(runner.vz*m+defender.vz*d)/(m+d)
  const dx=defender.x-runner.x,dz=defender.z-runner.z
  const gap=Math.hypot(dx,dz)||.01
  const closing=Math.max(0,((runner.vx-defender.vx)*dx+(runner.vz-defender.vz)*dz)/gap)
  const angle=Math.atan2(-dz,dx)
  const side=Math.sin(angle-runner.heading)>=0?1:-1
  s.contact={label,from:s.time,x:s.ball.x,z:s.ball.z,angle,side,closing,
    duration:clamp(.65-closing*.016,.4,.65)}
  s.progress=s.ball.x
  s.tackler=defender.i
  s.phase='contact'
  runner.vx=defender.vx=vx
  runner.vz=defender.vz=vz
}
export function settle(s,dt,edge){
  const c=s.contact,runner=s.players[s.carrier],defender=s.players[s.tackler]
  const u=Math.min(1,(s.time-c.from)/c.duration)
  const decay=Math.exp(-dt*5.2)
  for(const p of s.players){
    p.vx*=decay;p.vz*=decay
    p.x=clamp(p.x+dt*p.vx,-9.6,109.6)
    p.z=clamp(p.z+dt*p.vz,-edge-.05,edge+.05)
    stepFeet(p,dt)
  }
  // Bring the tackler's near shoulder across the hips, with room for
  // both helmets. Bend through the carrier's outside knee on the way down.
  turn(defender,c.angle+Math.PI-c.side*.53,dt)
  if(u>.15)turn(runner,c.angle-c.side*1.66,dt)
  const radius=.83+.12*u
  const dx=runner.x+Math.cos(c.angle)*radius-defender.x
  const dz=runner.z-Math.sin(c.angle)*radius-defender.z
  defender.x=clamp(defender.x+dx*dt*14,-9.6,109.6)
  defender.z=clamp(defender.z+dz*dt*14,-edge-.05,edge+.05)
  if(!s.classicWrap)finishContact(s,runner,defender,dt,edge,u)
  const f=u*u*(3-2*u)
  s.collapse=f
  const yaw=runner.heading
  s.ball.x=runner.x+Math.cos(yaw)*(.29+.12*f)+Math.sin(yaw)*.18
  s.ball.z=runner.z-Math.sin(yaw)*(.29+.12*f)+Math.cos(yaw)*.18
  s.ball.y=1.26-.76*f
  // Spot the football, including a reach across the plane before knee-down.
  s.progress=Math.max(s.progress,s.ball.x)
  return u===1||s.progress>=100||Math.abs(runner.z)>=edge
}
