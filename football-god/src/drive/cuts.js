// One offensive move per snap. Frames share this event safely when rewound.
export function skillMove(s,kind){
  if(s.phase!=='carry'||s.skill||s.defend||s.kick||s.verdict||s.contact)return false
  if(!Number.isInteger(s.carrier)||s.carrier<0||s.carrier>5)return false
  if(kind!=='left'&&kind!=='right'&&kind!=='burst')return false
  s.skill=Object.freeze({kind,from:s.time,duration:kind==='burst'?.75:.55})
  return true
}

function smooth(t){
  const u=Math.max(0,Math.min(1,t))
  return u*u*(3-2*u)
}

// Keep aiming for the designed lane until the runner takes over, then resume
// it on release. The move only changes the target, never position or momentum.
export function carryIntent(s,p,control,call){
  const stickX=Number.isFinite(control.x)?control.x:undefined
  const stickZ=Number.isFinite(control.z)?control.z:0
  const caught=s.time-s.catchTime
  let x,z,pace,acceleration
  if(p.i===5&&call.lane&&!stickX&&!stickZ&&s.time<2.8){
    x=Math.max(call.lane===1?s.spot+2.9:s.spot+.6,p.x+2.5)
    z=call.lane===1?9.8:-3.12
    pace=p.top*.94
    acceleration=18
  }else{
    const dz=stickZ||(p.i===5&&s.time<1.04&&call.run&&!call.lane?-.15:0)
    const dx=stickX??(caught<.45?.7:1)
    x=p.x+Math.max(-.7,Math.min(1,dx))*8
    z=p.z+Math.max(-1,Math.min(1,dz))*8
    pace=s.throw&&caught<.28?4.7:p.top*.935
    acceleration=17
  }
  const skill=s.skill
  if(skill){
    const t=s.time-skill.from
    if(t>=0&&t<skill.duration){
      if(skill.kind==='burst'){
        // Build speed along the current heading command, including a sweep.
        const push=smooth(t/.12)*smooth((skill.duration-t)/.18)
        pace*=1+.13*push
        acceleration+=5*push
      }else{
        // Facing +x, a runner's left is -z. Sink into the plant, drive off
        // the outside foot, then blend back into the live steering input.
        const plant=smooth(t/.10)
        const exit=smooth((t-.32)/(skill.duration-.32))
        const cut=(.45+.4*plant)*(1-exit)
        const d=Math.hypot(x-p.x,z-p.z)||1
        const side=skill.kind==='left'?-1:1
        x=p.x+8*((x-p.x)/d*(1-cut)+.58*cut)
        z=p.z+8*((z-p.z)/d*(1-cut)+side*.82*cut)
        pace*=1-.20*plant*(1-smooth((t-.10)/.22))
        acceleration+=5*(1-exit)
      }
    }
  }
  return {x,z,pace,acceleration}
}
