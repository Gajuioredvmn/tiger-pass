// The cockpit and the exterior have different steering meshes. The
// knuckles follow the tangent, the wrist follows the elbow. Moving the
// wrist first would drag the closed fingertips right through the rim.
import * as T from '../lib/three.module.min.js'
import {hoopProfile} from './grip-clearance.js'
import {seatThumb,thumbRest} from './thumb.js'
import {digitPoint,digitOpen,TIP,SHANK,BEYOND} from './finger-joints.js'

const {smoothstep}=T.MathUtils
const V=()=>new T.Vector3()

export function gripUniforms(){
 return {
  wheelAt:{value:new T.Vector4()},
  gripOut:{value:new T.Vector4()},
  rimAlong:{value:V()},
  spokeTurn:{value:new T.Vector2()},
  gripClearance:{value:new T.Vector4()},
  thumbSet:{value:new T.Vector3(...thumbRest())},
  tipPush:{value:[V(),V(),V(),V()]},
  tipOpen:{value:new T.Vector4()},
  tipClose:{value:new T.Vector4()}
 }
}

// The extra leather at ten and two has a different section on each
// car. Read it once from the active insert, including after a car swap.
function palmRoll(cab){
 const rim=hoopProfile(cab)
 return rim?T.MathUtils.clamp(rim.radius-cab.h.RR-.01545,0,.0023):0
}

// Evaluate once per hand in the unrotated wheel plane. The new palm
// target goes through the normal two-bone solve before attaching a
// cigarette or a stick. Never offset either item in screen space.
export function guideGrip(cab,m,u,lever=0){
 const inv=cab.U.rimInv.value
 const a=u.wheelAt.value,dir=u.gripOut.value,t=u.rimAlong.value
 const basis=cab.contactBasis??=new T.Matrix4()
 const tmp=cab.contactVector??=V()
 const e=basis.multiplyMatrices(inv,m).elements
 const r=Math.hypot(e[12],e[13])
 const d=Math.hypot(r-cab.h.RR,e[14])
 u.spokeTurn.value.set(Math.cos(cab.st),Math.sin(cab.st))
 a.set(e[12],e[13],e[14],d)
 if(d>.123||r<.001){
  dir.set(0,0,0,0)
  return
 }
 // Before the left hand is mirrored, choose the direction of
 // the rim tangent from the thumb side of this grip. A backhand
 // contact reverses both tangent and radial axes, not the wrist.
 const fit=cab.passHold?.fit
 // Centre the pad guide on this wheel's actual metal insert. Round
 // out by a fingertip so a curved triangle cannot cut across the rim.
 const edge=u.gripClearance.value
 if(fit){
  const {rim,lip,pads,pad}=fit
  edge.set((rim.top+rim.bottom)*.5,(rim.top-rim.bottom)*.5+pad*2,
   Math.max(.0035,lip-.012+.25*(pads[3]-.007)),Math.max(.014,rim.front+pad+.005))
 }else edge.set(0,.037,0,.014)
 const face=cab.passHold&&e[12]*e[5]-e[13]*e[4]<0?-1:1
 t.set(-face*e[13]/r,face*e[12]/r,0)
 tmp.fromArray(e)
 tmp.addScaledVector(t,-t.dot(tmp))
 if(tmp.lengthSq()<.0001)tmp.set(e[12],e[13],0)
 tmp.normalize()
 const component=(1-cab.h.RR/r)*(e[12]*tmp.x+e[13]*tmp.y)+e[14]*tmp.z
 // Ease out the *actual* roll after limiting it. Scaling an uncapped
 // correction first holds the wrist at its stop, then drops it all at
 // once on a fast reach. Preserve the close-contact roll at the rim.
 const peel=smoothstep(d,0,.025),away=1-smoothstep(d,.030,.123)
 // In the back row of the gate the knob itself gets close to the
 // leather. As the fingers close around it, it owns the palm pivot.
 const offset=(face<0?0:1)*Math.min(.043,Math.max(0,.025-component)*peel)*away*(1-smoothstep(lever,.39,.88))
 if(offset>0){
  // Roll about the wrist crease. The wrist, forearm and upper arm
  // keep their original trajectory through the release and the catch.
  const angle=offset/.123,co=Math.cos(angle),si=Math.sin(angle)
  const b=m.elements,w=cab.rimWrist
  for(let j=0;j<3;j++){
   const x=b[j],z=b[8+j]
   b[j]=co*x+si*z
   b[8+j]=co*z-si*x
   b[12+j]+=w[0]*(x-b[j])+w[2]*(z-b[8+j])
  }
  basis.multiplyMatrices(inv,m)
  a.set(e[12],e[13],e[14],d)
  t.set(-face*e[13],face*e[12],0).normalize()
  tmp.fromArray(e)
  tmp.addScaledVector(t,-t.dot(tmp)).normalize()
 }
 if(face<0){
  const r=Math.hypot(a.x,a.y)||1
  tmp.set(-a.x/r,-a.y/r,-.26).normalize()
 }
 // Roll the knuckles about the tangent when the palm comes over
 // the crown. A pinched prop still follows the original hand frame.
 if(face>0&&cab.passHold&&r>1e-5){
  const roll=smoothstep(tmp.z,.50,.97)*(1-smoothstep(d,0,.042))
    *(1-(u.pinch?.value||0))*(1-(u.candy?.value||0))
  tmp.x+=.22*roll*e[12]/r
  tmp.y+=.22*roll*e[13]/r
  tmp.normalize()
 }
 dir.set(tmp.x,tmp.y,tmp.z,palmRoll(cab))
 placeThumb(cab,u,e,d)
 placeTips(cab,u,e,d)
}

