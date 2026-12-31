import {prepareSeatTrim} from './cabin-visibility.js'
import {WHO,topOf,sleeveOf} from './wardrobe.js'
import {guideGrip,gripUniforms,seatFingers} from './wheel-contact.js';
import {fitMat} from './dash-mat.js';
import {studioHand,loadHands} from './hand-mesh.js';
import {thumbGLSL} from './thumb.js';
import {fingerJoints} from './finger-joints.js';
import {refineWheelHand,fingerSpace,relief,skinDetail} from './hand-detail.js';
import {portraitSpan} from './mirror-driver.js';
import {poseWatch} from './watch.js';
import {handProfile,handFit,handFinish,gripBase} from './hand-style.js';
import {windowDraft} from './driver-response.js';
import {DRAW,SPARK,rightTake,cigaretteTilt,makeBreath,poseBreath} from './smoke.js';
export {DRAW};
import {BETEL,handoff,handsAtRim,popPickup,lightingBusy} from './routine.js';
import {separateDrink,showDrink,drinkPose,snackPose,urgentReturn} from './refreshments.js';
import {spokesOf} from './passing.js';
import {parkingGrip,wheelMotion,transfer,handTurn,steeringAngle,softLimit} from './steering.js';
import {passGrip} from './pass-grip.js';
import {rimRoutine,parkedHold,wristRest} from './rim-style.js';
import {atEase,toLap} from './at-ease.js';
import {solveArm} from './posture.js';
import {packet,squeezeCup,cupSeat,cupTilt,spitPath,topRoll,betelNut,nutPaint} from './betel.js';
// First-person cabin: left-hand drive, real hands that leave the wheel for the lever, live dials, a working mirror,
// and sunlight that crosses the dash through the windows. The eye is the origin of its space (x right, y up, -z ahead).
import {exterior,flakes,scatter,thumbTap} from './driver.js';
import * as T from '../lib/three.module.min.js';
import {VCOM,FCOM} from './glsl.js';import {PAINTS} from './cars.js';import {Live,WIN} from './cabins.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);};const R=Math.PI/180;
// Look through the approach, including both halves of an S-bend.
// At higher speeds even a broader turn will load the front tyres.
function bendAhead(car){
 const {tr,s,spd}=car;
 if(!tr?.k||!Number.isFinite(s))return false;
 const distance=cl(spd*1.1,10,55);
 const limit=cl(4.5/(spd*spd),.006,.0135);
 const steps=Math.ceil(distance/2);
 for(let i=0;i<=steps;i++)
  if(Math.abs(tr.at(tr.k,s+distance*i/steps))>=limit)return true;
 return false;
}
// Short double or single taps on the right. Use the race clock so a replay
// seek samples the same beat without starting another animation.
function indexTap(o,style){
 const c=o.car,t=o.driveTime;
 if(o.activity||o.road||!(t>0&&c?.spd>8)||c.brk>.025||c.scr||c.shT||Math.abs(c.r||0)>.16||
    Math.abs(c.beta||0)>.045||Math.abs(o.steer)>.21||o.pressure>.34||Number.isFinite(o.gesture))return 0;
 const beat=(t*(o.actor?.tempo||1)+style*.63)%15.7;
 // Lift gently, close faster against the leather, pause between strokes.
 const stroke=x=>sm(0,.164,x)*(1-sm(.17,.26,x));
 // Keep each driver's rhythm deterministic on replay.
 const lift=style===1?.75*stroke(beat-4.28):
   style===2?stroke(beat-4)+stroke(beat-4.32)+.83*stroke(beat-4.64):
   style===3?.61*stroke(beat-9.06)+.64*stroke(beat-9.58):
   style===4?stroke(beat-3.46)+.63*stroke(beat-3.92)+.92*stroke(beat-4.38)+.62*stroke(beat-5.30):
   style===5?.89*stroke(beat-2.14)+stroke(beat-7.20)+.73*stroke(beat-10.67):
   style===6?stroke(beat-5.56)+.83*stroke(beat-5.96):
   stroke(beat-4.05)+.76*stroke(beat-4.39)+.9*stroke(beat-10.25);
 if(!lift||bendAhead(c))return 0;
 return lift*(1-sm(.07,.21,Math.abs(o.steer)))*(1-sm(.012,.045,Math.abs(c.beta||0)));
}
// Roll the palm a few degrees, release the outer fingers and reseat
// them in sequence. The opposing hand never leaves its anchor.
function settleGrip(o,style,side){
 const c=o.car,t=o.driveTime;
 if(!c||!(t>0)||o.activity||o.cruise||o.road||Number.isFinite(o.gesture)||c.scr||c.shT||
   c.spd<9||c.brk>.04||Math.abs(o.steer)>.16||Math.abs(c.beta||0)>.045||
   Math.abs(c.r||0)>.14||o.pressure>.34||side<0&&o.habit==='okami')return 0;
 const beat=(t*(o.actor?.tempo||1)+style*.63)%15.7-(side>0?7.1:13.2);
 if(beat<0||beat>.66||bendAhead(c))return 0;
 const roll=sm(0,.26,beat)*(1-sm(.31,.66,beat));
 // Only one hand relaxes at a time. The other stays seated.
 const accent=style===2||style===4?-side:side;
 return roll*(style?(.77+.21*accent):1);
}
// Translation from the authored hand pivot to the centre of the wheel grip.
const GRIP_OFFSET=[-.019,0,.023];
// The driver shifts the shoulders before the fingers cross the console.
// Same phase for both shoulders and the eye, including a cancelled reach.
export function pickupLean(t,exit=0){
 // Start the weight transfer before lifting the hand. Zero acceleration
 // at each end lets the shoulders settle instead of snapping upright.
 const ease=(a,b)=>{
  const u=cl((t-a)/(b-a),0,1);
  return u*u*u*(10+u*(6*u-15));
 };
 return ease(.055,.57)*(1-ease(.675,1.16))*(1-sm(0,1,exit));
}
// Two fixed bone lengths, in metres. Solve for the elbow in the plane
// through shoulder, wrist and a pole below and outside the rib cage.
const sleeveFrame={
 shoulder:new T.Vector3(),pole:new T.Vector3(),elbow:new T.Vector3(),
 axis:new T.Vector3(),prev:new T.Vector3()
};
function fitSleeve(joints,wrist,side,lean,body,layer=0,rest=0,lag=0,elbowAngle=-.79,glide=0,seat=body?.anchors,overhand=false,hand=null,match=0){
 // Rotate both shoulders around the spine. Transferring weight across
 // the console must not spread the two shoulder joints farther apart.
 // The sternum leads the pickup, the shoulder blade slides separately.
 const yaw=.31*lean+(body?.twist||0)+(body?.shoulderTurn||0);
 const roll=body?.roll||0,pitch=body?.pitch||0;
 const shoulder=sleeveFrame.shoulder.set(.116*lean+side*.20*Math.cos(yaw)*Math.cos(roll),
   -.185-(side<0?.041:.028)*lean,.167-.089*lean+side*.20*Math.sin(yaw));
 const shift=side>0?(body?.reach||0):0;
 shoulder.x+=(body?.right||0)+.031*shift-.041*rest;
 shoulder.y-=.018*shift+.012*(body?.brace||0)+.014*(body?.release||0);
 shoulder.y+=.009*(body?.pressure||0)+-side*.20*Math.sin(roll)-.061*pitch;
 shoulder.z-=.093*pitch+(body?.forward||0)+.064*shift+.033*rest;
 shoulder.y+=(body?.shoulderLift||0)+(body?.flinch||0)*.038+(body?.breath||0);
 shoulder.z-=(body?.belt||0)+.023*(body?.pressure||0);
 shoulder.x-=side*.014*(body?.flinch||0);
 const protract=sm(.33,.62,shoulder.distanceTo(wrist));
 shoulder.z-=.033*protract+(side<0?.029:.007)*lean;
 shoulder.x-=side*.009*protract;
 // Slide the leading shoulder inward as the wrist passes the crown.
 // Keep the trailing elbow below it so the two sleeves clear each other.
 const lead=Math.max(0,layer),trail=Math.min(0,layer);
 // A reverse catch carries the shoulder across the wheel. A street
 // shuffle needs less reach and more room between the two elbows.
 const pass=lead*(1-(overhand?sm(-.198,.003,wrist.x*side):sm(-.128,-.028,wrist.x*side)));
 if(overhand){
  shoulder.x-=side*(.119*lead+.041*trail);
  shoulder.y+=.086*lead+.085*trail+.028*pass;
  shoulder.z+=.056*pass-.058*lead+.017*trail;
 }else{
  shoulder.x-=side*.03*lead;
  shoulder.y+=.029*lead+.071*trail+.028*pass;
  shoulder.z+=.056*pass-.058*lead+.069*trail;
 }
 // The outside seat has a real shoulder under the jacket. Work back
 // from that joint with the same elbow solver and the same bone lengths.
 if(seat){
  shoulder.copy(seat[side<0?0:1]);
  shoulder.z-=.022*protract+.030*lead;
  shoulder.x-=side*.014*lead;
  shoulder.y+=.016*lead+.025*trail;
 }else shoulder.z+=glide;
 const brace=(body?.load||0)*(1-Math.abs(layer));
 const angle=elbowAngle+.68*trail+.08*brace+.42*pass-(overhand?.275*lead:0);
 const pole=sleeveFrame.pole.set(side*Math.cos(angle),Math.sin(angle),.06);
 if(lean)pole.lerp(side<0?sleeveFrame.prev.set(-1,-.61,-.32):sleeveFrame.prev.set(1,-.12,.12),lean);
 if(rest)pole.lerp(sleeveFrame.prev.set(-1,.36,.16),rest);
 if(shift)pole.lerp(sleeveFrame.prev.set(1,-.63,.34),shift);
 // At the cheek, the projected palm axis is a better elbow hint
 // than a fixed pole beside the seat. Fade it out before the fingers
 // touch the wheel so the contact solver owns the last part of travel.
 if(match>0&&hand){
  const axis=sleeveFrame.axis.copy(shoulder).sub(wrist).normalize();
  const aim=sleeveFrame.prev.copy(hand).addScaledVector(axis,-hand.dot(axis));
  const len=aim.length();
  if(len>.035){
   pole.addScaledVector(axis,-pole.dot(axis)).normalize();
   aim.multiplyScalar(1/len);
   pole.lerp(aim,match*sm(.035,.31,len)*sm(-.91,-.39,aim.dot(pole)));
  }
 }
 // Dampen rapid changes of the elbow plane during a transfer. Project
 // the previous elbow onto the new circle of valid joint positions.
 // Interpolating the joint positions themselves would change bone length.
 if(lag>0){
  const axis=sleeveFrame.axis.copy(shoulder).sub(wrist).normalize();
  const prev=sleeveFrame.prev.fromArray(joints.elements,3).sub(wrist);
  prev.addScaledVector(axis,-prev.dot(axis));
  pole.addScaledVector(axis,-pole.dot(axis)).normalize();
  if(prev.lengthSq()>.0004&&prev.normalize().dot(pole)>-.55)pole.lerp(prev,lag);
 }
 const elbow=solveArm(wrist,shoulder,pole,.28,.32,sleeveFrame.elbow,sleeveFrame.axis);
 joints.set(wrist.x,elbow.x,shoulder.x,wrist.y,elbow.y,shoulder.y,wrist.z,elbow.z,shoulder.z);
}

// These solves are synchronous. Scratch space is shared by the two
// arms and the two cameras. Only the previous rotation belongs to a joint.
const noPartner={phi:0,lift:0};
const passFrame={
 wheel:new T.Matrix4(),goal:new T.Matrix4(),end:new T.Quaternion(),rot:new T.Quaternion(),
 pivot:new T.Vector3(),along:new T.Vector3(),eye:new T.Vector3(),wrist:new T.Vector3(),
 wr:new T.Vector3(),axis:new T.Vector3(),across:new T.Vector3(),straight:new T.Vector3()
};
function alignPass(cab,f,joint,ang,side,W,bend,other,picking,body,free,dt){
 const reverse=ang.reverse||0;
 const weight=1-sm(.01,.53,free);
 // Select the knuckle line on contact. In flight, rotate around
 // the *forearm* below, to keep the wrist straight during the roll.
 const {wheel,pivot,along,eye,wrist,wr,axis,across,straight,goal,end,rot}=passFrame;
 wheel.multiplyMatrices(W,goal.makeRotationZ(ang.angle));
 pivot.setFromMatrixPosition(f);
 const trial=joint.trial??=new T.Matrix3();
 wrist.fromArray(cab.rimWrist);
 if(side<0)wrist.y=-wrist.y;
 const top=sm(.35,1.30,ang.phi)*(1-sm(1.74,2.70,ang.phi));
 const led=ang.over?ang:other;
 const cross=sm(1.69,2.95,led.phi);
 const high=Math.max(bend,0),low=Math.min(bend,0);
 const show=ang.over?sm(.1,.96,other.reverse||0):0;
 // Lead the upper elbow into the landing. On a quick reversal the
 // support grip can travel a quarter of the rim as the palm closes.
 // Starting its clearance earlier avoids snapping the airborne wrist
 // to the elbow plane in the last frame. Keep the lower grip anchored.
 const below=ang.over?sm(2.14,3.07,other.phi):sm(2.32,2.89,ang.phi);
 const flare=mix(.73,1.84,cross)-.91*below*(1-cross);
 const pickup=sm(2.16,2.76,other.phi)*(1-show)*high;
 const clear=sm(.01,.22,ang.lift)*(1-sm(.28,.68,ang.lift))*pickup;
 const overlap=sm(1.66,2.65,ang.phi+other.phi);
 // The upper elbow opens a path for the other hand during the
 // catch. It can tuck again once the lower wrist rolls underneath.
 const partner=sm(2.08,2.74,other.phi)*(1-sm(.2,.86,other.lift));
 // The other hand drops under the wheel during the unwind. As
 // soon as its fingertips have cleared the cuff, tuck the elbow
 // instead of lifting it over an empty opening.
 const unwind=ang.over&&!other.scoop?sm(.10,.89,other.lift)*(1-sm(1.88,2.69,other.phi)):0;
 // Tuck the returning palm under a lifted elbow while the inside
 // grip passes the sleeve. Unload this cue with the lower fingers.
 const cradle=show*sm(1.7,2.17,other.phi)*(1-sm(1.69,2.17,ang.phi))*(1-sm(.59,.99,other.lift));
 const arc=flare+0.540*cradle+.31*(1-show)+.09*overlap*(1-sm(0,.5,ang.lift))+.192*partner-
  unwind*(.20+.175*cross);
 const pole=ang.pole=-1.20-.002*show+(.07+.11*sm(.05,.82,ang.lift))*top+
    .16*reverse+arc*high+.03*low+.148*pickup;
 ang.fit=weight;
 // Slide the shoulder blade forward for a high grip. Ease that
 // advance out while the hand travels to a switch or the selector.
 const up=sm(.34,1.50,ang.phi)*(1-sm(1.74,2.98,ang.phi));
 const rollAway=Math.max(sm(0,.62,reverse),sm(.40,.86,Math.abs(bend)));
 const forward=mix(.044+.043*up,ang.over?.068:0,rollAway);
 ang.draw=-mix(forward,.006,sm(0,.90,ang.lift))+.04*clear+.01*pickup;
 along.setFromMatrixColumn(wheel,1);
 eye.setFromMatrixColumn(wheel,2);
 wr.copy(pivot).addScaledVector(eye,.11);
 const rotAngle=-side*Math.PI*reverse;
 const cos=Math.cos(rotAngle),sin=Math.sin(rotAngle);
 for(let i=0;i<3;i++){
  fitSleeve(trial,wr,side,picking,body,bend,0,0,pole,ang.draw,null,true);
  straight.fromArray(trial.elements,3).sub(wr).normalize();
  straight.y+=(mix(.055,.27,cross)-.135*unwind)*high+.39*low*(1-reverse);
  straight.z+=mix(.19,.455,cross)*high+.30*low;
  straight.addScaledVector(eye,.46*reverse*(1-sm(.04,.88,ang.lift)));
  straight.normalize();
  const dot=straight.dot(eye);
  if(dot<.36)straight.addScaledVector(eye,.36-dot).normalize();
  const turn=straight.dot(along);
  const pit=softLimit(turn,-.67,.67,.14);
  straight.addScaledVector(along,pit-turn).normalize();
  axis.crossVectors(along,straight).normalize();
  if(reverse>0){
   across.crossVectors(straight,axis);
   axis.multiplyScalar(cos).addScaledVector(across,sin);
  }
  across.crossVectors(straight,axis);
  goal.makeBasis(axis,across,straight).setPosition(pivot);
  wr.copy(wrist).applyMatrix4(goal);
 }
 end.setFromRotationMatrix(goal);
 rot.setFromRotationMatrix(f).slerp(end,Math.max(weight,reverse,ang.lift));
 const carry=joint.prevTurn??=rot.clone();
 // Blend into the angular speed limit while the last fingers are
 // still in the air. The landing itself is always rim-relative.
 const open=sm(.001,.012,ang.lift);
 if(open>0&&dt>0){
  const spin=rot.angleTo(carry);
  const cap=(ang.fromGrip||ang.scoop?20.5:19.6)*dt;
  if(spin>cap*.56){
   const step=softLimit(spin,0,cap,.44*cap);
   rot.slerp(carry,open*(1-step/spin));
  }
 }
 carry.copy(rot);
 f.makeRotationFromQuaternion(rot).setPosition(pivot);
}



// Lay the existing cloth rings over the two bones. Turn each section and
// its normal together through the elbow instead of pulling the cuff out.
const pickupSleeve=`
uniform mat3 pickupArm;
uniform float seatYoke;
vec3 bendRing(vec3 v,vec3 from,vec3 to){
 vec3 k=cross(from,to),c=cross(k,v);
 return v+c+cross(k,c)/max(.025,1.+dot(from,to));
}
vec3 sleevePoint(float t,vec3 axis,vec3 radial,inout vec3 normal){
 vec3 fore=pickupArm[1]-pickupArm[0],upper=pickupArm[2]-pickupArm[1];
 vec3 a=normalize(fore),b=normalize(upper);
 // Sweep the original sections along a circular elbow fillet. Turning
 // the rings faster than the centre line folds the plaid back through
 // itself. The tangent points lie on the two bones, with more room
 // between them as the elbow closes. Leave the wrist and shoulder fixed.
 float u=2.*t-1.;
 float along=u*length(u<0.?fore:upper);
 vec3 centre=pickupArm[1]+(u<0.?fore:upper)*u;
 vec3 tangent=u<0.?a:b;
 float halfCos=sqrt(max(.001,.5+.5*dot(a,b)));
 float span=min(.205,0.081*sqrt(max(0.,1.-halfCos*halfCos))/halfCos);
 if(abs(along)<span){
  float y=.5+.5*along/span,x=1.-y;
  centre=pickupArm[1]+span*(b*y*y-a*x*x)/(x*x+2.*x*y*halfCos+y*y);
  tangent=normalize(a*x*(x*halfCos+y)+b*y*(y*halfCos+x));
 }
 radial=bendRing(bendRing(radial,axis,a),a,tangent);
 normal=bendRing(bendRing(normal,axis,a),a,tangent);
 // The last rings extend past the shoulder in the source mesh.
 // Roll this excess fabric into a rounded shoulder cap. A straight
 // extension pokes above the dash when the trailing elbow drops.
 if(t>1.&&seatYoke<.5){
  float angle=min(1.,(t-1.)*(.56/.15))*1.57079633;
  float taper=max(0.,cos(angle)),rise=sin(angle);
  normal=normalize(normal*taper+b*rise);
  return pickupArm[2]+radial*taper+b*(.043*rise);
 }
 // A seated figure wears the continuous outer garment. Tuck the
 // matching wrist insert inside its cuff, including on a prop grip.
 if(seatYoke>.5){
  bool tee=handStyle==2.||handStyle==4.;
  float start=tee?.806:(handShape.w+.052)/.56;
  radial*=1.-.97*smoothstep(start,start+(tee?.129:.083),t);
 }
 return centre+radial;
}`;
// V62 placed the first 60 mm of the sleeve directly over the cuff.
// Ease into the extension between cuff and shoulder. This pins the
// original middle ring to the elbow (.15 -> .28) and the end to .56.
// Keep the cuff, elbow and shoulder seam pinned when the arm folds.
// The shoulder cap uses the remaining .15 in the source parameter.
const sleeveCut=`
float sleeveDistance(float z){
 return z+.26*smoothstep(.06,.24,z)+.15*smoothstep(.255,.30,z);
}
`;
// In the receiving hand the thumb opposes the index just outside the
// rim. The shader, paper and moving stick use this same contact frame.
const stemAt=new T.Vector3(.023,.048,-.031)
const stemAxis=new T.Vector3(1,.28,-.22).normalize()
const stemPad=new T.Vector3(0,.74,.67)
stemPad.addScaledVector(stemAxis,-stemPad.dot(stemAxis)).normalize()
// Keep skinning out of the dashboard, seat, glass and wheel draws. These
// meshes have just four packed attributes. The separate material also
// avoids reserving registers for every morph target on a mobile GPU.
// The wheel still takes its model matrix from the very same steering pose.
const packedCabin=`in vec4 position;in vec4 aN;in vec2 aU;in vec4 aC;uniform float sc,us;
uniform mat4 uCab;out vec3 vN,vC,vP,vL;out vec2 vU;out float vAo,vDorsal;flat out float vG;flat out int vM,vK;
`
const cabinPoint=` vP=c.xyz;vL=p;vec3 nn=mat3(modelMatrix)*n;vN=mat3(uCab)*nn;vC=pow(aC.rgb,vec3(2.2));
`
const trimVS=VCOM+packedCabin+`uniform float mk,milk;uniform vec4 tea;uniform vec2 windowKey;
void main(){
 vec3 p=position.xyz*sc,n=aN.xyz;
 vK=mk==0.?int(aN.w*127.+.5):0;
 // Only the removable milk-tea insert uses these packed pearl
 // vertices. Keep the printed wall, holder and straw opening rigid.
 if(milk>.5&&gl_VertexID>=26808&&gl_VertexID<30897){
   vec3 local=p-vec3(-.364,-.232,-.555);
   float phi=tea.z*.71-tea.w*.34;
   float roll=phi*(.63+local.y*4.);
   mat2 orbit=mat2(cos(roll),sin(roll),-sin(roll),cos(roll));
   p.xz+=orbit*local.xz-local.xz;
   p.y+=dot(tea.zw,local.xz)*smoothstep(.003,.058,local.y)*.8;
   n.xz=orbit*n.xz;
 }
 // Only the moving vertices of the driver's switch in the stock door.
 // All other surfaces, including the passenger controls, keep their rest pose.
 if(windowKey.y!=0.){
  int start=int(windowKey.x);
  if(start==7633&&gl_VertexID>=start&&gl_VertexID<7907){
   vec2 hub=vec2(-.470,-.330);
   float a=windowKey.y;
   mat2 turn=mat2(cos(a),sin(a),-sin(a),cos(a));
   p.yz=hub+turn*(p.yz-hub);
   n.yz=turn*n.yz;
  }else if(start!=7633&&gl_VertexID>=start&&gl_VertexID<start+96){
   p.y-=windowKey.y;
  }
 }
 vec4 c=modelMatrix*vec4(p,1.);
 if(mk<0.){
   vec3 fixedPoint=modelMatrix[3].xyz+p;
   c.xyz=mix(c.xyz,fixedPoint,-aN.w);
   n=mix(n,transpose(mat3(modelMatrix))*n,-aN.w);
 }
${cabinPoint} if(milk>.5&&gl_VertexID>=25865&&gl_VertexID<26480){
  float surface=.091+dot(tea.xy,p.xz+vec2(.364,.555))*.80;
  vC*=1.+.41*smoothstep(surface-.007,surface+.001,p.y+.232);
 }
 int q=int(aC.a*255.+.5);vDorsal=0.;vG=float(q>>4)/15.;vM=q&15;if(vM==15){vM=1;vK=1;}vU=aU*us;vAo=position.w/255.;place((uCab*c).xyz);}`;

