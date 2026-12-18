import {steering} from './engine.js'
import {defenseStick} from './defense.js'

// x is screen up, z is screen right. Map both keyboard and drag into
// field coordinates on each tick so changing cameras updates held input.
export function driveInput(s,view,x,z,touch={},facing){
  if(view!=='Field level'&&view!=='Sideline'&&view!=='Map'){
    return s.defend?defenseStick(view,x,z,touch):steering(s,x,z,touch)
  }
  if(!x&&!z){x=touch.x||0;z=touch.z||0}
  // Empty input leaves the assignment and automatic run in the engine.
  if(!x&&!z)return {}
  // The flat map always runs left to right, regardless of the selected unit.
  if(view==='Map')return {x:z,z:-x}

  // Use the rendered eye-to-target vector, including any camera movement
  // near a back wall. Before the first render use the normal camera offset.
  const dir=s.defend?-1:1
  let dx=view==='Sideline'?7:dir*4.15
  let dz=view==='Sideline'?-23:-dir*5.45
  if(facing&&Math.hypot(facing.x,facing.z)>1e-6){
    dx=facing.x
    dz=facing.z
  }
  const scale=Math.hypot(dx,dz)*Math.max(1,Math.hypot(x,z))
  return {x:(x*dx-z*dz)/scale,z:(x*dz+z*dx)/scale}
}
