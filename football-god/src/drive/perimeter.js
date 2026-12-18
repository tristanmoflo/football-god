// A receiver has to get his body in the alley before he can slow a
// pursuing defender. Leave the tangential velocity intact so a corner
// can work past the block. The back, quarterback and interior linemen
// are resolved separately in the runner and pocket contact models.
export function edgeContact(s,edge){
 const players=s.players
 for(let iteration=0;iteration<2;iteration++){
  for(let i=1;i<=4;i++){
   const a=players[i]
   for(let j=11;j<22;j++){
    const b=players[j],x=b.x-a.x,z=b.z-a.z
    const square=x*x+z*z
    if(square>=.84*.84)continue
    const d=Math.sqrt(square),nx=d?x/d:1,nz=d?z/d:0
    const depth=Math.min(.09,.84-d)
    const closing=Math.max(0,(a.vx-b.vx)*nx+(a.vz-b.vz)*nz)
    // A defender entering from behind is able to slip by instead of
    // being pushed downfield by a receiver who hasn't turned around.
    const facing=nx*Math.cos(a.heading)-nz*Math.sin(a.heading)
    const share=facing>.55?(i===3?.48:.55):.78
    a.x-=nx*depth*share;a.z-=nz*depth*share
    b.x+=nx*depth*(1-share);b.z+=nz*depth*(1-share)
    a.vx-=nx*closing*share;a.vz-=nz*closing*share
    b.vx+=nx*closing*(1-share);b.vz+=nz*closing*(1-share)
    for(const p of [a,b]){
     p.x=Math.min(109.6,Math.max(-9.6,p.x))
     p.z=Math.min(edge,Math.max(-edge,p.z))
    }
   }
  }
 }
}
