// Special teams share Drive's 120 Hz clock. Distances are in yards, with
// the same 10 ft crossbar and 18 ft 6 in uprights used by the stadium.
import {stepFeet} from './footwork.js'
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const ease=t=>clamp(t,0,1)**2*(3-2*clamp(t,0,1))
const gravity=10.728
// The punter lets the ball drop under gravity over his right foot. Both
// hands stay on the snap until the drop begins, one quarter second out.
export const dropTime=.25
const approach=(time,start,punt)=>ease((time-(punt?.65:.38))/(start-(punt?.65:.38)))
const hipX=(home,launch,u,punt)=>home+(launch-(punt?.81:.47)-home)*u
export function prepareKick(s,kind,aim,power){
  const punt=kind==='Punt'
  const launch=Math.max(-8.8,s.spot-(punt?12:7))
  const wind=1.6*Math.sin(s.seed*1.737)
  const dist=110-launch
  const height=punt?.88:.16
  const skew=Math.sin(s.seed*21.253)
  const longAttempt=s.defend&&kind==='FG'&&dist>56
  const force=power??(punt?90:longAttempt?100:96)
  const v=(punt?25.45:27.5)*(.57+.0043*force)+.58*Math.cos(s.seed*5.31)
  const angle=(punt?57:37)*Math.PI/180
  const vx=v*Math.cos(angle),vy=v*Math.sin(angle)
  const air=(vy+Math.sqrt(vy*vy+2*gravity*height))/gravity
  const direction=aim??(s.defend?-(dist>0?.5*wind*dist/(vx*vx):0)*180/Math.PI+skew*3.1:0)
  const vz=Math.tan((direction+.43*skew)*Math.PI/180)*vx
  const crossing=dist/vx
  const above=height+vy*crossing-.5*gravity*crossing*crossing
  const side=vz*crossing+.5*wind*crossing*crossing
  const good=!punt&&above>=10/3&&Math.abs(side)<37/12
  const landing=launch+vx*air
  const duration=punt?Math.min(air,(100-launch)/vx):Math.min(air,crossing)
  const receiving=punt?(landing>=100?20:clamp(100-landing,1,99)):(good?30:Math.max(20,100-launch))
  // Align boot contact to the first fixed tick at or after 1.64 / 1.32 s.
  const start=(punt?197:159)*(1/120)
  s.kick={kind,launch,wind,aim:direction,power:force,start,vx,vy,vz,height,duration,good,
    receiving,net:100-receiving-s.spot,
    result:punt?(landing>=100?'Touchback':'Fair catch'):good?(kind==='PAT'?'Extra point':'Field goal'):
      above<10/3?'Short':side<0?'Wide left':'Wide right'}
  const front=[-4,-3,-2,-1,0,1,2,3,4]
  for(const p of s.players){
    const i=p.i
    if(i===0){p.x=punt?Math.max(-9.65,launch-1.72):launch-2.7;p.z=punt?-.18:-1.22}
    else if(i===5){
      p.x=punt?s.spot-3.1:launch;p.z=punt?2.45:.66
      if(!punt)p.heading=Math.PI*.5
    }
    else if(i<11){
      const offset=front[[1,2,6,7,8,9,10,3,4].indexOf(i)]
      p.x=s.spot-.44-.048*offset*offset;p.z=punt&&Math.abs(offset)===4?offset*4:offset*1.04
    }else if(punt&&i===21){
      p.x=Math.min(98,landing);p.z=clamp(vz*duration+.5*wind*duration**2,-25,25)
    }else{
      p.x=s.spot+(i<=18?.75:3.88)
      p.z=i<=18?(i-14.5)*1.12:(i-20)*5.45
    }
    p.homeX=p.x;p.homeZ=p.z
  }
  return s
}
export function tickKick(s,dt){
  const {start,kind,launch,vx,vy,vz,height,wind,duration,good,result,receiving}=s.kick
  const punt=kind==='Punt',b=s.ball
  const t=clamp(s.time-start,0,duration)
  const progress=approach(s.time,start,punt)
  for(const p of s.players){
    const i=p.i
    const priorX=p.x,priorZ=p.z
    if(i===0){
      p.x=hipX(p.homeX,launch,progress,punt)
      p.z=p.homeZ*(1-progress)-.18*progress
    }else if(punt&&i===21){
      p.x=p.homeX
    }else if(punt&&i<11&&i!==5&&t>.1){
      // Start the sprint at the end of the blocking step even when the
      // transition falls between ticks. Reusing homeX jolts the unit back.
      const release=p.homeX+.14*(1-Math.exp(-3*(start+.1)))
      p.x=release+Math.min(Math.max(0,99-release),(t-.1)*p.top)
    }else if(!punt&&i===5){
      p.heading=Math.PI*.5
    }else{
      const k=1-Math.exp(-s.time*3)
      p.x=p.homeX+k*(i<11?.14:i<=18?-.28:-1.55)
    }
    p.vx=(p.x-priorX)/dt;p.vz=(p.z-priorZ)/dt
    stepFeet(p,dt)
  }
  if(s.time<start){
    const u=Math.min(1,s.time/(punt?.63:.4))
    if(punt){
      const drop=clamp(s.time-start+dropTime,0,dropTime)
      const player=s.players[0]
      const reach=drop>0?hipX(player.homeX,launch,approach(start-dropTime,start,true),true):player.x
      const hand=reach+.53
      b.x=s.spot+(hand-s.spot)*u+(launch-hand)*drop/dropTime
      b.y=.14+(height+.5*gravity*dropTime**2-.14)*u-.5*gravity*drop**2
    }else{
      // Receive the snap above the turf, then set the lower tip down.
      b.x=s.spot+(launch-s.spot)*u
      b.y=.14+.67*u-.65*ease((s.time-.4)/.31)
    }
    b.z=0
    return
  }
  s.phase='kick'
  b.x=launch+vx*t;b.y=Math.max(.08,height+vy*t-.5*gravity*t*t);b.z=vz*t+.5*wind*t*t
  if(t<duration)return
  s.phase='dead'
  s.verdict={title:result,play:kind,over:true,time:s.time,spot:100-receiving,
     gain:0,turnover:false,downs:false,safety:false,touch:false,first:false}
}