// A finger that would run into a spoke stretches out behind it, and a tip
// that would end up inside the leather is moved out of it as a whole. The
// shader keeps every point of the skin outside as well, but a tip that is
// pressed out point by point goes flat.
const tip=[0,0,0],open=[0,0,0],at=[0,0,0],aim=[V(),V(),V(),V()],reach=new T.Vector4(),knuckle=new T.Vector4()
function placeTips(cab,u,e,d){
 const push=u.tipPush?.value;if(!push)return
 findTips(cab,u,e,d)
 // a finger needs a moment to get there
 const k=cab.fingerStep??1
 u.tipOpen.value.lerp(reach,k)
 u.tipClose.value.lerp(knuckle,k)
 for(let j=0;j<4;j++)push[j].lerp(aim[j],k)
}
function findTips(cab,u,e,d){
 const seat=1-smoothstep(d,.003,.014),release=u.releaseGrip?.value||0,hold=1-release,yoke=u.seatYoke?.value||0
 for(const p of aim)p.set(0,0,0)
 reach.set(0,0,0,0)
 knuckle.set(0,0,0,0)
 if(seat<=0||hold<=.02||u.m2&&(u.m2.value.x>.3||u.m2.value.y>.3))return
 const a=u.wheelAt.value,x=u.gripOut.value,t=u.rimAlong.value,c=u.spokeTurn.value,l=u===cab.p?.handL?.material.uniforms?-1:1,s=Math.sign(l*(e[4]*t.x+e[5]*t.y+e[6]*t.z))||1
 const vx=x.y*t.z-x.z*t.y,vy=x.z*t.x-x.x*t.z,vz=x.x*t.y-x.y*t.x,f=u.fingers.value,flex=[f.x,f.y,f.z,f.w],R=cab.h.RR-.004*yoke
 // a point on the middle line of a finger, in the frame of the wheel
 const place=(j,b,more,bent)=>{digitPoint(j,b,open,hold,more,bent,tip);const far=smoothstep(b,-.012,.010),X=(tip[0]-.019)*1.095-[.006,.0026,.0002,0][j]*far,Y=(tip[1]+[1,0,-1,-2][j]*.0021)*1.095*s,Z=(tip[2]+.023-.014)*1.095-[.0032,.0004,0,0][j]*far
  at[0]=a.x+x.x*X+t.x*Y+vx*Z;at[1]=a.y+x.y*X+t.y*Y+vy*Z;at[2]=a.z+x.z*X+t.z*Y+vz*Z}
 // how far the tip stands out in front of the back of a spoke there (the plane of guidePads)
 const ahead=(j,more,bent)=>{place(j,BEYOND[j],more,bent);const r=Math.hypot(at[0],at[1]);return at[2]+TIP[j]+.002-((-.0092-.36*(.163-r))*(1-yoke)+(-.0014-.245*(.168-r))*yoke)}
 const leather=()=>{const ly=c.y*at[0]+c.x*at[1];return.0175+(.0161-.0175)*yoke+(1-yoke)*smoothstep(ly,-.025,.009)*(1-smoothstep(ly,.079,.111))*x.w}
 // how much air is left between the finger and the leather where it is nearest
 const air=(j,more,bent)=>{let gap=1;for(const b of[-.020,-.012,-.004,.006,BEYOND[j]]){place(j,b,more,bent);const r=Math.hypot(at[0],at[1])||1;gap=Math.min(gap,Math.hypot(r-R,at[2])-leather()-(b>0?TIP[j]:SHANK[j]))}return gap}
 for(let j=0;j<4;j++){
  const carrying=Math.max((u.pinch?.value||0)*(j<2?1:0),u.candy?.value||0);if(carrying>.5)continue
  digitOpen(j,flex[j],release,open)
  const far=ahead(j,0,0),ly=c.y*at[0]+c.x*at[1],lx=c.x*at[0]-c.y*at[1],width=Math.min(Math.abs(ly),ly<0?Math.abs(lx):.2),spoke=1-smoothstep(width,.024-.006*yoke,.059-.014*yoke),w=seat*hold*(1-carrying)
  // out of the way of the spoke at the tip, and with the knuckle back towards the leather, as far as the palm allows without a fold
  let more=0,bent=0
  const clear=()=>{let lo=0,hi=.86;for(let i=0;i<7;i++){more=(lo+hi)/2;if(ahead(j,more,bent)>far*(1-spoke))lo=more;else hi=more}more=hi}
  if(spoke>0&&far>0&&(!cab.passHold||x.x*a.x+x.y*a.y>0)){clear();bent=Math.max(0,Math.min(.11,air(j,more,0)/.047));if(bent)clear()}
  // Nothing in its way: a hand at rest lays the pads on the leather. While the rim slides through it the fingers stay loose.
  else{const off=v=>{place(j,BEYOND[j],v,0);const r=Math.hypot(at[0],at[1])||1;return Math.hypot(r-R,at[2])-leather()-TIP[j]+.0006}
   if(off(0)>0){let lo=-.55,hi=0;if(off(lo)<0)for(let i=0;i<7;i++){const v=(lo+hi)/2;if(off(v)>0)hi=v;else lo=v}more=lo*(1-smoothstep(flex[j],.12,.34))}}
  more*=w;bent*=w
  reach.setComponent(j,more);knuckle.setComponent(j,bent)
  place(j,BEYOND[j],more,bent)
  const r=Math.hypot(at[0],at[1])||1,k=R/r,dx=at[0]*(1-k),dy=at[1]*(1-k),dz=at[2],dist=Math.hypot(dx,dy,dz)||1,need=leather()+TIP[j]-.0008-dist
  if(need>0)aim[j].set(dx,dy,dz).multiplyScalar(Math.min(need,.012)/dist*w)
 }
}

