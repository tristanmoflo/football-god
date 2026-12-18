import * as T from 'three'

// Floor marks stay on the field. The uniforms, cleats and arms remain
// in front of the marks and retain the original pose at each tick.
export function blockArt(layer){
 const root=new T.Group()
 root.visible=false
 layer.add(root)
 const m=new T.Object3D()
 m.rotation.x=-Math.PI*.5
 const pair=[0xc3ff50,0xffae59].map(color=>{
  const ring=new T.Mesh(new T.RingGeometry(.52,.61,64),new T.MeshBasicMaterial({color}))
  ring.rotation.x=-Math.PI/2
  const trail=new T.InstancedMesh(new T.CircleGeometry(.049,10),
   new T.MeshBasicMaterial({color,opacity:.87,transparent:true,depthWrite:false}),40)
  trail.frustumCulled=false
  root.add(ring,trail)
  return {ring,trail}
 })
 return (s,study,frames)=>{
  root.visible=!!study
  if(!study)return
  for(const [k,i] of [study.blocker,study.opponent].entries()){
   const p=s.players[i],{ring,trail}=pair[k]
   ring.position.set(p.x,.056+k*.002,p.z)
   let n=0
   for(let step=0;step<=s.step&&n<40;step+=2){
    const q=frames[step].players[i]
    m.position.set(q.x,.053+k*.001,q.z)
    m.updateMatrix()
    trail.setMatrixAt(n++,m.matrix)
   }
   trail.count=n
   trail.instanceMatrix.needsUpdate=true
  }
 }
}
