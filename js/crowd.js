// 路上的人。跟六位主角同一枝筆：墨線、半垂的眼、兩段的影子；每個人有自己的年紀、髮型、衣服和手上在做的事
// The people of a town, drawn with the pen the six were drawn with. Twenty-five of them, each in three sizes, four sets of clothes, several faces; who stands where, and how he walks, is in folk.js.
import * as T from '../lib/three.module.min.js'
import {VCOM,FCOM} from './glsl.js'
import {habitOf,streetMotion,shoeContacts} from './street-motion.js'
import {PARTY,armsOf} from './party-pose.js'
import {audienceMesh} from './crowd-arms.js'
import {riderGrip} from './rider-grip.js'
import {riderKit} from './rider-kit.js'
import {streetHands} from './street-hands.js'
import {portrait,fitProfile,streetFaces,faceColumns} from './town-head.js'
import {fitMask} from './street-mask.js'
import {hairInk} from './hair-sweep.js'
import {combTown} from './town-hair.js'
import {fitTown,townCut} from './town-fit.js'
import {tailor,streetOutfit} from './town-tailor.js'
import {townInk,clothPaint} from './town-ink.js'
import {poseRow,POSE_COLUMNS,ROW} from './spectator.js'
// The pattern includes a hidden waistband. On the untucked shirts it
// can be wider than the hem (especially the work vest). Fit only that
// band under the cloth, not the thighs or the pleats. Keep the pressed
// seams on the same surface. Do this once, at all three distances.
function tuckWaist(a,P,G,scale){
 if(/^(dog|cat|sit|ride)/.test(a.n))return P
 let hem=2
 for(let k=0;k<P.length;k+=4){
  if(G[k]===0&&P[k+3]===3)hem=Math.min(hem,P[k+1]*scale)
 }
 if(hem<.7||hem>1)return P
 const out=P.slice()
 for(let k=0;k<P.length;k+=4){
  if(G[k]!==1&&G[k]!==2&&G[k]!==6||P[k+3]!==4&&P[k+3]!==11)continue
  const t=Math.min(1,(P[k+1]*scale-hem+.105)/.11)
  if(t<=0)continue
  const amount=t*t*(3-2*t)
  out[k]=Math.round(P[k]*(1-amount*.141))
  out[k+2]=Math.round(P[k+2]*(1-amount*.114))
 }
 return out
}
export const FREE=40                                        // that many may be moved about by the game itself: riders, people at a crossing
const lin=c=>Math.pow(c/255,2.2)
const VS=(get,line)=>VCOM+get+`uniform sampler2D uWho,uPal;uniform highp sampler2D uLMs,uLMa,uLM2;uniform highp vec4 uTk;uniform vec4 uLmSel;in vec4 position;in vec4 aN;in vec4 aG;uniform vec4 uJa,uJb;uniform vec3 uHd,uTone[10];uniform float uSc,uRow,uFN;uniform int uDo;
out vec4 vN;out vec3 vP,vC,vE;out float vSh;flat out vec4 vF;flat out int vM,vPt;flat out vec2 vS;
uniform vec4 uWind;in vec4 aHair;out vec4 vHair;
void bend(inout vec3 p,inout vec3 n,vec2 o,float a){float c=cos(a),s=sin(a);vec2 q=p.yz-o;p.yz=o+vec2(q.x*c+q.y*s,q.y*c-q.x*s);q=n.yz;n.yz=vec2(q.x*c+q.y*s,q.y*c-q.x*s);}
vec2 luv(vec2 q){float r=floor(q.x/512.);return vec2((q.x-r*512.)/512.,(r*113.+56.5+clamp(q.y,-13.8,13.8)*4.)*uTk.w);}
${streetMotion}
// Rotate a section about its socket without changing its thickness.
vec3 alignBone(vec3 x,vec3 a,vec3 b){
 vec3 v=cross(a,b);
 return x+cross(v,x)+cross(v,cross(v,x))/(1.+dot(a,b));
}
${PARTY}
// Keep the original atlas coordinates, including brows, lids and
// mouth, while fitting hair, ears and hats together in model space.
uniform vec4 uShape;
vec3 fittedHead(vec3 p){return (p-uHd)*uShape.xyz+uHd-vec3(0.,uShape.w,0.);}
// A static rider belongs to the parked scooter mesh. The moving ones
// have their own steering and stop blend, but all still use their
// personal look-ahead. Nothing below the collar moves off the scooter.
void riderCheck(inout vec3 p,inout vec3 n,float stop){
 vec4 cue=texelFetch(uTask,ivec2(fI&127,fI/128),0);
 if(cue.x<.5)return;
 float t=clamp((uTime-cue.y)*cue.z,0.,1.);
 vec4 body=taskKey(t,floor(cue.x),0.);
 float focus=mix(.19,1.,stop)*(1.-4.*fract(cue.x));
 float turn=body.x*cue.w*focus*.508;
 vec3 hub=uHd-vec3(0.,.094,.02);
 p.xz=hub.xz+turn2(p.xz-hub.xz,turn);n.xz=turn2(n.xz,turn);
 bend(p,n,hub.yz,-body.y*.49*focus);
 vLook.y=clamp(vLook.y+.75*turn,-.39,.39);
}
void scooter(inout vec3 p,inout vec3 n,int m,int g,float t){
 // Bind hands to the two grips. The sleeve follows the wrist.
 if(g==3||g==4){
  // The knitted band covers the end of the sleeve. Ease in the
  // underlying cloth so the two surfaces do not fight at the seam.
  if(m==3&&p.z>.405){
   vec2 axis=vec2(.280*sign(p.x),1.043);
   p.xy=mix(p.xy,axis,.27*smoothstep(.405,.457,p.z));
  }
  float grip=m==0?1.:smoothstep(.17,.50,p.z);
  p+=grip*vec3(.007*sign(p.x),.020,.022);
  float a=fW.w*(m==0?1.:smoothstep(.016,.504,p.z));
  mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));
  p.z-=.655;p.xz=R*p.xz;p.z+=.655;n.xz=R*n.xz;
 }else if(g==5){
  // A rider waiting at a light checks one side, pauses, then looks
  // back up the lane. The stop blend comes from the feet, so the
  // helmet turns back to the bars before the scooter gains speed.
  float waiting=smoothstep(.3,.94,t);
  float beat_=fract(uTime/(6.11+3.7*fB.g)+fB.g);
  float side=fB.g<.5?-1.:1.;
  float check=beat(beat_,.127,.202,.29,.385)-.47*beat(beat_,.562,.617,.669,.766);
  float a=clamp(.56*fW.w+.36*fW.y,-.35,.35);
  a+=waiting*side*.319*check;
  vLook.x=beat(beat_,.362,.397,.401,.427);
  vLook.y=clamp(vLook.y-side*.22*waiting*beat(beat_,.106,.153,.28,.345),-.39,.39);
  bend(p,n,uHd.yz-vec2(.11,.018),waiting*(-.043*check+.022*sin(12.56*beat_)));
  mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));
  p.xz=R*p.xz;n.xz=R*n.xz;
 }else if(m==4||g==1||g==2||(m==11&&p.y<.897&&g==0)){
  // The trouser ink shares the same shin and thigh transforms.

  float side=p.x<0.?-1.:1.;
  t+=.30*side*t*(1.-t); // offset the steps, same path and endpoints
  float f=t*t*(3.-2.*t);
  p.x*=side;n.x*=side;
  // Ankle clears the footboard before the boot drops. Knee follows
  // the pole in front of the hip. Blend around both trouser folds.
  float lift=sin(PI*t),outward=sin(1.570796*min(1.,t/.63));
  vec3 hip=vec3(.108,.805,-.003),knee=vec3(.152,.790,.395),ankle=vec3(.155,.386,.389);
  vec3 H=hip+vec3(0.,-.015,.022)*t*t;
  // Rest the whole sole on the board and then on the road.
  vec3 A=vec3(.108+.197*outward,.414-.344*f+.083*lift,.357-.087*t+.080*lift);
  vec3 d=A-H,dir=normalize(d),pole=vec3(.067+.055*t,0.,.397);
  float along=.5*(length(d)+.005621/length(d));
  vec3 K=H+dir*along+normalize(pole-dir*dot(pole,dir))*sqrt(max(0.,.164025-along*along));
  if(g==1||g==2){
   p+=A-ankle;
  }else{
   vec3 thigh=normalize(K-H),shin=normalize(A-K),u=normalize(knee-hip),v=normalize(ankle-knee);
   float m0=1.-smoothstep(.667,.89,p.y+.36*max(.0,.38-p.z));
   float m1=1.-smoothstep(.404,.61,p.y);
   float bind=smoothstep(.025,.19,p.z);
   vec3 a=alignBone(p-hip,u,thigh)+H,b=alignBone(p-ankle,v,shin)+A;
   p=mix(mix(p,a,bind),mix(b,p+A-ankle,m1),m0);
   n=normalize(mix(mix(n,alignBone(n,u,thigh),bind),mix(alignBone(n,v,shin),n,m1),m0));
  }
  p.x*=side;n.x*=side;
 }
 // Weight shifts into the fork and settles back with braking.
 // Isolate the planted hands, saddle and legs from chest motion.
 if(g!=1&&g!=2&&m!=4&&p.y>.86){
  float upper=smoothstep(.86,1.10,p.y);
  if(g==3||g==4)upper*=1.-smoothstep(.043,.352,vP.z);
  float tuck=(.062+.044*fB.g)*fB.r+.048*fB.b;
  bend(p,n,vec2(.868,.014),-upper*tuck);
  if(g==5)bend(p,n,uHd.yz-vec2(.11,-.033),.63*tuck);
  float air=sin(uTime*1.74+fB.g*29.);
  p.yz+=upper*t*vec2(.005*air,.004-.009*air);
 }
 // A scooter's rotation centre is the road, not the rider's hip.
 p.z-=.26;
 float c=cos(fW.y),s=sin(fW.y);
 p.xy=vec2(p.x*c+p.y*s,p.y*c-p.x*s);n.xy=vec2(n.x*c+n.y*s,n.y*c-n.x*s);
 c=cos(fW.z);s=sin(fW.z);
 p.yz=vec2(p.y*c-p.z*s,p.z*c+p.y*s);n.yz=vec2(n.y*c-n.z*s,n.z*c+n.y*s);
}
void main(){vec3 o=stand(),p=position.xyz*uSc,n=aN.xyz;vP=p;vM=int(position.w+.5);int g=int(aG.x*255.+.5);float w1=aG.y,w2=aG.z,sd=fract(float(fI)*.6180),t=uTime+sd*90.;vec4 who=floor(texelFetch(uWho,ivec2(fI%${128},fI/${128}),0)*255.+.5);bool step_=who.w>2.5&&who.w<3.5,free=who.w>.5&&who.w<2.5;bool rider=free&&fW.x<-.5;float cr=0.,ln=0.,lf=0.;
 // Masked and unmasked riders share the same rig and draw. Clip every
 // vertex of an unworn mask before any per-vertex pose work.
 if(vM==15&&g==5&&who.y!=24.&&who.y!=33.){gl_Position=vec4(2.,2.,2.,1.);return;}
 vHair=aHair;
 // Portraits share a skull and a skinning rig. Fit the jaw and cheek
 // below the ears, while leaving glasses, eyes and mask anchors fixed.
 // Use the original vP for the ink, which follows the deformed mesh.
 if(g==5&&vM==1&&who.y>=25.&&who.y<=34.&&who.y!=33.){
  vec3 d=p-uHd;
  float cheek=smoothstep(.015,.072,-d.y)*smoothstep(-.018,.023,d.z);
  float chin=smoothstep(.063,.129,-d.y);
  bool full=who.y==26.||who.y==28.||who.y==29.;
  bool fine=who.y==27.||who.y==32.;
  float width=full?.070:fine?-.066:who.y==31.?-.031:.012;
  float drop=full?-.006:fine?.006:who.y==31.?-.003:.001;
  p.x+=width*d.x*cheek;
  p.y-=drop*chin*cheek;
  p.z+=width*.028*chin*cheek;
 }
 if(g==5)p=fittedHead(p);
 vec3 bind=p;
 if(step_||rider){sd=fB.g;t=uTime+sd*90.;}
 // A close encounter on foot. Turn the head independently and
 // draw the elbow in on the side of the passer-by.
 bool passing=fW.x>.001&&fW.x<=.1;
 float notice=passing?(fract(640.*fW.x)-.5)/.48:0.;
 float nod=passing?(floor(640.*fW.x)-2.)/56.:0.;
 bool aside=passing&&fW.y<0.;
 if(step_||passing){fK=fW.y;fU=fW.z;if(fW.x<-.0005){/* gets into a car: how far the knees give way, how far he bends, how far the shins reach out */float q=-fW.x;ln=floor(q)/64.;cr=fract(q)*1.3;lf=fW.y;fK=0.;fU=0.;}}
 if(aside)fU=0.;
 // Walk the same stride on the scripted path and during a local detour.
 float stride=uGait.x;
 if(fW.x>.1&&stride>0.){
  float len=2.*fW.x/max(3.,floor(fB.r*255.+.5));
  fU*=.68/len;stride=len/fW.w;
 }else if((passing||step_)&&fW.y>=2.){
  stride=floor(.5*fW.y)*.001/fW.w;
  fK=mod(fW.y,2.);
  float pivot=floor((fU+.5)*.125);
  fTurn=pivot/1024.;fU-=8.*pivot;
  if(step_&&pivot!=0.)stride=0.;
 }
 float k=(free||aside)?0.:fK,sw=g==1||g==4?0.:PI;
 vLook=vec4(0.);
 float range=length(o-cameraPosition);
 bool walkingFigure=uHands.x>.5&&!free&&fW.x>=0.;
 bool activePose=walkingFigure&&range<23.;
 bool diner=uGait.x==0.&&uHands.x>.5;
 if(diner)tuckAtTable(p,n,sd);
 bool parked=who.w<.5&&uDo==5;
 if(g==5&&range<23.&&(rider||parked))riderCheck(p,n,parked?1.:-1.-fW.x);
 if(rider){scooter(p,n,vM,g,-1.-fW.x);}
 float weight=0.,load=0.;
 if(aside){
  vec2 h=(floor(-fW.yz/65536.)-96.)*.001;
  vec2 x=(mod(floor(-fW.yz),256.)-128.)*.002;
  vec2 z=(mod(floor(-fW.yz/256.),256.)-128.)*.002;
  weight=smoothstep(.005,.124,length(x)+length(z)+2.*length(h));
  load=clamp((h.x-h.y)*20.+(x.x+x.y)*1.75,-1.,1.);
  if(g==1||g==2){
   int i=g-1;
   float leg=1.-smoothstep(.125,uJb.x,p.y);
   p.xz+=vec2(x[i],z[i])*leg;
   p.z+=max(0.,h[i])*4.2*leg*(1.-leg);
   p.y+=h[i]*leg*leg;
  }
 }
 if(walkingFigure&&(k>0.||aside||fTurn!=0.))streetFeet(p,n,g,w1,w2,k,stride,weight);
 // Keep the cheap distant animation, but never switch legs or
 // drop a raised hand on the frame an actor crosses 23 metres.
 float fade=activePose?smoothstep(17.5,23.,range):1.;
 vec3 detailP=p,detailN=n;
 if(activePose){
  streetPose(p,n,g,w1,w2,sd,k,notice,nod,
     1.-smoothstep(4.,9.,range),weight,load,uGait.x>0.?0.:1.);
  if(fade>0.){
   vec3 orig=detailP,norm=detailN;
   detailP=p;detailN=n;p=orig;n=norm;
  }
 }
 if(fade>0.&&!rider&&!parked){
 if(!walkingFigure&&(g==1||g==2)){float f=fU+sw;bend(p,n,uJb.zw,-w2*k*(.08+.95*max(0.,cos(f))));bend(p,n,uJb.xy,w1*k*(.46*sin(f)+.05));if(cr>0.){bend(p,n,uJb.zw,-w2*(1.45*cr-lf));bend(p,n,uJb.xy,w1*1.45*cr);}}
 else if(walkingFigure&&(g==3||g==4)){
  float drive=(g==3?uHands.y:uHands.z)*k;
  float phase=(g==3?-1.:1.)*cos(fU-.17)*uGait.y;
  bend(p,n,uJa.zw,drive*(.225+.128*phase)*w2);
  bend(p,n,uJa.xy,drive*.348*phase*w1);
 }
 else if(g==3||g==4){float f=fU+sw,el=k*(.40+.22*sin(f))*w2,sh=k*.42*sin(f);
  if(uDo==1){float a=sin(t*2.1+(g==3?0.:2.2)),b=smoothstep(-.52,-.07,sin(t*.37));el+=.16*a*b;sh+=.10*sin(t*1.3+float(g))*b;}
  else if(uDo==2&&g==4){float a=smoothstep(.25,.75,sin(t*1.15)*.5+.5);el+=.42*a;sh+=.10*a;}
  else if(uDo==3&&g==4){float a=smoothstep(-.26,.26,sin(t*.42));el+=a*.22*sin(t*2.6);}
  else if(uDo==4&&g==4)el+=.03*sin(t*.8);
  el+=.80*cr*w2+.34*max(0.,g==3?notice:-notice)*w2;sh+=.42*cr;bend(p,n,uJa.zw,el);bend(p,n,uJa.xy,w1*sh+(1.-k)*w1*.02*sin(t*.9));}
 else if(g==5){/* looks about: at the street, at whoever it is talking to */float y=.42*sin(t*.31+sd*20.)*smoothstep(-.2,.6,sin(t*.17+sd*9.))*(1.-.6*k);if(uDo==2||uDo==4)y*=.35;if(free)y=who.w>1.5?y*.6:0.;y=mix(y,.63*notice,abs(notice));float c=cos(y),s=sin(y);vec2 q=p.xz-uHd.xz*vec2(1.,.4);p.xz=uHd.xz*vec2(1.,.4)+vec2(q.x*c+q.y*s,q.y*c-q.x*s);q=n.xz;n.xz=vec2(q.x*c+q.y*s,q.y*c-q.x*s);float d=(uDo==4?.10:uDo==2?.06:.0)+.04*sin(t*.53+sd*7.)+.137*nod;bend(p,n,uHd.yz-vec2(.10,.02),-d);}
 if(ln>0.){float f=g>=3?1.:smoothstep(-.02,.17,p.y-uJb.x)*(g>0?1.-w1:1.);bend(p,n,vec2(uJb.x,0.),-ln*f);}
 if(!free){if(!walkingFigure)p.y+=k*.020*cos(fU*2.);if(!step_)p.x+=(1.-k)*.010*sin(t*.55)*p.y*float(g!=1&&g!=2);}else if(!rider){float a=fW.z,c=cos(a),s=sin(a);p.yz=vec2(p.y*c-p.z*s,p.z*c+p.y*s);n.yz=vec2(n.y*c-n.z*s,n.z*c+n.y*s);a=fW.y;c=cos(a);s=sin(a);p.xy=vec2(p.x*c+p.y*s,p.y*c-p.x*s);n.xy=vec2(n.x*c+n.y*s,n.y*c-n.x*s);}
 }
 if(fade>0.&&fade<1.){p=mix(detailP,p,fade);n=mix(detailN,n,fade);}
 /* New Year's Eve (party-pose.js) */
 if(uParty.w>0.&&aRow>=0.){
  vec4 cue=texelFetch(uTask,ivec2(fI&127,fI/128),0);
  if(g>=3){p=bind;n=aN.xyz;}
  party(p,n,g,sd,cue,uGait.x==0.,1.-smoothstep(5.,14.,range));diner=false;
 }
 // Keep elbows by the ribs even in the distant, simplified pose.
 if(diner&&(g==3||g==4)){
  // Ease the inward pull down the sleeve. A full tuck at the first
  // upper-arm ring pinches the shoulder away from the fixed shirt.
  float below=max(uJa.x-vP.y,abs(vP.z-uJa.y)-.096);
  float tuck=smoothstep(-.023,.117,below)*smoothstep(.165,.311,abs(p.x));
  p.x-=sign(p.x)*.047*tuck;
 }
 // Follow-through in the town's actual wind, in the pedestrian's frame.
 // Core, parting, hat and tie are fixed. Colour, ink and tip move together.
 if(g==5&&(vM==2||vM==12)&&w2>.74&&w1>0.&&range<12.){
  float strength=clamp(uWind.z,0.,1.);
  float sector=round(w2*255.-192.)*.2;
  float phase=(sector+.8*aHair.z)*.523599;
  float a=cos(fA_),b=sin(fA_);
  vec2 breeze=vec2(a*uWind.x-b*uWind.y,b*uWind.x+a*uWind.y);
  float slip=rider?fB.r:0.;
  float tick=uTime*(4.3+2.5*strength+6.8*slip)+6.*sd;
  float sweep=sin(tick-2.2*w1-.65*phase);
  float curl=sin(2.15*tick+phase*1.34-5.2*w1);
  float walk=rider?0.:clamp(k,0.,1.);
  float strideWave=sin(fU-2.1*w1-.3*phase);
  vec2 wave=breeze*(.03+.006*sweep)*strength;
  wave+=slip*vec2(.006*sweep,-.042-.008*curl);
  wave+=vec2((.003+.004*strength)*sweep+.0026*walk*strideWave,
    .003*curl-walk*(.009+.004*strideWave));
  // Do not blow a forelock through the forehead or a bob through a cheek.
  vec2 outward=vP.xz-uHd.xz;
  // The step at the corner already turns the skull. Let the tip
  // trail the first look, carry on past the nose and settle. Zero
  // displacement at both ends, including scripted pedestrian turns.
  if(fTurn!=0.){
   float lag=w1*(.054+.047*aHair.z);
   float turn=abs(fTurn)-lag;
   float yaw=beat(turn,.01,.18,.28,.49)-.69*beat(turn,.38,.57,.64,.81)
             +.21*beat(turn,.67,.78,.80,.89);
   wave+=vec2(-outward.y,outward.x)*(.20*sign(fTurn)*yaw);
  }
  float inward=min(0.,dot(wave,outward))/max(.004,dot(outward,outward));
  wave-=outward*inward*(1.-smoothstep(.115,.192,uHd.y-vP.y));
  float lift=.0017*sweep+strength*(.012+.006*curl)+walk*.004*strideWave+slip*(.014+.007*curl);
  p+=vec3(wave.x,lift,wave.y)*w1*(1.-smoothstep(7.,12.,range));
 }
 if(!rider)p*=fW.w;n=normalize(n);float c=cos(fA_),s=sin(fA_);p=vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s);n=vec3(n.x*c+n.z*s,n.y,n.z*c-n.x*s);vN=vec4(n,aN.w);
 vec4 q=texelFetch(uPal,ivec2(vM,int(uRow)+int(who.x)%4),0);vec3 al=pow(q.rgb,vec3(2.2))*(aG.w*255./200.);vPt=int(q.a*255.+.5);int hi=int(who.z),sk=hi%8,hr=hi/8;if(vM<=1)al=uTone[sk]*(aG.w*255./200.);else if(vM==2)al=uTone[5+hr];else if(vM==12){al=uTone[5+hr];al=dot(al,vec3(.333))<.05?al*1.6+.055:al*.34;}vC=al;
 if(g==5&&vM==0)vPt=-1;
 if(g==0&&vM==0){
  // Fade the hatch into the hairline on the nape. The old neck had
  // a constant dark row directly across its join with the head.
  float under=smoothstep(-.237,-.098,vP.y-uHd.y)*(1.-smoothstep(.014,.061,vP.z));
  vN.w=mix(vN.w,.49,.93*under);
 }
 if(g==5&&(vM==2||vM==12)&&aG.z>.74){
  vec3 ink=uTone[5+hr];
  float bright=step(.08,dot(ink,vec3(.33)));
  float value=aG.w;
  if(vM==2)vC=(ink+vec3(.016,.015,.019)*(1.-bright))*(.23+1.47*value*value);
  else vC=value<.40?ink*.28:mix(ink,bright>.5?vec3(.74,.73,.7):vec3(.17,.161,.184),.67*value-.21);
  vPt=-2;
 }
 vF=vec4(mod(who.y,uFN),floor(who.y/uFN),sd,uDo==5?1.:0.);vS=vec2(-1.,1.);vE=fE.rgb;
 if(who.w>.5&&!(uParty.w>0.&&who.w>2.5)){vec4 a=texelFetch(uDat,ivec2((fI&127)*4+2,fI/128),0);vec2 r=vec2(fA.x*255.*256.+fA.y*255.,(fA.z*255.-127.)*.125);/* moves about: it stands in whatever light the road has there */vS.y=texture(uLMa,luv(r)).r;vSh=texture(uLMs,luv(r)).r;vec3 l=texture(uLM2,luv(r)).rgb;vE=l*1.7;}
 else{vSh=dot(fL,uLmSel);vS.y=fL.b;if(fE.a<.998){vS.x=fE.a*255.;vSh=0.;vS.y=fE.r;vE=vec3(0.);}}
 ${line?'float z=length(o+p-cameraPosition);float w=.72+.56*sin(vP.y*23.+vP.x*31.+sd*40.)*sin(vP.y*9.+vP.z*17.+sd*9.);/* the hand presses, and lets go */p+=n*clamp(.00150*z,.0026,.0100)*w*(vM==1?.85:1.);':'if(vM>10){vec3 e=cameraPosition-o-p;p+=e*clamp(.0007,.0,.012/length(e));}'}
 place(o+p);}`
