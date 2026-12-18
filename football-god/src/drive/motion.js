// Display poses are functions of one immutable simulation frame, so seeking,
// pausing and replaying at a different speed give the same joint locations.
import {linePose} from './battle.js'
import {focus} from './vision.js'
import {dropTime} from './kick.js'
const {hypot,cos,sin,abs}=Math
const clip=x=>Math.max(0,Math.min(1,x))
const smooth=t=>{const x=clip(t);return x*x*(3-2*x)}
const mix=(a,b,t)=>a+(b-a)*t

export function visualBall(s,out){
 const {x,y,z}=s.ball
 out.x=x;out.y=y;out.z=z
 if(s.kick)return out
 // Cock the ball behind the throwing ear, then accelerate over the shoulder
 // to the exact release point used by the ballistic flight.
 if(s.phase==='windup'){
   const t=clip(1-(s.throwAt-s.time)/.18),qb=s.players[0]
   const u=smooth(t/.61),v=clip((t-.61)/.39)**1.55
   out.x=qb.x+mix(mix(.32,-.22,u),.54,v)
   out.y=mix(mix(1.42,1.935,u),1.9,v)+.085*sin(v*Math.PI)
   out.z=qb.z+mix(mix(.12,.45,u),.28,v)
 }
 // The pass model targets the receiver's centre. Show a short reach in
 // front of the pads as he receives a chest-level throw. Keep missed
 // throws, interceptions and the official contact spot untouched.
 // The first wrap sample still carries the loose catch offset. Ease from
 // that grip into the contact pose without changing the simulated spot.
 const receiving=s.contact&&s.throw&&s.catchTime!=null&&s.contact.from-s.catchTime<.19
 const tuck=receiving?1-smooth((s.time-s.contact.from)/.095):0
 if(s.throw&&!s.verdict&&(s.phase==='flight'||s.phase==='carry'||tuck)){
   const p=s.players[s.target],{b,t,duration}=s.throw
   const dt=s.time-(t+duration)
   const early=Math.min(0,dt),late=Math.max(0,dt)
   const gather=smooth((early+.115)/.115)*(1-smooth(late/.19))
   if(gather>0||tuck){
     const u=cos(p.heading),v=sin(p.heading)
     const dx=b.x-p.x+p.vx*dt,dz=b.z-p.z+p.vz*dt
     const amount=gather*(1-smooth((hypot(dx,dz)-.32)/.64))
     const offsetX=.38*u+.17*v,offsetZ=-.38*v+.17*u
     if(dt<0){
       out.x+=amount*(offsetX-dx)
       out.z+=amount*(offsetZ-dz)
     }else if(tuck){
       out.x=mix(x,p.x+mix(.32,offsetX,amount),tuck)
       out.z=mix(z,p.z+mix(.24,offsetZ,amount),tuck)
       out.y=mix(y,mix(1.26,b.y,gather),tuck)
     }else{
       out.x=mix(x,p.x+offsetX,amount)
       out.z=mix(z,p.z+offsetZ,amount)
       out.y=mix(y,b.y,gather)
     }
   }
 }
 return out
}

