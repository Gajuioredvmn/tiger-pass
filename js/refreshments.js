import * as T from '../lib/three.module.min.js';
import {VCOM,FCOM} from './glsl.js';
const V=(...a)=>new T.Vector3(...a),M=()=>new T.Matrix4();
const ease=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);

// Per-kit vertex runs for the removable drink only. Leave the retaining
// rings, mounts and vents on the original shell. No changes to the pack.
export const cups={
 // first, end, base (mm), grip radius, height to lip
 tsubame:[33404,38309,-480,-373,-599,33,150],
 kitsune:[32215,33104,-448,-368,-578,26,105],
 shihu:[25865,31241,-414,-356,-566,35,166],
 mikado:[34534,35423,-415,-344,-576,26,105],
 rusa:[24759,25608,-416,-355,-570,29,150],
 okami:[28702,34213,-452,-378,-578,30,79]
};
export function separateDrink(cab,id){
 const old=cab.beverage;
 if(old){cab.g.remove(old.mesh);old.mesh.geometry.dispose();cab.beverage=null;}
 const profile=cups[id];
 if(!profile)return;
 const [first,end,x,y,z,r,height]=profile,shell=cab.p.shell,geo=shell.geometry;
 const pos=geo.attributes.position,sc=shell.material.uniforms.sc.value;
 if(pos.count<end)return;
 // A new kit must not accidentally animate a different part.
 for(let i=first;i<end;i++){
  const d=Math.hypot(pos.getX(i)*sc-x*.001,pos.getZ(i)*sc-z*.001);
  if(d>.051||Math.abs(pos.getY(i)*sc-y*.001-.084)>.108)return;
 }
 const cup=[],trim=[],index=geo.index.array;
 for(let j=0;j<index.length;j+=3){
  const i=index[j],out=i>=first&&i<end?cup:trim;
  out.push(i,index[j+1],index[j+2]);
 }
 const part=new T.BufferGeometry();
 for(const [name,a] of Object.entries(geo.attributes))part.setAttribute(name,a);
 part.setIndex(cup);
 const mesh=new T.Mesh(part,shell.material);
 mesh.frustumCulled=mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=mesh.visible=false;
 mesh.layers.mask=shell.layers.mask;mesh.renderOrder=shell.renderOrder;cab.g.add(mesh);
 cab.beverage={id,mesh,base:V(x*.001,y*.001,z*.001),radius:r*.001,height:height*.001,
  original:geo.index,empty:new T.BufferAttribute(new index.constructor(trim),1)};
}
export function showDrink(cab,pose){
 const b=cab.beverage;
 if(!b)return;
 const shell=cab.p.shell,visible=!!pose;
 if(visible!==b.mesh.visible){
  shell.geometry.setIndex(visible?b.empty:b.original);
  b.mesh.visible=visible;
 }
 if(visible)cab.set(b.mesh,pose.clone().multiply(M().makeTranslation(-b.base.x,-b.base.y,-b.base.z)));
}

// The palm and cup use a single moving frame. Lift clear of the rings
// vertically, go around the wheel and bring the lip to the lower edge
// of the field of view before tilting. Reverse the order on release.
export function drinkPose(b,t,exit){
 const arm=ease(0,.43,t)*(1-ease(2.19,2.64,t))*(1-ease(.66,1,exit));
 const off=1-ease(0,.66,exit);
 const up=ease(.46,.76,t)*(1-ease(1.9,2.18,t))*off;
 const draw=ease(.68,1.19,t)*(1-ease(1.51,1.98,t))*off;
 const tilt=ease(1.04,1.33,t)*(1-ease(1.39,1.68,t))*off;
 const grip=ease(.37,.50,t)*(1-ease(2.14,2.27,t))*(1-ease(.58,.75,exit));
 const seat=b.base;
 const offset=V(-.054,-.033,-.103);
 const turn=M().makeRotationZ(-.09*draw-(b.id==='shihu'?.14:.52)*tilt)
  .multiply(M().makeRotationX(.11*draw+.44*tilt));
 const lip=V(0,b.height,b.radius*.67).applyMatrix4(turn);
 const p=seat.clone();
 p.y+=up*.106;
 p.z+=.064*up;
 p.lerp(offset.sub(lip),draw);
 const arc=Math.sin(draw*Math.PI);
 p.x-=.062*arc;p.y+=.061*arc;p.z+=.114*arc;
 const pose=turn.setPosition(p);
 const hand=pose.clone().multiply(M().makeRotationY(1.12-.84*draw))
  .multiply(M().makeScale(-1,1,1)).multiply(M().makeTranslation(0,b.id==='okami'?-.014:.01,0));
 return {pose,hand,arm,grip,draw};
}

