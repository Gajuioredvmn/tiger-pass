import * as T from '../lib/three.module.min.js';
import {VCOM,FCOM} from './glsl.js';
import {popPickup} from './routine.js';
const V=(...a)=>new T.Vector3(...a),M=()=>new T.Matrix4();
const ease=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);

// Per-kit vertex runs for the removable drink only. Leave the retaining
// rings, mounts and vents on the original shell. No changes to the pack.
export const cups={
 // first, end, base (mm), grip radius
 tsubame:[33404,38309,-480,-373,-599,33],
 kitsune:[32215,33104,-448,-368,-578,26],
 shihu:[25865,31241,-414,-356,-566,35],
 mikado:[34534,35423,-415,-344,-576,26],
 rusa:[24759,25608,-416,-355,-570,29],
 okami:[28702,34213,-452,-378,-578,30]
};
// Millimetres in the cup frame. The two cans already have opened
// pull tabs. Locate the hole, not the centre of the can or the ring.
const tops={
 tsubame:{end:33404,from:[3,104,1],tip:[24,166,15],width:3.5},
 shihu:{end:31140,from:[8,115,3],tip:[25,169,16],width:5},
 okami:{end:28702,from:[4,119,3],tip:[17,179,19],width:4},
 rusa:{end:25251,tip:[0,146,0]},
 kitsune:{tip:[0,103,10]},mikado:{tip:[0,103,10]}
};
function openTop(cab,id,top){
 if(!top.end)return null;
 return model(cab,({add,blob,box})=>{
  const tube=(y1,y2,r1,r2,paint,open=false)=>add(
   new T.CylinderGeometry(r2*.001,r1*.001,(y2-y1)*.001,40,1,open),paint,0,(y1+y2)*.0005,0);
  if(id==='tsubame'){
   // The paper cup from the breakfast stand on Ming's round. A rolled
   // rim, pierced film, sunrise and a blue magpie in two-colour ink.
   const paper=0xfff0cc,blue=0x174581,red=0xdd3d26;
   tube(0,4,28,29,paper);
   tube(4,103,29,35,paper);
   tube(12,15,29.8,29.9,blue,true);
   tube(37,40,31.3,31.5,red,true);
   tube(42,43,31.7,31.8,red,true);
   tube(90,93,34.4,34.6,blue,true);
   tube(96,98,34.8,34.9,blue,true);
   tube(103,106,36,36,blue);
   tube(106,107,35.8,34.5,paper);
   add(new T.RingGeometry(.028,.030,32).rotateX(-Math.PI/2),red,0,.1073,0);
   add(new T.CircleGeometry(.0055,14).rotateX(-Math.PI/2),0x67322c,.004,.1074,.002);
   // Roll the ink around the tapered wall. Curved strips avoid
   // coplanar flicker on a distant mirror or a low-precision display.
   const print=(x,y,width,height,color,layer=0)=>{
    const r=29+6*(y-4)/99+.47+layer*.3;
    const a=.72+(x-width*.5)/33;
    add(new T.CylinderGeometry((r+height*.031)*.001,(r-height*.031)*.001,
      height*.001,Math.max(2,Math.ceil(width/5)),1,true,a,width/33),color,0,y*.001,0);
   };
   for(let j=-7;j<=7;j++){
    print(4,69+2*j,2*Math.sqrt(226-4*j*j),2.06,red);
   }
   for(const side of [-1,1])for(let j=0;j<3;j++)print(side*(31+3*j),63+5*j,19-4*j,1.9,blue);
   for(let j=-15;j<16;j++){
    const wing=j<0?15*Math.pow(-j/15,1.47):10*Math.pow(j/15,.75);
    const thick=(1-Math.abs(j)/16)*7+1;
    print(j*1.6-2,65+wing,1.74,thick,paper,1);
    print(j*1.6-2,63.6+wing,1.74,thick*.78,blue,2);
   }
   print(0,51,39,2,blue);
   print(0,47,24,1.5,blue);
  }
  if(id==='okami'){
   // Diluted longan honey in a ribbed amber tumbler, prepared before
   // the drive. There is no raw honey jar in the driver's hand.
   tube(0,6,26,30,0x433021);
   tube(6,111,30,33,0xbb5b11);
   for(let i=0;i<10;i++){
    const y=11+9*i,r=30.5+i*.27;
    tube(y,y+2,r+.6,r+.6,0xe0902b);
   }
   tube(38,84,32,33,0xf6ddad);
   for(const y of [39,81])tube(y,y+2,33.2,33.2,0x64391b);
   for(let i=0;i<7;i++){
    const a=i*Math.PI*2/7;
    add(new T.CylinderGeometry(.008,.008,.002,6).rotateX(1.571).rotateY(a),
      0xbb6617,.033*Math.sin(a),.061,.033*Math.cos(a));
   }
   tube(106,111,33.5,34,0xffbd50);
   tube(111,118,35,35,0x342e25);
   tube(118,122,35,32,0x635448);
   tube(122,123,30,30,0xf6ce81);
   tube(123,126,12,11,0x352722);
  }
  if(id==='rusa'){
   // The loop cap has been taken off. Show the recessed bore, rolled
   // lip and thread of the steel flask instead of drinking through it.
   tube(116,121,21,22,0x1a2426);
   tube(121,141,21,21,0x5f6968,true);
   for(const y of [123,128,133,138])tube(y,y+2,22,22,0xb5bcb4,true);
   tube(141,146,22,20,0xd9deda,true);
   tube(122,146,17,18,0x3c4649,true);
   tube(122,124,18,18,0x110c09);
   add(new T.RingGeometry(.018,.020,40).rotateX(-Math.PI/2),0xe8eceb,0,.146,0);
   return;
  }
  const start=V(...top.from).multiplyScalar(.001),end=V(...top.tip).multiplyScalar(.001);
  const axis=end.clone().sub(start),len=axis.length(),r=top.width*.001;
  const q=new T.Quaternion().setFromUnitVectors(V(0,1,0),axis.normalize());
  const stripe=(lo,hi,paint,rad=r)=>{
   const pos=start.clone().addScaledVector(axis,(lo+hi)*.5);
   add(new T.CylinderGeometry(rad,rad,hi-lo,18,1,true).applyQuaternion(q),paint,...pos.toArray());
  };
  for(let i=0;i<10;i++)stripe(len*i/10,len*(i+1)/10,id==='shihu'?0xa60e1e:i%2?0xfff6df:id==='okami'?0xe39822:0xc94d72);
  stripe(len-.012,len,0x40170c,.77*r);
  add(new T.RingGeometry(.77*r,r,18).rotateX(-Math.PI/2).applyQuaternion(q),0xffebc8,...end.toArray());
  add(new T.CircleGeometry(.78*r,18).rotateX(-Math.PI/2).applyQuaternion(q),0x160d09,
    ...end.clone().addScaledVector(axis,-.010).toArray());
 });
}