const LIGHT=`in vec4 vN;in vec3 vP,vC,vE;in float vSh;flat in vec4 vF;flat in int vM,vPt;flat in vec2 vS;uniform vec3 uHd;`
const LINE=FCOM+LIGHT+`void main(){
 if(beyondRange(vW,uRange.x))discard;
 // A very narrow triangle next to the nose can turn over when we
 // expand the outline. Keep the silhouette, never ink the cheek.
 if(vM==1){
  float rim=dot(vN.xyz,normalize(cameraPosition-vW));
  if(rim>.08||vP.z>uHd.z+.084&&rim>-.29)discard;
 }
 vec3 c=vec3(.020,.015,.018)*(.55+.45*vS.y)*(1.-.5*uNight);
 if(vS.x>=0.)c=vec3(.03,.02,.02);fin(c,vW);
}`
const FS=FCOM+LIGHT+hairInk+clothPaint+`in vec4 vHair;flat in vec4 vLook;uniform sampler2D uFc;uniform float uNear,uFN;
float hx1(vec2 q){return fract(sin(dot(q,vec2(12.98,78.23)))*43758.5);}
vec3 cloth(vec3 a,vec3 p,float px){float lu=dot(a,vec3(.3,.6,.1));vec3 dk=a*.42,lt=mix(a,vec3(.75,.73,.68),.62);vec3 on=lu>.22?dk:lt;int k=vPt;bool top=vM==3;float ang=atan(p.x,p.z+.02),r=length(p.xz);
 float fade=1.-smoothstep(.006,.020,px);
 if(k==1){float s=abs(fract(p.y/.052)-.5);a=mix(a,mix(a,on,smoothstep(.27-px*20.,.27+px*20.,s)),fade*.9+.0);if(fade<.99)a=mix(a,mix(a,on,.46),1.-fade);}
 else if(k==2||k==6){vec2 q=vec2(top?p.x:ang*.16,p.y)/.074;vec2 f=abs(fract(q)-.5);float w=px/.074+.02,x=smoothstep(.31-w,.31+w,f.x),y=smoothstep(.31-w,.31+w,f.y);vec2 h=abs(fract(q+.5)-.5);float l=max(1.-smoothstep(.0,.03+w,h.x),1.-smoothstep(.0,.03+w,h.y));vec3 b=mix(a,on,.42*(x+y));b=mix(b,lu>.22?a*1.25+.1:dk,l*.5);a=mix(mix(a,on,.32),b,fade);}
 else if(k==3||k==7){vec2 q=vec2(ang*.17,p.y)/.066,id=floor(q);float x=hx1(id);vec2 f=fract(q)-.5-vec2(x-.5,fract(x*7.3)-.5)*.5;float ro=length(f),an=atan(f.y,f.x)+x*6.,pe=.215+.050*cos(an*5.);float m=1.-smoothstep(pe-.05,pe+.05+px*9.,ro);vec3 fl=x<.4?lt:x<.7?vec3(.75,.36,.22)*1.1:mix(lt,vec3(.70,.55,.12),.7);a=mix(a,fl,m*fade*.92);a=mix(a,vec3(.62,.42,.05),(1.-smoothstep(.05,.09,ro))*fade);}
 if(k==5&&top&&p.z>.02){vec2 q=(p.xy-vec2(0.,uHd.y-.345))/vec2(.085,.045);float bx=step(abs(q.x),1.)*step(abs(q.y),1.);float l=step(.42,fract(q.y*1.5+.25))*step(.30,hx1(vec2(floor(q.x*7.),floor(q.y*1.5+.25)+vF.z*9.)))*bx;a=mix(a,on,l*fade*.85);}
 if(k==8){float s=top?1.:0.;float e=top?smoothstep(.150,.156,abs(p.x))*step(p.y,uHd.y-.20):smoothstep(.150,.157,abs(p.x));float l=step(abs(abs(p.z)-.012),.0055);a=mix(a,vec3(.72,.66,.40),l*e*fade);if(top)a=mix(a,on,(1.-smoothstep(.0025,.0045+px,abs(p.x)))*step(.03,p.z)*fade*.8);}
 if(top&&(k==4||k==6||k==7)&&p.z>.03){float y=uHd.y-.235-p.y;float l=(1.-smoothstep(.0012,.0030+px,abs(p.x-.014)))*step(0.,y);a=mix(a,a*.45,l*fade*.75);vec2 b=vec2(p.x+.002,(fract(y/.085)-.5)*.085);a=mix(a,vec3(.30),(1.-smoothstep(.0045,.0065+px,length(b)))*step(0.,y)*fade);if(k==4){vec2 q=abs(p.xy-vec2(.074,uHd.y-.345))-vec2(.036,.040);float d=max(q.x,q.y);a=mix(a,a*.5,(1.-smoothstep(.0012,.003+px,abs(d)))*fade*.7);}}
 return a;}
void main(){if(beyondRange(vW,uRange.x))discard;vec3 N=normalize(vN.xyz),V=normalize(cameraPosition-vW);if(dot(N,V)<0.)N=-N;float px=length(fwidth(vP))*.7;vec3 a=vC;float sk=vM<=1?1.:0.;
 if(vM==3||vM==4||(vM==8&&vPt>0))a=cloth(a,vP,px);
 if(vM>=3&&vM<=7)a=overprint(a,vP,px);
 if(vM==1&&vP.z>uHd.z){vec2 u=vec2((vP.x-uHd.x)/.24+.5,.5-(vP.y-uHd.y)/.24);if(all(greaterThan(u,vec2(.01)))&&all(lessThan(u,vec2(.99)))){
  vec2 eyes=u-vec2(.5);eyes.x=abs(eyes.x)-.169;
  float face=vF.y*uFN+vF.x;
  // Save the closed smiling eyes for a laugh, a reaction or a blink.
  float rest=face==5.?4.:face==9.?8.:face==16.?17.:face==19.?18.:face==21.?13.:face;
  bool smileEyes=rest!=face;
  bool frames=face==10.||face==11.||face==20.||face==25.||face==30.||face==35.;
  vec2 uv=u;
  uv.x-=.025*vLook.y*(1.-smoothstep(.046,.083,length(eyes)));
  uv.y+=.024*vLook.w*(1.-smoothstep(.024,.064,abs(eyes.y+.107)));
  // Move the original mouth line. Preserve open smiles, masks,
  // moustaches, stubble and the small line under the bottom lip.
  bool smile=face==1.||face==5.||face==7.||face==13.||face==16.||face==21.||face==27.||face==30.||face==31.||face>=34.;
  bool open=face==6.||face==9.||face==10.||face==15.||face==19.||face==22.||face==29.;
  bool mask=face==24.||face==33.;
  float mouth=smile?.77:.756;
  vec2 lip=u-vec2(.5,mouth);
  float speak=mask?0.:vLook.z*(1.-smoothstep(.068,.146,length(lip)));
  uv.y-=speak*(.013+.24*lip.y);
  uv.y+=.023*vLook.w*smoothstep(.022,.082,abs(lip.x))*(1.-smoothstep(.072,.12,length(lip)));
  vec4 f=texture(uFc,(vF.xy+uv)/uFN,-1.0);
  if(smileEyes&&abs(eyes.y)<.093){
   float laugh=smoothstep(.43,.59,max(vLook.z,vLook.w));
   vec2 tile=vec2(mod(rest,uFN),floor(rest/uFN));
   vec4 lids=texture(uFc,(tile+uv)/uFN,-1.);
   f=mix(f,lids,(1.-laugh)*(1.-smoothstep(.054,.088,abs(eyes.y)))*(1.-smoothstep(.089,.122,abs(eyes.x))));
  }
  if(speak>.06&&!open){
   float halfWidth=face==23.?.039:smile?.078:.055;
   float curve=smile?1.5:face==3.||face==14.||face==18.||face==20.?-1.:0.;
   float edge=lip.y+curve*lip.x*lip.x-.018*speak;
   float oval=1.-smoothstep(.73,1.23,length(vec2(lip.x/halfWidth,edge/(.009+.035*speak))));
   float ink=oval*smoothstep(.06,.33,speak);
   f.rgb=mix(f.rgb,vec3(.236,.124,.128),ink);f.a=max(f.a,ink);
  }
  if(vLook.x>.01){
   float lid=eyes.y-.013+eyes.x*eyes.x*1.7;
   float shut=vLook.x*(1.-smoothstep(.087,frames?.106:.12,abs(eyes.x)))*(1.-smoothstep(.057,.077,abs(eyes.y)));
   float line=(1.-smoothstep(.005,.014,abs(lid)))*(1.-smoothstep(.068,.10,abs(eyes.x)));
   f.rgb=mix(f.rgb,vec3(.115,.073,.068),shut*line);f.a=mix(f.a,line,shut);
  }
  if(mask&&u.y>.56)f.a=0.;
  f.a=min(1.,f.a*1.15);a=mix(a,f.rgb*f.rgb,f.a);}}
 if(vM==15){
  // Creases follow the pleats around to each cheek. Let them disappear
  // before they get smaller than one pixel on a phone.
  vec2 uv=vHair.xy;
  float fold=fract(uv.y*4.+.47);
  float d=clamp(.5-fwidth(uv.y)*4.,0.,.5)*2.;
  float edge=min(min(uv.x,1.-uv.x)*1.8,min(uv.y,1.-uv.y));
  float press=smoothstep(.31,.47,fold)*(1.-smoothstep(.47,.52,fold));
  a=vec3(.76,.818,.81);
  if(vHair.z>.5)a*=.76;
  else {
   a*=mix(1.,1.-.35*press+.08*smoothstep(.49,.53,fold)*(1.-smoothstep(.53,.62,fold)),d);
   a*=1.-d*.14*smoothstep(.018,.025,edge)*(1.-smoothstep(.025,.038,edge));
   a*=mix(.37,1.,smoothstep(.001,.016,edge));
  }
 }
 if(vPt==-1&&vM==0&&px<.005){
  vec2 ear=(vP.zy-uHd.zy+vec2(.008,.008))*vec2(73.,44.);
  ear.x+=ear.y*.16;
  float fading=1.-smoothstep(.002,.005,px),rim=length(ear);
  float l=(1.-smoothstep(.02,.17,abs(rim-.78)))*smoothstep(-.63,.04,ear.y-.5*ear.x);
  l+=.74*(1.-smoothstep(.02,.15,abs(length(ear+vec2(-.08,.21))-.35)))*smoothstep(-.25,.16,-ear.x+.57*ear.y);
  a=mix(a,a*vec3(.94,.69,.61),(1.-smoothstep(.32,1.,rim))*fading);
  a=mix(a,vec3(.085,.046,.036),.79*min(1.,l)*fading);
 }
 // Sunlit breaks in the black hair, short pen strokes on the temple.
 if(vPt==-2&&vM==2){
  if(vHair.w>.01)a=lockPaint(a,vHair,N,V,dot(N,uSunDir));
  float facing=dot(N,V);
  float light=dot(N,normalize(vec3(-.33,.8,.45)));
  float ribbon=1.-smoothstep(.04,.14,abs(light-.65));
  a+=ribbon*smoothstep(.08,.65,facing)*vec3(.013,.012,.018);
 }
 if(vPt!=-2&&(vM==2||vM==12)&&px<.005){
  vec3 q=vP-uHd;float strand=atan(q.x,q.z);
  float sweep=sin(39.*strand+q.y*15.+vF.z*18.);
  float edge=1.-smoothstep(.012,.029,abs(q.y-.083+.007*sweep+.15*abs(q.x)));
  float taper=smoothstep(.14,.97,sweep)*(1.-smoothstep(.0018,.005,px));
  float lit=smoothstep(-.1,.76,dot(N,normalize(vec3(-.41,.74,.40))));
  a+=vec3(.047,.033,.032)*edge*lit*(.24+.76*taper);
 }
 if(vM==11){vec3 c=vec3(.020,.015,.018)*(.55+.45*vS.y)*(1.-.5*uNight);if(vS.x>=0.)c=vec3(.03,.02,.02);fin(c,vW);return;}
 /* the tooth of the paper: colour lies a little uneven, as on the sheet of the six */
 if(px<.004){vec2 g=vP.xy*vec2(1.,.93)+vP.zx*.7;float q=vns(g*420.)*.6+vns(g*190.+7.)*.4;a*=1.+(q-.5)*(sk>.5?.10:.24)*(1.-smoothstep(.0016,.004,px));}
 // Cuffs, heel wrap and trim on the same ink pass as the street.
 if(vF.w>.5){
  float detail=1.-smoothstep(.0018,.011,px);
  if(vM==6){
   vec2 band=vec2(abs(vP.x)-.28,vP.y-1.043);
   float x=atan(band.y,band.x)*4.78;
   float knit=smoothstep(.42,.49,abs(fract(x)-.5));
   a*=.54-detail*(.18*knit+.11*smoothstep(.494,.53,vP.z));
  }else if(vM==5){
   a*=.48;
   if(vHair.w>.5&&detail>.0){
    // Heel and toe overlays meet under the throat of the shoe.
    vec3 q=vHair.xyz*vec3(.112,.112,.256)-vec3(.056,0.,.128);
    float x=abs(q.x),w=.001+px*.61;
    float vamp=q.z-.08+x*.39;
    float heel=q.z+.088-(q.y-.06)*.35;
    float cover=max(smoothstep(-w,w,vamp),1.-smoothstep(-w,w,heel));
    float seam=1.-smoothstep(.001,.002+w,min(abs(heel),abs(vamp)));
    float side=smoothstep(.020,.037,x);
    float across=q.z+.042-.54*q.y;
    float tape=side*(1.-smoothstep(.004,.008+w,abs(across)));
    float stitch=side*(1.-smoothstep(.0004,.0015+w,abs(across+.013)));
    float cord=abs(fract(56.*(q.z+.27*x))-.5);
    float lace=(1.-smoothstep(.023,.032,x))*smoothstep(-.004,.018,q.z)*
     (1.-smoothstep(.061,.081,q.z))*smoothstep(.055,.069,q.y);
    a*=1.-detail*(.57*cover+.32*seam+.52*lace+.25*stitch);
    a=mix(a,vec3(.52,.46,.37),detail*lace*(1.-smoothstep(.062,.16+px*26.,cord)));
    a=mix(a,vec3(.023,.032,.048),.93*detail*tape);
   }
  }else if(vM==10&&vP.y<.53){
   float side=1.-smoothstep(.059,.113,vHair.y);
   a=mix(vec3(.198,.178,.145),vec3(.026,.022,.019),side);
   float welt=1.-smoothstep(.008,.022+px*7.,abs(vHair.y-.151));
   a*=1.-.72*welt*detail;
  }else if(vM==8){
   // A reflective rear stripe, a beaded edge and one narrow highlight.
   float glint=1.-smoothstep(.014,.087,abs(N.y-.67));
   float edge=1.-smoothstep(.008,.022+px*4.,vHair.y);
   float stripe=smoothstep(.48,.69,vHair.x)*(1.-smoothstep(.009,.018+px*3.,abs(vHair.y-.158)));
   a*=.70-.50*detail*edge;
   a=mix(a,vec3(.51,.45,.36),detail*stripe*.66);
   a+=vec3(.051,.055,.061)*glint*detail;
   // The exposed underside around the face is padded all the way
   // inside the shell, right up to the rubber edging.
   if(dot(vN.xyz,V)<0.)a=vec3(.019,.019,.024);
  }else if(vM==9&&vHair.z>.88){
   float lip=1.-smoothstep(.026,.068+4.*px,vHair.y);
   float line=1.-smoothstep(.025,.092,abs(vHair.y-.73-.16*abs(vHair.x-.5)));
   a=mix(vec3(.024,.025,.037),vec3(.078,.112,.139),vHair.y);
   a+=detail*(.10*line+.065*pow(1.-abs(dot(N,V)),3.));
   a*=1.-lip*.68;
  }else if(vM==10&&vP.y>1.3){
   float d=length(vHair.xy-.5);
   float pin=smoothstep(.161,.211+px*7.,d)*(1.-smoothstep(.337,.47,d));
   a=mix(vec3(.034,.032,.036),vec3(.257,.242,.212),pin);
  }
 }
 float ao=vN.w,sn=vSh;vec3 L=uSunDir;float key=dot(N,normalize(L+vec3(.02,.22,.01)));
 /* two tones with a soft edge between them, and the second one warm on skin, cool on cloth */
 float amount=key+(ao-.62)*.35;
 float t=smoothstep(.0,.075,amount),hem=smoothstep(.20,.55,ao);
 if(vM==1){
  vec2 tip=(vP.xy-uHd.xy+vec2(0.,.038))*vec2(26.,29.);
  float soft=(1.-smoothstep(.46,1.,dot(tip,tip)))*smoothstep(.058,.091,vP.z-uHd.z);
  t=mix(t,smoothstep(-.46,.29,amount),soft*.88);
 }
 vec3 tint=mix(vec3(.84,.83,.91),vec3(1.0,.85,.76),sk);
 vec3 am=shI(normalize(N*.25+vec3(0.,.75,0.)));am=mix(am,vec3(dot(am,vec3(.3,.59,.11)))*vec3(1.02,1.,.97),.60);/* their own colours, whatever the sky says */vec3 amb=am*mix(vec3(1.12),vec3(1.34,1.22,1.05),sk)*mix(.14,1.,vS.y)*(.70+.30*hem),c;
 if(vS.x>=0.){float lp=vS.x;vec3 R=vec3(mix(.62,1.42,uEmis))+(1.-uEmis)*vec3(.95,1.,1.08)*exp(-lp*.045)*.55;float u=smoothstep(-.25,.15,N.y*.8+dot(N,V)*.5);c=a*1.8*R*max(vS.y,.25)*mix(tint*.72,vec3(1.),u)*(.5+.5*hem);}
 else{c=a*amb*mix(tint*1.02,vec3(1.),t);c+=a*uSunCol*sn*t*(mix(.70,.47,sk)/PI)*(.6+.4*hem);
  float u=smoothstep(-.12,.18,N.y+.35*dot(N,V));c+=vE*vE*uLampK*a/PI*2.0*mix(tint*.55,vec3(1.),u);c+=beams(vW,N,V,a,.9)+tails(vW,N,a);
  if(uFwK>0.){for(int i=0;i<3;i++){vec3 F=uFwP[i].xyz-vW;float d2=dot(F,F),nl=dot(N,F)*inversesqrt(d2);c+=fwT(uFwC[i].rgb)*(3.3e5/(d2+2.2e5))*(a*(smoothstep(-.04,.30,nl)*.34+.07*sat(nl))+(.03+.10*sk)*smoothstep(.55,.95,1.-dot(N,V))*smoothstep(-.05,.45,nl));}}
  float rim=pow(1.-abs(dot(N,V)),3.)*sat(dot(L,-V)*.5+.5)*sn;c+=uSunCol*rim*.05*(.3+a);}
 /* pen strokes in the shade, only close by */
 if(px<.0042){float q=(vP.x+vP.y*1.15+vP.z*.6)/.0125,l=smoothstep(.36,.46,abs(fract(q)-.5)),d=(1.-smoothstep(.30,.50,ao))*(1.-t*.4)*(1.-smoothstep(.0022,.0042,px));c*=1.-.34*l*d*(vM==1||vM==0?1.:.8);}
 float ink=smoothstep(.70,.98,1.-abs(dot(N,V)));c*=1.-ink*(uNear>.5?.30:.62);
 fin(c,vW);}`