// Share one paper axis and pad centre between the rigid prop, the
// contact patch builder and the final finger collision pass.
const smokeDir=new T.Vector3(1,.35,-.68).normalize();
const contactMM=new T.Vector3(29,16,-30);
const armVS=VCOM+sleeveCut+handFit+fingerSpace+relief+seatFingers+thumbGLSL+fingerJoints+packedCabin+`uniform float mk;uniform vec2 m2;
uniform float hiddenHand,twist,tapAsh;uniform vec4 fingers;uniform vec3 uFlex;
uniform mat4 rimInv;
uniform vec3 wrist;uniform float pickupBlend,transferCurl,softCatch;
${pickupSleeve}
uniform float radius,releaseGrip,relaxed,rocker;
uniform float thumb,pinch,candy,foil;in vec4 aPinch;in vec3 aPinchN;in vec4 aP2;in vec4 aN2;in vec4 aP3;in vec4 aN3;
void main(){float padLight=0.,back=aN3.x;vec2 skinAt=aP3.yz*sc*1000.;vK=mk==0.?int(aN.w*127.+.5):0;vec3 p=position.xyz*sc,n=aN.xyz;if(mk>.5){
  // The spread pose separates the digits along local Y, even where the
  // fingertips overlap in the curled pose. Blend across the webbing.
  vec3 spread=aP3.xyz*sc;
  float y=spread.y;
  float flex=mix(fingers.w,fingers.z,smoothstep(-.045,-.037,y));
  flex=mix(flex,fingers.y,smoothstep(-.024,-.010,y));
  flex=mix(flex,fingers.x,smoothstep(.006,.019,y));
  float thumbArea=smoothstep(-.063,-.030,spread.z);
  float isThumb=smoothstep(.036,.047,y)*thumbArea;
  flex=mix(flex,thumb,isThumb);
  float weight=1.-smoothstep(-.025,.028,spread.z);
  // Spread at the knuckles and taper each digit toward the tip.
  float index= smoothstep(.008,.017,y);
  float outer=1.-smoothstep(-.025,-.010,y);
  float little=1.-smoothstep(-.045,-.038,y);
  float fan=index-outer-little;
  float openHand=mix(flex*weight*(1.-m2.x),1.,m2.y);
  float uncurl=.58+.13*little+.07*index-.12*isThumb;
  // On the short wheel-to-wheel transfer the fingertips clear the
  // leather but stay loosely curved. Long reaches for props still open.
  // When an empty hand leaves the lips it still has a relaxed
  // curl. The finger pads themselves define the pinch and the rim.
  float loose=softCatch*(1.-pinch)*smoothstep(.06,.16,wheelAt.w);
  float cupHook=max((1.-m2.x)*transferCurl*smoothstep(.011,.055,wheelAt.w),loose*.84);
  uncurl*=1.-cupHook*(.59+.05*little-.052*index);
  fan*=1.-cupHook;
  // Little and ring fingers catch first. The thumb closes last.
  // The last joints follow the knuckles as the grip opens.
  float distal=1.-smoothstep(-.075,-.025,spread.z);
  // Open thumb, index, middle, ring and little finger in succession.
  // In reverse the outer fingers take the load before the thumb locks.
  float lag=.15-.068*index+.077*outer+.08*little-.078*isThumb+.071*distal;
  float unfold=smoothstep(lag,lag+.62,releaseGrip);
  openHand=mix(openHand,uncurl*weight*mix(1.,.22+.56*isThumb,pinch),unfold);
  float tapping=uFlex.z*smoothstep(.010,.015,y)*(1.-smoothstep(.036,.041,y));
  openHand=mix(openHand,.59*weight,tapping);
  // Release the knob progressively, thumb first and outer fingers last.
  if(m2.x>.05)openHand=mix(openHand,smoothstep(.03+lag*.48,.85+lag*.28,m2.y),m2.x);
  // The index straightens first on its way to the window rocker.
  // Keep the remaining fingers curved together, especially the little
  // finger. The pinch pose already has its own guide for the outer pair.
  // Negative rocker reaches out to the lever. Positive rocker then
  // bends the index down onto a button.
  float selectPad=smoothstep(.009,.016,y)*(1.-smoothstep(.036,.043,y));
  openHand=mix(openHand,(.28+.65*selectPad)*weight,abs(rocker));
  // The same once more for the three joints of the finger as a whole.
  vec3 late=vec3(lag-.071*distal)+vec3(0.,.0355,.071);
  vec3 opened=vec3(mix(flex*(1.-m2.x),1.,m2.y));
  opened=mix(opened,vec3(uncurl*mix(1.,.22,pinch)),smoothstep(late,late+.62,vec3(releaseGrip)));
  opened=mix(opened,vec3(.59),tapping);
  if(m2.x>.05)opened=mix(opened,smoothstep(.03+late*.48,.85+late*.28,vec3(m2.y)),m2.x);
  opened=mix(opened,vec3(.28+.65*selectPad),abs(rocker));
  openDigits(spread,aN3.xyz,p,n,aP2.xyz*sc,aN2.xyz,opened,openHand,(1.-unfold)*(1.-m2.y),m2,p,n);
  // Centre the closed palm on the leather and oppose the thumb across the rim.
  float onRim=(1.-m2.x)*(1.-m2.y);
  p+=vec3(${GRIP_OFFSET.join(",")})*onRim;
  // The thumb turns up along the rim in its own joints (thumb.js) and
  // keeps the shape it has in the open hand.
  float onThumb=dot(spread-thumbC,thumbD),beside=dot(spread-thumbC,thumbN);
  float member=smoothstep(-.062,-.034,onThumb)*smoothstep(-.027,-.010,beside+.25*min(0.,onThumb+.024));
  float oppose=member*(1.-smoothstep(.70,1.,m2.x))*(1.-candy);
  if(oppose>0.){
   vec3 up=spread,un=aN3.xyz;
   // It lets go of the rim by moving away with the hand, not by folding
   // into the palm while the leather is still lying there.
   turnThumb(up,un,onThumb,smoothstep(.05,.70,releaseGrip)*smoothstep(.016,.056,wheelAt.w),m2);
   p=mix(p,up,oppose);
   n=normalize(mix(n,un,oppose));
  }
  thumbSkin(spread,aN3.xyz,onThumb,skinAt,back);
  padLight=oppose*onRim*(1.-releaseGrip);
  float finger=1.-max(isThumb,oppose);
  p.z-=.014*finger*weight*onRim;
  float split=1.-smoothstep(-.044,-.005,spread.z);
  p.y+=fan*(.0021+.0024*unfold)*split*finger*(1.-pinch)*(1.-abs(rocker));
  p.y-=spread.y*.11*abs(rocker)*split*finger;
  if(rocker>0.){
   // Fold at the knuckle, not at the wrist. Rotate the nail and pad
   // together. The manual lever takes the longer reach of a straight finger.
   float nod=-.56*rocker*selectPad*smoothstep(-.007,.025,-spread.z);
   mat2 curl=mat2(cos(nod),sin(nod),-sin(nod),cos(nod));
   const vec2 at=vec2(.024,-.005);
   p.xz=at+curl*(p.xz-at);
   n.xz=curl*n.xz;
  }
  // On a hand uFlex.z lifts just the index. Pivot out from the rim,
  // then fan toward the thumb. The existing rim projection handles contact.
  if(tapping>0.){
   float lift=tapping*(1.-smoothstep(-.036,.003,spread.z));
   vec3 hinge=vec3(.025,.028,.018);
   vec3 d=p-hinge;
   float a=.315*lift,b=.43*lift;
   mat2 raise=mat2(cos(a),sin(a),-sin(a),cos(a));
   mat2 fanOut=mat2(cos(b),sin(b),-sin(b),cos(b));
   d.xz=raise*d.xz;
   d.yz=fanOut*d.yz;
   n.xz=raise*n.xz;
   n.yz=fanOut*n.yz;
   p=hinge+d;
  }
  if(tapAsh!=0.){
   // A short swing about the thumb base. Keep the smoking pinch fixed.
   // Flex the end pad to the near end of the filter, not past it.
   float a=.565*tapAsh*isThumb*(1.-smoothstep(-.009,.027,spread.z));
   mat2 turn=mat2(cos(a),sin(a),-sin(a),cos(a));
   float b=-.266*a;
   mat2 arc=mat2(cos(b),sin(b),-sin(b),cos(b));
   vec3 hinge=vec3(.035,.011,.013);
   vec3 d=p-hinge;
   d.xz=turn*d.xz;d.yz=arc*d.yz;
   n.xz=turn*n.xz;n.yz=arc*n.yz;
   p=hinge+d;
  }
  p*=1.095;
  // Let the free fingertips tuck toward the palm once clear of the rim.
  // Couple ring and little fingers at the web. Keep a hook around
  // the leather. Once airborne, only the terminal joints tuck in.
  float together=pinch*outer*smoothstep(-.008,.036,-spread.z);
  float tuck=together*smoothstep(.32,.91,releaseGrip);
  p.y+=together*mix(.0046,.0082,little)+.003*tuck;
  p.z+=tuck*.006*smoothstep(.027,.063-.017*little,-spread.z);
  if(pinch>0.&&aPinch.w>0.){
   p=mix(p,aPinch.xyz,aPinch.w*pinch);
   n=normalize(mix(n,aPinchN,aPinch.w*pinch));
  }
  if(candy>0.){
   float forefinger=smoothstep(.009,.018,y)*aPinch.w;
   // The mound below the thumb rolls with the distal pad. Blend
   // diagonally across the web, along its crease in the open pose.
   float thenar=smoothstep(.024,.048,y-.35*(spread.x-.022));
   float opposition=thenar*smoothstep(-.047,-.028,spread.z)*
     (1.-smoothstep(-.011,.048,spread.z));
   float pinchWeight=max(forefinger,opposition)*candy;
   if(pinchWeight>0.){
    vec3 along=vec3(${stemAxis.toArray()});
    vec3 centre=vec3(${stemAt.toArray()});
    vec3 up=vec3(${stemPad.toArray()});
    float blend=opposition/max(.00001,opposition+forefinger);
    vec3 tip=mix(aPinch.xyz+vec3(.007,.01175,.00275),spread+vec3(.014,0.,-.005),blend);
    vec3 normal=mix(aPinchN,aN3.xyz,blend);
    vec3 at=blend>.5?up:-up;
    // Before opening, span the round wrapper. Close to the stick
    // diameter only when taking the bare candy from the lips.
    tip+=at*foil;
    vec3 d=tip-centre;
    float gap=dot(d,at);
    float offset=dot(d,cross(along,up));
    float depth=dot(d,along);
    float fit=(1.-smoothstep(.001,.008,abs(offset)))*(1.-smoothstep(.004,.016,abs(depth)));
    float padR=.00165+foil;
    float delta=padR+13.*min(.000036,offset*offset)-gap;
    tip+=at*max(0.,delta)*fit;
    if(foil>0.){
     vec3 ball=tip-centre;
     float r=max(.001,length(ball));
     tip+=ball*(max(0.,padR-r)/r);
    }
    normal=mix(normal,-at,fit*.67*(1.-smoothstep(0.,.002,gap-padR)));
    p=mix(p,tip,pinchWeight);
    n=normalize(mix(n,normal,pinchWeight));
   }
  }
  // Read anatomical coordinates from the spread pose, not the bent
  // silhouette. Narrow across the metacarpals, never along a phalanx.
  float digit=smoothstep(-.009,.016,-spread.z);
  float along=clamp(-spread.z/(little>.5?.055:outer>.5?.075:index>.5?.085:.092),0.,1.);
  float fixedPad=max(pinch,candy)*max(isThumb,aPinch.w);
  float profile=(1.-fixedPad)*(1.-smoothstep(.046,.088,spread.z));
  // With fingers curled around a lever, hand width changes which part
  // of the knob each pad touches. Keep the contact diameter of the
  // grip while retaining each driver's finger thickness and contour.
  float knobWrap=m2.x*(1.-smoothstep(0.,.85,m2.y));
  float fingerArc=p.y-.029*clamp(p.y/.017,-1.,1.);
  p.y+=(handShape.x-1.)*mix(spread.y,fingerArc,knobWrap)*profile;
  float contour=contourSkin(skinAt,smoothstep(.02,.68,back),uFlex.y);
  p+=n*(skinOffset(along,digit,isThumb)+contour*(1.+.17*handShape.y))*profile;
  // Taper the buried wrist cap inside the cuff, including the shift pose.
  vec3 delta=p-wrist;
  float cuff=smoothstep(-.025,.009,delta.z);
  // Snow's knit comes all the way to the heel of the palm. Keep the
  // narrow fingers, but let the hand fill the ribbing as it turns.
  if(handStyle==3.)delta.xy*=1.+.115*smoothstep(-.046,-.011,delta.z);
  float cap=handStyle==3. ? .024 : .021;
  delta.xy*=mix(1.,min(1.,cap/max(.001,length(delta.xy))),cuff);
  delta.z=min(delta.z,.011);
  p=wrist+delta;
 }
 if(uFlex.x>0.){
   // Wrist rotation winds the knit at the cuff and dissipates towards
   // the elbow. Rotate the normal with the cloth, never the bone.
   float a=twist*(1.-smoothstep(.018,.147,p.z));
   mat2 roll=mat2(cos(a),sin(a),-sin(a),cos(a));
   p.xy=roll*p.xy;
   n.xy=roll*n.xy;
   float muscle=smoothstep(.04,.11,p.z)*(1.-smoothstep(.11,.165,p.z));
   float foreDist=sleeveDistance(p.z);
   float fabric=1.-bareArm(foreDist);
   // The baked ribbing and dark seam are fabric only. Continue the
   // bare forearm under the hand cap with a rounded wrist section.
   float bare=1.-fabric;
   float r=.036+.010*smoothstep(.014,.176,foreDist);
   vec2 contour=p.xy/max(length(p.xy),.00001)*r*vec2(1.,.92);
   p.xy=mix(p.xy,contour,bare);
   n=mix(n,normalize(vec3(p.xy,-.065*r)),bare);
   p.z-=.0074*bare*(1.-smoothstep(-.004,.007,p.z));
   // Towards the shoulder the rings of the cloth lie close together and
   // would fold over one another right under his chin: let them run smooth.
   float top=smoothstep(.185,.232,p.z);
   p.xy=mix(p.xy,p.xy/max(length(p.xy),.00001)*(.0515+.0010*sin(p.z*95.+p.x*30.)),top);
   n=normalize(mix(n,vec3(p.xy,0.)/max(length(p.xy),.00001),top));
   p.xy*=armWidth(foreDist)*(1.+muscle*uFlex.x*.049);
   float fold=sin(p.z*162.+p.x*42.+uFlex.x*3.+a*2.4)+.52*sin(p.z*242.+p.y*53.);
   // Ease the cloth across the hinge. Closely spaced rings and a
   // full ripple on the compressed side can make a dark zigzag.
   float joint=1.-smoothstep(.005,.048,abs(p.z-.15));
   p.xy*=1.+fabric*smoothstep(.008,.052,p.z)*(1.-.85*top)*(1.-.77*joint)*(.035+.052*uFlex.x)*fold;
   float flutter=.0047*sin(uFlex.z*23.+p.z*52.)+.0018*sin(uFlex.z*41.-p.z*74.);
   p.y+=fabric*uFlex.y*flutter*(1.-smoothstep(.04,.18,p.z))*smoothstep(0.,.026,p.z);
 }else if(mk>.5){
   p.x+=.0013*uFlex.y*smoothstep(.025,.072,p.z);
 }
 vec4 c=modelMatrix*vec4(p,1.);
 // The hand drives the cuff. The elbow and shoulder define the other
 // two rings in every driving pose, including a shift or full lock.
 if(uFlex.x>0.){
   mat3 frame=mat3(modelMatrix);
   vec3 normal=normalize(frame*n);
   vec3 section=frame*vec3(p.xy,0.)*(1.-.025*pickupBlend*smoothstep(.04,.22,p.z));
   float seam=sleeveDistance(p.z);
   c.xyz=sleevePoint(seam/.56,normalize(frame[2]),section,normal);
   // With the elbow folded, the upper arm can cross the wrist plane.
   // Tailor only the rings that belong to the cuff in the rest mesh.
   if(seam<.115){
    if(handShape.w>0.)fitWrist(c.xyz,normal,pickupArm[0],normalize(pickupArm[1]-pickupArm[0]),false);
    seatBracelet(c.xyz,pickupArm);
   }
   n=transpose(frame)*normal/vec3(dot(frame[0],frame[0]),dot(frame[1],frame[1]),dot(frame[2],frame[2]));
 }
 if(mk>.5){
   float wristDepth=p.z-wrist.z;
   if(handShape.w>0.&&wristDepth>-.055){
    // Measure both sides of the palm in its own cross-section. Using
    // distance down the forearm here cut a notch into the little-finger
    // side when the wrist bent over the wheel.
    mat3 frame=mat3(modelMatrix);
    vec3 normal=frame*n,axis=normalize(frame[2]);
    vec3 fore=normalize(pickupArm[1]-pickupArm[0]);
    fitWrist(c.xyz,normal,pickupArm[0],axis,true);
    float t=clamp(1.+wristDepth/.055,0.,1.);
    vec3 tangent=normalize(mix(axis,fore,t*t*(3.-2.*t)));
    vec3 radial=c.xyz-pickupArm[0]-axis*wristDepth;
    c.xyz=pickupArm[0]+wristDepth*mix(axis,fore,t*t)+bendRing(radial,axis,tangent);
    n=transpose(frame)*bendRing(normal,axis,tangent);
   }
   // Nearest point on the tilted rim centreline. Keep the skin outside
   // the 14–16 mm leather cross section, including during the handoff.
   vec3 w=(rimInv*c).xyz;
   vec3 centre=vec3(w.xy*(radius/max(.001,length(w.xy))),0.);
   float hold=(1.-m2.x)*(1.-m2.y)*(1.-releaseGrip);
   float leather=mix(.0175,.0161,seatYoke);
   vec3 fitted=guidePads(w,n,mat3(rimInv*modelMatrix),aP3.yz*sc,1.-releaseGrip,pinch,candy,seatYoke,transferCurl,m2.y*(1.-m2.x),leather);
   c.xyz+=transpose(mat3(rimInv))*(fitted-w);
   w=fitted;
   if(pinch>.98&&aP3.z*sc<-.010){
    // The ring finger should not overtake the middle finger on
    // the turn back. Keep the paper intact through the web.
    mat3 hand=mat3(rimInv*modelMatrix);
    vec3 filterAxis=vec3(${smokeDir.toArray()});
    vec3 delta=transpose(hand)*(w-wheelAt.xyz)-vec3(${contactMM.clone().multiplyScalar(.001).toArray()});
    float along=dot(delta,filterAxis);
    vec3 across=delta-filterAxis*along;
    float gap=length(across);
    float paper=smoothstep(-.018,-.012,along)*(1.-smoothstep(.080,.086,along))*smoothstep(.98,1.,pinch);
    vec3 shiftPad=hand*(across*(paper*max(0.,.00413-gap)/max(.000001,gap)));
    w+=shiftPad;
    c.xyz+=transpose(mat3(rimInv))*shiftPad;
   }
   float hoop=radius-.004*seatYoke;
   centre=vec3(w.xy*(hoop/max(.001,length(w.xy))),0.);
   vec3 d=w-centre;
   float dist=length(d);
   // Spread the pressure across a small patch instead of letting
   // the pad meet the rim at a single vertex. Never bury the skin.
   float press=hold*uFlex.y*(1.-smoothstep(leather,leather+.0045,dist));
   if(press>0.&&dist>leather){
     vec3 dir=d/dist;
     c.xyz-=transpose(mat3(rimInv))*dir*((dist-leather)*press*.87);
     vec3 outward=transpose(mat3(rimInv*modelMatrix))*dir;
     n=normalize(mix(n,-outward,.45*press));
   }
   if(dist<leather){
     vec3 dir=dist<.0001?vec3(0.,0.,1.):d/dist;
     c.xyz+=transpose(mat3(rimInv))*(dir*leather-d);
   }
 }
 if(hiddenHand>.5){gl_Position=vec4(2.,2.,2.,1.);return;}
${cabinPoint} int q=int(aC.a*255.+.5);vDorsal=mk>.5?back:0.;vG=float(q>>4)/15.;vM=q&15;if(vM==15){vM=1;vK=1;}vU=mk>.5?skinAt*.001:aU*us;vAo=uFlex.x>0.?1.:mix(position.w/255.,.92,padLight);place((uCab*c).xyz);}`;
// Both the wheel and prop grips use the same albedo and cabin lighting.
const skinBase='vec3('+gripBase.join(',')+')';
const cabinSurface=FCOM+`uniform vec3 uFlex,handTone,armTone;
uniform float handStyle;uniform mat4 modelMatrix;uniform samplerCube uEnv;uniform sampler2D uFace,uMir;uniform mat3 uInv;uniform vec3 uSunL,uB0,uB1,uT0,uT1,uRoad,uPaint;uniform vec4 uK;/* sun on road, sky open, lamp glow, brake glow */ uniform float uMip;uniform vec4 uTrk,uTrk2;uniform sampler2D uLMs,uLMa,uLM2;
vec2 luv(vec3 g){float s=uTrk.w+g.x*uTrk2.x+g.z*uTrk2.y,d=uTrk2.z-g.x*uTrk2.y+g.z*uTrk2.x;float r=floor(s/512.);return vec2((s-r*512.)/512.,(r*113.+56.5+clamp(d,-13.8,13.8)*4.)*uTk.w);}
uniform highp sampler2DArray uTrim;uniform vec3 uPat[2],uStitch,uGlow;uniform float uHoodC;
float box1(float x,float a,float b,float e){return smoothstep(a-e,a+e,x)*(1.-smoothstep(b-e,b+e,x));}
// where does the sun get in? follow the ray back through the windscreen, the side windows and out
// e: how soft the edge of the light is. The sun: sharp. A shell that has opened is a lamp hundreds of metres wide: soft
float gateOf(vec3 P,vec3 L,float e){float g=0.;{vec3 e1=uT0-uB0,e2=uB1-uB0;vec3 n=normalize(cross(e1,e2));float d=dot(L,n);if(abs(d)>.02){float t=dot(uB0-P,n)/d;if(t>.0){vec3 q=P+L*t;float v=(q.y-uB0.y)/(uB1.y-uB0.y);float x0=mix(uB0.x,uB1.x,v)+.03,x1=mix(uT0.x,uT1.x,v)-.03;g=max(g,box1(v,.05,.93,.012+e*2.4)*box1(q.x,x0,x1,.008+e));}}}
 for(int i=0;i<2;i++){float X=i==0?-.545:1.085;if(abs(L.x)>.02){float t=(X-P.x)/L.x;if(t>0.){vec3 q=P+L*t;float zf=mix(-1.045,-.63,sat((q.y+.18)/.41));g=max(g,box1(q.y,-.150,.180,.008+e)*box1(q.z,zf+.05,.34,.012+e));}}}return g;}
float gate(vec3 P){return gateOf(P,uSunL,0.);}
uniform mat4 rimInv;uniform float radius;uniform vec4 uSpk,uLpP[3],uLpC[3];uniform vec3 uArmL[4];
// How much of a light in the direction L (seen from the cabin) reaches P past the steering wheel and the two arms that hold it. e: how wide the light is
float pastArm(vec3 P,vec3 L,vec3 A,vec3 B,float r0,float r1,float e){vec3 u=B-A,w=P-A;float b=dot(L,u),c=dot(u,u),d=dot(L,w),f=dot(u,w),D=max(c-b*b,1e-5);float t=(b*f-c*d)/D,s=clamp((f+t*b)/c,0.,1.);t=dot(A+u*s-P,L);if(t<.03)return 1.;float r=mix(r0,r1,s);return smoothstep(r-.004,r+.004+t*e,length(P+L*t-A-u*s));}
float pastRim(vec3 P,vec3 L,float e){if(radius<.1)return 1.;vec3 o=(rimInv*vec4(P,1.)).xyz,d=mat3(rimInv)*L;float k=1.;if(abs(d.z)>.04){float t=-o.z/d.z;if(t>.014){vec2 q=o.xy+d.xy*t;float l=length(q),w=.0035+t*e,on=smoothstep(.014,.040,t);float c=(1.-smoothstep(.0135,.0135+w,abs(l-radius)));c=max(c,1.-smoothstep(.046,.046+w,l));
   if(l<radius)for(int i=0;i<4;i++){if(uSpk[i]<-90.)break;vec2 v=vec2(cos(uSpk[i]),sin(uSpk[i]));float al=dot(q,v);if(al>0.)c=max(c,1.-smoothstep(.013,.013+w,abs(q.x*v.y-q.y*v.x)));}
   k=1.-c*on;}}return k;}
vec3 fwIn=vec3(0.);
vec3 env(vec3 r,float l){vec3 c=textureLod(uEnv,r,l*uMip).rgb;float m=max(c.r,max(c.g,c.b));return c*(min(m,mix(8.,3.,uNight))/max(m,.001));}
`;
const cabinLight=` if(inside>.5)fwOn=0.;vec3 g0=vW-uTrk.xyz;vec4 K=uK;K.x*=texture(uLMs,luv(g0-uSunDir*(max(g0.y,0.)/max(uSunDir.y,.12)))).r;K.y*=mix(.35,1.,texture(uLMa,luv(g0)).r);vec3 ll=texture(uLM2,luv(g0)).rgb;ll=ll*ll*lampK(uTrk.w+g0.x*uTrk2.x+g0.z*uTrk2.y);
 vec3 L=uSunDir;float sun=inside>.5?gate(vP):1.;
 if(sun>.01&&inside>.5){sun*=pastRim(vP,uSunL,.010);if(vM!=3&&vM!=5&&uArmL[0].z<0.)sun*=pastArm(vP,uSunL,uArmL[0],uArmL[1],.031,.045,.010)*pastArm(vP,uSunL,uArmL[2],uArmL[3],.031,.045,.010);}
 // Project a soft canopy pattern through the windshield only in partial shade.
 K.x=mix(K.x,dap(K.x,vW,vZ),.68);
 float canopy=4.*sat(K.x)*(1.-sat(K.x));
 K.x*=1.+canopy*(vns((vW.xz-uSunDir.xz*g0.y)*3.2)-.5)*.83;
 float nl=dot(N,L);float open=inside>.5?mix(.16,.62,sat(vP.z*-1.1-.25))*mix(1.,.5,sat(N.y*-1.)):1.;
 vec3 am=shI(N)*K.y*open*ao;vec3 c=a*am;float nv=abs(dot(N,V));vec3 Rr=reflect(-V,N);float fr=pow(max(1.-nv,0.),5.);
 if(nl>0.){vec3 H=normalize(L+V);float al=ro*ro;float s=min(ggx(sat(dot(N,H)),al)*vis(nl,nv+.02,al),6.);c+=uSunCol*K.x*sun*nl*(a/PI+sp*s);}
 // New Year's Eve: whatever bursts out there is a lamp, and its colour comes in through the glass and wanders over the trim as the next one opens
 if(uFwK>0.&&inside>.5){for(int i=0;i<3;i++){vec3 F=uFwP[i].xyz-vW;float d2=dot(F,F);F*=inversesqrt(d2);vec3 k=max(uFwC[i].rgb,vec3(0.));k=mix(vec3(dot(k,vec3(.30,.52,.24))),k,.86)*(3.3e5/(d2+2.2e5));float n=dot(N,F),w=gateOf(vP,uInv*F,.055);
   float s=n>0.?min(ggx(sat(dot(N,normalize(F+V))),max(ro*ro,.05))*vis(n,nv+.02,max(ro*ro,.05)),5.):0.;
   /* and what the roof lining, the seats and the other door throw back */fwIn+=k*(w*sat(n*.86+.14)*8.+.62*(.35+.65*ao)*(.65+.35*sat(vP.z*-1.1+.3)));c+=k*w*s*n*sp*6.;}
  c+=a*fwIn*mix(.45,1.,ao);}
 // a little light always comes back off the road and the opposite trim
 c+=a*uSunCol*K.x*.020*ao*(inside>.5?1.:0.)*(1.+.5*N.y);
 vec3 er=env(Rr,ro);c+=er*(sp+(max(vec3(1.-ro),sp)-sp)*fr)*(inside>.5?.20*ao*(vM==1?2.4:1.):1.);if(vM==4)c+=env(Rr,0.)*(.05+.92*fr);
 if(inside>.5){
   float glint=pow(sat(dot(Rr,normalize(vec3(.15,.96,.25)))),9.);
   c+=ll*(.045+.24*glint)*sp*ao;
   c+=a*ll*.3*sat(localN.y+.35);
 }
 c+=a*(uRoad+ll*1.6)*(.35+.65*sat(N.y*.7+.3))*(inside>.5?.55:1.6)*ao;
 // instrument light at night
 if(inside>.5){vec3 d=vec3(0.,-.20,-.60)-vP;float q=1./(1.+dot(d,d)*26.);c+=a*uGlow*uK.z*q*.55*ao;c+=a*vec3(1.,.05,.03)*uK.w*.02;}
 if(inside>.5 && vM!=6 && vM!=9){
   float rim=pow(1.-sat(nv),2.);
   vec3 skyFill=vec3(.53,.60,.71)*mix(1.,.35,uNight)*mix(1.,.58,uEve);
   c+=skyFill*ao*(a*(.25+.45*sat(N.y)) + rim*(vM==1?.23:.043));
   // Broad windscreen highlight, with the lower trim falling into shade.
   vec3 reflected=uInv*Rr;
   float window=1.-smoothstep(.02,.30,abs(reflected.y-.24));
   float matte=trimK>=0.?trimK:vM==1?.136:(vM==2?.048:(vM==0?.026:.006));
   // Light through the windscreen falls off inside the footwell.
   float aperture=smoothstep(-.53,-.07,vP.y)*(.42+.58*sat(K.y));
   float facing=sat((uInv*N).y*.65+.35);
   c+=skyFill*window*matte*(.24+.76*rim)*ao*aperture;
   c+=skyFill*a*aperture*facing*ao*(.20+.62*K.x*sun);
   // Soft warm bounce from the instrument binnacle on nearby trim.
   vec3 gauge=vP-vec3(0.,-.19,-.63);
   c+=uGlow*vec3(1.,.72,.6)*uNight*ao*(a+.032)*(.15+.85*rim)/(1.+38.*dot(gauge,gauge));
   // Shade undersides of the instrument hood and vent slats, retaining
   // the separate emissive gauge layer and the reflected window above.
   float up=(uInv*N).y;
   float returnShade=smoothstep(-.76,.24,up);
   float hardTrim=(vM==0||vM==1||vM==2||vM==14)?1.:0.;
   c*=mix(1.,mix(.58,1.06,returnShade),hardTrim);
   c*=mix(.43,1.10,smoothstep(-.47,-.12,vP.y))*mix(.34,1.,ao);
   // By day the eye is set for the road: what hangs over the windscreen and stands beside it is nearly a silhouette, and what the sun does reach is all the brighter for it
   {float day=1.-max(uNight,uEve*.6),up=smoothstep(.10,.34,vP.y),lit_=sat(K.x*sun*max(nl,0.)*1.6);c*=mix(mix(.86,.44,up),mix(mix(.84,.50,up),1.16,lit_),day);}
   c+=a*(uGlow*.12+vec3(.03,.045,.075))*uNight*ao*sat(-vP.z)*smoothstep(.12,-.25,vP.y);
 }
 // The lamps we drive past: each comes in through its own part of the glass, runs over the dash, the wheel and the arms, and is gone
 if(uLpP[0].w>0.&&inside>.5){for(int i=0;i<3;i++){if(uLpC[i].w<=0.)continue;vec3 F=uLpP[i].xyz-vW;float d2=dot(F,F);F*=inversesqrt(d2);vec3 lf=uInv*F;float w=gateOf(vP,lf,.018),n=dot(N,F);vec3 k=uLpC[i].rgb/(d2+1.5);
   if(w>.01)w*=pastRim(vP,lf,.035);
   float s=n>0.?min(ggx(sat(dot(N,normalize(F+V))),max(ro*ro,.04))*vis(n,nv+.02,max(ro*ro,.04)),5.):0.;
   c+=k*(a*(w*sat(n*.90+.10)*1.05+.022*(.4+.6*ao)*(.65+.35*sat(vP.z*-1.1+.3)))+w*s*n*sp*2.2);}}
 if(fuzz>0.)c+=a*fuzz*pow(1.-sat(nv),2.5)*(shI(N)*K.y*open*ao*1.6+uSunCol*K.x*sun*.10);
`
const cabinOutput=` c+=em;if(inside<.5){c+=beams(vW,N,V,a,.5);c=fogC(c,vW);}oC=vec4(min(max(c,0.),vec3(40.)),-1./vZ);}`;
const cabinLighting=cabinLight+`
 // Carry the ink wash from palm to bare wrist on both the rigged
 // hands and the prop grips. Keep the woven cuff a separate material.
 if(vM==5||vM==3){
   // The skin rolls over the wrist and compresses at the rim. A bent
   // shading normal alone can turn perpendicular on a front-facing patch.
   // Ink only true silhouettes so that a false seam cannot cross the palm.
   vec3 face=cross(dFdx(vW),dFdy(vW));
   float facing=abs(dot(face,V))*inversesqrt(max(dot(face,face),1e-24));
   float width=.166+min(.18,fwidth(nv));
   float edge=(1.-smoothstep(.025,width+(vM==5?.094:0.),nv))*(1.-smoothstep(.09,width+.24,facing));
   float plane=dot(N,normalize(vec3(.06,.82,-.22)+.42*L));
   float shade=smoothstep(-.14,-.035,plane);
   float lit=smoothstep(.50,.60,plane);
   // A warm bounce on the finger pads keeps the folds distinct even
   // when the fingertips face the floor. Follow tunnels and nightfall.
   float daylight=mix(.18,.53,sat(K.y))+.12*sat(K.x*sun);
   float fill=daylight*mix(1.,.33,uNight)*(.58+.42*ao);
   vec3 wash=vec3(.68,.47,.43)+shade*vec3(.54,.77,.79)+lit*vec3(.32,.42,.50);
   float skin=vM==5?1.:1.-smoothstep(.73,.90,ro);
   if(handStyle>=1.&&handStyle<=6.){
     // The walk-up cast's colour, shadow and edge ink, including props.
     // Leave some reflected light from the gauges, sun and road.
     float key=plane+(.15+.03*skin)*N.y;
     vec3 shadeInk=mix(mix(vec3(.66,.57,.53),vec3(.70,.49,.39),skin),
       vec3(1.,.98,.95+.01*skin),smoothstep(-.13-.08*skin,.20+.014*skin,key));
     vec3 paint=a*shadeInk*fill*(1.65+.22*lit);
     c=.81*paint+.19*c+.065*max(c-paint,vec3(0.));
   }else{
     vec3 diffuse=a*wash*fill;
     c=mix(c,diffuse,.23+.37*skin)+.14*max(c-diffuse,vec3(0.));
     c+=a*skin*fill*vec3(.22,.24,.25);
   }
   c*=mix(vec3(1.),vec3(.20,.145,.17),edge)*mix(1.,.50,uNight);
   c+=a*fwIn*.62*(1.-.8*edge);
 }
`+cabinOutput;
// One opaque batch. Use the cabin's own light probes, road bounce and
// signed depth, so the watch can be occluded by the hand and the wheel.
function watchMetal(cab){
 return new T.RawShaderMaterial({glslVersion:T.GLSL3,side:T.DoubleSide,
  uniforms:{...cab.U,...cab.hands,uClock:{value:new T.Vector3()},uChain:{value:0}},
  vertexShader:VCOM+`
   in vec3 position,normal;
   in float finish,part;
   uniform vec3 uClock;uniform float uChain;
   uniform mat4 uCab;
   out vec3 vN,vP,vL;
   flat out int kind;
   void main(){
    vec3 p=position,n=normal;
    if(part>3.5)p.x+=uChain*(part-4.);
    else if(part>.5){
     float a=uClock[int(part)-1];
     mat2 turn=mat2(cos(a),sin(a),-sin(a),cos(a));
     p.xy=turn*p.xy;n.xy=turn*n.xy;
    }
    vP=(modelMatrix*vec4(p,1.)).xyz;
    vN=mat3(uCab*modelMatrix)*n;
    vL=p;
    kind=int(finish+.5);
    place((uCab*vec4(vP,1.)).xyz);
   }`,
  fragmentShader:cabinSurface+`
   uniform mat4 uCab;
   in vec3 vN,vP,vL;
   flat in int kind;
   void main(){
    vec3 V=normalize(cameraPosition-vW),N=normalize(vN);
    if(dot(N,V)<0.)N=-N;
    vec3 localN=uInv*N;
    bool gold=handStyle==8.;
    // A field watch with a charcoal case for Shu, stainless for Lu.
    bool field=handStyle==5.;
    vec3 metal=gold?vec3(.84,.46,.13):field?vec3(.104,.092,.076):vec3(.59,.63,.68);
    vec3 a=metal*(kind==1?.34:.46),sp=metal,em=vec3(0.);
    int vM=1;
    float ro=kind==1?.16:.33,inside=1.,trimK=field?.051:.27,fuzz=0.,ao=.91;
    if(kind==2){
     // A dark radially brushed dial under a continuous crystal reflection.
     float shine=.5+.5*cos(2.*atan(vL.y,vL.x)+2.1);
     a=(gold?vec3(.085,.037,.013):field?vec3(.023,.026,.017):vec3(.008,.027,.045))*(.55+1.2*shine);
     sp=vec3(.055);ro=.13;trimK=.11;
     vec3 crystal=normalize(N+mat3(uCab*modelMatrix)*vec3(vL.xy*3.4,0.));
     vec3 sky=reflect(-V,crystal);
     float glancing=pow(1.-max(0.,dot(V,crystal)),3.);
     em=(.045+.16*glancing)*env(sky,.085)
        +.14*uSunCol*pow(max(0.,dot(sky,uSunDir)),94.)*max(0.,uK.x);
    }
    if(kind==3||kind==5){
     a=vec3(.91,.89,.74);sp=vec3(.06);ro=.45;
     if(kind==5)em=vec3(.14,.42,.32)*(.18+.82*uNight);
    }
    if(kind==4){a=vec3(.91,.096,.018);sp=vec3(.05);}
    if(kind==6){a=vec3(.009);sp=vec3(.05);ro=.55;trimK=.01;}
    if(kind==0||kind==1||kind==7){
     vec3 r=uInv*reflect(-V,N);
     float h=pow(max(0.,1.-abs(r.y+.19)),10.);
     em+=metal*(.032+h*.52+.19*smoothstep(.09,.66,r.y))*(1.-.84*uNight);
     a*=.93+.07*sin(vL.x*17500.);
    }
   `+cabinLighting})
}
// Material IDs 3 and 5 belong to sleeves and hands. All the interior
// finishes (even animated switches and liquid) use the other program.
const cabinStart=`uniform float nearCut;/* what lies closer to the eye than this is not drawn */in vec3 vN,vC,vP,vL;in vec2 vU;in float vAo,vDorsal;flat in float vG;flat in int vM,vK;
void main(){
 if(nearCut>0.&&vZ<nearCut)discard;vec3 N=normalize(vN);vec3 V=normalize(cameraPosition-vW);if(!gl_FrontFacing)N=-N;vec3 a=vC;float g=vG,ao=vAo*vAo*.55+vAo*.45;vec3 em=vec3(0.),sp=vec3(.04);float ro=mix(.85,.12,g);float inside=1.;
 // Cabin-space pebbling stays attached to the dashboard. On the steering
 // rim the grain follows the rotating mesh. Fade before the subpixel limit.
 vec3 localN=uInv*N;
 float trimK=-1.,fuzz=0.;vec3 coat=N;
 float footprint=max(length(dFdx(vL)),length(dFdy(vL)));
 float detail=1.-smoothstep(.0018,.0055,footprint);
`
const armFS=cabinSurface+sleeveCut+handFinish+fingerSpace+skinDetail+cabinStart+`
 if(vM==3){
   float angle=atan(vL.y,vL.x);
   float d=sleeveDistance(vL.z);
   sp=vec3(.014);ro=.91;
   a=sleevePaint(d,angle,sin(angle*30.),${skinBase}*handTone,sp,ro);
   if(d>=handShape.w){
    float ridge=sin(vL.z*162.+vL.x*42.+uFlex.x*3.);
    float inked=step(.5,handStyle)*(1.-step(6.5,handStyle));
    a*=1.+mix(.28,.085,inked)*ridge*smoothstep(.006,.05,vL.z);
    float weave=sin((vL.x+vL.y)*1250.)*sin((vL.x-vL.y+vL.z)*1120.);
    a*=mix(.90,1.,inked)+(1.-.74*inked)*(.18*detail*weave+.25*(vns(vL.zy*85.)-.5));
   }
 }
 else if(vM==5){float q=vns(vL.xy*900.)*.5+vns(vL.yz*860.)*.5;float wrist=smoothstep(.038,.100,vL.z);
   a=mix(${skinBase},vec3(.46,.189,.096),wrist*(handShape.w>0.?0.:1.))*(.98+.04*q);
   // Spread-pose coordinates keep the nail beds and folds on flexing fingers.
   vec2 mm=vU*1000.;
   vec4 digit=digitFrame(mm);
   vec2 uv=digit.xy;
   float back=smoothstep(.05,.58,vDorsal);
   float vein=abs(vU.x+.008+.006*sin(vU.y*72.)+.002*sin(vU.y*139.));
   float veinFade=back*smoothstep(-.003,.032,vU.y)*(1.-smoothstep(.048,.086,vU.y));
   a*=1.-vec3(.035,.012,.009)*(1.-smoothstep(.0005,.0024,vein))*veinFade;
   a=mix(a,a*vec3(1.18,1.24,1.19),uFlex.y*exp(-abs(vU.y+.017)*76.));
   // Shallow paired ridges along the back of the hand tighten on load.
   float tendon=min(abs(vU.x-.018+.12*vU.y),abs(vU.x+.013-.14*vU.y));
   float effort=uFlex.y*back*smoothstep(-.012,.022,vU.y);
   a+=effort*(vec3(.053,.031,.018)*exp(-tendon*370.)-
     vec3(.048,.022,.014)*exp(-abs(tendon-.004)*550.));
   a*=1.-effort*veinFade*vec3(.18,.062,.047)*exp(-vein*870.);
   float edge=plateEdge(uv);
   float nail=back*(1.-smoothstep(-.1,.04,edge));
   float u=6.*uv.y-.52*uv.x*uv.x;
   float crease=dome((u-digit.w)*1.16)+.64*dome((u-digit.w*1.96)*1.05)+.36*dome((u-digit.w-2.)*1.52);
   float rim=dome((edge-.068)*10.)*back;
   float joint=dome((u-digit.w)*.13)*back;
   sp=vec3(.025,.018,.014);ro=.67;
   float palm=1.-back;
   float line=abs(mm.y+5.+.18*mm.x+.006*mm.x*mm.x);
   float crease2=abs(mm.y-13.-.06*mm.x+.008*mm.x*mm.x);
   float palmLine=palmFolds(mm,line,crease2)*palm;
   float knuckle=dome((mm.y-digit.z)*.17)*dome(uv.x*.74)*back;
   float ridge=effort*dome(tendon*490.);
   // Blood leaves the high points first under load.
   a=mix(a,a*vec3(1.13,1.22,1.24),knuckle*(.14+.8*uFlex.y));
   a*=1.-detail*(.21*rim+.20*palmLine+.22*crease);
   a+=vec3(.049,.022,.013)*joint*(.4+uFlex.y);
   nailFinish(a,sp,ro,uv,nail,${skinBase});
   a=matchSkin(a*handTone,mm,nail,back,joint,q-.5);
   float digitEnd=1.-smoothstep(digit.z-.5,digit.z+10.,mm.y);
   float side=smoothstep(.74,1.84,abs(uv.x));
   float pad=1.-smoothstep(.2,1.68,abs(uv.x));
   float root=1.-smoothstep(-6.,18.,mm.y-digit.z);
   float groove=side*(.56*root+.44*digitEnd);
   a*=1.-vec3(.40,.54,.59)*groove;
   a*=1.+(.20*knuckle+.11*pad*digitEnd)*back;
   a*=1.-vec3(.19,.28,.30)*palmLine;

   N=skinNormal(N,vW,.001*detail*(nailRelief(uv,back)-.125*crease-.098*palmLine+.17*ridge+.11*knuckle+.021*(q-.5)));
   localN=uInv*N;
   if(handStyle==5.||handStyle==6.)ro+=.08;
 }
`+cabinLighting;
const trimFS=cabinSurface+'uniform sampler2D uPortrait;uniform float uHasDriver,wheelK;\n'+cabinStart+`
 if(vM==0||vM==2){
   bool leather=vM==2;
   // Unroll the curved crown along its rise and run. Adding Y and Z
   // instead would stretch the leather grain where the dash slopes down.
   vec2 dash=vec2(vP.x+.36*vP.z,(vP.y-vP.z)*.78);
   vec2 uv=leather?(vL.xy+vL.z*vec2(.57,.89))*288.:dash*254.;
   vec2 grain=vec2(vns(uv),vns(uv+vec2(16.3,41.8)))-.5;
   vec3 ripple=transpose(uInv)*vec3(grain.x,grain.y,grain.y-grain.x);
   N=normalize(N+detail*(leather?.25:.145)*ripple);
   a*=.92+detail*.38*grain.x;
   ro=clamp(ro+detail*.18*grain.y,leather?.41:.52,leather?.61:.78);
   if(leather){
    float polished=smoothstep(.06,.16,abs(vL.x))*(.7+.3*grain.x);
    ro-=.12*polished;
    a*=1.+.19*polished;
    float st=fract(vU.x);
    float lane=abs(vU.y-.40+.05*(st-.5));
    float thread=(1.-smoothstep(.016,.035,lane))*step(.27,st)*step(st,.73);
    ao*=.65+.35*smoothstep(.01,.067,lane);
    float pores=smoothstep(.58,.91,vns(uv*1.64))*detail;
    float trough=1.-smoothstep(.015,.067,lane);
    a*=1.-.39*pores-.18*trough;
    ro+=.085*pores;
    a=mix(a,vec3(.77,.073,.018)*(.85+.35*grain.x),thread);
   }else{
    float seam=abs(abs(vP.z+.73)-.004);
    float w=max(.0006,fwidth(vP.z));
    float top=sat(localN.y)*step(-.30,vP.y)*sat(.003/w);
    float thread=(1.-smoothstep(.0005,.0012+w,seam))*top;
    float stitch=1.-smoothstep(.24,.48,abs(fract(vP.x*95.)-.5));
    ao*=1.-.62*top*(1.-smoothstep(.001,.006,seam));
    a=mix(a,vec3(.40,.061,.024),thread*stitch);
   }
 }
 else if(vM==1){
   // Hairline finish in part space. Filter each pitch before it aliases.
   vec3 faceN=transpose(mat3(modelMatrix))*localN;
   vec3 axis=abs(faceN.x)<.85?vec3(1,0,0):vec3(0,0,1);
   vec3 groove=normalize(cross(faceN,axis));
   vec3 along=normalize(cross(groove,faceN));
   vec2 uv=vec2(dot(vL,along),dot(vL,groove));
   float pitch=footprint*320.;
   float fine=1.-smoothstep(.35,1.1,pitch);
   float brush=(vns(uv*vec2(7.,420.))-.5)*(1.-smoothstep(.6,1.3,pitch*1.38));
   brush+=(vns(uv*vec2(32.,815.))-.5)*fine;
   if(vK>0)brush=0.;// polished, or satin
   mat3 basis=transpose(uInv)*mat3(modelMatrix);
   N=normalize(N+.10*brush*(basis*groove));
   vec3 T=normalize(basis*along);
   float sheen=dot(reflect(-V,N),T);
   float ribbon=exp(-13.*sheen*sheen);
   sp=(a*1.35+.085)*(1.+.42*brush);
   a*=vK==2?.55:.19;ro=clamp(ro+.21*brush,.16,vK==2?.50:.36);if(vK==2)sp*=.42;
   em+=vec3(.76,.88,1.)*ao*(.10+.90*ribbon)*(.19+.15*brush)
       *mix(1.,.23,uNight)*(.32+min(sp.r,1.))*(vK==2?.35:1.);
 }
 else if(vM==11){
   vec4 mark=texture(uFace,vU);
   float cut=mark.a;
   float brushed=.94+.12*vns(vU*vec2(9.,190.));
   a=mix(a*brushed,vec3(.007),cut);
   ro=mix(.31,.64,cut);sp=mix(vec3(.34),vec3(.015),cut);
   em+=vec3(.46,.44,.41)*brushed*(1.-cut)*mix(1.,.15,uNight);
 }
 else if(vM==8){
   // Figured walnut under clear lacquer. vU runs along the grain, 5 cm to the unit; the gear knob brings no map of its own.
   vec2 q=vK==1?vU*.05:vec2(vL.y,atan(vL.z,vL.x)*.021);
   float wander=vns(q*vec2(6.,24.))*.0130+vns(q*vec2(19.,70.))*.0036;
   float y=q.y+wander,far=1.-smoothstep(.0012,.0040,footprint);
   float rings=.5+.5*sin(y*610.+4.*vns(q*vec2(3.,31.)));
   float streak=vns(vec2(q.x*13.,y*720.)),pore=smoothstep(.70,.97,vns(vec2(q.x*90.,y*1900.)))*far;
   a*=.42+.62*mix(.5,rings,.35+.65*far)*(.7+.6*vns(q*vec2(9.,52.)))+.44*mix(.5,streak,far);
   a.gb*=1.-.16*rings;a*=1.-.42*pore;
   float edge=pow(1.-sat(abs(dot(V,N))),4.);
   em+=env(reflect(-V,N),.22)*(.020+.26*edge)*(.35+.65*ao);ro=.15;sp=vec3(.05);trimK=.075;
 }
 else if(vM==12||vM==13){
   bool grip=vM==13;
   vec2 grainUV=(vL.xy+vL.z*vec2(.4,.74))*850.;
   vec2 grain=vec2(vns(grainUV),vns(grainUV+23.))-.5;
   N=normalize(N+transpose(uInv)*vec3(grain,grain.x-grain.y)*.19*detail);
   float pitch=fract(vU.x);
   float seam=abs(vU.y)-(grip?15.:4.);
   float stitch=abs(seam+(grip?2.8:.34)*(pitch-.5));
   float thread=(1.-smoothstep(.32,.79,stitch))*smoothstep(.04,.21,pitch)*(1.-smoothstep(.81,.96,pitch));
   float trench=1.-smoothstep(.38,1.65,abs(seam));
   a*=1.+.4*grain.x*detail-.58*trench;
   a=mix(a,vec3(.66,.61,.53),thread*detail);
   ro=.48+.13*grain.y*detail;
   sp=vec3(.048);
   float sheen=pow(sat(dot(N,transpose(uInv)*normalize(vec3(-.6,.8,.22)))),5.);
   em+=vec3(.095,.092,.097)*sheen*ao*(1.-.8*uNight);

 }
 else if(vM==14){
   // Trim with a grain of its own: 1 vinyl, 2 leather, 3 punched leather, 4 quilted, 5 carbon, 6 suede, 7 knit, 8 carpet,
   // 9-10 this car's cloths, 11 moulded plastic, 12 thread, 13 lacquer, 14 rubber.
   ro=mix(.92,.14,g);trimK=.026;
   if(vK<=11){
    int L=vK==11?0:vK-1;
    vec3 t=texture(uTrim,vec3(vU,float(L))).rgb;
    vec2 s=(t.rb*2.-1.)*(vK==11?.34:1.);
    vec3 p1=dFdx(vP),p2=dFdy(vP);vec2 q1=dFdx(vU),q2=dFdy(vU);
    vec3 a1=cross(p2,localN),a2=cross(localN,p1);
    vec3 tu=a1*q1.x+a2*q2.x,tv=a1*q1.y+a2*q2.y;
    float iv=inversesqrt(max(max(dot(tu,tu),dot(tv,tv)),1e-24));
    vec3 ln=normalize(localN+(tu*s.x-tv*s.y)*iv);
    N=transpose(uInv)*ln;
    if(vK==11)a*=.86+.28*t.g;
    else if(vK==1){a*=.42+1.16*t.g;ro+=.16*(.5-t.g);trimK=.030;}
    else if(vK<=3){a*=.30+1.40*t.g;ro+=.22*(.5-t.g);trimK=.052;}
    else if(vK==4){a=mix(a,uStitch,t.g*.92);trimK=.050;}
    else if(vK==5){
     // Clear coat over the weave: warp and weft catch the light in turn.
     vec3 w=env(reflect(-V,N),.52);
     em+=w*(.030+.150*t.g*t.g)*(.35+.65*ao);a*=.35+1.3*t.g;N=normalize(coat+.10*(N-coat));ro=.16;sp=vec3(.05);trimK=.085;}
    else{trimK=.004;sp=vec3(.012);ro=.93;
     if(vK>=9)a=mix(a,uPat[vK-9],t.g);else a*=.34+1.32*t.g;
     fuzz=vK==6?1.1:.55;}
   }else if(vK==15||vK==16){
    // Fine non-reflective nap. The older cover has a woven check
    // that fades into the pile at grazing angles.
    vec3 nap=texture(uTrim,vec3(vU,7.)).rgb;
    a*=.51+.96*nap.g;
    if(vK==15){
     vec2 q=(vL.xz+vec2(.018,.013))/.066;
     vec2 r=abs(fract(q)-.5),w=max(fwidth(q),vec2(.012));
     vec2 line=(1.-smoothstep(vec2(.04),.04+w,r))*.09/(.09+w);
     a*=1.+.44*(line.x+line.y);
    }
    sp=vec3(.009);ro=.98;fuzz=.64;trimK=.002;
   }else if(vK==17){
    float s=vU.x*84.;
    float thread=(1.-smoothstep(.05,.18,abs(vU.y-.46)))*(1.-smoothstep(.24,.33,abs(fract(s)-.5)));
    a+=vec3(.15,.103,.071)*thread*(1.-smoothstep(.22,.60,fwidth(s)));
    sp=vec3(.018);ro=.82;fuzz=.31;trimK=.005;
   }else if(vK==12){sp=vec3(.03);ro=.72;trimK=.01;}
   else if(vK==13){sp=vec3(.045);ro=mix(.5,.07,g);trimK=.085;}
   else{sp=vec3(.03);ro=.84;trimK=.012;}
 }
 else if(vM==6&&vK>0){
   vec4 f=texture(uFace,vU);
   if(vK==1){// printed dial behind glass
    a=f.rgb*vC*.9;em=f.rgb*vC*(.085*(1.-uNight)+f.a*uGlow*(.07+1.05*uNight));
    em+=env(reflect(-V,normalize(N+transpose(uInv)*vec3((fract(vU*3.)-.5)*.05,0.))),.12)*(.012+.16*vC.r*pow(1.-sat(abs(dot(V,N))),4.))*(1.-.7*uNight);ro=.55;sp=vec3(.02);}
   else if(vK==2){a=mix(a,f.rgb,f.a);em=f.rgb*f.a*uGlow*uNight*.42;ro=mix(.9,.2,g);sp=vec3(.035);trimK=.02;}
   else{a=vec3(.006);em=f.rgb*mix(1.,.78,uNight)+env(reflect(-V,N),.10)*(.010+.12*pow(1.-sat(abs(dot(V,N))),4.));ro=.3;sp=vec3(.03);}
 }
 else if(vM==6){vec2 u=vec2(vU.x,vU.y*.5);vec3 f=texture(uFace,u).rgb;a=f*.10;em=f*mix(.64,1.12,uNight);
   vec2 dial=fract(vU*vec2(3.,1.))-.5;
   vec3 lensN=normalize(N+transpose(uInv)*vec3(dial*.16,0.));
   em+=env(reflect(-V,lensN),.16)*(.026+.032*dot(dial,dial))*(1.-.84*uNight);
   ro=.22;sp=vec3(.03);}
 else if(vM==9){em=a*mix(.9,.55,uNight);a*=.1;}
 else if(vM==10){a*=1.;}
 if(vM==4){a=uPaint*.7;inside=0.;if(vK==1&&uHoodC>.5){vec2 w=floor(vP.xz*170.);a=vec3(.010+.016*step(1.,mod(w.x+w.y,2.)));}}if(vM==7){vec2 u=vU;float dm=0.;if(u.x>1.5){u.x-=2.;dm=1.;}u.x=1.-u.x;vec3 c=texture(uMir,vec2(u.x,1.-u.y)).rgb;c=min(c,vec3(30.));
  // The portrait has a transparent margin for body movement. Door
  // mirrors use a separate UV range and always sample the road.
  if(uHasDriver>.5&&vU.x<${portraitSpan}){
   vec4 driver=texture(uPortrait,vec2(vU.x/${portraitSpan},1.-vU.y));
   c=c*(1.-driver.a)+driver.rgb;
  }
  oC=vec4(c*.92,-1./vZ);return;}
 // The wheel has to read as a thing with depth. It turns, the light on it does not: the shade below lives in the space of the cabin.
 if(wheelK>.5){
  float rw=length(vL.xy),rim=1.-smoothstep(.017,.022,abs(rw-radius)),deep=smoothstep(-.003,-.052,vL.z)*(1.-rim);
  vec3 Rl=uInv*reflect(-V,N);float fres=pow(1.-sat(abs(dot(V,N))),3.);
  // the windscreen, and the paler sky above it, lie along the top of the round grip
  float glass=smoothstep(-.10,.62,Rl.y)*smoothstep(.75,-.35,Rl.z),top=smoothstep(-.55,.85,localN.y);
  vec3 sky=env(reflect(-V,N),.55);
  if(rim>.5&&(vM==2||vM==0||vM>=12)){
   a=a*mix(.42,1.34,top)+vec3(.010,.0105,.012)*top;ro=min(ro,.52);
   em+=sky*(glass*(.115+.55*fres)+.020*top)*ao;
  }else{
   // spokes and boss lie back towards the dash: the grip keeps the light off them, least in the middle
   float under=exp(-max(radius-.020-rw,0.)*34.);
   ao*=mix(1.,.62,deep)*(1.-.42*under);a*=mix(1.,.74,deep);
   em*=mix(1.,.70,deep)*(1.-.45*under);
   // the shoulders of the pressed plates: bright where they look up, dark where they look down, whichever way the wheel stands
   float sh=localN.y;a*=mix(.40,1.,smoothstep(-.62,.30,sh));em*=mix(.45,1.,smoothstep(-.5,.3,sh));em+=sky*.34*smoothstep(.48,.86,sh)*(vM==1?1.:.45)*ao;
   em+=sky*glass*(vM==1?.34+.8*fres:.05+.35*fres)*ao;
   // the boss is a cushion: it catches the window on its upper half
   if(rw<.050){float dome=dot(normalize(vP-(transpose(mat3(rimInv))*(-rimInv[3].xyz))),vec3(0.,1.,0.));em+=sky*.10*smoothstep(.15,.85,dome)*ao;a*=mix(.72,1.08,smoothstep(-.9,.5,dome));}
  }
 }else if(vP.z<-.18&&abs(vP.x)<.40){
  // and it keeps the light off what is behind it: a soft ring on the hood, the dials and the column, a little lower than the grip itself
  vec3 w=(rimInv*vec4(vP,1.)).xyz;float back=-w.z;
  if(back>.012&&back<.34){vec2 q=w.xy+vec2(-.10,.40)*back;float l=length(q),e=.014+.16*back,k=exp(-back*5.2);
   float ring=1.-smoothstep(.013,.013+e,abs(l-radius)),boss=1.-smoothstep(.050,.050+e*1.3,l);
   float sh=max(ring,boss)*k*mix(1.,.45,uNight);ao*=1.-.66*sh;a*=1.-.52*sh;em*=1.-.30*sh;}
 }
`+cabinLight+cabinOutput;
// One draw for the gaiter, lock rings, stitched grip and silver cap.
// Profiles are (radius, height) in mm. The crown stays centred in the palm.
function makeShifter(mesh,knob){
 const pos=[],norm=[],col=[],uv=[],idx=[];
 function turn(profile,mat,rgb,gloss){
  const base=pos.length/4;
  const section=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),48);
  const {position:p,normal:n}=section.attributes;
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
   pos.push(x*.001+knob.x,knob.y+y*.001,z*.001+knob.z,249);
   norm.push(n.getX(i),n.getY(i),n.getZ(i),0);col.push(...rgb,gloss*16+mat);
   if(mat===11)uv.push(.5+x/33,.5-z/33);
   else uv.push(y/4,x);
  }
  for(const i of section.index.array)idx.push(base+i);
  section.dispose();
 }
 turn([[12,-55],[16,-54],[17,-52],[17,-50],[16,-49],[15,-48],[15,-47],[14,-46],[13,-31],[14,-29],[14,-25]],1,[185,187,194],13);
 turn([[12,-29],[15,-28],[16,-24],[19,-20],[23,-15],[26,-8],[27,-2],[27,4],[26,10],[24,15],[21,19],[18,21],[16,21]],13,[43,41,43],8);
 turn([[18,20],[18.5,21],[18,22],[17,22.5],[16,22],[16,21]],1,[211,211,208],14);
 turn([[16.5,21],[16.5,22],[14,22.6],[9,23.1],[0,23.4]],11,[214,211,202],12);
 // Sew the gaiter to a rounded rectangular bezel. Each row carries its
 // attachment weight in aN.w (-1 fixed to the console, 0 on the collar).
 function ring(rows,metal){
  const base=pos.length/4,steps=80;
  const point=(i,j)=>{
   const [r,h,t]=rows[j],a=i*2*Math.PI/steps;
   const x=Math.sin(a),z=Math.cos(a),sq=Math.pow(x**4+z**4,-.19);
   const wave=Math.sin(5*a+4*t)+.48*Math.sin(8*a-5*t)+.23*Math.cos(13*a+6*t);
   const fold=metal?0:Math.sin(Math.PI*t)*wave;
   const w=(r+10*fold)*(sq+(1-sq)*t);
   return new T.Vector3(knob.x+x*w*.001,knob.y+(h+6*fold)*.001,knob.z+z*w*(1.16-.16*t)*.001);
  };
  for(let j=0;j<rows.length;j++)for(let i=0;i<steps;i++){
   const [,h,t]=rows[j],p=point(i,j);
   const tangent=point(i+1,j).sub(point(i-1,j));
   const up=point(i,Math.min(j+1,rows.length-1)).sub(point(i,Math.max(0,j-1)));
   const N=tangent.cross(up).normalize();
   pos.push(p.x,p.y,p.z,metal?226:180+62*t);
   norm.push(N.x,N.y,N.z,t-1);
   if(metal)col.push(186,188,194,193);
   else col.push(49,48,52,124);
   uv.push(h/4,(p.x-knob.x)*1000);
   if(j){
    const a=base+j*steps+i,b=base+j*steps+(i+1)%steps;
    idx.push(a-steps,b-steps,a,a,b-steps,b);
   }
  }
 }
 ring([[106,-190,0],[106,-148,0],[104,-144,0],[99,-142,0],[89,-142,0],[87,-144,0],[86,-153,0]],true);
 ring([[87,-152,0],[85,-144,.025],[81,-139,.055],[75,-140,.10],[70,-147,.15],
       [65,-146,.2],[60,-136,.26],[54,-124,.34],[48,-117,.42],[43,-113,.5],
       [38,-102,.6],[32,-91,.69],[26,-78,.8],[20,-66,.91],[16,-56,1],[12,-51,1]],false);

 const g=mesh.geometry;
 for(const [name,data,size] of [['position',pos,4],['aN',norm,4],['aU',uv,2]])
  g.setAttribute(name,new T.Float32BufferAttribute(data,size));
 g.setAttribute('aC',new T.Uint8BufferAttribute(col,4,true));
 g.setIndex(idx);
 const U=mesh.material.uniforms;
 U.sc.value=U.us.value=1;U.mk.value=-1;
 if(typeof document==='undefined')return;
 const c=document.createElement('canvas');c.width=c.height=256;
 const ctx=c.getContext('2d');
 ctx.strokeStyle='white';ctx.lineWidth=8;ctx.lineCap='round';
 ctx.beginPath();ctx.moveTo(62,128);ctx.lineTo(194,128);
 for(const x of [62,128,194]){ctx.moveTo(x,95);ctx.lineTo(x,161)}
 ctx.stroke();ctx.font='bold 44px sans-serif';ctx.textAlign='center';
 for(const [i,digit] of [...'13524R'].entries()){
  ctx.fillStyle='white';
  ctx.fillText(digit,62+i%3*66,i<3?81:207);
 }
 // Reuse the dial sampler slot on this mesh only.
 U.uFace={value:new T.CanvasTexture(c)};
 U.uFace.value.anisotropy=4;
}
// The same lever in another car's colours: grip, collar, cap, gaiter, bezel.
function paintShifter(mesh,y){
 const a=mesh.geometry.getAttribute('aC'),z=mesh.userData.base||(mesh.userData.base=a.array.slice());
 for(let i=0;i<a.count;i++){
  const m=z[i*4+3]&15,r=z[i*4],k=m===13?'grip':m===12?'boot':m===11?'cap':r<215&&r>205?'collar':'metal',c=y[k];
  for(let j=0;j<4;j++)a.array[i*4+j]=z[i*4+j];
  if(c){for(let j=0;j<3;j++)a.array[i*4+j]=c[j];if(c.length>3)a.array[i*4+3]=(z[i*4+3]&240)|c[3];}
 }
 a.needsUpdate=true;
}
// One transparent draw for the windscreen and both door windows. Keep the
// opaque scene's signed depth in alpha for motion blur and the mirror.
function cabinGlass(W,uniforms){
 const points=[],normals=[],uv=[],indices=[];
 function pane(a,b,c,d){
  const i=points.length/3;
  const n=new T.Vector3().crossVectors(new T.Vector3(...b).sub(new T.Vector3(...a)),
   new T.Vector3(...d).sub(new T.Vector3(...a))).normalize();
  for(const v of [a,b,c,d]){points.push(...v);normals.push(n.x,n.y,n.z);}
  uv.push(0,0,1,0,1,1,0,1);
  indices.push(i,i+1,i+2,i,i+2,i+3);
 }
 pane(W.B0,W.T0,W.T1,W.B1);
 // Carry each leading edge under the A-pillar, including the upper
 // corner seen obliquely when the driver leans toward the window.
 for(const x of [-.545,1.085])pane([x,-.18,-1.045],[x,-.18,.36],[x,.26,.36],[x,.26,-.5997]);
 const geo=new T.BufferGeometry();
 for(const [key,data,size] of [['position',points,3],['normal',normals,3],['uv',uv,2]])
  geo.setAttribute(key,new T.Float32BufferAttribute(data,size));
 geo.setIndex(indices);
 const mat=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms,side:T.DoubleSide,
  transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,
  blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
  vertexShader:VCOM+`
   uniform mat4 uCab;in vec3 position,normal;in vec2 uv;
   out vec3 n,point;out vec2 st;
   void main(){n=mat3(uCab)*normal;point=position;st=uv;place((uCab*vec4(position,1.)).xyz);}`,
  fragmentShader:FCOM+`
   in vec3 n,point;in vec2 st;uniform float uWindow;uniform mat3 uInv;uniform samplerCube uEnv;uniform float uMip;uniform sampler2D uLMs;uniform vec4 uTrk,uTrk2,uK;
   vec2 luv(vec3 g){float s=uTrk.w+g.x*uTrk2.x+g.z*uTrk2.y,d=uTrk2.z-g.x*uTrk2.y+g.z*uTrk2.x;float r=floor(s/512.);return vec2((s-r*512.)/512.,(r*113.+56.5+clamp(d,-13.8,13.8)*4.)*uTk.w);}
   void main(){
    // The sloping front corner travels with the pane under the A pillar.
    bool driverPane=point.x<-.54&&abs((uInv*n).x)>.8;
    float drop=driverPane?uWindow:0.;
    float top=min(.26,(point.z+1.045)*.988-.18)-.415*drop;
    float lipY=top-point.y;
    float edgeWidth=max(.00055,fwidth(lipY));
    if(drop>0.&&lipY<0.)discard;
    vec3 V=normalize(cameraPosition-vW);
    float side=step(.8,abs((uInv*n).x));
    vec2 bow=(st-.5)*vec2(.18,.064);
    vec3 bend=mix(vec3(bow.x,bow.y,0.),vec3(0.,bow.y,bow.x),side);
    vec3 N=normalize(n+transpose(uInv)*bend);
    float grazing=pow(1.-sat(abs(dot(V,N))),4.);
    vec3 ray=reflect(-V,N);
    vec3 local=uInv*ray;
    // how far this point is from the pillars, the roof and the dash, in metres along the glass
    float v=(point.y+.225)/.46;
    float dx=min(point.x-mix(-.5678,-.4204,v),mix(1.1073,.9658,v)-point.x)*.957;
    float top_=(1.-v)*.786;
    float day=1.-.85*uNight;
    float shoulder=smoothstep(.26,.76,abs(local.x));
    // the world mirrored in the pane: nothing to speak of straight ahead, more at a slant and in the side windows
    vec3 outside=normalize(ray+vec3(0.,.86*(1.-side),0.));
    vec3 sky=min(textureLod(uEnv,outside,.30*uMip).rgb,vec3(1.7));
    vec3 ghost=normalize(outside+.014*(N-outside*dot(N,outside)));
    sky=mix(sky,min(textureLod(uEnv,ghost,.38*uMip).rgb,vec3(1.7)),.35);
    sky=mix(vec3(dot(sky,vec3(.3,.5,.2))),sky,side);// ahead only a colourless breath of it
    // Laminated windshield. Let the shoulders and the side panes reflect
    // passing treetops without veiling the road centre or brightening tunnels.
    float rim=1.-smoothstep(.04,.20,dx);
    float reflected=.017+.031*shoulder*(1.-side)+.062*side+.29*grazing+.018*rim*(1.-side);
    vec3 ink=sky*reflected;
    // the top of the dash lies in the glass as a soft pale veil, brightest where it is nearest
    float front=(1.-side)*(1.-smoothstep(.05,.62,v));
    // Project the reflected cabin ray onto the dash. The rail, vent and
    // instrument hood move across the pane as the driver leans and turns.
    vec2 deck=point.xz+local.xz*((point.y+.246)/max(.08,-local.y));
    float rail=deck.y+.818-.055*deck.x*deck.x;
    float binnacle=exp(-16.*deck.x*deck.x);
    float leather=1.-smoothstep(.008,.028,abs(rail-.16-.087*binnacle));
    float stitch=1.-smoothstep(.001,.007,abs(rail-.13-.083*binnacle));
    float vent=(1.-smoothstep(.020,.038,abs(rail)))*smoothstep(.11,.17,abs(deck.x));
    float sheen=front*day*smoothstep(.02,.22,-local.y);
    ink+=vec3(.53,.65,.73)*sheen*(.048*front+.022*leather+.026*stitch);
    ink+=vec3(.032,.053,.054)*day*(.17+.45*side+.16*rim);
    float edge=(1.-side)*(.21*rim+.29*(1.-smoothstep(.03,.13,top_)));
    ink+=vec3(.042,.089,.085)*day*edge;
    // The two surfaces of the laminate split bright slant reflections.
    float glancing=dot(outside,normalize(vec3(.32,.68,.57)));
    float reflectionBand=smoothstep(.65,.95,glancing);
    ink+=sky*(.034*reflectionBand+.016*shoulder)*day;
    // low sun: hairline wiper marks and dust light up
    float radius=length(point.xy-vec2(.16,-.30));
    float scratch=pow(sat(.5+.5*sin(radius*729.)),10.)*vns(point.xy*93.);
    float light=pow(sat(dot(-V,uSunDir)),6.);
    vec3 bent=refract(-V,N*sign(dot(V,N)),.667);
    float flare=pow(sat(dot(bent,uSunDir)),16.);
    // only where the sun really reaches the car: under the trees and behind the mountain the pane stays clear
    vec3 g0=vW-uTrk.xyz;float lit=uK.x*texture(uLMs,luv(g0-uSunDir*(max(g0.y,0.)/max(uSunDir.y,.12)))).r;lit=.04+.96*lit*lit;
    ink+=min(uSunCol,vec3(3.))*day*lit*(.055*flare+.12*scratch*light*shoulder);
    vec2 film=vec2(point.x+side*point.z,point.y+.415*drop);
    float speck=smoothstep(.83,.98,vns(film*245.));
    ink+=min(uSunCol,vec3(2.))*speck*light*.09*day*lit;
    // a green shade across the head of the screen, then the black enamel edge that breaks up into dots
    float shade=(1.-side)*(1.-smoothstep(.030,.174,top_));
    ink+=vec3(.010,.034,.036)*shade*day;
    float reach=min(dx-.046,top_-.034);float dots=1.-smoothstep(.055,.13,top_);
    vec2 cell=vec2(point.x,point.y*1.709)*vec2(170.,170.);cell.x+=.5*mod(floor(cell.y),2.);
    float dotR=mix(.62,.05,sat(reach/.028));
    float grain=length(fract(cell)-.5);
    float soft=fwidth(cell.y)+.02;
    float enamel=(1.-side)*max(1.-smoothstep(-.001,.0012,reach),dots*(1.-smoothstep(dotR-soft,dotR+soft,grain))*(1.-step(.028,reach)));
    ink=mix(ink,vec3(.0035)+sky*.012,enamel);
    float opacity=max(.064+.039*side+.18*grazing+.44*shade+edge*.37+
       sheen*(.082*vent+.032*leather+.034*front),enamel*.985);
    if(driverPane){
     // A passing treeline is seen twice in the two polished faces.
     // Anchor the tint and the faint beltline reflection to the glass
     // itself. The air above the edge has no coating or ghost image.
     float head=smoothstep(.05,.26,film.y);
     float grazingSide=1.-sat(abs(dot(V,N)));
     vec3 second=normalize(ray+.021*(N-ray*dot(N,ray)));
     vec3 scene=min(textureLod(uEnv,second,.095*uMip).rgb,vec3(1.65));
     ink+=scene*vec3(.038,.057,.065)*(.9+grazingSide);
     ink+=vec3(.003,.016,.018)*day*(1.+.45*head);
     opacity+=.105+.064*head+.041*grazingSide;
     // Dark cut face below a bright bevel. Conserve the profile when
     // the edge is narrower than one pixel on a small phone screen.
     float thin=max(.00135,.76*edgeWidth);
     float hollow=smoothstep(.003,.032,drop);
     float bevel=1.-smoothstep(thin*.17,thin*1.32,lipY);
     float core=hollow*(1.-smoothstep(.005,.005+edgeWidth,lipY));
     vec3 ground=vec3(.018,.065,.066)+scene*vec3(.052,.105,.096);
     vec3 shine=vec3(.38,.61,.58)*day+min(sky*.54,vec3(.67));
     ink=mix(ink,mix(ground,shine,bevel),core);
     opacity=mix(opacity,.88,core);
    }
    oC=vec4(ink,min(.985,opacity));
   }`});
 const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;mesh.renderOrder=20;
 return mesh;
}
// Offline Blender meshes in local grip coordinates. Decode once for all cars.
const grips=new Map();
export function decodeGrips(buffer){
 let offset=0;
 for(const name of ['leaf','lighter','smoker','cup']){
  const [count,n]=new Uint16Array(buffer,offset,2);offset+=4;
  const pos=new Int16Array(buffer,offset,count*3);offset+=count*6;
  const joints=new Int16Array(buffer,offset,count*4);offset+=count*8;
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(Float32Array.from(pos,x=>x/120000),3));
  // Along the digit, volar axis, digit ID, transverse axis.
  const scales=[16000,32000,1,32000];
  geo.setAttribute('joint',new T.Float32BufferAttribute(Float32Array.from(joints,(x,i)=>x/scales[i%4]),4));
  geo.setIndex(new T.BufferAttribute(new Uint16Array(buffer,offset,n),1));offset+=n*2;
  geo.computeVertexNormals();
  if(name==='leaf'||name==='smoker'){
   const delta=Float32Array.from(new Int16Array(buffer,offset,count*3),x=>x/120000);
   offset+=count*6;
   const opened=geo.clone();
   opened.attributes.position.array.forEach((x,i,a)=>a[i]=x+delta[i]);
   opened.computeVertexNormals();
   geo.setAttribute('spread',new T.BufferAttribute(delta,3));
   geo.setAttribute('openNormal',opened.attributes.normal);
   opened.dispose();
  }
  // Two normalized bytes per vertex, one for each end of the flexion.
  geo.setAttribute('cavity',new T.BufferAttribute(new Uint8Array(buffer,offset,count*2),2,true));
  offset+=count*2;
  grips.set(name,geo);
 }
}
export function loadGrips(){return Promise.all([loadHands(),loadProps()]);}
async function loadProps(){
 try{
  const r=await fetch('data/grips77.bin');
  if(r.ok)decodeGrips(await r.arrayBuffer());
 }catch{grips.clear();}
}
function heldHand(cab,kind){
 const rigid=kind==='lighter'||kind==='cup';
 const geo=grips.get(kind);
 const plateAxes=`
     // The striking thumb opposes the other four fingers.
     float back=-J.y,across=J.w;
     ${rigid?'if(J.z>4.5)back=J.y;':kind==='leaf'?`
     if(J.z>4.5){
      // Opposing the index rolls the thumbnail into view.
      float roll=.86+1.62*press;
      vec2 axis=vec2(cos(roll),sin(roll));
      back=dot(J.yw,axis);
      across=dot(J.wy,axis*vec2(1.,-1.));
     }`:''}
     vec2 uv=vec2(across/(.66+.055*step(4.5,J.z)),(.801-J.x)*7.9);
     float dorsal=smoothstep(.39,.69,back);
     float outline=plateEdge(uv);`;
 const material=new T.RawShaderMaterial({glslVersion:T.GLSL3,side:T.DoubleSide,
  uniforms:{...cab.U,...cab.hands,handSide:{value:0},pickupArm:{value:new T.Matrix3()},press:{value:0},radiusFit:{value:0},openness:{value:0},stem:{value:0},digits:{value:new T.Vector4()},opposition:{value:0},warm:{value:0},nutCenter:{value:new T.Vector3()}},
  vertexShader:VCOM+handFit+fingerSpace+`
   uniform mat4 uCab;uniform float press,radiusFit,openness,stem;
   ${pickupSleeve}${kind==='cup'?squeezeCup:''}
   ${rigid?'':'in vec3 spread,openNormal;uniform vec4 digits;uniform float opposition;'}
   in vec3 position,normal;in vec4 joint;in vec2 cavity;
   out vec3 vN,vP,P;out vec4 J;out float shade;
   void main(){
    vec3 p=position,n=normal;
    float flexion=press;
    ${kind==='cup'?`
     // Relax the grip towards the wrist, away from the wall.
     float dist=length(p.xz)-.02925-.092*p.y;
     if(radiusFit>0.){
      float pad=1.-smoothstep(.004,.039,dist);
      float digit=smoothstep(.09,.7,joint.x);
      float gap=radiusFit-.02925-.092*p.y;
      p.xz+=normalize(p.xz+vec2(.00001))*pad*(gap+.014*digit*openness);
     }else p=squeezed(p,press*(1.-smoothstep(.003,.024,dist)));
    `:kind==='lighter'?`
    if(joint.z>4.5){
     // Flex around the thumb's IP joint, following the striker's rim.
     float theta=.23*smoothstep(.51,.76,joint.x)*press;
     mat2 curl=mat2(cos(theta),sin(theta),-sin(theta),cos(theta));
     vec2 ip=vec2(.020,.008);
     p.xy=ip+curl*(p.xy-ip);
     n.xy=curl*n.xy;
     float arc=sin(3.14159*press);
     p+=smoothstep(.24,.75,joint.x)*vec3(.008*press,-.0044*press+.00136*arc,.001*arc);
    }`:`
    // Keep the common palm stationary at each digit's root.
    int id=int(joint.z+.5);
    float tip=id==5?opposition:digits[clamp(id-1,0,3)];
    flexion=mix(press,tip,smoothstep(.13,.43,joint.x));
    p+=flexion*spread;
    ${kind==='leaf'?`
    // Close the pads around a 3.44 mm stem. The betel grip leaves
    // a fruit-sized gap. Keep the palm and digit roots stationary.
    if(stem>0.&&(id==1||id==5)){
     // Slide along the stick so both pads oppose each other near
     // its middle. Let the web at the base of the fingers stay put.
     vec3 rail=normalize(vec3(.84,0.,.54));
     vec3 delta=id==1?vec3(-.004,.00912,-.001)-rail*.0066:
                      vec3(.004,-.00892,0.)+rail*.0060;
     p+=delta*smoothstep(.22,.79,joint.x)*stem;
    }
    // Chord-to-arc correction at mid flexion, in metres, from the
    // fixed-length proximal and distal segments in indexPose.
    if(id==1){
     vec3 arc=smoothstep(.125,.375,joint.x)*vec3(.001,-.00021,-.00001)
             +smoothstep(.625,.93,joint.x)*vec3(.00031,.00003,.00037);
     p+=4.*flexion*(1.-flexion)*arc;
    }`:''}
    n=mix(normal,openNormal,flexion);`}
    // Protect the facing pads at each authored contact. Only the
    // flanks of the fingers and exposed back of the palm change size.
    float digit=smoothstep(.06,.25,joint.x)*step(.5,joint.z);
    float shapeWeight=mix(1.,smoothstep(.18,.87,abs(joint.w)),digit);
    ${kind==='cup'?`
     shapeWeight*=smoothstep(.001,.012,length(p.xz)-max(radiusFit,.02925)-.092*p.y);
    `:kind==='leaf'?`
     shapeWeight*=smoothstep(.025,.046,length(p));
    `:kind==='lighter'?`
     shapeWeight*=smoothstep(.016,.027,length(p.xz));
    `:`
     shapeWeight*=smoothstep(.013,.03,length(vec2(p.y,p.z+.72*p.x)));
    `}
    p+=n*skinOffset(joint.x,digit,step(4.5,joint.z))*shapeWeight;
    J=joint;
    if(joint.z>.5&&joint.x>.21){
     ${plateAxes}
     float plate=.45*(1.-smoothstep(-.34,.10,outline));
     float knuckle=.48*dome((joint.x-.377)*18.)+.32*dome((joint.x-.625)*22.);
     p+=n*.001*dorsal*(plate+knuckle)*shapeWeight;
    }
    P=p;vN=mat3(uCab*modelMatrix)*n;vP=(modelMatrix*vec4(p,1.)).xyz;
    ${kind==='leaf'||kind==='smoker'?`
    if(P.x<-.148){
     // The baked pinch mesh runs down local -X from the wrist.
     float t=(-P.x-.148)/.12;
     vec2 centre=mix(vec2(-.049,.023),vec2(-.082,.054),smoothstep(0.,.85,t));
     mat3 frame=mat3(modelMatrix);
     vec3 radial=frame*vec3(0.,P.yz-centre);
     vec3 normal=frame*n;
     vec3 point=sleevePoint(t,-frame[0],radial*armWidth(.56*t),normal);
     float cuff=smoothstep(.029,.158,t);
     vP=mix(vP,point,cuff);
     if(t*.56<.115)seatBracelet(vP,pickupArm);
     vN=mix(vN,mat3(uCab)*normal,cuff);
    }
    `:kind==='lighter'?`
    // The lighter has a diagonal cuff. Carry it down to the elbow
    // rather than letting the baked stump point through the window.
    vec3 axis=normalize(vec3(.144,-.134,.050));
    vec3 delta=P-vec3(.116,-.117,.038);
    float d=dot(delta,axis);
    if(d>0.){
     mat3 frame=mat3(modelMatrix);
     vec3 radial=frame*(delta-axis*d);
     vec3 normal=frame*n;
     vec3 point=sleevePoint(d/.203,frame*axis,radial*armWidth(.56*d/.203),normal);
     float cuff=smoothstep(.002,.026,d);
     vP=mix(vP,point,cuff);
     vN=mix(vN,mat3(uCab)*normal,cuff);
    }
    `:kind==='cup'?`
    // Project the diagonal cuff rings along their baked centreline.
    // Keep the palm on the cup while the elbow folds towards the seat.
    vec3 axis=normalize(vec3(.134,-.116,.087));
    vec3 delta=P-vec3(.132,-.037,.058);
    float d=dot(delta,axis);
    if(d>0.){
     mat3 frame=mat3(modelMatrix);
     vec3 radial=frame*(delta-axis*d);
     vec3 normal=frame*n;
     vec3 point=sleevePoint(d/.197,frame*axis,radial*armWidth(.56*d/.197),normal);
     float cuff=smoothstep(0.,.029,d);
     vP=mix(vP,point,cuff);
     if(.56*d/.197<.115)seatBracelet(vP,pickupArm);
     vN=mix(vN,mat3(uCab)*normal,cuff);
    }
    `:''}
    shade=mix(cavity.x,cavity.y,flexion);
    place((uCab*vec4(vP,1.)).xyz);
   }`,
  fragmentShader:cabinSurface+handFinish+fingerSpace+skinDetail+`
   in vec3 vN,vP,P;in vec4 J;in float shade;
   uniform vec3 nutCenter;uniform float warm,press;
   float fold(float d,float w){
    float width=w+min(fwidth(d)*.28,w);
    return (1.-smoothstep(.05*width,width,abs(d)))*w/width;
   }
   void main(){
    vec3 skin=${skinBase}*handTone;
    vec3 N=normalize(vN),V=normalize(cameraPosition-vW);
    vec3 localN=uInv*N;
    float front=max(localN.z,0.);
    vec2 mm=P.xy*1000.;
    vec2 skinUV=mm+P.z*vec2(.31,.62)*1000.;
    float grain=vns(skinUV*.93)-.5,blush=vns(skinUV*.092)-.5;
    float pad=smoothstep(.33,.8,J.x)*step(.5,J.z);
    vec3 a=skin*mix(vec3(1.,1.,1.),vec3(1.055,.99,.99),pad);
    a*=1.+.115*grain+.075*blush;
    float nail=0.,crease=0.,reliefMM=0.;
    vec2 plateUV=vec2(0.);
    if(J.z>.5&&J.x>.21){
     ${plateAxes}
     float palm=smoothstep(-.72,.14,-back);
     float u=J.x+.018*J.w*J.w;
     float pip=fold(u-.377,.023)+.58*fold(u-.411,.012);
     float dip=fold(u-.625,.018)+.49*fold(u-.652,.011);
     crease=.36*(.58+.42*palm)*(dip+(J.z>4.5?.48:1.)*pip);
     plateUV=uv;
     nail=dorsal*(1.-smoothstep(-.13,.045,outline));
     reliefMM=nailRelief(uv,dorsal);
     crease+=.31*dorsal*fold(outline-.095,.18);
    }
    ${kind==='cup'?`
    float gap=length(P.xz)-(.02925+.092*P.y);
    a*=.74+.26*smoothstep(0.,.008,gap);`:kind==='lighter'?`
    // Contact with the case and the spark wheel.
    float d=length(P.xz/vec2(.0132,.0081));
    float contact=(1.-smoothstep(1.,1.87,d))*(1.-smoothstep(-.016,-.009,P.y));
    contact+=1.-smoothstep(.005,.014,length(P.xy-vec2(.006,-.002)));
    a*=1.-.49*contact;`:`
    vec2 p=mm+vec2(80.,26.);
    float palm=front*smoothstep(.002,.012,P.z);
    float life=fold(p.x+4.+.030*(p.y-7.)*(p.y-7.),1.35)*smoothstep(-29.,-12.,p.y);
    float head=fold(p.x-13.+.48*p.y+.005*p.y*p.y,1.04);
    float heart=fold(p.x-25.+.24*p.y+.006*p.y*p.y,1.2)*smoothstep(-46.,-17.,p.y);
    float wrist=fold(p.x+49.-.008*p.y*p.y,1.04)+.48*fold(p.x+54.-.006*p.y*p.y,.78);
    crease+=palm*(1.-smoothstep(15.,31.,abs(p.y)))*(.21*life+.24*head+.27*heart+.25*wrist);
    ${kind==='leaf'?`
    float contact=1.-smoothstep(.012,.024,length(P-nutCenter));
    a*=1.-.55*contact;`:`
    float contact=1.-smoothstep(.004,.012,length(vec2(P.y,P.z+.72*P.x)));
    a*=1.-.54*contact*(1.-smoothstep(.0,.32,press));`}
    `}
    a*=1.-vec3(.76,.96,1.)*min(.72,crease);
    a*=1.-vec3(.71,.85,.93)*shade;
    float sleeve=${kind==='cup'?'dot(P-vec3(.132,-.037,.058),normalize(vec3(.134,-.116,.087)))':kind==='lighter'?'dot(P-vec3(.116,-.117,.038),normalize(vec3(.144,-.134,.050)))':'-P.x-.148'};
    int vM=sleeve>0.?3:5;
    vec3 sp=mix(vec3(.025,.018,.014),vec3(.057),nail);
    float ro=vM==3?.91:.67-.34*nail,inside=1.,trimK=-1.,fuzz=0.,ao=.96-.22*shade;
    if(sleeve>0.){
     float dist=sleeve*${kind==='cup'?'(.56/.197)':kind==='lighter'?'(.56/.203)':'(.56/.12)'};
     float angle=${kind==='leaf'||kind==='smoker'?'atan(P.z-.023,P.y+.049)':kind==='cup'?'atan(P.z-.058,P.x-.132)':'atan(P.z,P.x)'};
     a=sleevePaint(dist,angle,sin(angle*30.),skin,sp,ro);
     if(dist>=handShape.w)a*=handStyle>=1.&&handStyle<=6.?.96+.08*vns(P.xy*780.):.83+.32*vns(P.xy*780.);
    }else{
     nailFinish(a,sp,ro,plateUV,nail,skin);
     N=skinNormal(N,vW,.001*(reliefMM-.30*crease+.028*grain));
     localN=uInv*N;
     a=matchSkin(a,skinUV,nail,smoothstep(-.35,.64,-J.y),min(1.,crease*3.),grain);
     if(handStyle==5.||handStyle==6.)ro+=.08;
    }
    vec3 em=vec3(.18,.054,.012)*warm*smoothstep(-.05,.01,P.y);
   `+cabinLighting});
 const hand=new T.Mesh(geo,material);
 hand.matrixAutoUpdate=hand.matrixWorldAutoUpdate=hand.frustumCulled=hand.visible=false;
 hand.renderOrder=-5;cab.g.add(hand);return hand;
}
function lightShoulder(wrist){
 return sm(-.13,.23,wrist.z)*sm(-.35,-.18,wrist.y)*.265;
}
function hold(cab,kind,m,press,heat,o){
 const hand=cab.props[kind]??=heldHand(cab,kind);
 hand.visible=true;cab.set(hand,m);
 const u=hand.material.uniforms;
 u.press.value=press;u.warm.value=heat;u.stem.value=0;
 if(kind!=='lighter'){
  // On closure the little and ring fingers lead. Thumb opposition finishes
  // last. Keep both pinch pads locked to the baked path until the nut clears.
  const free=kind==='smoker'||o.gesture>1.62;
  const d=press*(1-press);
  u.digits.value.set(press+(free?.26*d:0),press,press-.32*d,press-.68*d);
  u.opposition.value=press+(free?.66*d:0);
 }
 if(kind==='lighter'||kind==='smoker'){
  const right=kind==='lighter';
  const wrist=(right?new T.Vector3(.116,-.117,.038):new T.Vector3(-.148,-.049,.023)).applyMatrix4(m);
  // Bend down along the ribs when the lighter rises. A pole out to
  // the side can turn a folded sleeve back across the viewing plane.
  const raise=sm(-.39,-.195,wrist.y);
  // This lens sits behind the shoulders. As the prop approaches
  // those eyes, take the shoulder reference with it. Otherwise a
  // wrist crosses its own shoulder and the elbow plane inverts.
  // The exterior rig already provides its own anatomical anchors.
  const glide=lightShoulder(wrist);
  fitSleeve(u.pickupArm.value,wrist,right?1:-1,0,o.posture,0,0,0,
    mix(-.79,right?-1.18:-.91,raise),glide);
 }
 u.handSide.value=kind==='lighter'||kind==='cup'&&o.road<0||kind==='leaf'&&o.activity==='meal'?1:-1;

}

