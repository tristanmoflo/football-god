import * as T from 'three'
import {nearest} from './engine.js'

export function spacingAt(s,i){
 const {marker,distance}=nearest(s,i)
 return {player:s.players[i],defender:s.players[marker],distance}
}

// Frame the original offense and secondary, keeping upfield at the top
// even when the user played defense. Preserve margin for the clock and HUD.
export function overhead(s,aspect,eye,target){
 let low=Infinity,high=-Infinity
 for(const p of s.players){low=Math.min(low,p.x);high=Math.max(high,p.x)}
 const x=(low+high)*.5
 const height=Math.max(34,(high-low+9)*1.78,76/aspect)
 target.set(x,0,0)
 eye.set(x-height*.115,height,0)
}

export function spacingLayer(parent){
 const group=new T.Group()
 const mat=()=>new T.MeshBasicMaterial({depthWrite:false,transparent:true,opacity:.94})
 function batch(geometry,count){
  const mesh=new T.InstancedMesh(geometry,mat(),count)
  mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  group.add(mesh)
  return mesh
 }
 const rings=batch(new T.RingGeometry(.69,.86,44),22)
 const strips=batch(new T.PlaneGeometry(1,1),512)
 const tile=new T.Object3D()
 const tint=new T.Color()
 const cyan='#5fe6ff',gold='#ffb345'
 tile.rotation.order='YXZ'
 tile.rotation.x=-Math.PI*.5
 parent.add(group)
 function segment(a,b,width,y,color,value){
  const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)
  if(len<.02||strips.count>=512)return
  tile.position.set((a.x+b.x)/2,y,(a.z+b.z)/2)
  tile.rotation.y=Math.atan2(-dz,dx)
  tile.scale.set(len+.018,width,1)
  tile.updateMatrix()
  strips.setMatrixAt(strips.count,tile.matrix)
  strips.setColorAt(strips.count++,tint.set(color).multiplyScalar(value))
 }
 return function update(s,frames,focus){
  group.visible=!!frames
  if(!frames)return
  const {player:a,defender:b}=spacingAt(s,focus)
  const mobile=[0,1,2,3,4,5]
  if(b.i>=6)mobile.push(b.i)
  strips.count=0
  tile.rotation.y=0
  for(const p of s.players){
   const marked=p===a||p===b
   const radius=marked?1.15:.72
   tile.scale.set(radius,radius,1)
   tile.position.set(p.x,.079,p.z)
   tile.updateMatrix()
   rings.setMatrixAt(p.i,tile.matrix)
   rings.setColorAt(p.i,tint.set(p.i>=11?gold:cyan).multiplyScalar(marked?1.55:.57))
  }
  // Draw only motion already visible in this replay. No future samples.
  const index=frames.indexOf(s)
  const start=Math.max(0,index-60)
  for(let k=start+1;k<=index;k++){
   const prev=frames[k-1],next=frames[k]
   const strength=.21+.79*(1-(index-k)/60)
   for(const i of mobile){
    const marked=i===a.i||i===b.i
    segment(prev.players[i],next.players[i],marked?.25:.12,.064,i>=11?gold:cyan,strength*(marked?1:.56))
   }
  }
  const gap=Math.hypot(b.x-a.x,b.z-a.z)
  const point=d=>({x:a.x+(b.x-a.x)*d/gap,z:a.z+(b.z-a.z)*d/gap})
  for(let d=.84;d<gap-.84;d+=.76)segment(point(d),point(Math.min(d+.46,gap-.84)),.13,.098,'#fff8c6',1)
  for(const m of [rings,strips]){
   m.instanceMatrix.needsUpdate=true
   if(m.instanceColor)m.instanceColor.needsUpdate=true
  }
  return {a,b}
 }
}

// An exact 120 Hz release can fall between 30 Hz recording samples.
// Preserve its location without extending playback by a full video frame.
export function advanceReplay(frames,at,elapsed){
 const to=frames[at].time+elapsed+1e-9
 let i=at
 while(i+1<frames.length&&frames[i+1].time<=to)i++
 return i
}
