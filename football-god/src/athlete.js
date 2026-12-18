// Original equipment and anatomical silhouettes. All measurements are in yards.
// Pose presets describe a rendering stance. They are not tracked player movement.
import * as T from 'three';
import {makeRig} from './drive/stride.js'

const v = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const X=v(1), Y=v(0,1), Z=v(0,0,1);
const at=(p,a,x,b=Y,y=0,c=Z,z=0)=>p.clone().addScaledVector(a,x).addScaledVector(b,y).addScaledVector(c,z);
const color=(x)=>new T.Color(x);
const shade=(c,n)=>c.clone().multiplyScalar(n);
const ink=color(0x111820), pearl=color(0xf8faf9), charcoal=color(0x202631);
const TAU=2*Math.PI;
const {sin,cos,abs,sign,sqrt}=Math;
const pow=(x,p)=>sign(x)*Math.pow(abs(x),p);

// A continuous closed section gives a garment or muscle its actual taper. Each
// section is in the local frame of its bone rather than the camera's plane.
class Surface {
  constructor(){this.xyz=[];this.rgb=[];this.idx=[];this.fabric=[]}
  // Mark the next contiguous span of geometry as textile. The rest of the
  // mesh (including skin, tackle twill and hardware) keeps its smooth finish.
  textile(build){
    const start=this.xyz.length/3;
    build();
    this.fabric.push([start,this.xyz.length/3]);
  }
  // Both extremes use the same local topology. Capture only the displacement
  // of these vertices so the rest of the arm stays rigid during a grasp.
  articulate(build){
    const target=new Surface()
    const base=this.xyz.length
    build(this,0)
    build(target,1)
    if(this.xyz.length-base!==target.xyz.length)throw Error('Mismatched joint geometry')
    this.flex??=[]
    this.flex.push([base,target.xyz])
  }
  vertex(p,col){
    const id=this.xyz.length/3;
    this.xyz.push(p.x,p.y,p.z);
    this.rgb.push(col.r,col.g,col.b);
    return id;
  }
  grid(n,m,wrap,fn,reverse=false){
    const count=wrap?m:m+1, base=this.xyz.length/3;
    for(let i=0;i<=n;i++){
      for(let j=0;j<count;j++){
        const [p,c]=fn(i,j);
        this.vertex(p,c);
        if(i===n||j===m) continue;
        const a=base+i*count+j, b=a+count, c0=base+i*count+(j+1)%count,d=c0+count;
        if(reverse)this.idx.push(a,c0,b,b,c0,d);
        else this.idx.push(a,b,c0,b,d,c0);
      }
    }
  }
  loft(nodes,F,S,c,n=12,power=1){
    this.grid(nodes.length-1,n,true,(i,j)=>{
      let [point,w,d,tint]=nodes[i],a=j*TAU/n;
      return [at(point,F,w*pow(cos(a),power),S,d*pow(sin(a),power)),tint||c];
    });
  }
  ell(pt,rx,ry,rz,col,U=Y,F=X,n=12,m=7){
    const S=F.clone().cross(U);
    const rows=[];
    for(let i=0;i<=m;i++){
      const t=(i/m-.5)*Math.PI;
      rows.push([at(pt,U,sin(t)*ry),cos(t)*rx,cos(t)*rz]);
    }
    this.loft(rows,F,S,col,n);
  }
  bone(a,b,rings,c,n=12){
    const U=b.clone().sub(a).normalize();
    const S=(abs(U.x)>.85?Z:X).clone().cross(U).normalize(),F=U.clone().cross(S);
    this.loft(rings.map(([t,w,d,col])=>[a.clone().lerp(b,t),w,d??w,col]),F,S,c,n);
  }
  cord(points,r,c,n=6){
    let B;
    const last=points.length-1,closed=points[0].distanceToSquared(points[last])<1e-12;
    const rows=points.map((p,i)=>{
      const prev=closed&&i===0?last-1:Math.max(i-1,0);
      const next=closed&&i===last?1:Math.min(i+1,last);
      const U=points[next].clone().sub(points[prev]).normalize();
      if(!B)B=(abs(U.z)<.88?Z:X).clone();
      const A=U.clone().cross(B).normalize();
      B=A.clone().cross(U).normalize();
      return [p,A,B];
    });
    if(closed)rows[last]=rows[0];
    this.grid(points.length-1,n,true,(i,j)=>{
      const [p,A,B]=rows[i],a=j*TAU/n;
      return [at(p,A,r*cos(a),B,r*sin(a)),c];
    });
  }
  resolve(origin=v()){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3));
    if(this.fabric.length){
      const knit=new Uint8Array(this.xyz.length/3);
      for(const [a,b] of this.fabric)knit.fill(1,a,b);
      g.setAttribute('knit',new T.BufferAttribute(knit,1));
    }
    if(this.flex){
      const offset=new Float32Array(this.xyz.length)
      for(const [base,points] of this.flex)for(let i=0;i<points.length;i++){
        offset[base+i]=points[i]-this.xyz[base+i]
      }
      g.morphAttributes.position=[new T.BufferAttribute(offset,3)]
      g.morphTargetsRelative=true
    }
    g.setIndex(this.idx);
    g.translate(-origin.x,-origin.y,-origin.z);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

