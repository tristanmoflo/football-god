import * as T from 'three'

// All positions in yards. Team personnel stand behind the white border,
// between the equipment and the chain crew. One instanced draw per shape.
const ink='#141925',stripe='#f7f9ff',orange='#ff6919'
const skin=['#a96b48','#643a2c','#d49364','#7d4833','#dea37d','#59332a']
const glyph=['1111110','0110000','1101101','1111001','0110011','1011011','1011111','1110000','1111111','1111011']

function parts(){
 const pieces=[]
 function add(kind,color,x,y,z,w,h,d,pitch=0,yaw=0,roll=0){
  const node=new T.Object3D()
  node.rotation.set(pitch,yaw,roll,'YXZ')
  node.position.set(x,y,z);node.scale.set(w,h,d);node.updateMatrix()
  pieces.push({kind,color,local:node.matrix})
 }
 function link(color,a,b,w,depth=w){
  const v=new T.Vector3(...a),d=new T.Vector3(...b).sub(v),length=d.length()
  const rotation=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize())
  const local=new T.Matrix4().compose(v.addScaledVector(d,length/2),rotation,new T.Vector3(w,length,depth))
  pieces.push({kind:1,color,local})
 }
 function digit(n,color,x,y,z,size){
  const u=size/2
  const lines=[[0,1,1],[.5,.5], [.5,-.5], [0,-1,1],[-.5,-.5],[-.5,.5],[0,0,1]]
  lines.forEach(([a,b,h],i)=>{
    if(glyph[n][i]==='1')add(0,color,x+a*u,y+b*u,z,(h?1.12:.23)*u,(h?.21:1.04)*u,.014)
  })
 }
 return {add,link,digit,pieces}
}