function handProps(cab){
 const burn={value:0},ashSize={value:0},air={value:0};
 const time={value:0},moving={value:0},draw={value:0},night=cab.U.uNight||{value:0};
 function mesh(geo,frag,smoke=false,paper=false){
  const m=new T.RawShaderMaterial({glslVersion:T.GLSL3,side:T.DoubleSide,
   uniforms:{uCab:cab.U.uCab,age:time,night,moving,draw,burn,ashSize,air,draftTurn:{value:0}},transparent:smoke,depthWrite:!smoke,
   ...(smoke?{blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor}:{}),
   vertexShader:VCOM+`
    uniform mat4 uCab;in vec3 position,normal;in vec2 uv;out vec2 st;out vec3 N;
    uniform float burn,ashSize,age,air,draftTurn;
    void main(){
     st=uv;N=mat3(modelMatrix)*normal;
     vec3 p=position;
     ${paper?'p.x-=max(0.,p.x/.068)*(burn-ashSize);':''}
     vec3 q=(modelMatrix*vec4(p,1.)).xyz;
     ${smoke&&!paper?`
     // The tip stays fixed. The upper filament bends back in the
     // recirculating layer rather than pivoting as a single flat card.
     float h=uv.y;
     float drift=h*h*air;
     q.x+=drift*(.22+.066*draftTurn+.048*sin(9.*h-6.*age));
     q.y-=drift*(.064+.025*cos(6.*h-4.*age));
     q.z-=drift*(.082+.029*sin(8.*h+3.*age));`:''}
     place((uCab*vec4(q,1.)).xyz);
    }`,
   fragmentShader:FCOM+`
    uniform float age,night,moving,draw,burn,ashSize,air;in vec2 st;in vec3 N;
    void main(){vec3 n=normalize(N);
     float light=(.42+.48*max(0.,dot(n,normalize(vec3(.5,.8,.3)))))*(1.-.72*night);
     ${frag}
    }`});
  const q=new T.Mesh(geo,m);q.frustumCulled=q.matrixAutoUpdate=q.matrixWorldAutoUpdate=false;
  q.visible=false;q.renderOrder=smoke?5:-4;cab.g.add(q);return q;
 }
 const stick=mesh(new T.CylinderGeometry(.004,.0043,.092,20,12).rotateZ(-Math.PI/2).translate(.022,0,0),`
   float y=st.y;
   vec3 color=mix(vec3(.71,.32,.097),vec3(.95,.915,.82),step(.26,y));
   if(abs(y-.248)<.009)color=vec3(.51,.24,.027);
   float fleck=vns(st*vec2(56.,110.));
   color*=light*(.91+.17*fleck);
   float edge=.941-.739*ashSize/max(.021,.068-burn+ashSize)+.022*fleck;
   if((moving>.5||age>1.51)&&y>edge-.02)color=vec3(.12+.36*fleck)*light;
   if((moving>.5||age>1.51)&&abs(y-edge)<.023)color=vec3(1.8,.18,.02)*(.5+smoothstep(1.51,1.74,age)*(1.-.76*smoothstep(1.95,2.17,age)));
   // Embers glow through the ash as the draw builds, then fade from
   // the paper edge inward. Preserve the translucent driving view.
   float heat=draw;
   float coal=smoothstep(edge-.026-.043*heat,edge+.009-.037*heat,y)*(1.-smoothstep(edge+.05,edge+.13,y));
   color+=vec3(3.9,.22,.016)*heat*coal*(.54+.64*fleck);
   float alpha=moving>.5?mix(.57+.29*coal*heat,1.,smoothstep(.09,.21,vZ)):1.;
   oC=vec4(color*alpha,alpha);`,true,true);
 // Only the near surface contributes to alpha. Preserve the scene depth
 // encoded in the destination alpha channel by the postprocess pass.
 stick.material.side=T.FrontSide;stick.renderOrder=4;
 const nut=mesh(betelNut(),nutPaint);
 const trail=mesh(new T.PlaneGeometry(1,1,1,14),`
    float h=st.y,t=age*1.8;
    vec2 p=vec2(st.x,h-t*.42);
    float x=st.x-.5+.09*sin(9.*h-t)+.16*(vns(p*6.)-.5);
    float f=exp(-x*x/(.001+h*.032))*(1.-smoothstep(.37,1.,h))*smoothstep(0.,.09,h);
    f*=.22+.66*vns(p*vec2(9.,5.));
    if(moving>.5)f*=.4*(1.-.78*draw)*(1.-smoothstep(.47,.86,h));
    else f*=smoothstep(1.51,1.91,age)*(1.-smoothstep(2.7,2.98,age))*.55;
    oC=vec4(vec3(.68,.72,.77)*f*(1.-.72*night),f);`,true);
 const breath=makeBreath(cab.g,night,cab.U.uCab);
 // Smoke keeps drifting even if the driver delays taking the cigarette back.
 trail.material.uniforms.age={value:0};
 const dust=mesh(flakes(),'oC=vec4(vec3(.52)*light,-1./vZ);');
 const ash=mesh(new T.SphereGeometry(.0024,6,5), 'oC=vec4(vec3(.34)*light,-1./vZ);');
 const body=mesh(new T.CylinderGeometry(.010,.010,.064,24).scale(1.32,1,.81).translate(0,-.046,0),`
   vec3 base=vec3(.51,.021,.009);
   if(st.y<.055)base=vec3(.04);
   float gloss=pow(max(dot(n,normalize(vec3(-.35,.4,.92))),0.),24.);
   oC=vec4(base*light+.31*gloss,-1./vZ);`);
 const cap=mesh(new T.BoxGeometry(.024,.014,.016).translate(0,-.009,0),`
   vec3 color=vec3(.45,.47,.49)*(.85+.22*sin(st.x*18.));
   if(st.y>.57&&st.y<.78&&abs(st.x-.36)<.3&&fract(st.x*9.)<.43)color*=.17;
   oC=vec4(color*light,-1./vZ);`);
 const wheel=mesh(new T.CylinderGeometry(.005,.005,.017,18).rotateX(Math.PI/2),`
   oC=vec4(vec3(.095+.19*step(.5,fract(st.x*22.)))*light,-1./vZ);`);
 const flame=mesh(new T.ConeGeometry(1,2,16),`
   oC=vec4(mix(vec3(.16,.30,1.25),vec3(3.,1.36,.16),smoothstep(.09,.33,st.y)), -1./vZ);`);
 return {time,moving,draw,burn,ashSize,air,stick,nut,trail,breath,ash,dust,body,cap,wheel,flame};
}
// The right thumb rolls the spark wheel. The lighter stays vertical,
// with the jet following the tip after the filter reaches the lips.
function ignite(cab,o,m,el,u){
 const s=o.car?.relight;
 const t=s?.rolling?s.time-DRAW.held:o.gesture;
 u.hiddenHand.value=0;for(const s of [cab.p.slR,cab.p.slL])if(s?.material.uniforms.nearCut)s.material.uniforms.nearCut.value=s===cab.p.slL&&o.habit==='okami'&&!o.road&&o.gesture>.2&&o.gesture<(o.car?.relight?.rolling?1.7:3.1)?.21:0;
 if(!grips.size)return;
 if(!cab.props&&(!Number.isFinite(t)||o.habit!=='okami'))return;
 const {body,cap,wheel,flame}=cab.props??=handProps(cab);
 body.visible=cap.visible=wheel.visible=flame.visible=false;
 if(cab.props.lighter)cab.props.lighter.visible=false;
 // A queued shift has no hand on the lever yet. Lighting already
 // holds that queue until the palm returns, even across a long frame.
 if(o.road||o.habit!=='okami'||!Number.isFinite(t)||t<.19||t>2.62||cab.phase||cab.reach||cab.lean)return;
 const ease=(a,b)=>sm(a,b,t);
 // Leave a little more travel time from the pocket to the rim.
 // On a moving departure, the rim can already be unwinding towards us.
 const off=ease(.23,.69)*(1-ease(2.16,s?.rolling?2.61:2.58));
 const rise=ease(.69,1.19)*(1-ease(1.82,2.16));
 const approach=ease(1.25,1.54)*(1-ease(1.77,1.94));
 const roll=ease(1.13,1.25)*(1-ease(1.76,1.89));

 u.releaseGrip.value=ease(.19,.34)*(1-ease(2.42,2.61));
 const V=(...a)=>new T.Vector3(...a),M=()=>new T.Matrix4();
 // Beside the hip the forearm points forward with the elbow behind him; raised to the cigarette it stands up.
 const z=V(.20,-.16,.96).lerp(V(.52,-.85,.13),rise).normalize(),x=V(.83,.44,-.36);
 x.addScaledVector(z,-x.dot(z)).normalize();
 const y=z.clone().cross(x);
 const rot=M().makeBasis(x,y,z);
 // Strike out to the right, then bring the lit jet under the tip.
 const light=V(.108,-.092,-.146);
 const caseYaw=-.29;
 // Fit the burning core of the tilted nozzle to the end of the paper.
 const nozzle=V(-.007,.021,0).applyAxisAngle(V(0,1,0),caseYaw);
 if(approach>0)light.lerp(cab.tip.clone().sub(nozzle),approach);
 // Out of his trouser pocket and back into it, below the picture: at the height of the lap his sleeve stood in front of the lens.
 const target=pocket(cab.mouth,1).lerp(light,rise);
 const palm=target.clone().sub(V(.005,.036,-.048).applyMatrix4(rot));
 const pos=V().setFromMatrixPosition(m).lerp(palm,off);
 pos.z+=.048*Math.sin(Math.PI*off);
 // On its way to the pocket and back the sleeve passes right under the lens, where it would only be a brown cloud
 cab.p.slR.material.uniforms.nearCut.value=(.31+.6*sm(-.20,-.06,pos.z))*sm(0,.12,off);
 const q=new T.Quaternion().setFromRotationMatrix(m);
 m.makeRotationFromQuaternion(q.slerp(new T.Quaternion().setFromRotationMatrix(rot),off)).setPosition(pos);
 const back=V(...cab.rimWrist).applyMatrix4(m).addScaledVector(z,.275);
 // The elbow drops to his side first and comes back last. Halfway between two poses it would swing up in front of his eyes.
 const tuck=1-(1-off)**3;
 el.r=el.r.map((v,i)=>mix(v,back.getComponent(i),tuck));
 body.visible=cap.visible=wheel.visible=t>.69&&t<2.16;
 // Roll the case upright as the hand comes up. Holding it vertical
 // down at his thigh would fold his wrist back into the cuff.
 const base=M().makeRotationZ(-.08*(1-approach)+.986*(1-sm(0,.86,rise)))
   .multiply(M().makeRotationY(caseYaw)).setPosition(target);
 if(body.visible){
  u.hiddenHand.value=1;
  hold(cab,'lighter',base,roll,roll,o);
 }
 cab.set(body,base);cab.set(cap,base);
 cab.set(wheel,base.clone().multiply(M().makeTranslation(.006,-.002,0)).multiply(M().makeRotationZ(-roll*2)));
 const fire=o.car?.relight?.abort<0?0:ease(1.21,1.25)*(1-ease(1.77,1.82));
 flame.visible=fire>0;
 if(fire)cab.set(flame,base.clone().multiply(M().makeTranslation(-.007,.011,0))
   .multiply(M().makeScale(.004*fire,(.015+.0015*Math.sin(t*104))*fire,.004*fire)));
}

