import {blockCamera} from './blockStudy.js'
import {blockArt} from './blockArt.js'
import {readCamera,drawLanes} from './laneCamera.js'
import {impactCamera,impactPlan} from './impact.js'
import {splitCamera} from './splitCamera.js'
import {lineView,rushOverlay} from './rushCam.js'
import {aperture} from './aperture.js'
import {playerCamera} from './playerLens.js'
import {createTurf} from './turf'
import {football} from './football'
import * as T from 'three'
import {buildStadium} from '../stadium'
import {lighting} from '../lighting'
import {createAthlete} from '../athlete'
import {calls} from './engine'
import {movement,visualBall} from './motion.js'
import {createBoards} from './board.js'
import {sidelines} from './sideline.js'
import {broadcast} from './broadcast.js'
import {wearer,helmetPose,cage,fitCage,helmetShadow,setMounted} from './helmet.js'
import {overhead,spacingLayer} from './spacing.js'
const colors=[
  {primary:'#c51a37',secondary:'#fff5da',helmet:'#bda064',pants:'#e5bf74'},
  {primary:'#f7f8ff',secondary:'#102842',helmet:'#192b4b',pants:'#162d53'}
]
const {clamp}=T.MathUtils
const up=new T.Vector3(0,1,0)
const xAxis=new T.Vector3(1,0,0)
const mat=(color,opacity=1)=>new T.MeshBasicMaterial({color,opacity,transparent:opacity<1,depthWrite:opacity===1})
function plane(width,height,material,y){
  const mesh=new T.Mesh(new T.PlaneGeometry(width,height),material)
  mesh.rotation.x=-Math.PI*.5;mesh.position.y=y
  return mesh
}
function routeArt(s){
  const group=new T.Group()
  const routes=calls[s.concept].run?[s.paths[4]]:s.paths
  for(const path of routes){
    const hot=!!s.adjustment?.routes[s.paths.indexOf(path)+1]
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i]
      const dx=b.x-a.x,dz=b.z-a.z
      const length=Math.hypot(dx,dz)
      const yaw=Math.atan2(-dz,dx)
      const m=plane(length+.05,hot?.23:.125,mat(hot?'#ffb73d':'#e5ff83',hot?1:.87),hot?.052:.049)
      m.rotation.order='YXZ';m.rotation.y=yaw
      m.position.x=(a.x+b.x)/2;m.position.z=(a.z+b.z)/2
      group.add(m)
      if(i===path.length-1){
        const point=new T.Mesh(new T.ConeGeometry(hot?.55:.37,1.08,4),mat(hot?'#ffc654':'#d1ff57'))
        point.rotation.order='YXZ';point.rotation.z=-Math.PI/2;point.rotation.y=yaw
        point.position.set(b.x,.055,b.z);point.scale.z=.12
        group.add(point)
      }
    }
  }
  return group
}
function free(group,materials=true){
  group.traverse(o=>{
    o.geometry?.dispose()
    if(materials){
      o.material?.map?.dispose();o.material?.alphaMap?.dispose();o.material?.dispose()
    }
    if(o.isInstancedMesh)o.dispose()
  })
}
export function gameView(el,initial){
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
  const canvas=renderer.domElement
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  let glass
  const scene=new T.Scene()
  scene.background=new T.Color(0xb6d7ef);scene.fog=new T.FogExp2(0xd3e2ee,.006)
  const cam=new T.PerspectiveCamera(43,1,.12,380)
  scene.add(cam)
  const mask=cage(cam)
  const field=buildStadium(scene),lights=lighting(scene,field)
  lights.key.shadow.mapSize.set(1024,1024)
  lights.key.shadow.camera.layers.enable(helmetShadow)
  let inverted=!!(initial.game&&initial.defend)
  const createSquads=()=>initial.players.map(p=>{
    const actor=createAthlete({...colors[+((p.i>=11)!==inverted)],number:p.number,seed:7+p.i,pose:'live'})
    if(p.i>=6&&p.i<15)actor.scale.set(1.13,1.025,1.13)
    scene.add(actor)
    return actor
  })
  let actors=createSquads()
  const turf=createTurf(scene,field)
  const contact=document.createElement('canvas')
  contact.width=contact.height=96
  const pen=contact.getContext('2d')
  const shade=pen.createRadialGradient(48,48,1,48,48,48)
  shade.addColorStop(0,'rgba(2,7,10,.63)')
  shade.addColorStop(.46,'rgba(4,9,10,.38)')
  shade.addColorStop(1,'rgba(4,9,10,0)')
  pen.fillStyle=shade;pen.fillRect(0,0,96,96)
  const contactMap=new T.CanvasTexture(contact)
  const contactMat=new T.MeshBasicMaterial({map:contactMap,transparent:true,depthWrite:false})
  const layer=new T.Group()
  const boards=createBoards(layer)
  const placeCrew=sidelines(layer,colors,contactMat)
  const shadows=actors.map(()=>plane(1.64,1.34,contactMat,.015))
  const teaching=el.querySelector('[data-short-spot]')
  const edge=new T.Mesh(new T.RingGeometry(.8,1,48),mat('#ffbb43'))
  edge.rotation.x=-Math.PI*.5
  layer.add(edge)
  const highlight=new T.Mesh(new T.RingGeometry(.62,.705,48),mat('#c6ff4b'))
  highlight.rotation.x=-Math.PI*.5
  const los=plane(.105,53.33,mat('#4edbfb',.8),.025),gain=plane(.145,53.33,mat('#ffda3e',.96),.029)
  const ball=football(),shadow=plane(.65,.47,contactMat,.022)
  const firstTouch=plane(.042,4.2,mat('#77ceff',.85),.043)
  const progress=plane(.045,4.2,mat('#b9fb46',.98),.047)
  layer.add(los,gain,...shadows,highlight,ball,shadow,firstTouch,progress)
  // Use only simulated flight samples that have already happened. The path
  // ends on the last airborne frame, including an early interception.
  const trail=new T.InstancedMesh(new T.SphereGeometry(.052,8,6),mat('#d3ff64',.94),80)
  trail.frustumCulled=false
  const trailNode=new T.Object3D()
  const catchMarker=new T.Mesh(new T.RingGeometry(.8,.87,48),mat('#f9d363',.92))
  catchMarker.rotation.x=-Math.PI*.5
  layer.add(trail,catchMarker)
  scene.add(layer)
  const spacing=spacingLayer(layer),overlay=rushOverlay(layer),markBlocks=blockArt(layer)
  const aim=new T.Vector3(),eye=new T.Vector3(),temp=new T.Vector3(),target=new T.Vector3()
  let w=1,h=1,lastNight,paths,showing,lastTime=0,lastView,lastState
  const badges=[...el.querySelectorAll('[data-player]')]
  let paired=false
  function resize(){
    if(paired)return
    w=el.clientWidth||1;h=el.clientHeight||1
    renderer.setPixelRatio(Math.min(1.5,devicePixelRatio,Math.sqrt(2350000/(w*h))))
    renderer.setSize(w,h,false);cam.aspect=w/h
    cam.updateProjectionMatrix()
    if(lastState)draw(...lastState.args,true,lastState.options)
  }
  function draw(s,view,night,trace=false,frames=null,match=null,focus=0,reset=false,options={}){
    const {pending=false,pan=0}=options
    if(!options.split){
      lastState={args:[s,view,night,trace,frames,match,focus],options}
      if(paired)return
    }
    const read=options.read
    const study=options.block
    if(study)view='Inspect'
    else if(read)view='Read'
    markBlocks(s,study,options.leadIn)
    const first=view==='Helmet'
    const mounted=first?wearer(s):-1
    const measuring=view==='Spacing'&&!!frames&&!s.kick
    spacing(s,measuring?frames:null,focus)
    const isolated=view==='Player cam'&&frames?.length>0&&options.lens
    const passRush=view==='Pass rush'&&frames?.length>0&&!s.kick
    const rush=options.rush??11
    overlay(s,passRush?frames:null,rush)
    const hit=view==='Tackle cam'&&impactPlan(options.tape||frames)
    const directing=(view==='Broadcast'||view==='Tackle cam')&&frames?.length>0
    if(directing||passRush)trace=false
    const ready=s.phase==='ready'
    if(!!(s.game&&s.defend)!==inverted){
      inverted=!inverted
      for(const actor of actors){scene.remove(actor);free(actor,false)}
      actors=createSquads()
    }
    if(lastNight!==night){lights.set(night);lastNight=night}
    if(!options.split&&showing!==s.paths){
      if(paths){scene.remove(paths);free(paths)}
      paths=routeArt(s)
      scene.add(paths);showing=s.paths
      reset=true
    }
    if(paths)paths.visible=ready&&!pending&&!s.defend&&!s.kick&&!directing
    los.visible=gain.visible=!s.kick&&!directing&&!isolated
    highlight.visible=los.visible&&!study&&!passRush&&!measuring&&!isolated
    los.position.x=s.spot;gain.position.x=s.spot+s.distance
    progress.visible=!!(hit&&s.contact)
    firstTouch.visible=progress.visible&&s.progress-s.contact.x>.075
    if(progress.visible){
      const cross=clamp(s.contact.z,-24.56,24.56)
      progress.position.set(clamp(s.progress,0,100),.047,cross)
      firstTouch.position.set(s.contact.x,.043,cross)
    }
    visualBall(s,ball.position)
    for(const p of s.players){
      const actor=actors[p.i]
      actor.visible=shadows[p.i].visible=!isolated?.solo||isolated.player===p.i
      actor.position.set(p.x,0,p.z)
      actor.rotation.y=p.heading
      actor.userData.move(movement(s,p,ball.position))
      setMounted(actor,p.i===mounted)
      shadows[p.i].position.set(p.x,.015,p.z)
    }
    const tracked=s.players[s.carrier>=0?s.carrier:s.target]
    const selected=s.defend?s.players[s.defender]:tracked
    highlight.position.set(selected.x,.046,selected.z)
    shadow.position.set(ball.position.x,.022,ball.position.z)
    trail.count=0
    catchMarker.visible=false
    if(s.throw){
      const {a,b,t,duration}=s.throw
      if(trace){
        const u=Math.min(1,(s.time-t)/duration)
        const n=Math.min(80,Math.floor(u*duration*38))
        for(let i=0;i<n;i++){
          const q=i*u/n
          trailNode.position.set(a.x+(b.x-a.x)*q,a.y+(b.y-a.y)*q+5.364*duration*duration*q*(1-q),a.z+(b.z-a.z)*q)
          trailNode.updateMatrix()
          trail.setMatrixAt(i,trailNode.matrix)
        }
        trail.count=n
        trail.instanceMatrix.needsUpdate=true
        if(u===1&&s.catchTime!=null){
          catchMarker.visible=true
          catchMarker.position.set(b.x,.055,b.z)
        }
      }
      temp.set(b.x-a.x,b.y-a.y+5.364*duration*(duration-2*(s.time-t)),b.z-a.z).normalize()
      ball.quaternion.setFromUnitVectors(xAxis,temp);ball.rotateX((s.time-t)*44)
    }else ball.rotation.set(.1,.22,-.1)
    // The spiral ends at possession. Tuck it with the carrier as he turns.
    if(s.carrier>=0&&(s.catchTime!=null||s.phase==='contact')){
      ball.rotation.set(.28,tracked.heading-.22,.34-.47*(s.collapse||0),'YXZ')
    }
    if(s.kick)ball.rotation.set(0,0,(s.kick.kind==='Punt'?0:Math.PI*.5)-Math.max(0,s.time-s.kick.start)*27)
    const flight=s.phase==='flight'
    const follow=(s.phase==='carry'||s.phase==='contact'||s.phase==='dead')&&s.carrier>=0
    const qb=s.players[0]
    const x=flight?s.ball.x:follow?tracked.x:qb.x+4
    const z=flight?s.ball.z:follow?tracked.z:qb.z*.55
    const inPlay=flight||follow
    const offset=Math.min(1.8,Math.max(1,1.76/cam.aspect))
    const close=view==='Pocket'
    const distance=(inPlay?10:close?10.9:19.2)*offset
    const look=follow?3.2:flight?2.2:3.85
    target.set(x+look,inPlay&&flight?s.ball.y*.53:.58,z)
    eye.set(x-distance,(inPlay?5.25:close?3.8:8.25)*offset,z)
    if(view==='Wide'&&!inPlay){
      // Keep both outside targets in frame. Near our goal or in portrait,
      // gain distance vertically so the camera never crosses the back wall.
      const need=calls[s.concept].run&&!teaching?Math.max(16,21/cam.aspect):Math.max(21,46/cam.aspect)
      const behind=Math.min(need*.925,31,Math.max(7,x+8.7))
      eye.set(x-behind,Math.sqrt(Math.max(8.5**2,need**2-behind**2))+1.35,z)
    }
    if(s.defend){
      // Look through the secondary toward the offense. Keep the selected
      // defender and the action in view unless the player chooses a tight angle.
      const focusX=inPlay?x:s.spot+2.5
      const focusZ=inPlay?z:0
      const cx=close?selected.x:(focusX+selected.x)*.5
      const cz=close?selected.z:(focusZ+selected.z)*.5
      const span=Math.hypot((selected.x-focusX)*.72,(selected.z-focusZ)/cam.aspect)
      const reach=close?9*offset:Math.max(inPlay?15*offset:Math.max(24,46/cam.aspect),span*1.72+8)
      const back=Math.max(.4,Math.min(31,reach*.88,108.7-cx))
      const lift=Math.sqrt(Math.max(0,reach**2-back**2))
      target.set(cx-(close?4.8:1.6),.7,cz)
      eye.set(cx+back,lift+1,cz)
    }
    if(view==='Sky'){
      const mid=s.defend?(x+selected.x)/2:x+4
      target.set(mid,0,z);eye.set(mid+(s.defend?.01:-.01),Math.max(40,52/cam.aspect),z)
    }
    if(view==='Sideline'){
      target.set(x+3,1,z);eye.set(x-4,10,z+23*offset)
    }
    if(view==='Field level'){
      const fx=s.phase==='flight'?s.ball.x:tracked.x,fz=s.phase==='flight'?s.ball.z:tracked.z
      const dir=s.defend?1:-1
      target.set(fx,flight?s.ball.y:.97-.4*(s.collapse||0),fz)
      const scale=cam.aspect<1?1.32:1
      eye.set(fx+dir*4.15*scale,2.1,fz-dir*5.45*scale)
      if(eye.x>109){eye.y+=eye.x-109;eye.x=109}
    }
    if(view==='Ball cam'){
      // Anchor every replay sample to the ball so a seek cannot accumulate
      // lag. Frame the release and the catch wider than the spiral itself.
      let dx=1,dz=0,distance=4
      if(s.throw){
        const {a,b,t,duration}=s.throw
        const reach=Math.hypot(b.x-a.x,b.z-a.z)||1
        dx=(b.x-a.x)/reach;dz=(b.z-a.z)/reach
        const travel=clamp((s.time-t)/duration,0,1)
        const widen=Math.abs(2*travel-1)**3
        distance=1.18+2.7*widen
      }
      const d=distance*(cam.aspect<1?1.26:1)
      target.copy(ball.position)
      eye.set(target.x+(-dx*.65-dz*.72)*d,target.y+.33*d,target.z+(-dz*.65+dx*.72)*d)
      if(eye.x>109){eye.y+=eye.x-109;eye.x=109}
    }
    if(s.kick&&view!=='Sky'&&view!=='Sideline'&&view!=='Ball cam'){
      const k=s.kick
      const t=clamp(s.time-k.start,0,k.duration)
      const reach=t/k.duration
      const lift=Math.max(0,s.ball.y)
      const zoom=cam.aspect<1?1.32:1
      eye.set(k.launch-10*zoom+reach*((s.ball.x-k.launch)*.67+4*zoom),4.7+lift*.83,2.4*(1-reach))
      target.set(Math.max(k.launch+4,s.ball.x+3),Math.max(1.6,s.ball.y+.7),s.ball.z)
    }
    if(view==='Follow'||view==='Locked')splitCamera(s,view==='Locked'?options.other:null,cam.aspect,eye,target)
    if(read)readCamera(s,read,cam.aspect,eye,target)
    if(study)blockCamera(s,study,cam.aspect,eye,target)
    if(measuring)overhead(s,cam.aspect,eye,target)
    if(!measuring&&eye.x< -9.4){eye.y+=-9.4-eye.x;eye.x=-9.4}
    const fov=hit?impactCamera(s,hit,cam.aspect,eye,target,options.angle):passRush?lineView(s,rush,options.rushAspect??cam.aspect,eye,target,options.other,options.otherRush):first?helmetPose(s,actors[mounted].userData.helmet,cam.aspect,eye,target,pan):
      isolated?playerCamera(s,isolated,cam.aspect,eye,target,renderer.domElement.clientHeight):directing?broadcast(frames,s,cam.aspect,eye,target):43
    const near=first?.044:.12
    if(cam.fov!==fov||cam.near!==near){cam.fov=fov;cam.near=near;cam.updateProjectionMatrix()}
    mask.visible=first
    if(first)fitCage(mask,cam)
    const jump=!!study||!!read||passRush||first||!!isolated||measuring||directing||view==='Ball cam'||reset||lastView!==view||ready||s.time<lastTime||Math.abs(lastTime-s.time)>.16
    const alpha=jump?1:1-Math.exp(-(view==='Field level'?18:9)*Math.abs(lastTime-s.time))
    cam.position.lerp(eye,alpha);aim.lerp(target,alpha)
    cam.up.copy(up)
    cam.lookAt(aim)
    // Project the edge marker with this frame's view after a phone rotates.
    cam.updateMatrixWorld()
    if(read)drawLanes(s,read,el.querySelector('.readPaths'),cam,temp,w,h)
    const focusX=study||isolated||passRush||hit?target.x:x,focusZ=study||isolated||passRush||hit?target.z:z
    lights.key.target.position.set(focusX,0,focusZ)
    lights.key.position.set(focusX-21,35,focusZ-16)
    turf.draw(cam,actors,s)
    const post=!frames&&s.verdict&&match?.after
    boards(post?{...s,time:0,scoreboard:post,spot:post.spot,down:post.down,distance:post.distance,tryPlay:post.tryPlay,pendingTry:post.tryPlay,defend:post.awayBall,kick:null}:
      {...s,scoreboard:match?.m||null})
    placeCrew(s,cam.position)
    edge.visible=!!teaching&&!frames&&ready
    if(teaching&&!options.split){
      const key=s.players[+teaching.dataset.shortSpot]
      edge.position.set(key.x,.073,key.z)
      temp.set(key.x,2.38,key.z).project(cam)
      teaching.hidden=!edge.visible||Math.abs(temp.x)>.88||Math.abs(temp.y)>.85||temp.z>1
      teaching.style.left=w*(temp.x+1)/2+'px'
      teaching.style.top=clamp(h*(1-temp.y)/2,80,h-44)+'px'
    }
    if(!options.split&&(isolated?.depth||directing)){
      glass??=aperture(renderer)
      glass.render(scene,cam,aim)
    }else renderer.render(scene,cam)
    lastView=view;lastTime=s.time
    if(options.split)return
    const label=el.querySelector('[data-defender]')
    if(label){
      temp.set(selected.x,2.38,selected.z).project(cam)
      label.style.left=clamp(w*(temp.x+1)/2,56,w-56)+'px'
      label.style.top=clamp(h*(1-temp.y)/2,69,h-49)+'px'
      label.hidden=passRush||first||!!isolated||measuring||directing||!s.defend||s.phase==='dead'
    }
    const marks=[]
    const showPins=!passRush&&!(teaching&&ready)&&!isolated&&!measuring&&!directing&&!s.kick&&!s.defend&&!calls[s.concept].run&&['ready','snap','fake','read'].includes(s.phase)
    const radar=showPins&&el.querySelector('.driveRadar')
    const mapLeft=radar?w-radar.clientWidth-37:w,mapTop=radar?h-radar.clientHeight-21:h
    // Protect helmets and torsos in screen space, including foreshortened
    // overhead views. Pin coordinates use the bottom centre of the button.
    const bodies=[]
    if(showPins)for(const p of s.players){
      temp.set(p.x,2.1,p.z).applyMatrix4(cam.matrixWorldInverse)
      if(temp.z>=-.12)continue
      const radius=clamp(.24*h*cam.projectionMatrix.elements[5]/-temp.z,6,38)
      temp.applyMatrix4(cam.projectionMatrix)
      const x=w*(temp.x+1)/2,y=h*(1-temp.y)/2
      temp.set(p.x,.55,p.z).project(cam)
      bodies.push({x,y,bottom:h*(1-temp.y)/2,radius})
    }
    for(const badge of badges){
      const i=+badge.dataset.player,p=s.players[i]
      if(!showPins){badge.hidden=true;continue}
      temp.set(p.x,2.38,p.z).project(cam)
      if(temp.z>1){badge.hidden=true;continue}
      const edge=temp.x<-1?'left':temp.x>1?'right':''
      if(badge.dataset.edge!==edge)badge.dataset.edge=edge
      const ax=clamp(w*(temp.x+1)/2,23,w-23),ay=clamp(h*(1-temp.y)/2,88,h-55)
      let left,top,best=Infinity
      for(const dy of [0,-22,-42,22,42,-64,64,-88,88])for(const dx of [0,-26,26,-44,44,-68,68,-92,92]){
        if(edge&&dx)continue
        const x=clamp(ax+dx,23,w-23),y=clamp(ay+dy,88,h-55)
        const cost=(x-ax)**2+(y-ay)**2+(dy>0?500:0)
        if(cost>=best||(x>mapLeft&&y>mapTop))continue
        if(marks.some(([a,b])=>Math.abs(a-x)<39&&Math.abs(b-y)<39))continue
        const cover=bodies.some(b=>Math.abs(b.x-x)<b.radius+17&&y>b.y-4&&y<b.bottom+35)
        const score=cost+(cover?22000:0)
        if(score<best){best=score;left=x;top=y}
      }
      badge.hidden=left==null
      if(badge.hidden)continue
      badge.style.left=left+'px';badge.style.top=top+'px'
      marks.push([left,top])
    }
  }
  // Temporarily move this canvas into the comparison. Render both tapes
  // with the same stadium, shadows and 22 rigs, without opening new WebGL
  // contexts. Each pane is a complete pose at the selected simulation tick.
  function sideBySide(stage){
    paired=true
    stage.prepend(canvas)
    let W=0,H=0
    return {
     show(pair,tapes,view,night,match,stacked){
      if(W!==stage.clientWidth||H!==stage.clientHeight){
       W=stage.clientWidth||1;H=stage.clientHeight||1
       renderer.setPixelRatio(Math.min(1.5,devicePixelRatio,Math.sqrt(2350000/(W*H))))
       renderer.setSize(W,H,false)
      }
      const left=Math.round(W/2),bottom=Math.floor(H/2)
      const panes=stacked?[[0,bottom,W,H-bottom],[0,0,W,bottom]]:[[0,0,left,H],[left,0,W-left,H]]
      // When dimensions are odd, frame both pockets for the narrower pane.
      const rushAspect=stacked?W/(H-bottom):Math.max(1,W-left)/H
      renderer.setScissorTest(true)
      try{
       panes.forEach((rect,i)=>{
        renderer.setViewport(...rect);renderer.setScissor(...rect)
        cam.aspect=rect[2]/Math.max(1,rect[3]);cam.updateProjectionMatrix()
        const frame=pair[i]
        // The trajectory layers retain their original 30 Hz sample
        // spacing, including the current intermediate physics tick.
        const trailFrames=tapes[i].frames.filter(f=>f.step%4===0||f===frame)
        draw(frame,view,night,true,trailFrames,match,frame.releaseInfo?.target||0,true,
          {split:true,tape:tapes[i].frames,other:pair[1-i],rush:tapes[i].rush,otherRush:tapes[1-i].rush,rushAspect})
       })
      }finally{
       renderer.setScissorTest(false)
       renderer.setViewport(0,0,W,H)
      }
     },
     dispose(){
      paired=false
      el.prepend(canvas)
      resize()
     }
    }
  }
  el.prepend(canvas)
  const observer=new ResizeObserver(resize);observer.observe(el)
  resize()
  return {draw,sideBySide,get facing(){return {x:aim.x-cam.position.x,z:aim.z-cam.position.z}},dispose(){
    observer.disconnect()
    if(paths)free(paths)
    turf.dispose()
    glass?.dispose()
    free(mask);free(field);free(layer)
    actors.forEach(a=>free(a,false))
    lights.key.shadow.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    canvas.remove()
  }}
}
