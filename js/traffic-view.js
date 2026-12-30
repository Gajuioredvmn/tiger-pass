// 路上那些車的樣子（traffic.js 決定牠們在哪裡、做什麼）：近的看得到車內、縫隙、凹痕，遠的只剩輪廓。每一種車只有一份模型，要幾台就畫幾台
// How the traffic looks. One mesh per kind in three sizes, drawn wherever one of them drives; paint, lamps, dents and the light it stands in come from a small table of numbers, one row for each car.
import * as T from '../lib/three.module.min.js'
import {VCOM,FCOM} from './glsl.js'
import {FLAG,lampFlags} from './traffic.js'
import {DOOR,cut} from './street-door.js'
import {lookOutside,seatedBatch,busFrame,localBoard,driverSeat,driverStyle,driverBatches,driverTones} from './bus-crew.js'
import {roadGrip,column} from './street-grip.js'
import {scooterTrim,roadRotor} from './scooter-trim.js'
import {TrafficMirror} from './traffic-mirror.js'
import {contactPlane,spring,sprayBudget,roadSpray} from './street-contact.js'
const ROWS=120,GLARES=10*ROWS,COLS=8,T3=T.CanvasTexture,T_LIN=T.LinearMipmapLinearFilter
/** what is painted on the sides: where [middle x, middle y, length, height], the two colours, which of the eight texts */
const INK_=[.03,.03,.034]
const TEXT={taxi:[[-.64,.655,.62,.155],[.42,.012,.010],[.02,.02,.02],[0,1]],truck:[[-1.05,.925,1.05,.2625],[.72,.72,.70],[.72,.60,.10],[2,3,-1]],van:[[-.78,.835,1.10,.275],[.025,.07,.26],[.46,.03,.02],[4,5,6,-1]],bus:[[-1.255,.811,1.592,.398],[.74,.74,.72],[.74,.74,.72],[7]],dumper:[[0,-9,1,1],[.6,.6,.58],[.6,.6,.58],[-1],[1.90,1.72]],
 container:[[2.91,1.3225,.90,.225],INK_,INK_,[8]],lorry:[[2.91,1.3225,.90,.225],INK_,INK_,[9,11]],mixer:[[2.91,1.3225,.90,.225],INK_,INK_,[10]],reeferL:[[2.91,1.3225,.90,.225],INK_,INK_,[12]],reefer:[[1.15,.766,.56,.14],INK_,INK_,[12]],veg:[[1.15,.766,.56,.14],INK_,INK_,[13]],canvas:[[1.15,.766,.56,.14],INK_,INK_,[14,15,11]]}
/** stripes along the side, painted on the metal: [from, to] in height for each of two, their colours */
const BAND={amb:[[.80,.925,.955,.985],[.46,.016,.014],[.46,.016,.014]],police:[[.565,.690,.520,.550],[.016,.070,.27],[.46,.016,.014]]}
/** two sheets of writing in one picture: 64 number plates, eight texts for doors and sides. red = first colour, green = second */
function writing(route){const c=document.createElement('canvas');c.width=1024;c.height=1536;const x=c.getContext('2d'),A='ABCDEFGHJKLMNPQRSTUVWXYZ',D='01235678 9'.replace(' ','');let s=7;const R=n=>{s=(s*16807)%2147483647;return s%n};x.fillStyle='#000';x.fillRect(0,0,1024,1536);x.textAlign='center';x.textBaseline='middle';
 for(let i=0;i<64;i++){const k=i>>4,L=k===0?A[R(24)]+A[R(24)]:k===1?'D'+A[R(24)]:k===2?(i&8?'L':'K')+A[R(24)]:'E'+A[R(24)],a=(k===0?'ABRKN'[R(5)]:k===1?'T':'K')+L,n=D[R(9)]+D[R(9)]+D[R(9)]+D[R(9)],X=(i%8)*128,Y=(i>>3)*64;x.fillStyle='#f00';x.save();x.translate(X+64,Y+34);x.scale(.80,1);x.font='800 41px Got,GB,sans-serif';x.fillText(a+'-'+n,0,1,146);x.restore();for(const q of[-1,1])x.fillRect(X+64+q*38-3,Y+5,6,4)}
 const T=[['海口計程車行','無線電叫車'],['大漁計程車','合作社　168 隊'],['阿海鮮魚','南方澳　現撈直送'],['水旺水電行','冷氣　馬達　抽水肥'],['阿財水電','通水管　抓漏　換燈'],['明月海產','批發　宅配'],['福氣瓦斯行','二十四小時　送到家'],localBoard(route),['大鯨海運','貨櫃　拖運　蘇澳港'],['坤在交通','砂石　土方　鋼材'],['山城預拌','混凝土　壓送'],['島嶼貨運','全省　回頭車'],['南方澳冷凍','低溫　全程不斷'],['高山蔬菜','梨山　武陵　直送'],['阿水搬家','大小搬家　精緻搬運'],['春生農產','合作社　自產自銷']];
 T.forEach(([a,b],i)=>{const X=(i%2)*512,Y=512+(i>>1)*128;x.fillStyle='#f00';x.font='800 70px Got,GB,sans-serif';x.fillText(a,X+256,Y+44,490);x.fillStyle='#0f0';x.font='800 34px Got,GB,sans-serif';x.fillText(b,X+256,Y+102,480)});
 const t=new T3(c);t.flipY=false;t.anisotropy=4;t.generateMipmaps=true;t.minFilter=T_LIN;t.needsUpdate=true;return t}
/** what things are made of: colour, how rough, how much metal, coat of varnish, what lights it up (0 nothing 1 head 2 tail and brake 3 turn 4 reverse 5 roof lamp 6 board of light 7 beacon) */
// Reflector height, inverse half depth, width of the amber insert.
// The surrounding lens stays clear when the flasher is off.
const FRONT_LENS={
 moto:[.782,28.57,.68],scoot:[.790,17.86,.71],
 sedan:[.648,16.25,.21],taxi:[.648,16.25,.39],suv:[.8074,20,.32],
 hatch:[.673,11.63,.20],van:[.692,9.97,.54],truck:[.731,13.43,.56],
 bus:[.700,11.11,.54],garbage:[1.260,14.27,.61],dumper:[1.260,14.27,.61]
}
const STUFF={paint:[-1,-1,-1,.24,0,1,0],hood:[-1,-1,-1,.24,0,1,0],kit:[-1,-1,-1,.28,0,1,0],hull:[.16,.030,.018,.62,0,0,0],black:[.014,.014,.015,.52,0,0,0],gap:[.002,.002,.002,1,0,0,0],glass:[.010,.012,.012,.04,0,1,0],film:[.008,.010,.011,.05,0,1,0],cover:[.02,.02,.02,.03,0,1,0],
 posl:[.62,.64,.66,.2,0,.6,1],headr:[.6,.62,.64,.1,.8,.5,1],headp:[.038,.052,.074,.15,.60,1,1],chrome:[.62,.63,.64,.10,1,0,0],chromed:[.50,.51,.52,.42,.75,.4,0],taill:[.30,.006,.007,.14,0,.9,2],turnr:[.42,.12,.008,.16,0,.8,3],turnf:[.45,.16,.015,.16,0,.8,3],ambl:[.42,.13,.010,.2,0,.6,3],revl:[.50,.50,.51,.14,0,.8,4],reflr:[.28,.010,.010,.28,0,.4,0],fog:[.45,.36,.10,.12,0,.8,1],fogw:[.049,.057,.066,.12,.43,.81,1],
 mesh:[.012,.012,.013,.6,0,0,0],fins:[.05,.05,.052,.5,.6,0,0],int:[.020,.020,.021,.8,0,0,0],cloth:[.050,.050,.055,.92,0,0,0],cloth2:[.022,.070,.19,.88,0,0,0],leather:[.018,.017,.016,.55,0,0,0],metal:[.20,.20,.21,.38,1,0,0],steel:[.24,.245,.25,.45,1,0,0],gauge:[.02,.02,.02,.4,0,0,0],mirror:[.70,.72,.74,.03,1,0,0],mirh:[.014,.014,.015,.4,0,0,0],plate:[.66,.66,.62,.42,0,0,0],suit:[.055,.075,.12,.9,0,0,0],skin:[.42,.26,.18,.6,0,0,0],hair:[.012,.010,.009,.6,0,0,0],glove:[.38,.24,.165,.7,0,0,0],cagebar:[.1,.1,.1,.4,0,0,0],carbon:[.014,.014,.016,.3,0,.6,0],white:[.62,.62,.60,.42,0,.3,0],
 rubber:[.013,.013,.0135,.86,0,0,0],tyreside:[.016,.016,.0165,.78,0,0,0],alloy:[.36,.37,.38,.44,1,.2,0],alloylip:[.42,.43,.44,.32,1,.2,0],disc:[.28,.28,.29,.34,1,0,0],caliper:[.05,.05,.052,.5,0,0,0],ti:[.3,.3,.32,.3,1,0,0],haz:[.55,.33,.012,.5,0,0,0],tub:[.03,.10,.30,.5,0,0,0],tarp:[.040,.075,.045,.9,0,0,0],rust:[.11,.045,.022,.85,.2,0,0],stone:[.36,.35,.33,.95,0,0,0],wood:[.16,.10,.055,.85,0,0,0],boarda:[.5,.5,.48,.6,0,0,0],boardb:[.5,.5,.48,.6,0,0,0],stencil:[.60,.60,.58,.6,0,0,0],red:[.42,.022,.018,.4,0,.3,0],yellow:[.70,.42,.012,.4,0,.3,0],green:[.012,.19,.07,.45,0,0,0],
 coat:[-2,0,0,.86,0,0,0],pant:[-3,0,0,.92,0,0,0],helm:[-4,0,0,.16,0,.9,0],leaf:[.115,.235,.060,.72,0,0,0],redlamp:[.42,.020,.018,.18,0,.8,8],bluelamp:[.018,.055,.46,.18,0,.8,8],lampbox:[.70,.68,.58,.4,0,0,5],led:[.8,.30,.02,.6,0,0,6],beacon:[.62,.22,.012,.2,0,.8,7]}
