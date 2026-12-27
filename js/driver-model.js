// Six-head figures authored in Blender. The cockpit reflection, the
// driver behind the side glass and the walk-up all read this same mesh.
import * as T from '../lib/three.module.min.js'
import {VCOM,FCOM} from './glsl.js'
import {fetchBuf,parsePack} from './pack.js'

const library=new Map()
const V=(...a)=>new T.Vector3(...a),Q=()=>new T.Quaternion()
const names=['Hips','Waist','Spine','Neck','Head',
 ...['L','R'].flatMap(s=>['Thigh','Shin','Foot','UpperArm','Forearm','Hand'].map(j=>j+'.'+s))]
const {clamp}=T.MathUtils

export function decodeActor(id,buffer){
 const {h,get}=parsePack(buffer)
 if(h.driver!==id||!h.joints||!h.face||!h.body)throw Error('Driver mismatch '+id)
 function read(section,attrib){
  const m=new T.BufferGeometry()
  const n=section.position[2]/3
  for(const [k,size] of Object.entries({position:3,normal:3,paint:4,...attrib})){
   const a=get(section[k])
   if(a.length!==size*n)throw Error('Driver attribute '+k)
   m.setAttribute(k,new T.BufferAttribute(a,size))
  }
  const idx=get(section.index)
  if(idx.length%3||idx.some(i=>i>=n))throw Error('Driver index')
  m.setIndex(new T.BufferAttribute(idx,1))
  return m
 }
 const face=read(h.face,{lids:3,jaw:3,motion:3})
 face.userData.driver=id
 const body=read(h.body,{bones:3,weights:3,grip:3,arc:3,gripN:3,...(h.body.weave?{weave:2}:{})})
 body.setDrawRange(h.body.liningEnd,h.body.armsEnd-h.body.liningEnd)
 const joints=names.map(k=>h.joints[k].map(p=>V(...p)))
 const centre=V(...h.centre),mouth=V(...h.mouth)
 const y=face.attributes.position.array
 let crown=0
 for(let i=1;i<y.length;i+=3)crown=Math.max(crown,y[i]*.00001)
 const lengths=joints.map(([a,b])=>a.distanceTo(b))
 return {id,face,body,joints,centre,mouth,crown,lengths,h}
}
export function loadActor(id,retry=false){
 // A failed request stays quiet in prepareSeat's frame loop. Returning
 // to the grid or explicitly walking up to the car can retry the asset.
 if(!library.has(id)||retry&&library.get(id)===null){
  const loading=fetchBuf('data/drivers/'+id+'.bin?v=14').then(async buffer=>{
   if(new Uint8Array(buffer)[0]===31){
    buffer=await new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
   }
   const actor=decodeActor(id,buffer)
   library.set(id,actor)
   return actor
  }).catch(error=>{
   library.set(id,null)
   console.warn('Using the lightweight driver',id,error)
   return null
  })
  library.set(id,loading)
 }
 return library.get(id)
}

// Shared expression deformation, in the car frame (+X forward, +Y up).
export const portraitVS=`
 in vec3 position,normal,lids,jaw,motion;
 in vec4 paint;
 uniform vec4 face,pose;
 vec3 facePosition(){
   vec3 p=position*.00001;
   float key=paint.a==1.?face.z:paint.a==2.?face.y:
    paint.a==4.?pose.w:paint.a==5.?pose.y:pose.x;
   p+=.00025*(face.x*lids+face.w*jaw+key*motion);
   if(paint.a==1.)p.y-=.003*pose.z*(1.-face.x);
   return p;
 }`
