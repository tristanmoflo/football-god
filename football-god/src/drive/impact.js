// Pick a continuous view of the two bodies for this replay. A cached plan
// depends on the recorded finish, so scrubbing never feeds back into the lens.
const {hypot,abs,min,max,sin,cos,PI}=Math
const clip=t=>min(1,max(0,t))
const smooth=t=>clip(t)**2*(3-2*clip(t))
const plans=new WeakMap()
const ends=[.34,.57,.84,1.08]
function cost(f,c,d,slope){
 const p=f.players[f.carrier],q=f.players[f.tackler]
 const x=(p.x+q.x)/2,z=(p.z+q.z)/2
 const dx=q.x-p.x,dz=q.z-p.z,span=hypot(dx,dz)||.01
 const edge=min(c>0?109-x:x+9,d>0?29-z:29+z)
 let risk=abs(dx*c+dz*d)/span*.19
 // The projected gap between the pair should leave room for their pads.
 risk+=max(0,.69-abs(dx*d-dz*c)/span)*3
 const range=4.25/hypot(1,slope)
 if(x+range*c>109||x+range*c< -9||abs(z+range*d)>29)risk+=4
 if(edge<0)risk+=.05
 for(const player of f.players){
  if(player===p||player===q)continue
  const forward=(player.x-x)*c+(player.z-z)*d
  if(forward<-.55||forward>range+.61)continue
  for(const a of [p,q]){
   const u=player.x-a.x,v=player.z-a.z
   const depth=u*c+v*d
   if(depth<=0)continue
   const across=abs(u*d-v*c+(depth/range)*((a.x-x)*d-(a.z-z)*c))
   if(across>.79)continue
   const above=(1.15-.43*(f.collapse||0))+depth*slope
   risk+=clip((.79-across)/.38)*clip((2.19-above)/.57)*(1.4+clip((.38-across)/.24))
  }
 }
 return risk
}
export function impactPlan(frames){
 const last=frames?.at(-1)
 if(!last?.contact||last.tackler==null||last.carrier<0)return null
 if(plans.has(last))return plans.get(last)
 const contact=last.contact,angle=-contact.angle+PI/2
 const samples=frames.filter(f=>f.contact&&f.carrier===last.carrier)
 const middle=samples[Math.floor(samples.length*.55)]||last
 const first=samples[0]||last
 const stops=[first,middle,last]
 let best=Infinity,plan
 for(const h of ends)for(const side of [0,PI])for(const offset of [0,.28,-.28,.57,-.57,.82,-.82]){
  const a=angle+side+offset,c=cos(a),d=sin(a)
  let score=(h-.34)*.57+abs(offset)*.12
  for(const f of stops)score+=cost(f,c,d,h)
  if(score<best){
   best=score
   plan={c,d,h,runner:last.carrier,tackler:last.tackler,from:contact.from}
  }
 }
 plans.set(last,plan)
 return plan
}
export function impactCamera(s,plan,aspect,eye,target,angle=0){
 const runner=s.players[plan.runner],tackler=s.players[plan.tackler]
 const dx=tackler.x-runner.x,dz=tackler.z-runner.z
 const span=hypot(dx,dz)
 const approach=smooth((s.time-plan.from+1.12)/.98)
 const focus=.46*approach
 const down=s.collapse||0
 // Ease from a tracking shot to a two-shot and crane down with the hips.
 target.set(runner.x+dx*focus,1.035-.35*down,runner.z+dz*focus)
 const c=angle===1?-plan.c:plan.c,d=angle===1?-plan.d:plan.d
 const h=angle===2?3.5:plan.h
 const fov=35
 const padding=angle===2?.75:0
 const width=1.44+min(6,span)*approach
 const height=2.86-.43*down+padding+.45*h/hypot(1,h)
 const range=(max(height,width/max(.22,aspect))+.6*(1-approach))*.5/Math.tan(fov*PI/360)+.55
 const r=range/hypot(1,h)
 eye.set(target.x+c*r,target.y+r*h,target.z+d*r)
 // A reverse angle can put the operator beyond the sideline. Raise the
 // camera along the arc so the pair stays framed from the same distance.
 if(eye.x< -9||eye.x>109||abs(eye.z)>29){
  eye.x=max(-9,min(109,eye.x));eye.z=max(-29,min(29,eye.z))
  eye.y=target.y+Math.sqrt(max(.1,range*range-(eye.x-target.x)**2-(eye.z-target.z)**2))
 }
 return fov
}
export function impactStats(frames){
 const plan=impactPlan(frames)
 if(!plan)return null
 const last=frames.at(-1),start=frames.findIndex(f=>f.contact)
 const spot=last.verdict?.spot??last.progress??last.ball.x
 const {x,closing,from}=last.contact
 const line=last.spot+last.distance
 const best=frames.findIndex((f,i)=>i>=start&&(f.progress??f.ball.x)>=spot-1e-6)
 const cross=frames.findIndex((f,i)=>i>=start&&(f.progress??f.ball.x)>=line)
 return {...plan,start,best:best<0?frames.length-1:best,cross,line,spot,closing,first:x,
  yards:spot-x,duration:last.time-from,runnerNumber:last.players[plan.runner].number,
  tacklerNumber:last.players[plan.tackler].number}
}
