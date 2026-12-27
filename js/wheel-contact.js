// The cockpit and the exterior have different steering meshes. The
// knuckles follow the tangent, the wrist follows the elbow. Moving the
// wrist first would drag the closed fingertips right through the rim.
import * as T from '../lib/three.module.min.js'

const {smoothstep}=T.MathUtils
const V=()=>new T.Vector3()

export function gripUniforms(){
 return {
  wheelAt:{value:new T.Vector4()},
  gripOut:{value:new T.Vector4()},
  rimAlong:{value:V()},
  spokeTurn:{value:new T.Vector2()}
 }
}

// The extra leather at ten and two has a different section on each
// car. Read it once from the active insert, including after a car swap.
function palmRoll(cab){
 const wheel=cab.p?.wheel,position=wheel?.geometry?.attributes?.position
 if(!position)return 0
 if(cab.measuredHoop!==position){
  let radius=0
  for(let j=0;j<position.count;j++){
   const x=position.getX(j),y=position.getY(j)
   radius=Math.max(radius,x*x+y*y)
  }
  const thickness=Math.sqrt(radius)*wheel.material.uniforms.sc.value-cab.h.RR
  cab.seatRise=T.MathUtils.clamp(thickness-.01545,0,.0023)
  cab.measuredHoop=position
 }
 return cab.seatRise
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
 t.set(-e[13]/r,e[12]/r,0)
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
 const offset=Math.min(.043,Math.max(0,.025-component)*peel)*away*(1-smoothstep(lever,.39,.88))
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
  t.set(-e[13],e[12],0).normalize()
  tmp.fromArray(e)
  tmp.addScaledVector(t,-t.dot(tmp)).normalize()
 }
 dir.set(tmp.x,tmp.y,tmp.z,palmRoll(cab))
}

// Align the flexion plane with the wheel instead of using a projection
// of each fingertip along its nearest normal. The latter can send two
// sides of a nail to opposite sides of the leather.
export const seatFingers=`
uniform vec4 wheelAt,gripOut;
uniform vec3 rimAlong;
uniform vec2 spokeTurn;
vec3 guidePads(vec3 w, inout vec3 normal, mat3 frame, vec2 spread,
               float grip,float pinch,float candy,float outside,inout float leather){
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
 w.z-=brace*tips*max(0.,w.z-level+.003)*(1.-smoothstep(.005,.025,w.z));
 w.z+=brace*thumb*max(0.,.011-w.z);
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
