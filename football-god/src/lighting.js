import * as T from 'three'

// Synthetic viewing conditions. No game time, venue or weather is inferred.
export function lighting(scene, field) {
  const key = new T.DirectionalLight(0xfff2d8,2.3)
  key.castShadow = true
  key.shadow.mapSize.set(2048,2048)
  Object.assign(key.shadow.camera,{left:-26,right:26,bottom:-26,top:26,near:2,far:122})
  key.shadow.normalBias=.013
  key.shadow.bias=-.00015
  key.shadow.radius=2
  const ambient = new T.HemisphereLight(0xe1ebff,0xaeb592,1.56)
  const rim = new T.DirectionalLight(0xc0dfff,0)
  const fill = new T.DirectionalLight(0xffebe2,0)
  rim.position.set(15,10,12)
  fill.position.set(-8,7,14)
  scene.add(key,key.target,ambient,rim,fill)
  const crowd = field.getObjectByName('Packed stands').material
  const leds = field.getObjectByName('Ribbon display').material
  const lamps = field.getObjectByName('Suite windows and floodlights')
  const turf = field.getObjectByName('Turf')
  const dark = {value:0}
  // Attenuate spill at the walls and use a short-wavelength grain in close views.
  turf.material.onBeforeCompile = s=>{
    s.uniforms.night = dark
    s.vertexShader = 'varying vec3 pitch;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\npitch = (modelMatrix * vec4(position,1.)).xyz;')
    s.fragmentShader = 'varying vec3 pitch;\nuniform float night;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      float side = smoothstep(18.0,36.0,abs(pitch.z));
      float edge = smoothstep(49.0,66.0,abs(pitch.x-50.0));
      float pool = .94 + .06*cos((pitch.x-9.0)*.169) * cos(pitch.z*.095);
      vec2 p = pitch.xz * vec2(87.0,112.0);
      vec3 h = fract(vec3(floor(p).xyx)*.1031);
      h += dot(h,h.yzx+33.33);
      float fibre = fract((h.x+h.y)*h.z)-.5;
      float nearCam = 1.-smoothstep(.52,1.75,max(length(dFdx(p)), length(dFdy(p))));
      outgoingLight *= 1. + fibre * nearCam * .28;
      outgoingLight *= mix(vec3(1.),vec3(.73,.92,.96)*pool*(1.-.55*max(edge,side)),night);
      #include <opaque_fragment>
    `)
  }
  // One soft bloom per bank of twenty lamps, depth tested against the roof.
  const lights = []
  const tmp = new T.Matrix4()
  let bank = new T.Vector3(), count=0
  for (let i=0;i<lamps.count;i++) {
    lamps.getMatrixAt(i,tmp)
    const pos = new T.Vector3().setFromMatrixPosition(tmp)
    if (pos.y<40) continue
    bank.add(pos)
    if (++count===20) {
      lights.push(...bank.multiplyScalar(1/20).toArray())
      count=0
      bank=new T.Vector3()
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(lights,3))
  const glow = new T.ShaderMaterial({
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    uniforms:{height:{value:900}},
    vertexShader:`uniform float height;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        eye.xyz-=normalize(eye.xyz)*2.;
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(height*13./max(1.,-eye.z),4.,420.);
      }`,
    fragmentShader:`void main(){
      vec2 xy=gl_PointCoord*2.-1.;
      float radius=length(xy*vec2(1.,1.65));
      float beam=exp(-6.*radius)+.35*exp(-16.*abs(xy.y)-4.*abs(xy.x));
      gl_FragColor=vec4(.6,.83,1.,beam*(1.-smoothstep(.55,1.,length(xy))));
    }`
  })
  const halos = new T.Points(geo,glow)
  halos.onBeforeRender=renderer=>{glow.uniforms.height.value=renderer.domElement.height}
  field.add(halos)
  function set(night) {
    dark.value=+night
    halos.visible=night
    crowd.color.set(night?0x667493:0xffffff)
    leds.color.setScalar(night?1.48:1)
    scene.background.set(night?0x080f22:0xb6d7ef)
    scene.fog.color.set(night?0x081932:0xd3e2ee)
    scene.fog.density=night?.009:.006
    key.color.set(night?0xd7e7ff:0xfff2d8)
    key.intensity=night?1.72:2.3
    ambient.intensity=night?.71:1.56
    ambient.groundColor.set(night?0x668b85:0xaeb592)
    rim.intensity=night?1.46:0
    fill.intensity=night?.72:0
  }
  set(false)
  return {set, key}
}