// Position the cup AND its bracket in front of the driver's vent. The
// last column is the dashboard attachment, behind the three-sided clip.
// Keep the packed geometry shared by showroom, replay and the other car
// immutable. Each seat gets its own position stream only when dressed.
const docks={
 // x, y, z, end of fixed holder, anchor depth (millimetres)
 tsubame:[-375,-254,-559,38309,-625],
 shihu:  [-337,-234,-555,32094,-618],
 kitsune:[-388,-242,-543,34001,-607],
 mikado: [-397,-267,-569,36320,-633],
 rusa:   [-394,-275,-561,26505,-630],
 okami:  [-409,-248,-526,35110,-621]
};
function mount(cab,id,first,end,pos,sc,origin){
 const [x,y,z,last,back]=docks[id];
 const anchor=V(x*.001,y*.001,z*.001);
 const delta=anchor.clone().sub(origin);
 const shifted=pos.clone();
 const [dx,dy,dz]=delta.multiplyScalar(1/sc).toArray().map(Math.round);
 const move=(start,stop,clip)=>{
  for(let i=start;i<stop;i++){
   const px=pos.getX(i),py=pos.getY(i),pz=pos.getZ(i);
   // Extend just the back of the clip into the louvres. Keep the
   // front ring concentric with the cup, clear of the moving hand.
   const rear=clip&&pz*sc<origin.z-.043;
   shifted.setXYZ(i,px+dx,py+dy,rear?Math.round(back*.001/sc):pz+dz);
  }
 };
 move(first,end,false);
 move(end,last,true);
 if(id==='shihu')move(50682,51441,false);
 cab.p.shell.geometry.setAttribute('position',shifted);
 return anchor;
}
function breakfastRack(cab){
 return model(cab,({add,box})=>{
  const ink=0x242837,rim=0x555c6c;
  box(0,.017,-.053,.039,.022,.037,ink);
  box(0,.012,-.038,.034,.044,.008,ink);
  add(new T.CylinderGeometry(.038,.036,.005,28),ink,0,-.003,0);
  for(const [height,tint] of [[.002,rim],[.027,ink],[.029,rim]]){
   add(new T.TorusGeometry(.036,.0026,6,30).rotateX(Math.PI*.5),tint,0,height,0);
  }
  for(const side of [-1,1])box(side*.036,.014,0,.004,.027,.013,ink);
 });
}
export function separateDrink(cab,id){
 const old=cab.beverage;
 if(old){
  cab.g.remove(old.mesh);old.mesh.geometry.dispose();
  if(old.top){cab.g.remove(old.top);old.top.geometry.dispose();old.top.material.dispose();}
  if(old.rack){cab.g.remove(old.rack);old.rack.geometry.dispose();old.rack.material.dispose();}
  cab.beverage=null;
 }
 const profile=cups[id];
 cab.p.shell.material.uniforms.milk.value=0;
 if(!profile)return;
 const [first,end,x,y,z,r]=profile,shell=cab.p.shell,geo=shell.geometry;
 const pos=geo.attributes.position,sc=shell.material.uniforms.sc.value;
 if(pos.count<end)return;
 // A new kit must not accidentally animate a different part.
 for(let i=first;i<end;i++){
  const d=Math.hypot(pos.getX(i)*sc-x*.001,pos.getZ(i)*sc-z*.001);
  if(d>.051||Math.abs(pos.getY(i)*sc-y*.001-.084)>.108)return;
 }
 const info=tops[id],cut=info.end??end;
 const base=mount(cab,id,first,end,pos,sc,V(x*.001,y*.001,z*.001));
 shell.material.uniforms.milk.value=+(id==='shihu');
 const cup=[],trim=[],index=geo.index.array;
 for(let j=0;j<index.length;j+=3){
  const i=index[j];
  if(i>=cut&&i<end)continue;
  const out=i>=first&&i<end?cup:trim;
  out.push(i,index[j+1],index[j+2]);
 }
 const part=new T.BufferGeometry();
 for(const [name,a] of Object.entries(geo.attributes))part.setAttribute(name,a);
 part.setIndex(cup);
 const mesh=new T.Mesh(part,shell.material);
 mesh.frustumCulled=mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=mesh.visible=false;
 mesh.layers.mask=shell.layers.mask;mesh.renderOrder=shell.renderOrder;cab.g.add(mesh);
 const top=openTop(cab,id,info),rack=id==='tsubame'?breakfastRack(cab):null;
 const empty=new T.BufferAttribute(new index.constructor(trim),1);
 const original=top?new T.BufferAttribute(new index.constructor(trim.concat(cup)),1):geo.index;
 geo.setIndex(original);
 cab.beverage={id,mesh,base,rack,radius:r*.001,top,original,empty,holderEnd:docks[id][3],
  lip:V(...info.tip).multiplyScalar(.001),straw:!!info.from,
  parked:M().setPosition(base),local:M().makeTranslation(-base.x,-base.y,-base.z)};
 showDrink(cab,null);
}
export function showDrink(cab,pose,p,draw=0){
 const b=cab.beverage;
 if(!b)return;
 const shell=cab.p.shell,visible=!!pose;
 const tea=shell.material.uniforms.tea.value;
 tea.set(p?.sloshX||0,p?.sloshZ||0,p?.pearlX||0,p?.pearlZ||0);
 if(visible!==b.mesh.visible){
  shell.geometry.setIndex(visible?b.empty:b.original);
  b.mesh.visible=visible;
 }
 if(visible)cab.set(b.mesh,pose.clone().multiply(b.local));
 if(b.rack){b.rack.visible=shell.visible;cab.set(b.rack,b.parked);}
 if(b.top){
  if(b.straw){
   const tube=b.top.material.uniforms.straw.value;
   const free=.013*(1-ease(.23,.94,draw));
   tube.set((p?.strawX||0)*free,(p?.strawZ||0)*free,
    .001*(tops[b.id].from[1]+2),.001*tops[b.id].tip[1]);
  }
  b.top.visible=shell.visible;
  cab.set(b.top,pose||b.parked);
 }
}