// Keep a single continuous skin as each shoulder rotates and the wrist
// crosses the torso. Dual quaternions avoid collapsing a twisted sleeve.
const bodyVS=`
 in vec3 position,normal,bones,weights,grip,arc,gripN;
 in vec4 paint;
 uniform vec2 handBend;
 uniform vec3 foldL,foldR;
 uniform vec4 qr[17],qd[17];
 vec3 rotatePoint(vec4 q,vec3 p){
  return p+2.*cross(q.xyz,cross(q.xyz,p)+q.w*p);
 }
 vec3 offsetOf(vec4 r,vec4 d){
  return 2.*(r.w*d.xyz-d.w*r.xyz+cross(r.xyz,d.xyz));
 }
 #ifdef APRON
 uniform vec4 drape;
 uniform vec3 thighL,thighR;
 // Resolve the hem, pocket and piping together in pelvis space. A
 // tapered thigh props up the fabric as either knee clears the sill.
 void cover(inout vec3 p,vec3 axis,float side){
  vec3 origin=vec3(0.,.76871,side*.10352);
  vec3 w=p-origin;
  if(axis.y>.13&&axis.x>-.19){
   float h=max(length(axis.xz),.68);
   float along=dot(w.xz,axis.xz)/h,across=dot(w.xz,vec2(axis.z,-axis.x))/h;
   float t=clamp(along/h,0.,.357);
   float r=.151-.05*smoothstep(.04,.354,t);
   float end=along-t*h;
   float reach=r*r-across*across-end*end;
   float top=axis.y*t+sqrt(max(0.,reach))/h;
   float k=smoothstep(.13,.32,axis.y)*smoothstep(-.009,.001,reach)*smoothstep(-.19,.02,axis.x);
   w.y+=max(0.,top-w.y)*k;
  }
  float t=clamp(dot(w,axis),0.,.357);
  vec3 v=w-axis*t;
  float r=.153-.049*smoothstep(.008,.354,t);
  p=origin+w+v*max(0.,r/max(.0001,length(v))-1.);
 }
 #endif
 void bend(out vec3 p,out vec3 up){
  float f=bones.x==10.?handBend.x:bones.x==16.?handBend.y:0.;
  p=position*(1./16000.)+grip*(f*.001)+arc*(f*(1.-f)*(4./3000.));
  up=normal*(1./127.)+gripN*(f/63.);
  #ifdef APRON
  if(paint.a==2.){
   // Both knees lift one continuous hem, with a forward arc through each step.
   float side=smoothstep(-.14,.14,p.z);
   float lift=mix(drape.x,drape.y,side);
   float curl=mix(drape.z,drape.w,side);
   float t=clamp((.9665-p.y)/.432,0.,1.);
   float arcK=4.*lift*(1.-lift)*smoothstep(.12,1.,t);
   p+=(grip*256.+arc)*(lift/16000.);
   p.xy+=vec2(.076,-.043)*arcK;
   p.y+=lift*smoothstep(.25,1.,t)*curl;
   up+=gripN*(lift/63.);
  }
  #endif
  ivec3 j=ivec3(bones);
  vec4 r=qr[j.x],d=qd[j.x];
  if(weights.x<255.){
   vec3 w=weights*(1./255.);
   if(dot(r,qr[j.y])<0.)w.y=-w.y;
   if(dot(r,qr[j.z])<0.)w.z=-w.z;
   r=w.x*r+w.y*qr[j.y]+w.z*qr[j.z];
   d=w.x*d+w.y*qd[j.y]+w.z*qd[j.z];
   float scale=inversesqrt(max(dot(r,r),.0001));
   r*=scale;d*=scale;
  }
  p=rotatePoint(r,p)+offsetOf(r,d);
  #ifdef APRON
  if(paint.a==2.){
   vec3 hip=offsetOf(qr[0],qd[0]);
   p=rotatePoint(vec4(-qr[0].xyz,qr[0].w),p-hip);
   cover(p,thighL,-1.);
   cover(p,thighR,1.);
   p=rotatePoint(qr[0],p)+hip;
  }
  #endif
  // Round the inside of the bent sleeve without moving either joint.
  // At the shoulder and cuff the neighbouring bone's weight is zero.
  if((j.x==8&&j.y==9)||(j.x==9&&j.y==8))p+=foldL*(weights.x*weights.y*(4./65025.));
  if((j.x==14&&j.y==15)||(j.x==15&&j.y==14))p+=foldR*(weights.x*weights.y*(4./65025.));
  up=rotatePoint(r,up);
 }`

function packJoints(m,u){
 const q=Q()
 for(let i=0;i<m.length;i++){
  const {x,y,z,w}=q.setFromRotationMatrix(m[i]),e=m[i].elements
  const a=.5*e[12],b=.5*e[13],c=.5*e[14]
  u.qr.value[i].set(x,y,z,w)
  u.qd.value[i].set(a*w+b*z-c*y,b*w+c*x-a*z,c*w+a*y-b*x,-a*x-b*y-c*z)
 }
}

