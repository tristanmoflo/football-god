// Display-only focus cues for fictional athletes. Resolve every pose from
// this simulation sample so the replay works backwards and at any speed.
const {atan2,cos,sin,hypot}=Math
const clip=(v,r)=>Math.max(-r,Math.min(v,r))
const blend=(a,b,t)=>a+(b-a)*t
const ease=v=>{const x=Math.min(1,Math.max(0,v));return x*x*(3-2*x)}
function aim(p,q,y=1.6){
 const dx=q.x-p.x,dz=q.z-p.z
 const f=cos(p.heading)*dx-sin(p.heading)*dz
 const z=sin(p.heading)*dx+cos(p.heading)*dz
 // A target directly behind the player passes out of view. Leave a
 // shoulder-width dead band to avoid a sudden flip between shoulders.
 const yaw=clip(atan2(-z,Math.max(3.1,f,-f*.62)),1.12)
 const pitch=clip(atan2(y-1.77,Math.max(1.4,hypot(dx,dz))),.43)
 return {yaw,pitch}
}
function toward(a,b,k){
 return {yaw:blend(a.yaw,b.yaw,k),pitch:blend(a.pitch,b.pitch,k)}
}
const front={yaw:0,pitch:0}
function focusRaw(s,p,ball){
 const {i}=p, t=s.time
 if(s.kick)return front
 const qb=s.players[0],pass=s.throw,flight=pass?t-pass.t:0
 if(i===0){
  if(s.phase==='carry'&&s.carrier===0)return front
  const scan={yaw:.46*sin(t*3.1)*ease(t/.45),pitch:-.19*ease(t/.12)*(1-ease((t-.16)/.2))}
  if(!s.target||(!pass&&!s.throwAt))return scan
  const look=aim(p,s.players[s.target])
  const downfield=flight>0?toward(look,aim(p,ball,ball.y),ease(flight/.28)):look
  return toward(scan,downfield,ease((t-s.throwAt+.18)/.21))
 }
 if(i<6){
  const check=toward(aim(p,qb),front,ease((t-.08)/.38))
  if(!pass||i!==s.target)return check
  const weight=ease(flight/.21)*(1-ease((flight-pass.duration+.06)/.32))
  // Retain a look over the shoulder through the catch, then face downfield.
  return toward(check,aim(p,ball,ball.y),weight)
 }
 if(i<15)return front
 const man=s.shell==='Man free'||s.shell==='Zero blitz'
 const assignment=s.shell==='Zero blitz'&&i===20?2:s.shell==='Zero blitz'&&i===21?5:i-14
 const base=man&&assignment<=5?aim(p,s.players[assignment]):aim(p,qb)
 if(pass)return toward(base,aim(p,ball,ball.y),ease((flight-.08)/.23))
 if(s.carrier>0)return toward(base,aim(p,s.players[s.carrier]),ease((t-s.catchTime)/.23))
 return base
}
export function focus(s,p,ball){
 const now=focusRaw(s,p,ball)
 // At contact finish tracking before tucking the head. The change starts at
 // the saved point of contact and stays continuous when scrubbing a wrap.
 return s.contact&&(p.i===s.carrier||p.i===s.tackler)
   ?toward(now,front,ease((s.time-s.contact.from)/.18)):now
}