// A short emergency return has to cover the full distance as well.
// Round off the acceleration at both ends and use most of the middle
// at constant speed, avoiding a spike in the last inch of the catch.
export function urgentReturn(a,b,x){
 const t=T.MathUtils.clamp((x-a)/(b-a),0,1),edge=.155;
 const r=Math.min(t,1-t);
 const v=(r<edge?r*r/(2*edge):r-edge/2)/(1-edge);
 return t>.5?1-v:v;
}

// The palm and cup use a single moving frame. Lift clear of the rings
// vertically, go around the wheel and bring the lip to the lower edge
// of the field of view before tilting. Reverse the order on release.
export function drinkPose(b,t,exit,lips,viewLip){
 // Even during a sudden brake the cup must come back over the ring
 // before it descends. A reach aborted before contact goes straight home.
 const height=ease(.46,.70,t)*(1-ease(1.97,2.18,t));
 const toward=ease(.70,1.19,t)*(1-ease(1.51,1.97,t));
 const back=.47*ease(0,.45,toward),park=back+.165*height;
 const arm=ease(0,.43,t)*(1-ease(2.19,2.64,t))*(1-urgentReturn(park,1,exit));
 const up=height*(1-ease(back,Math.max(.01,park),exit));
 const off=1-urgentReturn(0,Math.max(.01,back),exit),draw=toward*off;
 const tilt=ease(1.04,1.33,t)*(1-ease(1.39,1.68,t))*off;
 const grip=ease(.37,.50,t)*(1-ease(2.14,2.27,t))*(1-ease(Math.max(0,park-.06),park+.11,exit));
 const seat=b.base;
 const offset=(lips||viewLip)?.clone()||V(-.008,-.056,-.027);
 const turn=M().makeRotationZ(-.06*draw-(b.straw?.06:.26)*tilt)
  .multiply(M().makeRotationX((lips&&b.straw?.26:.08)*draw+(b.straw?.07:.91)*tilt));
 const lip=b.lip.clone().applyMatrix4(turn);
 const p=seat.clone();
 p.y+=up*.086;
 p.lerp(offset.sub(lip),draw);
 const arc=Math.sin(draw*Math.PI);
 p.x-=.016*arc;p.y+=.009*arc;p.z+=(lips?.061:.048)*arc;
 const pose=turn.setPosition(p);
 const hand=pose.clone().multiply(M().makeRotationY(1.12-(lips?2.32:.84)*draw))
  .multiply(M().makeScale(-1,1,1)).multiply(M().makeTranslation(0,.01,0));
 return {pose,hand,arm,grip,draw};
}