// Millimetres from the pinch point. Fit to the moving finger pads, so
// the nut travels over the skin rather than cutting across the index.
const palmPath=new T.CatmullRomCurve3([
 [-9,-.58,2.56],[-11.34,-2.75,10.09],[-18.83,-6.28,14.66],[-29.98,-10.3,16],
 [-42.16,-14.98,20.17],[-54.2,-19.1,23.02],[-63,-24,26.14]
].map(v=>new T.Vector3(...v).multiplyScalar(.001)),false,'catmullrom');

// Both hands reach down to the outside of the thigh. A wide lens
// looking at the ignition sees much more lap than the usual road view.
// Clear the lower frustum plane by the length of the paper plus the
// fingertips before either empty hand takes the corresponding prop.
function pocket(anchor,side){
 const p=new T.Vector3(side<0?-.205:.225,side<0?-.405:-.454,.052)
 if(anchor?.lower){
  const margin=side<0?.101:.077
  const d=anchor.lower.distanceToPoint(p)+margin
  if(d>0)p.addScaledVector(anchor.lower.normal,-Math.min(d,.195))
 }
 return p
}
// After cupping the flame, turn the empty hand below the driver's
// line of sight. Both grips share a wrist, not just a cigarette tip.
const TURN_HAND=2.405;
const firstDraw=t=>sm(SPARK,1.91,t)*(1-sm(2.32,2.74,t));
function turnWrist(anchor){
 const p=new T.Vector3(-.182,-.292,.137);
 if(anchor.lower){
  const d=anchor.lower.distanceToPoint(p)+.19;
  if(d>0)p.addScaledVector(anchor.lower.normal,-d);
 }
 return p;
}
function smokingPose(t,anchor){
 const ease=(a,b)=>sm(a,b,t);
 const V=(...args)=>new T.Vector3(...args),M=()=>new T.Matrix4();
 const lift=ease(.439,.794);
 const mouth=ease(.69,.96);
 const leave=ease(.98,1.14);
 const guard=ease(1.08,1.32)*(1-ease(1.79,2.06));
 // Anchor the filter to the lower edge of the driver's view from
 // delivery to the catch, independent of the shielding hand.
 const take=1-ease(.487,.728);
 const grip=M().makeRotationZ(.18+.51*(1-mouth)-.86*take)
   .multiply(M().makeRotationX(.27-.19*mouth)).multiply(M().makeRotationY(.51*take));
 const item=grip.clone().multiply(M().makeRotationY(.62+.67*mouth));
 // Both hands use this same frame through the approach, wind shield
 // and recovery. The jet comes from the right during ignition.
 if(anchor.lightAxis&&mouth>0){
  const aim=new T.Quaternion().setFromUnitVectors(V(1,0,0).transformDirection(item),anchor.lightAxis);
  const turn=M().makeRotationFromQuaternion(new T.Quaternion().slerp(aim,mouth));
  item.premultiply(turn);grip.premultiply(turn);
 }
 const down=pocket(anchor,-1);
 const lips=anchor.at.clone();
 const pinch=down.lerp(V(-.078,-.006,-.143),lift)
   .lerp(lips.sub(V(-.024,0,0).applyMatrix4(item)),mouth);
 item.setPosition(pinch);
 const tip=V(.068,0,0).applyMatrix4(item);
 const free=pinch.clone().add(V(-.127,.013,-.055))
   .lerp(tip.clone().add(V(-.041,.007,-.057)),guard);
 // Soften the palm away from the flame in a small arc. The lighter
 // returns to the pocket but this hand still has to collect the filter.
 free.lerp(V(-.168,-.202,-.114),.82*ease(1.80,2.16));
 // First slide the fingers off the filter, then cup them behind the jet.
 const at=pinch.clone().lerp(free,leave);
 at.z+=.036*Math.sin(Math.PI*leave);
 // Turn about the paper itself to preserve contact with both pads.
 if(mouth>0&&anchor.lightAxis){
  grip.premultiply(M().makeRotationAxis(V(1,0,0).transformDirection(item),-.67*mouth));
 }
 const hand=grip.multiply(M().makeRotationY(.20*guard+.13*leave)).setPosition(at);
 if(t>2.02){
  const target=turnWrist(anchor).sub(V(-.148,-.049,.023).applyMatrix4(hand));
  hand.setPosition(at.addScaledVector(target,ease(2.02,TURN_HAND)));
 }
 const spread=ease(1.04,1.29)*(1-ease(2.18,2.46));
 return {hand,item,tip,spread};
}

