import {driverProfile} from './nose.js'
import {growCut} from './driver-cut.js'
import {hairInk} from './hair-sweep.js'
// Six-head figures authored in Blender. The cockpit reflection, the
// driver behind the side glass and the walk-up all read this same mesh.
import * as T from '../lib/three.module.min.js'
import {parkedUniforms,parkedGrip} from './wheel-contact.js'
import {VCOM,FCOM} from './glsl.js'
import {fetchBuf,parsePack} from './pack.js'
import {openDriver} from './actor-stream.js'
import {garment,garmentVS,garmentFS,tailored,threadColor} from './garment-ink.js'
import {looseEnds,fibreVS} from './hair-ends.js'
import {hairUniforms,strandVS} from './hair.js'
import {markDigits,signUniforms,SIGNS} from './hand-signs.js'
import {WHO,changed,gifts,outfit,lookOf,setLook,same} from './wardrobe.js'

const library=new Map()

// Fen's mouth is already curved up in the source drawing. Preserve
// the original happy pose but give the actor a real resting shape.
// Use the same response curve for the full figure and the mirror.
export function lipShape(id,value,jaw=0){
 if(id!=='shihu')return value
 // The jaw also pulls the centre of the lower lip down. Ease the
 // corners as it opens, including speech, panting and chewing.
 const pose=-.726+T.MathUtils.clamp(value*(value<0?.56:2.03),-.51,1.52)
 return T.MathUtils.lerp(pose,-.49,Math.min(.51,1.03*jaw))
}
const V=(...a)=>new T.Vector3(...a),Q=()=>new T.Quaternion()
const names=['Hips','Waist','Spine','Neck','Head',
 ...['L','R'].flatMap(s=>['Thigh','Shin','Foot','UpperArm','Forearm','Hand'].map(j=>j+'.'+s))]
const {clamp}=T.MathUtils

// Measurements in mm on the walking rig, from the six character sheets.
// Shoulder and wrist remain rigid. Move the elbow with the seam and
// set the sleeve roll independently of the width of the heel of the hand.
const tailoring={
 //      upper fore  width depth   hem roll
 tsubame:[9,6,0,0],
 shihu:  [16,11,.272,.49],
 kitsune:[11,7,.155,.36],
 mikado: [13,9,.146,.33,77,73],
 rusa:   [17,12,.168,.31,66,94],
 okami:  [11,7,.204,.41,25,86]
}
function fitCuffs(id,body,joints,arms){
 const fit=tailoring[id]
 if(!fit||!arms)return
 const [upper,fore,wide,deep,hem,roll]=fit
 const {position,normal,bones,paint}=body.attributes
 const [first,count]=arms
 const p=V(),n=V(),sm=T.MathUtils.smoothstep
 const bare=id==='shihu',hood=id==='kitsune',shirt=id==='okami',denim=id==='mikado'
 for(const hand of [10,16]){
  const [shoulder,seam]=joints[hand-2]
  const [elbow,wrist]=joints[hand-1]
  const u=seam.clone().sub(shoulder).normalize()
  const axis=wrist.clone().sub(elbow).normalize()
  const across=axis.clone().cross(V(0,0,-1)).normalize()
  const palm=axis.clone().cross(across)
  const start=elbow.distanceTo(shoulder)*1000, length=wrist.distanceTo(elbow)*1000
  const aShift=u.clone().multiplyScalar(upper)
  const hShift=aShift.clone().addScaledVector(axis,fore)
  const watch=hand===10&&(denim||id==='rusa')
  const round=v=>Math.round(v*16)
  const s=V(),k=V(),minus=V()
  // A pair of finite differences gives the normal of the new section.
  // Reuse one set of scratch vectors, even on the detailed cuffs.
  let cloth,little,main,back
  const section=(t,out)=>{
   let l=fore*sm(t,56-length,-89),w=0,b=0
   if(hem&&cloth){
    const frac=clamp((t+length-12)/(length-hem-12),0,1)
    l=(fore-roll)*frac
    const knot=sm(frac,.19,.9)
    w=knot*(denim?.273:shirt?.177:.094)
    b=knot*(denim?.224:shirt?.165:-.025)
   }else if(cloth){
    const lip=sm(t,-49,1),bunch=sm(t,-182,-55)*(1-lip)
    w=.095*bunch-.022*lip
    b=.11*bunch-.135*lip
   }else if(wide&&t<89){
    if(hem&&t< -43){
     const bend=denim?(-t-43)/34:shirt?(-t-43)/31:(-t-43)/44
     const lift=sm(bend,0,1)
     l=fore-(denim?roll:shirt?65:85)*lift
     w=lift*(denim?.205:shirt?.196:.227)
     b=lift*(denim?.13:shirt?.27:.482)
    }else{
     const swell=bare?sm(t,-203,-92)*(1-sm(t,-50,-15)):0
     const fade=sm(t,bare?-51:hood||shirt?-42:-26,-2)
     const knob=.056*little*sm(t,-24,-10)*(1-sm(t,-10,8))
     w=(wide*fade*(1-sm(t,9,55))+knob-.055*swell)*main
     const soft=1-(.64*sm(t,14,57)+.36*sm(t,57,89))
     b=(deep*fade*soft-.099*swell)*main*(1-(1-back)*sm(t,21,62))
    }
   }
   return out.set(l,w,b)
  }
  for(let i=first;i<first+count;i++){
   const bone=bones.getX(i)
   if(bone<hand-2||bone>hand)continue
   p.fromBufferAttribute(position,i).multiplyScalar(1/16).addScaledVector(wrist,-1000)
   n.fromBufferAttribute(normal,i)
   const d=p.dot(axis)
   if(bone===hand-2){
    const h=position.getX(i)/16*u.x+position.getY(i)/16*u.y+position.getZ(i)/16*u.z-1000*shoulder.dot(u)
    const t=clamp((h-49)/(start-107),0,1)
    if(!t)continue
    p.addScaledVector(aShift,t*t*(3-2*t))
    const k=upper*6*t*(1-t)/(start-107)
    n.addScaledVector(u,-n.dot(u)*k/(1+k))
   }else{
    const x=p.dot(across),y=p.dot(palm)
    const skin=denim ? paint.getX(i)>220&&paint.getX(i)-paint.getY(i)>40 :
      shirt ? paint.getX(i)>200 : paint.getX(i)>178&&paint.getX(i)-paint.getY(i)>51
    const strap=watch&&d> -55&&d< -14&&!skin
    // Pure translation at the watch and beyond the palm. Do not
    // resample their packed normals or change the curl of a digit.
    if(d>=89||strap||(!wide&&d>=-88)){
     position.setXYZ(i,position.getX(i)+round(hShift.x),position.getY(i)+round(hShift.y),position.getZ(i)+round(hShift.z))
     continue
    }
    cloth=hood&&d<3&&x*x+y*y>1156||hem&&d< -hem+3&&!skin
    little=sm(-x,0,26)
    main=1-sm(x,27,41)*sm(d,19,45)
    back=.74+.26*sm(hand===10?-y:y,-10,12)
    section(d,s)
    section(d+.5,k).sub(section(d-.5,minus))
    p.add(aShift).addScaledVector(axis,s.x).addScaledVector(across,x*s.y).addScaledVector(palm,y*s.z)
    const X=n.dot(across)/(1+s.y),Y=n.dot(palm)/(1+s.z)
    n.addScaledVector(across,-s.y*X).addScaledVector(palm,-s.z*Y)
     .addScaledVector(axis,-(k.x*n.dot(axis)+k.y*x*X+k.z*y*Y)/(1+k.x))
   }
   p.addScaledVector(wrist,1000)
   position.setXYZ(i,round(p.x),round(p.y),round(p.z))
   n.setLength(127)
   normal.setXYZ(i,Math.round(n.x),Math.round(n.y),Math.round(n.z))
  }
  seam.addScaledVector(aShift,.001)
  elbow.addScaledVector(aShift,.001)
  wrist.addScaledVector(hShift,.001)
  for(const point of joints[hand])point.addScaledVector(hShift,.001)
 }
}