export function movement(s,p,ball){
 const i=p.i,t=s.time,pace=hypot(p.vx,p.vz),ready=s.phase==='ready'
 const wrap=s.contact&&i===s.tackler,runner=s.contact&&s.carrier===i
 // A sideline or goal-line whistle ends the run without a tackle pose.
 const carrying=s.carrier===i&&(s.phase==='carry'||runner||(s.phase==='dead'&&s.catchTime!=null))
 const passing=!s.kick&&!carrying&&i===0&&s.carrier===0
 const blocking=!!s.kick&&!wrap&&i>=6&&i<15&&pace<4.2&&t<3.12
 const helping=s.assist?.i===i
 const join=helping?smooth((t-s.assist.from)/.225):0
 const state={t,pace,ready,stepper:p,gaze:focus(s,p,ball),stride:p.stride,wrap,passing,carrying,blocking,
   collapse:(wrap||runner)?s.collapse||0:0,lean:s.contact?.side||1,
   strike:s.kick&&i===0?t-s.kick.start:undefined,holder:s.kick&&s.kick.kind!=='Punt'&&i===5}
 if(s.kick){
   const {launch,start,kind,height}=s.kick
   const punt=kind==='Punt'
   if(i===0){
     state.strikeTarget={x:launch-p.x,z:-p.z,height,punt}
     if(punt){
       const drop=start-dropTime
       const open=smooth((t-drop)/.09)
       const grip=smooth((t-.36)/.24)*(1-smooth((t-drop-.09)/.15))
       state.receiving=grip
       state.gather=smooth((t-.63)/.09)*(1-smooth((t-drop)/.05))
       state.grip={left:grip,right:grip,x:Math.min(.62,ball.x-p.x)-.08*open,
         y:Math.max(ball.y,1.21)-.03,z:ball.z-p.z,halfSpan:.177+.135*open,overhand:0,tuck:0}
     }
   }else if(state.holder){
     // Turn sideways to the kicker. Catch with both hands, then leave
     // just the fingertips of the back hand on top until the strike.
     const set=smooth((t-.4)/.31)
     const grip=smooth((t-.15)/.23)*(1-smooth((t-start)/.18))
     state.placing=set*(1-smooth((t-start)/.4))
     state.receiving=grip
     state.gather=smooth((t-.4)/.11)*(1-set)
     const angle=set*Math.PI*.5,arc=sin(2*angle)**.67
     state.grip={left:grip,right:grip*(1-set),x:p.z-ball.z+.01-.02*set,
       y:(t<start?ball.y:height)+(.21+.047*arc)*sin(angle),
       halfSpan:(.147+.04*arc)*cos(angle)+.018*set,
       z:Math.min(.27,ball.x-p.x)*(1-set),overhand:0,tuck:0}
   }else if(i===8&&t<.12){
     const pull=state.snap=1-smooth(t/.12)
     state.grip={left:pull,right:pull,x:ball.x-p.x,y:ball.y,z:ball.z-p.z,overhand:0,tuck:0}
   }
   return state
 }
 if(!wrap&&!runner&&!helping&&(i>=6||s.perimeter&&i>=1&&i<=4))linePose(s,p,state)
 if(helping){
   // The assist comes from the free side, above the lead tackler's grip.
   const other=s.players[s.carrier],dx=other.x-p.x,dz=other.z-p.z
   const x=cos(p.heading)*dx-sin(p.heading)*dz,z=sin(p.heading)*dx+cos(p.heading)*dz
   const weight=join*smooth((x-.12)/.49),low=s.collapse||0
   state.post={weight,height:.79-low*.18,lean:.34+.42*low,roll:.13*s.assist.side,
     hand:{left:weight,right:weight,x:x-.15,y:1.26-.41*low,z,halfSpan:.22,wrap:true,overhand:0,tuck:0}}
   state.gaze={yaw:Math.atan2(-z,x)*.7,pitch:-.14}
   return state
 }
 if(carrying&&s.skill&&s.phase==='carry'){
   const u=clip((s.time-s.skill.from)/s.skill.duration)
   const drive=sin(Math.PI*u)
   const direction=s.skill.kind==='left'?-1:s.skill.kind==='right'?1:0
   state.push=drive*(direction?.64:1)
   state.plant=direction*drive*(1-.5*u)
 }
 if(wrap){
   const other=s.players[s.carrier],dx=other.x-p.x,dz=other.z-p.z
   const blend=smooth((t-s.contact.from)/.17)
   state.grip={left:blend,right:blend,
     x:cos(p.heading)*dx-sin(p.heading)*dz-.16,
     y:.9-.16*state.collapse,z:sin(p.heading)*dx+cos(p.heading)*dz,
     wrap:true,overhand:0,tuck:0}
   return state
 }
 const dx=ball.x-p.x,dz=ball.z-p.z,dist=hypot(dx,dz)
 const right=sin(p.heading)*dx+cos(p.heading)*dz
 const forward=cos(p.heading)*dx-sin(p.heading)*dz
 const until=s.throw?s.throw.t+s.throw.duration-t:Infinity
 const arrival=s.throw&&s.target===i?1-smooth(abs(until)/.265):0
 const handoff=(s.phase==='exchange'||s.phase==='fake')&&i===5
 const catchGrip=s.catchTime!=null&&s.carrier===i?1-smooth((t-s.catchTime)/.22):0
 const contest=i>=11&&s.throw&&(s.phase==='flight'||i===s.breakup||i===s.carrier)
 const playBall=contest?smooth((1.72-dist)/1.07)*smooth((3.05-ball.y)/.89):0
 const snap=i===8&&t<.12?1-smooth(t/.12):0
 const draw=passing&&s.phase==='windup'?smooth((t-s.throwAt+.18)/.11):0
 const follow=i===0&&s.throw?1-smooth((t-s.throw.t)/.235):0
 const hand=handoff?smooth((1.35-dist)/.65):0
 const gather=passing?(ready?0:smooth((t-.149)/.118)):0
 const both=Math.max(arrival,playBall,catchGrip,hand,gather*(1-draw))
 const left=both*(1-state.collapse)
 const grip=Math.max(both,snap,gather,carrying?1:0,follow)
 state.windup=draw+follow
 state.snap=snap
 state.follow=follow
 state.receiving=Math.max(arrival,playBall)
 state.gather=s.catchTime!=null&&i===s.carrier?smooth((t-s.catchTime)/.085):
   s.verdict?.turnover?1:0
 state.turn=state.receiving*Math.max(-1.04,Math.min(1.04,Math.atan2(-right,Math.max(1.7,forward))))
 if(grip>0){
   const f=1-follow
   state.grip={left,right:grip,
     x:follow?.54-.36*f:forward,
     y:follow?1.90-.81*f:ball.y,
     z:follow?.28-.66*f:right,
     overhand:Math.max(draw,follow),tuck:carrying?1-catchGrip:0}
 }
 return state
}