// The palm holds the frame that guidePads gives the fingers. From there
// the thumb finds the front of the leather in its own joints.
const rest=thumbRest(),smoker=[.48,.50,-.10],set=[0,0,0],want=V()
function placeThumb(cab,u,e,d){
 // the left hand is the right one seen in a mirror; cabin.js turns it over after this
 const a=u.wheelAt.value,x=u.gripOut.value,t=u.rimAlong.value,l=u===cab.p?.handL?.material.uniforms?-1:1,s=Math.sign(l*(e[4]*t.x+e[5]*t.y+e[6]*t.z))||1
 const near=1-smoothstep(d,.006,.034),k=u.thumbSet.value,p=u.pinch?.value||0,m=(h,w)=>h+(w-h)*p
 for(let i=0;i<3;i++)set[i]=k.getComponent(i)
 if(near>0){
  // a hand on its way out does not stretch its thumb after the rim: it keeps the angles it has at the leather and relaxes from there
  const c=cab.h.RR/Math.hypot(a.x,a.y),b=d>.005?.005/d:1,bx=a.x*c+(a.x-a.x*c)*b,by=a.y*c+(a.y-a.y*c)*b,bz=a.z*b
  // with a cigarette between the fingers the hand keeps the wrist's own frame
  const v=[x.y*t.z-x.z*t.y,x.z*t.x-x.x*t.z,x.x*t.y-x.y*t.x]
  seatThumb(set,[bx,by,bz],[m(x.x,e[0]),m(x.y,e[1]),m(x.z,e[2])],[m(t.x*s,l*e[4]),m(t.y*s,l*e[5]),m(t.z*s,l*e[6])],[m(v[0],e[8]),m(v[1],e[9]),m(v[2],e[10])],cab.h.RR,.0163)
 }
 // The thumb wraps around the inside of the rim only when clear of a spoke.
 if(near>0&&x.z>.04&&p<.01&&cab.passHold){
  const angle=Math.asin(Math.min(1,x.z))
  const c=u.spokeTurn.value
  const tx=a.x+.074*s*t.x,ty=a.y+.074*s*t.y
  const ly=c.y*tx+c.x*ty,lx=c.x*tx-c.y*ty
  const room=smoothstep(Math.min(Math.abs(ly),ly<0?Math.abs(lx):.2),.037,.104)
  const curl=.92*room*smoothstep(angle,.16,.55)*(1-smoothstep(d,.002,.036))
    *(1-smoothstep(u.releaseGrip?.value||0,.15,.8))*(1-(u.candy?.value||0))
  set[0]+=(Math.max(.47,.99-.47*angle)-set[0])*curl
  set[1]+=(Math.max(-.39,.03-.59*angle)-set[1])*curl
  set[2]+=(Math.min(.76,.34+.63*angle)-set[2])*curl
 }
 // while the rim runs through the hand the pad lifts, a loose hand bends its last joint more
 const lift=.5*Math.max(0,(u.thumb?.value||0)-.07),loose=.22*(u.relaxed?.value||0)
 const at=i=>{const r=m(rest[i],smoker[i]);return r+(set[i]-r)*near}
 k.lerp(want.set(at(0),Math.max(-.49,at(1)-lift),Math.min(.785,at(2)+loose)),cab.thumbStep??1)
}