// Take the cup in the right hand. Keep the left on the rim throughout.
function liftCup(cab,o,m,el,u){
 if(!cab.packet)return;
 const t=-o.road,exit=o.exit||0;
 // m already contains the right hand's return from the lever. Once
 // the gate has seated, blend from that moving wrist, never skip the
 // beginning of a reach. A crossover still needs the other grip.
 const active=t>0&&o.habit==='rusa'&&grips.has('cup')&&!cab.phase&&!cab.lean;
 const pose=new T.Matrix4().setPosition(cupSeat);
 if(!active){
  if(cab.cupRaised)cab.packet.moveCup(pose,0,0);
  cab.cupRaised=false;return;
 }
 cab.cupRaised=true;
 const ease=(a,b)=>sm(a,b,t);
 const height=ease(.41,.94)*(1-ease(1.36,1.78));
 const down=.411*sm(0,.75,height);
 const off=ease(0,.40)*(1-ease(1.79,2.23))*(1-urgentReturn(down,1,exit));
 const lift=height*(1-urgentReturn(0,Math.max(down,.01),exit));
 u.releaseGrip.value=ease(0,.16)*(1-ease(2.08,2.23))*(1-exit);
 const aim=new T.Vector3(.105,-.173,-.227);
 if(cab.lips){
  // The jet is authored in the cup frame. Attach its first millimetre
  // to the moving mouth in the exterior model, including body roll.
  const from=spitPath(0)
    .applyAxisAngle(new T.Vector3(1,0,0),cupTilt)
    .applyAxisAngle(new T.Vector3(0,0,1),.094);
  aim.copy(cab.lips).sub(from);
 }
 const at=cupSeat.clone().lerp(aim,lift);
 at.x+=.039*Math.sin(Math.PI*lift);
 at.y+=.033*Math.sin(Math.PI*lift);
 pose.makeRotationZ(.094*lift).multiply(new T.Matrix4().makeRotationX(cupTilt*lift)).setPosition(at);
 cab.cupLift=lift;
 const grip=ease(.40,.53)*(1-ease(1.64,1.79))*(1-sm(.54*down,Math.max(.01,down),exit))*
   (.74+.14*lift+.12*(o.posture?.brace||0));
 cab.packet.moveCup(pose,t,exit,grip);
 const wr=new T.Vector3(.07,.045,.01).applyMatrix4(pose);
 const hand=new T.Vector3().setFromMatrixPosition(m).lerp(wr,off);
 hand.z+=.055*Math.sin(Math.PI*off);
 const rot=new T.Quaternion().setFromRotationMatrix(m);
 rot.slerp(new T.Quaternion().setFromEuler(new T.Euler(.92,.37,-1.02)),off);
 m.makeRotationFromQuaternion(rot).setPosition(hand);
 el.r=el.r.map((x,i)=>mix(x,[.38,-.47,.08][i],off));
 if(off>=.999){
  cab.props??=handProps(cab);
  u.hiddenHand.value=1;
  hold(cab,'cup',pose,grip,0,o);
  const pads=cab.props.cup.material.uniforms;
  pads.radiusFit.value=pads.openness.value=0;
  const wrist=new T.Vector3(.132,-.037,.058).applyMatrix4(pose);
  fitSleeve(cab.props.cup.material.uniforms.pickupArm.value,wrist,1,0,o.posture);
 }
}

// Measure the filter in hand space. Keep a thin contact patch on both
// pads even as the other three fingers slide, grip or reach for the sill.
const filterAt=contactMM.clone().multiplyScalar(.001).addScaledVector(smokeDir,.012);
function pinchPose(geo,scale){
 const V=(...v)=>new T.Vector3(...v);
 const a=geo.attributes.aP3,pts=[],normals=[],up=V(0,1,0);
 const upY=up.clone(),across=up.addScaledVector(smokeDir,-smokeDir.y).normalize();
 const axis=across.clone().cross(smokeDir).normalize();
 // Use the actual open fingertip surface, including its nail, instead
 // of stretching a ring of vertices across the whole gap to the pad.
 for(let j=0;j<a.count;j++){
  const v=V().fromBufferAttribute(a,j).multiplyScalar(scale*1000);
  const n=V().fromBufferAttribute(geo.attributes.aN3,j);
  const index=v.y>12,sign=index?1:-1;
  const w=sm(-16,-10,v.y)*(1-sm(35.8,40.6,v.y))*(1-sm(-29,-3,v.z));
  const reach=sm(-12,34,-v.z);
  const p=v.clone().add(V(-19,0,21));
  p.x+=reach*(index?10.4:11.3);
  p.z-=reach*1.6;
  p.y+=reach*(index?1.95:4.3);
  // Curl at the distal joint. Longitudinal relief at the base of
  // each finger blends back to the metacarpal in the steering pose.
  const curl=.67*sm(42,78,-v.z);
  p.y+=(index?-4.1:.70)*sm(52,82,-v.z);
  const hub=V(index?27:30,0,-27);
  p.sub(hub).applyAxisAngle(upY,curl).add(hub);
  n.applyAxisAngle(upY,curl);
  const rel=p.clone().sub(contactMM);
  const depth=rel.dot(axis),along=rel.dot(smokeDir);
  const radius=4.17;
  const gap=sign*rel.dot(across);
  const touch=(1-sm(1,12,Math.abs(depth)))*(1-sm(4.8,11,Math.abs(along)));
  if(w>0&&gap<radius+1&&touch>0){
   p.addScaledVector(across,sign*touch*(radius+.024*depth*depth-gap));
   n.lerp(across.clone().multiplyScalar(-sign),touch*.68).normalize();
  }
  pts.push(p.x*.001,p.y*.001,p.z*.001,w);
  normals.push(...n.toArray());
 }
 geo.setAttribute('aPinch',new T.Float32BufferAttribute(pts,4));
 geo.setAttribute('aPinchN',new T.Float32BufferAttribute(normals,3));
}
const stickFrame=new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion()
 .setFromUnitVectors(new T.Vector3(1,0,0),smokeDir)).setPosition(filterAt);
// The filter changes parent only while the two contact frames coincide.
const leftMirror=new T.Matrix4().makeScale(1,-1,1);
const lipLocal=new T.Vector3(-.024,0,0).applyMatrix4(stickFrame).applyMatrix4(leftMirror);
// The view sits behind the driver's eyes, and moves relative to the
// seat under load. Fit the mouth to the lower edge of that exact view.
// Keep the occluded end below the frustum, even when the lens widens.
function mouthContact(cab,eye,posture,lighting=false){
 const {yaw,pitch}=cigaretteTilt(posture);
 const at=new T.Vector3(-.012,-.054,.005);
 const axis=new T.Vector3();
 let lightAxis,lower;
 if(eye?.isPerspectiveCamera){
  const local=cab.U.uCab.value.clone().invert().multiply(eye.matrixWorld);
  if(lighting){
   const upPlane=new T.Vector3(0,1,-1/eye.projectionMatrix.elements[5]).transformDirection(local);
   lower=new T.Plane().setFromNormalAndCoplanarPoint(upPlane,new T.Vector3().setFromMatrixPosition(local));
  }
  const depth=eye.near+.014;
  at.set(-.025,-depth/eye.projectionMatrix.elements[5]-.019,-depth).applyMatrix4(local);
  // At idle with a nearly spent cigarette, keep the ember in frame.
  const up=Math.max(.50-1/eye.projectionMatrix.elements[5],.076+pitch);
  axis.set(-.31+yaw,up,-1).transformDirection(local);
  lightAxis=new T.Vector3(.26+yaw,up+.17,-1).transformDirection(local);
 }else axis.set(-.15+yaw,.18+pitch,-.97).normalize();
 return {at,axis,lightAxis,lower};
}
function gripBasis(axis,arm){
 const side=arm.clone().cross(axis).normalize();
 return new T.Matrix4().makeBasis(axis,side,axis.clone().cross(side));
}
function smokeContact({at,axis}){
 const rotation=new T.Quaternion().setFromRotationMatrix(
  gripBasis(axis,new T.Vector3(-.55,-.83,.2))
  .multiply(gripBasis(smokeDir.clone().applyMatrix4(leftMirror),new T.Vector3(0,0,1)).transpose()));
 const frame=new T.Matrix4().makeRotationFromQuaternion(rotation)
  .setPosition(at.clone().sub(lipLocal.clone().applyQuaternion(rotation)))
  .multiply(leftMirror).multiply(stickFrame);
 return {rotation,frame};
}

// Points in millimetres in cabin space. The contact is at the finger pad,
// not the palm origin. First column for the stock door, second for the
// stripped door, whose short tab sits higher and faces inwards.
const windowPalm={
 tsubame:[[-424.44,-527.35,-325.62],[-420.12,-317.99,-310.19]],
 shihu:  [[-443,-324.02,-243.87],[-423.66,-317.99,-306.11]],
 kitsune:[[-442.11,-324.36,-244.59],[-425.98,-318.1,-304.54]],
 mikado: [[-442.93,-323.69,-241.28],[-420.65,-318.09,-309.53]],
 rusa:   [[-443.48,-322.62,-237.01],[-414.22,-317.95,-313.81]],
 me:     [[-442.93,-324.14,-241.28],[-418.36,-317.9,-311.61]],
 okami:  [[-440.81,-324.86,-296.88],[-421.16,-327.84,-309.94]]
};
function followForearm(m,wrist,bones,strength){
 const fore=new T.Vector3().fromArray(bones.elements,3).sub(wrist).normalize();
 const axis=new T.Vector3().setFromMatrixColumn(m,2).normalize();
 const turn=new T.Quaternion().setFromUnitVectors(axis,fore);
 const ease=new T.Quaternion().slerp(turn,strength);
 const at=new T.Vector3().setFromMatrixPosition(m).sub(wrist).applyQuaternion(ease).add(wrist);
 m.premultiply(new T.Matrix4().makeRotationFromQuaternion(ease)).setPosition(at);
}

function pressWindow(cab,o,l,u,el){
 // Each kit packs the switch at a different vertex offset. Only the
 // soft door has an actuator, and only that material takes the stroke.
 const key=cab.p.soft?.material.uniforms.windowKey.value;
 if(key)key.y=0;
 u.rocker.value=0;
 const h=cab.press;
 if(!h)return;
 const trim=cab.tn?.weight>=2;
 const id=cab.kit?.id;
 const knob=!trim&&id==='tsubame';
 const blackbear=o.habit==='okami';
 const smoke=blackbear&&!o.activity&&!o.road&&!o.car?.relight;
 const pose=windowPalm[knob?'tsubame':blackbear&&!smoke?'me':o.habit]||windowPalm.me;
 const dest=new T.Vector3(...pose[trim?1:0]).multiplyScalar(.001);
 // The exterior cars share a 717 mm door liner. The two high
 // sills taper inward to 687 mm in the distance mesh. Keep the
 // fingers inside it and pass below the ledge on the approach.
 const seated=!!o.posture?.anchors;
 if(seated)dest.x=id==='rusa'?-.278:id==='okami'?-.284:-.306;
 const k=sm(.005,.926,h),arc=Math.sin(Math.PI*k);
 const push=sm(.8,1,h);
 if(knob){
  // The blue coupe has a lever instead of a bank of buttons. Treat it
  // as a sprung one-touch conversion. Rotate only the arm and knob.
  if(o.habit==='me')dest.x-=.0004;
  const angle=(o.car?.response?.seal?1:-1)*.205*push;
  const c=Math.cos(angle)-1,s=Math.sin(angle);
  dest.y+=-.04291*c+.05905*s;
  dest.z+=-.04291*s-.05905*c;
  key?.set(7633,angle);
 }else if(!trim){
  const travel=.0017*push;
  dest.y-=travel;
  key?.set(id==='mikado'?5520:5316,travel);
 }
 const hand=new T.Vector3().setFromMatrixPosition(l);
 // Lower the fingers past the sill before moving the last few
 // centimetres outward. The same arc clears the sill on the way back.
 const reach=seated?sm(.06,.926,h):k;
 const side=mix(hand.x,dest.x,reach);
 hand.lerp(dest,k);
 hand.x=side+(knob?mix(.008,.094,sm(.36,.61,h)):seated?.064:.034)*Math.sin(Math.PI*reach);
 hand.y+=(knob?.012:.055)*arc;
 // The crank is low. Clear the spoke towards the driver before
 // dropping below it, while preserving the measured knob contact.
 // With the filter between two fingers they cannot straighten
 // separately to pass a turning rim. Pull the whole grip clear
 // before lowering it. Reverse the arc on an interrupted tap.
 const pass=smoke?.044*sm(.012,.21,h)*(1-sm(.29,.56,h)):0;
 hand.z+=(knob?.048:.026)*arc+pass;
 // With the filter locked between index and middle, use the outside
 // finger. Otherwise extend just the index and turn the palm down.
 const fall=smoke?new T.Euler(.465,.61,1.49):
  knob?new T.Euler(-.058,.857,2.36):new T.Euler(.43,.781,1.33);
 const q=new T.Quaternion().setFromRotationMatrix(l);
 l.makeRotationFromQuaternion(q.slerp(new T.Quaternion().setFromEuler(fall),k)).setPosition(hand);
 // The hand can unroll freely between the rim and the door. Anchor
 // both ends of the arc and avoid rotating the wrist seam itself.
 const unfold=blackbear&&seated?sm(.037,.254,h):sm(.07,.4,h);
 const free=unfold*(1-sm(.46,.86,h));
 const settle=seated?.144*sm(.43,.85,h):0;
 if(free+settle>0){
  const wr=new T.Vector3(...cab.rimWrist);
  wr.y=-wr.y;
  wr.applyMatrix4(l);
  const sample=cab.switchTrial??=new T.Matrix3();
  fitSleeve(sample,wr,-1,0,o.posture,0,0,0,mix(-.79,-1.85,sm(.15,.89,h)));
  followForearm(l,wr,sample,.61*free+settle);
 }
 u.releaseGrip.value=sm(0,.37,h);
 u.rocker.value=smoke?0:sm(.32,.82,h)*(knob?-1:1);
 el.l=el.l.map((v,i)=>mix(v,[-.29,knob?-.45:-.38,.11][i],k));
}