// Tackle twill cut into beveled block numerals. Each row gives the height
// from the top and the two edges of the patch, in a five-by-seven grid.
const cap=[[0,.8,4.2],[.62,0,5],[1.12,0,5]];
const base=[[5.88,0,5],[6.38,0,5],[7,.8,4.2]];
const bar=[[2.94,0,5],[4.06,0,5]];
const left=(a,b)=>[[a,0,1.48],[b,0,1.48]];
const right=(a,b)=>[[a,3.52,5],[b,3.52,5]];
const loop=(a,b)=>[left(a,b),right(a,b)];
const glyphs=[
  [cap,...loop(1.12,5.88),base],
  [[[0,2.22,3.68],[.79,.65,3.68],[1.3,.65,3.68]],
    [[1.3,2.12,3.68],[5.88,2.12,3.68]],[[5.88,.5,4.87],[7,.5,4.87]]],
  [cap,left(1.12,2.04),[[1.12,3.52,5],[2.43,3.52,5],[2.97,2.56,5],
    [4.25,.25,2.78],[4.62,0,2.14],[5,0,1.48],[5.88,0,1.48]],[[5.88,0,5],[7,0,5]]],
  [cap,left(1.12,2.01),right(1.12,2.94),[[2.94,1.58,5],[3.5,1.58,4.2],[4.06,1.58,5]],
    right(4.06,5.88),left(5.03,5.88),base],
  [left(0,3.98),right(0,3.98),[[3.98,0,5],[5.09,0,5]],right(5.09,7)],
  [[[0,0,5],[1.12,0,5]],left(1.12,2.94),[[2.94,0,4.2],[3.56,0,5],[4.06,0,5]],
    right(4.06,5.88),left(5.04,5.88),base],
  [cap,left(1.12,2.94),right(1.12,2.01),[[2.94,0,4.2],[3.56,0,5],[4.06,0,5]],...loop(4.06,5.88),base],
  [[[0,0,5],[1.12,0,5]],left(1.12,2.04),[[1.12,3.46,5],[1.72,3.13,5],[5.33,1.08,2.66],[7,1.08,2.66]]],
  [cap,...loop(1.12,2.94),[[2.94,0,5],[3.5,.65,4.35],[4.06,0,5]],...loop(4.06,5.88),base],
  [cap,...loop(1.12,2.94),bar,right(4.06,5.88),left(5.04,5.88),base]
];
function marking(mesh,num,apply,w,h,foreground,border){
  const chars=String(num??'').replace(/[^0-9]/g,'').slice(-2);
  for(let k=0;k<chars.length;k++){
    const origin=k*6.1-(chars.length*6.1-1.1)/2;
    for(const strip of glyphs[+chars[k]])for(let n=1;n<strip.length;n++){
      const [y0,l0,r0]=strip[n-1],[y1,l1,r1]=strip[n];
      // Short spans follow the curved shoulder pads without a decal texture.
      const rows=Math.ceil((y1-y0)/(border?1.4:2.4)),cols=Math.ceil(Math.max(r0-l0,r1-l1)/1.7);
      for(const pad of border?[.12,0]:[0]){
        mesh.grid(rows,cols,false,(i,j)=>{
          const a=i/rows,b=j/cols;
          const x=l0+(l1-l0)*a+(r0-l0+(r1-l1-r0+l0)*a)*b+pad*(2*b-1);
          const y=y0+(y1-y0)*a+pad*((n===strip.length-1?a:0)-(n===1?1-a:0));
          return [apply((origin+x)*w,(3.5-y)*h,pad?0:.0025),pad?border:foreground];
        });
      }
    }
  }
}

