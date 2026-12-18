import * as T from 'three'

const {cos,sin,atan2,hypot,PI}=Math
const {clamp,smoothstep}=T.MathUtils

// Keep the quarterback's eyes on the throw through flight. Switch at
// possession, never at button press. A defender keeps the selected helmet.
export function wearer(s){
 if(s.defend)return s.defender
 return s.carrier>=0?s.carrier:0
}

// Layer zero renders normally. Keep the wearer's shell and collar in the
// light's shadow pass even when looking over a shoulder through the pads.
export const helmetShadow=1
export function setMounted(actor,mounted){
 const head=actor.userData.helmet
 if(head.layers.isEnabled(helmetShadow)===mounted)return
 const set=node=>node.layers.set(mounted?helmetShadow:0)
 head.traverse(set)
 actor.getObjectByName('Pads').traverse(set)
}

// Place the lens at the opening of the actual animated helmet. The reference
// horizon stays level through foot plants. Pivots, throws and contact can tilt
// the view, but a jersey turn alone should not spin the player's controls.
export function helmetPose(s,head,aspect,eye,target,pan=0){
 const who=wearer(s),p=s.players[who]
 eye.set(.175,.145,0)
 head.localToWorld(eye)
 const dir=s.defend?PI:0
 let yaw=0,tilt=-.125
 if(s.kick){
   // Follow the kick all the way over the defending unit. Aim at the
   // launch point before foot contact to avoid chasing the long snap.
   const elapsed=s.time-s.kick.start
   const ball=elapsed<0?{x:s.kick.launch,y:s.kick.height,z:0}:s.ball
   const dx=ball.x-eye.x,dz=ball.z-eye.z
   if(s.defend){
     // Turn over the inside shoulder when a high punt crosses directly
     // overhead. Without a lateral offset atan2 can flip by 180 degrees.
     const side=Math.sign(p.homeZ)||1
     const turn=1-smoothstep(Math.abs(dx),3,14)
     const lateral=-dz+side*Math.max(0,3.8+side*dz)*turn
     yaw=atan2(lateral,-dx)
     tilt=(ball.y-eye.y)/Math.max(3,hypot(dx,dz))
   }else{
     // Ease up from the kicker's stance without whipping down to the
     // kicking foot. Calculate each view from this frame for replay seeks.
     const lift=smoothstep(elapsed,-.18,.27)
     yaw=atan2(dz,Math.max(4,dx))*lift
     tilt=-.21*(1-lift)+(ball.y-eye.y)/Math.max(3.35,hypot(dx,dz))*lift
   }
 }else if(s.defend){
   const focus=s.phase==='flight'?s.ball:s.players[s.carrier]||s.players[0]
   const dx=p.x-focus.x,dz=p.z-focus.z
   yaw=clamp(atan2(dz,Math.max(1.35,dx)),-1.14,1.14)
   tilt-=.13*(1-smoothstep(hypot(dx,dz),1,6))
 }else if(!who&&(s.throw||s.phase==='windup')){
   const receiver=s.players[s.target]
   const ahead=s.throw?.b||receiver
   const aim=atan2(ahead.z-eye.z,Math.max(.5,ahead.x-eye.x))
   const look=atan2(receiver.z-eye.z,Math.max(.5,receiver.x-eye.x))
   const blend=s.throw?smoothstep(s.time-s.throw.t,0,.12):0
   yaw=clamp(look+(aim-look)*blend,-1.25,1.25)*smoothstep(s.time,s.throwAt-.18,s.throwAt+.015)
   tilt+=clamp((s.ball.y-eye.y)/12,-.07,.2)
 }else if(s.phase==='snap'||s.phase==='fake'||s.phase==='exchange'){
   const ball=s.phase==='snap'?s.ball:s.players[5]
   tilt-=.12
   yaw=clamp((ball.z-p.z)*.36,-.5,.5)
 }else if(s.phase==='carry'||s.phase==='contact'||s.phase==='dead'){
   yaw=clamp(atan2(p.vz,Math.max(2,p.vx)),-.84,.84)
   tilt-=.07*(s.collapse||0)
 }
 // Pan left and right in screen space, including on defense.
 const bearing=dir+(s.kick?yaw+pan*.88:clamp(yaw+pan*.88,-1.49,1.49))
 target.set(eye.x+cos(bearing)*8,eye.y+8*tilt,eye.z+sin(bearing)*8)
 return clamp(2*Math.atan(1.58/aspect)*180/PI,62,99)
}

// Camera-local tubular bars, scaled to the lens. Projecting each arc onto
// the view frustum keeps the central sight line clear on narrow phones.
export function cage(cam){
 const group=new T.Group()
 const steel=new T.MeshStandardMaterial({color:0x263344,metalness:.48,roughness:.38})
 const trim=new T.MeshStandardMaterial({color:0x121921,roughness:.95})
 const tube=(points,r,coat=steel)=>{
   const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x*z,y*z,-z)))
   const mesh=new T.Mesh(new T.TubeGeometry(curve,24,r,8,false),coat)
   mesh.receiveShadow=false
   group.add(mesh)
 }
 for(const level of [-.78,-.945]){
  tube([[-1.16,level+.22,.106],[-.64,level+.09,.163],[0,level,.194],
        [.64,level+.09,.163],[1.16,level+.22,.106]],.0043)
 }
 for(const side of [-1,1]){
  tube([[side*.92,.97,.109],[side*.99,.48,.13],[side*.92,-.13,.14],[side*.79,-.67,.147],[side*.72,-1.15,.151]],.0054)
  tube([[side*.54,-.74,.17],[side*.55,-.89,.17],[side*.58,-1.2,.15]],.0036)
 }
 tube([[-1.32,.48,.11],[-.93,.84,.13],[-.62,1.04,.16],[0,1.125,.17],[.62,1.04,.16],[.93,.84,.13],[1.32,.48,.11]],.023,trim)
 group.name='Visor frame'
 cam.add(group)
 return group
}

export function fitCage(group,cam){
 const tangent=Math.tan(cam.fov*PI/360)
 group.scale.set(tangent*cam.aspect,tangent,1)
}