const GET=`uniform highp sampler2D uCar;in float aI;flat out vec4 vO1,vO2,vPt;flat out int vFl,vLb;flat out vec3 vSg;flat out vec4 vPk;flat out float vSk;
vec4 R1,R2;vec3 org;float yaw,fork;
vec4 row(int c){return texelFetch(uCar,ivec2(c,int(aI+.5)),0);}
void load(){vec4 a=row(0);R1=row(1);R2=row(2);vPt=row(3);vec4 e=row(7);org=a.xyz;yaw=a.w;fork=e.z;vO1=vec4(a.xyz,R1.z);vO2=vec4(R2.xy,R1.w,e.w);vFl=int(R2.z+.5);vLb=int(e.x+.5);vSg=vec3(row(4).w,row(5).w,row(6).w);/* one that is parked brings the light of its place along */float still=step(5.,R2.w);R2.w-=10.*still;vPk=vec4(row(5).xyz,still>.5?1.+row(6).x:0.);vSk=row(6).y;}
vec3 turnY(vec3 p){float c=cos(yaw),s=sin(yaw);return vec3(c*p.x-s*p.z,p.y,s*p.x+c*p.z);}
vec3 tilt(vec3 p,vec2 angle){float c=cos(angle.y),s=sin(angle.y);p=vec3(p.x,p.y*c+p.z*s,p.z*c-p.y*s);c=cos(angle.x);s=sin(angle.x);return vec3(p.x*c-p.y*s,p.y*c+p.x*s,p.z);}
vec3 lean(vec3 p){return tilt(p,R1.xy);}
vec3 road(vec3 p){return tilt(p,vec2(R2.w,vPt.w));}
`
// sheet metal gives way where something ran into it
const CRUMP=`uniform vec3 uBox;out float vCr;void crumple(inout vec3 p,inout vec3 n){vCr=0.;for(int i=4;i<7;i++){vec4 d=row(i);if(d.z<=0.)break;vec2 q=p.xz-d.xy;float r=.42+1.15*d.z,a=exp(-dot(q,q)/(r*r))*smoothstep(1.75,.75,p.y-d.z*.6)*smoothstep(-.1,.22,p.y);if(a<.01)continue;vec2 u=abs(d.x)/uBox.x>abs(d.y)/uBox.z?vec2(-sign(d.x),0.):vec2(0.,-sign(d.y));
 float w=sin(p.y*23.+p.z*17.+d.x*5.)*.5+sin(p.x*29.-p.y*13.)*.5;float k=d.z*(.92+.20*w)*a;p.xz+=u*k;p.y-=.16*k*(1.-a);vec3 t=vec3(sin(p.z*19.+p.y*9.),sin(p.x*21.+p.z*11.),sin(p.y*27.-p.x*8.));n=normalize(n+t*a*d.z*1.5);vCr=max(vCr,a*min(1.,d.z*2.6));}}
`
const LIGHTV=`out highp vec2 vSD;`
const BODYV=VCOM+GET+CRUMP+`in vec4 position;in vec4 aN;out vec4 vN;out vec3 vP;flat out int vM;
uniform vec4 uScreen,uSpindles,uSweep;
uniform bool uTrafficMirror;
uniform vec3 uHead;
uniform vec4 uColumn;
uniform float uTime,uRain;
// The near mesh holds each arm and blade in spindle space. Convert
// travelled distance up the pane back to height and follow its crown.
void sweep(inout vec3 p,inout vec3 n,bool left){
 float phase=fract(.423*vSg.z);
 float cycle=uTime*mix(4.45,6.12,phase)+phase*6.283185;
 float f=vPk.w>.5?0.:smoothstep(.012,.55,uRain)*(.5-.5*cos(cycle));
 float angle=.046+f*(left?uSweep.z:uSweep.w);
 float c=cos(angle),s=sin(angle);
 float z=(left?uSpindles.z:uSpindles.w)+p.x*c-p.y*s;
 float travel=p.x*s+p.y*c;
 float y=.021+travel*(uSweep.x+travel*uSweep.y);
 float side=uSpindles.x+uSpindles.y*y;
 float x=uScreen.x+y*(uScreen.z+y*uScreen.w)+z*z*side;
 vec3 axis=normalize(vec3(1.,-uScreen.z-2.*y*uScreen.w-z*z*uSpindles.y,-2.*z*side));
 p=vec3(x,uScreen.y+y,z)+axis*(.005+p.z);
 n=axis;
}
void main(){load();vec3 p=position.xyz*modelMatrix[0].x,n=normalize(aN.xyz);vM=int(position.w+.5);
 // A signed AO tags all occupants, including shoes and accessories.
 // A parked and a moving vehicle may share a single instanced draw.
 if(aN.w<0.&&(vPk.w>.5||(vLb&16)!=0||((vFl&(128|512))!=0&&!uTrafficMirror))){gl_Position=vec4(2.,2.,2.,1.);return;}
 // Tagged parts use the same axle as the front wheel. Rotate the
 // entire mudguard, sliders and brake hardware together and carry
 // road travel through to the steering head, independent of wheel spin.
 bool slider=vM>=256;
 if(slider){
  vM-=256;
  const vec2 hub=vec2(.645,.001);
  float c=cos(fork),s=sin(fork);
  mat2 steer=mat2(c,s,-s,c);
  p.xz=steer*(p.xz-hub)+hub;n.xz=steer*n.xz;
 }else if(vM>=128){
  // The steering assembly stays on its column. Cloth extends from
  // the stationary elbow to the moving cuff without changing hands.
  vM-=128;
  vec3 axis=vec3(uColumn.w,-sqrt(max(0.,1.-uColumn.w*uColumn.w)),0.);
  float a=.37*tanh(4.*fork),s=sin(a),c=cos(a);
  p-=uColumn.xyz;
  p=p*c+cross(axis,p)*s+axis*dot(p,axis)*(1.-c)+uColumn.xyz;
  n=n*c+cross(axis,n)*s+axis*dot(n,axis)*(1.-c);
 }
 // Remove just the old head. Gloves, jacket and lap belt still fit
 // their own cockpit. AO is signed only on the original occupants.
 if(aN.w<0.&&(vFl&1024)!=0&&!uTrafficMirror&&p.x>uHead.x-.29&&p.x<uHead.x+.24&&
    (p.y>uHead.y-.072||vM==uSkin||vM==uGlove||vM==uHair)){
  gl_Position=vec4(2.,2.,2.,1.);return;
 }
 if(vM==uWipeA||vM==uWipeB)sweep(p,n,vM==uWipeA);
 vP=p;
 // The two-wheelers turn the bars, brake levers, cowl and mirrors
 // about the top of the fork. Keep lamp UVs in the original frame.
 if((vFl&256)!=0&&(p.y>.944||vM==uFilm||vM==uChrome&&p.y>.92)&&p.x>.055){
  float a=fork*(aN.w<0.?smoothstep(.055,.264,p.x):1.);
  float u=cos(a),v=sin(a);
  p.x-=.395;p.xz=mat2(u,v,-v,u)*p.xz;p.x+=.395;
  n.xz=mat2(u,v,-v,u)*n.xz;
 }
 if(slider){
  vCr=0.;
  vec2 angles=vec2(R2.w,R1.y);
  p=tilt(p,angles);n=tilt(n,angles);
 }else{
  crumple(p,n);p=lean(p);n=lean(n);
 }
 vN=vec4(turnY(n),(vFl&1024)!=0&&!uTrafficMirror?aN.w:abs(aN.w));place(org+turnY(p));}`
// The same trouser/boot topology in both stances, one instance per rider.
// The sole swings out past the footboard before coming down onto the road.
const LEGV=VCOM+GET+CRUMP+`in vec4 position,aN,aStop,aStopN;
in float aStep;
out vec4 vN;out vec3 vP;flat out int vM;
void main(){
 load();
 float t=aStep-.30*sign(position.z)*aStep*(1.-aStep);
 t=t*t*(3.-2.*t);
 vec3 p=mix(position.xyz,aStop.xyz,t)*modelMatrix[0].x;
 vec4 normal=mix(aN,aStopN,t);
 // The packed riders sit 38 mm lower than the articulated rider.
 // Lift the resting boots onto this board, then swing each heel clear
 // of its edge. Keep both final contacts unmodified at the road.
 float ankle=1.-smoothstep(.40,.90,position.y*modelMatrix[0].x);
 float lift=4.*t*(1.-t)*ankle,rest=(1.-t)*ankle;
 p.z+=sign(p.z)*(lift*.101-.031*rest);
 p.x-=lift*.033+.034*rest;p.y+=lift*.107+.0385*rest;
 vec3 n=normalize(normal.xyz);
 vM=int(position.w+.5);vP=p;crumple(p,n);
 vN=vec4(turnY(lean(n)),normal.w);place(org+turnY(lean(p)));
}`
const WHEELV=VCOM+GET+`in vec4 position;in vec4 aN;in vec4 aW;out vec4 vN;out vec3 vP;flat out int vM;out float vCr;
void main(){load();vCr=0.;vec4 e=row(7);vec3 p=position.xyz*modelMatrix[0].x,n=normalize(aN.xyz);vM=int(position.w+.5);vP=vec3(0.,.95,aW.y);
 // Two-wheelers have no crash displacement on their spinning wheels.
 // Keep the bind position for their tread and machined brake surfaces.
 if((vFl&256)!=0){
  // One instanced draw for both axles. The machined disc and its
  // carriers are on the right of the FRONT hub. The rear has a drum.
  if(vM>=128){
   if(aW.w<.5){gl_Position=vec4(2.,2.,2.,1.);return;}
   vM-=128;
  }
  vCr=-1.;vP=p;
 }
 float sg=sign(aW.y),a=e.y,c=cos(a),s=sin(a);p=vec3(p.x*c+p.y*s,p.y*c-p.x*s,p.z*sg);n=vec3(n.x*c+n.y*s,n.y*c-n.x*s,n.z*sg);if(aW.w>.5){float b=e.z;c=cos(b);s=sin(b);p=vec3(c*p.x-s*p.z,p.y,s*p.x+c*p.z);n=vec3(c*n.x-s*n.z,n.y,s*n.x+c*n.z);}
 // Mirroring across the axle also reverses triangle winding. Restore the
 // outward normal before the two-sided fragment shader flips back faces.
 // A single-track wheel leans about its contact patch together with
 // the fork. A car's wheels stay on the bank beneath the suspension.
 vec2 angles=vec2(R2.w,abs(aW.y)<.0015?R1.y:vPt.w);
 p+=vec3(aW.x,abs(aW.z),aW.y);
 vN=vec4(turnY(tilt(n,angles))*sg,aN.w);place(org+turnY(tilt(p,angles)));}`
