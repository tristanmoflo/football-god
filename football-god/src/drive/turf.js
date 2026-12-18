import * as T from 'three'

function sequence(seed){
  return ()=>{
    seed^=seed<<13
    seed^=seed>>>17
    seed^=seed<<5
    return (seed>>>0)/4294967296
  }
}

// Wrap a single tile of grass around the view. A blade moves only by whole
// tiles, with zero height at the seam, so its root stays put during a pan.
function blades(ground,random){
  const count=globalThis.matchMedia?.('(pointer: coarse)').matches?12288:36864
  const geometry=new T.InstancedBufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,0,1,0],3))
  geometry.setAttribute('normal',new T.Float32BufferAttribute([0,1,0,0,1,0,0,1,0],3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,.5,1],2))
  geometry.setAttribute('color',new T.Float32BufferAttribute([.55,.57,.53,.58,.61,.56,1.66,1.48,1.32],3))
  const seed=new Float32Array(count*4)
  for(let i=0;i<seed.length;i++)seed[i]=random()
  geometry.setAttribute('seedBlade',new T.InstancedBufferAttribute(seed,4))
  geometry.instanceCount=count
  const center=new T.Vector2(),forward=new T.Vector3()
  const material=ground.clone()
  material.vertexColors=true
  material.onBeforeCompile=(shader,renderer)=>{
    // Share the stadium's paint, floodlight falloff and shadow uniforms.
    ground.onBeforeCompile(shader,renderer)
    shader.uniforms.grassCenter={value:center}
    shader.vertexShader=`
      uniform vec2 grassCenter;
      attribute vec4 seedBlade;
    `+shader.vertexShader.replace('#include <project_vertex>',`
      vec2 root = 14.0 * (seedBlade.xy - floor(seedBlade.xy - grassCenter / 14.0 + .5));
      vec2 offset = root - grassCenter;
      float fade = 1.0 - smoothstep(19.0,48.5,dot(offset,offset));
      fade *= 1.0 - smoothstep(5.5,8.0,cameraPosition.y);
      if (abs(root.y)>26.67 || abs(root.x-50.0)>60.0) fade = 0.0;
      vec2 right = vec2(viewMatrix[0][0],viewMatrix[2][0]);
      vec2 lean = (seedBlade.zw - .5) * .028;
      vec2 span = right * position.x * (.005 + .005 * seedBlade.w);
      vec2 tip = root + (span + position.y * lean) * fade;
      transformed = vec3(tip.x,position.y * (.019 + .019 * seedBlade.z) * fade,tip.y);
      vMapUv = vec2((root.x+14.0)/128.0,.5-root.y/64.0);
      vColor.rgb *= .78 + seedBlade.w * .44;
      ${shader.uniforms.night?'pitch = transformed;':''}
      #include <project_vertex>
    `)
  }
  const mesh=new T.Mesh(geometry,material)
  mesh.name='Cut grass'
  mesh.receiveShadow=true
  mesh.frustumCulled=false
  function draw(cam){
    mesh.visible=cam.position.y<8
    if(!mesh.visible)return
    cam.getWorldDirection(forward)
    const reach=T.MathUtils.clamp(cam.position.y*1.25+3.9,5.5,10.5)
    center.set(cam.position.x+forward.x*reach,cam.position.z+forward.z*reach)
  }
  return {mesh,draw}
}