// Bind-space cloth coordinates keep the large and small checks on the
// same thread through the shoulder. Fade fine reed lines below a pixel.
const checkFS=`
 in vec3 tartan;
 vec3 woven(vec3 pigment){
  vec2 uv=tartan.xy;
  vec2 d=abs(fract(uv)-.5),aa=clamp(fwidth(uv)*.5,vec2(.008),vec2(.50));
  vec2 broad=1.-smoothstep(.15-aa,.15+aa,d);
  vec2 stroke=1.-smoothstep(.018-aa,.018+aa,abs(d-.226));
  vec2 thread=1.-smoothstep(.016-aa,.016+aa,abs(d-.293));
  vec2 ink=.60*broad+.27*stroke*min(vec2(1.),.024/aa);
  float t=ink.x+ink.y-.59*ink.x*ink.y;
  float light=.47*dot(thread,min(vec2(1.),.023/aa))*(1.-.67*t);
  vec3 col=mix(mix(vec3(185,139,113),vec3(56,52,61),t),vec3(237,214,170),light);
  float fade=smoothstep(.09,.5,max(aa.x,aa.y));
  return mix(pigment,pow(mix(col,vec3(139,109,93),fade)/255.,vec3(2.2)),tartan.z);
 }`

const courierFS=`
 in vec3 tartan;
 vec3 woven(vec3 pigment){
  float aa=clamp(fwidth(tartan.x)*.55,.06,3.);
  float tape=1.-smoothstep(1.-aa,1.+aa,abs(tartan.x));
  tape*=1.-smoothstep(.72,1.2,tartan.y);
  return mix(pigment,vec3(.907,.505,.091),tartan.z*tape*min(1.,1./aa));
 }`

function surface(uniforms,head,line=false,weave=''){
 const move=head?'vec3 p=facePosition(),up=normal*(1./127.);':'vec3 p,up;bend(p,up);'
 return new T.RawShaderMaterial({
  defines:uniforms.drape&&!head&&!line?{APRON:1}:{},
  uniforms,glslVersion:T.GLSL3,side:line?T.BackSide:T.DoubleSide,
  vertexShader:VCOM+(head?portraitVS:bodyVS)+(weave?'in vec2 weave;out vec3 tartan;':'')+`
   out vec3 albedo,n;
   flat out float skin;
   void main(){
    `+move+`
    n=mat3(modelMatrix)*up;
    // Join the complexion across the skull and its moving neck. Only
    // the first cloth material has woven checks or the courier tape.
    skin=`+(head?'1.':'float(paint.a==3.)')+`;
    `+(weave?'tartan=vec3(weave/512.,float(paint.a==1.));':'')+`
    albedo=pow(paint.rgb/255.,vec3(2.2));
    `+(line?'p+=up*'+(head?'.00176;':'.00145;'):'')+`
    place((modelMatrix*vec4(p,1.)).xyz);
   }`,
  fragmentShader:FCOM+weave+`
   in vec3 albedo,n;
   flat in float skin;
   uniform float shelter;
   void main(){
    vec3 V=normalize(cameraPosition-vW);
    vec3 N=normalize(n+V*.00001);
    if(dot(N,V)<0.)N=-N;
    // Smooth face tones leave the hand-inked lower lids and smile in charge.
    float key=dot(N,normalize(uSunDir+vec3(.03,.29,.01)));
    float ink=smoothstep(.72,.97,1.-dot(N,V));
    vec3 shade=mix(mix(vec3(.66,.57,.53),vec3(.87,.74,.69),skin),
      vec3(1.,.98,.95+.01*skin),smoothstep(-.13-.30*skin,.20+.25*skin,key+(.15+.03*skin)*N.y));
    vec3 day=mix(vec3(1.,.98,.96),vec3(.71,.80,.97),.57*uRain);
    vec3 col=`+(line?'vec3(.023,.017,.021);':
      (weave?'woven(albedo)':'albedo')+'*day*shade*(1.-(.43-.17*skin)*ink);')+`
    float sun=(1.-.65*shelter)*(1.-.67*uNight);
    col*=sun*(.79+.155*skin+(.16-.112*skin)*N.y+(.18-.116*skin)*max(0.,key))+.07*shelter;
    col+=vec3(.004,.004,.006)*(1.-.6*uNight);
    col+=shelter*vec3(.018,.012,.007)*uNight;
    oC=vec4(fogC(col,vW),-1./vZ);
   }`
 })
}