// a door on its hinge: the front edge stays, the rest swings out
const SWING=`uniform vec4 uHg;in float aD;void swing(inout vec3 p,inout vec3 n){float a=aD*uHg.w,c=cos(a),s=sin(a);p-=uHg.xyz;p=vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x)+uHg.xyz;n=vec3(c*n.x+s*n.z,n.y,c*n.z-s*n.x);}
`
const LIGHTF=`uniform samplerCube uEnv;uniform float uMip;uniform sampler2D uLMs,uLMa,uLM2;uniform highp sampler2D uMt;
flat in vec4 vO1,vO2,vPt,vPk;flat in float vSk;flat in int vFl,vLb;
vec3 env(vec3 r,float l){vec3 c=textureLod(uEnv,r,l*uMip).rgb;float m=max(c.r,max(c.g,c.b));return c*(min(m,mix(9.,3.2,uNight))/max(m,.001));}
vec2 atRoad(vec3 g){return vec2(vO1.w+g.x*vO2.x+g.z*vO2.y,vO2.z-g.x*vO2.y+g.z*vO2.x);}
vec2 luv(vec2 q){float r=floor(q.x/512.);return vec2((q.x-r*512.)/512.,(r*113.+56.5+clamp(q.y,-13.8,13.8)*4.)*uTk.w);}
/* sun, open sky, street lamps where this point stands */
float sunAt(vec3 P){if(vPk.w>.5)return vPk.w-1.;vec3 g=P-vO1.xyz;return dap(texture(uLMs,luv(atRoad(g-uSunDir*(max(g.y,0.)/max(uSunDir.y,.12))))).r,P,0.);}
float skyAt(vec3 P){if(vPk.w>.5)return vSk;return texture(uLMa,luv(atRoad(P-vO1.xyz))).r;}
vec3 lampsAt(vec3 P){if(vPk.w>.5)return vPk.rgb*uLampK;vec2 q=atRoad(P-vO1.xyz);vec3 l=texture(uLM2,luv(q)).rgb;return l*l*lampK(q.x);}
`
const BODYF=FCOM+LIGHTF+`uniform vec3 uDriverTone[4];uniform sampler2D uSg;uniform vec4 uPl,uDc;uniform float uPw;uniform vec3 uCa,uCb,uInsert,uBa,uBb;uniform vec4 uBn;flat in vec3 vSg;const vec3 CT[8]=vec3[8](vec3(.30,.035,.03),vec3(.045,.10,.22),vec3(.50,.49,.46),vec3(.030,.032,.036),vec3(.42,.30,.10),vec3(.05,.14,.08),vec3(.34,.12,.18),vec3(.16,.17,.18)),PT[4]=vec3[4](vec3(.028,.045,.10),vec3(.022,.022,.025),vec3(.20,.17,.12),vec3(.09,.095,.10));const vec3 PB[4]=vec3[4](vec3(.66,.66,.63),vec3(.66,.66,.63),vec3(.010,.17,.075),vec3(.66,.66,.63)),PF[4]=vec3[4](vec3(.012),vec3(.46,.012,.010),vec3(.70),vec3(.008,.15,.07));
float number(vec2 q,float px){int p=int(vSg.x+.5);q=clamp(q,.004,.996);return textureLod(uSg,(vec2(float(p%8),float(p/8))+vec2(q.x,1.-q.y))/vec2(8.,24.),log2(max(px*128.,1.))).r;}
in vec4 vN;in vec3 vP;flat in int vM;in float vCr;uniform vec3 uBox;
// 7 segments, clockwise from the top with the centre last.
// One cell per fragment on the live motorcycle LCD. No atlas.
float bikeReadout(vec2 p,int speed,float w){
 const int mask[10]=int[10](63,6,91,79,102,109,125,7,127,111);
 int cell=int(clamp(floor(p.x),0.,2.));
 int value=cell==2?speed:cell==1?speed/10:speed/100;
 if(value==0&&cell!=2)return 0.;
 vec2 q=vec2(p.x-float(cell)-.5,p.y);
 vec2 r=abs(q);
 int h=r.y<.375?6:q.y>0.?0:3;
 int v=q.x>0.?(q.y>0.?1:2):(q.y>0.?5:4);
 int bits=mask[value%10];
 float dx=max(r.x-.272,abs(r.y-(h==6?0.:.75))-.069);
 float dy=max(abs(r.x-.335)-.071,abs(r.y-.375)-.285);
 float d=min((bits&(1<<h))!=0?dx:1.,(bits&(1<<v))!=0?dy:1.);
 return 1.-smoothstep(-w,w,d);
}
void main(){${''}float thr=h21(gl_FragCoord.xy*.731);if(vO2.w<.995&&vO2.w<thr)discard;vec3 N=normalize(vN.xyz),V=normalize(cameraPosition-vW);if(!gl_FrontFacing)N=-N;float ao=clamp(abs(vN.w),0.,1.);
 vec4 A=texelFetch(uMt,ivec2(vM,0),0),B=texelFetch(uMt,ivec2(vM,1),0);vec3 a=A.x<0.?vPt.rgb:A.rgb;float ro=A.w,met=B.x,cc=B.y;int kind=int(B.z+.5);bool paint=A.x<0.&&A.x>-1.5;if(A.x<-1.5){int r=int(vSg.z+.5);a=A.x>-2.5?CT[r%8]:A.x>-3.5?PT[(r/8)%4]:CT[(r/32)%8]*1.15;}
 float px=length(fwidth(vP))*.75;
 // Match the atlas head on this instance. The signed occupant AO
 // keeps painted bodywork, controls and seats on the vehicle shader.
 if((vFl&1024)!=0&&vN.w<0.){
  bool skin=vM==uHandTint;
  if(skin)a=uDriverTone[(vLb>>6)&3];
  if(dot(N,V)<0.)N=-N;
  float key=dot(N,normalize(uSunDir+vec3(.02,.22,.01)))+(ao-.62)*.35;
  float lit=smoothstep(.0,.075,key),hem=smoothstep(.20,.55,ao);
  vec3 tint=skin?vec3(1.,.85,.76):vec3(.84,.83,.91);
  vec3 diffuse=shI(normalize(N*.25+vec3(0.,.75,0.)));
  diffuse=mix(diffuse,vec3(dot(diffuse,vec3(.3,.59,.11)))*vec3(1.02,1.,.97),.60);
  diffuse*=(skin?vec3(1.34,1.22,1.05):vec3(1.12))*.88*(.70+.30*hem);
  vec3 col=a*diffuse*mix(tint*1.02,vec3(1.),lit);
  col+=a*uSunCol*.14*lit*((skin?.47:.70)/PI)*(.6+.4*hem);
  float u=smoothstep(-.12,.18,N.y+.35*dot(N,V));
  col+=vec3(.397,.347,.281)*uLampK*a/PI*2.*mix(tint*.55,vec3(1.),u);
  col+=beams(vW,N,V,a,.9)+tails(vW,N,a);
  col*=1.-.30*smoothstep(.70,.98,1.-abs(dot(N,V)));
  oC=vec4(fogC(col,vW),-1./vZ);return;
 }
 if(kind==6&&vP.x>5.21){
  vec2 q=vec2(.5-vP.z/1.70,(2.591-vP.y)/.224);
  vec2 uv=vec2(.5+.5*q.x,(7.+q.y*.672)/12.);
  float mark=textureLod(uSg,uv,clamp(log2(max(1.,px*290.)),0.,4.)).r;
  vec3 panel=vec3(.008,.009,.012);
  if(vPk.w<.5)panel+=vec3(1.,.386,.034)*mark*mix(2.18,1.36,uNight);
  oC=vec4(fogC(panel,vW),-1./vZ);return;
 }
 if(vM==uPlate){float f=sign(vP.x);vec2 q=vec2(-f*vP.z/uPw+.5,(vP.y-(f>0.?uPl.x:uPl.y))/uPw*2.+.5);int k=int(vSg.x+.5)/16;a=mix(PB[k],PF[k],number(q,px/uPw));if(!gl_FrontFacing)a=vec3(.02);}
 if(vSg.y>-.5&&kind==0&&abs(vP.z)>uBox.z*.78){vec2 q=vec2((vP.x-uDc.x)/uDc.z*sign(vP.z),(vP.y-uDc.y)/uDc.w)+.5;if(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.){int d=int(vSg.y+.5);vec2 t=textureLod(uSg,vec2((float(d%2)+q.x)/2.,(4.+float(d/2)+1.-q.y)/12.),log2(max(px/uDc.z*512.,1.))).rg;a=mix(mix(a,uCa,t.x),uCb,t.y);ro=mix(ro,.45,max(t.x,t.y));}}
 if(paint&&uBn.x>0.&&abs(vP.z)>uBox.z*.72){float w=max(px,.0015);a=mix(a,uBa,smoothstep(uBn.x-w,uBn.x+w,vP.y)*smoothstep(uBn.y+w,uBn.y-w,vP.y));a=mix(a,uBb,smoothstep(uBn.z-w,uBn.z+w,vP.y)*smoothstep(uBn.w+w,uBn.w-w,vP.y));}
 if(uPl.w>0.&&vP.x<-uBox.x*.8&&abs(vP.y-uPl.z)<uPl.w*.25&&abs(vP.z)<uPl.w*.5){float t=number(vec2(vP.z/uPl.w,(vP.y-uPl.z)/uPl.w*2.)+.5,px/uPl.w);a=mix(a,uCa,t);ro=mix(ro,.6,t);}
 /* what the road throws up, and what the crash did to the varnish */float dirt=(1.-smoothstep(.12,.75,vP.y))*(.10+.12*vns(vP.xz*5.+vP.y*3.));if(kind==0)a=mix(a,vec3(.10,.088,.070),dirt*(1.-met)*(paint?1.:.28));if(vCr>.02&&kind==0){float s=vns(vP.xy*31.+vP.z*23.);float bare=smoothstep(.62,.92,vCr*(.45+.8*s));a=mix(a*(1.-.45*vCr),vec3(.085,.085,.09),bare*.42);cc*=1.-.8*vCr;ro=mix(ro,.5,vCr);}
 // Bind-space chevrons follow spin, the double groove follows the rim.
 // Fade at a distance to suppress flicker on small screens.
 if(vCr<-.5){
  float d=length(vP.xy),z=abs(vP.z);
  float nearWheel=1.-smoothstep(.002,.008,px);
  if(vM==uTire){
   float t=atan(vP.y,vP.x)*4.29718;
   float phase=t-10.6*z+.36*step(0.,vP.z);
   float centre=1.-smoothstep(.026,.048,z);
   float grooves=smoothstep(.289,.465,abs(fract(phase)-.5))*smoothstep(.0,.012,z);
   float bead=1.-smoothstep(.002,.005,abs(d-.167));
   float rib=1.-smoothstep(.001,.004,abs(z-.008));
   a*=.76+.46*centre+nearWheel*(.34*bead-centre*(.76*grooves+.37*rib));
   ro=.87-.15*uRain;
  }else if(vM==uDisc){
   float angle=atan(vP.y,vP.x);
   float slot=cos(angle*20.+(d-.092)*69.);
   float vent=smoothstep(.50,.87,slot)*(1.-smoothstep(.003,.007,abs(d-.095)));
   float lip=1.-smoothstep(.0008,.0025,abs(d-.108));
   a=vec3(.25,.264,.28)*(.95+nearWheel*(.075*cos(d*966.)+.37*lip-.86*vent));
   ro=.49;met=.61;
  }else{
   // Powder-coated spokes and a narrow turned lip. A polished
   // wheel should not become a white wall when it catches the sun.
   float chamfer=1.-smoothstep(.001,.005,abs(d-.144));
   a=a*.43+vec3(.13,.135,.14)*chamfer;
   cc=0.;met=min(met,.59);ro=max(ro,.57);
  }
 }
 vec3 em=vec3(0.);
 // A small speed scale and telltales under the inclined cover. Only
 // close motorcycle panels have glass, no extra texture or draw.
 if((vFl&256)!=0&&(vM==uBikeDial||vM==uRoundDial)){
  bool roundFace=vM==uRoundDial;
  // The rider looks along +X, toward +Z on the right. Start the
  // needle at seven o'clock and sweep clockwise through twelve.
  vec2 t=vec2(vP.z*(roundFace?11.11:8.55),(vP.y-1.067)*24.39);
  float edge=1.-smoothstep(.0015,.008,px);
  vec2 h=vec2(t.x*(roundFace?2.25:2.03)+.607,t.y+.07);
  float d=length(h),arc=smoothstep(-.64,-.51,h.y);
  int kmh=vLb>>8;
  float speed=float(kmh)/127.;
  float theta=mix(3.72,-.58,speed);
  vec2 needleAxis=vec2(cos(theta),sin(theta));
  float marks=smoothstep(.43,.8,cos(28.*atan(h.y,h.x)))*smoothstep(.64,.7,d);
  float needle=(1.-smoothstep(.016,.054,abs(dot(h,vec2(-needleAxis.y,needleAxis.x)))))*
    step(-.08,dot(h,needleAxis))*(1.-smoothstep(.62,.75,d));
  float dial=(.046+marks*.39+.39*smoothstep(.86,.895,d))*arc*(1.-smoothstep(.897,.946,d));
  dial+=.35*(1.-smoothstep(.058,.102,d));
  vec2 panel=t-vec2(.505,.036);
  float lcd=1.-smoothstep(.93,1.,max(abs(panel.x)*3.22,abs(panel.y)*2.07));
  float unit=panel.x*15.8+4.;
  float bars=step(.23,fract(unit))*step(0.,unit)*step(floor(unit)+.5,speed*8.)*
    step(abs(panel.y+.322),.048);
  float nums=bikeReadout(vec2(panel.x*5.79+1.5,(panel.y-.082)*3.19),kmh,clamp(px*45.,.016,.13));
  em=vec3(.47,.84,.97)*(.012+edge*(dial+lcd*(.048+.45*bars+.92*nums)))+vec3(1.,.066,.012)*needle*edge;
  a=vec3(.009,.013,.018);cc=.38;ro=.30;
 }
 // Ribs fade as soon as the lens is too small to resolve them.
 if(vM==uTurnF && uInsert.y>0.){
  float d=(vP.y-uInsert.x)*uInsert.y,w=px*uInsert.y;
  float width=uInsert.z;
  float band=1.-smoothstep(width-.095,width+.095+w*.36,abs(d+.08));
  float edge=smoothstep(.68,.99,abs(d));
  float flute=1.-smoothstep(.10,.63,w);
  float cut=smoothstep(.34,.49,abs(fract(4.*d+vP.z*7.)-.5));
  vec3 clear=mix(vec3(.062,.078,.094),vec3(.22,.24,.25),.5+d*.43);
  a=mix(clear,vec3(.31,.071,.007),band)*(1.-.50*edge)*(1.-cut*flute*.28);
  met=.43;cc=.88;ro=.27;
 }
 if(kind>0&&vPk.w<.5){bool front=vP.x>0.,right=vP.z>0.;int bit=front?(right?1:2):(right?4:8);bool ok=(vLb&bit)!=0;float rim=.55+.45*sat(dot(N,V));
  bool bike=uPw<.30;
  // One central lens (round lamp or tail) or a left/right pair.
  bool solo=bike&&(kind==2||(kind==1&&vP.y>.90));
  if(solo)ok=(vLb&(front?3:12))!=0;
  if(!ok&&kind<5){a*=.35;cc*=.3;ro=.7;}
  else if(kind==1){if((vFl&${FLAG.head})!=0)em=vec3(1.,.94,.82)*(vM==uPos1?1.6:vM==uLower?1.15:5.5)*rim;else if(vM==uPos1)em=vec3(1.,.97,.92)*1.5;}
  else if(kind==2){float k=(vFl&${FLAG.brake})!=0?2.6:(vFl&${FLAG.head})!=0?.75:0.;em=vec3(1.,.022,.012)*k*rim;}
  else if(kind==3){if((vFl&(right?${FLAG.right}:${FLAG.left}))!=0)em=vec3(1.,.34,.02)*3.2*rim;}
  else if(kind==4){if((vFl&${FLAG.back})!=0)em=vec3(1.,.96,.88)*3.;}
  else if(kind==5){em=vec3(1.,.86,.46)*((vFl&${FLAG.roof})!=0?mix(.35,1.5,uNight):0.);}
  else if(kind==6)em=vec3(1.,.42,.05)*mix(1.6,2.2,uNight);
  else if(kind==7){float w=pow(sat(.5+.5*sin(uTime*7.+vP.z*2.6+vP.x)),6.);em=vec3(1.,.36,.03)*((vFl&${FLAG.beacon})!=0?.25+4.5*w:0.);}
  else if(kind==8){float ph=uTime*9.5+(A.r>A.b?0.:3.14)+vPt.w*0.;em=(A.r>A.b?vec3(1.,.03,.02):vec3(.05,.16,1.))*((vFl&${FLAG.beacon})!=0?.20+6.5*pow(sat(.5+.5*sin(ph)),4.):.12);}/* one side, then the other */
  if(bike&&(kind==1||kind==2)){
   bool twin=front&&!solo;
   float z=abs(vP.z);
   vec2 uv=twin?vec2((z-.085)*15.,(vP.y-.780-.405*(z-.02))*26.):
     front?vec2(vP.z,vP.y-1.035)*16.5:vec2(vP.z*13.3,(vP.y-.70)*33.);
   float radius=twin?max(abs(uv.x),abs(uv.y)):length(uv);
   float backing=smoothstep(.77,.97,radius);
   float fresnel=1.-smoothstep(.12,.48,abs(fract(4.5*radius)-.5));
   float focus=1.-smoothstep(.12,.74,length(uv));
   float detail=1.-smoothstep(.002,.013,px);
   float prism=mix(.78,.58+.42*fresnel,detail);
   if(front&&!twin){
    float ribs=cos(uv.x*56.)*cos(uv.x*56.);
    float bezel=1.-smoothstep(.045,.085,abs(radius-.617));
    prism=mix(.8,.6+.11*ribs+.49*bezel,detail);
    focus=.18+.72*(1.-smoothstep(.20,.38,radius));
   }
   if(ok){
    vec3 reflector=front?vec3(.41,.45,.49):vec3(.34,.008,.012);
    a=mix(reflector*(.30+.7*prism),vec3(.017,.022,.029),backing);
    // The inner shield reflects the road. The lower part catches sky.
    // Fade the prismatic grooves at a distance to avoid aliasing.
    if(front){
     float bright=1.-smoothstep(.18,.46,length((uv-vec2(.19,-.32))*vec2(.51,1.36)));
     a*=.98-.31*clamp(uv.y,-1.,1.);
     a+=detail*(1.-backing)*(.16*focus+.32*bright)*vec3(.94,.97,1.);
    }
    cc=.86;ro=.22;met=.53;
    float power=front?.095+.73*focus:.44+.46*focus;
    em*=mix(front?.31:.60,power,detail)*prism*(1.-backing*.96);
   }
  }
  em*=mix(.55,1.,uNight);}
 vec3 sp=mix(vec3(.04*(1.-.75*ro*ro)),a,met);a*=1.-met;
 float sn=uSunDir.y>.0?sunAt(vW):0.,sky=mix(.32,1.,skyAt(vW)),nv=abs(dot(N,V))+.001;vec3 R=reflect(-V,N);
 vec3 c=a*shI(N)*(ao*.65+.35)*ao*sky;vec3 L=uSunDir;float nl=dot(N,L);if(nl>0.){vec3 H=normalize(L+V);float nh=sat(dot(N,H)),al=max(ro*ro,.01),F=pow(1.-sat(dot(L,H)),5.);c+=uSunCol*sn*nl*smoothstep(.05,.45,ao+.12)*(a/PI+(sp+(1.-sp)*F)*min(ggx(nh,al)*vis(nl,nv,al),4.));if(cc>0.)c+=uSunCol*sn*nl*cc*(.05+.95*F)*min(ggx(nh,.026)*vis(nl,nv,.08),5.)*.45;}
 float fr=pow(max(1.-nv,0.),5.),so=sat(ao*1.5-.15);c+=env(R,ro*1.05)*(sp+(max(vec3(1.-ro),sp)-sp)*fr)*so*sky;
 if(cc>0.){vec3 coat=env(R,.035);if(paint){float band=smoothstep(-.16,.24,R.y),streak=1.-smoothstep(.012,.105,abs(R.y-.115)),open=smoothstep(.10,1.35,dot(coat,vec3(.21,.72,.07)));coat+=vec3(.66,.81,1.)*(.43*band+1.25*streak)*(.32+.68*open)*sky*mix(1.,.24,uNight);}c+=coat*cc*(.045+.955*fr)*so*(.45+.55*sky);}
 // Tinted side panes and truck windscreens. Their opaque backs hide the low-detail cabs.
 if(vM==uFilm){
  float horizon=smoothstep(-.15,.18,R.y),glint=1.-smoothstep(.01,.13,abs(R.y-.11));
  vec3 daylight=vec3(.58,.80,.94)*(mix(1.,.11,uNight)*sky);
  c+=daylight*(.015+.067*horizon+.055*glint)*mix(.5,1.,ao);
 }
 vec3 lamp=lampsAt(vW);c+=lamp*(a+sp*.25)*(.30+.70*sat(N.y*.5+.5))*.32*ao;
 c+=beams(vW,N,V,a+sp*.2,ro)+tails(vW,N,a);
 // Very sheltered surfaces under a sill get no direct light.
 c*=mix(.16,1.,smoothstep(.02,.45,ao+max(0.,vP.y-.2)*1.9));
 /* the door is open: daylight falls in, and the little lamp in the roof comes on */if((vLb&32)!=0&&(CABIN)){vec3 l=vec3(-.12,uBox.y-.13,0.)-vP;float d=dot(l,l)+.10;c+=(a*1.3+vec3(.026,.025,.024))*(vec3(1.,.86,.62)*(.30+.70*sat(dot(N,normalize(l))))/d*mix(.10,.50,uNight)+shI(vec3(0.,1.,0.))*sky*.15);}
 if(vCr<-.5)c=c/(1.+c*1.62);
 c+=em;oC=vec4(min(max(fogC(c,vW),0.),vec3(60.)),-1./vZ);}`