const poses={
  live:[1.03,0,[[0,.118,0],[0,.118,0]],[[0,-.335,.33,.31,-.48,.29],[0,-.335,.33,.31,-.48,.29]]],
  // hip height, forward lean, ankles (x,width,lift), then elbows and
  // glove centers relative to each shoulder. First entry is the near arm at -Z.
  set:[.904,31,[[-.334,.21,0],[.14,.222,0]],[[-.04,-.317,.355,.246,-.418,.224],[-.161,-.282,.37,.068,-.516,.283]]],
  qb:[.929,24,[[-.21,.215,0],[.05,.197,0]],[[.046,-.312,.32,.329,-.34,.033],[.03,-.33,.334,.315,-.38,.039]]],
  line:[.688,69,[[-.303,.319,0],[.002,.302,0]],[[.044,-.36,.34,.041,-.756,.32],[-.277,-.191,.408,.009,-.392,.222]]],
  run:[.949,31,[[.326,.102,0],[-.655,.129,.326]],[[-.261,-.224,.33,.04,-.408,.225],[.247,-.238,.302,.52,.033,.168]]],
  cover:[.88,34,[[.124,.305,0],[-.235,.285,0]],[[-.017,-.337,.432,.306,-.369,.344],[.04,-.328,.415,.33,-.291,.291]]],
  catch:[.987,7,[[.145,.153,0],[-.32,.176,.155]],[[.324,.102,.298,.589,.383,.068],[.302,.099,.306,.58,.378,.073]]],
  // An optional fourth ankle coordinate sets cleat pitch in radians. A fifth
  // places the trailing knee pad on the grass instead of solving a standing leg.
  kneel:[.58,38,[[.47,.36,0],[-.60,.172,.167,1.42,true]],[[.035,-.299,.392,.216,-.334,.076],[-.052,-.312,.368,.211,-.375,.082]]],
  hold:[.58,68,[[.425,.49,0],[-.60,.172,.167,1.42,true]],[[.249,-.196,.345,.27,-.55,.205],[.04,-.335,.28,.147,-.672,.113]]],
  kick:[1.046,-14,[[.018,.212,0],[.84,.142,.5,1.03]],[[.083,.021,.587,.189,-.106,.905],[-.152,-.112,.552,-.225,-.352,.803]]],
};
function head(shell,soft,center,primary,helmet,accent,skin,yaw,number){
  const f=v(cos(yaw),0,sin(yaw)),s=f.clone().cross(Y),h=(x,y,z)=>at(center,f,x,Y,y,s,z);
  const arc=(a,b,n,fn)=>Array.from({length:n+1},(_,i)=>fn(a+(b-a)*i/n));
  // Back sweep, cheek guards and raised eye opening in the helmet shell.
  const dome=(a,b)=>h(.16*cos(b)*cos(a),.17*sin(b),.14*cos(b)*sin(a));
  const limit=a=>-.674+.896*T.MathUtils.smoothstep(cos(a),.37,.67);
  shell.grid(11,32,true,(i,j)=>{
    let a=j*TAU/32,b=limit(a);
    return [dome(a,b+(Math.PI/2-b)*i/11),helmet];
  });
  shell.cord(arc(0,TAU,32,a=>dome(a,limit(a))),.006,shade(helmet,.33));
  // Rear bumper, brow pad and two light-catching ridges in the outer shell.
  for(const [a,b] of [[-.42,.42],[Math.PI-.41,Math.PI+.41]]){
    shell.grid(2,8,false,(i,j)=>{
      const az=a+(b-a)*j/8;
      const t=limit(az)+.135*i/2;
      return [h(.164*cos(t)*cos(az),.174*sin(t),.144*cos(t)*sin(az)),i===0?shade(pearl,.47):pearl];
    });
  }
  // Crown trim follows the helmet, including the portion below the rear rim.
  for(let [l,r,c] of [[-.024,-.013,accent],[-.013,.013,primary],[.013,.024,accent]]){
    shell.grid(21,1,false,(i,j)=>{
      let a=.38+i*3.27/21,z=j?r:l,curve=sqrt(1-(z/.141)**2);
      return [h(.162*curve*cos(a),.172*curve*sin(a),z),c];
    });
  }
  const brightHat=helmet.r*.2126+helmet.g*.7152+helmet.b*.0722>.25;
  const decal=brightHat?ink:pearl;
  const nickel=color(0x9ca7b2);
  for(let sign of [-1,1]){
    // Both side transfers face outward. Bend each digit onto the same
    // ellipsoid as the shell, leaving clearance for the vent and chin snap.
    const flank=(x,y,lift)=>h(x,y,sign*(.14*sqrt(1-(x/.16)**2-(y/.17)**2)+lift));
    marking(shell,number,(u,v,pad)=>flank(-.022+sign*u,.035+v,pad),.0095,.012,decal);
    // Recessed sweep behind the ear, with a bevel catching the stadium light.
    shell.grid(8,2,false,(i,j)=>{
      const t=i/8,x=-.126+.006*t+.034*t*t,y=-.058+.146*t;
      return [flank(x+.004*(j-1),y,.0015+.001*j),shade(helmet,[.43,.67,1.22][j])];
    },sign===1);
    shell.cord(arc(.63,3.21,14,t=>h(.151*cos(t),.161*sin(t),.047*sign)),.003,shade(helmet,.55),5);
    shell.ell(h(-.029,-.05,.132*sign),.022,.022,.005,shade(helmet,.42),Y,f,10,4);
    shell.ell(h(-.029,-.05,.137*sign),.012,.012,.004,ink,Y,f,10,4);
    shell.ell(h(.044,-.042,.135*sign),.015,.015,.007,nickel,Y,f,8,4);
    shell.ell(h(.044,-.042,.142*sign),.007,.007,.003,ink,Y,f,6,3);
    for(const x of [.038,-.034,-.092]){
      const y=.17*sqrt(1-(x/.16)**2-(.061/.14)**2);
      shell.ell(h(x,y,.061*sign),.02,.006,.009,shade(helmet,.18),Y,f,8,4);
    }
    shell.cord([h(-.05,-.071,.118*sign),h(.041,-.112,.1*sign),h(.134,-.142,.057*sign)],.007,pearl);
    shell.cord([h(.035,-.035,.132*sign),h(.111,-.124,.092*sign),h(.147,-.137,.05*sign)],.008,pearl);
  }
  soft.ell(h(.028,-.029,0),.117,.139,.105,skin,Y,f);
  // A contoured stretch gaiter tucks under the shield and into the chin cup.
  soft.grid(5,12,false,(i,j)=>{
    const a=(j/12-.5)*2.77;
    const [y,depth,radius,tint]=[[-.148,.091,.064,.47],[-.12,.124,.091,.64],
      [-.094,.146,.102,1],[-.08,.146,.106,.74],[-.059,.137,.107,1.1],[-.029,.132,.109,.44]][i];
    return [h(.018+depth*cos(a),y+.009*cos(a*2),radius*sin(a)),shade(charcoal,tint)];
  });
  soft.ell(h(.133,-.141,0),.041,.031,.064,pearl,Y,f);
  // Smoked shield protects the eye region. Thin curved metal cage sits clear.
  const reflection=[0x101923,0x16212b,0x283437,0x0d1523,0x365568,0x93bacb,0x3c617b,0x1c3041].map(color);
  shell.grid(7,14,false,(i,j)=>{
    const y=[-.055,-.042,-.028,-.017,-.008,-.004,.003,.035][i];
    const a=(j/7-1)*(.965-2.37*y);
    return [h(.161*cos(a)+.003,y+.011*sin(a)**2,.129*sin(a)),shade(reflection[i],cos(a)**2*.69+.31)];
  });
  const mask=shade(ink,1.9);
  for(let [height,depth,rad] of [[-.046,.2,.15],[-.094,.215,.142],[-.148,.187,.12]]){
    shell.cord(arc(-1.27,1.27,14,a=>h(depth*cos(a),height+.025*abs(sin(a)),rad*sin(a))),.0055,mask);
  }
  for(const side of [-1,1]){
    shell.cord([h(.055,-.124,.115*side),h(.064,-.07,.136*side),h(.044,-.042,.14*side),
      h(.059,-.022,.143*side),h(.103,.04,.109*side)],.006,mask);
  }
  for(let side of [-1,1])for(let angle of [.26,.89]){
    shell.cord([h(.2*cos(angle),-.046+.025*sin(angle),side*.15*sin(angle)),h(.215*cos(angle),-.094+.025*sin(angle),side*.142*sin(angle)),h(.187*cos(angle),-.148+.025*sin(angle),side*.12*sin(angle))],.005,mask);
  }
}