// Align the flexion plane with the wheel instead of using a projection
// of each fingertip along its nearest normal. The latter can send two
// sides of a nail to opposite sides of the leather.
export const seatFingers=`
uniform vec4 wheelAt,gripOut,gripClearance;
uniform vec3 rimAlong;
uniform vec2 spokeTurn;
uniform vec3 tipPush[4];
uniform vec4 tipOpen,tipClose;
vec3 digitPush=vec3(0.);/* set by openDigits (finger-joints.js) */
vec3 guidePads(vec3 w, inout vec3 normal, mat3 frame, vec2 spread,
               float grip,float pinch,float candy,float outside,float transfer,inout float leather){
 float a=wheelAt.w;
 float seam=1.-smoothstep(.028,.107,a);
 if(seam<=0.||dot(gripOut.xyz,gripOut.xyz)<.5)return w;
 vec3 u=gripOut.xyz,v=cross(u,rimAlong);
 vec3 base=wheelAt.xyz;
 vec3 slot=transpose(frame)*(w-base);
 float thumb=smoothstep(.037,.045,spread.x)*smoothstep(-.062,-.030,spread.y);
 // A stick rests between the thumb and index finger. The cigarette
 // needs the index and middle fingers. Let all other digits curl.
 float carrying=max(pinch*smoothstep(-.028,-.012,spread.x),
                    candy*smoothstep(.005,.015,spread.x));
 // Finish the twist at the heel of the hand, before the wrist bend
 // takes over. Combining both bends wrinkles the little-finger side.
 float wrap=seam*(1.-smoothstep(.015,.052,spread.y))*(1.-carrying);
 mat3 hold=mat3(u,rimAlong*sign(dot(frame[1],rimAlong)),v);
 w+=wrap*((hold-frame)*slot);
 vec3 n=frame*normal;
 n+=wrap*(hold*normal-n);
 float bend=(.006*smoothstep(.009,.033,spread.x)+.0026*smoothstep(-.030,-.011,spread.x))
           *smoothstep(.048,.084,-spread.y);
 float pad=.0032*smoothstep(.007,.032,spread.x)*smoothstep(.027,.065,-spread.y);
 w-=wrap*(u*bend+v*pad);
 // Uncurl about the proximal joints, then move the palm past the
 // leather. At the catch this runs in reverse, never through the tube.
 float lift=smoothstep(.004,.027,a)*(1.-smoothstep(.056,.088,a));
 float turn=lift*(.43+.63*grip)*wrap*smoothstep(.002,.032,-spread.y)*(1.-thumb);
 if(turn>0.){
  float co=cos(turn),si=sin(turn);
  mat2 arc=mat2(co-1.,si,-si,co-1.);
  vec2 shift=arc*(vec2(dot(w-base,u),dot(w-base,v))-vec2(.023,-.003));
  vec2 tilt=arc*vec2(dot(n,u),dot(n,v));
  w+=shift.x*u+shift.y*v;
  n+=tilt.x*u+tilt.y*v;
 }
 normal=transpose(frame)*n;
 w+=digitPush*seam;
 float R=.176-.004*outside;
 float r=length(w.xy);
 w.xy*=1.-.004*outside*seam/max(.001,r);
 // The ring rotates underneath a sliding hand. Keep the pads on the
 // far side of each of the three spokes where it meets the hoop.
 vec2 sc=spokeTurn;
 vec2 local=mat2(sc.x,sc.y,-sc.y,sc.x)*w.xy;
 float swell=smoothstep(-.025,.009,local.y)*(1.-smoothstep(.079,.111,local.y));
 leather+=(1.-outside)*swell*gripOut.w;
 float width=min(abs(local.y),local.y<0.?abs(local.x):.2);
 float spoke=1.-smoothstep(.024-.006*outside,.059-.014*outside,width);
 r=length(w.xy);
 float inner=1.-smoothstep(R-.018,R+.006,r);
 float tips=(1.-smoothstep(.036,.048,spread.x))*smoothstep(.008,.024,-spread.y);
 float level=mix(-.0092-.36*(.163-r),-.0014-.245*(.168-r),outside);
 float brace=spoke*inner*(1.-smoothstep(.065,.088,a));
 if(transfer<.5){
  // Seat the thumb web as a patch. Projecting just the vertices let
  // an edge between two clear points cut into the leather on return.
  float web=smoothstep(.028,.044,spread.x)*smoothstep(-.056,-.029,spread.y);
  w.z+=web*seam*max(0.,.012-w.z);
  leather+=.0025*web;
  w.z-=brace*tips*max(0.,w.z-level+.003)*(1.-smoothstep(.005,.025,w.z));
  return w;
 }
 // The inside hold puts the heel of the palm above the spoke.
 // Keep the thumb and wrist on the driver side of the insert.
 float inside=step(0.,-dot(gripOut.xy,base.xy));
 float padLift=inside*seam*(1.-smoothstep(R-.023,R-.006,r));
 float edge=min(abs(local.y-gripClearance.x),local.y<0.?abs(local.x):.2);
 float cover=1.-smoothstep(gripClearance.y,gripClearance.y+.038,edge);
 float top=mix(.004,gripClearance.w,smoothstep(.055,.16,r));
 w.z+=padLift*cover*max(0.,top-w.z);
 leather+=gripClearance.z*cover*inside*seam*smoothstep(.002,.010,a);
 leather+=.0025*smoothstep(.023,.042,spread.x);
 float web=smoothstep(.033,.043,spread.x)*smoothstep(-.048,-.030,spread.y);
 w.z+=web*seam*max(0.,.012-w.z);
 // When the palm turns inside, the little finger sweeps past the
 // spoke first. Lift the whole pad before the edge of the insert
 // can get between its triangles. At contact both offsets are zero.
 float clear=mix(smoothstep(.020,.041,a),smoothstep(.006,.013,a),inside);
 float ring=1.-smoothstep(.027,.062,abs(r-R));
 w.z+=clear*ring*max(0.,.021-w.z);
 w.z-=(1.-inside)*brace*tips*max(0.,w.z-level+.003)*(1.-smoothstep(.005,.025,w.z));
 return w;
}
`

