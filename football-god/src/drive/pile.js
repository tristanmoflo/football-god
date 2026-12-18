// Fixed 120 Hz contact constraints. The lead pair owns the ball spot. A
// second defender can join only from an open side before the knee is down.
const {hypot,min,max,cos,sin,atan2,PI}=Math
const mass=p=>p.i>=6&&p.i<=14?129:p.i===3?112:p.i===5||p.i===19?105:94
const clip=(v,a,b)=>min(b,max(a,v))
function face(p,yaw,dt){
 const diff=yaw-p.heading
 p.heading+=clip(atan2(sin(diff),cos(diff)),-dt*6,dt*6)
}
function push(p,x,z,edge){
 p.x=clip(p.x+x,-9.6,109.6)
 p.z=clip(p.z+z,-edge-.05,edge+.05)
}
// Correct gradually at first contact. Exchange only inward velocity,
// allowing a shoulder to glance along the tackle instead of stopping dead.
function collision(a,b,r,edge,locked,dt){
 const x=b.x-a.x,z=b.z-a.z
 if(x*x+z*z>=r*r)return
 const d=hypot(x,z),nx=d?x/d:0,nz=d?z/d:1
 const share=locked?0:mass(b)/(mass(a)+mass(b))
 const amt=min(r-d,dt*4.6)
 if(!locked)push(a,-nx*amt*share,-nz*amt*share,edge)
 push(b,nx*amt*(1-share),nz*amt*(1-share),edge)
 const impact=min(0,(b.vx-a.vx)*nx+(b.vz-a.vz)*nz)
 if(!locked){a.vx+=impact*nx*share;a.vz+=impact*nz*share}
 b.vx-=impact*nx*(1-share);b.vz-=impact*nz*(1-share)
}
function support(s,r,q){
 let nearest=null,best=Infinity
 for(let i=11;i<22;i++){
  const p=s.players[i]
  if(p===q)continue
  const dx=p.x-r.x,dz=p.z-r.z,d=hypot(dx,dz)
  if(d>1.17||d<.65||d>=best)continue
  const closing=((r.vx-p.vx)*dx+(r.vz-p.vz)*dz)/d
  const front=(sin(p.heading)*dz-cos(p.heading)*dx)/d
  // Exclude a screened path, a player already stopped, or an approach
  // through the lead tackler's back.
  if(closing<.95||front<.35||hypot(p.vx,p.vz)<1.6)continue
  if(dx*(q.x-r.x)+dz*(q.z-r.z)>.17*d)continue
  if(s.players.some(o=>o!==r&&o!==p&&hypot(o.x-r.x-dx*.5,o.z-r.z-dz*.5)<.51))continue
  nearest=p;best=d
 }
 if(!nearest)return
 const p=nearest,dx=p.x-r.x,dz=p.z-r.z
 const closing=((r.vx-p.vx)*dx+(r.vz-p.vz)*dz)/best
 const normal=closing*mass(p)/(mass(r)+mass(q)+mass(p))
 const vx=normal*dx/best,vz=normal*dz/best
 r.vx-=vx;r.vz-=vz;q.vx-=vx;q.vz-=vz
 p.vx+=dx/best*(closing-normal);p.vz+=dz/best*(closing-normal)
 const angle=atan2(-dz,dx)
 s.assist={from:s.time,i:p.i,closing,angle,side:sin(angle-r.heading)>=0?1:-1}
}
export function finishContact(s,r,q,dt,edge,u){
 if(!s.assist&&u<.55)support(s,r,q)
 const other=s.assist&&s.players[s.assist.i]
 if(other){
  const {from,angle,side}=s.assist
  const blend=min(1,(s.time-from)/.24)
  const length=.99+.06*blend
  const x=r.x+cos(angle)*length-other.x,z=r.z-sin(angle)*length-other.z
  const adjust=min(dt*12,dt*3.4/(hypot(x,z)||1))
  push(other,x*adjust,z*adjust,edge)
  face(other,angle+PI-side*.43,dt)
 }
 // Resolve the small moving cluster, not every player on the field.
 const near=[]
 for(const p of s.players){
  if(p===r||p===q||p===other)continue
  if((p.x-r.x)**2+(p.z-r.z)**2<=9)near.push(p)
 }
 for(let i=0;i<near.length;i++){
  const p=near[i]
  for(let j=0;j<i;j++)collision(near[j],p,.774,edge,false,dt)
  if(other)collision(other,p,.89,edge,true,dt)
  collision(q,p,.9,edge,true,dt)
  collision(r,p,.995,edge,true,dt)
 }
}