// The empty hand returns to the filter first. Use the actual driving
// fingers for the entire trip to the wheel so neither wrist nor paper
// changes parent during the catch.
function collectLight(cab,o,m,u){
 const t=o.gesture,anchor=cab.mouth;
 const axis=anchor.lightAxis||new T.Vector3(1,0,0).transformDirection(smokingPose(1.5,anchor).item);
 const contact=smokeContact({at:anchor.at,axis});
 const reach=sm(TURN_HAND,2.59,t),back=sm(2.64,3.16,t);
 const q=contact.rotation.slerp(new T.Quaternion().setFromRotationMatrix(m),sm(.05,.95,back));
 const at=anchor.at.clone().lerp(lipLocal.clone().applyMatrix4(m),back);
 const arc=Math.sin(Math.PI*back);
 at.x-=.041*arc;at.y+=.048*arc;at.z+=.025*arc;
 const palm=at.sub(lipLocal.clone().applyQuaternion(q));
 if(reach<1){
  const wrist=new T.Vector3(...cab.rimWrist).applyMatrix4(leftMirror).applyQuaternion(q);
  palm.lerp(turnWrist(anchor).sub(wrist),1-reach);
 }
 m.makeRotationFromQuaternion(q).setPosition(palm);
 u.pinch.value=sm(2.46,2.625,t);
 u.releaseGrip.value=Math.max(u.releaseGrip.value,1-sm(3.05,3.26,t));
 guideGrip(cab,m,u);
 const frame=back===0?contact.frame:m.clone().multiply(leftMirror).multiply(stickFrame);
 cab.tip=new T.Vector3(.068,0,0).applyMatrix4(frame);
 smokeTrail(cab,o,frame,0);
 cab.props.draw.value=firstDraw(t);
}
// A moving departure has two independent reaches. Grip the unlit
// filter below the dash, deliver it, then leave it at the lips. The
// lighter hand uses exactly the tip we compute here. The other hand
// has already come back down onto the leather by that time.
function deliverLight(cab,o,m,u,s){
 const pickup=sm(0,.39,s.time),t=Math.min(DRAW.held,s.time);
 const fire=s.time-DRAW.held;
 const released=sm(.01,.20,t)*(1-sm(1.58,DRAW.held,t));
 const take=s.time>=.39,held=t>=DRAW.lips,lit=fire>SPARK;
 const up=sm(.39,DRAW.lips,t),back=sm(1.06,1.73,t);
 const wrist=smokeContact(cab.mouth);
 u.pinch.value=sm(.26,.39,t)*(1-sm(1.04,1.44,t));
 if(released>0){
  u.releaseGrip.value=Math.max(u.releaseGrip.value,released);
  const rim=new T.Quaternion().setFromRotationMatrix(m);
  const reach=new T.Quaternion().setFromEuler(new T.Euler(.36,-.32,-.14,'YXZ'));
  const q=rim.clone().slerp(reach,pickup).slerp(wrist.rotation,up).slerp(rim,back);
  const start=lipLocal.clone().applyMatrix4(m);
  const at=start.clone().lerp(pocket(cab.mouth,-1),pickup).lerp(cab.mouth.at,up).lerp(start,back);
  const arc=Math.sin(Math.PI*pickup),rise=Math.sin(Math.PI*up),fall=Math.sin(Math.PI*back);
  at.x-=.034*arc+.027*rise+.066*fall;
  at.z+=.046*arc-.026*rise+.023*fall;
  at.y+=.021*rise+.05*fall;
  m.makeRotationFromQuaternion(q).setPosition(at.sub(lipLocal.clone().applyQuaternion(q)));
 }
 guideGrip(cab,m,u);
 if(!take)return true;
 const frame=held?wrist.frame:m.clone().multiply(leftMirror).multiply(stickFrame);
 cab.tip=new T.Vector3(.068,0,0).applyMatrix4(frame);
 if(lit){
  smokeTrail(cab,o,frame,0);
  cab.props.draw.value=firstDraw(fire);
 }else{
  const p=cab.props;
  p.time.value=p.moving.value=p.draw.value=p.burn.value=p.ashSize.value=p.air.value=0;
  cab.set(p.stick,frame);p.stick.visible=true;
 }
 return true;
}
function cigaretteAtLips(t){
 return t>=DRAW.lips&&t<DRAW.taken;
}
function filterInHand(o,t){
 return !o.boarding&&!o.beforeStart&&o.habit==='okami'&&
  ((!o.car?.relight&&!Number.isFinite(o.gesture))||t>0||o.gesture>=3.01)&&
  !cigaretteAtLips(t);
}
function wheelSmoke(cab,o,m,u,el,stage){
 const s=o.car?.relight;
 if(s?.rolling&&s.time&&o.gesture&&!o.boarding&&grips.has('smoker'))return deliverLight(cab,o,m,u,s);
 const t=stage?stage.left*DRAW.held:o.road||0;
 if(!t&&!stage&&!o.boarding&&!o.beforeStart&&o.habit==='okami'&&
    o.gesture>=TURN_HAND&&o.gesture<3.26&&grips.has('smoker')){
  collectLight(cab,o,m,u);
  return true;
 }
 u.pinch.value=0;
 const held=o.habit==='okami'&&!o.boarding&&!o.beforeStart&&cigaretteAtLips(t);
 if(!held&&!filterInHand(o,t))return;
 // Flare out just before a transfer over the upper rim. Keep the two
 // fingertips and the filter rigidly together through the crossing.
 if(!held&&u.releaseGrip.value>0){
  const mid=Math.abs(cab.phase-Math.round(cab.phase));
  const edge=sm(0,.095,mid)*(1-sm(.13,.35,mid));
  if(edge>0){
   const inv=cab.U.rimInv.value;
   const at=new T.Vector3().setFromMatrixPosition(m);
   const radial=at.clone().applyMatrix4(inv);radial.z=0;
   m.setPosition(at.addScaledVector(radial.transformDirection(inv.clone().invert()),.011*edge));
  }
 }
 const contact=t>0&&t<DRAW.home?smokeContact(cab.mouth):null;
 const back=1-sm(0,1,o.exit||0);
 // Separate the pads only after delivery. Reach with empty fingers and
 // close them on the same point before lifting the filter from the lips.
 // A late catch leaves a shorter delivery. Spend the middle of that
 // arc travelling instead of accelerating the wrist twice.
 const delivery=stage&&t<DRAW.lips;
 const up=delivery?urgentReturn(.285,DRAW.lips,t):sm(.32,DRAW.lips,t);
 // Return along the long, nearly constant-speed part of the reach.
 // Leave time both for the filter to settle and for the fingers to curl.
 // At parking speed the column can make a full stroke during the
 // catch. Bring the empty palm down a fraction earlier, leaving the
 // fingers and the filter on the same clock as the outside driver.
 const parking=o.car?1-sm(5,7,o.car.spd??7):0;
 const stop=1.763-.049*parking;
 const lift=(up*(1-urgentReturn(.974,stop,t))+
             sm(2.97,3.54,t)*(1-sm(DRAW.taken,4.37,t)))*back;
 const release=(sm(.21,.47,t)*(1-sm(1.53,DRAW.held,t))+
                sm(DRAW.wait,3.13,t)*(1-sm(4.19,DRAW.home,t)))*back;
 const free=sm(.974,1.52,t)*(1-sm(3.06,3.61,t));
 u.pinch.value=held?(1-free)*back:1;
 if(release>0){
  u.releaseGrip.value=Math.max(u.releaseGrip.value,release);
  const arc=Math.sin(Math.PI*lift);
  const at=lipLocal.clone().applyMatrix4(m).lerp(cab.mouth.at,lift);
  at.x-=(.033+.035*free)*arc;at.z+=.029*arc;at.y+=.049*arc;
  // Clear the outer edge with the whole hand before pulling towards
  // the face. The filter must stay between the pads on the return too.
  const rollOut=sm(0,.69,release)*(1-sm(.060,.36,lift))*(1-free);
  if(rollOut>0){
   const inv=cab.U.rimInv.value;
   const radial=new T.Vector3().setFromMatrixPosition(m).applyMatrix4(inv);
   radial.z=0;
   at.addScaledVector(radial.transformDirection(inv.clone().invert()),.029*rollOut);
  }
  const q=new T.Quaternion().setFromRotationMatrix(m).slerp(contact.rotation,delivery||held&&t<=DRAW.held?lift:sm(.08,.94,lift));
  m.makeRotationFromQuaternion(q).setPosition(at.sub(lipLocal.clone().applyQuaternion(q)));
  el.l=el.l.map((x,i)=>mix(x,[-.32,-.30,.15][i],lift));
 }
 const phase=o.car?.flick||0;
 const rest=sm(.72,1,cab.lean);
 // A brief cock of the wrist followed by a quicker downstroke.
 // Preload, tap the filter, then let the thumb spring away.
 u.tapAsh.value=rest*thumbTap(phase);
 const snap=(sm(1.59,1.79,phase)-1.65*sm(1.79,1.88,phase)+.65*sm(1.88,2.09,phase))*rest;
 if(snap){
  const pivot=new T.Vector3(...cab.rimWrist);
  const anchor=pivot.clone().applyMatrix4(m);
  m.multiply(new T.Matrix4().makeRotationX(.21*snap));
  m.setPosition(anchor.sub(pivot.transformDirection(m).multiplyScalar(Math.hypot(...cab.rimWrist))));
  u.thumb.value+=.16*Math.abs(snap);
 }
 guideGrip(cab,m,u);
 const frame=held?contact.frame:m.clone().multiply(leftMirror).multiply(stickFrame);
 smokeTrail(cab,o,frame,t);
 if(stage)cab.props.draw.value*=1-sm(.31,rightTake,stage.right);
 if(held)cab.props.draw.value=Math.max(cab.props.draw.value,o.car?.lipDraw||0);
 return true;
}
function smokeTrail(cab,o,frame,t){
 const {stick,time,moving,trail,draw,ash,dust,burn,ashSize,air}=cab.props??=handProps(cab);
 const car=o.car;
 const phase=car?.flick||0;
 const rest=sm(.72,1,cab.lean);
 burn.value=car?.burn||0;ashSize.value=car?.ashLength||0;
 air.value=windowDraft(car?.spd||0,cab.U.uWindow.value);
 trail.material.uniforms.draftTurn.value=car?.response?.draftTurn||0;
 moving.value=1;
 time.value=t||7+(o.driveTime||0);
 trail.material.uniforms.age.value=o.driveTime||0;
 draw.value=sm(1.12,1.84,t)*(1-sm(2.42,3.33,t));
 cab.set(stick,frame);stick.visible=true;
 const tip=new T.Vector3(.068-burn.value+ashSize.value,0,0).applyMatrix4(frame);
 const fall=phase-1.88;
 ash.visible=rest>.75&&fall>=0&&fall<.29;
 dust.visible=ash.visible;
 if(dust.visible){
  cab.set(dust,new T.Matrix4().setPosition(tip));
  scatter(dust,fall,air.value,true);
 }
 if(ash.visible){
  const drift=fall*fall*.5;
  cab.set(ash,new T.Matrix4().makeRotationX(13*fall).scale(new T.Vector3(1.2,1.7,1))
   .setPosition(tip.x-.21*fall-(o.ay||0)*drift,tip.y-.28*fall-9.8*drift,
    tip.z+fall*(.22+air.value*.93)+(o.ax||0)*drift));
 }
 trail.visible=true;
 const curl=.74*air.value;
 const plume=new T.Vector3(-Math.sin(curl)+.49*(o.posture?.sloshX||0),Math.cos(curl),.45*air.value+.38*(o.posture?.sloshZ||0)).normalize();
 const height=.125+.088*air.value;
 const tail=tip.clone().addScaledVector(plume,.5*height);
 cab.set(trail,new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion()
  .setFromUnitVectors(new T.Vector3(0,1,0),plume)).scale(new T.Vector3(.079,height,1)).setPosition(tail));
}

// The roll sits in the pack until the thumb and forefinger have closed.
// Position and aim the hand around that contact, then raise it clear of the
// cup before bringing it across. The same clock drives live and replay.
const boxAngle=new T.Quaternion().setFromEuler(new T.Euler(2.19,.106,-.2,'YZX'));
const pinchPoint=palmPath.getPoint(0);
const inBox=new T.Matrix4().makeRotationFromQuaternion(boxAngle)
 .multiply(new T.Matrix4().makeRotationY(1.18)).setPosition(topRoll);
function takeBetel(cab,o,t,sip,at){
 const ease=(a,b)=>sm(a,b,t),exit=o.exit||0;
 const reach=ease(.23,.57),lift=ease(.69,1.16);
 const release=ease(1.17,1.42);
 const spread=.26*(1-ease(.53,.66))+release*(1-.84*ease(1.72,2.31));
 const turn=.15*ease(.69,.85)*(1-ease(.86,1.13));
 const angle=new T.Quaternion().setFromEuler(new T.Euler(.23-.16*sip,-.045+.035*sip,.22+.18*sip,'ZXY'));
 const rot=boxAngle.clone().slerp(angle,sm(.08,.95,lift));
 rot.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),turn));
 const seat=topRoll.clone().sub(pinchPoint.clone().applyQuaternion(boxAngle));
 const start=new T.Vector3(-.185,-.32,-.115);
 const origin=start.clone().lerp(seat,reach);
 const arc=Math.sin(Math.PI*reach);
 origin.y+=.142*arc;origin.z+=.032*arc;
 origin.lerp(at,lift);
 // Lift vertically over the lip before crossing the cup on the way back.
 origin.y+=.055*Math.sin(Math.PI*lift)+.020*ease(.685,.752)*(1-ease(.752,.88));
 origin.z+=.029*Math.sin(Math.PI*lift);
 const back=urgentReturn(0,.397,exit);
 origin.lerp(start,back);
 const hand=new T.Matrix4().makeRotationFromQuaternion(rot).setPosition(origin)
  .multiply(new T.Matrix4().makeTranslation(.063*release,.024*release,-.02614*release));
 const travel=palmPath.getPoint(release);
 const {nut}=cab.props;
 if(cab.lips){
  const bite=sip*(1-back);
  const roll=travel.clone().applyMatrix4(hand);
  const meet=cab.lips.clone().add(new T.Vector3(0,-.001,-.006));
  hand.setPosition(new T.Vector3().setFromMatrixPosition(hand).addScaledVector(meet.sub(roll),bite));
 }
 nut.visible=t<BETEL.bite;
 cab.set(nut,t<.66?inBox:hand.clone().multiply(new T.Matrix4().setPosition(travel))
  .multiply(new T.Matrix4().makeRotationY(1.18+.27*release)));
 hold(cab,'leaf',hand,spread,0,o);
 const u=cab.props.leaf.material.uniforms;
 const wrist=new T.Vector3(-.148,-.049,.023).applyMatrix4(hand);
 fitSleeve(u.pickupArm.value,wrist,-1,pickupLean(t,exit),o.posture);
 if(nut.visible)u.nutCenter.value.setFromMatrixPosition(nut.matrix).applyMatrix4(hand.clone().invert());
 else u.nutCenter.value.set(0,0,1);
}

function idleLeft(cab,o,l,u,elbow){
 const t=o.gesture,smoking=o.habit==='okami';
 const active=grips.has(smoking?"smoker":"leaf")&&Number.isFinite(t)&&t>0&&t<3.42&&!cab.reach&&!cab.phase&&!cab.lean&&(!cab.pendingShift||o.road>0);
 u.hiddenHand.value=0;
 if(!active&&!cab.props)return;
 const {time,stick,nut,trail,breath,ash}=cab.props??=handProps(cab);
 stick.visible=nut.visible=trail.visible=breath.visible=ash.visible=cab.props.dust.visible=false;
 if(cab.props.leaf)cab.props.leaf.visible=false;
 if(cab.props.smoker)cab.props.smoker.visible=false;
 if(!active||smoking&&(o.road||t>=TURN_HAND||o.car?.relight?.rolling))return;
 const exit=o.exit||0;
 cab.props.burn.value=cab.props.ashSize.value=cab.props.air.value=0;
 cab.props.moving.value=o.road?1:0;
 trail.material.uniforms.age.value=t;
 time.value=t;
 const V=(...args)=>new T.Vector3(...args),M=()=>new T.Matrix4();
 const ease=(a,b)=>sm(a,b,t);
 const pickup=smoking?.41:.23,drop=2.62;
 const home=ease(drop,3.15);
 const away=(1-urgentReturn(.397,1,exit))*ease(.04,pickup)*(1-home);
 const rise=(1-urgentReturn(0,.397,exit))*ease(.52,.97)*(1-ease(1.87,2.63));
 const sip=(1-urgentReturn(0,.397,exit))*ease(1.20,1.58)*(1-ease(1.69,2.10));
 const open=(1-exit)*ease(0,.19)*(1-ease(2.94,3.25));

 u.releaseGrip.value=open;
 // Lower the hand below the dash to pick up and put away the item.
 // The thumb stays above the wrist, with a small roll into the pinch.
 const z=V(-.52-.16*sip,-.84+.21*sip,.16+.19*rise).normalize();
 const x=smoking?V(.83,-.50,-.41):V(-.84,.42,-.44-.25*sip);x.addScaledVector(z,-x.dot(z)).normalize();
 const y=z.clone().cross(x);
 const rot=M().makeBasis(x,y,z);
 const contact=smoking?V(.027,-.012,-.076):V(.012,-.043,-.054);
 const at=smoking?(t<1.3?pocket(cab.mouth,-1):V(-.185,-.29-.044*ease(2.58,2.79),-.15)):
   V(-.185+.129*rise+.037*sip,-.293+.306*rise-.089*sip,-.173+.038*rise+.072*sip);
 if(o.road&&!smoking){
  at.x-=.046*rise*(1-sip);at.y-=.042*rise*(1-sip);at.z-=.02*rise;
 }
 const palm=at.clone().sub(contact.clone().applyMatrix4(rot));
 const pos=V().setFromMatrixPosition(l).lerp(palm,away);
 pos.z+=.05*Math.sin(away*Math.PI);
 const q=new T.Quaternion().setFromRotationMatrix(l);
 q.slerp(new T.Quaternion().setFromRotationMatrix(rot),away);
 l.makeRotationFromQuaternion(q).setPosition(pos);
 const wrist=V(...cab.rimWrist).applyMatrix4(l);
 const target=wrist.addScaledVector(z,.27);
 elbow.l=elbow.l.map((v,i)=>mix(v,target.getComponent(i),away));
 if(!smoking&&t<=pickup){nut.visible=true;cab.set(nut,inBox);}
 if(t<=pickup||t>=drop||exit>.397)return;
 u.hiddenHand.value=1;
 if(!smoking)return takeBetel(cab,o,t,sip,at);
 const {hand,item,tip,spread}=smokingPose(t,cab.mouth);
 hold(cab,'smoker',hand,spread,ease(1.26,1.55)*(1-ease(1.77,1.83)),o);
 cab.props.draw.value=firstDraw(t);
 stick.visible=true;
 cab.set(stick,item);
 cab.tip=tip;trail.visible=t>SPARK;
 cab.set(trail,M().makeScale(.085,.143,1).setPosition(tip.clone().add(V(0,.065,0))));
}

// The counter hand stays on the rim. Reach with the regular open hand,
// then fit the contact mesh using the exact same wrist and sleeve joints.
function personalProp(cab,o,side,m,u,stage){
 let {activity:kind,actTime:t,actExit:exit}=o;
 if(stage&&o.habit==='kitsune'&&kind!=='drink'){
  kind='pop';
  t=stage.returning?7.2-1.64*stage.left:1.86*stage.left;
 }
 if(!kind||!grips.size)return;
 // The stick stays at the lips through a shift or crossover.
 const held=kind==='pop'&&t>=1.84&&t<=popPickup||kind==='unwrap'&&t>=3.44;
 // The meal shares the lever hand, so preserve its actual start pose.
 if(!held&&(cab.phase||cab.reach&&kind!=='meal'||cab.lean))return;
 const sipping=kind==='drink';
 if(sipping&&(!cab.beverage||cab.beverage.id!==o.habit))return;
 const candy=kind==='pop'||kind==='unwrap';
 if(!sipping&&!candy&&kind!=='meal')return;
 if((kind==='meal'?1:-1)!==side)return;
 // Match the lower edge of the current cockpit lens on every car.
 // The exterior seat already provides the driver's actual lip anchor.
 let viewLip;
 if(sipping&&!cab.lips&&o.eye?.isPerspectiveCamera){
  const eye=o.eye,d=eye.near+.008;
  const local=cab.U.uCab.value.clone().invert().multiply(eye.matrixWorld);
  viewLip=new T.Vector3(-.041,-d/eye.projectionMatrix.elements[5]-.013,-d).applyMatrix4(local);
 }
 const pose=sipping?drinkPose(cab.beverage,t,exit,cab.lips,viewLip):snackPose(cab,kind,t,exit);
 const {arm,hand,grip}=pose;
 if(sipping&&arm>=.999)cab.drinkPose=pose.pose;
 if(sipping||kind==='meal')cab.toLips=pose.draw;
 if(!arm)return;
 const V=(...v)=>new T.Vector3(...v);
 const cuff=sipping?V(.132,-.037,.058):V(-.148,-.049,.023);
 const target=cuff.applyMatrix4(hand);
 const from=V(...cab.rimWrist);if(side<0)from.y*=-1;from.applyMatrix4(m);
 const pivot=from.lerp(target,arm);
 pivot.z+=.075*Math.sin(Math.PI*arm);
 const q=new T.Quaternion().setFromRotationMatrix(m);
 // Match the wrist and the direction of the thumb to the incoming
 // authored grip, keeping the correct handedness on both approaches.
 const z=target.clone().sub(V(0,sipping?.05:0,0).applyMatrix4(hand)).normalize();
 const y=V(0,side,0).transformDirection(hand);
 const x=y.clone().cross(z).normalize();
 const orient=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,z.clone().cross(x),z));
 q.slerp(orient,arm);
 m.makeRotationFromQuaternion(q);
 const base=V(...cab.rimWrist);if(side<0)base.y*=-1;
 m.setPosition(pivot.sub(base.applyQuaternion(q)));
 u.releaseGrip.value=sm(0,.67,arm);
 if(arm<.999)return;
 u.hiddenHand.value=1;
 cab.props??=handProps(cab);
 const name=sipping?'cup':'leaf';
 hold(cab,name,hand,sipping?grip:(1-grip)*.31,0,o);
 const h=cab.props[name].material.uniforms;
 if(sipping){
  h.radiusFit.value=cab.beverage.radius;
  h.openness.value=1-grip;
 }else if(candy){
  h.stem.value=grip;
  h.nutCenter.value.set(0,0,.0057);
 }else h.nutCenter.value.copy(pose.handle);
 fitSleeve(h.pickupArm.value,target,side,0,o.posture);
}

// Both hands solve to the same contact frame at the lips. The filter
// goes between the first two fingers. The candy stem lies between the
// opposing thumb and index pads, leaving three fingers around the rim.
const sweetFrame=new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion()
 .setFromUnitVectors(new T.Vector3(1,0,0),stemAxis))
 .setPosition(stemAt);
// At the countdown the right hand takes only the paper. Track the
// folded sleeve in 3D until it drops below the frame, then regrip.
function unwrapCandy(film,t,m,u,el){
 // Keep following the descent after the film has left the frustum.
 if(!film||t<.84||t>2.65)return;
 const reach=sm(.88,1.28,t)*(1-sm(2.15,2.62,t));
 if(!reach)return;
 const grasp=sm(1.15,1.34,t)*(1-sm(2.09,2.34,t));
 u.releaseGrip.value=sm(.84,1.03,t)*(1-sm(2.48,2.65,t));
 u.candy.value=grasp;
 const V=(...a)=>new T.Vector3(...a);
 const local=V().setFromMatrixPosition(sweetFrame);
 const centre=V().setFromMatrixPosition(film.matrix);
 const path=local.clone().applyMatrix4(m).lerp(centre,reach);
 path.y+=.038*Math.sin(Math.PI*reach);
 path.z+=.028*Math.sin(Math.PI*reach);
 const direction=V(1,0,0).transformDirection(film.matrix);
 const basis=gripBasis(direction,V(.72,-.65,.38))
   .multiply(gripBasis(V(1,0,0).transformDirection(sweetFrame),V(0,0,1)).transpose());
 const twist=sm(1.24,1.57,t)*.37;
 const q=new T.Quaternion().setFromRotationMatrix(basis)
   .premultiply(new T.Quaternion().setFromAxisAngle(direction,twist));
 q.slerp(new T.Quaternion().setFromRotationMatrix(m),1-reach);
 // The wrapper crumples differently along its three axes. Measure the
 // half-width between opposing pads in this exact twisting grip.
 const inv=new T.Matrix3().setFromMatrix4(film.matrix).invert();
 const span=stemPad.clone().applyQuaternion(q).applyMatrix3(inv).length();
 u.foil.value=.0145/span-.00165;
 m.makeRotationFromQuaternion(q).setPosition(path.sub(local.applyQuaternion(q)));
 el.r=el.r.map((v,i)=>mix(v,[.315,-.275,.13][i],reach));
}
const pinchArrival=.495;
function takeRight(cab,o,m,u,el,stage){
 u.pinch.value=u.candy.value=u.foil.value=0;
 if(o.activity==='unwrap')return unwrapCandy(cab.snacks?.film,o.actTime,m,u,el);
 if(!stage||!stage.right)return;
 const candy=o.habit==='kitsune',t=stage.right;
 const item=candy?cab.snacks?.sweet:cab.props?.stick;
 if(!item)return;
 const grip=candy?sweetFrame:stickFrame;
 const mouth=item.matrix;
 const turn=sm(.026,pinchArrival,t)*(1-sm(.60,1.08,t));
 const release=sm(.01,.21,t)*(1-sm(.88,1.12,t));
 const close=sm(.34,.54,t);
 if(candy)u.candy.value=close;
 else u.pinch.value=close;
 if(release){
  u.releaseGrip.value=Math.max(u.releaseGrip.value,release);
  const anchor=new T.Vector3().setFromMatrixPosition(grip);
  const target=anchor.clone().applyMatrix4(m).lerp(new T.Vector3().setFromMatrixPosition(mouth),turn);
  const arc=Math.sin(Math.PI*turn);
  target.x+=.053*arc;target.z+=.025*arc;target.y+=.032*arc;
  // Take the filter round the outside of the lower rim, keeping the
  // two pads and the paper in the same hand frame. The detour is
  // over before either the wheel contact or the handoff at the lips.
  if(!candy){
   const clearance=(1-sm(.96,1.095,t))*sm(.66,.957,t);
   target.x+=.032*clearance;target.z+=.018*clearance;
  }
  const axis=new T.Vector3(1,0,0);
  const basis=gripBasis(axis.clone().transformDirection(mouth),new T.Vector3(.58,-.82,.24))
    .multiply(gripBasis(axis.clone().transformDirection(grip),new T.Vector3(0,0,1)).transpose());
  // On a reversal the two grip frames can straddle 180 degrees.
  // Fade the rotation of the wheel out independently of the rotation
  // into the pinch. Both arcs share the relaxed wrist as their origin.
  const q=new T.Quaternion().slerp(new T.Quaternion().setFromRotationMatrix(m),1-turn)
   .multiply(new T.Quaternion().slerp(new T.Quaternion().setFromRotationMatrix(basis),turn));
  m.makeRotationFromQuaternion(q).setPosition(target.sub(anchor.applyQuaternion(q)));
  el.r=el.r.map((v,i)=>mix(v,[.30,-.30,.16][i],turn));
 }
 guideGrip(cab,m,u);
 if(t>=(candy?.55:rightTake)){
  const frame=m.clone().multiply(grip);
  if(candy)cab.set(item,frame);
  else smokeTrail(cab,o,frame,0);
 }
 return true;
}

function updateRest(state,o,beta,shift,dt){
  // A clear straight is required before the left arm can leave the wheel.
  const response=o.car?.response;
  const seal=(response?.spray||0)>.01||(response?.hold||0)>.25||response?.seal>.5;
  // In the street one hand is enough: sooner, in the rain too, and through a gentle bend (mood.js).
  const calm=o.car?.calm||0,street=calm>.5;
  const due=o.car?.routine?.due;
  const pending=!!o.car?.relight||!o.car?.flick&&(o.road||Number.isFinite(due)&&o.driveTime>=due-.44);
  const powered=Number.isFinite(response?.vent);
  const straight=(!powered||response.vent>.8)&&!pending&&!seal&&(!o.rain||street)&&!state.press&&!o.activity&&(o.cruise||street&&o.sill!==false) && o.car?.spd>(street?2.5:6) && Math.abs(o.steer)<(street?.62:.32) &&
   Math.abs(beta)<.065 && Math.abs(o.car.r||0)<(street?.36:.22) && (o.car.brk||0)<(street?.5:.08) &&
   !o.car.scr && state.reach<.01 && !(state.easing?.lap>0) && !state.pendingShift && shift<.01;
  const easy=straight&&!state.phase;
  if(easy&&!street&&bendAhead(o.car))state.plannedReturn=true;
  // A replay may enter mid-gesture without seeing the window open.
  const f=o.car?.flick||0;
  const seek=f>0&&Math.abs(f-(state.lastFlick||0))>.15;
  state.lastFlick=f;
  const wasAway=state.lean>0;
  // Read the clear stretch while the last hand is coming home.
  // Let the window motor start, but reserve the grip until well after
  // contact, even if the steering has already returned to centre.
  state.restTime=straight&&!state.plannedReturn?
    Math.min(easy?Infinity:street?.12:.46,state.restTime+dt):0;
  // A predicted bend allows a longer reach. Sudden driver input takes
  // priority. Finish the catch before either hand can leave again.
  // Give Chen a third of a second to clear the glass on the way
  // back from the sill. The catch still interlocks the other hand.
  // Start on the long reach over the sill. Once inside, ease off as
  // his hand catches the rim coming towards him on a reversal.
  // Low-speed steering can bring the rim down towards the elbow
  // during this return. Ease just that section of the free reach.
  const z=state.lean;
  const rate=easy&&state.plannedReturn?2.4:o.habit!=='okami'?5.8:
   3+.65*sm(.79,1,z)-.74*sm(.16,.34,z)*(1-sm(.41,.63,z))-
   .22*sm(.14,.29,z)*(1-sm(.42,.70,z))*sm(.42,1.06,Math.abs(o.steer||0))*(1-sm(5,7,o.car?.spd??7));
  state.lean=cl(state.lean+dt*(state.restTime>(street?.35:.85)?1.8:-rate),0,1);
  if(seek&&easy){
   state.restTime=f;
   state.lean=cl((f-.85)*1.8,0,1);
  }
  state.catchTime=(wasAway&&!state.lean) ? .065:Math.max(0,state.catchTime-dt);
  if(!state.lean)state.plannedReturn=false;
  const rest=sm(0,1,state.lean);
  // Start the motor before the elbow moves. Never close on a returning arm.
  if(state.windowCar!==o.car||state.windowReset!==o.car?.resetId){
   state.windowCar=o.car;state.windowReset=o.car?.resetId;state.windowTravel=state.windowHold=0;
  }
  // Live drivers and replays share a single, recorded switch motor.
  // A closed window must not lower merely because the car is leading.
  // Offline poses without a response still animate their own pane.
  if(powered){
   // A static pose may specify the aperture explicitly. Live data
   // always supersedes any previous unrecorded window travel.
   if(dt>0)state.windowTravel=state.windowHold=0;
   return rest;
  }
  const draw=o.habit==='okami'&&o.road>0&&!o.exit;
  const vent=!seal&&draw&&!o.rain&&o.road<6.28;
  const lower=!seal&&state.restTime>.38||state.lean>.45||vent;
  state.windowHold=lower||state.lean>0?.32:seal?0:Math.max(0,state.windowHold-dt);
  state.windowTravel=cl(state.windowTravel+dt*(lower?1.05:state.windowHold?0:seal?-1.45:-.81),0,1);
  if(seek&&easy)state.windowTravel=cl((f-.38)*1.05,0,1);
  return rest;
}

// Advance the off-camera driver's window too. Never borrow the viewed
// driver's steering, shift or window state for the other car.
export function roadsideDriver(view,i,c,inside,active,cruise,clock,dt,shift,rain=false){
 const cv=view.cars[i];
 if(!cv||cv.id!=='okami'||!grips.has('smoker'))return;
 if(!active||!c){
  if(cv.driverRig)cv.driverRig.group.visible=false;
  cv.u.uWindow.value=0;
  cv.windowState=null;
  return;
 }
 if(cv.windowState?.windowCar!==c||cv.windowState?.last>clock||cv.windowState?.windowReset!==c.resetId)
  cv.windowState={lean:0,restTime:0,reach:0,catchTime:0};
 const w=cv.windowState;
 w.last=clock;
 const steer=steeringAngle(c);
 const rest=updateRest(w,{car:c,cruise,steer,habit:cv.id,road:c.roadGesture,exit:c.roadExit,rain},c.beta||0,shift,dt);
 cv.u.uWindow.value=c.response?.vent??sm(0,1,w.windowTravel);
 exterior(cv,view.sh,grips.get('smoker'),c,!inside,rest,clock,dt,shift,steer);
}