// the shadow: a dark foot where he stands, and his figure laid along the ground, away from the sun
const SHV=get=>VCOM+get+`uniform vec4 uLmSel;uniform vec3 uSunDir;uniform highp sampler2D uLMs;uniform highp vec4 uTk;uniform sampler2D uWho;in vec2 position;in float aH;out highp vec2 vQ,vF_;flat out vec3 vK;
vec2 luv(vec2 q){float r=floor(q.x/512.);return vec2((q.x-r*512.)/512.,(r*113.+56.5+clamp(q.y,-13.8,13.8)*4.)*uTk.w);}
void main(){vec3 o=stand();vec4 who=floor(texelFetch(uWho,ivec2(fI&127,fI/128),0)*255.+.5);float sun=who.w>.5?texture(uLMs,luv(vec2(fA.x*65280.+fA.y*255.,(fA.z*255.-127.)*.125))).r:dot(fL,uLmSel);if(fE.a<.998&&who.w<.5)sun=0.;
 float el=max(uSunDir.y,.20),L=uSunDir.y>.02?aH/el*length(uSunDir.xz):0.;L=min(L,4.2);vec2 u=normalize(uSunDir.xz+vec2(1e-5));vec2 q=vec2(position.x*.5+.5,position.y);float x=mix(-.55,L+.25,q.x),y=q.y*.60;vQ=vec2(x/max(L,.01),y);vF_=vec2(x,y);vK=vec3(sun*smoothstep(.0,.10,uSunDir.y),L,1.);place(o+vec3(-u.x*x-u.y*y,.026,-u.y*x+u.x*y));}`
