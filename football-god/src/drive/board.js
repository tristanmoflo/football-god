import * as T from 'three'

const white='#fbfcff',lime='#c6ff4b',black='#09121b'
const suffix=['','ST','ND','RD','TH']

function paint(ctx,m,clock,situation,spot,unit){
  const game=!!m
  function rect(color,x,y,w,h){
    ctx.fillStyle=color
    ctx.fillRect(x,y,w,h)
  }
  function text(value,x,y,size,width,color=white,italic=false){
    ctx.font=(italic?'italic ':'')+'900 '+size+'px Arial, sans-serif'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.fillStyle=color
    ctx.fillText(String(value),x,y,width)
  }
  function shape(color,points){
    ctx.fillStyle=color
    ctx.beginPath()
    for(let i=0;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1])
    ctx.closePath()
    ctx.fill()
  }
  rect(black,0,0,1536,384)
  // Two outward-facing panels with original geometric monograms.
  for(const away of [false,true]){
    const trim=away?'#86c9ff':'#ffb86e'
    const grad=ctx.createLinearGradient(0,0,530,0)
    grad.addColorStop(0,away?'#165588':'#f13349')
    grad.addColorStop(1,away?'#112547':'#9c102a')
    ctx.save()
    if(away){ctx.translate(1536,0);ctx.scale(-1,1)}
    shape(grad,[0,0,558,0,503,283,0,283])
    shape(trim,[545,0,558,0,503,283,490,283])
    for(let x=-30;x<165;x+=26)shape('#fff1',[x,0,x+10,0,x-45,283,x-55,283])
    ctx.restore()
    ctx.save()
    ctx.translate(away?1440:96,143)
    ctx.transform(1,0,-.17,1,0,0)
    if(away){
      rect(white,-59,-69,35,138)
      rect(white,24,-69,35,138)
      rect(trim,-24,-15,48,30)
    }else{
      shape(white,[-52,-69,67,-69,48,-36,-13,-36,-13,70,-52,70])
      shape(trim,[-13,-11,47,-11,30,20,-13,20])
    }
    ctx.restore()
    const x=away?1211:325
    text(away?'HARBOR':'FORGE',x,game?63:147,game?69:90,300,white,true)
    if(game){
      text(away?m.away:m.home,x,190,196,267)
      if(!m.over&&away===!!m.awayBall){
        ctx.fillStyle=lime
        ctx.beginPath()
        ctx.ellipse(away?1440:96,245,21,11,-.44,0,Math.PI*2)
        ctx.fill()
      }
    }
  }
  text(game?(m.over?'FINAL':m.tryPlay?'TRY':'Q'+m.q):'DRIVE LAB',768,59,68,335,lime,true)
  text(game?clock:situation,768,189,game?158:106,401)
  rect('#23364a',0,283,1536,101)
  rect(lime,0,283,1536,6)
  text('FOOTBALL GOD',256,339,57,446,lime,true)
  text(game?situation:unit,768,339,68,475)
  text(spot,1280,339,62,444)
  for(const x of [511,1023])rect('#7c94a7',x,308,3,53)
  for(let y=0;y<384;y+=4)rect('#0002',0,y,1536,1)
}

// The two screens share a canvas and one draw call. Both frames and all
// their brackets share a second instanced draw. Parent owns GPU disposal.
export function createBoards(parent){
  const canvas=document.createElement('canvas')
  canvas.width=1536;canvas.height=384
  const ctx=canvas.getContext('2d',{alpha:false})
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  const screens=new T.InstancedMesh(new T.PlaneGeometry(36,9),new T.MeshBasicMaterial({map,toneMapped:false,fog:false}),2)
  screens.name='End-zone LED displays'
  const parts=[],node=new T.Object3D()
  for(const end of [-1,1]){
    // The club fascia is 15.6 yards behind the end wall, 11–16 yards up.
    // Bring the LED face forward by four yards, pitched down at the field.
    const transform=new T.Matrix4().makeRotationFromEuler(new T.Euler(.097,-end*Math.PI/2,0,'YXZ'))
    transform.setPosition(50+end*80.35,15.3,0)
    screens.setMatrixAt(end<0?0:1,transform)
    function steel(color,x,y,z,w,h,d,pitch=0){
      node.position.set(x,y,z);node.scale.set(w,h,d)
      node.rotation.set(pitch,0,0);node.updateMatrix()
      parts.push([color,new T.Matrix4().multiplyMatrices(transform,node.matrix)])
    }
    steel('#131d26',0,0,-.62,36.73,9.73,1.15)
    for(const sign of [-1,1]){
      steel('#394b5e',0,sign*4.86,-.27,37.13,.19,1.27)
      steel('#445565',sign*18.36,0,-.28,.17,9.64,1.26)
      steel('#161f2b',sign*18.64,0,-.23,.46,8.94,1.18)
    }
    for(let x=-17;x<=17;x+=2){
      steel('#233243',x,-.1,-2.85,.19,.31,4.46)
      steel('#374656',x,1.63,-2.85,.18,.21,5.25,.78)
      steel('#2b3646',x,-1.62,-2.85,.18,.21,5.25,-.78)
    }
  }
  const steel=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),parts.length)
  steel.name='Display trusses and fascia'
  const tint=new T.Color()
  parts.forEach(([color,matrix],i)=>{
    steel.setColorAt(i,tint.set(color));steel.setMatrixAt(i,matrix)
  })
  parent.add(screens,steel)
  let painted=''
  return function update(s){
    const m=s.scoreboard
    const elapsed=s.phase==='ready'||m?.tryPlay?0:Math.floor(s.time)
    const seconds=m?Math.max(0,m.seconds-elapsed):0
    const clock=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
    const ytg=s.spot+s.distance>=99.999?'GOAL':Math.max(1,Math.ceil(s.distance-1e-6))
    const situation=m?.over?(m.home===m.away?'TIE GAME':m.home>m.away?'FORGE WINS':'HARBOR WINS'):
      s.pendingTry?'TRY PENDING':s.kick?.kind==='PAT'?'EXTRA POINT':s.tryPlay?'TWO POINTS':
      s.kick?.kind==='FG'?'FIELD GOAL':s.kick?.kind==='Punt'?'PUNT':s.down+suffix[s.down]+' & '+ytg
    const spot=m?.over||s.pendingTry?'':Math.abs(s.spot-50)<.05?'MIDFIELD':(s.spot<50?'OWN ':'OPP ')+Number(Math.min(s.spot,100-s.spot).toFixed(1))
    const unit=s.defend?'DEFENSE':'OFFENSE'
    // No wall time or accumulated ticks. Reverse scrubbing redraws exactly
    // the same frame and a paused board incurs no texture transfers.
    const key=[m?.over,m?.home,m?.away,m?.q,m?.tryPlay,m?.awayBall,clock,situation,spot,unit].join('/')
    if(key===painted)return
    paint(ctx,m,clock,situation,spot,unit)
    map.needsUpdate=true
    painted=key
  }
}