const GLASSF=FCOM+LIGHTF+`in vec4 vN;in vec3 vP;flat in int vM;in float vCr;uniform vec3 uBox;
void main(){float thr=h21(gl_FragCoord.xy*.731);if(vO2.w<.995&&vO2.w<thr)discard;vec3 N=normalize(vN.xyz),V=normalize(cameraPosition-vW);if(dot(N,V)<0.)N=-N;float nv=dot(N,V)+.001,F=.045+.955*pow(max(1.-nv,0.),5.);float sn=sunAt(vW),sky=mix(.32,1.,skyAt(vW));vec3 R=reflect(-V,N);
 vec3 c=env(R,.02)*F*1.15*(.4+.6*sky);float nl=dot(N,uSunDir);if(nl>0.){vec3 H=normalize(uSunDir+V);c+=uSunCol*sn*nl*F*min(ggx(sat(dot(N,H)),.004),300.)*.12;}
 float al=mix(vM==uCover?.10:.53,1.,F);
 float pitch=vP.y*29.,footprint=fwidth(pitch);
 if(vM!=uCover){
  // The reflected horizon runs continuously across glass, including the pillars' shaded edges.
  float band=smoothstep(-.14,.21,R.y),line=1.-smoothstep(.015,.12,abs(R.y-.085));
  float high=smoothstep(.77,.941,vP.y/uBox.y),day=mix(1.,.08,uNight)*sky;
  vec3 sheen=vec3(.60,.81,.94)*day*(.012+.071*band+.043*line);
  al+=high*(1.-al)*.30;
  c+=sheen*mix(.60,1.,high)+vec3(.005,.014,.019)*day*al;
  if(vP.x<-uBox.x*.61){
   float wire=(1.-smoothstep(.02,.07+footprint*.5,abs(fract(pitch)-.5)))*(1.-smoothstep(.18,.78,footprint));
   c=mix(c,vec3(.068,.043,.02)*day,.5*wire);
   al+=wire*(1.-al)*.38;
  }
 }
 /* a web of cracks where it was hit */if(vCr>.12){float k=vns(vP.xy*38.)*vns(vP.zy*51.+3.);float w=smoothstep(.20,.34,abs(k-.25)*vCr*2.4);c+=vec3(.5)*shI(N)*w*.7;al=max(al,w*.8);}
 c+=beams(vW,N,V,vec3(.02),.1);oC=vec4(fogC(c/max(al,.05),vW)*al,al);}`
