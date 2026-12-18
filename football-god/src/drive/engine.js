import {edgeContact} from './perimeter.js'
import {findRoom} from './crease.js'
import {passSet,passLandmark} from './protection.js'
import {stepFeet} from './footwork.js'
import {trackPush} from './scuff.js'
import {tickKick} from './kick.js'
import {wrap,settle} from './contact.js'
import {shells,readField,isDefender} from './defense.js'
import {carryIntent} from './cuts.js'
export {skillMove} from './cuts.js'
// An original, fictional scrimmage. Units are yards and seconds.
// The only study inputs are the situation (spot, down and distance).
const clamp = (x,a,b) => Math.max(a,Math.min(x,b))
const dist = (a,b) => Math.hypot(a.x-b.x,a.z-b.z)
const sign = v => v < 0 ? -1 : 1
export const TICK=1/120
export const PRESSURE_YARDS=2.5
export const EDGE=80/3
export const names=['QB','X','Slot','TE','Z','Back']
import {normalize,routePoints} from './audible.js'
import {calls,lineup} from './playbook.js'
export {calls}
const jersey=[12,81,17,89,16,28,72,61,55,66,74,93,91,97,90,29,24,52,21,54,30,31]
const speed=[6.7,9.3,9,8.1,9.4,8.5,5,5,5,5,5,6.8,5.9,6.4,6.9,9,8.8,7.8,9.1,7.7,8.7,8.8]
// A replay branch rebuilt from the snap must use the recorded contact model.
export function makeSnap({spot=25,down=1,distance=10,concept=0,seed=1,defend=false,game=false,scheme=seed%4,defender=19,adjustment=null,classicWrap=false,legacyGaps=classicWrap,legacyEdge=legacyGaps}={}){
  const call=calls[concept]
  if(!isDefender(defender))defender=19
  const shell=shells[scheme]
  const deep=Math.min(13,100-spot+3)
  const offense=[...lineup(call),[-.6,-2.8],[-.5,-1.4],[-.25,0],[-.5,1.4],[-.6,2.8]]
  const defense=[[.7,-3.6],[.6,-1.6],[.6,1],[.7,3.55],[4,-15.6],[4,-7],[3,5],[5,16],[4,1.2],[deep,-8],[deep,8]]
  if(call.set){
    // Align underneath defenders with the shift. Preserve inside leverage
    // and stagger the point of the bunch to avoid stacking players.
    for(let i=1;i<=4;i++)defense[i+3][1]=offense[i][1]*.94
    if(call.set==='Bunch')defense[7][0]=6.4
    if(call.under){
      defense[5]=[3.5,5.75]
      // Show outside leverage toward the TE before either play is selected.
      if(shell==='Two deep'||shell==='Man free')defense[6]=[1.65,-7.2]
    }
  }
  if(shell==='Man free'){defense[4][0]=1.7;defense[7][0]=1.9;defense[9]=[deep,0];defense[10]=[5,-3]}
  if(shell==='Slot pressure'){
    const side=Math.sign(offense[2][1])
    defense[5]=[1,5*side];defense[9]=[6,9*side];defense[10]=[Math.max(4.5,deep),-3*side]
  }
  if(shell==='Cover 3'){
    defense[4]=[6,-15];defense[7]=[6,15];defense[5]=[4,-11]
    defense[6]=[4,5];defense[8]=[4,-3];defense[9]=[deep,0];defense[10]=[8,11]
  }
  if(shell==='Zero blitz'){
    const side=Math.sign(offense[2][1])
    defense[4][0]=1.7;defense[7][0]=call.set==='Bunch'?2.45:1.7
    defense[5]=[.95,5*side];defense[8]=[1.4,-.17]
    defense[9]=[4,offense[2][1]-.42*side];defense[10]=[4,offense[5][1]||-1.6]
  }
  const players=[...offense,...defense].map(([d,z],i)=>{
    const x=spot+(i<11?d:Math.min(d,107-spot))
    return {i,x,z,homeX:x,homeZ:z,vx:0,vz:0,heading:i>=11?Math.PI:0,stride:i*.94,number:jersey[i],top:speed[i],routeIndex:0}
  })
  const mod=defend?null:normalize(concept,adjustment)
  const paths=call.routes.map((_,i)=>{
    const route=routePoints(call,i+1,mod?.routes[i+1],spot)
    const start=players[i+1]
    let length=0
    const points=[{x:start.x,z:start.z,s:0}]
    for(const [d,z] of route){
      const p={x:Math.min(107,spot+d),z}
      const step=dist(p,points.at(-1))
      if (step<.05)continue
      length+=step
      points.push({...p,s:length})
    }
    return points
  })
  return {classicWrap,legacyGaps,legacyEdge,perimeter:!!call.run&&!legacyEdge,spot,down,distance:Math.min(distance,100-spot),concept,seed,shell,players,paths,adjustment:mod,passSet:passSet(players,shell,mod?.slide),
    defend,game,scheme,defender,startDefender:defender,burst:0,cooldown:0,chaser:-1,
    time:0,phase:'ready',ball:{x:spot,y:.14,z:0},carrier:0,throw:null,target:0,verdict:null,
    catchTime:null,drop:0,releaseInfo:null,active:0,step:0,skill:null}
}
export function snap(s){
  if(s.phase!=='ready')return false
  s.phase='snap'
  return true
}
export function throwTo(s,n){
  if(s.phase!=='read'||!Number.isInteger(n)||n<1||n>5)return false
  // Crossing the line during the windup cancels the pass and clears
  // target. A protection replay still needs the original throw input.
  s.commandTarget=n
  s.target=n
  s.phase='windup'
  s.throwAt=s.time+.18
  return true
}
export function nearest(s,n){
  const p=s.players[n]
  let best=Infinity, marker=null
  for(let i=11;i<22;i++){
    const d=dist(s.players[i],p)
    if(d<best){best=d;marker=i}
  }
  return {distance:best,marker}
}
function end(s,label,x,turnover=false){
  if(s.verdict)return
  const touch=x>=100&&!turnover
  const pickSix=x<=0&&turnover
  const safety=x<=0&&!turnover
  const outOfBounds=label==='Out of bounds'||(s.phase==='contact'&&Math.abs(s.players[s.carrier].z)>=EDGE)
  const to=clamp(x,0,100)
  const gain=to-s.spot
  if(label==='Sack'&&gain>=0)label='Scramble'
  const first=gain>=s.distance-1e-6&&!turnover&&!safety
  const downs=s.down===4&&!first&&!turnover&&!safety&&!touch
  const over=touch||turnover||downs||safety
  s.verdict={title:pickSix?'Interception touchdown':touch?'Touchdown':safety?'Safety':downs?'Turnover on downs':label,
    play:label,turnover,touch,safety,downs,first,over,outOfBounds,gain,spot:to,time:s.time,
    down:first?1:s.down+1,distance:first?Math.min(10,100-to):s.distance-gain}
  s.phase='dead'
}
function move(p,x,z,dt,pace=p.top,acceleration=15,face){
  const dx=x-p.x,dz=z-p.z,len=Math.hypot(dx,dz)
  const k=len>0?Math.min(pace/len,10):0
  const ax=dx*k-p.vx,az=dz*k-p.vz
  const mix=Math.min(1,acceleration*dt/(Math.hypot(ax,az)||1))
  p.vx+=ax*mix;p.vz+=az*mix
  const v=Math.hypot(p.vx,p.vz)
  p.x+=dt*p.vx;p.z+=dt*p.vz
  p.z=clamp(p.z,-EDGE-.05,EDGE+.05)
  p.x=clamp(p.x,-9.6,109.6)
  const wanted=face??(v>.58?Math.atan2(-p.vz,p.vx):p.heading)
  const angle=wanted-p.heading
  p.heading+=clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-dt*9,dt*9)
  stepFeet(p,dt)
}
function route(s,p,dt){
  const path=s.paths[p.i-1]
  const aim=path[Math.min(path.length-1,p.routeIndex+1)]
  if(dist(aim,p)<1.1&&p.routeIndex<path.length-2)p.routeIndex++
  const target=path[p.routeIndex+1]
  move(p,target.x,target.z,dt,p.top,p.i===5?17:19)
}
function predict(s,p,flight){
  const copy={...p}
  const steps=Math.ceil(flight*60)
  for(let i=0;i<steps;i++)route(s,copy,flight/steps)
  return copy
}
function release(s){
  const qb=s.players[0],receiver=s.players[s.target]
  const a={x:qb.x+.54,z:qb.z+.28,y:1.9}
  const velocity=25.8
  let flight=dist(a,receiver)/velocity,aim
  for(let i=0;i<5;i++){
    aim=predict(s,receiver,flight)
    flight=clamp(dist(a,aim)/velocity,.22,2.15)
  }
  const b={x:aim.x,y:1.43,z:aim.z}
  const pressure=nearest(s,0).distance
  const error=Math.max(0,PRESSURE_YARDS-pressure)*.95+Math.hypot(qb.vx,qb.vz)*.072
  const side=Math.sin(s.seed*16.36+s.target*2.7+s.time*3)
  // Longer throws demand a more precise lead. Retain the same timing
  // error when replaying the identical release for a different defense.
  const drift=Math.max(0,flight-.48)*1.13
  b.x+=Math.cos(s.seed*4.394+s.time*2.7)*drift
  b.z+=side*(error+.65*drift)
  // Target buttons always call a forward pass, including a checkdown
  // when the quarterback is moving upfield faster than his back.
  b.x=Math.max(a.x+.01,b.x-Math.abs(side)*error*.44)
  s.throw={a,b,t:s.time,duration:flight}
  s.releaseInfo={time:s.time,pressure,space:nearest(s,s.target).distance,
    target:s.target,windows:[1,2,3,4,5].map(i=>({i,space:nearest(s,i).distance,depth:s.players[i].x-s.spot}))}
  s.phase='flight';s.carrier=-1
}
function pass(s){
  const {a,b,t,duration}=s.throw
  const u=Math.min(1,(s.time-t)/duration)
  const ball=s.ball
  ball.x=a.x+(b.x-a.x)*u
  ball.z=a.z+(b.z-a.z)*u
  ball.y=a.y+(b.y-a.y)*u+5.364*duration*duration*u*(1-u)
  const p=s.players[s.target]
  if(Math.abs(ball.z)>EDGE||ball.x>110)return end(s,'Incomplete',s.spot)
  const gap=dist(p,ball)
  if(u>.22&&ball.y<2.2){
    for(let i=11;i<22;i++){
      const d=dist(s.players[i],ball)
      if(d<.58&&d+.1<gap){
        const defender=s.players[i]
        // A defender breaking across a throw can get a hand on it even
        // without squaring up to secure the ball.
        const facing=Math.cos(defender.heading)*(a.x-b.x)-Math.sin(defender.heading)*(a.z-b.z)
        const chance=Math.cos(3.21*s.seed+2.17*i+s.time*2.9)
        if(facing<0||chance<.34){
          s.breakup=i
          return end(s,'Broken up',s.spot)
        }
        s.carrier=i
        return end(s,'Intercepted',ball.x,true)
      }
    }
  }
  if(u<1)return
  const space=nearest(s,s.target).distance
  s.releaseInfo.atCatch=space
  if(gap>1.12||Math.abs(p.z)>=EDGE)return end(s,'Incomplete',s.spot)
  const contest=.77+.34*(1+Math.sin(s.seed*5.31+s.target*2.8+s.time*1.6))
  if(space<contest){s.breakup=nearest(s,s.target).marker;return end(s,'Broken up',s.spot)}
  s.carrier=s.target;s.active=s.target;s.phase='carry';s.catchTime=s.time
  if(ball.x>=100)end(s,'Complete',100)
}
function direct(s,p,dt,control){
  if(s.burst>s.time&&s.chaser===p.i){
    const aim=s.phase==='flight'?s.throw.b:s.players[s.carrier]
    const lead=s.phase==='flight'?0:Math.min(.5,dist(p,aim)/(p.top+3))
    return move(p,aim.x+(aim.vx||0)*lead,aim.z+(aim.vz||0)*lead,dt,p.top*1.08,23)
  }
  if(control.x||control.z){
    const x=clamp(p.x+control.x*4,-9,109),z=clamp(p.z+control.z*4,-EDGE+.25,EDGE-.25)
    return move(p,x,z,dt,p.top,18)
  }
  cover(s,p,dt)
}
function cover(s,p,dt){
  const i=p.i,all=s.players,carrier=all[s.carrier]||all[0]
  const call=calls[s.concept],rushing=call.run
  const zero=s.shell==='Zero blitz'
  const blitz=(s.shell==='Slot pressure'&&i===16)||(zero&&(i===16||i===19))
  // A defender already outside the wing can carry the flat through the
  // mesh. He keys the release and turns upfield if the receiver goes deep.
  if(call.under&&i===17&&p.homeZ<-6&&!call.run&&s.phase!=='carry'&&
    (s.phase!=='flight'||s.time-s.throw.t<=.16)){
    const tight=all[3]
    const press=tight.z<p.homeZ+2
    const width=press?tight.z+Math.min(-.4,tight.vz*.2):p.homeZ
    return move(p,tight.x+(press?.68:1.55),width,dt,p.top*1.04,18,Math.PI)
  }
  if(call.fake&&s.time<.88&&i>=16&&i<=19&&i!==18&&!blitz){
    const bite=(s.seed+i)%4===0?.12:1
    return move(p,p.homeX-1.6*bite,p.homeZ+(2.2-p.homeZ)*.28*bite,dt,4,12,Math.PI)
  }
  const releaseBlock=1.28+((s.seed*19+i*11)%10)*.087
  if(rushing&&call.lane===1&&i===18&&s.time<1.6+(s.seed%5)*.11){
    const outside=all[4]
    return move(p,outside.x+.82,outside.z-.52,dt,p.top,14,Math.PI)
  }
  if(rushing&&(i===16||i===17)&&!blitz&&s.time<1.32+(s.seed%5)*.11){
    const block=all[i===16?2:3]
    return move(p,block.x+.86,block.z,dt,p.top,14,Math.PI)
  }
  const engaged=rushing&&!blitz&&s.time<releaseBlock&&(i<=14||i===19)
  if(engaged){
    const blocker=call.lane===-1?all[i===19?9:[6,7,8,10][i-11]]:all[i===19?8:[6,7,9,10][i-11]]
    if(i===19&&call.lane===-1){
      // Stay on the second level and meet the puller in the alley.
      return move(p,s.spot+Math.max(1.7,4-s.time),Math.max(-5.3,-s.time*3.1),dt,5,14,Math.PI)
    }
    return move(p,blocker.x+.89,blocker.z+(i===19?.5:sign(blocker.z)*.18),dt,5,14,Math.PI)
  }
  const run=s.phase==='carry'
  const airborne=s.phase==='flight'
  const afterThrow=airborne&&s.time-s.throw.t>.16
  if(run){
    const lead=Math.min(1.48,dist(p,carrier)/(p.top+1.6))
    return move(p,carrier.x+carrier.vx*lead,carrier.z+carrier.vz*lead,dt,p.top*(i>=15?1.046:1),17)
  }
  if(i<15||blitz){
    if(s.passSet){
      const job=s.passSet.jobs.indexOf(i)
      if(job!==-1){
        const lineman=all[6+job],edge=job===0||job===4
        const cost=edge?.14:job===2?.06:0
        const shed=1.8+((s.seed*23+(i-11)*17)%9)*.145-cost
        const ahead=p.x>lineman.x-.21
        if(s.time<shed&&ahead){
          const offset=(job<2?-1:1)*(edge?.44:.21)
          return move(p,lineman.x+.77,lineman.z+offset,dt,blitz?6.7:5.4,blitz?17:12,Math.PI)
        }
      }
      return move(p,carrier.x,carrier.z,dt,p.top,17)
    }
    const rusher=blitz?0:i-11
    const win=blitz?1.18:1.8+((s.seed*23+rusher*17)%9)*.145
    const blocker=all[[6,7,9,10][rusher]]
    if(s.time<win&&!blitz){
      const wide=(rusher===0||rusher===3)
      return move(p,blocker.x+.68,blocker.z+(wide?sign(p.z)*.62:.1),dt,5.4,11,Math.PI)
    }
    return move(p,carrier.x,carrier.z,dt,p.top,17)
  }
  const safety=i>19&&!zero
  const assignment=zero&&i===20?2:zero&&i===21?5:i-14
  const zone=s.shell==='Split zone'||s.shell==='Two deep'
  if(afterThrow&&(safety||assignment===s.target||dist(p,s.throw.b)<11)){
    const aim=s.throw.b
    const left=s.throw.t+s.throw.duration-s.time
    const carry=left<.38&&all[s.target].vx>5&&p.x>aim.x&&p.x-aim.x<4
    return move(p,aim.x+(carry?.5:0),aim.z,dt,p.top,16)
  }
  if(s.shell==='Cover 3'){
    // Outside corners and the post safety protect three deep thirds.
    // The other safety rolls down. Zone defenders key the depth of routes
    // entering their area and carry a vertical until the ball is thrown.
    const deep=i===15||i===18||i===20
    const width=deep?(i===20?0:i===15?-16:16):({16:-15,19:-5,17:5,21:15})[i]
    const depth=deep?(i===20?14:12):Math.min(9,Math.max(4,s.distance-1))
    let threat=null,score=-Infinity
    for(let j=1;j<=5;j++){
      const receiver=all[j],reach=Math.abs(receiver.z-width)
      if(reach>(deep?11:8))continue
      const value=deep?receiver.x-reach*.55:-Math.abs(receiver.x-s.spot-depth)-reach*.82
      if(value>score){threat=receiver;score=value}
    }
    const stretch=deep&&threat&&threat.vx>3&&threat.x+4>s.spot+depth
    const goal=stretch?threat.x+4:!deep&&threat&&score>-5?threat.x+.9:s.spot+depth
    const shade=stretch?.95:deep?.34:.64
    return move(p,Math.min(108,goal),threat?width+(threat.z-width)*shade:width,dt,p.top,16,stretch?undefined:Math.PI)
  }
  if(safety){
    if(s.shell==='Slot pressure'&&i===20){
      const target=all[2]
      return move(p,Math.max(p.homeX-1,target.x+1.5),target.z+Math.sign(target.homeZ)*.7,dt,8.5,12)
    }
    let deep=all[1],best=-Infinity
    for(const v of all.slice(1,6)){
      const rank=v.x-Math.abs(p.homeZ-v.z)*.66
      if(rank>best){best=rank;deep=v}
    }
    const robber=s.shell==='Man free'&&i===21
    const vertical=deep.x>s.spot+5&&deep.vx>4.6&&!robber
    const depth=robber?5:12
    const goal=robber?s.spot+depth:Math.max(s.spot+depth,deep.x+(vertical?5.4:3))
    const shade=vertical?.88:.51
    return move(p,Math.min(108,goal),p.homeZ*(1-shade)+deep.z*shade,dt,vertical?p.top:6.8,14,vertical?undefined:Math.PI)
  }
  const target=all[assignment]
  if(zone){
    const depth=i===15||i===18?(s.shell==='Two deep'?6:11):5
    if((i===15||i===18)&&target.vx>3.5&&target.x+3.3>=s.spot+depth&&Math.abs(target.z-p.homeZ)<6){
      return move(p,Math.min(108,target.x+3.6),target.z,dt,p.top,18)
    }
    const x=Math.min(105,s.spot+depth)
    const close=Math.abs(target.z-p.homeZ)<5&&Math.abs(target.x-x)<4
    return move(p,close?target.x+1:x,close?target.z:p.homeZ,dt,p.top*.87,12,Math.PI)
  }
  const cushion=target.vx>5?3.5:target.x<s.spot+4?1.6:.6
  return move(p,target.x+cushion,target.z+Math.sin(i)*.6,dt,p.top,16,target.x<p.x-1.6?Math.PI:undefined)
}
function offense(s,p,dt,control){
  const call=calls[s.concept],t=s.time
  if(p.i>=6){
    if(s.passSet){
      const [x,z]=passLandmark(s,p)
      return move(p,x,z,dt,4.9,17,0)
    }
    const local=p.i-8, block=calls[s.concept].run
    if(call.lane===1){
      // Zone step toward the playside, then climb vertically.
      return move(p,s.spot+Math.min(5,t*1.72),local*1.56+Math.min(4.5,t*3.1),dt,5.25,15,0)
    }
    if(call.lane===-1){
      if(p.i===9){
        // The guard clears the backs of his linemen before turning upfield.
        const x=t<.74?-1.8:t<1.17?-1.25:Math.min(5.2,(t-1.17)*4.45)
        return move(p,s.spot+x,t<.22?.8:t<1.03?-4.1:-4.6,dt,5.9,17)
      }
      return move(p,s.spot+Math.min(4.5,t*2),local*1.67+(local===-2?-1.9:1.04),dt,4.7,14,0)
    }
    if(call.fake&&t<1.25)return move(p,s.spot-.75,local*1.64+(p.i===8?0:.66),dt,4,12,0)
    const depth=block?Math.min(4.5,s.time*1.95)+(local===0?1:0):-Math.min(2.4,.45+s.time*.9)
    return move(p,s.spot+depth,local*(block?1.55:1.76)+(block?(local<0?-.75:1.36):0),dt,4,12,0)
  }
  if(s.phase==='carry'&&s.carrier===p.i){
    const {x,z,pace,acceleration}=carryIntent(s,p,control,call)
    return move(p,x,z,dt,pace,acceleration)
  }
  if(p.i===0){
    const x=control.x||0,z=control.z||0
    if(!s.classicWrap&&!s.legacyGaps&&s.phase==='carry'&&call.run&&s.carrier===5){
      // Clear the exchange and carry the boot action away from the back.
      // Let the quarterback turn back to watch the play once he is clear.
      const elapsed=t-s.catchTime
      const length=call.lane===-1?3.5:5.5
      if(elapsed<1.38)return move(p,s.spot-5.8,-length,dt,4.7,18)
    }
    if(s.phase==='carry'||s.phase==='flight')return move(p,p.x,p.z,dt,0,25,0)
    // The under-center pair shares the snap, pivot and mesh. Continue
    // left only after the back has cleared the quarterback's hands.
    if(call.under&&(call.run||t<.67))return move(p,s.spot-3.52,-.04,dt,4.65,17,-1.34)
    if(call.lane===1)return move(p,s.spot-4.24,-.04,dt,3,12,.92)
    if(call.lane===-1||call.fake&&t<.67)return move(p,s.spot-4.45,.14,dt,3,12,-.56)
    if(call.run)return move(p,s.spot-4.52,.04,dt,3,12,-.92)
    if(call.fake&&!(x||z))return move(p,s.spot-5.8,-7,dt,5.6,15,0)
    if(x||z)return move(p,p.x+x*4,p.z+z*4,dt,5.9,15,0)
    return move(p,Math.min(s.spot-6.65,p.x),p.z,dt,3.1,13,0)
  }
  if(p.i===5&&s.phase!=='carry'){
    if(call.under&&(t<.67||call.run))return move(p,s.spot-3.71,.85,dt,7.15,21,0)
    if(call.fake&&t<.67||call.lane===-1)return move(p,s.spot-4.68,.78,dt,6.65,21,0)
    if(call.lane===1)return move(p,s.spot-5.13,-.14,dt,5,20,0)
  }
  if(call.run&&p.i===5&&s.phase!=='carry'){
    return move(p,s.spot-5,1.05,dt,5,20,0)
  }
  // Let the point clear before the inside release from bunch.
  if(p.i===2&&call.set==='Bunch'&&t<.14)return
  route(s,p,dt)
}
export function tick(s,control={}){
  if(s.phase==='ready'||s.verdict)return
  const dt=TICK
  s.time=++s.step*dt
  if(s.kick)return tickKick(s,dt)
  if(s.phase==='contact'){
    if(settle(s,dt,EDGE))end(s,s.contact.label,s.progress)
    return
  }
  if(s.phase==='fake'&&s.time>=.8)s.phase='read'
  if(s.defend&&s.phase==='read'&&s.step%8===0){
    const target=readField(s)
    if(target)throwTo(s,target)
  }
  const input=s.defend?{}:control
  for(let i=0;i<11;i++)offense(s,s.players[i],dt,input)
  for(let i=11;i<22;i++){
    if(s.defend&&i===s.defender)direct(s,s.players[i],dt,control)
    else cover(s,s.players[i],dt)
  }
  // Converging defenders have to go around teammates. A glancing
  // collision keeps the tangential velocity of each player.
  for(let i=11;i<21;i++)for(let j=i+1;j<22;j++){
    const a=s.players[i],b=s.players[j],dx=b.x-a.x,dz=b.z-a.z
    const square=dx*dx+dz*dz
    if(square>=.72*.72)continue
    const d=Math.sqrt(square),nx=d?dx/d:0,nz=d?dz/d:1
    const shift=(.72-d)/2
    const impulse=Math.min(0,(b.vx-a.vx)*nx+(b.vz-a.vz)*nz)*.5
    a.x=clamp(a.x-nx*shift,-9.6,109.6);a.z=clamp(a.z-nz*shift,-EDGE,EDGE)
    b.x=clamp(b.x+nx*shift,-9.6,109.6);b.z=clamp(b.z+nz*shift,-EDGE,EDGE)
    a.vx+=impulse*nx;a.vz+=impulse*nz;b.vx-=impulse*nx;b.vz-=impulse*nz
  }
  // Resolve overlapping blocks along the contact normal without moving the ball carrier.
  for(let i=6;i<11;i++)for(let j=11;j<22;j++){
    const a=s.players[i],b=s.players[j],d=dist(a,b)
    if(d>=.87||d<1e-5)continue
    const nx=(b.x-a.x)/d,nz=(b.z-a.z)/d
    const weight=s.time<1.65?.73:.45
    a.x-=nx*(.87-d)*(1-weight);a.z-=nz*(.87-d)*(1-weight)
    b.x+=nx*(.87-d)*weight;b.z+=nz*(.87-d)*weight
    const impulse=Math.min(0,(b.vx-a.vx)*nx+(b.vz-a.vz)*nz)
    a.vx+=impulse*nx*(1-weight);a.vz+=impulse*nz*(1-weight)
    b.vx-=impulse*nx*weight;b.vz-=impulse*nz*weight
  }
  if(s.perimeter&&!s.classicWrap)edgeContact(s,EDGE)
  if(!s.classicWrap&&!s.legacyGaps&&s.phase==='carry'&&s.carrier===5&&calls[s.concept].run)findRoom(s,dt)
  const qb=s.players[0],ball=s.ball
  if(s.phase==='snap'){
    const u=Math.min(1,s.time/(calls[s.concept].under?.14:.28))
    ball.x=s.spot+(qb.x-s.spot+.28)*u;ball.z=qb.z*u;ball.y=.2+u*1.14
    if(u>=1)s.phase=calls[s.concept].run?'exchange':calls[s.concept].fake?'fake':'read'
  }
  if(s.phase==='exchange'&&s.time>=(calls[s.concept].under||calls[s.concept].lane===-1?.63:.55)){
    s.phase='carry';s.active=s.carrier=5;s.catchTime=s.time
  }
  if(s.phase==='read'&&qb.x>=s.spot){
    s.phase='carry';s.catchTime=s.time
  }
  if(s.phase==='windup'&&s.time>=s.throwAt){
    if(qb.x>s.spot){s.phase='carry';s.target=0;s.catchTime=s.time}
    else release(s)
  }
  if(s.phase==='flight')pass(s)
  if(s.verdict)return
  if(s.phase!=='flight'&&s.phase!=='snap'){
    const runner=s.players[s.carrier]
    const carry=s.phase==='carry'
    const reaching=s.phase==='windup'?(s.throwAt-s.time)/.18:1
    ball.x=runner.x+.32;ball.z=runner.z+(carry?.24:.12)
    ball.y=carry?1.26:1.42+.5*(1-reaching)
    if(s.phase==='exchange'||s.phase==='fake'){
      const handoff=calls[s.concept].under||calls[s.concept].lane===-1||s.phase==='fake'?.63:.55
      const u=clamp(1-Math.abs(s.time-handoff)/.19,0,1)
      const reach=s.phase==='fake'?.46*u:u
      ball.x+=reach*(s.players[5].x+.32-ball.x)
      ball.z+=reach*(s.players[5].z+.24-ball.z)
      ball.y-=reach*.16
    }
    if(ball.x>=100)return end(s,s.throw&&s.catchTime===s.time?'Complete':'Touchdown',100)
    if(Math.abs(runner.z)>=EDGE)return end(s,'Out of bounds',ball.x)
    const near=nearest(s,runner.i)
    if(near.distance<(carry?1.08:.89)&&s.time>.48){
      return wrap(s,runner,s.players[near.marker],carry?s.throw?'Complete':s.carrier?'Run':'Scramble':'Sack')
    }
    if(!carry&&s.time>5.5)return end(s,'Throw clock expired',ball.x)
    if(carry&&s.time>17)return end(s,'Whistle',ball.x)
    if(carry&&s.carrier===5&&calls[s.concept].run)trackPush(s)
  }
}

