// Body +X points forward and +Z to the player's right. Store the last
// touchdown in field coordinates so a planted cleat survives a torso turn.
// A new touchdown replaces the record, never mutating a saved replay.
const {sin,cos,abs,hypot,PI,min,max}=Math
const TAU=2*PI
const clip=t=>max(0,min(1,t))
const smooth=t=>clip(t)**2*(3-2*clip(t))
const mix=(a,b,t)=>a+(b-a)*t
const length=(pace,lateral)=>(1.23+.307*pace)*(1-.28*lateral)
const stance=(pace,side)=>min(.51-.23*clip(pace/7.6),(.82-.4*side)/length(pace,side))
const width=(pace,side)=>.144+.101*(1-clip(pace/2.5))+.145*side
export function stepFeet(p,dt){
 const pace=hypot(p.vx,p.vz)
 // The free leg cannot reverse direction as quickly as a collision
 // can change the hips' velocity. Keep this only for the replayable gait.
 if(p.i>=6&&p.i<15){
  const vx=p.gaitVx??p.vx,vz=p.gaitVz??p.vz
  const factor=min(1,18*dt/(hypot(p.vx-vx,p.vz-vz)||1))
  p.gaitVx=mix(vx,p.vx,factor)
  p.gaitVz=mix(vz,p.vz,factor)
 }
 if(pace<.001)return
 const c=cos(p.heading),s=sin(p.heading)
 const lateral=min(1,abs((s*p.vx+c*p.vz)/pace))
 const cycle=length(pace,lateral)
 const before=p.stride/TAU
 p.stride+=TAU*pace*dt/cycle
 const after=p.stride/TAU
 if(Math.floor(before*2)===Math.floor(after*2))return
 const right=Math.floor(after*2)%2===1
 const side=right?1:-1
 const duration=stance(pace,lateral)
 const u=after-(Math.floor(after*2)*.5)
 const lead=cycle*(duration*.5-u)/pace
 const lineman=p.i>=6&&p.i<15
 const across=side*(width(pace,lateral)+(lineman?.075:0))
 p[right?'rightPlant':'leftPlant']={
   cycle:Math.floor(after+(right?.5:0)),duration,heading:p.heading,
   drive:lineman?smooth(pace/1.35):undefined,
   x:p.x+lead*p.vx+s*across,z:p.z+lead*p.vz+c*across
 }
}

// Express stance and recovery in the local frame of the pelvis. A backpedal
// reverses the swing, a shuffle shortens it and widens the base. Release
// an anchor gradually when a sharp cut would force the feet to cross.
export function footTarget(state,i,scale){
 const {stride,blocking}=state,p=state.stepper
 const side=i*2-1,heading=p?.heading||0
 const c=cos(heading),s=sin(heading)
 const phase=stride/TAU+.5*i
 const u=phase-Math.floor(phase)
 const contact=p?.[i?'rightPlant':'leftPlant']
 const lock=contact?.cycle===Math.floor(phase)
 let vx=p?.vx,vz=p?.vz,pace=state.pace
 // Blend only in mid-swing. Use the actual path at lift and landing.
 if(lock&&p.gaitVx!=null&&u>contact.duration){
  const swing=(u-contact.duration)/(1-contact.duration)
  const soft=smooth((swing-.05)/.21)*smooth((.95-swing)/.28)
  vx=mix(vx,p.gaitVx,soft)
  vz=mix(vz,p.gaitVz,soft)
  pace=hypot(vx,vz)
 }
 const f=p&&pace?(c*vx-s*vz)/pace:1
 const r=p&&pace?(s*vx+c*vz)/pace:0
 const lateral=min(1,abs(r))
 const duration=lock?contact.duration:stance(pace,lateral)
 const flight=clip((u-duration)/(1-duration))
 const drive=smooth(pace/1.35)
 const speed=clip(pace/7.6)
 const travel=length(pace,lateral)*duration*.5
 const offset=u<duration?travel*(1-2*u/duration):-travel*cos(flight*PI)-.12*speed*sin(2*flight*PI)
 let x=f*offset,z=side*(width(pace,lateral)+(blocking?.075:0))+r*offset
 let yaw=0,stanceDrive=drive
 if(lock&&flight<.22){
  const dx=contact.x-p.x,dz=contact.z-p.z
  const forward=c*dx-s*dz,across=s*dx+c*dz
  const anchor=(1-smooth(flight/.22))*(1-smooth((hypot(forward,across-side*.118)-.43)/.28))
  // A block can change velocity in one tick. Keep the stance width and
  // stagger from touchdown until the cleat rolls off the anchor.
  stanceDrive=mix(drive,contact.drive??drive,anchor)
  x=mix(x,forward,anchor)
  z=mix(z,across,anchor)
  const turn=contact.heading-heading
  yaw=max(-.62,min(.62,Math.atan2(sin(turn),cos(turn))))*anchor
 }
 x=mix(.15*side,x/scale,stanceDrive)
 z=mix((blocking?.29:.219)*side,side*max(.083,z*side/scale),stanceDrive)-.118*side
 const flex=max(0,sin(flight*PI))*drive
 const roll=flex*speed*(.67+.27*f-.32*lateral)
 const pitch=-roll*(1.39-1.21*flight)+.20*speed*flex*flight
 const lift=flex*(.085+.43*speed)*(1.57-1.08*flight)*(1-.51*lateral-.19*max(0,-f))
 return {x,z,yaw,pitch,lift:max(lift,-.25*sin(pitch),.114*sin(pitch))}
}