// The walk-up uses the full figure, including all ten fingers. Resolve
// the Blender bind pose here, before decimating to the racing driver.
export function parkedUniforms(){
 return {
  columnHub:{value:V()},settling:{value:new T.Vector2()},
  leftPalm:{value:new T.Matrix4()},rightPalm:{value:new T.Matrix4()},
  digitBend:{value:new T.Vector4()},carpal:{value:new T.Vector2()},
  leftWrap:{value:new T.Matrix4()},rightWrap:{value:new T.Matrix4()}
 }
}

export const parkedGrip=`
#ifdef WALK_UP
 uniform vec3 columnHub;
 uniform vec2 settling;
 uniform mat4 leftPalm,rightPalm,leftWrap,rightWrap;
 uniform vec2 carpal;
 void alignPalm(inout vec3 p,inout vec3 n,vec3 rest,mat4 base,mat4 ref,float turn){
  float y=dot(rest-base[3].xyz,base[1].xyz)/base[3].w;
  float s=smoothstep(.030,.100,y)*turn;
  p+=s*((ref*vec4(p,1.)).xyz-p);
  n=normalize(mix(n,mat3(ref)*n,s));
 }
 uniform vec4 digitBend;
 void curlDigit(inout vec2 p,inout vec2 n,vec2 joint,float angle){
  float co=cos(angle),si=sin(angle);
  mat2 m=mat2(co,si,-si,co);
  p=joint+m*(p-joint);
  n=m*n;
 }
 // The generic fist leaves a gap on the inner arc. Rotate each pad
 // about its own pair of joints, with less travel for the little finger.
 void gripWheel(inout vec3 p,inout vec3 up,vec3 rest,mat4 base,float grip){
  mat3 palm=mat3(base);
  vec3 wrist=base[3].xyz;
  float s=base[3].w;
  vec3 at=transpose(palm)*(rest-wrist)/s;
  vec3 point=transpose(palm)*(p-wrist)/s,n=transpose(palm)*up;
  float little=1.-smoothstep(-.032,-.013,at.x);
  float fore=smoothstep(.016,.032,at.x);
  float prox=smoothstep(.090,.116,at.y);
  float mid=smoothstep(.123,.150,at.y+.008*little);
  curlDigit(point.yz,n.yz,vec2(.126-.008*little,.022+.15*at.x-.005*little),
    mid*grip*(digitBend.z*(1.-little)-.195*fore));
  curlDigit(point.yz,n.yz,vec2(.096,.16*at.x),prox*grip*mix(digitBend.x,digitBend.y,little));
  point.y+=digitBend.w*grip*smoothstep(.032,.048,at.x)*smoothstep(.026,.052,at.y)
    *(1.-smoothstep(.074,.091,at.y));
  p=wrist+palm*(point*s);
  up=palm*n;
 }
 void pressure(inout vec3 p, inout vec3 n,float pad){
  vec3 up=vec3(.3746066,.9271839,0.);
  vec3 delta=p-columnHub;
  vec3 q=vec3(0.,0.,delta.z)+dot(delta,up)*up;
  // At a low grip the top two fingers wrap behind the horizontal
  // spoke. Its outer edge slopes from 30 mm deep at the boss to
  // zero at 165 mm. Ease in as the fingertips approach the leather.
  vec3 back=vec3(-up.y,up.x,0.);
  float z=dot(delta,back);
  float spoke=1.-smoothstep(.021,.048,abs(dot(delta,up)));
  float target=-.0034-.223*max(0.,.165-abs(q.z));
  float curl=pad*spoke*(1.-smoothstep(.158,.170,abs(q.z)))
    *(1.-smoothstep(.010,.043,z))*smoothstep(.103,.128,abs(q.z));
  vec3 press=back*(curl*max(0.,z-target));
  p-=press;
  vec3 offset=delta-press-.172*q/max(.001,length(q));
  float d=length(offset);
  if(d<.0163&&d>.0001){
   p+=offset*(.0163/d-1.);
   n=normalize(mix(n,-offset/d,.18*(1.-smoothstep(.012,.0163,d))));
  }
 }
#endif
`