// Small hand-held props are batched by moving part. Dimensions in metres.
function model(cab,build,finish=''){
 const xyz=[],normal=[],col=[],indices=[];
 function add(g,paint,x,y,z){
  const tint=new T.Color(paint),a=g.attributes,start=xyz.length/3;
  for(let i=0;i<a.position.count;i++){
   const p=a.position,n=a.normal;
   xyz.push(x+p.getX(i),y+p.getY(i),z+p.getZ(i));
   normal.push(n.getX(i),n.getY(i),n.getZ(i));col.push(tint.r,tint.g,tint.b);
  }
  for(const k of g.index.array)indices.push(k+start);
  g.dispose();
 }
 const blob=(x,y,z,a,b,c,color)=>add(new T.SphereGeometry(1,12,9).scale(a,b,c),color,x,y,z);
 const box=(x,y,z,a,b,c,color)=>add(new T.BoxGeometry(a,b,c),color,x,y,z);
 const rod=(x,y,z,r,h,color)=>add(new T.CylinderGeometry(r,r,h,14).rotateZ(-Math.PI/2),color,x,y,z);
 build({add,blob,box,rod});
 const g=new T.BufferGeometry();
 for(const [key,v] of Object.entries({position:xyz,normal,color:col}))g.setAttribute(key,new T.Float32BufferAttribute(v,3));
 g.setIndex(indices);
 const m=new T.RawShaderMaterial({glslVersion:T.GLSL3,side:T.DoubleSide,
  uniforms:{uCab:cab.U.uCab,night:cab.U.uNight||{value:0},straw:{value:new T.Vector4(0,0,0,0)}},
  vertexShader:VCOM+`
   uniform mat4 uCab;uniform vec4 straw;in vec3 position,normal,color;out vec3 N,paint,P;
   void main(){N=mat3(modelMatrix)*normal;paint=color;P=position;
    if(straw.w>0.){
     float h=max(0.,(P.y-straw.z)/(straw.w-straw.z));
     P.xz+=straw.xy*h*h;
    }
    place((uCab*modelMatrix*vec4(P,1.)).xyz);}`,
  fragmentShader:FCOM+`
   in vec3 N,paint,P;uniform float night;uniform mat4 uCab;
   void main(){
    vec3 n=normalize(N);
    float d=max(0.,dot(n,normalize(vec3(-.2,.87,.46))));
    float spec=pow(max(0.,dot(n,normalize(vec3(.25,.59,.73)))),44.);
    float grain=vns(P.xy*640.);
    vec3 a=paint*(.39+.57*d)*(.85+.19*grain)+vec3(.42*spec);
    ${finish}
    oC=vec4(a*(1.-.68*night),-1./vZ);
   }`});
 const mesh=new T.Mesh(g,m);
 mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=mesh.frustumCulled=mesh.visible=false;
 mesh.renderOrder=-4;cab.g.add(mesh);return mesh;
}
function rice(blob,x,y,z,n,r){
 for(let j=0;j<n;j++){
  const a=j*2.4,u=Math.sqrt(j/n);
  blob(x+r*u*Math.sin(a),y+.003*Math.cos(3*a)-.003*u,z+r*u*Math.cos(a),
   .003,.002,.0019,[0xfff4db,0xe8d6b7,0xf1eada][j%3]);
 }
}
// +X follows the stick, from the grip to the centre of the candy.
// The thin wall at the open end and the mould seam catch windshield light.
const headX=.052,headRadius=.0134;
const candyFinish=`
 if(paint.g<.5){
  vec3 eye=normalize(cameraPosition-vW),nw=normalize(mat3(uCab)*n);
  float rim=1.-max(0.,dot(nw,eye));
  vec3 r=reflect(-eye,nw);
  float shine=pow(max(0.,dot(r,normalize(vec3(-.55,.72,.44)))),46.);
  float edge=pow(1.-abs(n.x),18.);
  float pulp=vns(P.xz*168.+P.y*60.);
  vec3 core=mix(vec3(.77,.059,.004),vec3(1.,.48,.025),.48+.39*n.y+.13*pulp);
  a=core*(.62+.38*d)+vec3(.32,.09,.01)*rim+.09*edge;
  a+=vec3(.95,.91,.75)*(shine+.13*pow(rim,3.)+.46*spec);
  a+=vec3(.25,.20,.12)*(1.-smoothstep(.012,.055,abs(r.y-.34)))*smoothstep(.08,.5,d);
 }`;