// the shadow: two boxes, the body and what sits on it, pulled out along the sun. And the dark right under the car
const SHV=VCOM+GET+`in vec2 position;in vec4 aS;out highp vec2 vQ;flat out vec4 vS;flat out vec2 vL;uniform vec3 uSunDir;void main(){load();float c=cos(yaw),s=sin(yaw);vec2 l=-uSunDir.xz/max(uSunDir.y,.16);vL=vec2(l.x*c+l.y*s,-l.x*s+l.y*c);vS=aS;vec2 e=abs(vL)*aS.z+.7;vQ=position*(aS.xy+e)+vL*aS.z*.5;vec3 g=vec3(vQ.x,0.,vQ.y);place(org+turnY(road(g))+vec3(0.,.009,0.));}`
const SHF=FCOM+LIGHTF+`in highp vec2 vQ;flat in vec4 vS;flat in vec2 vL;float bx(vec2 p,vec2 b){vec2 d=abs(p)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}
void main(){if(vO2.w<.3)discard;float u=bx(vQ,vS.xy-.10),under=exp(-max(u+.12,0.)*4.2)*.62+.22*exp(-max(u,0.)*1.5);float m=9.,H1=min(vS.z,vS.w);for(int i=0;i<6;i++){float t=float(i)/5.;m=min(m,bx(vQ-vL*H1*t,vS.xy*vec2(.97,.95)));if(vS.z>vS.w)m=min(m,bx(vQ+vec2(.12,0.)*vS.x-vL*mix(vS.w,vS.z,t),vS.xy*vec2(.50,.84)));}
 float sn=sunAt(vW),k=(1.-smoothstep(-.05,.12+.05*length(vL),m))*sn;vec3 sky=max(shI(vec3(0.,1.,0.)),vec3(1e-3)),sun=uSunCol*max(uSunDir.y,0.)/PI*1.0;vec3 f=mix(vec3(1.),sky/(sky+sun*3.1416*.32),k);f*=1.-under;float d=length(vW-cameraPosition);f=mix(vec3(1.),f,(1.-smoothstep(120.,260.,d))*vO2.w);oC=vec4(f,1.);}`