// Small differences in finger pad thickness on the posed cockpit mesh
// relative to the spread hand. Offsets are in millimetres in door space.
const latchPads={
 tsubame:[0,0,12],shihu:[-13,-6,7],kitsune:[0,-6,4.5],
 mikado:[0,-17,0],rusa:[-7,-5,.5],okami:[0,-10,3]
}
// Settle onto the armrest and release the pull, on the stock door
// and on the raised racing webbing. Values follow the door normal.
const pullRest={
 tsubame:[[24,23,21,20],[26,23,22,19]],
 shihu:[[22,23,18,14],[18,22,20,14]],
 kitsune:[[19,19,16,14],[18,20,18,13]],
 mikado:[[17,14,11,16],[22,21,14,17]],
 rusa:[[-2,3,6,4],[-6,1,4,2]],
 okami:[[21,19,15,16],[17,18,16,14]]
}
function doorPad(w){
 const id=w.car.id
 if(!w.leaving){
  const t=w.elapsed
  const [a,b,c,d]=pullRest[id][w.view.cabin.p.race?.visible?1:0]
  const along=mix(mix(mix(a,b,sm(3.44,3.571,t)),c,sm(3.626,3.763,t)),d,sm(3.773,3.893,t))
  return new T.Vector3(0,0,along*(1-sm(3.899,4.108,t)))
 }
 const t=w.exitTime
 const delta=new T.Vector3(...latchPads[id])
 if(id==='tsubame')delta.z-=8*sm(.672,.699,t)
 delta.multiplyScalar(sm(.415,.55,t)*(1-sm(.724,.834,t)))
 if(id==='rusa')delta.z+=12*sm(.787,.872,t)*(1-sm(.88,.956,t))
 if(id==='kitsune')delta.z+=3*sm(.689,.748,t)*(1-sm(.79,.856,t))
 if(id==='mikado')delta.z+=3*sm(.652,.699,t)*(1-sm(.702,.782,t))
 return delta
}
// Turn the palm from the door pull into the steering grip around its wrist
// crease. The outside figure carries the timing, including the later release
// of the right hand when Fan uses the rim to stand up.
function doorHand(cab,w,m,u,side){
 const left=side<0,slot=left?0:1,fig=w.figure
 const curl=fig.U.handBend.value.getComponent(slot)
 const release=1-fig.U.settling.value.getComponent(slot)
 const off=left?(w.leaving?sm(.164,.311,w.exitTime):1-sm(4.397,4.734,w.elapsed)):release
 u.releaseGrip.value=(left?(w.leaving?sm(.125,.248,w.exitTime):1-sm(4.58,4.813,w.elapsed)):release)*(1-.84*curl)
 const reach=(cab.doorReach??=[])[slot]??={fore:new T.Vector3()}
 reach.weight=off
 if(!off)return
 const palm=w.rim[slot].space
 const local=cab.U.uCab.value.clone().invert().multiply(w.car.body.matrixWorld)
 const tx=local.clone().multiply(fig.m[left?10:16])
 const basis=i=>new T.Vector3().fromArray(palm.elements,4*i).transformDirection(tx)
 const turn=new T.Matrix4().makeBasis(basis(2).negate(),basis(0).multiplyScalar(side),basis(1).negate())
 const q=new T.Quaternion().setFromRotationMatrix(m).slerp(new T.Quaternion().setFromRotationMatrix(turn),off)
 const wrist=new T.Vector3(...cab.rimWrist)
 wrist.y*=side
 const at=new T.Vector3().fromArray(palm.elements,12).applyMatrix4(tx)
 const elbow=fig.actor.joints[left?9:15][0].clone().applyMatrix4(fig.m[left?9:15])
 elbow.applyMatrix4(local)
 reach.fore.subVectors(elbow,at).normalize()
 if(left){
  const delta=doorPad(w).applyAxisAngle(new T.Vector3(0,1,0),-w.angle)
  // The pull follows the panel until the fingers release it. Keep
  // the existing wrist basis and elbow bend during the hand-off.
  if(w.panelTravel){
   const grip=w.leaving?sm(.3,.44,w.exitTime):1-sm(3.91,4.32,w.elapsed)
   delta.z-=1000*w.panelTravel*(1-w.panelMix)*grip
  }
  delta.applyMatrix3(new T.Matrix3().setFromMatrix4(local))
  at.addScaledVector(delta,.001)
 }
 const target=wrist.clone().applyMatrix4(m).lerp(at,off)
 m.makeRotationFromQuaternion(q).setPosition(target.sub(wrist.applyQuaternion(q)))
}