function candy(cab){
 return model(cab,({add,rod})=>{
  const start=-.021,end=headX-.009;
  rod((start+end)*.5,0,0,.00172,end-start,0xfffdf7);
  rod(start-.00004,0,0,.00110,.00012,0xc6c9c8);
  add(new T.SphereGeometry(headRadius,36,24),0xff8b19,headX,0,0);
  add(new T.TorusGeometry(headRadius-.00009,.00032,6,40).rotateY(Math.PI/2),0xff9e23,headX,0,0);
 },candyFinish);
}

// Citrus slices around the shoulder, scalloped seal and pleated twist.
// The print is evaluated in film space, so it follows the paper as it turns.
const foilFinish=`
 float phi=atan(P.z,P.y);
 float u=P.x/.0145;
 float fold=sin(18.*phi+1.8*u)+.38*sin(31.*phi-u*2.);
 vec3 ink=vec3(1.,.22,.009);
 if(u<-.89){
  ink=vec3(.91,.9,.85)*(.87+.11*sin(7.*phi+u*21.));
 }else if(u<-.12){
  float stripe=abs(fract(u*2.7+.4)-.5);
  ink=mix(vec3(.81,.063,.005),vec3(1.,.55,.033),1.-smoothstep(.055,.13,stripe));
 }else if(u<.69){
  vec2 q=vec2(fract(phi*1.27324+.5)-.5,(u-.25)*1.16);
  float radius=length(q);
  if(radius<.406){
   float segments=abs(sin(atan(q.y,q.x)*5.));
   float pith=1.-smoothstep(.015,.046,segments*radius);
   pith=max(pith,smoothstep(.317,.34,radius));
   ink=mix(vec3(1.,.29+.29*radius,.008),vec3(1.,.81,.32),pith);
  }
  if(length((q-vec2(.34,.32))*vec2(1.,1.9))<.128)ink=vec3(.06,.36,.014);
 }else{
  float seal=u+.045*cos(phi*8.);
  if(seal>.744)ink=vec3(.73,.031,.009);
  if(seal>.792)ink=vec3(1.,.72,.014);
 }
 a=ink*(.52+.48*d+.063*fold)+vec3(.72*spec+.12*pow(abs(fold)*.72,6.));`;