// light on the road in front of the lamps, red behind
const POOLV=VCOM+GET+`in vec2 position;in vec4 aS;out vec2 vQ;flat out vec4 vS;void main(){load();vS=aS;vQ=position;vec3 g=vec3(aS.x+9.5+position.x*11.,0.,position.y*6.5);if(position.x<-2.)g.x=0.;place(org+turnY(road(g))+vec3(0.,.038,0.));}`
const POOLF=FCOM+LIGHTF+`in vec2 vQ;flat in vec4 vS;void main(){if((vFl&${FLAG.head})==0||uNight<.02)discard;float x=(vQ.x+1.)*11.,z=vQ.y*6.5;float w=.9+x*.17,a=0.;for(int i=0;i<2;i++){if((vLb&(i==0?1:2))==0)continue;float q=(z-(i==0?.62:-.62))/w;if(vS.y>.5){q=z/w;if(i==1)continue;}a+=exp(-q*q*1.6)*smoothstep(0.,3.2,x)*exp(-x*.13);}a*=smoothstep(22.,15.,x);oC=vec4(vec3(1.,.90,.72)*a*.15*uNight*fogT(vW),0.);}`
const GLOWV=VCOM+GET+`in vec2 position;in vec4 aG;in vec4 aC;out vec2 vQ;flat out vec4 vC;void main(){load();vec3 p=aG.xyz,f=vec3(sign(aG.x),0.,0.);
 // The packed emitter belongs to the old round lamp. Centre it on
 // the new bevel before it turns. Twin apron lamps are stationary.
 if((vFl&256)!=0&&p.y>.92&&p.x>.1){
  p.xy=vec2(.535,1.035);
  mat2 forkR=mat2(cos(fork),sin(fork),-sin(fork),cos(fork));
  p.xz=forkR*(p.xz-vec2(.395,0.))+vec2(.395,0.);
  f.xz=forkR*f.xz;
 }
 vec3 w=org+turnY(lean(p)),d=normalize(cameraPosition-w);f=turnY(f);float k=pow(max(dot(d,f),0.),1.6);vC=vec4(aC.rgb,aC.a*k*vO2.w);vQ=position;vec4 v=viewMatrix*vec4(w+d*.25,1.);float s=aG.w*(1.+.012*min(-v.z,160.));vW=w;vZ=-v.z;v.xy+=position*s;gl_Position=projectionMatrix*v;if(vC.a<.004)gl_Position=vec4(2.,2.,2.,1.);}`
