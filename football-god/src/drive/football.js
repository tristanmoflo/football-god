import * as T from 'three'

// One tile supplies both the leather grain and its relief. The map is owned
// by this mesh so the field's normal disposal path frees both uses together.
function grain(){
  const size=128, pixels=new Uint8Array(size*size*4)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const row=y>>3, u=(x+4*(row%2))%size, col=u>>3
    const seed=13*col+79*row
    const a=u%8-3.5+.67*Math.sin(seed)
    const b=y%8-3.5+.54*Math.cos(seed*2)
    const h=Math.max(0,1-(a*a+b*b)/16)
    const tone=194+Math.round(61*Math.sqrt(h))
    pixels.set([tone,tone,tone,255],4*(x+y*size))
  }
  const map=new T.DataTexture(pixels,size,size)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

export function football(){
  const group=new T.Group()
  const positions=[], colors=[], uv=[], indices=[]
  const length=.158
  const radius=t=>.099*Math.sqrt(Math.max(0,1-t*t))*(1-.39*t*t)
  const leather=new T.Color('#a44c2b'), ivory=new T.Color('#fff5db')
  // Four panels, with a narrow crease at each join. Extra rows around
  // the creases let the highlights follow the stitched edges.
  const angles=[0,.019,.051,.16,.32,.5,.68,Math.PI/4]
  angles.push(...angles.slice(1,-1).reverse().map(v=>Math.PI/2-v))
  const n=angles.length*4, rows=26
  for(let i=0;i<=rows;i++){
    const t=-Math.cos(Math.PI*i/rows)
    for(let j=0;j<=n;j++){
      const offset=angles[j%angles.length]
      const theta=Math.floor(j/angles.length)*Math.PI/2+offset
      const gap=Math.min(offset,Math.PI/2-offset)
      const seam=gap===0?.27:gap<.03?.72:1
      const r=radius(t)*(1-.026*(1-seam))
      positions.push(length*t,r*Math.cos(theta),r*Math.sin(theta))
      colors.push(leather.r*seam,leather.g*seam,leather.b*seam)
      uv.push(5*t/2,10*theta/(2*Math.PI))
      if(i<rows&&j<n){
        const k=i*(n+1)+j, next=k+n+1
        if(i>0)indices.push(k,k+1,next)
        if(i<rows-1)indices.push(k+1,next+1,next)
      }
    }
  }

  // Bury each end under the leather. Two lengthwise cords sit beneath
  // eight short crosspieces. Append the tubes to the same draw call.
  function lace(points,thickness){
    const base=positions.length/3
    const tube=new T.TubeGeometry(new T.CatmullRomCurve3(points),12,thickness,6)
    positions.push(...tube.attributes.position.array)
    for(let i=0;i<tube.attributes.position.count;i++){
      colors.push(ivory.r,ivory.g,ivory.b)
      uv.push(4/128,4/128)
    }
    for(const k of tube.index.array)indices.push(base+k)
    tube.dispose()
  }
  function top(x,z,rise){
    const r=radius(x/length)
    return new T.Vector3(x,Math.sqrt(r*r-z*z)+rise,z)
  }
  for(const z of [-.003,.003]){
    lace(Array.from({length:13},(_,i)=>top(.011*(i-6),z,i===0||i===12?-.005:.001)),.0025)
  }
  for(let i=0;i<8;i++){
    const x=(i-3.5)*.0145
    lace([top(x,-.022,-.005),top(x,-.018,.001),top(x,0,.0055),
          top(x,.018,.001),top(x,.022,-.005)],.003)
  }

  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const map=grain()
  const ball=new T.Mesh(geo,new T.MeshStandardMaterial({
    vertexColors:true,roughness:.6,map,bumpMap:map,bumpScale:.0005
  }))
  ball.name='Laced football'
  ball.castShadow=ball.receiveShadow=true
  group.add(ball)
  return group
}
