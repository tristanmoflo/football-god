import {MathUtils,Vector3,Quaternion} from 'three'

// Two rigid segments. Solve the elbow on the circle where the upper
// arm and forearm can meet. Out-of-reach targets extend the arm without
// scaling it. Work entirely in torso space so the hand follows a turn.
export function armSolver(shoulder,forearm,palm,side){
 const a=forearm.position.length(),b=palm.length()
 const upperRest=forearm.position.clone().normalize(),lowerRest=palm.clone().normalize()
 const inv=new Quaternion(),q=new Quaternion()
 const end=new Vector3(),pole=new Vector3(),elbow=new Vector3(),fore=new Vector3()
 return (pivot,scale,g)=>{
   // On a side hit the near hand can reach first. Keep the far arm in
   // its running pose until the tackler turns toward the runner.
   const across=g.wrap?MathUtils.smoothstep(-side*g.z,0,.27)*(1-MathUtils.smoothstep(g.x,.35,.65)):0
   const weight=(side===1?g.right:g.left)*(1-across)
   if(!weight)return
   const high=g.overhand,carry=g.tuck
   end.set((g.x-.03+.08*carry-.055*high)/scale.x,
     (g.y-.012-.025*high-.035*carry)/scale.y,
     (g.z+side*(g.halfSpan??(g.wrap?.24:.097-.028*carry-.061*high)))/scale.z)
   end.sub(pivot.position).applyQuaternion(inv.copy(pivot.quaternion).invert()).sub(shoulder.position)
   const d=Math.min(a+b-.0001,Math.max(Math.abs(a-b)+.02,end.length()))
   if(end.lengthSq()<1e-8)end.set(1,0,0)
   end.normalize()
   // For a throw the elbow drives up and leads the wrist. For a carry
   // it stays down and behind the ball to protect it at contact.
   // Bend around the carrier's hips, keeping elbows ahead of the pads.
   if(g.post)pole.set(-.25,-1,side*.54)
   else if(g.wrap)pole.set(1,-.28,side*.6)
   else pole.set(-.37+.65*high-.56*carry,-1+.96*high,side*(.63+.59*high))
   pole.addScaledVector(end,-pole.dot(end))
   if(pole.lengthSq()<1e-8)pole.set(1,0,0).projectOnPlane(end)
   pole.normalize()
   const along=(a*a-b*b+d*d)/(2*d)
   elbow.copy(end).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)))
   fore.copy(end).multiplyScalar(d).sub(elbow).normalize()
   q.setFromUnitVectors(upperRest,elbow.normalize())
   shoulder.quaternion.slerp(q,weight)
   fore.applyQuaternion(inv.copy(q).invert())
   q.setFromUnitVectors(lowerRest,fore)
   forearm.quaternion.slerp(q,weight)
 }
}