function wrapper(cab){
 return model(cab,({add})=>{
  const film=new T.SphereGeometry(.0145,48,28).rotateZ(-Math.PI/2);
  const p=film.attributes.position;
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
   const r=1+.027*Math.cos(18*Math.atan2(z,y)+118*x)*(1-ease(-.012,.009,x));
   p.setXYZ(i,x,y*r,z*r);
  }
  film.computeVertexNormals();
  add(film,0xff8316,0,0,0);
  add(new T.CylinderGeometry(.0062,.0024,.012,24).rotateZ(-Math.PI/2),0xfff3da,-.019,0,0);
  for(let i=0;i<3;i++)add(new T.TorusGeometry(.0031+i*.00084,.00043,5,20)
   .rotateY(1.43),0xfffaec,-.023+i*.003,0,0);
 },foilFinish);
}
function lunch(cab){
 const tray=model(cab,({box,blob})=>{
  box(0,-.012,0,.171,.028,.108,0xb74021);
  box(0,.001,0,.176,.006,.113,0xf7e6bd);
  box(0,.004,0,.167,.003,.105,0x46281f);
  box(.012,.01,0,.004,.011,.104,0xf7e6bd);
  blob(.047,.013,0,.031,.01,.048,0xe9daba);
  rice(blob,.046,.022,0,72,.032);
  for(let i=0;i<7;i++)blob(-.045+.028*Math.sin(i),.015,.028+.013*Math.cos(i),.018,.012,.010,[0x4c832e,0x8baf3e,0xd5641d][i%3]);
  for(let i=0;i<4;i++)blob(-.053+.004*i,.019,-.03+.01*i,.029,.012,.011,[0x9a451a,0xca6724][i%2]);
  blob(-.012,.018,-.027,.019,.008,.021,0xfdf5ce);
  blob(-.012,.024,-.027,.012,.006,.013,0xe4a228);
 });
 const spoon=model(cab,({blob,rod})=>{
  rod(.017,0,0,.004,.135,0xc9d2df);
  blob(-.006,0,0,.036,.0086,.0095,0x24546e);
  blob(.098,0,0,.028,.006,.018,0xd8e1e5);
 });
 const food=model(cab,({blob})=>{
  blob(.098,.008,0,.02,.009,.013,0xece0c7);
  rice(blob,.098,.016,0,16,.013);
  blob(.104,.022,0,.01,.007,.007,0xbb5d21);
 });
 return {spoon,food,tray};
}
// Pinch with the same pads all the way to the lips. Only the wrist
// tilts as the stick changes from upright to pointing at the driver.
const stemAxis=V(.84,0,.54).normalize();
const fingerToStick=V(0,0,.0057);
function popPose(cab,objects,opening,t,home,off){
 const sweet=objects.sweet??=candy(cab);
 const s=(a,b)=>ease(a,b,t);
 // Unwrap only at the grid. Once driving, use the bare candy.
 const lift=opening?s(.41,.97):s(.41,.86)*(1-s(6.35,6.78));
 const rise=opening?s(2.04,2.73):s(.67,1.10)*(1-s(6.17,6.56));
 const mouth=rise*(opening||t>=1.10&&t<6.17?1:off);
 const loose=opening?s(2.74,2.95):s(1.1,1.32)*(1-s(5.92,6.16));
 const point=V(-.171,-.245,-.211).lerp(V(opening?-.052:-.09,-.051,-.193),lift*off);
 const upright=V(.49,.85,.18).normalize();
 const axis=upright.clone();
 if(opening){
  // Resist the tug on the film, then relax the left wrist.
  const tug=s(1.36,1.66)*(1-s(1.66,1.96));
  point.addScaledVector(axis,-.014*tug);
 }
 point.lerp(cab.mouth?.at||V(-.012,-.054,.005),mouth);
 point.y+=.021*Math.sin(Math.PI*mouth);
 const sway=opening?0:.038*Math.sin(4.1*t)*loose*s(1.86,2.23)*(1-s(5,5.56));
 // In the side view, the lips close around the stick behind the
 // sphere. Keep it below the nose while the driver looks into the turn.
 const toward=cab.lips?V(.21+sway,.11,.972):V(.4+sway,-.47,.82);
 axis.lerp(toward,mouth).normalize();
 if(cab.lips)point.addScaledVector(axis,.016*mouth);
 const aim=new T.Quaternion().setFromUnitVectors(stemAxis,axis);
 const grip=point.clone().addScaledVector(axis,-headX);
 const item=M().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(V(1,0,0),axis));
 item.setPosition(grip);
 const hand=M().makeRotationFromQuaternion(aim).setPosition(grip.clone().sub(fingerToStick.clone().applyQuaternion(aim)));
 sweet.visible=t>.385&&(opening||t<6.79);
 cab.set(sweet,item);
 if(opening){
  const film=objects.film??=wrapper(cab);
  const twist=s(1.24,1.56),pull=s(1.5,1.87),lower=s(1.88,2.36);
  // Once free, keep the wrapper on its own path to the console.
  const centre=point.clone().lerp(V(-.052,-.051,-.193),pull).addScaledVector(upright,.049*pull);
  centre.x+=.046*pull+.125*lower;
  centre.y-=.032*pull+.266*lower;
  centre.z+=.006*pull-.02*lower;
  const pose=M().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(V(1,0,0),upright))
   .setPosition(centre).multiply(M().makeRotationX(1.28*twist-.42*lower));
  pose.scale(V(1-.4*pull,1-.5*pull,1-.29*pull));
  cab.set(film,pose);
  film.visible=t>.385&&t<2.36;
 }
 const arm=opening?s(0,.39)*(1-s(2.97,3.44)):
   s(0,.39)*(1-s(1.34,1.84))+s(popPickup,5.97)*(1-s(6.78,7.18));
 return {arm:arm*home,hand,grip:(1-loose)*home,side:-1};
}
export function snackPose(cab,kind,t,exit){
 const objects=cab.snacks??={};
 const s=(a,b)=>ease(a,b,t);
 if(kind==='pop'||kind==='unwrap')return popPose(cab,objects,kind==='unwrap',t,1-ease(.62,1,exit),1-ease(0,.62,exit));
 let item,arm,pinch;
 if(!objects.tray)Object.assign(objects,lunch(cab));
 const {tray,spoon,food}=objects;
 const lift=s(.59,1.24)*(1-s(1.39,2.04));
 const down=.42*ease(0,.76,lift),home=1-ease(down,1,exit);
 const rise=lift*(1-ease(0,Math.max(.01,down),exit));
 const dip=s(.38,.6)*(1-s(.6,.76));
 const support=cab.lap||M().makeRotationX(.105).setPosition(.108,-.36,-.229);
 tray.visible=true;
 cab.set(tray,support);
 const tip=V(.047,.06-.035*dip,0).applyMatrix4(support).lerp(cab.lips||V(.034,-.067,-.045),rise);
 tip.y+=.057*Math.sin(Math.PI*rise);
 item=M().makeRotationZ(-.22+.65*rise).multiply(M().makeRotationY(.41*rise)).multiply(M().makeScale(-1,1,1));
 item.setPosition(tip.sub(V(.098,0,0).applyMatrix4(item)));
 spoon.visible=t>.37&&t<2.2;food.visible=t>.58&&t<1.32;
 cab.set(spoon,item);cab.set(food,item);
 arm=s(0,.38)*(1-s(2.21,2.6))*home;
 pinch=s(.3,.49)*(1-s(2.08,2.24));
 // Roll the handle onto the thumb and the underside of the index
 // without moving the bowl, so the food still lands at the lips.
 const handle=V(-.00471,-.00023,.00031);
 const hand=item.clone().multiply(M().makeRotationZ(.2685))
  .multiply(M().makeRotationY(.1544)).multiply(M().makeRotationX(-.0215))
  .multiply(M().makeTranslation(-handle.x,-handle.y,-handle.z));
 return {arm,hand,handle,grip:pinch*home,side:1,draw:rise};
}