function leg(mesh,center,foot,side,pants,primary,accent,bulk,seed,kneeling,parts){
  const hip=at(center,Z,.118*side), [x,z,lift,pitch=lift ? .79 : 0,groundedKnee]=foot;
  const ankle=v(x,.098+lift,z*side);
  const straight=hip.clone().sub(ankle);
  const span=straight.length();straight.normalize();
  // Open the planted knee to let the reaching arm pass beside it.
  const out=v(1,0,side*(kneeling ? .8 : .23)).projectOnPlane(straight).normalize();
  const along=(.502**2-.479**2+span**2)/(2*span);
  const knee=groundedKnee?v(-.15,.10,.155*side):at(hip,straight,-along,out,sqrt(Math.max(.003,.502**2-along**2)));
  if(parts){
    parts.push({hip,knee,ankle,shin:new Surface(),boot:new Surface(),thigh:new Surface()})
    mesh=parts.at(-1).shin
  }
  const u=knee.clone().sub(ankle).normalize(),front=X.clone().projectOnPlane(u).normalize();
  const tape=seed%3===0?primary:pearl;
  mesh.bone(ankle,knee,[[-.06,.049],[.08,.054],[.26,.056],[.47,.077],[.65,.082],[.76,.076],[.94,.071],[1,.059]],pearl);
  mesh.bone(ankle,knee,[[.13,.058,.058,shade(tape,.62)],[.25,.06],[.32,.061],[.485,.08],[.616,.084],[.682,.084,.084,shade(tape,.75)]],tape);
  mesh.bone(ankle,knee,[[.68,.085],[.72,.081]],accent);
  mesh.bone(ankle,knee,[[.72,.082],[.84,.079],[.96,.075]],primary);
  mesh.ell(knee,.097,.112,.091,shade(pants,.86),u,front);
  // A springy cap with a raised border and two channels moulded into it.
  const pad=(t,b,depth=0)=>at(knee,u,.11*sin(t),front,(.098+depth)*cos(t)*cos(b),
    front.clone().cross(u),.093*cos(t)*sin(b))
  mesh.textile(()=>mesh.grid(7,10,false,(i,j)=>{
    const a=-.77+i*.24,b=(j-5)*.216
    return [pad(a,b,.006),shade(pants,i===0||i===7||!j||j===10?.64:i===2||i===5?.83:1)]
  }));
  if(parts)mesh=parts.at(-1).thigh
  const thigh=hip.clone().sub(knee).normalize();
  const fore=X.clone().projectOnPlane(thigh).normalize(),wide=fore.clone().cross(thigh);
  const sections=[[0,.092,.087],[.18,.101,.092],[.36,.12,.112],[.54,.136,.121],[.74,.143,.127],[.88,.149,.125],[1,.124,.109],[1.1,.075,.071]];
  const panels=sections.map(([t,w,d],i)=>[knee.clone().lerp(hip,t),bulk*w,bulk*d,
    shade(pants,[.64,.94,.98,1.05,1,.84,.65,.56][i])]);
  mesh.textile(()=>mesh.loft(panels,fore,wide,pants,16));
  // Quilted reinforcement across the thigh and the seam above the knee pad.
  for (const [k,j] of [[1,2],[3,4]]) {
    mesh.grid(1,6,false,(ii,jj)=>{
      const [pos,w,d]=panels[ii?k:j],a=(jj-3)*.245;
      return [at(pos,fore,(w+.004)*cos(a),wide,(d+.002)*sin(a)),shade(pants,ii?.9:1.025)];
    },true);
  }
  for(let [a,b,c] of [[-.039,-.023,primary],[-.023,.023,accent],[.023,.039,primary]]){
    mesh.grid(panels.length-1,1,false,(i,j)=>{
      let [center,w,d]=panels[i],off=j?b:a;
      return [at(center,fore,off,wide,side*(.004+d*sqrt(1-(off/w)**2))),c];
    },side===1);
  }
  if(parts)mesh=parts.at(-1).boot
  // A lifted rear foot points down. The grounded foot stays flat to the turf.
  const yaw=side*.13;
  const forward=v(cos(pitch)*cos(yaw),-sin(pitch),cos(pitch)*sin(yaw));
  const up=v(sin(pitch)*cos(yaw),cos(pitch),sin(pitch)*sin(yaw)),lateral=forward.clone().cross(up);
  const shoe=(x,y=0,z=0)=>at(ankle,forward,x,up,y,lateral,z);
  const base=seed%2?pearl:charcoal;
  mesh.loft([[-.094,.165,.058,.072],[-.078,.177,.067,.078],[-.041,.17,.066,.073],[.005,.108,.062,.015],[.041,.077,.059,-.01],[.049,.064,.056,-.005],[.046,.044,.041,0]].map(([y,w,d,x])=>[shoe(x,y),w,d]),forward,lateral,base,12,.8);
  mesh.ell(shoe(.076,-.084),.179,.014,.068,ink,up,forward,12,4);
  mesh.grid(2,4,false,(i,j)=>{
    const a=(j-2)*.49;
    return [shoe(-[.104,.108,.096][i]*cos(a),-.074+.03*i,.075*sin(a)),i?primary:ink];
  },true);
  mesh.ell(shoe(.078,-.03),.084,.045,.049,shade(base,.48),up,forward,10,4);
  mesh.bone(shoe(0,.014),shoe(0,.077),[[0,.069,.065],[.45,.065,.06],[.49,.066,.061,shade(base,.7)],[.91,.06,.055],[.93,.046,.038]],base);
  for(let i=0;i<5;i++){
    const x=.046+.021*i,y=.02-.006*i
    mesh.cord([shoe(x,y,-.041),shoe(x+.009,y+.009,0),shoe(x+.018,y-.004,.041)],.0037,pearl,5)
    mesh.cord([shoe(x,y,.041),shoe(x+.009,y+.012,0),shoe(x+.018,y-.004,-.041)],.0037,pearl,5)
  }
  for(const z of [-.037,.037])for(const x of [-.055,.005,.112,.169,.212]){
    const a=shoe(x,-.084,z),b=shoe(x,-.102,z)
    mesh.bone(b,a,[[0,.009,.009,shade(accent,.4)],[.25,.011],[1,.015]],primary,7)
  }
  for(let j of [-1,1])mesh.cord([shoe(-.05,-.04,.06*j),shoe(.055,-.057,.067*j),shoe(.166,-.05,.061*j)],.009,primary);
}

