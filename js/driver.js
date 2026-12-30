import {steeringAngle,frontAngle} from './steering.js'
import {handProfile,gripBase} from './hand-style.js';
import {handoff} from './routine.js';
import {DRAW,exchangeAtLips,cigaretteTilt,makeBreath,poseBreath} from './smoke.js';
import {solveArm} from './posture.js';
// Exterior driver, in car coordinates (+X forward, +Y up, -Z driver's left).
// The fitting rig's seated shoulder, elbow and wrist are the joint pivots.
// Each moving group batches all of its details into a single draw.
import * as T from '../lib/three.module.min.js';
import {VCOM,FCOM} from './glsl.js';
const V=(...a)=>new T.Vector3(...a),Y=V(0,1,0);
const {clamp,smoothstep}=T.MathUtils;
// Deterministic fragments for both cameras. One mesh per driver, with
// trajectories evaluated directly at replay time (also valid after a seek).
export function flakes(){
 const g=new T.BufferGeometry(),n=9;
 g.setAttribute('position',new T.BufferAttribute(new Float32Array(n*9),3).setUsage(T.DynamicDrawUsage));
 const tint=[],normal=[],uv=[];
 for(let i=0;i<n;i++)for(let j=0;j<3;j++){
  const v=.18+.11*(i%4);
  tint.push(v,v,v*.94);normal.push(0,1,0);uv.push(0,0);
 }
 g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setAttribute('tint',new T.Float32BufferAttribute(tint,3));
 g.setAttribute('flex',new T.Float32BufferAttribute(new Float32Array(n*3),1));
 return g;
}
export function scatter(mesh,t,air,inside){
 const pos=mesh.geometry.attributes.position;
 for(let j=0;j<pos.count;j++){
  const i=Math.floor(j/3),a=i*2.4,life=.17+.017*i;
  const size=(.0029-.00021*i)*(1-smoothstep(t,life*.58,life));
  const b=a+(j%3)*2.0944+t*(18+i);
  const x=-t*(.12+.13*Math.sin(a))+size*Math.cos(b);
  const y=-t*(.30+.23*Math.cos(a)+3.8*t)+size*Math.sin(b);
  const z=t*(.18+.11*Math.sin(2*a)+(1.45+.14*i)*air)+size*Math.cos(b+t*16);
  if(inside)pos.setXYZ(j,x,y,z);
  else pos.setXYZ(j,-z,y,x);
 }
 pos.needsUpdate=true;
}
export function thumbTap(f){
 return .54*smoothstep(f,1.42,1.68)+.48*smoothstep(f,1.785,1.88)
   -.69*smoothstep(f,1.88,1.984)-.33*smoothstep(f,1.984,2.21);
}
// Chen takes his field hat off before getting in. The forearm and
// close-up grip use the same albedo and plaid as his cockpit hands.
const chen=handProfile('okami');
const skin=new T.Color(...gripBase).multiply(new T.Color(...chen.skin));
const cloth=new T.Color(...chen.cloth),seam=0x37231d;
const mat=(sh,wind,clock,tap=null)=>new T.RawShaderMaterial({
 glslVersion:T.GLSL3,side:T.DoubleSide,uniforms:{...sh,air:wind,seconds:clock,tap:tap||{value:0}},
 vertexShader:VCOM+`
 in vec3 position,normal,tint;
 in float flex;
 uniform float air,seconds,tap;
 out vec3 base,N;
 out vec3 flannel;
 void main(){
  vec3 p=position,n=normal;
  ${tap?`
  float a=-tap*flex*.28;
  mat2 curl=mat2(cos(a),sin(a),-sin(a),cos(a));
  vec2 pivot=vec2(-.061,-.009);
  p.xz=pivot+curl*(p.xz-pivot);n.xz=curl*n.xz;
  vec4 world=modelMatrix*vec4(p,1.);
  `:`
  float strand=step(0.,flex);
  float phase=seconds*15.+position.z*46.+position.y*19.;
  float flutter=.56*sin(phase)+.32*sin(phase*1.67)+.12*sin(phase*2.71);
  // Flex weights are zero on the scalp, cuff seam and hand.
  vec3 breeze=vec3(-.019-.009*flutter,.006+.009*flutter,.004*sin(phase*.81));
  vec4 world=modelMatrix*vec4(p,1.);
  world.xyz+=mat3(modelMatrix)*breeze*air*abs(flex)*mix(.46,1.,strand);
  `}
  N=normalize(mat3(modelMatrix)*n);
  base=tint;
  flannel=vec3(position.z+position.x,position.y,float(distance(tint,vec3(${chen.cloth.join(',')}))<.0001));
  place(world.xyz);
 }`,
 fragmentShader:FCOM+`
 in vec3 base,N;
 in vec3 flannel;
 void main(){
  vec3 n=normalize(N);
  float sun=max(dot(n,uSunDir),0.);
  vec3 dye=base;
  if(flannel.z>.5){
   vec2 b=abs(fract(flannel.xy*24.)-.5);
   vec2 band=1.-smoothstep(vec2(.116),vec2(.16),b);
   float detail=1.-smoothstep(.004,.019,length(fwidth(flannel.xy)));
   dye=mix(base,base*(1.-.38*band.x-.32*band.y)+
    vec3(.107,.073,.05)*(2.-smoothstep(.012,.049,abs(b.x-.237))-smoothstep(.012,.049,abs(b.y-.236))),detail);
  }
  vec3 col=dye*(.34+.22*n.y+.44*sun)*(1.-.67*uNight);
  col+=.026*pow(max(dot(normalize(cameraPosition-vW),n),0.),10.);
  if(base.r>.94&&base.g<.12)col+=vec3(1.3,.095,.008);
  oC=vec4(fogC(col,vW),-1./vZ);
 }`
});
function batch(parent,material,build){
 const xyz=[],rgb=[],idx=[],weights=[];
 function add(geo,c,p,scale,rotation,flex){
  if(scale)geo.scale(...scale);
  if(rotation)geo.applyQuaternion(rotation);
  geo.translate(...p);
  const start=xyz.length/3,col=new T.Color(c),a=geo.attributes.position;
  for(let i=0;i<a.count;i++){
   xyz.push(a.getX(i),a.getY(i),a.getZ(i));
   rgb.push(col.r,col.g,col.b);
   weights.push(flex?flex(a.getX(i),a.getY(i),a.getZ(i)):0);
  }
  for(const j of geo.index.array)idx.push(start+j);
  geo.dispose();
 }
 const oval=(p,size,c,rot,flex)=>add(new T.SphereGeometry(1,14,10),c,p,size,rot,flex);
 const rod=(a,b,r,s,c,flex)=>{
  const d=V(...b).sub(V(...a));
  add(new T.CylinderGeometry(s,r,d.length(),10),c,V(...a).lerp(V(...b),.5).toArray(),
    null,new T.Quaternion().setFromUnitVectors(Y,d.normalize()),flex);
 };
 // Profile rings along local Y, used for tapered limbs and the jaw.
 function rings(rows,c,flex){
  const g=new T.LatheGeometry(rows.map(([h,r])=>new T.Vector2(r,h)),28)
  const p=g.attributes.position;
  for(let j=0;j<p.count;j++){
   const [,r,width,dx=0]=rows[j%rows.length];
   p.setXYZ(j,p.getX(j)+dx,p.getY(j),p.getZ(j)*width/r);
  }
  add(g,c,[0,0,0],null,null,flex);
 }
 build(oval,rod,rings);
 const g=new T.BufferGeometry();
 for(const [key,array,size] of [['position',xyz,3],['tint',rgb,3],['flex',weights,1]])
  g.setAttribute(key,new T.Float32BufferAttribute(array,size));
 g.setIndex(idx);g.computeVertexNormals();
 const m=new T.Mesh(g,material);parent.add(m);return m;
}
function bust(oval,rod){
 const edge=(x,y,z)=>-smoothstep(y,.86,1.04)*smoothstep(-z,.38,.58);
 oval([-.487,.807,-.36],[.133,.27,.196],cloth,null,edge);
 oval([-.478,.968,-.36],[.118,.108,.229],cloth,null,edge);
 rod([-.481,1.00,-.36],[-.48,1.104,-.36],.065,.055,skin);
 rod([-.48,.995,-.36],[-.48,1.06,-.36],.104,.086,seam,edge);
 rod([-.426,1.019,-.523],[-.333,.699,-.245],.026,.025,0x1c1c22);
}
function face(oval,rod,rings){
 rings([[-.114,.006,.005,.057],[-.108,.039,.034,.044],[-.093,.068,.053,.022],
  [-.071,.083,.063,.014],[-.036,.089,.077,.006],[.003,.096,.082,-.002],
  [.049,.092,.079,-.004],[.091,.065,.059,-.006],[.111,.007,.008,-.012]],skin);
 rings([[-.035,.008,.009,.096],[-.028,.017,.019,.103],[-.018,.016,.016,.101],
  [.018,.008,.009,.092]],0xb07758);
 oval([.097,-.057,0],[.005,.003,.031],0x552827);
 for(const s of [-1,1]){
  oval([-.01,-.01,s*.082],[.019,.028,.012],skin);
  oval([.083,.003,s*.037],[.013,.018,.032],0x1c2429);
  rod([.085,.005,.059*s],[-.012,.004,.087*s],.003,.003,0x171614);
  rod([.099,.025,.017*s],[.076,.027,.061*s],.005,.003,0x302121);
  rod([.099,-.035,.003*s],[.092,-.048,.039*s],.007,.004,0x45332c);
 }
 rod([.096,.006,-.016],[.096,.006,.016],.003,.003,0x161516);
 // Scalp cap, grey temples and independently sprung tips.
 oval([-.023,.047,0],[.106,.084,.094],0x29231e);
 oval([-.073,-.004,0],[.048,.096,.076],0x211d19);
 for(let j=0;j<41;j++){
  const a=j*2.399,x=.066*Math.sin(a),z=.071*Math.cos(a);
  const y=.080+.017*Math.sin(j*5);
  const from=[x,y,z],to=[x-.077,y+.016+.008*Math.sin(a),z*1.05];
  rod(from,to,.013,.001,j%5?0x282322:0x625953,
    (u,v,w)=>smoothstep(x-u,.007,.077)*(.68-.28*Math.sign(z)));
 }
 for(const s of [-1,1])for(let j=0;j<20;j++){
  const x=.054-j*.006;
  rod([x,.060,s*.076],[x-.033,.012-.0032*j+.009*Math.sin(j*1.8),s*.086],.009,.001,
    j%4?0x382f2b:0x82756b,(a,y)=>smoothstep(.04-y,.005,.065)*(s<0?.71:.28));
 }
}
function upper(oval,rod,rings){
 const flap=(x,y,z)=>-smoothstep(y,.18,.29);
 rings([[-.066,.008,.008],[-.048,.053,.057],[0,.074,.073],
  [.086,.070,.073],[.142,.063,.067],[.163,.066,.070],[.175,.061,.065],
  [.207,.064,.066],[.216,.059,.063],[.252,.06,.064],[.277,.055,.056]],cloth,flap);
 rod([0,.248,0],[0,.267,0],.062,.061,seam,flap);
 oval([0,.284,0],[.047,.047,.048],cloth);
}
function fore(oval,rod,rings){
 const cuff=.28-chen.shape[3];
 rings([[-.039,.01,.01],[-.024,.043,.044],[0,.052,.055],[.051,.053,.053],
  [.091,.050,.049],[cuff-.038,.045,.044],[cuff-.033,.049,.050],[cuff,.044,.045]],cloth);
 rod([0,cuff-.006,0],[0,cuff,0],.045,.044,seam);
 rings([[cuff-.006,.039,.039],[cuff+.024,.039,.038],[.251,.031,.032],
  [.28,.030,.029],[.292,.025,.024]],skin);
}
function fist(oval,rod){
 oval([0,.044,0],[.023,.055,.043],skin);
 for(let i=0;i<4;i++){
  const z=(i-1.5)*.018;
  rod([.004,.079,z],[.011,.112,z],.010,.009,skin);
  rod([.011,.112,z],[.035,.117,z],.009,.008,skin);
  oval([.035,.117,z],[.009,.008,.008],skin);
 }
 oval([.023,.053,-.033],[.016,.034,.014],skin);
}
function cigarette(oval,rod){
 rod([0,0,0],[.068,0,0],.004,.004,0xf0e8d9);
 rod([.064,0,0],[.069,0,0],.0042,.0042,0xff470a);
}
function connect(mesh,a,b){
 const dir=b.clone().sub(a);
 mesh.position.copy(a);

 mesh.quaternion.setFromUnitVectors(Y,dir.normalize());
}
function arm(parent,material){
 return {upper:batch(parent,material,upper),fore:batch(parent,material,fore),
  fist:batch(parent,material,fist)};
}
function create(cv,sh,grip){
 const group=new T.Group();cv.body.add(group);
 const wind={value:0},clock={value:0},material=mat(sh,wind,clock);
 const torso=batch(group,material,bust);
 const head=batch(group,material,face);
 const left=arm(group,material),right=arm(group,material);
 // Crop the close-up mesh at the wrist. Both cameras share the grip.
 const hand=new T.BufferGeometry(),pos=grip.attributes.position;
 hand.setAttribute('position',pos.clone());
 const color=new T.Color(skin);
 const rgb=new Float32Array(pos.count*3);
 for(let i=0;i<pos.count;i++)color.toArray(rgb,i*3);
 hand.setAttribute('tint',new T.BufferAttribute(rgb,3));
 const tap={value:0},weights=new Float32Array(pos.count),j=grip.attributes.joint;
 for(let i=0;i<pos.count;i++)if(j.getZ(i)===5)weights[i]=smoothstep(j.getX(i),.38,.85);
 hand.setAttribute('flex',new T.BufferAttribute(weights,1));
 const triangles=[],index=grip.index.array;
 for(let i=0;i<index.length;i+=3)
  if(Math.min(pos.getX(index[i]),pos.getX(index[i+1]),pos.getX(index[i+2]))>-.141)
   triangles.push(index[i],index[i+1],index[i+2]);
 hand.setIndex(triangles);hand.computeVertexNormals();
 const fingers=new T.Mesh(hand,mat(sh,wind,clock,tap));group.add(fingers);
 const dust=new T.Mesh(flakes(),material);
 dust.frustumCulled=false;group.add(dust);
 const stick=batch(group,material,cigarette);
 const filter=batch(group,material,(_,rod)=>rod([-.024,0,0],[0,0,0],.00425,.00425,0xc77d41));
 const ash=batch(group,material,(_,rod)=>rod([0,0,0],[.01,0,0],.004,.0037,0x948e88));
 const breath=makeBreath(group,sh.uNight);
 return {group,wind,clock,breath,torso,head,left,right,fingers,stick,filter,ash,tap,dust};
}
const wheel=V(.155,.877,-.36),axis=V(.9272,-.3746,0).normalize();
const palmToWrist=V(-.133,-.040,.014);
function pose(rig,car,rest,clock,air,dt,shift,steer){
 rig.clock.value=clock;
 rig.wind.value+=(air-rig.wind.value)*(1-Math.exp(-dt*6));
 const p=car.posture,dx=.093*(p?.pitch||0)+(p?.forward||0)+(p?.belt||0)+.023*(p?.pressure||0),dz=p?.right||0;
 const twist=(p?.twist||0)+(p?.shoulderTurn||0),drop=.061*(p?.pitch||0)+(p?.release||0)*.014-(p?.flinch||0)*.028-(p?.breath||0)-(p?.pressure||0)*.009;
 rig.torso.rotation.y=-twist;
 rig.torso.position.set(dx*.81-.36*twist,-drop,dz*.82+.454*twist);
 rig.head.position.set(-.452+.034*rest+(p?.eyeForward||0),1.135-drop*.55,-.36-.036*rest+(p?.eyeRight||0));
 rig.head.rotation.set(.088*rest,-.53*frontAngle(car)-(p?.anticipate||0)-.17*(p?.mirror||0),.018*Math.sin(clock*2.7));
 // The exterior and cockpit views share one timeline.
 // Use the actual lip on this head mesh, in local car coordinates.
 const exchange=car.relight?null:handoff('okami',car.activity,car.actTime);
 const t=car.roadGesture||0;
 const atMouth=exchange?exchangeAtLips(exchange):t>=DRAW.lips&&t<DRAW.taken;
 const lips=V(.097,-.057,-.014).applyQuaternion(rig.head.quaternion).add(rig.head.position);
 poseBreath(rig.breath,car.exhaleTime,lips,air,car.response);
 const extend=smoothstep(rest,.22,.66),lower=smoothstep(rest,.63,1);
 const f=car.flick||0;
 const flick=(smoothstep(f,1.59,1.79)-1.65*smoothstep(f,1.79,1.88)+.65*smoothstep(f,1.88,2.09))*lower;
 const wave=Math.sin(clock*3.24)*.006*lower+.021*flick;
 for(const s of [-1,1]){
  const arm=s<0?rig.left:rig.right;
  const shoulder=V(-.454+dx+.054*(s>0?shift:0)-s*.195*Math.sin(twist),.989-drop-s*.195*Math.sin(p?.roll||0),
   -.36+s*.195*Math.cos(twist)+dz);
  const palm=V(0,.046,s*.174).applyAxisAngle(axis,clamp(steer,-1.55,1.55)).add(wheel);
  if(s>0)palm.lerp(V(.023,.617,-.02),shift);
  const wrist=palm.clone().add(V(-.087,-.04,.011*s));
  if(s<0){
   shoulder.z-=extend*.038;
   wrist.lerp(V(-.088,1.099,-.579),smoothstep(rest,0,.28))
        .lerp(V(-.046,1.106,-.963),extend)
        .lerp(V(-.064,.865+wave,-.972),lower);
   const show=rest>.19&&!atMouth&&!car.relight;
   rig.filter.visible=rig.stick.visible=rig.fingers.visible=show;
   rig.ash.visible=rig.dust.visible=false;
   rig.tap.value=thumbTap(f)*lower;
   arm.fist.visible=!show;
   if(atMouth){
    const {yaw,pitch}=cigaretteTilt(p);
    const dir=V(1,-.08+pitch,-.31+yaw).normalize().applyQuaternion(rig.head.quaternion);
    rig.filter.visible=rig.stick.visible=true;
    rig.stick.position.copy(lips).addScaledVector(dir,.024);
    rig.stick.quaternion.setFromUnitVectors(V(1,0,0),dir);
   }else if(show){
    const d=V(.93-.52*lower+.16*flick,-.12-.79*lower,.06).normalize();
    const z=V(-.83,-.36,-.16);
    const y=z.clone().cross(d).normalize();
    z.crossVectors(d,y);
    rig.fingers.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(d,y,z));
    rig.fingers.position.copy(wrist).sub(palmToWrist.clone().applyQuaternion(rig.fingers.quaternion));
    rig.stick.position.copy(rig.fingers.position);
    rig.stick.quaternion.copy(rig.fingers.quaternion).multiply(new T.Quaternion().setFromAxisAngle(Y,1.09));
   }
   if(show||atMouth){
    const remaining=.068-(car.burn||0);
    rig.stick.scale.x=remaining/.068;
    // Only the paper burns. The filter stays in contact.
    rig.filter.position.copy(rig.stick.position);
    rig.filter.quaternion.copy(rig.stick.quaternion);
    const fall=f-1.88,dropped=fall>=0&&fall<.29;
    const ash=rig.ash;
    ash.visible=dropped||car.ashLength>.0005;
    if(ash.visible){
     ash.position.set(remaining,0,0).applyQuaternion(rig.stick.quaternion).add(rig.stick.position);
     ash.quaternion.copy(rig.stick.quaternion);
     ash.scale.x=dropped?.42:car.ashLength/.01;
     if(dropped){
      rig.dust.visible=true;
      rig.dust.position.copy(ash.position);
      scatter(rig.dust,fall,air,false);
      ash.position.add(V(-(.22+air)*fall,-.28*fall-4.9*fall*fall,-.21*fall));
      ash.rotateZ(-fall*16);
     }
    }
   }
  }
  const pole=V(-.32,-1,s*.79);
  if(s<0)pole.lerp(V(-.74,.61,-.82),extend);
  const elbow=solveArm(wrist,shoulder,pole,.26,.29);
  connect(arm.upper,shoulder,elbow);
  connect(arm.fore,elbow,wrist);
  if(arm.fist.visible){
   const end=palm.add(V(.026,0,0)).sub(wrist).setLength(.107).add(wrist);
   connect(arm.fist,wrist,end);
  }
 }
}
export function exterior(cv,sh,grip,car,seen,rest,clock,dt,shift,steer=steeringAngle(car)){
 if(!grip||cv.id!=='okami')return;
 const rig=cv.driverRig??=create(cv,sh,grip);
 rig.group.visible=seen;
 if(!seen)return;
 cv.parts.driver.visible=false;
 const air=cv.u.uWindow.value*clamp(car.spd/30,0,1);
 pose(rig,car,rest,clock,air,dt,shift,steer);
}
