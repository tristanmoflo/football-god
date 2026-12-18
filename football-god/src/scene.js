import {pairLabels} from './pairLabels.js'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {createAthlete} from './athlete'
import {lighting} from './lighting'
import {buildStadium} from './stadium'
import {club, startAt, positionOf} from './data'
const clamp=T.MathUtils.clamp
const kit={
 SF:{primary:'#f4f2ec',secondary:'#bd0927',helmet:'#cfab68',pants:'#d6ae70'},
 LAC:{primary:'#229dd8',secondary:'#fed12a',helmet:'#f7faff',pants:'#ffc51a'},
 SEA:{primary:'#152943',secondary:'#98e445',helmet:'#152943',pants:'#152943'},
 MIA:{primary:'#f5f5f2',secondary:'#007f85',helmet:'#f7f7fa',pants:'#009496'},
 DEN:{primary:'#f6f7fa',secondary:'#182d47',helmet:'#1d3352',pants:'#152944'},
 WAS:{primary:'#f9f8ef',secondary:'#6d1527',helmet:'#68192e',pants:'#eeb82d'},
 MIN:{primary:'#f9f8f6',secondary:'#522880',helmet:'#4f2881',pants:'#f3f2ef'},
 DAL:{primary:'#f7f7f6',secondary:'#224384',helmet:'#b7c3ce',pants:'#b3c5cd'},
 ARI:{primary:'#f9f8f6',secondary:'#911830',helmet:'#f5f4ed',pants:'#f3f2ef'},
 ATL:{primary:'#191a20',secondary:'#f7f5f0',helmet:'#b41325',pants:'#fcf9f1'},
 LV:{primary:'#f8f8f8',secondary:'#15191c',helmet:'#bfc3c5',pants:'#aaadb2'},
 LAR:{primary:'#1241ba',secondary:'#ffcd10',helmet:'#1746ae',pants:'#ffca20'}
}
function free(o){
 o.traverse(a=>{a.geometry?.dispose();a.material?.map?.dispose();a.material?.dispose();a.dispose?.()})
}
function badge(name,team,x,y){
 const node=document.createElement('button')
 node.className='actorTag '+(team==='SF'?'red':'blue')
 node.textContent=name
 node.style.left=x+'px';node.style.top=y+'px'
 return node
}
export function setup(el,select,sync=null){
 const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFShadowMap
 renderer.setPixelRatio(Math.min(devicePixelRatio,2))
 const canvas=renderer.domElement
 el.appendChild(canvas)
 const scene=new T.Scene()
 scene.background=new T.Color(0xb6d7ef)
 scene.fog=new T.FogExp2(0xd3e2ee,.006)
 const cam=new T.PerspectiveCamera(38,1,.15,400)
 const controls=new OrbitControls(cam,canvas)
 controls.maxPolarAngle=Math.PI*.483
 controls.minDistance=3;controls.maxDistance=105
 controls.enablePan=false
 const field=buildStadium(scene)
 const shadowCanvas=document.createElement('canvas')
 shadowCanvas.width=shadowCanvas.height=96
 const ctx=shadowCanvas.getContext('2d')
 const shade=ctx.createRadialGradient(48,48,0,48,48,48)
 shade.addColorStop(0,'rgba(2,10,8,.64)')
 shade.addColorStop(.52,'rgba(5,10,8,.29)')
 shade.addColorStop(1,'rgba(4,8,5,0)')
 ctx.fillStyle=shade;ctx.fillRect(0,0,96,96)
 const contactMap=new T.CanvasTexture(shadowCanvas)
 const shadeMaterial=new T.MeshBasicMaterial({map:contactMap,transparent:true,depthWrite:false})
 const shoeShadow=new T.PlaneGeometry(1.6,1.16)
 function clearActors(){
  stage.traverse(o=>{
   if(o.geometry===shoeShadow)return
   o.geometry?.dispose()
   if(o.material?.isMeshBasicMaterial)o.material.dispose()
  })
  stage.clear()
 }
 const {key:light,set:illuminate}=lighting(scene,field)
 let showLabels=true
 const stage=new T.Group()
 scene.add(stage)
 let tags=[],focus,mode,camPos,selection,ptr,landmarks=[],framingPair=false
 let applying=false,orbiting=false,baseDistance=1
 function applyOrbit({direction,zoom}){
  if(!focus)return
  applying=true
  cam.position.copy(direction).multiplyScalar(baseDistance*zoom).add(focus)
  controls.update()
  applying=false
 }
 if(sync)sync.attach(applyOrbit)
 controls.addEventListener('start',()=>{orbiting=true})
 controls.addEventListener('end',()=>{orbiting=false})
 function draw(){
  if(sync&&orbiting&&!applying){
   const v=cam.position.clone().sub(focus)
   sync.send({zoom:v.length()/baseDistance,direction:v.normalize()})
  }
  renderer.render(scene,cam)
  if(framingPair){
   const w=el.clientWidth,h=el.clientHeight
   const visible=[]
   for(const {point,element} of tags){
    const p=point.clone().project(cam)
    const x=(1+p.x)*w/2,y=(1-p.y)*h/2
    element.hidden=!showLabels||Math.abs(p.z)>1||x<0||x>w||y<0||y>h
    if(!element.hidden)visible.push({element,x,y,w:element.offsetWidth})
   }
   const boxes=pairLabels(visible,w,h)
   visible.forEach(({element,x,y},i)=>{
    const anchor=boxes[i],dx=x-anchor.x,dy=y-anchor.y
    element.style.left=anchor.x+'px'
    element.style.top=anchor.y+'px'
    element.style.setProperty('--leader',Math.hypot(dx,dy)+'px')
    element.style.setProperty('--tilt',Math.atan2(-dx,dy)+'rad')
   })
   return
  }
  const occupied=[]
  for(const t of tags){
   const p=t.point.clone().project(cam)
   const x=(1+p.x)*el.clientWidth/2,y=(1-p.y)*el.clientHeight/2-(mode==='Overhead'?17:0)
   const show=showLabels&&x>45&&x<el.clientWidth-45&&y>59&&y<el.clientHeight-30&&p.z<1&&!occupied.some(([a,b])=>Math.abs(a-x)<104&&Math.abs(b-y)<33)
   t.element.hidden=!show
   if(show){
    t.element.style.left=x+'px';t.element.style.top=y+'px'
    occupied.push([x,y])
   }
  }
 }
 function resize(){
  const w=el.clientWidth,h=el.clientHeight
  if(w*h===0)return
  renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()
  if(camPos)align()
 }
 const observer=new ResizeObserver(resize)
 observer.observe(el)
 controls.addEventListener('change',draw)
 function align(){
  let zoom=Math.max(1,1.35/cam.aspect)
  if(!selection&&landmarks.length&&(framingPair||mode!=='Low')){
   // Fit the top and bottom of each visible figure in camera space.
   const axis=camPos.clone().normalize()
   const right=new T.Vector3().crossVectors(cam.up,axis).normalize()
   const up=new T.Vector3().crossVectors(axis,right)
   const lens=Math.tan(T.MathUtils.degToRad(cam.fov/2))
   const distance=Math.max(...landmarks.map(pt=>{
    const v=pt.clone().sub(focus)
    return v.dot(axis)+Math.max((Math.abs(v.dot(right))+.6)/(.93*cam.aspect),(Math.abs(v.dot(up))+(framingPair?.79:.5))/(framingPair?.65:.79))/lens
   }))
   zoom=Math.max(1,distance/camPos.length())
  }
  baseDistance=camPos.length()*zoom
  cam.position.copy(camPos).multiplyScalar(zoom).add(focus)
  controls.target.copy(focus)
  controls.enableRotate=mode!=='Overhead'
  const orbit=sync?.last?.()
  if(orbit)applyOrbit(orbit)
  else controls.update()
  draw()
 }
 function mark(x,color,width=.15){
  const m=new T.Mesh(new T.PlaneGeometry(width,53.3),new T.MeshBasicMaterial({color,transparent:true,opacity:.91}))
  m.rotation.x=-Math.PI/2;m.position.set(x,.018,0);stage.add(m)
 }
 function load(row,frame,view,selected,lines,shared){
  for(const tag of tags)tag.element.remove()
  tags=[]
  clearActors()
  mode=view;selection=selected
  const start=startAt(row)
  const points=frame?.[3]||[]
  framingPair=!!shared&&!selected
  const subjects=framingPair?[shared.a.point,shared.b.point]:points
  const xs=subjects.map(p=>p[2]),zs=subjects.map(p=>p[3]-80/3)
  const center=list=>(Math.max(...list)+Math.min(...list))/2
  let d=xs.length?center(xs):0,z=zs.length?center(zs):0
  const subject=points.find(p=>p[0]+p[1]===selected)
  if(subject){d=subject[2];z=subject[3]-80/3}
  const x=(start??50)+d
  focus=new T.Vector3(x,points.length?.86:0,z)
  const span=xs.length?Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...zs)-Math.min(...zs)):0
  const scale=subject ? .42 : points.length ? clamp(span/18,.56,1.38) : 1.52
  camPos=(mode==='Overhead'?new T.Vector3(0,points.length?25:87,.01):
    mode==='End zone'?new T.Vector3(-17,7,.001):
    mode==='Low'?new T.Vector3(-10.5,3.75,9):
    new T.Vector3(-9,6.15,14)).multiplyScalar(mode==='Overhead'&&!points.length?1:scale)
  light.target.position.set(x,0,z)
  light.position.set(x-23,36,z-16)
  if(start!=null&&lines){
   mark(start,'#30bfff')
   if(+row.dist>0)mark(Math.min(start+Number(row.dist),100),'#ffdc20')
   if(!points.length&&row.y!=null&&row.y!==0&&!row.exclude){
    mark(clamp(start+row.y,0,100),'#c1fa4b',.23)
   }
  }
  const priorities=[];landmarks=[]
  for(const [team,n,dep,lat] of points){
   const off=club(team)===club(row.t),f=frame[0]
   const role=positionOf(row,team,n)
   const qb=off&&['QB','P'].includes(role)
   const trench=['C','G','T','LG','LT','RG','RT','OL','DL','DE','DT','NT','LS','C/G','T/G','G/T','G/C'].includes(role)
   const target=off&&['WR','TE','RB','FB'].includes(role)&&row.mentions?.some(m=>m[0]===team&&+m[1]===+n&&m[3].split('|').includes('receiver'))
   const kicking=off&&row.k==='FG'
   const returning=row.k==='FG'&&row.frames.some(p=>p[0]==='Return')&&['Loose ball','Return','Down'].includes(f)
   const down=qb&&role==='QB'&&(f==='Knee down'||(f==='Contact'&&row.frames.some(p=>p[0]==='Knee down')))
   const stance=returning?'run':down?'kneel':kicking&&role==='P'&&['Setup','Snap','Kick'].includes(f)?'hold':kicking&&role==='K'&&f==='Kick'?'kick':qb?'qb':trench&&Math.abs(dep)<=8?'line':f==='Setup'?(off?'set':'cover'):target&&['Contest','Pylon','Catch'].includes(f)?'catch':'run'
   let uniform=kit[club(team)]
   if(team==='SF'&&['MIA','WAS','DEN','LV','ARI','MIN'].includes(club(row.opp)))uniform={...uniform,primary:'#b90d25',secondary:'#fffaf5'}
   if(team==='SF'&&row.opp==='DAL')uniform={...uniform,primary:'#b90d25',secondary:'#fffaf5',pants:'#f9f9f9'}
   if(team==='SF'&&row.opp==='LAC')uniform={...uniform,pants:'#f9f9f9'}
   if(row.season===2026&&+row.w===14)uniform=team==='SF'?{...uniform,primary:'#19181b',secondary:'#e11635',pants:'#222126'}:{...uniform,primary:'#fafcfb',secondary:'#194cb8',pants:'#194cb8'}
   const actor=createAthlete({...uniform,number:n,pose:stance,seed:n+1})
   actor.position.set(start+dep,0,lat-80/3)
   if(!off||returning)actor.rotation.y=Math.PI
   actor.userData.key=team+n
   stage.add(actor)
   const paired=framingPair&&subjects.some(p=>p[0]===team&&p[1]===n)
   const ink=paired?(team==='SF'?'#c3fc49':'#71dffb'):null
   if(!framingPair||paired)landmarks.push(actor.position.clone(),actor.position.clone().add(new T.Vector3(0,2,0)))
   const contact=new T.Mesh(shoeShadow,shadeMaterial)
   contact.position.set(actor.position.x,.016,actor.position.z)
   contact.rotation.x=-Math.PI/2
   contact.renderOrder=-1
   stage.add(contact)
   const halo=new T.Mesh(new T.RingGeometry(.46,paired?.61:.51,64),new T.MeshBasicMaterial({color:ink||(team+n===selected?'#c1fa4b':team==='SF'?'#ff4c4e':'#75bcff'),transparent:true,opacity:paired?1:.69}))
   halo.rotation.x=-Math.PI/2;halo.position.copy(actor.position);halo.position.y=.022;stage.add(halo)
   const found=row.observations?.find(a=>a[0]===team&&+a[1]===+n)
   const text=n+'  '+(found?found[2].replace(/ (?:Jr|Sr|II|III|IV|V)\.?$/i,'').split(' ').at(-1):team)
   if(framingPair&&!paired)continue
   const priority=paired||selected===team+n?0:qb||row.mentions?.some(m=>club(m[0])===club(team)&&+m[1]===n)?1:2
   priorities.push({actor,priority,text,team,ink})
  }
  for(const {actor,priority,text,team,ink} of priorities.sort((a,b)=>a.priority-b.priority)){
   if(priority===2&&mode!=='Overhead'&&tags.length>=2)continue
   const element=badge(text,team,0,0)
   if(ink){
    element.classList.add('paired')
    element.style.borderColor=ink
    element.style.color=ink
   }
   element.onclick=()=>select(actor.userData.key)
   el.appendChild(element)
   tags.push({point:actor.position.clone().add(new T.Vector3(0,2.28,0)),element})
  }
  resize()
 }
 function hit(e){
  if(!ptr||Math.hypot(e.clientX-ptr.x,e.clientY-ptr.y)>4)return
  const box=canvas.getBoundingClientRect()
  const ray=new T.Raycaster()
  ray.setFromCamera(new T.Vector2(2*(e.clientX-box.left)/box.width-1,1-2*(e.clientY-box.top)/box.height),cam)
  let obj=ray.intersectObjects(stage.children.filter(a=>a.userData.key),true)[0]?.object
  while(obj&&!obj.userData.key)obj=obj.parent
  if(obj)select(obj.userData.key)
  else if(selection)select('')
 }
 canvas.onpointerdown=e=>ptr={x:e.clientX,y:e.clientY};canvas.onpointerup=hit
 // Pan the camera across a still. Never interpolate a player's coordinates.
 function pan(ms){
  if(!landmarks.length||mode==='Overhead'||matchMedia('(prefers-reduced-motion: reduce)').matches)return
  let id
  const initial=cam.position.clone().sub(focus),up=new T.Vector3(0,1,0),start=performance.now()
  function stop(){cancelAnimationFrame(id);controls.removeEventListener('start',stop)}
  function animate(t){
   const u=Math.min(1,(t-start)/ms)
   cam.position.copy(initial).applyAxisAngle(up,.11*Math.sin(Math.PI*u)).add(focus)
   controls.update()
   if(u<1)id=requestAnimationFrame(animate)
  }
  controls.addEventListener('start',stop)
  id=requestAnimationFrame(animate)
  return stop
 }
 return {load,align,pan,settings(night,labels){illuminate(night);showLabels=labels;draw()},dispose(){
  observer.disconnect();controls.dispose();clearActors();free(field);light.shadow.dispose()
  contactMap.dispose();shadeMaterial.dispose();shoeShadow.dispose()
  sync?.attach(null)
  renderer.dispose();renderer.forceContextLoss();canvas.remove();for(const tag of tags)tag.element.remove()
 }}
}
