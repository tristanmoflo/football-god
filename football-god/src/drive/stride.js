import * as T from 'three'
import {armSolver} from './reach.js'
import {footTarget} from './footwork.js'
const {sin,cos}=Math
const mix=T.MathUtils.lerp
const clamp=T.MathUtils.clamp
const smooth=T.MathUtils.smoothstep

// Keep the plant foot fixed on the field. The other ankle swings past the
// strike point, with the instep below a dropped punt or behind a placed ball.
function kickFoot(foot,step,i,t,target,height){
  const {x,z,punt,height:ballY}=target
  const blend=smooth(t,i?-.48:-.23,i?-.21:-.105)*(1-smooth(t,.23,.62))
  const before=clamp(1+t/.21,0,1),after=clamp(t/.16,0,1)
  const reach=before**2.5,finish=1-(1-after)**2
  const ankle=x-(punt?.176:.304)
  const contact=ballY-(punt?.117:.015)
  const dx=i?mix(mix(-.63,ankle,reach),.906,finish):x-(punt?.70:.24)
  const dy=i?mix(mix(.59,contact,before),punt?.89:.8,finish):.098
  const dz=i?mix(.09,z-.118-.023,reach):z+.118-.35
  const pitch=i?mix(mix(-1.04,punt?.11:-.12,before),.26,finish):0
  foot(mix(step.x,dx,blend),height-mix(.098+step.lift,dy,blend),
    mix(step.z,dz,blend),mix(step.pitch,pitch,blend),step.yaw*(1-blend))
}

// The mesh sections are built once. Solve each planted foot from the hip
// using the actual segment lengths, then blend arm swing into the action.
export function makeRig(group,pivot,root,torso,helmet,legs,arms,hip,section,cloth,enamel,neck){
  const pelvis = new T.Group()
  pelvis.position.copy(hip)
  group.add(pelvis)
  section(root,pelvis,hip,cloth,'Waist')
  section(torso,pivot,hip,cloth,'Pads')
  const head=section(helmet,pivot,neck,enamel,'Helmet')
  head.position.copy(neck).sub(hip)
  group.userData.helmet=head
  function joint(mesh,parent,center,base,name){
    const obj=section(mesh,parent,center,cloth,name)
    obj.position.copy(center).sub(base)
    return obj
  }
  const bones=legs.map((l,i)=>{
    const a=arms[i]
    const upper=joint(l.thigh,pelvis,l.hip,hip,'Upper leg')
    const shin=joint(l.shin,upper,l.knee,l.hip,'Lower leg')
    const boot=joint(l.boot,shin,l.ankle,l.knee,'Cleat')
    const shoulder=joint(a.upper,pivot,a.shoulder,hip,'Sleeve')
    const forearm=joint(a.lower,shoulder,a.elbow,a.shoulder,'Glove')
    const foot=legSolver(upper,shin,boot,2*i-1)
    const palm=a.hand.clone().sub(a.elbow)
    const solve=armSolver(shoulder,forearm,palm,i*2-1)
    return {foot,shoulder,forearm,solve}
  })
  group.userData.move=(state)=>{
    const {stride,pace,blocking,receiving,passing,carrying,throwing,ready,t}=state
    const speed=clamp(pace/7.6,0,1)
    const set=ready?1:1-clamp(pace/1.6,0,1)
    const bob=Math.cos(2*stride)
    const {collapse=0,wrap=false,lean=1}=state
    const kick=state.strike
    const stretch=kick==null?0:clamp((kick+.09)/.17,0,1)*clamp((.55-kick)/.27,0,1)
    const {push=0,plant:cut=0}=state
    const post=state.post
    const brace=post?.weight||0
    const drift=.95-.053*set+(.035+.026*bob)*speed
    const squeeze=(state.stepper?.squeeze||0)*(1-collapse)
    const hipHeight=post?mix(drift,post.height,brace):state.holder?.56:mix(blocking?.77:drift,wrap?.58:.519,collapse)-push*.062-squeeze*.07
    const height=state.strikeTarget?mix(hipHeight,.98,smooth(kick,-.29,-.10)*(1-smooth(kick,.21,.56))):hipHeight
    pivot.position.y=pelvis.position.y=height
    pivot.rotation.z=blocking?-.72:passing?-.07:ready?-.35:-.13-speed*.12+.013*sin(t*4)
    pivot.rotation.y=(state.turn||0)-.15*speed*sin(stride)+.42*(state.windup||0)-.4*(state.follow||0)*(1-(state.follow||0))*4
    if(post){
      pivot.rotation.z=mix(-.13-speed*.12,-post.lean,brace)
      pivot.rotation.y+=.15*speed*sin(stride)*brace
    }
    if(state.snap)pivot.rotation.z=mix(pivot.rotation.z,-1.27,state.snap)
    pivot.rotation.z=mix(pivot.rotation.z,wrap?-1.03:-.88,collapse)
    pivot.rotation.x=(post?.roll||0)+collapse*lean*(wrap?.22:-.33)+.34*cut
    pivot.rotation.x+=.26*(state.stepper?.squeezeSide||0)*(1-collapse)
    pivot.rotation.z-=.19*push+.15*squeeze
    pivot.rotation.y-=.26*cut
    if(state.holder)pivot.rotation.z=-.42-.67*state.placing
    if(stretch)pivot.rotation.z+=stretch*.43
    // Stabilize the gaze against shoulder rotation and the forward lean
    // of the torso. The helmet, face, chin strap and grille turn together.
    const gaze=state.gaze
    const yaw=clamp((gaze?.yaw||0)-pivot.rotation.y,-1.13,1.13)
    const pitch=clamp((gaze?.pitch||0)-.86*pivot.rotation.z,-.37,.52)
    head.rotation.set(-pivot.rotation.x*.62,yaw*(1-collapse),pitch*(1-.7*collapse),'YZX')
    const reach=(receiving||0)*(1-collapse)
    bones.forEach(({foot,shoulder,forearm,solve},i)=>{
      const side=i*2-1
      const step=footTarget(state,i,group.scale.x)
      if(state.strikeTarget)kickFoot(foot,step,i,kick,state.strikeTarget,height)
      else{
        const trailing=side===lean
        const pitch=mix(step.pitch,trailing?-1.18:-.035,collapse)
        const dx=state.holder?(i===0?-.69:.41):mix(step.x,trailing?-.71:.38,collapse)
        const plantKnee=trailing&&!wrap?smooth(collapse,.55,1):0
        const dz=mix(step.z+side*Math.max(0,-side*cut)*.13,side*.126,plantKnee)
        const lift=state.holder?0:step.lift
        const dy=height-.098-lift*(1-collapse)-(trailing?.185:.01)*collapse
        // Brace behind the hips and open the knees as the pads meet.
        foot(dx-.23*brace,dy,dz,pitch,step.yaw*(1-collapse),.60*brace,plantKnee)
      }
      let arm=-side*.86*sin(stride+.3)*speed+.12
      let bend=.21+.38*speed
      if(post){
        arm=mix(arm,.48,brace)
        bend=mix(bend,1.04,brace)
      }else if(blocking){arm=1.5;bend=-.18}
      if(ready){arm=blocking?.62:.1;bend=blocking?.18:-.36}
      if(passing){arm=.49;bend=.7}
      if(state.holder){arm=.88;bend=-.37}
      if(stretch){arm+=stretch*side*.77}
      if(carrying&&i===1){arm=.05;bend=1.25}
      if(throwing&&i===1){
        arm=mix(-1.3,1.31,throwing)
        bend=mix(2.35,-.67,throwing)
      }
      arm=mix(arm,wrap?1.98:i===1?.59:1.04,collapse)
      bend=mix(bend,wrap?.42:i===1?1.24:.5,collapse)
      shoulder.rotation.set(side*mix(-.12-.12*speed-.89*stretch,.3,reach),0,mix(arm,1.39,reach))
      forearm.rotation.set(0,side*(passing?.7:carrying?.38:.12),mix(bend,-.79,reach))
      if(post?.hand)solve(pivot,group.scale,post.hand)
      if(state.grip)solve(pivot,group.scale,state.grip)
      // Present open palms through the approach, close on a catch or
      // wrap and reopen the throwing hand during follow-through.
      const gather=state.gather||0
      const spread=wrap?.82*(1-(state.grip?.right||0)):
        post ? .13+.74*brace : blocking?.75:ready?.19:passing?.16:.13
      forearm.morphTargetInfluences[0]=clamp(Math.max(
        spread,reach*(1-gather),i?state.follow||0:0,state.snap||0
      ),0,1)
    })
  }
  return group
}