const GLOWF=FCOM+`in vec2 vQ;flat in vec4 vC;void main(){float r=length(vQ);if(r>1.)discard;float a=exp(-r*r*70.)+.20*exp(-r*r*14.)+.07*exp(-r*2.6)*(1.-r);oC=vec4(vC.rgb*a*vC.a*fogT(vW),0.);}`
const FOGT=`float fogT(vec3 P){vec3 a=fogC(vec3(1.),P)-fogC(vec3(0.),P);return clamp(dot(a,vec3(.333)),0.,1.);}\n`
const put=(s,f)=>s.replace('void main(){',f+'void main(){')
/** two files, one street: what the second brings is put beside the first. Its list of materials begins with the first one's */
export function join(a,b){for(const k in b.h.cars)a.h.cars[k]=Object.assign(b.h.cars[k],{pk:b});if(a.h.mats.some((m,i)=>m!==b.h.mats[i]))throw Error('street packs disagree');a.h.mats=b.h.mats;return a}
export class TrafficView{
 constructor(pk,sh,view){const h=pk.h;this.v=view;this.route=view.track?.kit?.id;this.mats=h.mats;this.K=h.cars;this.plane={};
  this.clip=new T.Frustum()
  this.clipView=new T.Matrix4()
  this.bounds=new T.Sphere()
  this.drop={aP:[0,0,0,0],aV:[0,0,0,0],aT:[0,0,0,0]};this.g=new T.Group();this.g.matrixAutoUpdate=false
  this.data=new Float32Array(ROWS*COLS*4);this.tex=new T.DataTexture(this.data,COLS,ROWS,T.RGBAFormat,T.FloatType)
  const n=h.mats.length,m=new Float32Array(n*2*4);h.mats.forEach((k,i)=>{const s=STUFF[k]||STUFF.black;m.set(s.slice(0,4),i*4);m.set([s[4],s[5],s[6],0],(n+i)*4)});const mt=new T.DataTexture(m,n,2,T.RGBAFormat,T.FloatType);mt.needsUpdate=true
  const U=this.U=Object.assign({},sh,{uCar:{value:this.tex},uDriverTone:{value:Array.from({length:4},()=>new T.Vector3(.42,.26,.18))},uTrafficMirror:{value:false},uMt:{value:mt},uEnv:{value:null},uMip:{value:1},uSg:{value:writing(this.route)}}),def=`const int uTire=${h.mats.indexOf('rubber')},uBikeDial=${h.mats.indexOf('gauge')},uRoundDial=${h.mats.indexOf('scope')},uDisc=${h.mats.indexOf('disc')},uHandTint=${h.mats.indexOf('skin')},uTurnF=${h.mats.indexOf('turnf')},uPos1=${h.mats.indexOf('posl')},uLower=${h.mats.indexOf('fogw')},uPlate=${h.mats.indexOf('plate')},uCover=${h.mats.indexOf('cover')},uFilm=${h.mats.indexOf('film')};\n`
  const mk=(vs,fs,o={})=>new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,vertexShader:vs,fragmentShader:fs,side:T.DoubleSide,...o}),bodyF=put(BODYF,def).replace('CABIN',['int','cloth','cloth2','leather','metal','gauge','suit'].map(k=>'vM=='+h.mats.indexOf(k)).join('||')),bodyV=put(BODYV,`const int uChrome=${h.mats.indexOf('chrome')},uFilm=${h.mats.indexOf('film')},uSkin=${h.mats.indexOf('skin')},uGlove=${h.mats.indexOf('glove')},uHair=${h.mats.indexOf('hair')},uWipeA=${h.mats.indexOf('wipeA')},uWipeB=${h.mats.indexOf('wipeB')};\n`)
  const blend={transparent:true,depthWrite:false,blending:T.CustomBlending,blendEquation:T.AddEquation}
  this.parts={};const pk0=pk;for(const id in h.cars){const c=h.cars[id],pk=c.pk||pk0,P=c.parts,box=new T.Vector3(c.L/2,c.H,c.W/2),X=TEXT[id],Y=BAND[id],v4=(a)=>({value:new T.Vector4(...a)}),v3=a=>({value:new T.Vector3(...a)}),pane=c.pane||[],u=Object.assign({},U,{uScreen:v4(pane[0]||[]),uSpindles:v4(pane[1]||[]),uSweep:v4(pane[2]||[]),uBox:{value:box},uHead:v3(driverSeat[id]||[]),uColumn:v4(column[id]?[...column[id].hub,column[id].nx]:[]),uPw:{value:id==='moto'||id==='scoot'?.26:.33},uDc:v4(X?X[0]:[0,-9,1,1]),uInsert:v3(FRONT_LENS[id]||[0,0,0]),uCa:v3(X?X[1]:[1,1,1]),uCb:v3(X?X[2]:[1,1,1]),uBn:v4(Y?Y[0]:[0,0,0,0]),uBa:v3(Y?Y[1]:[1,1,1]),uBb:v3(Y?Y[2]:[1,1,1]),uPl:v4([...this.plates(pk,P.body[0],h.mats.indexOf('plate')),X&&X[4]?X[4][0]:0,X&&X[4]?X[4][1]:0])}),bm=mk(bodyV,bodyF,{uniforms:u}),gm=mk(bodyV,put(GLASSF,def),{uniforms:u,...blend,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor}),wm=mk(WHEELV,bodyF,{uniforms:u})
   const geo=(l,wheel)=>{const q=new T.InstancedBufferGeometry();q.setAttribute('position',new T.BufferAttribute(pk.get(l.p),4));q.setAttribute('aN',new T.BufferAttribute(pk.get(l.n),4,true));q.setIndex(new T.BufferAttribute(pk.get(l.i),1));q.boundingSphere=new T.Sphere(new T.Vector3(),1e6);const cap=wheel?ROWS*6:ROWS;const I=new T.InstancedBufferAttribute(new Float32Array(cap),1);I.setUsage(T.DynamicDrawUsage);q.setAttribute('aI',I);if(wheel){const W=new T.InstancedBufferAttribute(new Float32Array(cap*4),4);W.setUsage(T.DynamicDrawUsage);q.setAttribute('aW',W)}q.instanceCount=0;return q}
   const mesh=(l,mat,wheel,ro=0)=>{const o=new T.Mesh(geo(l,wheel),mat);o.frustumCulled=false;o.matrixAutoUpdate=false;o.matrix.makeScale(l.sc,l.sc,l.sc);o.matrixWorld.copy(o.matrix);o.matrixWorldAutoUpdate=false;o.renderOrder=ro;o.visible=false;o.frame=l.frame;
    if(wheel&&(id==='moto'||id==='scoot')&&l!==P.wheel0[2])
     roadRotor(o.geometry,h.mats,l.sc,l===P.wheel0[0])
    if(l===P.body[0]&&column[id])roadGrip(o,h.mats,l.sc,column[id])
    if((id==='bus'||id==='coach')&&l.frame&&P.body.includes(l))
     busFrame(o,h.mats,l,l===P.body[1],id==='coach')
    if((id==='moto'||id==='scoot')&&P.body.includes(l)&&l.frame)
     scooterTrim(o,h.mats,l,id==='scoot',l===P.body[0])
    this.g.add(o);return o
   }
   let legs=null
   if(P.legs_up){
    const cloth=mk(LEGV,bodyF,{uniforms:u})
    legs=P.legs_up.map((ride,i)=>{
     const stop=P.legs_down[i],o=mesh(ride,cloth),g=o.geometry
     g.setAttribute('aStop',new T.BufferAttribute(pk.get(stop.p),4))
     g.setAttribute('aStopN',new T.BufferAttribute(pk.get(stop.n),4,true))
     g.setAttribute('aStep',new T.InstancedBufferAttribute(new Float32Array(ROWS),1).setUsage(T.DynamicDrawUsage))
     return o
    })
   }
   const hang=DOOR[id]&&(()=>{const D=DOOR[id],a=cut(pk,P.body[0],D,h.mats),g=cut(pk,P.glass[0],D,h.mats,false),hg={value:new T.Vector4(...a.hinge,D.side)},uL=Object.assign({},u,{uHg:hg}),vs=v=>put(v,SWING).replace('vP=p;','vP=p;swing(p,n);'),geo=q=>{const o=new T.InstancedBufferGeometry(),I=new T.InstancedBufferAttribute(new Float32Array(8),1),A=new T.InstancedBufferAttribute(new Float32Array(8),1);I.setUsage(T.DynamicDrawUsage);A.setUsage(T.DynamicDrawUsage);o.setAttribute('position',new T.BufferAttribute(q.p,4));o.setAttribute('aN',new T.BufferAttribute(q.n,4));o.setIndex(new T.BufferAttribute(q.i,1));o.setAttribute('aI',I);o.setAttribute('aD',A);o.instanceCount=0;o.boundingSphere=new T.Sphere(new T.Vector3(),1e6);return o},add=(q,m,ro)=>{const o=new T.Mesh(geo(q),m);o.frustumCulled=false;o.matrixAutoUpdate=false;o.matrixWorldAutoUpdate=false;o.renderOrder=ro;o.visible=false;o.n=0;this.g.add(o);return o}
     return[add(a.shell,bm,0),add(a.leaf,mk(vs(bm.vertexShader),bodyF,{uniforms:uL}),0),add(g.shell,gm,36),add(g.leaf,mk(vs(gm.vertexShader),gm.fragmentShader,{uniforms:uL,...blend,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor}),36)]})
   this.parts[id]={hang,open:null,body:[mesh(P.body[0],bm),mesh(P.body[1],bm),mesh(P.far[0],bm)],glass:P.glass?P.glass.slice(0,2).map(l=>mesh(l,gm,0,36)):[],legs,wheel:[P.wheel0,P.wheel1].filter(Boolean).map(L=>L.map(l=>mesh(l,wm,1))),c}}
  // shadows, light on the road, lamps that dazzle
  const quad=new T.BufferAttribute(new Float32Array([-1,-1,1,-1,-1,1,1,1]),2),sheet=(vs,fs,cap,attrs,o,ro)=>{const q=new T.InstancedBufferGeometry();q.setAttribute('position',quad);q.setIndex([0,2,1,1,2,3]);q.boundingSphere=new T.Sphere(new T.Vector3(),1e6);for(const[k,n]of attrs){const a=new T.InstancedBufferAttribute(new Float32Array(cap*n),n);a.setUsage(T.DynamicDrawUsage);q.setAttribute(k,a)}q.instanceCount=0;const e=new T.Mesh(q,mk(vs,fs,{...blend,...o}));e.frustumCulled=false;e.matrixAutoUpdate=false;e.renderOrder=ro;this.g.add(e);return e}
  const flat={polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-6}
  this.sh=sheet(SHV,SHF,ROWS,[['aI',1],['aS',4]],{blendSrc:T.ZeroFactor,blendDst:T.SrcColorFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,...flat},1)
  this.pool=sheet(POOLV,put(POOLF,FOGT),ROWS,[['aI',1],['aS',4]],{blendSrc:T.OneFactor,blendDst:T.OneFactor,...flat},2)
  this.glow=sheet(GLOWV,put(GLOWF,FOGT),GLARES,[['aI',1],['aG',4],['aC',4]],{blendSrc:T.OneFactor,blendDst:T.OneFactor},38)
  view.scene.add(this.g)}
 // Mirrors use the rider built into the small model, even when a
 // separate animated rider is in front of the main camera.
 rear(cam){
  if(!this.O?.length)return
  const mirror=this.mirror??=new TrafficMirror(this,ROWS)
  this.U.uTrafficMirror.value=!!mirror.prepare(cam)
 }
 front(){
  this.U.uTrafficMirror.value=false
  if(this.mirror)this.mirror.group.visible=false
 }
 /** how high its number plates hang, front and back */
 plates(pk,l,m){const p=pk.get(l.p),e=[[-9,0],[9,0]];for(const f of[0,1]){for(let i=0;i<p.length;i+=4)if(p[i+3]===m&&(f?p[i]<0:p[i]>0))e[f][0]=f?Math.min(e[f][0],p[i]):Math.max(e[f][0],p[i]);let a=1e9,b=-1e9;for(let i=0;i<p.length;i+=4)if(p[i+3]===m&&Math.abs(p[i]-e[f][0])*l.sc<.03){a=Math.min(a,p[i+1]);b=Math.max(b,p[i+1])}e[f][1]=(a+b)/2*l.sc||0}return[e[0][1],e[1][1]]}
 dispose(){this.v.scene.remove(this.g);this.g.traverse(m=>{m.geometry&&m.geometry.dispose();m.material&&m.material.dispose()});this.tex.dispose();this.U.uMt.value.dispose();this.U.uSg.value.dispose()}
 /** the number and the text this one goes about with */
 no(b){if(b.say_===undefined){const X=TEXT[b.kind];b.say_=X?X[3][b.no%X[3].length]:-1;b.pl_=(b.kind==='taxi'?16:b.kind==='bus'||b.kind==='coach'?32+b.no%8:b.kind==='garbage'?48:b.K.m>5000?40+b.no%8:0)+(b.K.m>5000&&b.kind!=='garbage'?0:b.no%16)}return b.pl_}
 town(){
  const P=this.parts
  const route=this.v.track?.kit?.id,seats=this.v.folk?.C?.seats
  if(route!==this.route){
   this.route=route;this.U.uSg.value.dispose();this.U.uSg.value=writing(route)
  }
  if(this.seats!==seats){
   // The town owns the ink and face textures. Drop our geometry on
   // track changes so no disposed portrait can be left on the next bus.
   for(const m of this.occupants||[]){this.g.remove(m);m.geometry.dispose();m.material.dispose()}
   this.seats=seats;this.crew=this.motorists=this.occupants=null
   if(seats&&P.bus&&seats.at('sitman',0)){
    this.onlookers=new WeakMap()
    this.crew=[0,1].map(j=>seatedBatch(seats,P.bus.body,this.mats,j,ROWS,this.U.uCar))
    driverTones(seats,this.U.uDriverTone.value)
    this.motorists=driverBatches(seats,this.U.uCar)
    this.occupants=this.crew.concat(this.motorists.filter(Boolean))
    this.g.add(...this.occupants)
   }
  }
 }
 /** the doors are cut while the place is still being loaded: one kind at a time */
 carve(){for(const k in this.parts){const q=this.parts[k];if(q.hang&&!q.open){q.open=q.hang();return true}}return false}
 /** L: the cars (traffic.js). night: 0..1 lamps on. cam: the eye. hide: what stands behind houses */
 draw(L,cam,dt,night,hide,time,still=null){const D=this.data,P=this.parts,p=cam.position;for(const k in P){const q=P[k];for(const m of q.body){m.n=0;m.occupied=false}for(const m of q.glass)m.n=0;for(const w of q.wheel)for(const m of w){m.n=0;m.rearCount=0}if(q.legs)for(const m of q.legs)m.n=0;if(q.open)for(const m of q.open)m.n=0}let ns=0,np=0,ng=0;const zoom=Math.tan(cam.fov*.00873)/.55,low=this.v.qn==='low';this.st={near:0,mid:0,far:0}
  this.town()
  if(this.occupants)for(const m of this.occupants)m.n=0
  const e=this.v.cars[0];if(e){this.U.uEnv.value=e.u.uEnv.value;this.U.uMip.value=e.u.uMip.value}
  // the nearest first: only two or three are worth every screw
  const O=this.O||(this.O=[]);O.length=0;for(const b of L){const d=Math.hypot(b.x-p.x,b.z-p.z)*zoom;b.fade=Math.min(1,(b.fade??0)+dt*1.4);if(d>430)continue;if(hide&&hide.on&&hide.spot(b.x,b.y+b.K.H,b.z,b.K.L/2))continue;b.far_=d;O.push(b)}if(still)for(const b of still){b.far_=Math.hypot(b.x-p.x,b.z-p.z)*zoom;O.push(b)}O.sort((a,b)=>a.far_-b.far_);this.O=O;if(O.length>ROWS)O.length=ROWS
  const glow=this.glow.geometry.attributes,xy=glow.aG.array,color=glow.aC.array
  function add(i,lens,slot,side,r,R,G,B,k){
   if(ng>=GLARES||k<.01)return
   const a=ng*4
   glow.aI.array[ng++]=i
   xy[a]=lens[slot];xy[a+1]=lens[slot+1];xy[a+2]=side*lens[slot+2];xy[a+3]=r
   color[a]=R;color[a+1]=G;color[a+2]=B;color[a+3]=k
  }
  // Only submit visible traffic to the main pass. Preserve every row,
  // wheel transform and light for the independently aimed rear camera.
  const clip=cam.isPerspectiveCamera&&this.clip.setFromProjectionMatrix(
   this.clipView.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  const wet=this.U.uRain?.value||0
  const fx=this.v.fx,weather=this.U.uWeather?.value
  let riders=0,drivers=0,close=0,plumes=this.v.P?.snow?0:sprayBudget(fx,weather,dt,low)
  const before=fx?.mist?.i
  O.forEach((b,i)=>{
   const K=b.K,c=Math.cos(b.psi),s=Math.sin(b.psi),o=i*COLS*4,d=b.far_-K.L*.3
   const P_=!!b.parked,dark=night>.25&&!P_
   const l=d<(low?14:P_?12:32)&&i<(low?1:4)?0:d<(P_?(low?22:34):low?60:125)?1:2
   const q=P[b.kind],sphere=this.bounds
   if(q.radius===undefined)q.radius=.5*Math.hypot(K.L,K.W,K.H)+.57
   sphere.center.set(b.x,b.y+K.H*.5,b.z)
   sphere.radius=q.radius
   const visible=!clip||clip.intersectsSphere(sphere)
   let f=P_?0:lampFlags(b,time)
   // Beyond the crowd range or budget the scooter keeps its built-in
   // rider. Never remove the passenger while waiting for crowd.png.
   const replace=visible&&K.two&&!P_&&this.men&&!b.gone&&!b.empty&&riders<26&&
    (b.x-p.x)**2+(b.z-p.z)**2<115*115
   if(replace){riders++;f|=128}
   if(K.two)f|=256
   const seated=visible&&this.crew&&l<2&&!P_&&!b.empty&&!b.gone&&
    (b.kind==='bus'||b.kind==='coach')&&d<(low?38:57)
   if(seated){
    f|=512
    const m=this.crew[d<(low?13:23)?0:1]
    lookOutside(this.onlookers,b,e?.boarder,c,s,time,m.geometry.attributes.aRide,m.n++,i)
   }
   const seat=driverSeat[b.kind]
   let tone=0
   if(visible&&seat&&this.motorists&&l<2&&!P_&&!b.empty&&!b.gone&&
      d<(low?15:23)&&drivers<(low?4:8)){
    const near=d<(low?6:10)&&close<(low?1:2)
    const style=driverStyle(b.kind,b.no)
    const m=this.motorists[style+(near?0:4)]
    if(m){
     m.geometry.attributes.aRide.setXYZW(m.n++,i,seat[1]+.014,seat[0],seat[2])
     drivers++
     if(near)close++
     tone=style<<6
     f|=1024
    }
   }
   if(!P_&&(dark||wet>.38))f|=FLAG.head
   if(!P_&&b.kind==='taxi')f|=FLAG.roof
   if(!P_&&(b.kind==='garbage'||b.kind==='police'||(b.kind==='amb'&&b.no%3===0)))f|=FLAG.beacon
   const plane=contactPlane(this.v.track,b,P[b.kind].c.ax,d,this.plane,c,s)
   D[o]=b.x-c*K.x0;D[o+1]=plane.y;D[o+2]=b.z-s*K.x0;D[o+3]=b.psi;D[o+4]=b.pit+plane.pitch;D[o+5]=b.rol+plane.bank;D[o+6]=b.ls||0;D[o+7]=b.ld||0;D[o+8]=Math.cos(b.lth||0);D[o+9]=Math.sin(b.lth||0);D[o+10]=f;D[o+11]=plane.pitch;D[o+12]=b.paint[0];D[o+13]=b.paint[1];D[o+14]=b.paint[2];D[o+15]=plane.bank
   for(let k=0;k<3;k++){const q=b.dents[k];D[o+16+k*4]=q?q[0]+K.x0:0;D[o+17+k*4]=q?q[1]:0;D[o+18+k*4]=q?q[2]:0;D[o+19+k*4]=k===0?this.no(b):k===1?b.say_:b.no%256}if(P_){D[o+11]+=10;D[o+20]=b.lr;D[o+21]=b.lg;D[o+22]=b.lb;D[o+24]=b.sun;D[o+25]=b.sky}
   // The low byte belongs to lights, occupancy and skin tone. Use
   // seven spare bits for km/h, so the dial uses no new attribute.
   const kph=K.two?Math.min(127,Math.round(Math.abs(b.v)*3.6)):0
   D[o+28]=b.lamp|tone|(b.empty?16:0)|(b.door>.03?32:0)|(kph<<8)
   D[o+29]=b.spin;D[o+30]=b.steer;D[o+31]=b.fade
   // A car with a door standing open is drawn in its cut pieces.
   const wide=visible&&b.door>0&&b.far_<95&&(q.open||q.hang&&(q.open=q.hang()))&&q.open[0].n<8
   if(wide)for(const m of q.open){const a=m.geometry.attributes,v=b.door;a.aD.array[m.n]=1.26*v*v*(3-2*v);a.aI.array[m.n++]=i}
   if(visible){
    this.st[['near','mid','far'][l]]++
   }
   if(visible&&!wide){
    const m=q.body[l]
    if(!P_&&!replace&&!seated&&!b.empty)m.occupied=true
    m.geometry.attributes.aI.array[m.n++]=i
    if(l<2&&q.glass[l]){const g=q.glass[l];g.geometry.attributes.aI.array[g.n++]=i}
   }
   if(q.legs){
    // Swing the boots out under braking, settle the soles only as
    // the scooter stops, then lift as soon as it rolls away.
    const speed=Math.abs(b.v),slowing=(b.lastSpeed??speed)-speed>dt*.25
    // Smooth the visible weight transfer, including the release when
    // the fork rises at rest. Stay tied to road speed when off-screen.
    const decel=dt>0?((b.lastSpeed??speed)-speed)/dt:0
    const load=Math.min(1,Math.max(0,(decel-.35)/3.75))*Math.min(1,speed/1.8)
    b.rideLoad=(b.rideLoad||0)+(load-(b.rideLoad||0))*(1-Math.exp(-dt*(load>b.rideLoad?10:5)))
    b.lastSpeed=speed
    if(speed<.085||(slowing&&speed<.94))b.foot=1
    else if(speed>.23&&!slowing||speed>=.94)b.foot=0
    const target=b.foot?1-.36*Math.max(0,speed-.08):0
    const step=Math.max(0,dt)*(target>b.footPose?3.6:3)
    b.footPose=b.footPose==null?target:b.footPose+Math.max(-step,Math.min(step,target-b.footPose))
    if(visible&&l<2&&!replace&&!P_){
     const g=q.legs[l],atts=g.geometry.attributes
     atts.aStep.array[g.n]=b.footPose
     atts.aI.array[g.n++]=i
    }
   }
   // Write directly to the existing instance streams. A long queue of
   // vehicles shouldn't allocate arrays for each tyre, shadow or lamp.
   const axles=q.c.ax
   // A just-passed car can leave spray inside the field of view.
   if(!visible)sphere.radius+=4
   if(plumes>0&&(visible||clip.intersectsSphere(sphere)))plumes-=roadSpray(fx,weather,this.v.track,b,plane,axles,b.far_/zoom,dt,low,c,s,this.drop)
   for(let k=0;k<axles.length;k++){
    const axle=axles[k],x=axle[0],half=Math.max(.001,axle[1]*.5)
    const m=q.wheel[axle[2]][l],attr=m.geometry.attributes,A=attr.aW.array
    const steers=x>K.f*.8&&axle[2]===0?1:0
    for(let side=1;side>=-1;side-=2){
     if(side<0&&axle[1]<.01)continue
     // Rear-only wheels grow backwards from the end of the CPU array.
     // The front camera uploads the prefix, including in mixed batches.
     const j=visible?m.n++:attr.aI.count-(++m.rearCount)
     const z=half*side,base=j*4
     attr.aI.array[j]=i
     A[base]=x;A[base+1]=z
     A[base+2]=q.c.R+spring(this.v.track,b,plane,x,z)
     A[base+3]=steers
    }
   }
   {
    const attr=this.sh.geometry.attributes,S=attr.aS.array,k=ns*4
    attr.aI.array[ns++]=i
    S[k]=K.L*.5;S[k+1]=K.two?.23:K.W*.5;S[k+2]=K.two?1.55:K.H*.96
    S[k+3]=K.two?.95:K.m>5000||K.tall||b.kind==='van'?K.H:.92
   }
   if(dark){
    const attr=this.pool.geometry.attributes,S=attr.aS.array,k=np*4
    attr.aI.array[np++]=i
    S[k]=K.L*.5;S[k+1]=K.two?1:0
   }
   if(P_)return
   // Centres in mesh space follow pitch, lean and yaw in GLOWV.
   // Four corners, two headlamps, two tail lamps and two beacons.
   const lens=q.c.lampXYZ,two=K.two
   for(let sg=1;sg>=-1;sg-=2){
    const fb=sg>0?1:2,rb=sg>0?4:8,braking=f&FLAG.brake
    if((f&FLAG.beacon)&&lens.length>12){
     const blue=b.kind==='police'&&sg<0,wave=.5+.5*Math.sin(time*9.5+(blue?3.14:0))
     add(i,lens,12,sg,.50,blue?.08:1,blue?.22:.05,blue?1:.04,wave**4*(dark?1.34:.55))
    }
    const pair=lens[2]>0
    if((sg===1||pair)&&(f&FLAG.head)&&(b.lamp&(pair?fb:3))){
     const power=two?(pair?.78:1.34):1.96
     add(i,lens,0,sg,two?(pair?.22:.31):.46,1,.93,.80,power*Math.max(.09,.125*wet,night))
    }
    if(!two||sg===1){
     if((b.lamp&(two?12:rb))&&(braking||dark))add(i,lens,3,sg,two?.235:braking?.36:.25,1,.05,.03,braking?(dark?.94:.42):.52*night)
    }
    if(f&(sg>0?FLAG.right:FLAG.left)){
     // Maintain legibility at a few pixels across on phones.
     const far=Math.min(1,Math.max(0,(d-12)/30))
     const size=(two?.16:.245)*(1+.34*far),glare=dark?1.3:.88+.15*far
     if(b.lamp&fb)add(i,lens,6,sg,size,1,.37,.04,glare)
     if(b.lamp&rb)add(i,lens,9,sg,size,1,.37,.04,glare)
    }
   }
  })
  if(fx?.mist?.i!==before)fx.mist.flush()
  const up=(m,n)=>{const g=m.geometry;g.instanceCount=n;m.visible=n>0;if(n)for(const k in g.attributes){const a=g.attributes[k];if(a.isInstancedBufferAttribute){a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=true}}};for(const k in P){const q=P[k];for(const m of q.body){
   // All parked or all crowd riders: stop at the last chassis triangle.
   m.geometry.setDrawRange(0,m.occupied?Infinity:(m.frame??Infinity))
   up(m,m.n)
  }for(const m of q.glass)up(m,m.n);for(const w of q.wheel)for(const m of w)up(m,m.n);if(q.legs)for(const m of q.legs)up(m,m.n);if(q.open)for(const m of q.open)up(m,m.n)}if(this.occupants)for(const m of this.occupants)up(m,m.n);up(this.sh,ns);up(this.pool,np);up(this.glow,ng);if(O.length)this.tex.needsUpdate=true}
}