const SHF=FCOM+`in highp vec2 vQ,vF_;flat in vec3 vK;void main(){float t=vQ.x,y=abs(vQ.y),foot=exp(-dot(vF_,vF_)*11.)*.62;float w=t<.50?mix(.17,.18,t*2.):t<.80?mix(.18,.235,(t-.5)/.3):t<.86?mix(.235,.06,(t-.80)/.06):.0;float leg=t<.46?smoothstep(.0,.05,.035-y+.02*t):0.;float s=.018+.10*max(t,0.)*min(vK.y*.35,1.);float a=smoothstep(s,-s,y-w)*step(-.03,t);a=max(a,smoothstep(s,-s,length(vec2((t-.925)*max(vK.y,.5),y))-.125));a*=1.-.65*leg;a*=step(t,1.12)*vK.x*step(.3,vK.y);vec3 sky=max(shI(vec3(0.,1.,0.)),vec3(1e-3)),sun=uSunCol*max(uSunDir.y,0.)/PI;vec3 f=mix(vec3(1.),sky/(sky+sun),a*.92);f*=1.-foot;f=mix(vec3(1.),f,smoothstep(85.,55.,vZ));oC=vec4(f,1.);}`
/** pk: data/crowd.png. get: the code that finds a person's place (folk.js). U: his uniforms. n: how many there are */
export function buildCrowd(pk,faces,get,U,n){
 pk=fitTown(pk)
 const H=pk.h,A=H.a,g=new T.Group(),W=128,h=Math.ceil(n/W),who=new Uint8Array(W*h*4),pal=new Uint8Array(16*A.length*4*4)
 A.forEach((a,i)=>a.pal.forEach((v,j)=>v.forEach((c,m)=>pal.set(c,((i*4+j)*16+m)*4))))
 const tx=(a,w,q)=>{const t=new T.DataTexture(a,w,q,T.RGBAFormat,T.UnsignedByteType);t.needsUpdate=true;return t}
 const S=Object.assign({},U,{uWho:{value:tx(who,W,h)},uPal:{value:tx(pal,16,A.length*4)},uFc:{value:faces},uFN:{value:faceColumns},uTone:{value:[...H.skins,...H.hairs,[0,0,0]].slice(0,10).map(c=>new T.Vector3(...c.map(lin)))}})
 S.uFabric={value:townInk()}
 while(S.uTone.value.length<10)S.uTone.value.push(new T.Vector3())
 const arms=[],party={uParty:{value:new T.Vector4()},uPose:{value:null}}
 Object.assign(S,party)
 const rows=new Int32Array(n).fill(-1),variants=[],shows=[]
 function perform(people,now){
  const q=party.uPose
  if(!people.length){rows.fill(-1);return null}
  if(!q.value||q.value.image.height<people.length){
   q.value?.dispose()
   q.value=new T.DataTexture(new Float32Array(people.length*ROW),POSE_COLUMNS,people.length,T.RGBAFormat,T.FloatType)
  }
  const data=q.value.image.data
  for(let r=0;r<people.length;r++){
   const e=people[r]
   rows[e.i]=r
   poseRow(data,r,e,arms[by[e.name]],now,party.uParty.value)
  }
  q.value.needsUpdate=true
  return data
 }
 const K=A.map((a,i)=>{const act=habitOf(a.n)
  const shape=new T.Vector4().fromArray(townCut(a.n))
  if(!/^(dog|cat|ride)/.test(a.n))arms[i]=armsOf(pk,a)
  const u=Object.assign({},S,{uShape:{value:shape},uSole:{value:new T.Vector4(...shoeContacts(pk,a))},uGait:{value:new T.Vector4(...act)},uHands:{value:new T.Vector3(...act.slice(4))},uJa:{value:new T.Vector4(...a.ja)},uJb:{value:new T.Vector4(...a.jb)},uHd:{value:new T.Vector3(...a.head)},uSc:{value:a.l[0].sc},uRow:{value:i*4},uDo:{value:a.n.startsWith("ride")?5:a.do},uRange:{value:new T.Vector4(130,130,130,130)}})
  u.uCut={value:new T.Vector4().fromArray(S.uFabric.value?streetOutfit(a.n):[0,0,0,0])}
  const mat=(line,near)=>new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:Object.assign({},u,{uNear:{value:near?1:0}}),side:line?T.BackSide:T.DoubleSide,vertexShader:VS(get,line),fragmentShader:line?LINE:FS}),m0=mat(false,true),m1=mat(false,false),ml=mat(true)
  function build(l,j,show=false){
   const dressed=!/^(dog|cat)/.test(a.n)
   if(dressed){
    if(!show)l=(!j&&streetHands(pk,a,arms[i]))||{...l,p:pk.get(l.p),g:pk.get(l.g),n:pk.get(l.n),i:pk.get(l.i)}
    if(!j&&a.n.startsWith('ride'))l=riderGrip(l)
    l=j?fitProfile(a,l):portrait(a,l)
    l=fitMask(a,riderKit(a,combTown(a,l,j),j),j)
   }
   const q=new T.InstancedBufferGeometry()
   const at=(n,b,z)=>q.setAttribute(n,new T.BufferAttribute(show||dressed?b:pk.get(b),4,z))
   const fitted=tuckWaist(a,show||dressed?l.p:pk.get(l.p),show||dressed?l.g:pk.get(l.g),l.sc)
   const cloth=dressed?tailor(a,l,fitted,arms[i],show):fitted
   q.setAttribute('position',new T.BufferAttribute(cloth,4,false))
   at('aN',l.n,true);at('aG',l.g,true)
   q.setAttribute('aHair',l.hair?new T.BufferAttribute(l.hair,4,true):q.getAttribute('aG'))
   q.setIndex(new T.BufferAttribute(show||dressed?l.i:pk.get(l.i),1))
   const ar=new Float32Array(256),ia=new T.InstancedBufferAttribute(ar,1)
   ia.setUsage(T.DynamicDrawUsage);q.setAttribute('aI',ia)
   const slot=new T.InstancedBufferAttribute(new Float32Array(256).fill(-1),1)
   if(show)slot.setUsage(T.DynamicDrawUsage)
   q.setAttribute('aRow',slot)
   q.instanceCount=0;q.boundingSphere=new T.Sphere(new T.Vector3(),1e5)
   const qs=Object.assign(new T.InstancedBufferGeometry(),{index:q.index,attributes:q.attributes,boundingSphere:q.boundingSphere,instanceCount:0})
   qs.setDrawRange(0,(l.ts||l.t)*3)
   function mk(m,q_=q){const o=new T.Mesh(q_,m);o.frustumCulled=false;o.matrixAutoUpdate=false;o.visible=false;g.add(o);return o}
   return {q,qs,ar,ia,slot:show?slot:null,n:0,t:l.t,ts:l.ts||l.t,o:[mk(j===0?m0:m1),...(j<2?[mk(ml,qs)]:[])]}
  }
  variants[i]=j=>build(audienceMesh(pk,a,j,arms[i]),j,true)
  return a.l.map((l,j)=>build(l,j))
 })
 // All spectators at the same distance share a single batch per look.
 // Ordinary traffic keeps its original mesh, including bags and tools.
 function bucket(i,a,d){
  const j=d<46?0:d<420?1:2
  if(rows[i]<0)return K[a][j]
  const look=shows[a]??=[]
  if(!look[j]){
   look[j]=variants[a](j)
   K.push([look[j]])
  }
  const l=look[j]
  if(l.n<256)l.slot.array[l.n]=rows[i]
  return l
 }
 const SN=700,sq=new T.InstancedBufferGeometry(),sa=new Float32Array(SN),sh_=new Float32Array(SN);sq.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,1,-1,-1,1,1,1]),2));sq.setIndex([0,2,1,1,2,3]);sq.boundingSphere=new T.Sphere(new T.Vector3(),1e5);const sA=new T.InstancedBufferAttribute(sa,1),sH=new T.InstancedBufferAttribute(sh_,1);sA.setUsage(T.DynamicDrawUsage);sH.setUsage(T.DynamicDrawUsage);sq.setAttribute('aI',sA);sq.setAttribute('aH',sH);sq.instanceCount=0;
 const sm_=new T.Mesh(sq,new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:S,vertexShader:SHV(get),fragmentShader:SHF,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.ZeroFactor,blendDst:T.SrcColorFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-5}));sm_.frustumCulled=false;sm_.matrixAutoUpdate=false;sm_.renderOrder=1;g.add(sm_);let sn=0,s0=0;const HGT=A.map(a=>/^dog|^cat/.test(a.n)?.30:/^sit/.test(a.n)?.0:/^ride/.test(a.n)?-1:1.70*(a.n==='child'?.72:1)),shade=(i,a,d2)=>{if(d2<6400&&HGT[a]>=0&&sn<SN){sa[sn]=i;sh_[sn++]=HGT[a]}},sup=()=>{sq.instanceCount=sn;sm_.visible=sn>0;if(sn)for(const t of[sA,sH]){t.clearUpdateRanges();t.addUpdateRange(0,sn);t.needsUpdate=true}};
 const by={};A.forEach((a,i)=>by[a.n]=i)
 // Seated riders borrow the fitted meshes, portrait atlas and the same
 // ink shader. They never take any of the pedestrian simulation slots.
 // Window seats need the street portrait's nose, mouth and jaw in
 // profile. Preserve those landmarks, omitting the extra smoothing
 // pass and the unseen body from this copy. It never animates alone.
 const facesByName=new Map()
 function seatedFace(name){
  if(facesByName.has(name))return facesByName.get(name)
  const a=A[by[name]],l=a.l[0]
  const {p,n,g,i,sc}=portrait(a,{...l,p:pk.get(l.p),g:pk.get(l.g),n:pk.get(l.n),i:pk.get(l.i)},false)
  const face=[],tri=[],ids=new Map()
  for(let k=0;k<i.length;k+=3){
   if(g[i[k]*4]!==5||p[i[k]*4+3]!==1)continue
   for(let j=k;j<k+3;j++){
    const h=i[j]*4
    if(!ids.has(h)){
     ids.set(h,face.length)
     face.push([p[h]*sc,p[h+1]*sc,p[h+2]*sc-a.head[2],n[h]/127,n[h+1]/127,n[h+2]/127,n[h+3]/127,g[h+3]/200])
    }
    tri.push(ids.get(h))
   }
  }
  const view={face,tri}
  facesByName.set(name,view)
  return view
 }
 const seats={uniforms:S,fragment:FS,seatedFace,at(name,j){
  const i=by[name],a=A[i],q=K[i]?.[j]?.q
  return q?{a,q,shape:townCut(name),faces:streetFaces(a)}:null
 }}
 return{group:g,by,A,arms,party,perform,seats,st:{t:0,n:0},
  /** A stable seed for each resident. An event may request a particular expression. */
  set(i,a,r,free=0,face=-1){
   const c=A[a],options=streetFaces(c)
   const R=k=>{const x=Math.sin((r+1)*12.9898+k*78.233)*43758.5453;return x-Math.floor(x)}
   const o=i*4
   who[o]=Math.floor(R(1)*4)
   who[o+1]=face<0?options[Math.floor(R(2)*options.length)]:face
   let hr=c.hair
   if(hr===0&&R(5)<.18)hr=1
   who[o+2]=c.skin[Math.floor(R(3)*c.skin.length)]+8*hr
   who[o+3]=free
  },
  ready(){S.uWho.value.needsUpdate=true},
  shade,
  begin(){sn=0;for(const k of K)for(const l of k)l.n=0},
  /** those who move about, counted anew for every picture. d2: how far off */more(i,a,d2){shade(i,a,d2);const l=bucket(i,a,d2);if(l.n<256){l.ar[l.n++]=i;l.late=true}},
  fresh(){sn=s0;for(const k of K)for(const l of k)if(l.late){l.n=l.n0||0;l.late=false;l.was=true}},
  late(){sup();for(const k of K)for(const l of k)if(l.late||l.was){l.was=false;l.q.instanceCount=l.qs.instanceCount=l.n;for(const o of l.o)o.visible=l.n>0;if(l.n){if(l.slot)l.slot.needsUpdate=true;l.ia.clearUpdateRanges();l.ia.addUpdateRange(0,l.n);l.ia.needsUpdate=true}}},
  put(i,a,d2,k=1){shade(i,a,d2);const l=bucket(i,a,d2/k);if(l.n<256)l.ar[l.n++]=i},
  end(){s0=sn;sup();let t=0,c=0;for(const k of K)for(const l of k){l.n0=l.n;l.late=false;l.q.instanceCount=l.qs.instanceCount=l.n;l.o[0].visible=l.n>0;if(l.o[1])l.o[1].visible=l.n>0;if(l.n){if(l.slot)l.slot.needsUpdate=true;l.ia.clearUpdateRanges();l.ia.addUpdateRange(0,l.n);l.ia.needsUpdate=true;t+=l.n*(l.t+(l.o[1]?l.ts:0));c+=l.n}}this.st.t=t;this.st.n=c},
  dispose(){S.uFabric.value?.dispose();party.uPose.value?.dispose();S.uWho.value.dispose();S.uPal.value.dispose();g.traverse(m=>{m.geometry&&m.geometry.dispose();m.material&&m.material.dispose()})}}
}
/** who might stand here. kind: 0..6 from the tools (man, man in a cap, woman, woman in a skirt, man and woman on a stool, rider); job: what the tools know about the spot */
const POOL=[['uncle',2,'boy',2,'courier',2,'tourist',2,'clerk',3,'grandpa',2,'child',.4],['fisher',2,'fishman',1.4,'courier',3,'grandpa',2.4,'porter',1.2,'uncle',1],['auntie',3,'lady',2,'granny',2.4,'girl',1.6,'fishwife',1],['girl',2,'lady',3,'auntie',1.6,'tourist',.6],['sitman',3,'situncle',2.4,'sitclerk',2.4],['sitlady',3,'sitgranny',2,'sitgirl',2.4],['rideM',1]]
const JOBS={1:['fishwife',3,'fishman',2],2:['porter',3,'fishman',2,'fisher',1],3:['girl',1,'boy',1],4:['tourist',3,'lady',2,'courier',1],5:['granny',2,'grandpa',2,'auntie',1],6:['child',1],7:['auntie',1,'lady',1],8:['uncle',2,'grandpa',2],9:['fisher',2,'fishman',1,'uncle',1],/* under a parasol by the coffee van: nobody has rice there */10:['situncle',2.4,'sitclerk',3]}
export const pick=(kind,job,r)=>{const L=JOBS[job]||POOL[kind];let s=0;for(let i=1;i<L.length;i+=2)s+=L[i];let u=r*s;for(let i=0;i<L.length;i+=2)if((u-=L[i+1])<0)return L[i];return L[0]}