// Use the original local bone directions, including each knee's natural
// outward bend. Rotate the cleat back to a world-level sole at touchdown.
function legSolver(upper,shin,boot,side){
 const a=shin.position.length(),b=boot.position.length()
 const restThigh=shin.position.clone().normalize(),restCalf=boot.position.clone().normalize()
 const axis=new T.Vector3(),knee=new T.Vector3(),calf=new T.Vector3(),pole=new T.Vector3()
 const inv=new T.Quaternion(),sole=new T.Euler(0,0,0,'YXZ')
 return (x,dy,z,pitch,yaw,flare=0,kneel=0)=>{
  axis.set(x,-dy,z)
  const length=clamp(axis.length(),.18,a+b-.0001)
  axis.normalize()
  // Roll the knee toward the grass while keeping the foot behind the hip.
  pole.set(1-kneel,-kneel,side*(.18+flare))
  pole.addScaledVector(axis,-pole.dot(axis))
  if(pole.lengthSq()<1e-8)pole.set(0,1,0).projectOnPlane(axis)
  pole.normalize()
  const along=(a*a-b*b+length*length)/(2*length)
  knee.copy(axis).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)))
  calf.copy(axis).multiplyScalar(length).sub(knee).normalize()
  upper.quaternion.setFromUnitVectors(restThigh,knee.normalize())
  calf.applyQuaternion(inv.copy(upper.quaternion).invert())
  shin.quaternion.setFromUnitVectors(restCalf,calf)
  inv.multiplyQuaternions(upper.quaternion,shin.quaternion).invert()
  boot.quaternion.setFromEuler(sole.set(0,yaw,pitch)).premultiply(inv)
 }
}
