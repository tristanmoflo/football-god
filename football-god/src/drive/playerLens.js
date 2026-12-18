import {positions} from './defense.js'
const {cos,sin,PI,hypot,max,min}=Math
const slots=['QB','X','Slot','TE','Z','Back','LT','LG','C','RG','RT',...positions]
const clamp=(x,a,b)=>min(b,max(a,x))
export function slot(s,i){
 if(!s.kick)return slots[i]
 const punt=s.kick.kind==='Punt'
 if(!i)return punt?'Punter':'Kicker'
 if(!punt&&i===5)return 'Holder'
 if(i===8)return 'Snapper'
 if(punt&&i===21)return 'Returner'
 return i<11?'Kick unit':'Return unit'
}
export function duel(frame,i){
 const p=frame.players[i]
 let gap=Infinity,rival
 for(const q of frame.players){
  if((i<11)===(q.i<11))continue
  const d=hypot(q.x-p.x,q.z-p.z)
  if(d<gap){gap=d;rival=q.i}
 }
 return {rival,gap,speed:hypot(p.vx,p.vz)*3600/1760}
}
// Walk only the actual replay tape. Alternate replays can begin at the
// release, a cut or a handoff, so elapsed time is not index divided by 30.
export function playerTrace(frames,i){
 let peak=0,nearest=0,travel=0
 const samples=[]
 for(const [index,s] of frames.entries()){
  const p=s.players[i]
  if(index){
   const q=frames[index-1].players[i]
   travel+=hypot(p.x-q.x,p.z-q.z)
  }
  const point={time:s.time,...duel(s,i),travel}
  samples.push(point)
  if(point.speed>samples[peak].speed)peak=index
  if(point.gap<samples[nearest].gap)nearest=index
 }
 return {samples,peak,nearest}
}

export const range={min:1.55,max:14}
export function reframe(lens,dx,dy,zoom=1){
 return {...lens,manual:lens.manual||!!(dx||dy),yaw:lens.yaw+dx,pitch:clamp(lens.pitch+dy,-.17,1.42),
   radius:clamp(lens.radius*zoom,range.min,range.max)}
}
export function newLens(frame,player,radius=3.72){
 const p=frame.players[player]
 // Start in front of the athlete. Prefer a three-quarter view with a
 // clear sight line over looking through another player's shoulder pads.
 let yaw=-p.heading+.48,score=-Infinity
 for(let j=0;j<20;j++){
  const a=-p.heading+.48+j*PI/10,c=cos(a),s=sin(a)
  let gap=1.1
  for(const other of frame.players){
   if(other===p)continue
   const x=other.x-p.x,z=other.z-p.z
   const along=clamp(x*c+z*s,0,radius+.08)
   gap=min(gap,hypot(x-along*c,z-along*s))
  }
  const value=gap+.18*cos(a+p.heading-.48)
  if(value>score){score=value;yaw=a}
 }
 return {player,yaw,pitch:.16,radius,solo:false,depth:true}
}
// Adjust a blocked starting angle on a seek. Never change a manual orbit,
 // zoom or tilt, and keep the angle fixed during continuous playback.
export function seekLens(lens,frame){
 if(!frame||lens.manual||lens.solo)return lens
 const p=frame.players[lens.player],c=cos(lens.yaw),s=sin(lens.yaw)
 for(const other of frame.players){
  if(other===p)continue
  const dx=other.x-p.x,dz=other.z-p.z,along=dx*c+dz*s
  if(along>0&&along<lens.radius*cos(lens.pitch)+.18&&Math.abs(dx*s-dz*c)<.26){
   return {...lens,yaw:newLens(frame,lens.player,lens.radius).yaw}
  }
 }
 return lens
}
export function playerCamera(frame,lens,aspect,eye,target,height=Infinity){
 const {player,yaw,pitch,radius}=lens
 const p=frame.players[player]
 const down=(frame.carrier===player||frame.tackler===player)?frame.collapse||0:0
 // Leave room under the planted foot for the mobile orbit controls.
 const clearance=clamp((446-height)/185,0,1)
 target.set(p.x,1.04-.38*down-.15*clearance,p.z)
 const distance=radius*max(1,.68/aspect,1+.216*clearance)
 const rise=max(.17-target.y,sin(pitch)*distance)
 const horizontal=Math.sqrt(max(0,distance**2-rise**2))
 const x=clamp(p.x+cos(yaw)*horizontal,-10.7,110.7)
 const z=clamp(p.z+sin(yaw)*horizontal,-29.2,29.2)
 // Near the stands borrow space overhead so the same zoom still frames
 // the body instead of pushing the camera through a wall or a spectator.
 const surplus=max(0,horizontal**2-(x-p.x)**2-(z-p.z)**2)
 eye.set(x,target.y+(surplus>1e-5?Math.sqrt(surplus+rise**2):rise),z)
 return 41
}
