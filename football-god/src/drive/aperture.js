import * as T from 'three'

// Render the replay once into a colour and depth buffer. Resolve the disc
// of confusion in camera space. The focused player's silhouette must not
// bleed into the defocused stands, or their colours into the jersey.
export function aperture(renderer){
 const size=new T.Vector2()
 const buffer=new T.WebGLRenderTarget(1,1,{
  depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),
  samples:Math.min(renderer.capabilities.maxSamples,4)
 })
 buffer.texture.colorSpace=T.SRGBColorSpace
 const scene=new T.Scene(),screen=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const uniforms={
  image:{value:buffer.texture},depth:{value:buffer.depthTexture},
  pixel:{value:new T.Vector2()},planes:{value:new T.Vector2()},
  focus:{value:0},radius:{value:0}
 }
 const mat=new T.ShaderMaterial({
  uniforms,depthTest:false,depthWrite:false,
  vertexShader:`
    varying vec2 at;
    void main(){at=uv; gl_Position=vec4(position.xy,0.,1.);}
  `,
  fragmentShader:`
    varying vec2 at;
    uniform sampler2D image,depth;
    uniform vec2 pixel,planes;
    uniform float focus,radius;
    float distanceAt(vec2 uv){
      float z=texture2D(depth,uv).r;
      return planes.x*planes.y/(planes.y-z*(planes.y-planes.x));
    }
    void main(){
      float dist=distanceAt(at);
      float nearSide=1.-step(focus,dist);
      float blur=radius*clamp((abs(dist-focus)-.83)/max(dist,.25),0.,1.);
      vec3 sum=texture2D(image,at).rgb;
      float weight=1.;
      if(blur>.32){
        // A golden-angle spiral avoids the corners and star-shaped
        // streaks of a rectangular blur. Offsets are stable on a seek.
        vec2 arm=vec2(1.,0.);
        for(int i=0;i<24;i++){
          arm=mat2(-.73737,.67549,-.67549,-.73737)*arm;
          vec2 uv=at+pixel*arm*blur*sqrt((float(i)+.5)/24.);
          float sampleDepth=distanceAt(uv);
          float sameSide=mix(smoothstep(focus+.4,focus+1.6,sampleDepth),
             1.-smoothstep(focus-1.,focus-.4,sampleDepth),nearSide);
          sum+=texture2D(image,uv).rgb*sameSide;
          weight+=sameSide;
        }
      }
      vec2 centered=at*2.-1.;
      float falloff=1.-.085*smoothstep(.35,1.9,dot(centered,centered));
      gl_FragColor=vec4(sum*falloff/weight,1.);
      #include <colorspace_fragment>
    }
  `
 })
 const geometry=new T.PlaneGeometry(2,2)
 const quad=new T.Mesh(geometry,mat)
 quad.frustumCulled=false
 scene.add(quad)
 return {
  render(world,camera,aim){
   renderer.getDrawingBufferSize(size)
   buffer.setSize(size.x,size.y)
   uniforms.pixel.value.set(1/size.x,1/size.y)
   uniforms.planes.value.set(camera.near,camera.far)
   const d=camera.position.distanceTo(aim)
   uniforms.focus.value=d
   uniforms.radius.value=Math.min(11,.012*size.y*Math.min(1.35,4.5/d))
   renderer.setRenderTarget(buffer)
   try{renderer.render(world,camera)}finally{renderer.setRenderTarget(null)}
   renderer.render(scene,screen)
  },
  dispose(){
   geometry.dispose()
   mat.dispose()
   buffer.dispose()
  }
 }
}