// Project the actual animated toe and heel onto the pitch. The pressure
// under each end falls away independently when a runner pushes off.
function soles(){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 foot;
      varying float pressure;
      void main(){
        foot=uv*2.0-1.0;
        pressure=mix(instanceColor.r,instanceColor.g,uv.x);
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);
      }`,
    fragmentShader:`
      varying vec2 foot;
      varying float pressure;
      void main(){
        float shade=max(0.0,1.0-dot(foot,foot));
        gl_FragColor=vec4(.025,.045,.035,shade*shade*pressure*.72);
      }`
  })
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),material,44)
  mesh.name='Cleat shadows'
  mesh.frustumCulled=false
  const heel=new T.Vector3(),toe=new T.Vector3(),m=new T.Matrix4(),shade=new T.Color()
  mesh.setColorAt(0,shade)
  mesh.instanceColor.setUsage(T.DynamicDrawUsage)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  let team,feet
  function draw(cam,actors){
    mesh.count=0
    mesh.visible=cam.position.y<26
    if(!mesh.visible)return
    if(team!==actors){
      team=actors
      feet=actors.map(a=>a.getObjectsByProperty('name','Cleat'))
    }
    for(let i=0;i<actors.length;i++){
      if(!actors[i].visible)continue
      const fade=1-T.MathUtils.smoothstep(cam.position.distanceToSquared(actors[i].position),225,676)
      if(!fade)continue
      for(let j=0;j<feet[i].length;j++){
        const boot=feet[i][j]
        boot.updateWorldMatrix(true,false)
        const side=j?1:-1
        heel.set(-.073,-.094,-.01*side).applyMatrix4(boot.matrixWorld)
        toe.set(.224,-.094,.029*side).applyMatrix4(boot.matrixWorld)
        const a=1-T.MathUtils.smoothstep(heel.y,.01,.18)
        const b=1-T.MathUtils.smoothstep(toe.y,.01,.18)
        if(!a&&!b)continue
        const dx=toe.x-heel.x,dz=toe.z-heel.z
        const length=Math.hypot(dx,dz)||.001
        const x=dx/length,z=dz/length,span=.127+length*.62
        m.set(x*span,0,-z*.157,(toe.x+heel.x)/2,
          0,1,0,.012,
          z*span,0,x*.157,(toe.z+heel.z)/2,
          0,0,0,1)
        mesh.setMatrixAt(mesh.count,m)
        mesh.setColorAt(mesh.count++,shade.setRGB(a*fade,b*fade,0))
      }
    }
    mesh.visible=mesh.count>0
    if(mesh.visible)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
  }
  return {mesh,draw}
}

// The contact and cleat effects share a batch. All launches use the
// simulation clock and fixed field coordinates so replay seeks stay exact.
function clippings(random){
  const mesh=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshLambertMaterial(),32)
  mesh.name='Turf spray'
  mesh.frustumCulled=false
  const chip=new T.Object3D()
  const flecks=Array.from({length:24},()=>({
    direction:random()*Math.PI*2,spread:random()*.29,delay:random()*.075,
    speed:.58+random()*1.64,lift:1.04+random()*1.18,size:.008+random()*.012,
    tint:new T.Color([0x3e622c,0x759342,0x533e29,0x314727][Math.floor(random()*4)])
  }))
  function tackle(cam,s){
    const c=s.contact
    if(!c||c.closing<3||cam.position.y>12||Math.abs(c.x-50)>49.9)return
    const force=T.MathUtils.clamp(c.closing/11,.44,1)
    for(const f of flecks){
      const t=s.time-c.from-f.delay
      const y=t*(f.lift*force-5.364*t)
      if(t<0||y<=0)continue
      const yaw=c.angle+f.direction,r=f.spread+f.speed*t*force
      chip.position.set(c.x+Math.cos(yaw)*r,y,c.z-Math.sin(yaw)*r)
      chip.rotation.set(yaw+t*18,t*29,yaw+t*7)
      chip.scale.set(f.size*1.4,f.size*.42,f.size*.61)
      chip.updateMatrix()
      mesh.setMatrixAt(mesh.count,chip.matrix)
      mesh.setColorAt(mesh.count++,f.tint)
    }
  }
  function scuff(cam,s){
    const a=s.scuff
    if(!a||s.time-a.from>.22||cam.position.y>9)return
    const d=(cam.position.x-a.x)**2+(cam.position.z-a.z)**2
    const fade=1-T.MathUtils.smoothstep(d,144,324)
    if(!fade)return
    // A few shorter arcs opposite the direction of the push. Vary the
    // set of seeded blades at each footfall without drawing new numbers.
    for(let i=0;i<3+5*a.force;i++){
      const f=flecks[(a.step*7+i)%flecks.length]
      const t=s.time-a.from-f.delay*.17
      const y=t*(f.lift*(.35+.17*a.force)-5.364*t)
      if(t<0||y<=0)continue
      const yaw=a.angle+(f.direction-Math.PI)*.24
      const r=f.spread*.13+f.speed*t*(.63+.45*a.force)
      const size=f.size*fade
      chip.position.set(a.x+Math.cos(yaw)*r,y,a.z-Math.sin(yaw)*r)
      chip.rotation.set(yaw+t*22,t*31,yaw+t*9)
      chip.scale.set(size*1.26,size*.26,size*.52)
      chip.updateMatrix()
      mesh.setMatrixAt(mesh.count,chip.matrix)
      mesh.setColorAt(mesh.count++,f.tint)
    }
  }
  function draw(cam,s,actors){
    mesh.count=0
    tackle(cam,s)
    if(actors[5]?.visible)scuff(cam,s)
    mesh.visible=mesh.count>0
    if(mesh.visible)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
  }
  return {mesh,draw}
}

// Physical counterparts to the broadcast lines. Read the recorded spot on
// each seek so a replay never borrows the next snap's down or line to gain.
function sidelineMarkers(){
  const orange=0xff6113,ink=0x141b21,white=0xffefcf
  // Match the visibility of the reflective yard signs under the lights.
  const boxes=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),48)
  const discs=new T.InstancedMesh(new T.CylinderGeometry(.5,.5,1,24).rotateX(Math.PI/2),new T.MeshBasicMaterial(),6)
  boxes.name='Down boxes and poles'
  discs.name='Line to gain targets'
  const node=new T.Object3D(),tint=new T.Color()
  function part(mesh,color,x,y,z,w,h,d){
    node.position.set(x,y,z)
    node.scale.set(w,h,d)
    node.updateMatrix()
    mesh.setMatrixAt(mesh.count,node.matrix)
    mesh.setColorAt(mesh.count++,tint.setHex(color))
  }
  // Seven-segment faces, built from the same instanced boxes as the poles.
  const digits=['','bc','abged','abgcd','fgbc']
  const segments={a:[0,.28],b:[.15,.14],c:[.15,-.14],d:[0,-.28],e:[-.15,-.14],f:[-.15,.14],g:[0,0]}
  function post(x,z,h=2){
    part(boxes,ink,x,.055,z,.35,.11,.34)
    part(boxes,orange,x,h/2,z,.12,h-.1,.12)
    for(let i=0;i<3;i++)part(boxes,ink,x,.46+i*.39,z,.126,.19,.126)
  }
  let lastSpot,lastDown,lastDistance
  function draw({spot,down,distance,kick,tryPlay}){
    // On goal-to-go plays there is no separate line to gain.
    const goal=spot+distance>=100-1e-6
    boxes.visible=!kick&&!tryPlay&&!!digits[down]&&Number.isFinite(spot+distance)
    discs.visible=boxes.visible&&!goal
    if(!boxes.visible||spot===lastSpot&&down===lastDown&&distance===lastDistance)return
    lastSpot=spot;lastDown=down;lastDistance=distance
    boxes.count=discs.count=0
    for(const side of [-1,1]){
      const z=side*(80/3+1)
      post(spot,z)
      part(boxes,orange,spot,2,z,.78,1,.15)
      part(boxes,ink,spot,2,z,.69,.91,.16)
      // The reverse face must also read correctly from an outside camera.
      for(const face of [-1,1])for(const id of digits[down]){
        const [u,v]=segments[id]
        part(boxes,orange,spot+(down===1?0:u*face),2+v,z+face*.086,u?.09:.38,u?.28:.09,.018)
      }
      if(goal)continue
      // Stagger the staffs across the apron so they stay distinct on inches.
      const gain=spot+distance,back=z+side*.66,height=distance<1.3?3:2
      post(gain,back,height)
      part(discs,orange,gain,height,back,.84,.84,.16)
      part(discs,ink,gain,height,back,.57,.57,.175)
      part(discs,white,gain,height,back,.18,.18,.19)
    }
    for(const mesh of [boxes,discs])if(mesh.count){
      mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
      mesh.computeBoundingSphere()
    }
  }
  return {boxes,discs,draw}
}

export function createTurf(scene,field){
  const grass=blades(field.getObjectByName('Turf').material,sequence(7401))
  const prints=soles(),spray=clippings(sequence(4218)),markers=sidelineMarkers()
  const meshes=[grass.mesh,prints.mesh,spray.mesh,markers.boxes,markers.discs]
  for(const mesh of meshes)mesh.visible=false
  scene.add(...meshes)
  return {
    draw(cam,actors,s){
      grass.draw(cam)
      prints.draw(cam,actors)
      spray.draw(cam,s,actors)
      markers.draw(s)
    },
    dispose(){
      scene.remove(...meshes)
      for(const mesh of meshes){
        mesh.geometry.dispose()
        mesh.material.dispose()
        mesh.dispose?.()
      }
    }
  }
}