export class Cabin{
 constructor(sh,pk,tex){this.h=pk.h;this.g=new T.Group();this.g.matrixAutoUpdate=false;this.g.matrixWorldAutoUpdate=false;this.g.visible=false;const H=pk.h;const v=x=>({value:x});const V3=a=>new T.Vector3(...a);
  this.U={...sh,rimInv:v(new T.Matrix4()),radius:v(H.RR),uWindow:v(0),uCab:v(new T.Matrix4()),uInv:v(new T.Matrix3()),uEnv:v(null),uMip:v(1),uFace:v(tex.face),uMir:v(tex.mirror),uSunL:v(new T.Vector3()),uB0:v(V3(WIN.B0)),uB1:v(V3(WIN.B1)),uT0:v(V3(WIN.T0)),uT1:v(V3(WIN.T1)),uRoad:v(new T.Vector3()),uPaint:v(new T.Vector3(.8,.8,.8)),uK:v(new T.Vector4(1,1,0,0)),uTrk:v(new T.Vector4()),uTrk2:v(new T.Vector4(1,0,0,0)),uTrim:v(tex.trim||null),uPat:v([new T.Vector3(.5,.5,.5),new T.Vector3(.5,.5,.5)]),uStitch:v(new T.Vector3(.5,.05,.03)),uGlow:v(new T.Vector3(1,.6,.25)),uHoodC:v(0),uAux:v(0),uSpk:v(new T.Vector4(-99,-99,-99,-99)),uLpP:v([0,1,2].map(()=>new T.Vector4())),uLpC:v([0,1,2].map(()=>new T.Vector4())),uArmL:v([0,1,2,3].map(()=>new T.Vector3()))};
  this.g.add(cabinGlass(WIN,this.U));
  // Share one set of values through every grip and both sleeves,
  // including meshes created lazily when a prop first appears.
  this.hands={panel:v(0),seatYoke:v(0),handStyle:v(0),handTone:v(new T.Vector3()),armTone:v(new T.Vector3()),handShape:v(new T.Vector4())};
  const geo={};const mk=(k)=>{const p=H.parts[k]||{sc:1,us:1};let g=geo[k];if(!g&&!H.parts[k])g=geo[k]=new T.BufferGeometry();if(!g){g=geo[k]=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pk.get(p.p),4));g.setAttribute('aN',new T.BufferAttribute(pk.get(p.n),4,true));g.setAttribute('aU',new T.BufferAttribute(pk.get(p.u),2));g.setAttribute('aC',new T.BufferAttribute(pk.get(p.c),4,true));if(p.p2){g.setAttribute('aP2',new T.BufferAttribute(pk.get(p.p2),4));g.setAttribute('aN2',new T.BufferAttribute(pk.get(p.n2),4,true));}if(p.p3){g.setAttribute('aP3',new T.BufferAttribute(pk.get(p.p3),4));g.setAttribute('aN3',new T.BufferAttribute(pk.get(p.n3),4,true));}g.setIndex(new T.BufferAttribute(pk.get(p.i),1));}
   const arm=k==='hand'||k==='sleeve';
   const m=new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader:arm?armVS:trimVS,fragmentShader:arm?armFS:trimFS,side:T.DoubleSide,uniforms:{...this.U,nearCut:v(0),uPortrait:v(null),uHasDriver:v(0),milk:v(0),tea:v(new T.Vector4()),wheelK:v(k==='wheel'||k==='horn'?1:0),hiddenHand:v(0),twist:v(0),tapAsh:v(0),...this.hands,...gripUniforms(),softCatch:v(0),transferCurl:v(0),handSide:v(0),uFlex:v(new T.Vector3()),sc:v(p.sc),us:v(p.us),mk:v(p.p2?1:0),m2:v(new T.Vector2()),fingers:v(new T.Vector4(0,0,0,0)),thumb:v(0),pinch:v(0),candy:v(0),foil:v(0),releaseGrip:v(0),rocker:v(0),windowKey:v(new T.Vector2()),relaxed:v(0),wrist:v(new T.Vector3()),pickupArm:v(new T.Matrix3()),pickupBlend:v(0)}});const q=new T.Mesh(g,m);q.frustumCulled=false;q.matrixAutoUpdate=false;q.matrixWorldAutoUpdate=false;q.renderOrder=-5;this.g.add(q);return q;};
  this.p={};for(const k of['shell','face','mir','dm','bonnet','wiper','wheel','horn','lever','charm'])this.p[k]=mk(k);this.p.handR=mk('hand');this.p.handL=mk('hand');this.p.slR=mk('sleeve');this.p.slL=mk('sleeve');
  for(const side of ['L','R'])for(const part of ['hand','sl'])
   this.p[part+side].material.uniforms.handSide.value=side==='L'?-1:1;
  this.defaultHand=this.p.handL.geometry;
  refineWheelHand(this.defaultHand,H.parts.hand.sc);
  pinchPose(this.p.handL.geometry,H.parts.hand.sc);
  // The gesture mesh includes its cuff. Hide the driving sleeve with its hand.
  for(const side of ['L','R']){
   const arm=this.p['sl'+side].material.uniforms,hand=this.p['hand'+side].material.uniforms;
   arm.hiddenHand=hand.hiddenHand;
   hand.pickupArm=arm.pickupArm;
  }
  // Beside the forearm, not under it, and still clear of the touch brake.
  this.knob=new T.Vector3(.004,H.KH+.146,-.092);
  makeShifter(this.p.lever,this.knob);
  this.live=new Live(sh,this);
  this.rimWrist=H.wa.map((x,i)=>(x+GRIP_OFFSET[i])*1.095);
  this.shiftWrist=H.wb.map(x=>x*1.095);
  this.windowTravel=0;this.windowHold=0;this.restTime=0;this.lean=0;this.plannedReturn=false;this.catchTime=0;this.wrists=[null,null];this.phase=0;this.target=0;this.pendingShift=false;this.travel=0;
  this.WR=new T.Matrix4().makeRotationX(H.WT*R);this.pen={x:0,z:0,vx:0,vz:0};this.reach=0;this.st=0;this.la=0;this.lb=0;this.jolt=0;
  this.mcam=new T.PerspectiveCamera(17,4.4,.3,260);this.mcam.layers.set(3);}
 set(q,m){q.matrix.copy(m);q.matrixWorld.copy(m);}
 /** put this car's own dashboard, wheel, seats and trim round the driver. The hands, the glass and the lever stay */
 dress(k){if(this.kit===k)return;this.kit=k;const H=k.h,p=this.p,U=this.U,y=H.sty;const lin=a=>a.map(v=>v);
  for(const n of['shell','face','mir','dm','bonnet','wiper','wheel','horn','charm','fig','soft','race','cage','aux']){let q=p[n];const d=H.parts[n];if(!d){if(q)q.visible=false;continue;}if(!q){q=p[n]=new T.Mesh(new T.BufferGeometry(),new T.RawShaderMaterial({
    glslVersion:T.GLSL3,vertexShader:trimVS,fragmentShader:trimFS,side:T.DoubleSide,
    uniforms:{...p.shell.material.uniforms,sc:{value:1},us:{value:1},wheelK:{value:0},windowKey:{value:new T.Vector2()}}
   }));q.frustumCulled=false;q.matrixAutoUpdate=q.matrixWorldAutoUpdate=false;q.renderOrder=-5;q.layers.mask=p.shell.layers.mask;this.g.add(q);}
   const g=new T.BufferGeometry(),b=(a,n,z)=>new T.BufferAttribute(k.pk.get(a),n,z);g.setAttribute('position',b(d.p,4));g.setAttribute('aN',b(d.n,4,true));g.setAttribute('aU',b(d.u,2));g.setAttribute('aC',b(d.c,4,true));g.setIndex(b(d.i,1));if(q.geometry)q.geometry.dispose();q.geometry=g;q.visible=true;q.material.uniforms.sc.value=d.sc;q.material.uniforms.us.value=d.us;q.userData.k=0;}
  for(const key of ['soft','race'])if(H.parts[key])prepareSeatTrim(p[key])
  separateDrink(this,k.id);
  fitMat(this,k);
  this.spk=H.parts.wheel?spokesOf(k.pk.get(H.parts.wheel.p),H.parts.wheel.sc,H.RR||this.U.radius.value):[];this.h={...this.h,mc:H.mc};U.uFace.value=k.face;for(const q of Object.values(p))if(q.material&&q.material.uniforms.uFace&&q!==p.lever)q.material.uniforms.uFace.value=k.face;
  U.uPat.value[0].fromArray(y.pat?.[0]||[.5,.5,.5]);U.uPat.value[1].fromArray(y.pat?.[1]||[.5,.5,.5]);U.uStitch.value.fromArray(y.stitch||[.5,.05,.03]);U.uGlow.value.fromArray(y.glow||[1,.6,.25]);if(y.lever)paintShifter(p.lever,y.lever);this.live.dress(k);this.tune(this.tn);}
 /** what the garage did to the car shows in here too */
 tune(t){this.tn=t;const p=this.p,w=t?.weight||0;if(p.soft)p.soft.visible=!!this.kit?.h.parts.soft&&w<2;if(p.race)p.race.visible=!!this.kit?.h.parts.race&&w>=2;if(p.cage)p.cage.visible=!!this.kit?.h.parts.cage&&w>=1;this.U.uHoodC.value=w>=2?1:0;this.U.uAux.value=(t?.engine||0)>0?1:0;if(p.aux)p.aux.visible=!!this.kit?.h.parts.aux&&(t?.engine||0)>0;}
 /** o: steer (road wheel angle x ratio), a,b lever, reach 0..1 right hand on the lever, ax, ay, dt */
 pose(o){const H=this.h,p=this.p,dt=o.handDt??o.dt;const M=(...a)=>new T.Matrix4(...a),A=new T.Matrix4(),B=new T.Matrix4(),C=new T.Matrix4(),v=new T.Vector3(),w=new T.Vector3();const W=new T.Matrix4().makeTranslation(H.WC[0],H.WC[1]+.044,H.WC[2]).multiply(this.WR);
  this.U.rimInv.value.copy(W).invert();
  this.mouth=o.habit==='okami'||o.habit==='kitsune'?mouthContact(this,o.eye,
    o.habit==='okami'?o.posture||o.car?.posture:null,
    o.habit==='okami'&&!o.road&&o.gesture>0&&o.gesture<2.62+(o.car?.relight?.rolling?DRAW.held:0)):null;
  this.lips=o.lips||null;
  this.lap=o.lap||null;
  this.hands.seatYoke.value=o.posture?.anchors?1:0;
  if(this.mouth&&this.lips)this.mouth.at.copy(this.lips);
  if(o.habit==="rusa")this.packet??=packet(this);
  if(this.packet){
   this.packet.visible=o.habit==="rusa";
   if(this.packet.visible)this.packet.contents(o.car,o.posture,o.road||o.gesture||0);
  }
  const actor=o.actor;
  const look=handProfile(actor?.id||o.habit||o.car?.sp?.id);
  const style=look.style;
  if(this.look!==look){
   this.look=look;
   // Story mode keeps the player's plain skin and sleeves. Use the
   // unmodified Blender master for that grip instead of the legacy mesh.
   p.handL.geometry=p.handR.geometry=studioHand(style||1,H.parts.hand.sc,pinchPose)||this.defaultHand;
   this.hands.handStyle.value=look.style;
   this.hands.handTone.value.fromArray(look.skin);
   this.hands.armTone.value.fromArray(look.cloth);
   this.top_=0;this.hands.panel.value=0;
   this.hands.handShape.value.fromArray(look.shape);
  }
  // The sleeves on the wheel are those of the coat he has on (wardrobe.js).
  const wearer=WHO[style-1],top=wearer?topOf(wearer):0;
  if(top!==this.top_){
   this.top_=top;this.hands.panel.value=top;
   this.hands.armTone.value.fromArray(top?sleeveOf(wearer):look.cloth);
  }
  if(this.snacks)for(const obj of Object.values(this.snacks))obj.visible=false;
  this.drinkPose=null;
  this.toLips=this.cupLift=0;
  if(this.props?.cup)this.props.cup.visible=false;
  // A replay cut must not inherit the previous driver's unfinished shift.
  this.cutHands=o.resetHands||this.driverCar!==o.car&&this.driverCar?.sp&&o.car?.sp;
  this.fingerStep=this.cutHands||!(dt>0)?1:1-Math.exp(-dt*24);
  this.thumbStep=this.cutHands||!(dt>0)?1:1-Math.exp(-dt*13);
  if(this.cutHands){
   this.pendingShift=this.plannedReturn=false;
   this.phase=this.target=this.reach=this.lean=this.catchTime=this.restTime=this.lastFlick=0;
   p.slR.material.uniforms.twist.value=p.slL.material.uniforms.twist.value=0;
   this.travel=this.st=o.steer;this.stVelocity=0;this.wrists=[null,null];
  }
  this.driverCar=o.car;
  // Keep private gestures off the rack. The right palm opens a few
  // millimetres while the left steers a shallow, unloaded correction.
  const time=o.driveTime||0;
  const safe=!this.cutHands&&dt>0&&!o.car?.response?.button&&!this.press&&!o.activity&&!o.road&&!Number.isFinite(o.gesture)&&!o.reach&&!this.reach&&
   !this.phase&&!this.lean&&o.car?.spd>8&&!o.car.scr&&!o.car.shT&&o.car.brk<.04&&
   Math.abs(o.car.beta||0)<.04&&Math.abs(o.steer)<.27&&(o.posture?.pressure||0)<.3;
  const beat=(time+1.34)%8.7;
  const one=safe&&style===5&&!this.passHold&&!bendAhead(o.car)?sm(1.6,2.08,beat)*(1-sm(2.73,3.13,beat)):0;
  if(this.cutHands||!dt)this.oneHand=0;
  // Seat the supporting palm before the other wrist leaves the rim.
  this.oneHand=mix(this.oneHand||0,one,1-Math.exp(-dt*(one?12:safe?24:42)));
  const prevSteer=this.st;
  // A cigarette or a candy held between the lips leaves BOTH palms
  // free. The occupied mouth must not force a second crossover on
  // the way out of a slide. Let the wheel run under those hands too.
  const lighting=lightingBusy(o.car);
  const atRim=!lighting&&handsAtRim(o.habit,o.activity,o.actTime,o.road,true);
  const candyHeld=o.activity==='pop'&&o.actTime>=1.85&&o.actTime<=popPickup;
  wheelMotion(this,o,dt,(atRim||candyHeld)&&!o.reach&&!this.reach&&!this.lean&&!this.press);
  const column=this.st;let s=handTurn(this);const turn=new T.Matrix4().makeRotationZ(-column);const wheel=W.clone().multiply(turn);this.set(p.wheel,wheel);this.set(p.horn,wheel);{const S=this.spk||[];this.U.uSpk.value.set(...[0,1,2,3].map(i=>i<S.length?S[i]-column:-99));}
  // Signed stages: home, arms crossed, then the lower hand regripped.
  // Complete each reach even when the driver holds a constant wheel angle.
  // Countersteering towards the slide calls for an earlier handoff.
  const shift=Number.isFinite(o.reach)?cl(o.reach,0,1):0;
  const beta=o.car?.beta||0;
  const reaction=o.car?.response;
  const button=reaction?.button||0;
  // A door switch must not take away the last hand on the wheel.
  const available=!shift&&!this.reach&&!this.lean&&!this.phase&&!this.pendingShift&&
    atRim&&!o.exit&&Math.abs(column)<.79&&!this.catchTime;
  const previous=this.cutHands?0:this.press||0;
  const request=available?button:0;
  // The one-touch switch springs back instantly if a turn interrupts
  // a tap. Brake the approaching wrist before sending it back to
  // the rim. Do not carry an aborted tap through the switch detent.
  let step=cl(request-previous,-dt*3.2,dt*4.0);
  if(step<0)step=Math.min(Math.max(0,.84-previous),Math.max(step,dt*((this.tapRate||0)-dt*110)));
  this.tapRate=dt&&!this.cutHands?step/dt:0;
  this.press=this.cutHands?request:previous+step;
  // Which way he likes to rest his arms just now, if there is nothing to do.
  const easy=atEase(this,o,dt);
  const rest=updateRest(this,{...o,sill:easy.sill},beta,shift,dt);
  this.U.uWindow.value=Math.max(sm(0,1,this.windowTravel),reaction?.vent||0);
  if(o.car)o.car.glassOpen=this.U.uWindow.value;
  const wind=this.U.uWindow.value*cl((o.car?.spd||0)/27,0,1);
  p.handL.material.uniforms.tapAsh.value=0;
  const relief=o.posture?.release||0;
  const pressure=Math.max(o.pressure||0,o.posture?.pressure||0)*(1-.82*relief);
  const loosen=(o.pullingAway?.14:0)+.17*relief;
  const brace=o.posture?.brace||0;
  const tension=cl(.3+.63*(o.posture?.shock||0)+brace*.52+(actor?.grip||0)+pressure*.47-loosen+Math.abs(s)*.32+Math.abs(beta)*1.4,0,1);
  p.handR.material.uniforms.uFlex.value.set(0,tension*(1-this.reach),0);
  p.handL.material.uniforms.uFlex.value.set(0,tension*(1-rest),0);
  p.handR.material.uniforms.relaxed.value=rest;
  const counter=beta*column>0?sm(.12,.36,Math.abs(beta)):0;
  const forward=Math.sign(s);
  if(shift>.6&&this.reach<.2)this.pendingShift=true;
  const shifting=shift>.02||this.pendingShift;
  // If a bend or shift interrupts a draw, keep the right hand on the
  // rim until the left has caught it. Queue the shift through the catch.
  const exchange=o.car?.relight?null:handoff(o.habit,o.activity,o.actTime);
  const changing=exchange&&(exchange.left<1||exchange.right>0&&o.activity!=='drink');
  const personal=changing||o.activity==='unwrap'||o.activity==='drink'||o.activity==='meal'||o.activity==='pop'&&!candyHeld;
  const drawing=personal||o.road<0||o.road>0&&(o.habit==='okami'?(o.road>.21&&o.road<DRAW.held||o.road>DRAW.wait&&o.road<DRAW.home):o.road<3.15);
  const catching=lighting||this.press>0||rest>0||this.catchTime>0||drawing;
  // A queued shift can start one frame after the palm has landed.
  // Preserve a full contact sample at 30, 60 and 120 Hz.
  const crossing=this.phase!==0;
  // A fast approach can also start the delivery during the return.
  // Keep the item in the left grip until it lands, then catch up
  // before lip contact. The transfer and the mirror keep their clock.
  const offer=o.activity==='offer'&&exchange?.left||0;
  if(!offer||this.cutHands||offer<this.offerWait||offer>=.5)this.offerWait=0;
  else{
   if(crossing)this.offerWait=offer;
   if(this.offerWait)exchange.left=(offer-this.offerWait)*.5/(.5-this.offerWait);
  }
  // Before taking an item out of the mouth the returning right hand
  // must finish its arc on the rim, even when the straight is short.
  // Recover the delay on approach, keeping the actual pinch in sync.
  const pinch=o.activity==='offer'&&exchange?.right||0;
  if(!pinch||this.cutHands||pinch<this.pinchWait||pinch>=pinchArrival)this.pinchWait=0;
  else{
   if(crossing)this.pinchWait=pinch;
   if(this.pinchWait)exchange.right=(pinch-this.pinchWait)*pinchArrival/(pinchArrival-this.pinchWait);
  }
  // A late correction can leave the fingers in the air as a reach
  // starts. Land on the leather first and recover only that delay
  // during the approach. Never skip ahead on contact or on a camera cut.
  const pickup=o.habit==='rusa'&&o.road?'betel':
   o.activity==='drink'||o.activity==='meal'||o.activity==='pop'?o.activity:null;
  const clock=pickup==='betel'?Math.abs(o.road):o.actTime;
  if(!pickup||this.cutHands||pickup!==this.waitingPickup||clock<this.gripWait||clock>=.66)this.gripWait=0;
  this.waitingPickup=pickup;
  if(pickup&&clock>0&&clock<.66){
   // The right hand can reach the spoon or spit cup directly from
   // the lever, but must be home before the left hand leaves.
   if(crossing||this.lean||this.reach&&pickup!=='meal'&&!(o.road<0))this.gripWait=clock;
   if(this.gripWait){
    const t=clock-this.gripWait;
    const step=t+this.gripWait*sm(.10,Math.max(.11,.64-this.gripWait),t);
    o=pickup!=='betel'?{...o,actTime:step}:
     o.road<0?{...o,road:-step}:{...o,gesture:step};
   }
  }
  transfer(this,s,dt,counter,shifting,catching,actor);
  s=handTurn(this);
  const routine=rimRoutine(this,o,dt,shifting||catching||this.reach>.01||this.oneHand>.03);
  const occupied=shifting||catching||this.reach>.01||this.oneHand>.03||!atRim&&!candyHeld;
  const passHands=passGrip(this,o,routine,prevSteer,dt,occupied,
   filterInHand(o,exchange?exchange.left*DRAW.held:o.road||0));
  const stage=Math.abs(this.phase),dir=Math.sign(this.phase)||forward||1;
  // Never let the gear lever and the crossing hand take both grips away.
  // A second shift can arrive after the fingers have left the knob.
  // Finish that return on the rim before reaching out again. The
  // selector already waits for palm contact. Physics is independent.
  const landing=this.returnGear&&this.reach>0&&this.reach<.95;
  const idle=easy.knob>0&&shift<.02&&!this.pendingShift;/* his palm lies on the lever, he shifts nothing */
  const reach=!crossing&&stage===0&&!catching&&!landing?(this.pendingShift?1:Math.max(shift,easy.knob)):0;
  this.returnGear=!reach&&this.reach>0;
  if(this.reach>.97)this.pendingShift=false;
  // Allow the low hand to clear the rim before reaching across the
  // raised gate. Leave the physical shift and the return timing alone.
  const toLever=o.habit==='okami'?5.65:6.5;
  this.reach+=cl(reach-this.reach,-dt*(easy.rest>0&&shift<.02?1.9:5.5)*(actor?.tempo||1),dt*(idle?1.6:toLever)*(actor?.tempo||1));
  const rc=this.reach;
  const lv=new T.Matrix4().makeTranslation(...H.LP).multiply(A.makeRotationFromEuler(new T.Euler(o.a*8*R,0,-o.b*6*R,'YXZ')));this.set(p.lever,lv);
  // Each closed grip is a material point on the wheel. In the direction
  // of the turn the two hands regrip successively, with a different rim
  // offset after each release. Bound the reach during a snap reversal.
  const lock=dir*this.travel;
  const homeLock=mix(softLimit(lock,-1.36,1.36,.17),lock,this.spreadGrip);
  const crossedLock=softLimit(lock,1.14,2.46,.15);
  const finalLock=softLimit(lock,1.62,4.08,.16);
  const picking=o.habit==='rusa'&&o.gesture>0&&!stage&&!this.reach?
   pickupLean(o.gesture,o.exit):0;
  this.pickup=picking;
  // From a parked grip, lower the palms into their usual positions
  // in succession. Keep the original contact solver and arm lengths.
  const boarding=o.boarding;
  const parked=parkedHold[o.habit];
  if(boarding)this.sitDown=boarding.leaving?0:1;
  else if(this.sitDown)this.sitDown=this.cutHands||!dt||o.replay?0:Math.max(0,this.sitDown-dt*(1.81+3*sm(0,.47,Math.abs(s))));
  // Match the wrist roll and elbow flare of the parked figure while
  // its hands meet these grips. The fulcrum stays on the rim and the
  // same two-bone solve keeps both arm lengths through the handoff.
  const sitGrip=parked?(boarding?.leaving?sm(.003,.116,boarding.exitTime):sm(.28,1,this.sitDown||0)):0;
  const hand=(side,mesh)=>{
   mesh.material.uniforms.transferCurl.value=passHands?1:0;
   mesh.material.uniforms.softCatch.value=side<0&&o.habit==='okami'&&
    (o.road>0||o.car?.relight||o.gesture>=TURN_HAND&&!o.road)?1:0;
   if(passHands){
    const pose=side<0?passHands.left:passHands.right;
    mesh.material.uniforms.releaseGrip.value=pose.release;
    return pose;
   }
   const over=side===dir;
   const t=cl(stage-(over?0:1),0,1);
   // Broad crest for finger clearance, zero vertical speed at both grips.
   const lift=1-Math.cos(Math.PI*t)**4;
   const sweep=sm(0,1,t);
   const leave=sm(0,.36,t)*(1-sm(.62,1,t));
   mesh.material.uniforms.releaseGrip.value=leave;
   // Mirror both trajectories for left lock. The leading hand passes
   // above the other wrist; the trailing hand returns below the spokes.
   let height=(side<0?routine?.left:routine?.right)?.angle??actor?.height??.255;
   if(parked&&(boarding||this.sitDown)){
    const upper=boarding?.leaving?sm(side<0?.008:0,side<0?.145:.126,boarding.exitTime):
     side<0?sm(0,.68,this.sitDown):sm(.32,1,this.sitDown);
    height=mix(height,parked[+(side>0)],upper);
   }
   if(this.onRack){
    const grip=parkingGrip(column,side,!this.shuffling);
    const offset=this.slipContact?(side<0?this.leftOffset:this.rightOffset):grip.offset;
    const release=this.slipContact?(side<0?this.leftFeed:this.rightFeed):
     grip.release*sm(.08,1.8,Math.abs(this.stVelocity));
    const angle=(side<0?Math.PI-height:height)+offset+(side>0?.41*rest+.06*picking:0);
    // The sliding palm keeps a hook. There is no ballistic transfer
    // over the spokes here, and a stationary rim has two closed hands.
    const feed=release*(1-sm(.08,.6,side<0?rest:rc));
    // Positive roll loads the index side of the palm. A sliding
    // hand, or one reaching for a prop, is not holding a marker.
    const roll=this.slipContact?0:-side*grip.roll*(1-sm(.03,.48,side<0?rest:rc));
    return {angle,lift:0,over:false,x:H.RR*Math.cos(angle),y:H.RR*Math.sin(angle),z:0,feed,roll};
   }
   const home=(over?height:Math.PI-height)-homeLock;
   const crossed=(over?3.74:Math.PI-.255)-crossedLock;
   const caught=(over?3.74:5.70)-finalLock;
   const first=mix(home,crossed,over?sweep:sm(0,1,stage));
   const gripAngle=mix(first,caught,over?sm(1,2,stage):sweep);
   // Preserve the two distinct grip offsets through either lock.
   const rebase=this.guide*((side===this.guide)?3.74-Math.PI-height:5.70-2*Math.PI+height);
   const angle=(dir>0?gripAngle:Math.PI-gripAngle)+rebase*this.spreadGrip+
     (side>0?.41*rest+.06*picking:0);
   // Keep fingertip clearance on release but flatten the crest.
   // A reversing rim carries the other cuff across the return path,
   // so the lower hand ducks under it while the column changes sign.
   const duck=over?0:.177+0.018*sm(0,.86,dir*(o.posture?.bank||0))+.069*sm(-.9,1.28,-dir*s);
   const radial=H.RR+(over?.036-.014*lift:.015)*lift+(side>0?.006*this.oneHand*this.oneHand:0);
   const x=radial*Math.cos(angle);
   const y=radial*Math.sin(angle)-duck*lift;
   return {angle,lift,over,x,y,z:(over?.115-.011*lift:.122)*lift};
  };
  const right=hand(1,p.handR),left=hand(-1,p.handL);
  // Roll the wrists around the rim before the forearms meet. Separate the
  // elbow paths too, so the cuffs and the wider sleeves have clearance.
  // A shallow pass can land without crossing. Keying the shoulder
  // height to the animation stage still stacked both elbows, then
  // snapped them apart as soon as stage returned to zero. Use the
  // separation of the actual grips to start and finish the roll.
  const crossingArc=passHands?sm(1.86,3.44,left.phi+right.phi):1;
  const stack=sm(.44,.82,stage)*(1-sm(1.23,1.68,stage))*crossingArc;
  // Relax individual digits as the rim slides. The middle fingers stay
  // hooked, and the support hand closes when its partner leaves to shift.
  const cuffTurn=o.activity==='cuff'?sm(.08,.44,o.actTime)*(1-sm(.54,1.05,o.actTime))*(1-o.actExit):0;
  const velocity=(column-prevSteer)/Math.max(.001,dt);
  const curl=(hand,side)=>{
   const u=hand.material.uniforms;
   const pull=sm(-1.8,1.8,side*velocity);
   const slide=sm(.28,1.18,Math.abs(s))*sm(.2,5,Math.abs(velocity));
   const guide=side===this.guide;
   const styleSlide=(side<0?routine?.left:routine?.right)?.slide||0;
   const slideOpen=Math.max((side<0?left:right).feed||0,styleSlide*.69,(guide?this.sweep*.69:this.glide)*(1-sm(.02,.43,stage)));
   const loose=side>0?this.oneHand:0;
   // Keep the smoking pinch stationary. Only the free digits soften.
   const smoke=style===6&&side<0&&!o.activity&&!o.road&&!stage&&!shifting&&!rest?
    .5+.5*Math.sin(2.16*time+.5*Math.sin(time)):0;
   const floating=loose+.12*smoke*(1-brace);
   const catchLoad=this.grab*(guide?.48:1)+.29*(reaction?.recoil||0)+.17*Math.abs(side<0?reaction?.left||0:reaction?.right||0);
   const calm=(1-brace)*(1-sm(.07,.42,Math.abs(s)));
   const trait=style===1?pressure*.23+.11*(reaction?.tension||0):style===2?.12:style===3?-.10*calm:0;
   const release=slide*mix(.28,1,pull)*(1-.42*pressure)*(1-slideOpen);
   // Keep the palm heel on the moving rim. The guide hand retains
   // a hook with its middle finger. Catch with the other palm first.
   u.uFlex.value.y=cl((u.uFlex.value.y+trait)*(1-.86*slideOpen)*(1-.82*floating)+catchLoad*.58+(side<0?.29*this.oneHand:0),0,1);
   const adjust=pressure<.34&&!stage&&!shifting&&!rest&&!this.catchTime?settleGrip(o,style,side):0;
   (side>0?right:left).adjust=adjust;
   const relax=(1-.86*brace);
   const settle=relax*(1-sm(.04,.78,Math.abs(s)))*(1-.83*pressure);
   u.uFlex.value.z=pressure<.34&&side>0&&!stage&&!shifting&&rc<.01&&!this.catchTime&&
     (!rest||rest===1)&&Math.abs(s)<.22?indexTap(o,style):0;
   const support=side<0?1-rc:1;
   const approach=(old,target,rate)=>mix(Number.isFinite(old)?old:0,cl(target*support,0,1),
    this.cutHands||!dt?1:1-Math.exp(-rate*dt));
   const f=u.fingers.value;
   // A short ripple from little finger to index as the palm settles.
   const beat=o.activity==='beat'?(o.actTime||0)*2.1:0;
   if(side>0&&beat&&!shifting&&!stage&&pressure<.34&&!reaction?.hold)u.uFlex.value.z=sm(.12,.57,beat%1)*(1-sm(.62,.86,beat%1))*(1-(o.actExit||0));
   const ready=o.driveTime<0&&!o.road&&!Number.isFinite(o.gesture)?sm(-3.4,-2.91,o.driveTime)*(1-sm(-2.9,-2.25,o.driveTime)):0;
   const flex=adjust*(1-.7*brace)+ready*(side>0?1:.46)+(side>0?.53*cuffTurn:0);
   // Outer digits lock first, then middle, index, and finally thumb.
   // Retain a middle-finger hook even at maximum column speed.
   // The marker under the hand rolls between the two pads on
   // departure and return. Yield with the unloaded pair of digits.
   const pad=cl(((side<0?left:right).roll||0)/.15,-1,1)*(1-slideOpen);
   const grip=(base,open,delay)=>base+open*sm(delay,.95,slideOpen)+pad*(delay-.16);
   f.x=approach(f.x,grip((.06+loosen)*settle+.32*release+.17*flex+.39*loose,.57,.03),23);
   f.y=approach(f.y,grip(.025*settle+.095*release+.11*flex+.26*loose,.25,.12),27);
   f.z=approach(f.z,grip(.045*settle+.16*release+.32*flex+.32*floating,.43,.22),35);
   f.w=approach(f.w,grip((.10+loosen)*settle+.43*release+.51*flex+.54*floating,.61,.32),42);
   u.thumb.value=approach(u.thumb.value,grip(.06*settle+.27*release+.085*adjust+.16*loose,.37,0),18);
  };
  curl(p.handL,-1);curl(p.handR,1);
  this.gripAdjust=Math.max(left.adjust,right.adjust);
  const rim=h=>W.clone().multiply(B.makeTranslation(h.x,h.y,h.z)).multiply(A.makeRotationZ(h.angle));
  // Bring the elbow forward and inward as the hand goes over the wheel.
  const elbow=(side,ang)=>{
   const lift=Math.sin(ang.angle);
   const layer=(ang.over?1:-1)*stack;
   return [side*(.215+.10*Math.abs(Math.cos(ang.angle))),-.35+.08*lift+.14*layer,.055-.10*lift+.165*layer];
  };
  const El={r:elbow(1,right),l:elbow(-1,left)};
  for(const e of [El.l,El.r]){
   e[0]+=(o.posture?.right||0)*.72;
   e[1]+=o.posture?.shoulderLift||0;
   e[2]-=(o.posture?.forward||0)*.67;
  }
  El.r[0]+=.085*picking;El.r[2]-=.055*picking;
  const stagger=sm(.25,.81,stage)*(1-sm(1.36,1.81,stage))*crossingArc;
  const lag=dt&&!o.resetHands?Math.exp(-dt*(passHands?62:25))*(1-.42*sm(.75,.97,stage)*(1-sm(1.06,1.27,stage)))*sm(.02,.18,stage)*(1-sm(1.78,2,stage)):0;
  const layerFor=ang=>(ang.over?1:-1)*stagger;
  // the forearm carries straight on from the hand; the wrist may only give a little (natural range, never a hinge)
  const arm=(q,m,wl,el,k)=>{
   const wr=new T.Vector3(...wl).applyMatrix4(m),e=m.elements,ax=new T.Vector3(e[4*k.i]*k.s,e[4*k.i+1]*k.s,e[4*k.i+2]*k.s).normalize();
   const d=new T.Vector3(...el).sub(wr);const L=cl(d.length(),.24,.36);d.normalize();
   const an=Math.acos(cl(d.dot(ax),-1,1)),mx=20*R;
   if(an>mx){d.lerp(ax,1-mx/an).normalize();let g=0;while(Math.acos(cl(d.dot(ax),-1,1))>mx+.01&&g++<8)d.lerp(ax,.15).normalize();}
   this.bend=Math.max(this.bend||0,Math.acos(cl(d.dot(ax),-1,1))/R);
   const up=new T.Vector3(0,1,0),x=up.clone().cross(d).normalize(),y=d.clone().cross(x);
   const M2=new T.Matrix4().makeBasis(x.multiplyScalar(.82),y.multiplyScalar(.82),d.multiplyScalar(L/.30));M2.setPosition(wr);this.set(q,M2);
   const u=q.material.uniforms;
   u.pickupBlend.value=q===p.slR?picking:0;
   const side=q===p.slR?1:-1;
   const layer=layerFor(side>0?right:left);
   // Use the v62 sleeve direction to tuck the elbow, without scaling the
   // bones. Ease back to the prop pose as the fingers release the rim.
   const slope=Math.atan2(-d.y,Math.max(.15,d.x*side));
   const release=stage?0:(side>0?p.handR:p.handL).material.uniforms.releaseGrip.value;
   // From the driver's own eyes the right elbow hangs down beside the ribs
   // like the left one, a little closer to him, so that the gear lever shows
   // to the right of the forearm. Never carried out to the side: that looks
   // like somebody elbowing his passenger.
   const out=side>0&&!o.posture?.anchors?(1-sm(.3,1.6,Math.abs(this.travel)))*(1-Math.abs(layer))*(1-this.reach):0;
   const airy=side>0?this.airy=mix(this.airy??out,out,dt>0?1-Math.exp(-dt*7):1):0;
   const relaxed=mix(mix(-1.13-.16*cl(slope-.5,-.6,.6),-.79,release),-1.28,airy);
   // Let the leading elbow clear the other cuff near centre, then
   // tuck it back beside the ribs as the driver settles at deep lock.
   // Keep the inside elbow near the ribs as the upper body shifts.
   // Moving the pole around the wrist avoids sliding a closed grip.
   const inside=sm(0,.89,(o.posture?.bank||0)*side)*sm(1.37,1.86,lock);
   const angle=mix(relaxed,-.895-.045*sm(1.76,2.18,lock)-.19*inside-.08*slope,Math.max(0,layer));
   // Draw the near elbow behind the switch as the wrist turns over.
   // Keep the shoulder and both lengths in the same two-bone solve.
   const tuck=side<0?sm(.15,.89,this.press):0;
   const flare=sitGrip?wristRest[o.habit][+(side>0)][2]:0;
   // Let the shoulder follow the seated eye back as the hand lowers
   // to the pocket. Otherwise an isolated upper sleeve appears in
   // front of the lens after the cuff has already left the picture.
   const split=o.car?.relight?.rolling;
   const time=split&&side>0?o.gesture-DRAW.held:o.gesture;
   const pocketing=this.mouth?.lower&&release&&time>0&&time<(side<0?.90:2.62);
   const collecting=!split&&side<0&&o.habit==='okami'&&!o.road&&o.gesture>=TURN_HAND&&o.gesture<3.16?
    1-sm(2.82,3.16,o.gesture):0;
   // The cockpit eye is behind the head. The grip still needs to
   // come up to the bottom of that view. Follow the lens as the
   // fingers come close, on the way back as well as on the way up.
   const smoke=o.habit==='okami'&&!boarding&&!rest&&!tuck&&
    (side<0?o.road>0||split||exchange?.left>0||collecting:exchange?.right>0);
   // On a stationary light, start on the baked hand's last elbow
   // plane. Wait for the new wrist to rotate before steering that plane.
   const pickup=collecting?sm(TURN_HAND,2.665,o.gesture)*(1-sm(2.77,3.04,o.gesture)):1;
   // Across the fast cheek-to-rim arc the shoulder travels with the
   // wrist over the whole reach. A short depth gate snaps the elbow back
   // while the palm still looks steady at the top of the wheel.
   const match=smoke?pickup*sm(.08,.92,release)*sm(-.442,-.142,wr.z):0;
   const back=Math.max(pocketing?sm(-.35,-.07,wr.z)*.228:collecting?lightShoulder(wr)*collecting:0,
      match*mix(side<0?.198:.166,.264,sm(-.13,.10,wr.z)));

   const through=side>0?right:left;
   const correction=through.fit||0;
   const move=1-sm(.01,.34,side<0?Math.max(this.press,rest):rc);
   const draw=(through.draw||0)*correction;
   const pole=mix(mix(angle+sitGrip*1.56*(flare-.334),through.pole||-1.14,correction),-1.85,tuck);
   fitSleeve(u.pickupArm.value,wr,side,picking,o.posture,layer,side<0?rest:0,lag,
     collecting?mix(pole,-.79-.12*sm(-.39,-.195,wr.y),collecting):pole,back+draw*move,o.posture?.anchors,!!passHands,ax,.94*match);
   // Transport the forearm direction, never stretch either bone to
   // meet a hand on the moving door.
   if(boarding?.borrowArms){
    const reach=this.doorReach[+(side>0)]
    if(reach.weight){
     const j=u.pickupArm.value.elements
     const elbow=new T.Vector3().fromArray(j,3)
     const shoulder=new T.Vector3().fromArray(j,6)
     const k=reach.weight
     elbow.sub(wr).normalize().lerp(reach.fore,k).normalize()
     // The elbow follows the rolling palm midway through the release.
     elbow.lerp(ax,1.54*k*(1-k)).setLength(.28).add(wr)
     shoulder.sub(elbow).setLength(.32).add(elbow)
     elbow.toArray(j,3)
     shoulder.toArray(j,6)
    }
   }
   const roll=(side>0?right:left);
   const cuff=side>0?cuffTurn:0;
   const twist=.43*cuff+side*(.27*Math.sin(roll.angle)+.13*roll.lift+.18*layer)+
     .14*Math.tanh(velocity/5)+(o.posture?.rag||0)*side+(side>0?-.34*rc:.31*rest);
   u.twist.value=mix(u.twist.value,twist,1-Math.exp(-dt*18));
   const load=cl(Math.abs(velocity)*.044+tension*.3+brace*.47,0,1);
   u.uFlex.value.set(.1+.9*cl((.36-L)*6+an*.34+load*.48+cuff*.44,0,1),side<0?wind:0,o.driveTime??this.U.uTime?.value??0);
  };
  // hand on the rim: free to turn about the rim itself, so it always faces its own elbow
  const grip=(ang,el,side)=>{
   const f=rim(ang);
   const e=new T.Vector3(...el).applyMatrix4(f.clone().invert());
   // Account for the offset from the centre of the grip to the wrist.
   const e2=Math.hypot(e.x,e.z);
   // Roll the wrists apart as the cuffs pass. The pivot stays on the rim.
   // When the rim has already spun the other way, give the lower
   // arm room to come back underneath the upper sleeve.
   const pass=0.52*sm(1.3,2.6,-dir*s)*sm(.13,.9,-dir*(o.posture?.bank||0))+(1-sm(1.2,1.85,crossedLock))*(1+.46*sm(.5,1.6,-dir*s));
   const yaw=softLimit(Math.atan2(e.x,e.z)-Math.asin(cl(this.rimWrist[0]/e2,0,.95)),-1.35,1.15,.19)+(ang.over?(.16+.215*pass):(-.16-.265*pass))*stack;
   // Seen from the side the shoulder sits lower than the virtual eye.
   // Rotate around the contact instead of hinging at the wrist seam.
   const pitchLimit=o.posture?.anchors&&!passHands?.73:.21;
   const pit=-pitchLimit*Math.tanh(Math.atan2(e.y,e2)/pitchLimit);
   // Filter only the wrist angles in grip space. Keep the palm pivot
   // fixed to the leather, and roll the knuckles out while airborne.
   const slot=side>0?1:0;
   const joint=this.wrists[slot]??={yaw,pit,load:0};
   const load=side*Math.tanh(velocity/6);
   joint.load=mix(joint.load,load,1-Math.exp(-15*dt));
   const flex=ang.lift*(ang.over?1:-1);
   const ease=actor&&o.quiet&&!shifting&&!stage&&!rest?1-sm(.03,.25,Math.abs(s)):0;
   const time=o.driveTime??o.clock??0;
   const adjust=style===5?.044*Math.sin(time*1.35):style===4&&side<0?.09*Math.sin(time*3.2):0;
   const free=Math.max(ang.feed||0,side===this.guide?this.sweep*.69:this.glide);
   const strike=side<0?o.posture?.wristL||0:o.posture?.wristR||0;
   const elevation=sitGrip?parked[slot]:0;
   const y=yaw-.36*sitGrip+.018*strike+.10*(side>0?this.oneHand:0)+side*(.14*free-.052*this.grab)+side*.095*ang.adjust+.06*joint.load+.12*flex+ease*adjust;
   const x=pit+.47*(ang.roll||0)+side*(.34+.24*elevation)*sitGrip-.047*strike+(side>0?.11*cuffTurn:0)+(o.posture?.roadKick||0)*1.6-.088*free+.048*this.grab-.034*ang.adjust+.045*joint.load-.09*flex;
   const follow=dt>0?1-Math.exp(-dt*(26+22*stack+39*Math.min(1,Math.abs(strike)))):1;
   const hold=(d,m)=>m*Math.tanh(d*(1-follow)/m);
   joint.yaw=y+hold(joint.yaw-y,.15);
   joint.pit=x+hold(joint.pit-x,.11);
   // hand axes in the rim frame: z = towards the forearm, y = thumb side along the rim
   f.multiply(new T.Matrix4().makeRotationY(joint.yaw)).multiply(new T.Matrix4().makeRotationX(joint.pit));
   if(!passHands&&ang.lift>0){
    // Off the rim, let the palm unfold about its own wrist. Sample the
    // elbow on a copy so the damping history only advances once. Do this
    // before attaching props and taper to zero at both grip contacts.
    const wr=new T.Vector3(...this.rimWrist);
    if(side<0)wr.y=-wr.y;
    wr.applyMatrix4(f);
    const trial=joint.trial??=new T.Matrix3();
    trial.copy((side>0?p.slR:p.slL).material.uniforms.pickupArm.value);
    fitSleeve(trial,wr,side,picking,o.posture,layerFor(ang),side<0?rest:0,lag,-1.11,0,o.posture?.anchors,!!passHands);
    followForearm(f,wr,trial,.52*ang.lift);
   }
   if(passHands)alignPass(this,f,joint,ang,side,W,layerFor(ang),side<0?right:left,
      picking,o.posture,side>0?rc:rest,dt);
   else if(this.onRack&&!boarding&&!o.posture?.anchors&&o.car?.tr?.kit){
    // A city grip uses its own heights. Aim along the same bent
    // forearm, without indexing the mountain hand-over-hand path.
    ang.phi=side<0?Math.PI-ang.angle:ang.angle;
    alignPass(this,f,joint,ang,side,W,0,noPartner,picking,o.posture,Math.max(side>0?rc:rest,this.sitDown||0),dt);
   }
   return f;
  };
  {
   const l=grip(left,El.l,-1),u=p.handL.material.uniforms;
   if(rest>0){
    // Forearm along the driver's window sill, the hand lying on the top of the door below the mirror.
    const smoking=o.habit==='okami';
    const palm=smoking?new T.Vector3(-.68,-.33,-.38):new T.Vector3(-.492,-.131,-.520);
    const sill=new T.Vector3(-.545,-.118,-.170);
    const z=sill.clone().sub(palm).normalize();
    const x=new T.Vector3(-.18,1,0);x.addScaledVector(z,-x.dot(z)).normalize();
    const y=z.clone().cross(x);
    const rot=new T.Quaternion().setFromRotationMatrix(l);
    rot.slerp(new T.Quaternion().setFromRotationMatrix(A.makeBasis(x,y,z)),smoking?sm(.29,1,rest):sm(.10,.92,rest));/* the smoker's wrist follows his arm out, not the other way round */
    const pos=new T.Vector3().setFromMatrixPosition(l).lerp(palm,rest);
    const arc=Math.sin(Math.PI*rest);
    // Clear the glass with the high part of the arc on the door
    // side. Turn onto the rim gradually as the steering hand comes
    // down; a tight, high hook here made both velocities add up.
    const sillLift=smoking?mix(.127,.249,sm(.14,.71,rest)):.040;
    pos.y+=sillLift*arc;pos.z+=.062*arc;
    l.makeRotationFromQuaternion(rot).setPosition(pos);
    El.l=El.l.map((v,i)=>mix(v,sill.getComponent(i),rest));
    if(smoking){
     // The palm clears the glass first. Turn the knuckles down only
     // once the forearm has come to rest on the open sill.
     const wr=new T.Vector3(...this.rimWrist).applyMatrix4(leftMirror).applyMatrix4(l);
     const trial=this.sillTrial??=new T.Matrix3();
     fitSleeve(trial,wr,-1,picking,o.posture,0,rest,0,-.86,0,o.posture?.anchors);
     followForearm(l,wr,trial,sm(.006,.21,rest)*(.85-.53*sm(.62,.98,rest)));
    }
    u.releaseGrip.value=sm(0,.24,rest);
   }
   pressWindow(this,o,l,u,El);
   idleLeft(this,o,l,u,El);
   personalProp(this,o,-1,l,u,exchange);
   if(exchange&&o.habit==='kitsune'&&o.activity==='drink')snackPose(this,'pop',1.86,0);
   if(boarding?.borrowArms)doorHand(this,boarding,l,u,-1);
   if(!wheelSmoke(this,o,l,u,El,exchange))guideGrip(this,l,u);
   l.multiply(A.makeScale(1,-1,1));
   this.set(p.handL,l);u.wrist.value.fromArray(this.rimWrist);
   arm(p.slL,l,this.rimWrist,El.l,{i:2,s:1});
  }
  // right hand: opens off the rim, crosses to the lever with open fingers, comes down on the knob from above and closes round it.
  // Once there it belongs to the lever and tilts with it.
  {const V=(x,y,z)=>new T.Vector3(x,y,z);const r=grip(right,El.r,1);const lr=new T.Matrix4().extractRotation(lv);const kp=this.knob.clone().applyMatrix4(lv);if(o.selector)kp.copy(o.selector);
   const k0=o.selector||V(...H.LP).add(this.knob);const ek=V(.270,-.330,.200);
   const dz=ek.clone().sub(k0).normalize();dz.y+=.06;dz.normalize();const uy=V(.06,1,0);uy.addScaledVector(dz,-uy.dot(dz)).normalize();const k=new T.Matrix4().makeBasis(uy,dz.clone().cross(uy),dz);k.premultiply(lr);k.setPosition(kp);
   const pr=V(),qr=new T.Quaternion(),ss=V(),pk=V(),qk=new T.Quaternion();r.decompose(pr,qr,ss);k.decompose(pk,qk,ss);const e_=r.elements,f_=k.elements;const X=(e,x,z)=>V(e[0]*x+e[8]*z,e[1]*x+e[9]*z,e[2]*x+e[10]*z);
   // A low grip needs to clear the left side of the knob first. Then
   // let the pads travel above the gate, even if the wheel is still
   // turning. Close after the thumb clears the far side on the way down.
   const a1=pr.clone().add(X(e_,.050,.052)),a2=pk.clone().add(X(f_,.052,.022));
   // From the lower half of the rim the reach is longer. Use a
   // shallower arc to clear the gate. A high grip already has the
   // clearance, so the fingers don't have to lift a second time.
   const far=sm(.20,.281,pk.x-pr.x);
   const highGrip=sm(.05,.119,pr.y-pk.y);
   const u=rc-.021*far*sm(.15,.45,rc)*(1-sm(.45,.79,rc));
   const w1=sm(0,.34,u),w2=sm(.077,.91,u),w3=sm(.70,.975,u);
   const P=pr.clone().lerp(a1,w1).lerp(a2,w2).lerp(pk,w3);
   const high=sm(0,.33,u)*(1-sm(.33,.72,u));
   P.y+=.008*Math.sin(Math.PI*w2)+(.11-.022*far)*high*(1-highGrip);
   P.x-=(.052-.031*far)*mix(1,.24,highGrip)*sm(0,.245,u)*(1-sm(.25,.57,u));
   P.x+=.004*sm(.665,.84,u)*(1-sm(.845,.965,u));
   P.z-=.006*sm(.68,.85,u)*(1-sm(.87,.965,u));
   P.z+=.014*high+.004*sm(0,.21,u)*(1-sm(.21,.45,u));
   const overhead=sm(.24,.48+.091*far,u)*(1-sm(.61,.78,u));
   P.y+=Math.max(0,pk.y+.092-.011*far-P.y)*overhead;

   // Follow the knob with the heel of the hand through neutral and the detent.
   const gate=o.gate||0, push=o.row||o.a, across=o.column??o.b;
   // The palm heel pushes odd gears. Hook the fingers and roll the
   // forearm for even gears. Keep the pivot on the moving knob.
   qk.multiply(new T.Quaternion().setFromEuler(new T.Euler(
    .09*o.a+.108*push+.053*gate*push,-.08*o.b-.12*across,.08*o.a+.073*push)));
   p.handR.material.uniforms.uFlex.value.y+=rc*(.24+gate*.63);
   qr.slerp(qk,sm(.11,.83,u));
   if(easy.lap>0)toLap(T,o.habit,easy.lap,P,qr,X(e_,.35,.94).normalize());
   const m=new T.Matrix4().compose(P,qr,V(1,1,1));
   const hand=p.handR.material.uniforms;
   const x2=sm(.36,.76,u)*(1-easy.lap);
   const y2=mix(sm(.05,.37,u)*(1-sm(.755,1,u)),.72,sm(.06,.5,easy.lap));
   const wl=[0,1,2].map(i=>mix(mix(this.rimWrist[i],this.shiftWrist[i],x2),this.shiftWrist[i],y2));
   const pole=[mix(El.r[0],ek.x,rc),mix(El.r[1],ek.y,rc)+.022*Math.sin(Math.PI*Math.pow(rc,.6)),mix(El.r[2],ek.z,rc)];
   if(rc>0&&!easy.lap&&!boarding?.borrowArms){
    // A shift pivots around the knob. Its heel-to-knuckle axis was
    // authored for a fixed seat. Turn it towards this driver's elbow
    // before solving the final cuff. Keep the palm centre on the gate.
    const wrist=V(...wl).applyMatrix4(m);
    const trial=this.leverTrial??=new T.Matrix3();
    fitSleeve(trial,wrist,1,picking,o.posture,layerFor(right),0,0,-1.13,0,o.posture?.anchors,!!passHands);
    const dir=V().fromArray(trial.elements,3).sub(wrist).normalize();
    const axis=V().setFromMatrixColumn(m,2).normalize();
    const align=this.leverTurn??=new T.Quaternion();
    align.setFromUnitVectors(axis,dir);
    qr.premultiply(qk.identity().slerp(align,.60*sm(0,.31+.075*far,rc)));
    m.makeRotationFromQuaternion(qr).setPosition(P);
   }
   ignite(this,o,m,El,hand);
   liftCup(this,o,m,El,hand);
   personalProp(this,o,1,m,hand,exchange);
   if(boarding?.borrowArms)doorHand(this,boarding,m,hand,1);
   if(!takeRight(this,o,m,hand,El,exchange))guideGrip(this,m,hand,rc,far);
   this.set(p.handR,m);
   hand.m2.value.set(x2,y2);
   hand.wrist.value.fromArray(wl);
   arm(p.slR,m,wl,pole,{i:2,s:1});
  }
  if(o.habit==='okami'&&this.props){
   // The hand can already be back on the wheel or lifting the cup.
   // Keep exhaled smoke independent from the ember trail and hand pose.
   const age=o.car?.exhaleTime??((o.road||0)-DRAW.exhale);
   const draft=windowDraft(o.car?.spd||0,this.U.uWindow.value);
   poseBreath(this.props.breath,age,this.mouth.at,draft,reaction);
  }
  showDrink(this,this.drinkPose,o.posture,this.toLips);
  poseWatch(this,()=>watchMetal(this),o,dt);
  // the charm swings with the car
  const q=this.pen,k=o.dt>0?Math.min(o.dt,.03):0;q.vx+=(wind*(3+2*Math.sin((this.U.uTime?.value||0)*11))-o.ay*.9-q.x*78-q.vx*1.3)*k;q.vz+=(o.ax*.9-q.z*78-q.vz*1.3)*k;q.x=cl(q.x+q.vx*k,-1,1);q.z=cl(q.z+q.vz*k,-1,1);if(p.fig&&this.kit?.h.sty.fig){const f=this.nod||(this.nod={x:0,z:0,vx:0,vz:0});f.vx+=(o.ay*2.1-f.x*310-f.vx*3.4)*k;f.vz+=(-o.ax*2.1-f.z*310-f.vz*3.4)*k;f.x=cl(f.x+f.vx*k,-.34,.34);f.z=cl(f.z+f.vz*k,-.34,.34);this.set(p.fig,new T.Matrix4().makeTranslation(...this.kit.h.sty.fig).multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(f.z,0,-f.x,'YXZ'))));}
  this.set(p.charm,new T.Matrix4().makeTranslation(...H.mc).multiply(A.makeRotationFromEuler(new T.Euler(q.z,q.x*.6,q.x,'YXZ'))));for(const n of['shell','face','mir','dm','bonnet','wiper','soft','race','cage','aux'])if(p[n]&&!p[n].userData.k){p[n].userData.k=1;this.set(p[n],new T.Matrix4());}}
 /** place the cabin: m = matrix of its origin in the world */
 place(m){this.U.uCab.value.copy(m);const i=new T.Matrix3().setFromMatrix4(m).transpose();this.U.uInv.value.copy(i);this.U.uSunL.value.copy(this.U.uSunDir.value).applyMatrix3(i).normalize();}
}