// Fit every cut to the same bent knee. The leg of the trousers takes
// up its ease as the knee flexes. Work on the original pattern before
// skinning, so rolled hems, topstitching and cargo pockets stay attached.
function fitTrousers({body,joints,h}){
 const legs=h.body.spans?.legs
 if(!legs||body.attributes.ease)return
 const {position,bones}=body.attributes
 const d=new Int16Array(2*position.count),v=V(),p=V()
 const [first,count]=legs
 const {smoothstep,lerp}=T.MathUtils
 for(let k=first;k<first+count;k++){
  p.fromBufferAttribute(position,k).multiplyScalar(1/16000)
  const n=bones.getX(k)
  if(n!==5&&n!==6&&n!==11&&n!==12)continue
  const thigh=n<10?5:11
  const [hip,knee]=joints[thigh],ankle=joints[thigh+2][0]
  if(p.y>knee.y)v.lerpVectors(knee,hip,clamp((p.y-knee.y)/(hip.y-knee.y),0,1))
  else v.lerpVectors(ankle,knee,clamp((p.y-ankle.y)/(knee.y-ankle.y),0,1))
  const delta=p.y-knee.y,shank=Math.abs(knee.z)
  const reach=.0735+.49*(shank-.094)
   +.028*smoothstep(delta,.025,.215)
  const x=p.x-v.x,z=p.z-v.z,r=Math.hypot(x,z)
  const t=smoothstep(p.y,ankle.y+.089,knee.y-.045)*(1-smoothstep(p.y,hip.y-.193,hip.y-.061))
  // Keep a small slope even on a fully compressed crease.
  const cut=-.5*(r-reach+Math.hypot(r-reach,.014))
  const a=t*Math.max(-.42,.89*cut/Math.max(.004,r))
  d[2*k]=Math.round(a*x*16000);d[2*k+1]=Math.round(a*z*16000)
 }
 body.setAttribute('ease',new T.BufferAttribute(d,2))
}
export function decodeActor(id,buffer,prepared){
 const {h,get:unpack}=parsePack(buffer)
 if(h.driver!==id||!h.joints||!h.face||!h.body)throw Error('Driver mismatch '+id)
 // Delta streams decode into their own typed arrays. Detach the remaining
 // views so they don't also retain a second copy of the encoded mesh.
 const packed=h.face.index[3]||h.body.index[3]
 const get=spec=>{
  const a=unpack(spec)
  return packed&&a.buffer===buffer?a.slice():a
 }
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
 const cut=prepared||growCut(id,h.face,unpack)
 const face=cut?new T.BufferGeometry():read(h.face,{lids:3,jaw:3,motion:3})
 if(cut){
  for(const [key,a] of Object.entries(cut.out)){
   const ink=key==='hairInk'||key==='lockWeight'||key==='strand'
   const n=ink||key==='paint'?4:key==='bundle'?1:3
   face.setAttribute(key,new T.BufferAttribute(a,n,ink))
  }
  face.setIndex(new T.BufferAttribute(cut.index,1))
  Object.assign(face.userData,cut.data)
 }else{
  const n=face.attributes.position.count
  face.setAttribute('hairInk',new T.BufferAttribute(new Uint8Array(n*4),4,true))
  face.setAttribute('bundle',new T.BufferAttribute(new Uint8Array(n),1))
 }
 // At Chen's nape the combed grey shell and warm scalp intersect
 // even at rest. Recess only the covered skin between the ears.
 if(id==='okami'){
  const {position:p,paint:c}=face.attributes
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
   if(x>-5450||y>-1450||Math.abs(z)>5900||c.getX(i)-c.getZ(i)<13)continue
   const w=1-T.MathUtils.smoothstep(Math.abs(y+5640),510,2390)
   const e=1-T.MathUtils.smoothstep(Math.abs(z),2300,5700)
   p.setX(i,x+Math.round(470*w*e))
  }
 }
 driverProfile(id,face)
 face.userData.driver=id
 const body=read(h.body,{bones:3,weights:3,grip:3,arc:3,gripN:3,...(h.body.weave?{weave:2}:{})})
 body.setDrawRange(h.body.liningEnd,h.body.armsEnd-h.body.liningEnd)
 const joints=names.map(k=>h.joints[k].map(p=>V(...p)))
 const reach=joints[8][0].distanceTo(joints[8][1])+joints[9][0].distanceTo(joints[9][1])
 // A sleeve from the wardrobe is fitted on the same bare rig later on.
 const rig=joints.map(q=>q.map(p=>p.clone()))
 fitCuffs(id,body,joints,h.body.spans?.arms)
 const centre=V(...h.centre),mouth=V(...h.mouth)
 const y=face.attributes.position.array
 let crown=0
 for(let i=1;i<y.length;i+=3)crown=Math.max(crown,y[i]*.00001)
 const lengths=joints.map(([a,b])=>a.distanceTo(b))
 return {id,face,body,joints,rig,reach,centre,mouth,crown,lengths,h}
}
// The figure as he came, and the same figure in other clothes. Only the
// sections of the body mesh differ. Face, hair and joints are shared.
const bases=new Map()
async function clothe(base,look){
 const g=await gifts(base.id,look)
 const a=outfit(base,g)
 if(g.tops)fitCuffs(a.id,a.body,base.rig.map(q=>q.map(p=>p.clone())),a.h.body.spans.arms)
 delete a.torso;delete a.tailored;delete a.skinLine;delete a.lower;delete a.bib
 a.costume=look.slice();a.base=base
 return a
}
/** he puts something else on. Resolves with the figure to show; if the garment does not come he keeps what he wears */
export async function wear(id,look){
 const was=changed(id)
 setLook(id,look)
 const now=lookOf(id)
 await loadActor(id)
 const base=bases.get(id)
 if(!base){setLook(id,was);return null}
 try{
  const a=changed(id)?await clothe(base,now):base
  if(!same(lookOf(id),now))return library.get(id)
  library.set(id,a)
  return a
 }catch(e){
  console.warn('wardrobe',id,e)
  if(same(lookOf(id),now))setLook(id,was)
  throw e
 }
}
export function loadActor(id,retry=false){
 // A failed request stays quiet in prepareSeat's frame loop. Returning
 // to the grid or explicitly walking up to the car can retry the asset.
 if(!library.has(id)||retry&&library.get(id)===null){
  const loading=fetchBuf('data/drivers/'+id+'.bin?v=18').then(b=>openDriver(b,true)).then(({buffer,cut})=>{
   const base=decodeActor(id,buffer,cut)
   bases.set(id,base)
   const look=changed(id)
   return look?clothe(base,look).catch(e=>{console.warn('wardrobe',id,e);return base}):base
  }).then(actor=>{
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
 #ifndef STREET_LOCKS
 uniform float ventTime;
 #endif
 #ifdef PURSE
 uniform float purse;
 #endif
 vec3 facePosition(){
   vec3 p=position*.00001;
   float key=paint.a==1.?face.z:paint.a==2.?face.y:
    paint.a==4.?pose.w:paint.a==5.?pose.y:pose.x;
   #ifdef STREET_LOCKS
   // The outdoor spring solver already includes passing air.
   if(paint.a==3.)key=0.;
   #else
   if(paint.a==3.&&pose.x>0.){
    // A pulse crosses from the window to the far side, then a shorter
    // ripple follows. Both views and replay run from the same clock.
    float phase=dot(p,vec3(8.,11.,-13.));
    key*=.75+.17*sin(ventTime*12.1+phase)+.08*sin(ventTime*21.7+phase*1.75);
   }
   #endif
   p+=.00025*(face.x*lids+face.w*jaw+key*motion);
   #ifdef PURSE
   // Fen's open jaw exposes the teeth of her drawn grin. During a
   // breath, narrow the entire lip stack about the off-centre mouth,
   // wrapping it back onto the face and tucking the teeth behind it.
   if(paint.a==5.){
    float z=p.z-.000718,u=abs(z)/.040;
    p.z-=.602*purse*z;
    p.y-=.0036*purse*smoothstep(.13,1.,u);
    p.x+=purse*(.0042*u*u+.0009-(paint.g>220.?.012:0.));
   }
   #endif
   if(paint.a==1.)p.y-=.003*pose.z*(1.-face.x);
   return p;
 }`
// Keep a single continuous skin as each shoulder rotates and the wrist
// crosses the torso. Dual quaternions avoid collapsing a twisted sleeve.
const bodyVS=parkedGrip+`
 in vec3 position,normal,bones,weights,grip,arc,gripN;
 in vec4 paint;
 #ifdef SIGNED${SIGNS} #endif
 uniform vec2 handBend;
 uniform vec3 foldL,foldR;
 uniform vec4 qr[17],qd[17];
 vec3 rotatePoint(vec4 q,vec3 p){
  return p+2.*cross(q.xyz,cross(q.xyz,p)+q.w*p);
 }
 vec3 offsetOf(vec4 r,vec4 d){
  return 2.*(r.w*d.xyz-d.w*r.xyz+cross(r.xyz,d.xyz));
 }
 #ifdef TROUSER
 in vec2 ease;
 uniform float sitCloth;
 #endif
 #ifdef DISPATCH
 uniform float satchel;
 uniform float mailAway;
 // The papers move as a single package. Rotate the strap about the
 // shoulder, allowing only its lower end to turn with the flap.
 void carryMail(inout vec3 p,inout vec3 up){
  float move=satchel;
  vec3 rest=p;
  if(paint.a==5.)move*=1.-smoothstep(.867,1.30,p.y);
  vec3 c=vec3(.031,.804,.205);
  float angle=1.26*move,roll=.963*move;
  mat2 around=mat2(cos(angle),-sin(angle),sin(angle),cos(angle));
  mat2 lift=mat2(cos(roll),sin(roll),-sin(roll),cos(roll));
  p-=c;
  p.xz=around*p.xz;
  p.xy=lift*p.xy;
  c.xz=around*c.xz;
  c.y+=.343*move;
  p+=c;
  up.xz=around*up.xz;
  up.xy=lift*up.xy;
  if(paint.a==5.){
   // Keep the shoulder loop against the jacket as the pouch comes
   // forward. Slack falls down the chest instead of forming a hoop
   // behind the seat. Both strap anchors follow the pouch exactly.
   float slack=smoothstep(.85,.957,rest.y)*(1.-smoothstep(1.197,1.307,rest.y));
   float drape=satchel*slack;
   if(rest.x<0.){
    vec2 c=vec2(.014,0.),radius=vec2(.128,.184);
    vec2 v=(p.xz-c)/radius;
    p.xz=mix(p.xz,c+radius*v/max(.42,length(v)),drape);
   }else{
    p.x+=drape*max(0.,.142-p.x);
    p.y-=.149*drape;
    p.z+=.084*drape;
   }
  }
 }
 #endif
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
  #ifdef SIGNED
  f=ownFinger(f);
  #endif
  p=position*(1./16000.)+grip*(f*.001)+arc*(f*(1.-f)*(4./3000.));
  #ifdef SIGNED
  p+=parted(position/16000.);
  #endif
  up=normal*(1./127.)+gripN*(f/63.);
  #ifdef DISPATCH
  if(paint.a==4.||paint.a==5.)carryMail(p,up);
  #endif
  #ifdef WALK_UP
  float seated=bones.x==10.?settling.x:bones.x==16.?settling.y:0.;
  if(seated>0.)gripWheel(p,up,position/16000.,bones.x==10.?leftPalm:rightPalm,seated);
  if(bones.x==10.&&carpal.x>0.)alignPalm(p,up,position/16000.,leftPalm,leftWrap,carpal.x);
  if(bones.x==16.&&carpal.y>0.)alignPalm(p,up,position/16000.,rightPalm,rightWrap,carpal.y);
  #endif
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
  #ifdef TROUSER
  p.xz+=ease*(sitCloth/16000.);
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
  #ifdef TROUSER
  // The centre of a soft trouser seat broadens over the cushion.
  // Retain a slope even at full compression, above the 195 mm floor.
  if(j.x==0||j.x==5||j.x==11){
   float contact=smoothstep(-.73,-.568,p.z)*(1.-smoothstep(-.31,-.17,p.x));
   float low=.205-p.y;
   p.y+=sitCloth*contact*.48*(low+sqrt(low*low+.000184));
  }
  if(j.x==11||j.x==12){
   // The soft gusset of the cargo pocket rests on the driver side
   // of the transmission tunnel. Round the top of the fold.
   float over=p.z+.127;
   float side=1.-smoothstep(.395,.436,p.y);
   p.z-=sitCloth*side*.5*(over+sqrt(over*over+.00012));
  }
  #endif
  #ifdef APRON
  if(paint.a==2.){
   vec3 hip=offsetOf(qr[0],qd[0]);
   p=rotatePoint(vec4(-qr[0].xyz,qr[0].w),p-hip);
   cover(p,thighL,-1.);
   cover(p,thighR,1.);
   p=rotatePoint(qr[0],p)+hip;
   #ifdef WALK_UP
   // Gather the hem towards the stomach as the far knee lifts.
   vec3 back=vec3(-.9271839,.3746066,0.);
   vec3 w=p-columnHub;
   float d=dot(back,w);
   float edge=1.-smoothstep(.201,.252,length(w-d*back));
   float slack=.019-d;
   p+=back*(.5*edge*(slack+sqrt(slack*slack+.00029)));
   #endif
  }
  #endif
  // Round the inside of the bent sleeve without moving either joint.
  // At the shoulder and cuff the neighbouring bone's weight is zero.
  if((j.x==8&&j.y==9)||(j.x==9&&j.y==8))p+=foldL*(weights.x*weights.y*(4./65025.));
  if((j.x==14&&j.y==15)||(j.x==15&&j.y==14))p+=foldR*(weights.x*weights.y*(4./65025.));
  up=rotatePoint(r,up);
  #ifdef WALK_UP
  if(seated>0.){
   mat4 palm=bones.x==10.?leftPalm:rightPalm;
   float finger=dot(position/16000.-palm[3].xyz,palm[1].xyz)/palm[3].w;
   pressure(p,up,smoothstep(.103,.146,finger)*smoothstep(.2,.9,seated));
  }
  #endif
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

// The same pouch, newspapers, buckle and cross-body strap travel to
// the car. Only the soft part of the strap folds over the flap.
const parcelVS=`
 in vec3 position,normal;
 in vec4 paint;
 uniform vec2 pouch;
 vec3 parcel(){
  vec3 p=position/16000.-vec3(.031,.804,.205);
  if(paint.a==5.){
   float loop=smoothstep(.08,.503,p.y);
   float crown=smoothstep(.245,.515,p.y);
   float fold=smoothstep(.075,.178,p.y)*pouch.y;
   // The back run of the strap must clear the left ear before it
   // crosses the crown. Pin both ends, bow the slack around the hair.
   float back=(1.-smoothstep(-.102,.076,p.x))*smoothstep(.054,.293,p.y);
   back*=1.-.51*smoothstep(.326,.552,p.y);
   float freeLoop=smoothstep(0.,.358,pouch.x)*(1.-smoothstep(.02,.56,pouch.y));
   p.xz+=back*vec2(.03*pouch.x,-.143*freeLoop);
   // Once clear, let the slack drape over his fingers.
   float sag=.156*smoothstep(.314,.554,p.y);
   p+=vec3(.088,.100-sag,-.014)*pouch.x*loop;
   vec3 bent=vec3(p.x*(.88-.43*crown),
                    .105+.061*sin(6.22*(p.y-.087))+.033*crown,
                    .015+.047*loop+.015*sin(p.y*17.));
   p=mix(p,bent,fold);
  }
  return p;
 }`

export function parcelMesh(actor,sh){
 const geometry=actor.parcel??=new T.BufferGeometry()
 if(!geometry.index){
  const body=actor.body,{paint}=body.attributes
  const ix=body.index.array,triangles=[]
  for(let k=0;k<actor.h.body.carryEnd;k+=3){
   const tag=paint.getW(ix[k])
   if(tag===4||tag===5)triangles.push(ix[k],ix[k+1],ix[k+2])
  }
  for(const k of ['position','normal','paint'])geometry.setAttribute(k,body.attributes[k])
  geometry.setIndex(triangles)
 }
 const mesh=new T.Mesh(geometry,surface({...sh,pouch:{value:new T.Vector2()},shelter:{value:0}},false))
 mesh.name='送報包'
 mesh.frustumCulled=mesh.matrixAutoUpdate=false
 return mesh
}
export function dropParcel(cv){
 const bag=cv.mailBag
 if(!bag)return
 bag.removeFromParent()
 bag.material.dispose()
 cv.mailBag=null
}

function surface(uniforms,head,line=false,weave=''){
 const ends=head==='ends'
 const detail=!head&&!line&&!!uniforms.swatch
 const locks=head&&!ends&&uniforms.locksL
 const move=uniforms.pouch?'vec3 up=normal*(1./127.),p=parcel();':
  ends?'vec3 up=normal*(1./127.),p=stroke();':
  head?'vec3 p=facePosition(),up=normal*(1./127.);'+(locks?'p=comb(p);':''):'vec3 p,up;bend(p,up);'
 return new T.RawShaderMaterial({
  defines:{...(locks?{STREET_LOCKS:1}:{}),...(head&&!ends&&uniforms.purse?{PURSE:1}:{}),
   ...(!head&&uniforms.sitCloth?{TROUSER:1}:{}),...(!head&&uniforms.satchel?{DISPATCH:1}:{}),...(!head&&uniforms.drape?{APRON:1}:{}),...(!head&&uniforms.settling?{WALK_UP:1}:{}),...(!head&&uniforms.digits?{SIGNED:1}:{}),...(uniforms.uStand?{STREET:1}:{})},
  uniforms,glslVersion:T.GLSL3,side:line?T.BackSide:T.DoubleSide,
  vertexShader:VCOM+(uniforms.pouch?parcelVS:ends?fibreVS:head?portraitVS:bodyVS)+(locks?strandVS:'')+(detail?garmentVS:'')+(weave?'in vec2 weave;out vec3 tartan;':'')+`
   #ifdef WALK_UP
   uniform float eyeCut,armCut;
   out float hidden;
   #endif
   `+(head&&!ends&&!line?'in vec4 hairInk;out vec4 brush;':'')+`
   out vec3 albedo,n;
   flat out float skin;
   #ifdef STREET
   // Where he stands on the road: metres along, metres to the side. The light there was worked out with the houses.
   uniform vec4 uStand;uniform highp sampler2D uLMs,uLMa,uLM2;uniform highp vec4 uTk;
   flat out vec3 lamps;flat out vec2 light;
   #endif
   void main(){
    #ifdef STREET
    float r=floor(uStand.x/512.);vec2 q=vec2((uStand.x-r*512.)/512.,(r*113.+56.5+clamp(uStand.y,-13.8,13.8)*4.)*uTk.w);
    light=vec2(textureLod(uLMs,q,0.).r,textureLod(uLMa,q,0.).r);lamps=textureLod(uLM2,q,0.).rgb;lamps*=lamps;
    #endif
    `+move+`
    `+(detail?'cutCloth();':'')+`
    #ifdef WALK_UP
    hidden=float(bones.x<5. && bones.x>.5)*eyeCut;
    if(bones.x>=14.)hidden=step(.5,armCut);
    if(bones.x>=8.&&bones.x<=10.)hidden=step(1.5,armCut);
    #ifdef APRON
    // Keep the apron sleeves and shoulders over the upper arm caps
    // when the camera hides the collar, chest and neck at eye level.
    if(bones.x==2.&&(bones.y==8.||bones.y==14.||paint.r<135.))hidden=0.;
    #endif
    #endif
    #ifdef DISPATCH
    // Also applies to the race LOD, which only contains the shoulder
    // loop. All vertices of a paper, buckle or strap share their tag.
    if(mailAway>.5&&(paint.a==4.||paint.a==5.)){
     gl_Position=vec4(2.,2.,2.,1.);return;
    }
    #endif
    n=mat3(modelMatrix)*up;
    // Join the complexion across the skull and its moving neck. Only
    // the first cloth material has woven checks or the courier tape.
    skin=`+(head?'1.':'float(paint.a==3.)')+`;
    `+(weave?'tartan=vec3(weave/512.,float(paint.a==1.));':'')+`
    albedo=pow(paint.rgb/255.,vec3(2.2));
    `+(head&&!ends&&!line?'brush=hairInk;':'')+`
    `+(line?'p+=up*'+(head?'.00176;':'.00145;'):'')+`
    place((modelMatrix*vec4(p,1.)).xyz);
   }`,
  fragmentShader:FCOM+weave+(detail?garmentFS:'')+(head&&!ends&&!line?'in vec4 brush;'+hairInk:'')+`
   #ifdef WALK_UP
   in float hidden;
   #endif
   in vec3 albedo,n;
   flat in float skin;
   uniform float shelter;
   #ifdef STREET
   uniform vec4 uStand;flat in vec3 lamps;flat in vec2 light;
   #endif
   void main(){
    #ifdef WALK_UP
    if(hidden>.4)discard;
    #endif
    vec3 V=normalize(cameraPosition-vW);
    vec3 N=normalize(n+V*.00001);
    if(dot(N,V)<0.)N=-N;
    // Smooth face tones leave the hand-inked lower lids and smile in charge.
    float key=dot(N,normalize(uSunDir+vec3(.03,.29,.01)));
    float ink=smoothstep(.72,.97,1.-dot(N,V));
    vec3 shade=mix(mix(vec3(.66,.57,.53),vec3(.87,.74,.69),skin),
      vec3(1.,.98,.95+.01*skin),smoothstep(-.13-.30*skin,.20+.25*skin,key+(.15+.03*skin)*N.y));
    vec3 day=mix(vec3(1.,.98,.96),vec3(.71,.80,.97),.57*uRain);
    vec3 pigment=`+(weave?'woven(albedo)':'albedo')+`;
    `+(detail?'pigment=folds(pigment);':head&&!ends&&!line?'if(brush.w>.01)pigment=lockPaint(pigment,brush,N,V,key);':'')+`
    vec3 col=`+(line?'vec3(.023,.017,.021);':
      'pigment*day*shade*(1.-(.43-.17*skin)*ink);')+`
    float sun=(1.-.65*shelter)*(1.-.67*uNight)*(1.-.62*uEve);
    col*=sun*(.79+.155*skin+(.16-.112*skin)*N.y+(.18-.116*skin)*max(0.,key))+.07*shelter;
    col+=vec3(.004,.004,.006)*(1.-.6*uNight);
    col+=shelter*vec3(.018,.012,.007)*uNight;
    #ifdef STREET
    // Shade under the arcade by day, the signs and street lamps by night.
    float open=mix(.40,1.,light.y*(.45+.55*light.x));
    col*=mix(1.,mix(open,1.,uNight*.7),uStand.z);
    col+=uStand.z*uNight*lamps*`+(detail?'pigment':'albedo')+`*(.85+.35*N.y)*.95;
    #endif
    if(uFwK>0.){/* fireworks: drawn light, with an edge to it, and a rim where it comes from behind */for(int i=0;i<3;i++){vec3 L=uFwP[i].xyz-vW;float d2=dot(L,L),nl=dot(N,L)*inversesqrt(d2);vec3 k=fwT(uFwC[i].rgb)*(3.3e5/(d2+2.2e5));col+=k*(`+(line?'vec3(.010)':'albedo')+`*(smoothstep(-.04,.30,nl)*.50+.10*sat(nl)+.035)+(.03+.10*skin)*smoothstep(.55,.95,1.-dot(N,V))*smoothstep(-.05,.45,nl));}}
    oC=vec4(fogC(col,vW),-1./vZ);
   }`
 })
}

function outline(src,section){
 const dst=new T.BufferGeometry()
 for(const [key,value] of Object.entries(src.attributes))dst.setAttribute(key,value)
 const count=section.contours.reduce((sum,[,n])=>sum+n,0)
 const index=new src.index.array.constructor(count)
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
function aim(out,joint,at,end,frame){
 const original=joint[1].clone().sub(joint[0]).normalize()
 const dir=end.clone().sub(at).normalize()
 // A world-space aim has no memory of the person's heading. If the
 // sleeve is hanging almost vertically, a half turn of the body can
 // flip the twist when blending towards a gesture. Bend in the local
 // walking frame and carry that rotation through the elbow and knee.
 if(frame)original.applyQuaternion(frame)
 const q=Q().setFromUnitVectors(original,dir)
 if(frame)q.multiply(frame)
 return anchor(out,joint[0],at,q)
}
// The upper arm in the frame of the chest. Straight across from hanging
// to overhead there is no telling which way it should roll, so it goes
// up the way an arm does: first out to where it points, then up.
function raise(out,joint,at,end,chest,side){
 const rest=joint[1].clone().sub(joint[0]).normalize()
 const dir=end.clone().sub(at).normalize().applyQuaternion(chest.clone().invert())
 const az=clamp(Math.atan2(side*dir.z+.10,dir.x+.22*Math.max(0,dir.y)+.0001),-.30,2.1)
 const h=Math.min(dir.y,0),r=Math.sqrt(1-h*h)
 const free=T.MathUtils.smoothstep(dir.y,-.80,-.25)
 const mid=V(Math.cos(az)*r,h,side*Math.sin(az)*r).lerp(dir,1-free).normalize()
 const q=Q().setFromUnitVectors(mid,dir).multiply(Q().setFromUnitVectors(rest,mid))
 return anchor(out,joint[0],at,q.premultiply(chest))
}
// The forearm goes on from the upper arm without a twist of its own and
// meets the turn of the hand half way.
function follow(out,upper,above,joint,at,end,hand){
 const q=Q().setFromRotationMatrix(upper)
 const from=joint[1].clone().sub(joint[0]).normalize().applyQuaternion(q)
 const to=end.clone().sub(at).normalize()
 q.premultiply(Q().setFromUnitVectors(from,to))
 if(hand){
  // the roll of the hand about the forearm, as against the sleeve
  const rel=q.clone().invert().multiply(hand),axis=joint[1].clone().sub(joint[0]).normalize()
  let turn=2*Math.atan2(rel.x*axis.x+rel.y*axis.y+rel.z*axis.z,rel.w)
  if(turn>Math.PI)turn-=2*Math.PI
  if(turn<-Math.PI)turn+=2*Math.PI
  q.premultiply(Q().setFromAxisAngle(to,.5*turn))
 }
 return anchor(out,joint[0],at,q)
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
  this.actor=actor;this.sh_=sh;this.racing_=racing
  this.g=new T.Group()
  this.m=names.map(()=>new T.Matrix4())
  this.U={...sh,face:{value:new T.Vector4()},pose:{value:new T.Vector4()},shelter:{value:+racing},
   qr:{value:names.map(()=>new T.Vector4())},qd:{value:names.map(()=>new T.Vector4())},
   handBend:{value:new T.Vector2()},foldL:{value:V()},foldR:{value:V()}}
  // Keep walk-up buffers off the race geometry even when both cars
  // use the same driver and the walking figure is constructed first.
  const body=racing?actor.torso??=torso(actor):actor.tailored??=tailored(actor)
  if(racing)this.U.ventTime={value:0}
  if(!racing){
   Object.assign(this.U,parkedUniforms(),hairUniforms(actor),{eyeCut:{value:0},armCut:{value:0}})
   const walking={...actor,body}
   fitTrousers(walking)
   const swatch=garment(walking)
   if(swatch){
    this.U.swatch={value:swatch}
    this.U.threadColor={value:threadColor[WHO[actor.costume?.[1]]||actor.id]}
   }
   if(body.attributes.ease)this.U.sitCloth={value:0}
   markDigits(actor,body)
   Object.assign(this.U,signUniforms(actor))
   if(actor.id==='shihu')this.U.purse={value:0}
  }
  if(actor.id==='tsubame'){
   this.U.satchel={value:0}
   this.U.mailAway={value:0}
  }
  if(actor.id==='shihu')Object.assign(this.U,{
   drape:{value:new T.Vector4(0,0,0,0)},thighL:{value:V()},thighR:{value:V()}})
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
   actor.skinLine??=outline(body,actor.h.body)
   actor.faceLine??=outline(actor.face,actor.h.face)
   for(const [parent,geometry] of [[this.skin,actor.skinLine],[this.head,actor.faceLine]]){
    const edge=new T.Mesh(geometry,surface(this.U,parent===this.head,true))
    edge.renderOrder=1
    edge.frustumCulled=false
    parent.add(edge)
   }
   // One shared buffer per haircut. No extra geometry inside the car.
   const line=this.U.strokeZoom={value:0}
   const ends=new T.Mesh(actor.ends??=looseEnds(actor.face),surface(this.U,'ends'))
   ends.frustumCulled=false
   const viewport=new T.Vector4()
   // Use the active render target, not CSS pixels. Fade in the thicker
   // contour as the projected head falls below a few dozen pixels.
   ends.onBeforeRender=(renderer,scene,cam)=>{
    const e=ends.matrixWorld.elements,c=cam.matrixWorldInverse.elements
    const z=cam.isOrthographicCamera?1:-(c[2]*e[12]+c[6]*e[13]+c[10]*e[14]+c[14])
    renderer.getCurrentViewport(viewport)
    const millimetres=2000*z/Math.max(1,viewport.w*cam.projectionMatrix.elements[5])
    line.value=T.MathUtils.smoothstep(millimetres,2.6,10)
   }
   this.head.add(ends)
  }
  this.spine(V(),Q(),Q(),Q())
 }
 // The same man in other clothes: every joint stays where it is in
 // this very moment, only the sheets hung on them are exchanged.
 redress(actor){
  if(actor===this.actor||actor.id!==this.actor.id)return
  const fresh=new Figure(actor,this.sh_,this.racing_)
  const old=this.skin
  for(const[k,u]of Object.entries(fresh.U))if(k==='swatch'||k==='threadColor'){if(this.U[k])this.U[k].value=u.value;else this.U[k]=u}
  old.geometry=fresh.skin.geometry
  const a=old.children.filter(c=>c.isMesh),b=fresh.skin.children.filter(c=>c.isMesh)
  a.forEach((m,i)=>{if(b[i])m.geometry=b[i].geometry})
  this.actor=actor
  fresh.dispose()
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
 features(f,air,breath=0){
  if(this.U.ventTime)this.U.ventTime.value=f.ventTime||0
  if(this.U.purse)this.U.purse.value=clamp(breath,0,1)*T.MathUtils.smoothstep(f.jaw,.011,.149)
  this.U.face.value.set(f.blink,f.brow,f.gaze,f.jaw)
  this.U.pose.value.set(air,lipShape(this.actor.id,f.smile,f.jaw),f.down,f.attention)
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
 // An arm that goes up or across takes its shoulder along: the collar
 // bone lifts and comes forward before the elbow is above the chin.
 shrug(i,start,goal,pole,chest){
  const l=this.actor.lengths,s=i===8?-1:1,size=l[i]/.272
  const {elbow}=jointBend(start,goal,pole,l[i],l[i+1])
  const d=elbow.sub(start).normalize().applyQuaternion(chest.clone().invert())
  const {smoothstep}=T.MathUtils
  const up=smoothstep(d.y,-.55,.95),ahead=smoothstep(d.x,.15,1),across=smoothstep(-s*d.z,-.2,.8)
  start.add(V(.020*ahead,.046*up,-s*(.014*up+.012*across)).multiplyScalar(size).applyQuaternion(chest))
 }
 // frame: the heading in which a limb is bent; true: that of his own
 // pelvis or chest, so that no sleeve is wrung out when he turns round
 limb(i,goal,pole,rotation,wristLimit=0,frame=null){
  const {joints:j,lengths:l}=this.actor,m=this.m
  const start=j[i][0].clone().applyMatrix4(m[i===5||i===11?0:2])
  const arm=i===8||i===14,own=frame===true
  if(own)frame=Q().setFromRotationMatrix(m[arm?2:0])
  if(own&&arm)this.shrug(i,start,goal,pole,frame)
  const {elbow,end}=jointBend(start,goal,pole,l[i],l[i+1])
  if(own&&arm){
   raise(m[i],j[i],start,elbow,frame,i===8?-1:1)
   follow(m[i+1],m[i],j[i],j[i+1],elbow,end,rotation)
  }else{
   aim(m[i],j[i],start,elbow,frame)
   aim(m[i+1],j[i+1],elbow,end,frame)
  }
  // Keep the heel of the hand aligned with the forearm even as the
  // palm rolls from the door pull to the rim. Limit swing, not twist.
  if(wristLimit){
   const axis=j[i+2][1].clone().sub(j[i+2][0]).normalize().applyQuaternion(rotation)
   const fore=end.clone().sub(elbow).normalize()
   const angle=fore.angleTo(axis)
   if(angle>wristLimit-.08){
    const extra=angle-wristLimit
    const turn=extra>.08?extra:(extra+.08)**2/.32
    rotation.premultiply(Q().identity().slerp(Q().setFromUnitVectors(axis,fore),turn/angle))
   }
  }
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
