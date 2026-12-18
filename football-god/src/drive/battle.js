// One instant of the fictional line. Resolve hands in the player's own
// coordinates so a reverse seek does not inherit a later opponent.
const {hypot,cos,sin,abs,min,max,atan2}=Math
const clamp=(x,lo=0,hi=1)=>max(lo,min(hi,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
export function engagement(s,p){
 if(s.kick||p.i<6&&(!s.perimeter||p.i===0||p.i===5)||p.i===s.carrier||p.i===s.tackler||p.i===s.breakup)return null
 const off=p.i<11,c=cos(p.heading),v=sin(p.heading)
 let candidate=null,best=0
 for(let i=off?11:s.perimeter?1:6;i<(off?22:11);i++){
  if(i===5)continue
  if(i===s.tackler||i===s.carrier||i===s.breakup)continue
  const q=s.players[i]
  const dx=q.x-p.x,dz=q.z-p.z
  const x=c*dx-v*dz,z=v*dx+c*dz
  if(x<=.12||x>1.55||abs(z)>1.21)continue
  const d=hypot(dx,dz)
  const front=-(cos(q.heading)*dx-sin(q.heading)*dz)/d
  const score=smooth((1.55-d)/.45)*smooth((x/d-.16)/.54)*smooth((front+.08)/.65)
  const rank=score/(d+.24*abs(z))
  if(rank<=best)continue
  best=rank
  const closing=((p.vx-q.vx)*dx+(p.vz-q.vz)*dz)/d
  candidate={q,d,x,z,score,closing}
 }
 return candidate
}

export function linePose(s,p,pose){
 const {t}=pose,off=p.i<11,center=p.i===8
 const hit=engagement(s,p)
 const snap=smooth((t-(center?.08:.01))/(center?.13:.16))
 const entry=p.i>=6&&p.i<15?(1-smooth((t-.35)/.48))*(1-smooth((pose.pace-2.7)/2.5)):0
 const load=hit?hit.score*snap:0
 const brace=max(entry,load)
 if(!brace)return
 // Upright pass sets, low first steps and a wide planted base at contact.
 // Keep the helmets behind the hands as the space between hips closes.
 const extend=hit?clamp((hit.d-.87)/.54):0
 const drive=hit?clamp(hit.closing/4):0
 const uncoil=1-snap
 const tilt=.105+.255*extend+.021*drive+(off?0:.027)
 pose.blocking=true
 pose.post={weight:brace,height:(off?.824:.768)-.046*uncoil-.025*drive,
   lean:(.315+(off?.29:.5)*uncoil)*(1-load)+tilt*load,
   roll:0}
 if(!hit||!load)return
 const {x,z,d,q}=hit
 const angle=atan2(-z,x)
 const turn=load*clamp(angle,-.78,.78)*.83
 pose.post.roll=-.07*turn
 pose.turn=turn
 pose.gaze={yaw:angle*load,pitch:-.08*load}
 // Aim each palm at the other player's pads. The outside hand comes
 // off first as a rusher rounds the edge. Stagger the initial punch.
 const inset=.26+.15*extend
 const targetX=x*(1-inset/d),targetZ=z*(1-inset/d)
 const near=clamp(z/.68,-1,1)
 const punch=t-(center?.16:.09)
 const halfSpan=off?.155:.243
 const high=q.i>=11?1.315:1.425
 pose.post.hand={x:targetX,y:high-.04*drive,z:targetZ,halfSpan,overhand:0,tuck:0,post:true,
   left:load*(1-.83*smooth((near-.34)/.66))*smooth((punch-.038*max(0,near))/.109),
   right:load*(1-.83*smooth((-near-.34)/.66))*smooth((punch+.038*min(0,near))/.109)}
}
