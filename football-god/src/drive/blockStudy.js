import {engagement} from './battle.js'

// Anchor the pair at the exchange. Rewinding must track the same two
// jerseys even before the defender reaches the line.
export function studyBlock(frames,read,index=0,player){
 const last=frames[read.step],gate=read.gates[index]
 const opponent=gate.defender.i
 const defender=last.players[opponent]
 const options=[gate.left,gate.right].filter(Number.isInteger)
 const score=i=>{
  const p=last.players[i]
  return Math.hypot(p.x-defender.x,p.z-defender.z)
 }
 const blocker=options.includes(player)?player:options.reduce((a,b)=>score(a)<score(b)?a:b)
 const angle=chooseAngle(frames,read.step,blocker,opponent)
 return {gate,options,blocker,opponent,angle,step:read.step}
}

export function leverage(s,study){
 const a=s.players[study.blocker],b=s.players[study.opponent]
 const first=engagement(s,a),other=engagement(s,b)
 const tied=first?.q===b&&first.score>=.45&&other?.q===a&&other.score>=.45
 const dz=b.z-a.z
 // Lateral position is measured from the blocker across the field.
 // It says nothing about a guaranteed seal or the result of the run.
 const offset=+Math.abs(dz).toFixed(1),side=dz<0?'left':'right'
 const engaged=first?.score>=.45&&first.q!==b?first.q:null
 return {a,b,tied,engaged,offset,side,alignment:offset<.2?'Head up':offset+' yd '+side,
  separation:Math.hypot(a.x-b.x,dz),flow:Math.abs(b.vz)<.5?'Holding':b.vz<0?'Moving left':'Moving right'}
}

// Search a short arc on either side of the line once, not every frame.
// Penalize views in which another player's pads hide the selected pair.
// Freeze that angle until the user changes targets.
function chooseAngle(frames,end,i,j){
 let best=Infinity,chosen
 const last=frames[end]
 const sign=last.players[i].z<0?-1:1
 for(const height of [.33,.56,.81,1.08])for(const side of [sign,-sign]){
  for(const yaw of [-.36,.14,-.88,.75,-1.34,1.2]){
   const x=Math.sin(yaw),z=Math.cos(yaw)*side
   let cost=height*2.7+Math.abs(yaw)*.25+(side===sign?0:.12)
   for(let frame=end;frame>=0;frame-=8){
    const s=frames[frame],a=s.players[i],b=s.players[j]
    const dx=b.x-a.x,dz=b.z-a.z
    const width=Math.abs(dx*z-dz*x)
    const weight=frame===end?1.6:.32
    cost+=weight*Math.max(0,.84-width-height*.23)*5
    for(const p of s.players){
     if(p===a||p===b)continue
     for(const q of [a,b]){
      const along=(p.x-q.x)*x+(p.z-q.z)*z
      if(along<.05||along>5.8)continue
      const across=Math.abs((p.x-q.x)*z-(p.z-q.z)*x)
      const lift=along*Math.tan(height)
      cost+=weight*Math.max(0,.94-across)*Math.max(0,1.22-lift)*6
     }
    }
   }
   if(cost<best){best=cost;chosen={x,z,height}}
  }
 }
 return chosen
}
export function blockCamera(s,study,aspect,eye,target){
 const a=s.players[study.blocker],b=s.players[study.opponent]
 const {x,z,height}=study.above?{x:-1,z:0,height:1.425}:study.angle
 const dx=a.x-b.x,dz=a.z-b.z
 const along=Math.abs(dx*x+dz*z),across=Math.abs(dx*z-dz*x)
 const vertical=2.86*Math.cos(height)+(along+1.6)*Math.sin(height)
 const range=Math.max(4.6,vertical*1.67,(across+2.35)*1.6/aspect)+along*.5
 target.set((a.x+b.x)*.5,.9,(a.z+b.z)*.5)
 const back=range*Math.cos(height)
 const limit=(v,d,min,max)=>Math.abs(d)<1e-8?back:Math.max(0,(d>0?max-v:min-v)/d)
 const dist=Math.min(back,limit(target.x,x,-9,109),limit(target.z,z,-26.4,26.4))
 eye.set(target.x+dist*x,.9+Math.sqrt(range*range-dist*dist),target.z+dist*z)
}