function arm(mesh,shoulder,elbow,hand,side,primary,secondary,skin,bulk,seed,pose,parts){
  if(parts){
    parts.push({shoulder,elbow,hand,upper:new Surface(),lower:new Surface()})
    mesh=parts.at(-1).upper
  }
  const axis=elbow.clone().sub(hand).normalize();
  const shirt=seed%4===2?pearl:skin;
  mesh.bone(elbow,shoulder,[[-.085,.052],[0,.075],[.33,.087*bulk],[.6,.094*bulk],[.84,.098*bulk],[1,.08]],shirt);
  if(parts)mesh=parts.at(-1).lower
  mesh.bone(hand,elbow,[[.1,.044],[.29,.049],[.48,.061],[.66,.076],[.75,.079],[.95,.07],[1.07,.057],[1.14,.031],[1.15,0]],shirt);
  mesh.bone(hand,elbow,[[.2,.053],[.31,.058],[.345,.057,.057,charcoal]],seed%2?pearl:primary);
  mesh.bone(hand,elbow,[[.216,.054],[.25,.056]],secondary);
  if(parts)mesh=parts.at(-1).upper
  const span=elbow.distanceTo(shoulder);
  const d=(x)=>1-x/span;
  const rib=shade(primary,.8);
  const trim=secondary;
  const sleeve=[[d(.188),.087],[d(.158),.11],[d(.13),.123],[d(.088),.13],[d(.04),.136],[1,.137],[d(-.052),.125],[d(-.091),.098],[d(-.113),.064],[d(-.124),.002]];
  mesh.textile(()=>mesh.bone(elbow,shoulder,sleeve.map(([t,r],i)=>[t,r*bulk,r*.96*bulk,
    shade(primary,[.49,.79,.98,1.04,1,.97,.85,1.08,1.03,.86][i])]),primary,16));
  for(let [start,end,r1,r2,col] of [[.182,.171,.094,.106,rib],[.152,.134,.118,.126,trim],[.124,.107,.129,.133,trim]]){
    mesh.bone(elbow,shoulder,[[d(start),r1*bulk],[d(end),r2*bulk]],col,16);
  }
  if(parts)mesh=parts.at(-1).lower
  const handOut=Z.clone().projectOnPlane(axis).normalize(),flat=axis.clone().cross(handOut);
  const place=(a,b,c)=>at(hand,axis,a,flat,b,handOut,side*c);
  const glove=pose==='qb'?skin:(seed%2?secondary:pearl);
  mesh.ell(hand,.056,.081,.037,glove,axis,flat,10,6);
  if(parts){
    mesh.articulate((fingers,reach)=>{
      const lining=shade(glove,.54)
      const mid=place(-.028,.051+.026*reach,-.035)
      const tip=place(-.057,.033+.055*reach,-.055+.015*reach)
      fingers.cord([place(.004,.033,-.006),mid,tip],.019,glove,8)
      fingers.ell(tip,.016,.02,.018,lining,axis,flat,8,4)
      for(let i=0;i<4;i++){
        const spread=(i-1.5)*.023
        const u=(i-1.5)*.009*reach
        const length=.142-.009*abs(i-1)-.006*(i===3)
        const knuckle=place(-.064,spread+.42*u,-.001)
        const middle=place(-.083-.022*reach,spread+.95*u,-.024+.016*reach)
        const end=place(-.071+(.071-length)*reach,spread+1.5*u,-.052+.035*reach)
        fingers.cord([place(-.029,spread,.007),knuckle,middle,end],.0115,glove,8)
        fingers.ell(end,.011,.013,.011,lining,axis,flat,8,4)
        fingers.ell(knuckle,.012,.014,.014,shade(glove,.87),axis,flat,8,4)
        fingers.bone(knuckle,middle,[[.68,.012],[.8,.012]],lining,8)
      }
    })
  }else mesh.ell(place(-.014,.046,-.026),.022,.053,.024,glove,axis,flat,8,5);
  const open=pose==='catch'||pose==='qb'||pose==='hold'||(pose==='line'&&side<0);
  if(!parts)for(let i=0;i<4;i++){
    const s=(i-1.5)*.023;
    const base=place(-.038,s,0),mid=place(-.082,open?s*1.28:s,-.006),end=place(open?-.13+.007*abs(i-1):-.086,open?s*1.49:s,open?-.025:-.042);
    mesh.cord([base,mid,end],.012,glove,6);
  }
  if(pose!=='qb'){
    const piping=seed%2?primary:secondary;
    mesh.ell(place(.016,0,.027),.035,.038,.012,piping,axis,flat,8,4);
    for(let i=-1;i<=1;i++){
      const b=i*.021;
      mesh.cord([place(-.069,b,.009),place(-.04,b,.029),place(-.017,b*.83,.037)],.004,piping,4);
    }
    mesh.bone(hand,elbow,[[.093,.046],[.18,.053]],glove);
    mesh.bone(hand,elbow,[[.14,.051],[.16,.054],[.185,.054]],shade(piping,.7));
    mesh.cord([place(.033,-.029,.035),place(.017,0,.041),place(.033,.029,.035)],.004,shade(glove,.72),4);
  }
  if(side<0&&(pose==='qb'||(pose==='live'&&seed%7===0))){
    // Wrist coach with fabric binding and an inset play card.
    mesh.bone(hand,elbow,[[.31,.06],[.49,.068],[.66,.082],[.735,.084]],charcoal);
    mesh.grid(2,4,false,(i,j)=>{
      const a=(j-2)*.31,rr=[.067,.076,.087][i];
      return [place((.36+i*.163)*elbow.distanceTo(hand),rr*sin(a),rr*cos(a)),i===0?shade(pearl,.69):pearl];
    });
  }
}

