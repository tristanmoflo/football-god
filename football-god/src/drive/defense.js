// Player indices 11–21 are on defense. Distances are in yards.
import {calls,selectConcept} from './playbook.js'
export const shells=['Split zone','Man free','Two deep','Slot pressure','Cover 3','Zero blitz']
export const shellNotes=[
  'Corners sink to the deep outside. Protect the middle underneath and close on the catch.',
  'One deep safety. Trail your receiver without giving up the inside release.',
  'Two high safeties. Protect the flats underneath and drive on short throws.',
  'The slot defender joins the rush. Cover the quick throw before help arrives.',
  'Three deep defenders protect the seams. Keep a hook defender between the quarterback and the first down.',
  'Six rushers and no deep safety. Stay tight in man coverage and deny the quick throw.'
]
export const positions=['End','Tackle','Tackle','End','Corner','Nickel','Backer','Corner','Mike','Safety','Safety']
export const defenderName=(p)=>positions[p.i-11]+' #'+p.number
export const isDefender=i=>Number.isInteger(i)&&i>=11&&i<22
export const playerCredit=s=>{
  if(!s.defend||!s.verdict||s.verdict.touch)return null
  const i=s.defender
  if(s.verdict.turnover&&s.carrier===i)return 'Interception'
  if(s.tackler===i)return s.verdict.play==='Sack'?'Sack':'Tackle'
  if(s.breakup===i)return 'Breakup'
  return null
}
// A stable draw for each snap. Changing the defensive call must never
// change the offense's play or the seed used by the protection model.
export function cpuCall(seed,down,distance){
  const u=(Math.imul(seed+137,1664525) ^ Math.imul(seed+71,0x9e3779b9))>>>0
  const run=down>=3?(distance<3?.52:.11):distance>10?.19:.36
  const draw=u/4294967296
  return selectConcept(draw<run,draw<run?draw/run:(draw-run)/(1-run))
}

export function changeDefender(s,index){
  if(!s.defend||s.verdict||s.contact)return false
  if(index==null){
    const focus=s.phase==='flight'?s.players[s.target]:s.players[s.carrier]
    // Switch to the next closest defender instead of toggling an arbitrary pair.
    const rank=s.players.slice(11).map(p=>({i:p.i,d:Math.hypot(p.x-focus.x,p.z-focus.z)}))
      .sort((a,b)=>a.d-b.d)
    index=rank[0].i===s.defender?rank[1].i:rank[0].i
  }
  if(!isDefender(index))return false
  s.defender=index
  if(s.phase==='ready')s.startDefender=index
  return true
}

export function breakOnBall(s){
  if(!s.defend||s.contact||s.phase==='ready'||s.verdict||s.time<s.cooldown)return false
  s.burst=s.time+.51
  s.cooldown=s.time+1.85
  s.chaser=s.defender
  return true
}

// Offense reads the same visible players as the user. Extrapolate current
// velocities briefly, penalize occupied throwing lanes and prioritize the sticks.
// No access to future positions, play outcome, or the user's input.
export function readField(s){
  const qb=s.players[0]
  let danger=Infinity
  const defenders=s.players.slice(11)
  for(const d of defenders)danger=Math.min(danger,Math.hypot(d.x-qb.x,d.z-qb.z))
  // Allow for the throwing motion and the delay to the next read.
  // Vary anticipation reproducibly so the same rush can win on a later snap.
  const rushed=danger<2.8+((s.seed*19)%7)*.14
  const readAt=calls[s.concept].time+(s.seed%5)*.084
  if(!rushed&&s.time<readAt)return 0
  let best=-Infinity,target=0
  for(const p of s.players.slice(1,6)){
    const delay=Math.min(.65,Math.hypot(p.x-qb.x,p.z-qb.z)/28)
    const x=p.x+p.vx*delay,z=p.z+p.vz*delay
    const dx=x-qb.x,dz=z-qb.z
    let gap=12,lane=10
    for(const d of defenders){
      const vx=d.x+d.vx*delay-qb.x,vz=d.z+d.vz*delay-qb.z
      gap=Math.min(gap,Math.hypot(vx-dx,vz-dz))
      const q=(vx*dx+vz*dz)/(dx*dx+dz*dz||1)
      if(q>.25&&q<.92)lane=Math.min(lane,Math.hypot(vx-q*dx,vz-q*dz))
    }
    const depth=x-s.spot
    const progression=calls[s.concept].read[s.seed%5]
    const primary=p.i===progression&&gap>1.1?2.8:0
    const score=primary+Math.min(5,gap)+Math.min(2,lane)*.9+Math.min(13,depth)*.12+
      (depth>=s.distance?(s.down>=3?2.45:.88):0)-(rushed?delay*2:0)-(Math.abs(z)>26?5:0)
    if(score>best){best=score;target=p.i}
  }
  return rushed||s.time>2.65||best>=6.9?target:0
}

export function defenseStick(view,x,z,touch){
  if(!x&&!z){x=touch.x||0;z=touch.z||0}
  // View from the defensive backfield, or a sideline view facing across the field.
  return view==='Sideline'?{x:z,z:-x}:{x:-x,z:-z}
}
