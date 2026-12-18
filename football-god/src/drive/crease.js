// Treat the pads and hips as a pair of finite-width bodies. The runner
// gives up the closing component of his velocity but can keep sliding
// along the block. The blocker absorbs a smaller share of the impact.
export function findRoom(s,dt){
 const runner=s.players[5]
 let brush=0,side=0
 for(let iteration=0;iteration<3;iteration++){
  for(let i=0;i<=10;i++){
   if(i===5)continue
   const other=s.players[i]
   const x=runner.x-other.x,z=runner.z-other.z
   const size=i===0 ? .655 : i>=6 ? .785 : .725
   const square=x*x+z*z
   if(square>=size*size)continue
   const distance=Math.sqrt(square)
   const nx=distance?x/distance:-1,nz=distance?z/distance:0
   const overlap=size-distance,share=i===0 ? .08 : i>=6 ? .82 : .61
   const closing=Math.max(0,(other.vx-runner.vx)*nx+(other.vz-runner.vz)*nz)
   const shift=Math.min(overlap,.085)
   runner.x+=nx*shift*share;runner.z+=nz*shift*share
   other.x-=nx*shift*(1-share);other.z-=nz*shift*(1-share)
   runner.vx+=nx*closing*share;runner.vz+=nz*closing*share
   other.vx-=nx*closing*(1-share);other.vz-=nz*closing*(1-share)
   if(i!==0){brush=Math.max(brush,Math.min(1,closing*.2+.35));side=nz>0?1:-1}
  }
 }
 // Let the shoulder dip and rise over a few steps rather than changing
 // the skeleton abruptly on an impact tick.
 runner.squeeze=Math.max(0,Math.min(1,(runner.squeeze||0)+dt*(brush?9:-4)))
 const lean=runner.squeezeSide||0
 runner.squeezeSide=lean+Math.max(-8*dt,Math.min(8*dt,runner.squeeze*side-lean))
}