// Routes and throw trajectories never change after construction. Copy all mutable
// state, including catch metrics, so rewinding cannot leak a later result.
// Preserve changes of possession, first contact, kicks and releases on their
// simulation tick, even when they fall between regular 30 Hz samples.
export function recordMoment(s,base=0){
  return (s.step-base)%4===0||!!s.verdict||s.throw?.t===s.time||
    s.catchTime===s.time||s.contact?.from===s.time||
    (!!s.kick&&s.time>=s.kick.start&&(s.step-1)*TICK<s.kick.start)
}

export function capture(s){
  const r=s.releaseInfo
  return {...s,players:s.players.map(p=>({...p})),ball:{...s.ball},
    releaseInfo:r&&{...r,windows:r.windows.map(w=>({...w}))}}
}

// Preserve the 120 Hz instant of release, even between two recorded frames.
// Every target gets the same defensive positions and unsteered running policy.
export function compareThrows(atRelease){
  if(!atRelease?.throw||atRelease.phase!=='flight'||atRelease.time!==atRelease.throw.t)return []
  return [1,2,3,4,5].map(i=>{
    const alt=capture(atRelease)
    alt.target=i
    release(alt)
    pass(alt)
    const frames=[capture(alt)]
    while(!alt.verdict){
      tick(alt)
      if(recordMoment(alt,atRelease.step))frames.push(capture(alt))
    }
    return {i,frames,verdict:alt.verdict,space:alt.releaseInfo.space,flight:alt.throw.duration}
  })
}

// Resolve direction on the simulation tick. A held drag must transition from
// pocket movement to a forward-running cut even without another pointer event.
export function steering(s,x,z,touch){
  const carry=s.phase==='carry'
  if(x||z)return {x:x||(carry?.75:0),z}
  if(!carry||touch.x===undefined)return touch
  return {x:Math.max(.75,touch.x),z:touch.z}
}

// Compare all coverages against the identical offensive concept. The CPU
// re-reads the new coverage. Each trial has all 11 defenders on assignment.
export function compareCoverages(s){
  if(!s.defend||!s.verdict)return []
  return shells.map((name,scheme)=>{
    const alt=makeSnap({...s,defender:s.startDefender,scheme})
    if('tryPlay' in s)alt.tryPlay=s.tryPlay
    snap(alt)
    const frames=[capture(alt)]
    while(!alt.verdict){
      tick(alt)
      if(recordMoment(alt))frames.push(capture(alt))
    }
    return {i:scheme,name,frames,verdict:alt.verdict,read:alt.releaseInfo?.target}
  })
}