// Small hand-held props are batched by moving part. Dimensions in metres.
function model(cab,build){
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
  uniforms:{uCab:cab.U.uCab,night:cab.U.uNight||{value:0}},
  vertexShader:VCOM+`
   uniform mat4 uCab;in vec3 position,normal,color;out vec3 N,paint,P;
   void main(){N=mat3(modelMatrix)*normal;paint=color;P=position;
    place((uCab*modelMatrix*vec4(position,1.)).xyz);}`,
  fragmentShader:FCOM+`
   in vec3 N,paint,P;uniform float night;
   void main(){
    vec3 n=normalize(N);
    float d=max(0.,dot(n,normalize(vec3(-.2,.87,.46))));
    float spec=pow(max(0.,dot(n,normalize(vec3(.25,.59,.73)))),44.);
    float grain=vns(P.xy*640.);
    vec3 a=paint*(.39+.57*d)*(.85+.19*grain)+vec3(.42*spec);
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
// Local +X points from the fingertips to the lips.
function candy(cab){
 return model(cab,({add,blob,rod})=>{
  rod(.012,0,0,.0026,.105,0xfff5db);
  rod(-.003,0,0,.0076,.03,0xdf3051);
  for(const x of [-.015,-.01,.007])rod(x,0,0,.0078,.0018,0xffbe66);
  blob(.063,0,0,.016,.016,.016,0xe82643);
  for(let i=-2;i<=2;i++){
   const x=i*.0055;
   add(new T.TorusGeometry(Math.sqrt(.016**2-x*x),.0011,6,24).rotateY(1.571),0xffba69,.063+x,0,0);
  }
 });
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
export function snackPose(cab,kind,t,exit){
 const pop=kind==='pop';
 const objects=cab.snacks??={};
 const s=(a,b)=>ease(a,b,t);
 const home=1-ease(.62,1,exit),off=1-ease(0,.62,exit);
 let item,arm,pinch;
 if(pop){
  const sweet=objects.sweet??=candy(cab);
  const rise=s(.47,1.09),lower=s(6.17,6.76);
  const mouth=rise*(1-lower)*(t>=1.09&&t<6.17?1:off);
  const loose=s(1.1,1.32)*(1-s(5.92,6.16));
  const angle=.96*(1-mouth)+.08*Math.sin(4.1*t)*loose;
  const tip=V(-.193,-.258,-.207).lerp(V(-.012,-.054,.005),mouth);
  tip.y+=.118*Math.sin(Math.PI*mouth);
  item=M().makeRotationX(.33*mouth).multiply(M().makeRotationZ(angle))
    .multiply(M().makeRotationY(-1.13*mouth));
  item.setPosition(tip.sub(V(.063,0,0).applyMatrix4(item)));
  sweet.visible=t>.385&&t<6.79;
  cab.set(sweet,item);
  arm=(s(0,.39)*(1-s(1.34,1.84))+s(5.56,5.94)*(1-s(6.78,7.18)))*home;
  pinch=1-loose;
 }else{
  if(!objects.tray)Object.assign(objects,lunch(cab));
  const {tray,spoon,food}=objects;
  const rise=s(.59,1.24)*(1-s(1.39,2.04))*off;
  const dip=s(.38,.6)*(1-s(.6,.76));
  const at=V(.108,-.36,-.229);
  tray.visible=true;
  cab.set(tray,M().makeRotationX(.105).setPosition(at));
  const tip=at.clone().add(V(.047,.06-.035*dip,0)).lerp(V(.034,-.067,-.045),rise);
  tip.y+=.057*Math.sin(Math.PI*rise);
  item=M().makeRotationZ(-.22+.65*rise).multiply(M().makeRotationY(.41*rise)).multiply(M().makeScale(-1,1,1));
  item.setPosition(tip.sub(V(.098,0,0).applyMatrix4(item)));
  spoon.visible=t>.37&&t<2.2;food.visible=t>.58&&t<1.32;
  cab.set(spoon,item);cab.set(food,item);
  arm=s(0,.38)*(1-s(2.21,2.6))*home;
  pinch=s(.3,.49)*(1-s(2.08,2.24));
 }
 // Rotate the stick between the pads without pointing the wrist
 // at the camera. The pickup grip's origin is its pinch point.
 const hand=(pop?M().makeRotationY(-.20).setPosition(V().setFromMatrixPosition(item)):
    item.clone().multiply(M().makeRotationZ(.34)))
   .multiply(M().makeTranslation(.009,.00058,-.00256));
 return {arm,hand,grip:pinch*home,side:pop?-1:1};
}