function outline(src,section){
 const dst=new T.BufferGeometry()
 for(const [key,value] of Object.entries(src.attributes))dst.setAttribute(key,value)
 const count=section.contours.reduce((sum,[,n])=>sum+n,0)
 const index=new Uint16Array(count)
 let j=0
 for(const [offset,n] of section.contours){
  index.set(src.index.array.subarray(offset,offset+n),j)
  j+=n
 }
 dst.setIndex(new T.BufferAttribute(index,1))
 return dst
}

// Rigid transforms around the actual rest pivots. The hinge plane is
// specified in model space, so no side can flip at the end of a reach.
function anchor(out,source,target,q){
 const p=source.clone().applyQuaternion(q).negate().add(target)
 out.makeRotationFromQuaternion(q).setPosition(p)
 return out
}
function aim(out,joint,at,end){
 const original=joint[1].clone().sub(joint[0]).normalize()
 const dir=end.clone().sub(at).normalize()
 return anchor(out,joint[0],at,Q().setFromUnitVectors(original,dir))
}
export function jointBend(root,want,pole,a,b){
 const direction=want.clone().sub(root)
 const len=direction.length()
 if(len<1e-6)direction.set(0,-1,0)
 else direction.multiplyScalar(1/len)
 const d=clamp(len,Math.abs(a-b)+.00001,a+b-.00001)
 const along=(a*a-b*b+d*d)/(2*d)
 const height=Math.sqrt(Math.max(0,a*a-along*along))
 const away=pole.clone().addScaledVector(direction,-direction.dot(pole))
 if(away.lengthSq()<1e-7)away.set(Math.abs(direction.x)<.8?1:0,0,Math.abs(direction.x)<.8?0:1).cross(direction)
 const end=root.clone().addScaledVector(direction,d)
 const elbow=root.clone().addScaledVector(direction,along).addScaledVector(away.normalize(),height)
 return {elbow,end}
}
export class Figure{
 constructor(actor,sh,racing=false){
  this.actor=actor
  this.g=new T.Group()
  this.m=names.map(()=>new T.Matrix4())
  this.U={...sh,face:{value:new T.Vector4()},pose:{value:new T.Vector4()},shelter:{value:+racing},
   qr:{value:names.map(()=>new T.Vector4())},qd:{value:names.map(()=>new T.Vector4())},
   handBend:{value:new T.Vector2()},foldL:{value:V()},foldR:{value:V()}}
  if(actor.id==='shihu')Object.assign(this.U,{
   drape:{value:new T.Vector4(0,0,0,0)},thighL:{value:V()},thighR:{value:V()}})
  // Geometry ranges are immutable, even when both players pick one car.
  const body=racing?actor.torso??=torso(actor):actor.body
  const weave=body.attributes.weave?(actor.id==='okami'?checkFS:courierFS):''
  this.skin=new T.Mesh(body,surface(this.U,false,false,weave))
  this.head=new T.Mesh(actor.face,surface(this.U,true))
  this.head.matrixAutoUpdate=false
  this.head.frustumCulled=this.skin.frustumCulled=false
  this.g.add(this.head,this.skin)
  this.skin.onBeforeRender=()=>packJoints(this.m,this.U)
  // Use a second ink pass for the close walk-up only. Never double
  // the geometry cost of a driver seen through glass at racing distance.
  if(!racing){
   actor.skinLine??=outline(actor.body,actor.h.body)
   actor.faceLine??=outline(actor.face,actor.h.face)
   for(const [parent,geometry] of [[this.skin,actor.skinLine],[this.head,actor.faceLine]]){
    const edge=new T.Mesh(geometry,surface(this.U,parent===this.head,true))
    edge.renderOrder=1
    edge.frustumCulled=false
    parent.add(edge)
   }
  }
  this.spine(V(),Q(),Q(),Q())
 }
 // Position the pelvis, chest and neck. For a moving torso, start
 // each new joint at its parent's transformed tail, without scaling.
 spine(offset,hips,chest,head){
  const {joints:j,centre}=this.actor,m=this.m
  const lift=(i,prev,q)=>anchor(m[i],j[i][0],j[i][0].clone().applyMatrix4(m[prev]),q)
  anchor(m[0],j[0][0],j[0][0].clone().add(offset),hips)
  lift(1,0,hips.clone().slerp(chest,.62))
  lift(2,1,chest)
  lift(3,2,chest.clone().slerp(head,.41))
  lift(4,3,head)
  this.head.matrix.copy(m[4]).multiply(new T.Matrix4().makeTranslation(...centre.toArray()))
  this.head.matrixWorldNeedsUpdate=true
 }
 features(f,air){
  this.U.face.value.set(f.blink,f.brow,f.gaze,f.jaw)
  this.U.pose.value.set(air,f.smile,f.down,f.attention)
 }
 point(i,root,tip){
  aim(this.m[i],this.actor.joints[i],root,tip)
 }
 sleeve(i,shoulder,elbow,wrist){
  this.point(i,shoulder,elbow)
  const j=this.actor.joints[i],fore=this.actor.joints[i+1]
  const base=j[0].clone().addScaledVector(j[1].clone().sub(j[0]).normalize(),.32)
  // Transport the grain around the elbow. Rotating each end directly
  // from the rest pose would give the forearm an independent twist.
  const q=Q().setFromRotationMatrix(this.m[i])
  const a=fore[1].clone().sub(fore[0]).normalize().applyQuaternion(q)
  const b=wrist.clone().sub(elbow).normalize()
  q.premultiply(Q().setFromUnitVectors(a,b))
  anchor(this.m[i+1],base,elbow,q)
  const fold=i===8?this.U.foldL:this.U.foldR
  fold.value.subVectors(shoulder,elbow).normalize().add(b).multiplyScalar(.024)
 }
 limb(i,goal,pole,rotation){
  const {joints:j,lengths:l}=this.actor,m=this.m
  const start=j[i][0].clone().applyMatrix4(m[i===5||i===11?0:2])
  const {elbow,end}=jointBend(start,goal,pole,l[i],l[i+1])
  aim(m[i],j[i],start,elbow)
  aim(m[i+1],j[i+1],elbow,end)
  anchor(m[i+2],j[i+2][0],end,rotation||Q().setFromRotationMatrix(m[i+1]))
 }
 skirt(){
  if(this.actor.id!=='shihu')return
  const u=this.U.drape.value
  const hip=this.m[0].clone().invert()
  for(const i of [0,1]){
   const joint=i?11:5
   const [start,end]=this.actor.joints[joint]
   const v=(i?this.U.thighR:this.U.thighL).value
   v.copy(end).applyMatrix4(this.m[joint]).applyMatrix4(hip).sub(start).normalize()
   // The folds are sculpted at a thigh angle of 97 degrees. Continue
   // lifting just the free fabric if the knee rises over the sill.
   const angle=Math.atan2(Math.hypot(Math.max(0,v.x),v.z*.5),-v.y)
   u.setComponent(i,clamp((angle-.05)/1.645,0,1))
   u.setComponent(i+2,clamp((angle-1.64)*.35,0,.198))
  }
  // Limit differential travel across a single piece of cloth.
  u.x=Math.max(u.x,.86*u.y)
  u.y=Math.max(u.y,.86*u.x)
 }
 mouth(){
  return this.actor.mouth.clone().applyMatrix4(this.head.matrix)
 }
 dispose(){
  this.g.removeFromParent()
  this.g.traverse(o=>{if(o.isMesh)o.material.dispose()})
 }
}
function torso(actor){
 const g=new T.BufferGeometry()
 for(const [key,v] of Object.entries(actor.body.attributes))g.setAttribute(key,v)
 // Only the lunch tray needs the full lap in the exterior racing view.
 const {chestEnd,legsEnd}=actor.h.body
 g.setIndex(actor.body.index)
 g.setDrawRange(0,actor.id==='shihu'?legsEnd:chestEnd)
 return g
}
