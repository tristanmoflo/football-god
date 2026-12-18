// Plan the cuts once per completed replay. Every camera key is evaluated
// from game time, including on backward seeks. Never change live controls.
const limit=(n,a,b)=>Math.max(a,Math.min(b,n))
const blend=(a,b,u)=>a+(b-a)*u
const curve=x=>{const t=limit(x,0,1);return t*t*(3-2*t)}
const cache=new WeakMap()
const aims=[.24,.8,1.58,2.25,2.95,-.24,-.8,-1.58,-2.25,-2.95]
function sight(frames,begin,end,focus,dist){
 // Minimize bodies between the lens and subject, with extra weight at
 // the decisive moment. Favour the open sideline and avoid the back wall.
 let best=Infinity,angle=0
 for(const a of aims){
  const u=Math.cos(a),v=Math.sin(a)
  let score=Math.abs(u)*.06
  for(let i=frames.length-1;i>=0;i-=2){
   const f=frames[i]
   if(f.time>end)continue
   if(f.time<begin)break
   const target=f.players[focus]
   if(!target)continue
   const x=target.x+u*dist,z=target.z+v*dist
   if(x< -8||x>108||Math.abs(z)>30)score+=25
   for(const p of f.players){
    if(p===target)continue
    const dx=p.x-target.x,dz=p.z-target.z
    const depth=dx*u+dz*v
    if(depth<=0||depth>dist+.8)continue
    const side=Math.abs(dx*v-dz*u)
    const clearance=.86-.32*depth/dist
    if(side<clearance)score+=(clearance-side)*(1+curve((f.time-begin)/(end-begin||1)))
   }
  }
  if(score<best){best=score;angle=a}
 }
 return angle
}

function plan(frames){
 const last=frames.at(-1),th=last.throw
 const hit=last.contact?.from??last.time
 const air=th?Math.min(last.time,th.t+th.duration):null
 const pass=th?.t
 const arrive=th?Math.max(pass+.105,air-.29):last.catchTime
 const focus=last.carrier>=0?last.carrier:last.breakup||last.target||0
 const cut=last.kick?last.kick.start:th?pass+.075:last.catchTime??hit
 const arm=sight(frames,Math.max(0,cut-.58),cut,0,5.7)
 const run=sight(frames,Math.max(arrive||0,hit-.55),last.time,focus,6)
 const receive=th?sight(frames,Math.max(pass,air-.16),Math.min(last.time,air+.37),focus,6):run
 return {focus,arm,run,receive,hit,air,pass,cut,arrive}
}

export function broadcast(frames,s,aspect,eye,target){
 if(!cache.has(frames))cache.set(frames,plan(frames))
 const {focus,arm,run,receive,hit,air,pass,cut,arrive}=cache.get(frames)
 const t=s.time,narrow=limit(1.05/aspect,1,1.85)
 const ball=s.ball
 const location=(x,y,z,angle,distance,elevation,fov)=>{
   target.set(x,y,z)
   const range=distance*narrow
   const ax=x+Math.cos(angle)*range,az=z+Math.sin(angle)*range
   const camX=limit(ax,-9,109),camZ=limit(az,-31,31)
   const lift=Math.sqrt(Math.max(0,range*range-(camX-x)**2-(camZ-z)**2))
   eye.set(camX,elevation+lift+Math.max(0,narrow-1)*1.6,camZ)
   return fov
 }
 if(s.kick){
   const flight=limit((t-s.kick.start)/s.kick.duration,0,1)
   if(t<cut+.14)return location(s.kick.launch+.7,1,0,1.95,9.5-t,2.05,29)
   return location(ball.x,ball.y,ball.z,-2.72,10+flight*8,3+ball.y,29)
 }
 if(t<cut){
   const qb=s.players[0]
   const u=curve(t/Math.min(1.7,cut))
   const center=curve(t/.3)
   return location(blend(s.spot-2.6,qb.x+.28,center),1.1,qb.z,
     arm+.17*(u-1),blend(10,5.9,u),blend(3.2,1.5,u),blend(34,28,u))
 }
 if(pass!=null&&t<arrive){
   const u=curve((t-pass)/(air-pass))
   const {a,b}=s.throw
   const yaw=Math.atan2(b.z-a.z,b.x-a.x)
   return location(ball.x,ball.y,ball.z,yaw+1.94,.1+5.25+3*Math.sin(u*Math.PI),ball.y+1.2,24)
 }
 const player=s.players[focus]
 const finish=curve((t-hit+.28)/.84)
 const secured=curve((t-(air??arrive??cut)+.16)/.27)
 const close=pass!=null&&t<air+.46
 const angle=(close?receive:run)+.12*finish
 const x=blend(ball.x,player.x,secured),z=blend(ball.z,player.z,secured)
 const height=blend(ball.y,1.07-.43*(s.collapse||0),secured)
 return location(x,height,z,angle,blend(close?6.6:7.6,5.65,finish),2.46-.97*finish,29)
}