function person(role,seed,colors){
 const {add,link,digit,pieces}=parts()
 const player=role==='player',ref=role==='ref',operator=role==='camera',chain=role==='chain'
 const arm=skin[seed%skin.length]
 const dark=colors.primary===stripe||colors.primary==='#f7f8ff'
 const jacket=player?colors.primary:ref?stripe:chain?orange:operator?'#3b4852':seed%2?colors.primary:ink
 const pants=player?colors.pants:chain?'#3d4c61':ink
 const hat=player?colors.helmet:ref||operator||chain?ink:colors.primary
 const number=player?colors.secondary:stripe
 const shoulder=player?.323:.274
 const wide=.152+seed%5*.014
 for(const sign of [-1,1]){
  const foot=wide*sign,z=sign*(seed%4-1.6)*.07
  add(2,seed%3?ink:stripe,foot,.094,z+.055,.174,.155,.34,0,sign*.15)
  add(0,'#2d343b',foot,.036,z+.044,.174,.052,.295,0,sign*.15)
  link(player?jacket:pants,[foot,.11,z],[foot*.88,.576,z+.06],.168,.17)
  if(player)link(stripe,[foot,.108,z],[foot*.95,.315,z+.022],.176,.182)
  link(pants,[foot*.88,.51,z+.048],[sign*.118,.995,0],.226,.233)
  add(2,pants,foot*.87,.57,z+.06,.199,.23,.197)
  if(player)add(0,jacket,foot*.84+sign*.106,.794,.025,.02,.397,.042,0,0,sign*.09)
 }
 add(2,pants,0,.976,0,.488,.328,.356)
 add(1,ink,0,1.061,0,.49,.07,.37)
 add(1,jacket,0,1.326,0,player?.574:.512,.507,.388)
 add(2,jacket,0,1.534,0,player?.73:.613,.298,.457)
 add(1,arm,0,1.651,0,.227,.208,.22)
 if(player){
  add(0,jacket,0,1.417,.181,.365,.298,.043)
  const n=20+(seed*13)%79
  digit(Math.trunc(n/10),number,-.079,1.411,.21,.211)
  digit(n%10,number,.079,1.411,.21,.211)
 }else if(ref){
  for(const a of [-2,-1,0,1,2])add(0,ink,a*.093,1.35,.2-a*a*.014,.041,.5,.027)
  add(0,'#ffd315',.22,1.006,.115,.076,.133,.066)
 }else if(chain){
  add(0,'#f8e674',0,1.26,.197,.475,.06,.025)
  for(const a of [-1,1])add(0,stripe,a*.169,1.387,.17,.052,.483,.03)
 }
 for(const sign of [-1,1]){
  const side=sign*shoulder,elbow=[side*1.1,1.21,.06]
  const end=operator?[sign*.155,1.688,.35]:chain&&sign===1?[.34,1.41,.2]:
    seed%4===0?[sign*.08,1.36,.27]:seed%4===1?[sign*.24,1.03,.185]:[side,.913,.15]
  add(2,jacket,side,1.52,0,.245,.31,.351)
  link(jacket,[side,1.533,0],[side*1.1,1.286,.051],.21,.237)
  if(player)link(number,[side*1.08,1.363,.035],[side*1.09,1.326,.042],.22,.243)
  add(2,arm,...elbow,.156,.172,.158)
  link(arm,[side*1.08,1.3,.04],elbow,.15)
  link(arm,elbow,end,.134)
  add(2,player?number:arm,...end,.12,.166,.14)
 }
 add(2,arm,0,1.813,.034,.298,.345,.317)
 add(2,hat,0,player?1.884:1.954,0,player?.395:.328,player?.371:.173,player?.403:.362)
 if(player){
  add(0,ink,0,1.849,.178,.255,.094,.084)
  for(const dy of [1.71,1.771])add(0,ink,0,dy,.234,.285,.025,.02)
  for(const sign of [-1,1]){
   link(ink,[sign*.136,1.70,.232],[sign*.16,1.866,.104],.023)
   add(2,hat,sign*.163,1.797,.02,.069,.17,.169)
  }
  add(0,dark?'#98adbf':'#8c1931',0,2.064,0,.037,.021,.15)
 }else{
  add(2,hat,0,1.926,.166,.31,.034,.234)
  if(role==='coach'){
   for(const sign of [-1,1])add(2,ink,.163*sign,1.848,0,.101,.153,.143)
   link(ink,[.184,1.821,.037],[.09,1.744,.207],.026)
   add(0,stripe,-.096,1.31,.233,.195,.267,.026,0,-.08,.15)
  }
  if(operator){
   add(0,ink,-.125,1.84,.177,.282,.289,.565)
   add(1,'#0b111c',-.125,1.864,.541,.249,.261,.249,Math.PI/2)
   add(1,'#465874',-.125,1.864,.68,.197,.028,.197,Math.PI/2)
   add(0,'#fc6537',-.125,2.007,.364,.044,.043,.039)
  }
 }
 return pieces
}
export function sidelines(parent,palettes,shade){
 const world=new T.Group()
 parent.add(world)
 const groups=[]
 const at=(x,z,a,height,pieces,motion='')=>groups.push({x,z,a,height,pieces:pieces.map(p=>({...p})),motion})
 let seed=9034
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(const side of [-1,1]){
  const team=palettes[side===1?0:1],yaw=side===1?Math.PI:0
  for(let n=0;n<40;n++){
   const x=23.45+1.365*n+rand()*.45
   const z=side*(30.36+rand()*1.23)
   const role=n%6===1||n%11===2?'coach':'player'
   at(x,z,yaw+(rand()-.5)*.49,(role==='coach'?.887:.941)+rand()*.095,person(role,n+12+(side+1)*7,team),'turn')
  }
  for(const x of [-2,6,16,84,94,102]){
   at(x,side*(30.15+rand()*.32),yaw,.936,person('camera',x+19,team),'camera')
  }
  for(const x of [-13.7,113.7])for(const offset of [11,21]){
   at(x,side*offset,x<0?Math.PI/2:-Math.PI/2,.936,person('camera',offset+7,team),'camera')
  }
  at(0,side*27.37,yaw,.94,person('ref',34+side,team),'judge')
 }
 const sign=parts()
 sign.add(1,orange,0,1.08,0,.074,2.1,.074)
 sign.add(0,ink,0,2.215,0,.66,.856,.128)
 sign.add(0,orange,0,2.215,.063,.667,.875,.044)
 sign.add(0,ink,0,2.215,.09,.588,.798,.014)
 sign.add(0,ink,0,.307,0,.163,.61,.163)
 for(let down=1;down<=4;down++){
  const label=parts()
  label.digit(down,'#ff912a',0,2.215,.117,.604)
  const staff=person('chain',17,palettes[0])
  for(const p of staff)p.local.premultiply(new T.Matrix4().makeTranslation(-.32,0,-.191))
  at(0,-28.16,0,1,[...staff,...sign.pieces,...label.pieces],'down'+down)
 }
 const marker=parts()
 marker.add(1,orange,0,1.18,0,.073,2.36,.073)
 marker.add(1,ink,0,.295,0,.146,.59,.146)
 marker.add(1,orange,0,2.33,0,.735,.151,.735,Math.PI/2)
 marker.add(1,ink,0,2.33,.081,.529,.042,.529,Math.PI/2)
 marker.add(1,orange,0,2.33,.109,.195,.024,.195,Math.PI/2)
 at(0,-28.16,0,1,marker.pieces,'gain')
 const counts=[0,0,0]
 for(const g of groups)for(const p of g.pieces)counts[p.kind]++
 const kits=[new T.BoxGeometry(),new T.CylinderGeometry(.5,.5,1,8),new T.SphereGeometry(.5,8,6)]
 const material=new T.MeshLambertMaterial()
 const batches=kits.map((geometry,i)=>{
  const mesh=new T.InstancedMesh(geometry,material,counts[i])
  mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  world.add(mesh);return mesh
 })
 const shadows=new T.InstancedMesh(new T.PlaneGeometry(1.33,1.04),shade,groups.length)
 shadows.frustumCulled=false;world.add(shadows)
 counts.fill(0)
 const color=new T.Color()
 // A single set of instance slots keeps updates and seeking deterministic.
 for(const g of groups)for(const p of g.pieces){
   p.slot=counts[p.kind]++
   batches[p.kind].setColorAt(p.slot,color.set(p.color))
 }
 const obj=new T.Object3D(),tmp=new T.Matrix4()
 const collapsed=new T.Matrix4().makeScale(.0001,.0001,.0001).setPosition(0,-10,40)
 const clamp=T.MathUtils.clamp
 return function place(s,cam){
  let n=0
  for(const g of groups){
   let {x,z,a,height,motion}=g
   const marker=motion.startsWith('down')||motion==='gain'
   if(marker)x=motion==='gain'?s.spot+s.distance:s.spot
   if(motion==='judge'){
    // Track the runner after the exchange or catch, staying off the field.
    const delta=clamp(s.ball.x-s.spot,-s.time*3.1,s.time*5.2)
    x=clamp(s.spot+delta+(z<0?1.6:-1.6),-.75,100.75)
   }
   const hide=(marker&&(s.kick||s.tryPlay||(motion==='gain'?s.distance<=1.05||x>=99.999:motion!=='down'+s.down)))||
      (cam.y<3.7&&Math.hypot(x-cam.x,z-cam.z)<3.15)
   if(!hide){
    const toward=Math.atan2(s.ball.x-x,s.ball.z-z)-a
    const turn=Math.atan2(Math.sin(toward),Math.cos(toward))
    if(!marker)a+=clamp(turn,-1.23,1.23)*(motion==='turn'?.57:1)
    obj.rotation.set(-Math.PI/2,0,0)
    obj.position.set(x,.017,z);obj.scale.set(1,1,1);obj.updateMatrix()
    shadows.setMatrixAt(n++,obj.matrix)
    obj.rotation.set(0,a,0)
    obj.position.y=0;obj.scale.setScalar(height);obj.updateMatrix()
   }
   for(const p of g.pieces)batches[p.kind].setMatrixAt(p.slot,hide?collapsed:tmp.multiplyMatrices(obj.matrix,p.local))
  }
  shadows.count=n
  shadows.instanceMatrix.needsUpdate=true
  for(const mesh of batches)mesh.instanceMatrix.needsUpdate=true
 }
}
