import * as T from 'three'
import {nearest} from './engine.js'

// Keep the selected rusher on the same trace throughout the replay.
// For a default pick, stop the search at release or the first tackle.
export function rushLeader(frames){
 let best=Infinity,marker=11
 for(const s of frames){
   const closest=nearest(s,0)
   if(closest.distance<best){marker=closest.marker;best=closest.distance}
   if(s.throw||s.contact||s.catchTime!=null)break
 }
 return marker
}
export function lineView(s,i,aspect,eye,target,other,j=i){
 const qb=s.players[0],r=s.players[i]
 // In a split replay, give the two pockets one field of view. The camera
 // must not zoom toward a free rusher on just one side of the comparison.
 const qb2=other?other.players[0]:qb,r2=other?other.players[j]:r
 const backX=Math.min(qb.x,r.x,qb2.x,r2.x),frontX=Math.max(qb.x,r.x,qb2.x,r2.x)
 const left=Math.min(qb.z,r.z,qb2.z,r2.z),right=Math.max(qb.z,r.z,qb2.z,r2.z)
 const x=(backX+frontX)*.5,z=(left+right)*.5
 const run=frontX-backX,width=right-left
 // The axis behind the pocket rotates toward vertical near the end line.
 const distance=Math.max(9,run*1.52+5.7,(width+5.7)*1.58/aspect)
 const back=Math.max(.08,Math.min(x+9.25,distance*.68))
 target.set(x,.85,z)
 eye.set(x-back,Math.sqrt(distance**2-back**2)+.85,z)
 return 43
}
export function rushOverlay(layer){
 const group=new T.Group()
 layer.add(group)
 const material=(color,opacity=1)=>new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false})
 const ring=(radius,color,alpha)=>{
   const mesh=new T.Mesh(new T.RingGeometry(radius-.07,radius,64),material(color,alpha))
   mesh.rotation.x=-Math.PI*.5;group.add(mesh)
   return mesh
 }
 const runner=ring(.69,'#ff934f',1),qb=ring(.66,'#c3fc49',1),limit=ring(2.5,'#c3fc49',.58)
 const length=66
 const trail=new T.InstancedMesh(new T.CircleGeometry(.076,10),material('#ffae60',.97),length)
 const stripe=new T.Mesh(new T.PlaneGeometry(1,.055),material('#fff3cd',.9))
 const marker=new T.Object3D()
 trail.frustumCulled=false
 marker.rotation.x=-Math.PI/2
 stripe.rotation.order='YXZ'
 stripe.rotation.x=-Math.PI/2
 group.add(trail,stripe)
 return (s,frames,i)=>{
   group.visible=!!frames
   if(!frames)return
   const a=s.players[0],b=s.players[i]
   qb.position.set(a.x,.043,a.z)
   limit.position.set(a.x,.045,a.z)
   runner.position.set(b.x,.046,b.z)
   stripe.position.set((a.x+b.x)*.5,.047,(a.z+b.z)*.5)
   stripe.rotation.y=Math.atan2(a.z-b.z,b.x-a.x)
   stripe.scale.x=Math.max(0,Math.hypot(a.x-b.x,a.z-b.z)-1.34)
   let n=0
   for(let j=frames.length-1;j>=0&&n<length;j--){
     const f=frames[j]
     if(f.time>s.time)continue
     if(f.time<s.time-1.6)break
     const p=f.players[i]
     marker.position.set(p.x,.042,p.z)
     marker.scale.setScalar(1-(s.time-f.time)*.48)
     marker.updateMatrix()
     trail.setMatrixAt(n++,marker.matrix)
   }
   trail.count=n
   trail.instanceMatrix.needsUpdate=true
 }
}