const cloth=new T.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:0,side:T.DoubleSide});
const textile=cloth.clone();
// Object-space cross ribs stay fixed to the garment as each joint turns.
// Fade before a thread becomes subpixel to keep distant replays shimmer-free.
textile.onBeforeCompile=shader=>{
  shader.vertexShader='attribute float knit; varying vec3 vCloth; varying vec3 vThreads;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vCloth=position;
    vThreads=vec3(dot(position,vec3(144.,46.,-138.)),dot(position,vec3(-51.,187.,53.)),knit);
  `);
  shader.fragmentShader='varying vec3 vCloth; varying vec3 vThreads;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 pitch=fwidth(vThreads.xy);
    float visibility=vThreads.z*(1.-smoothstep(.20,.65,max(pitch.x,pitch.y)));
    vec2 yarn=abs(fract(vThreads.xy)-.5)-.25;
    diffuseColor.rgb*=1.+visibility*dot(yarn,vec2(.28,.39));
    // Broad puckering across each panel survives even where threads are
    // subpixel. The folded seam is in object space and cannot swim.
    vec3 foldCoord=vCloth*vec3(22.,71.,19.);
    float seam=sin(foldCoord.y+1.9*sin(foldCoord.x+.35*foldCoord.y)+foldCoord.z);
    float ridge=cos(1.7*foldCoord.y-foldCoord.x+2.2*sin(foldCoord.z));
    float clothFade=vThreads.z*(1.-smoothstep(.35,1.8,fwidth(foldCoord.y)));
    float valley=smoothstep(.35,1.,seam)*(.6+.4*ridge);
    diffuseColor.rgb*=1.+clothFade*(.048*ridge-.19*valley+.032);
  `);
};
const enamel=new T.MeshStandardMaterial({vertexColors:true,roughness:.24,metalness:.16,side:T.DoubleSide});
// A soft sky and floodlight reflection on enamel, evaluated in world space.
// This keeps the highlight stable when the interactive camera changes sides.
enamel.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 eye = normalize(vViewPosition);
    vec3 viewRay = inverseTransformDirection(reflect(-eye, normal),viewMatrix);
    float grazing = pow(1.0 - clamp(dot(normal,eye),0.0,1.0), 4.0);
    float sky = smoothstep(.28,.42,viewRay.y);
    float lamps = (1.0 - smoothstep(.015,.105,abs(viewRay.y-.25))) *
      (.42 + .32*cos(10.*atan(viewRay.x,viewRay.z+.0001)));
    float azimuth=atan(viewRay.x,viewRay.z+.0001);
    float bank=smoothstep(-.4,.15,cos(azimuth*8.+.25));
    float precisionFade=1.-smoothstep(.006,.13,fwidth(viewRay.y));
    float spots=.6+.4*cos(azimuth*138.)*precisionFade;
    float rim=1.-smoothstep(.005,.028,abs(viewRay.y-.108));
    vec3 reflected=vec3(.024,.043,.027)+sky*vec3(.43,.64,.91);
    reflected+=vec3(.55,.74,1.)*rim*precisionFade;
    reflected+=vec3(1.45,1.58,1.8)*lamps*(.6+bank*spots*2.);
    outgoingLight += (.064 + grazing*.45)*reflected;
    #include <opaque_fragment>
  `);
};
const palette=[0x6b402a,0x87563d,0x513021,0xb47751,0x976040,0xce9368,0x633e32,0xd89d72];

export function createAthlete({primary=0xa51932,secondary=0xffffff,helmet=0xcab17f,pants=0xd8be8c,skin,number,pose='set',seed=0}={}){
  seed=Math.abs(Math.round(Number(seed)||0));
  if(!Object.hasOwn(poses,pose))pose='set';
  const group=new T.Group();
  const [height,degrees,feet,arms]=poses[pose];
  const hip=v(0,height,0);
  const c=color(primary),a=color(secondary),hat=color(helmet),trouser=color(pants),complexion=color(skin??palette[(seed*3+5)%palette.length]);
  const light=(c.r*.2126+c.g*.7152+c.b*.0722)>.48;
  const print=light?(a.r+a.g+a.b<1.5?a:ink):pearl;
  const outline=light?shade(c,.35):shade(a,.4);
  const kit=new Surface(),lower=new Surface(),shell=new Surface();
  const lean=degrees*Math.PI/180,up=v(sin(lean),cos(lean)),forward=v(cos(lean),-sin(lean));
  const point=(x,y,z=0)=>at(hip,forward,x,up,y,Z,z);
  const bulk=pose==='line'?1.16:.974+.012*(seed%5);
  const legs=pose==='live'?[]:null,limbs=legs?[]:null;
  const kneeling=pose==='kneel'||pose==='hold';
  for(let i=0;i<2;i++)leg(lower,hip,feet[i],2*i-1,trouser,c,a,bulk,seed,kneeling,legs);
  lower.ell(at(hip,Y,.024),.164*bulk,.159,.214*bulk,trouser,Y,X,16,8);
  // Compression waist, belt, widening rib cage, chest pads, collar and neck.
  const waist=[[-.129,.096,.154],[-.085,.154,.211],[-.043,.174,.229],[0,.177,.233],[.131,.149,.195],[.18,.153,.192]];
  kit.loft(waist.map(([y,w,d],i)=>[point(0,y),w*bulk,d*bulk,
    shade(trouser,[.59,.85,1.02,1,.75,.72][i])]),forward,Z,trouser,16,.78);
  kit.grid(4,2,false,(i,j)=>{
    const [y,w]=waist[i];
    return [point(-w*bulk-.002,y,(1-j)*.009),shade(trouser,j===1?.4:.9)];
  });
  kit.loft([.074,.082,.121,.13].map((y,i)=>[point(0,y),.171*bulk,.225*bulk,shade(trouser,[.18,.34,.39,.19][i])]),forward,Z,trouser,24,.76);
  for(let n=0;n<8;n++){
    kit.grid(3,2,false,(i,j)=>{
      const a=TAU*(n+.5)/8+(j-1)*.079;
      return [point([.167,.176,.176,.164][i]*bulk*pow(cos(a),.76),.066+.023*i,[.218,.231,.231,.215][i]*bulk*pow(sin(a),.76)),shade(trouser,i===0||i===3?.62:j===1?1.12:.9)];
    });
  }
  kit.ell(point(.17*bulk,.101),.014,.024,.042,charcoal,up,forward,8,4);
  kit.ell(point(.182*bulk,.101),.006,.017,.03,shade(pearl,.6),up,forward,8,4);
  const shape=[
    [.125,.15,.201,0,.52],[.152,.167,.215,0,.94],[.164,.165,.211,0,.89],
    [.176,.157,.203,0,.69],[.189,.161,.207,0,.91],[.198,.167,.212,0,1.04],
    [.221,.159,.205,0,.77],[.239,.167,.213,0,1.02],[.256,.163,.209,0,.82],
    [.272,.167,.213,.002,1],[.354,.175,.23,.004,.99],
    [.407,.179,.246,.003,1],[.47,.19,.264,.006,1],[.552,.193,.279,.004,1],
    [.602,.188,.294,-.002,.98],[.661,.161,.286,-.013,1],[.704,.12,.241,-.02,1],
    [.737,.091,.132,-.006,.92],[.749,.079,.025,0,.74]];
  // Ease the gathers out below the twill. Using the same warped cross
  // section for both seams and knit keeps their edges flush at the hips.
  const jersey=(i,ang,lift=0)=>{
    const [y,w,d,off]=shape[i];
    const fade=Math.max(0,1-((y-.205)/.079)**2);
    const fold=fade*(.016*sin(3*ang+seed+i*.26)+.007*cos(5*ang-seed));
    const pinch=lift+fade*.006*sin(4*ang+i*.91+seed);
    return point(off+(bulk*w+pinch)*pow(cos(ang),.72),y+fold,(bulk*d+pinch)*pow(sin(ang),.72));
  };
  kit.textile(()=>kit.grid(shape.length-1,28,true,(i,j)=>{
    const ang=j*TAU/28,panel=abs(sin(ang))**8;
    const [y,,,,tint]=shape[i];
    return [jersey(i,ang),shade(c,tint*(1-(y<.66?.29:.12)*panel))];
  }));
  const armpit=shape.findIndex(([y])=>y>=.552);
  for(let side of [-1,1]){
    // Ribbed side panel follows the body through the shoulder pad.
    for(const edge of [-1,1]){
      kit.grid(armpit,2,false,(i,j)=>{
        const t=(.23+.085*sin(i*Math.PI/armpit))*edge+.032*(j-1);
        return [jersey(i,side*(Math.PI/2-t),j===1?.0035:.0015),shade(c,j===1?.46:.94)];
      },side===-1);
    }
    const patch=(x,h,z)=>{
      const i=shape.findIndex(r=>r[0]>h);
      const [h0,w0,d0,off0]=shape[i-1],[h1,w1,d1,off1]=shape[i];
      const alpha=(h-h0)/(h1-h0),w=(w0+(w1-w0)*alpha)*bulk,d=(d0+(d1-d0)*alpha)*bulk;
      const width=w*Math.pow(1-Math.pow(abs(x/d),2/.72),.72/2);
      return point(off0+(off1-off0)*alpha+side*(width+z),h,-x*side);
    };
    // Padded yoke with a raised welt. The seam runs below the collar.
    kit.grid(3,14,false,(i,j)=>{
      const t=(j-7)/7;
      const p=patch(.249*t*bulk,.602+.01*i-.04*t*t,[.002,.005,.006,.003][i]);
      return [p,shade(c,[.88,.45,1.19,.96][i])];
    },true);
    marking(kit,number,(x,y,z)=>patch(x,.443+y,.005+z),.028,.041,print,outline);
  }
  const neck=point(.032,.752);
  kit.bone(point(0,.665),at(neck,Y,.096),[[0,.122],[.5,.111],[1,.093]],complexion);
  const collar=[];
  for(let i=0;i<=24;i++){
    const ang=Math.PI+i*TAU/24;
    collar.push(point(.028+.136*cos(ang),.718-.081*Math.max(0,cos(ang))**3,.135*sin(ang)));
  }
  kit.cord(collar,.017,shade(c,.52));
  kit.cord(collar.map(p=>at(p,up,.013)),.007,a);
  for(let i=0;i<2;i++){
    const side=i*2-1;
    const shoulder=point(-.003,.593,.259*bulk*side);
    const [ex,ey,ez,hx,hy,hz]=arms[i];
    const elbow=at(shoulder,X,ex,Y,ey,Z,side*(ez-.259)*bulk),hand=at(shoulder,X,hx,Y,hy,Z,side*(hz-.259)*bulk);
    arm(kit,shoulder,elbow,hand,side,c,a,complexion,bulk,seed,pose,limbs);
  }
  head(shell,legs?shell:kit,at(neck,Y,.133,X,.049+.06*sin(lean)),c,hat,a,complexion,((seed%5)-2)*.034,number);
  const pivot=new T.Group();pivot.position.copy(hip);group.add(pivot);
  function section(surface,parent,origin,mat,name){
    const mesh=new T.Mesh(surface.resolve(origin),surface.fabric.length?textile:mat);
    mesh.castShadow=mesh.receiveShadow=true;mesh.name=name;parent.add(mesh);
    return mesh;
  }
  if(legs)return makeRig(group,pivot,lower,kit,shell,legs,limbs,hip,section,cloth,enamel,neck)
  section(lower,group,v(),cloth,'Pants and cleats');
  section(kit,pivot,hip,cloth,'Uniform and upper body');
  section(shell,pivot,hip,enamel,'Helmet and cage');
  group.name='Football athlete '+String(number??'');
  const phase=seed*2.39996;
  group.userData.pose=(t=0)=>{
    const p=t*2.55+phase;
    pivot.rotation.z=.009*sin(p);
    pivot.rotation.y=.011*sin(.74*p+1.23);
    pivot.position.y=height+.003*cos(p);
  };
  return group;
}
