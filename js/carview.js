// Car rendering: clear-coated paint with live reflections, lamps, glass, wheels, cabin.
import * as T from '../lib/three.module.min.js';
import {VCOM,FCOM,NOISE} from './glsl.js';
import {PAINTS} from './cars.js';
export const GEO={ // lamp / pivot positions in body space: x forward, y up, z right
 tsubame:{ax:1.2025,tr:1.395,R:.293,W:.195,head:[[1.83,.79,.50],[1.93,.325,.578]],tail:[-2.10,.735,.47],ex:[-2.28,.262,.470],cab:[.580,.838,1.262],pop:[1.700,.728]},
 kitsune:{ax:1.2625,tr:1.500,R:.312,W:.225,head:[[2.06,.533,.56]],tail:[-2.20,.735,.62],ex:[-2.36,.262,.505],cab:[.640,.832,1.22]},
 okami:{ax:1.3075,tr:1.502,R:.320,W:.245,head:[[2.11,.622,.55]],tail:[-2.30,.76,.66],ex:[-2.43,.270,.520],cab:[.655,.912,1.30]},
 shihu:{ax:1.285,tr:1.468,R:.300,W:.205,head:[[2.05,.592,.558]],tail:[-1.98,.80,.68],ex:[-2.07,.262,.480],cab:[.735,.872,1.305]},
 mikado:{ax:1.2125,tr:1.492,R:.312,W:.235,head:[[1.79,.70,.52]],tail:[-2.15,.693,.58],ex:[-2.27,.250,.445],cab:[.680,.806,1.176],pop:[1.650,.690]},
 rusa:{ax:1.2625,tr:1.486,R:.318,W:.225,head:[[2.09,.615,.525]],tail:[-2.20,.80,.60],ex:[-2.31,.272,.520],cab:[.700,.906,1.364]},
 // the lorries of the story (tools/car/haul.py). back: where the cab ends
 truck:{ax:1.25,tr:1.400,R:.285,W:.165,head:[[2.00,.731,.604]],tail:[-2.16,.612,.690],ex:[-2.05,.352,-.460],cab:[2.000,1.075,1.800],back:.66,bed:{x:[.12,-.50,-1.12,-1.74],z:.36,y:.735},eng:[.42,.80]},
 // axles: [how far forward, track, twin wheels]. hinge: what the bed tips about, gate: the pin of its tail gate, hoist: foot and head of the ram; reach: half length, half width, height of its shadow on the ground
 dumper:{ax:2.45,tr:2.050,R:.520,W:.285,head:[[3.92,.690,.872]],tail:[-4.27,.80,.86],ex:[1.70,3.20,1.03],cab:[3.80,1.78,2.90],back:1.98,axles:[[2.45,2.050,0],[-1.79,1.840,1],[-3.11,1.840,1]],hinge:[-3.98,1.115],gate:[-4.262,2.392],hoist:[1.560,.930,1.640,2.300],reach:[4.0,1.10,3.0],eng:[2.9,2.1]},
 plow:{ax:2.45,tr:2.050,R:.520,W:.285,head:[[4.10,1.60,1.02]],tail:[-4.27,.80,.86],ex:[1.70,3.20,1.03],cab:[3.80,1.78,2.90],back:1.98,axles:[[2.45,2.050,0],[-1.79,1.840,1],[-3.11,1.840,1]],reach:[4.5,1.12,3.0],eng:[2.9,2.1]}};
// What the paint shader has to know about each body. badge: height and width of the name at the back; lamp: centre of the bulbs in the tail lamps; door, side: name on
// the door, stickers behind the front wheel; wheel: which rims it leaves the works with; front: number plate on the nose, middle of its face.
// k: [bumper joint, half width of the bonnet, crease under the tail lamps, highlight on the lamp glass | -9 where the body has its own], raised lamp door (x, z, half length,
// half width), fixed reflectors (z, half distance of the pair, y, radius), reflector in a raised lamp (hinge x, y, z, how far from the hinge), side light (z, y, half width,
// half height), fog lamp (z, y, radius), bulbs in the tail lamps (spacing, phase)
const SHAPE={
 tsubame:{badge:[.690,.40],lamp:.737,door:.545,side:.555,wheel:0,front:[2.012,.433,.182],k:[[.485,.67,.591,.563],[1.779,.513,.092,.139],[.562,.062,.533,.037],[1.700,.728,.513,.156],[.425,.592,.077,.035],[.578,.325,.051,0],[.118,.06,0,0]]},
 kitsune:{badge:[.565,.30],lamp:.735,door:.56,side:.60,wheel:2,front:[2.213,.40,0],k:[[.431,.72,.589,.563],[0,0,-9,-9],[.562,.062,.533,.037],[1.700,.728,.513,.156],[.425,.592,.077,.035],[.64,.33,.038,0],[.118,.06,0,0]]},
 okami:{badge:[.565,.30],lamp:.725,door:.58,side:.64,wheel:1,front:[2.217,.454,0],k:[[.51,.72,.579,.652],[0,0,-9,-9],[.542,.062,.622,.037],[1.700,.728,.513,.156],[.425,.592,.077,.035],[.69,.375,.038,0],[.118,.06,0,0]]},
 shihu:{badge:[.822,.25],lamp:.832,door:.555,side:.560,wheel:4,front:[2.083,.487,0],k:[[.552,9,-9,.640],[0,0,-9,-9],[.558,0,.592,.036],[1.700,.728,.513,.156],[.558,.592,.150,.150],[.645,.330,.047,0],[.085,.794,0,0]]},
 mikado:{badge:[.654,.33],lamp:.693,door:.525,side:.545,wheel:2,front:[2.130,.470,0],k:[[-9,9,-9,-9],[0,0,-9,-9],[.562,.062,.533,.037],[1.650,.690,.520,.159],[.425,.592,.077,.035],[.590,.278,.044,0],[.147,.044,0,0]]},
 rusa:{badge:[.866,.20],lamp:.806,door:.565,side:.560,wheel:3,front:[2.153,.512,0],k:[[.652,9,-9,.655],[0,0,-9,-9],[.5225,.0675,.615,.042],[1.700,.728,.513,.156],[.425,.592,.077,.035],[.610,.352,.092,0],[.1277,.731,0,0]]}};
/* lorries: no lettering of their own in the rows of the sheet, a number plate at its foot (pl) */
const LORRY={
 truck:{badge:[-9,.1],lamp:.612,door:-9,side:-9,wheel:0,front:[2.062,.462,0],pl:[8,1920],k:[[-9,9,-9,-9],[0,0,-9,-9],[.604,0,.731,.074],[1.700,.728,.513,.156],[.425,.592,.077,.035],[.610,.462,.046,0],[.1,.0,0,0]]},
 dumper:{badge:[-9,.1],lamp:.800,door:-9,side:-9,wheel:0,front:[3.912,.640,0],pl:[8,1920],k:[[-9,9,-9,-9],[0,0,-9,-9],[.872,.112,.690,.080],[1.700,.728,.513,.156],[.400,.560,.056,.056],[.750,.860,.110,0],[.1,.0,0,0]]}};
LORRY.plow={...LORRY.dumper};
const shapeOf=id=>SHAPE[id]||LORRY[id];
const ROWS=Object.keys(SHAPE);/* the order of the rows in tex/decals.webp: names and stickers, then twelve plates, the player's six and the rivals' six */
// Anchor each hub to its arch in the pitched/rolled body. Raw contact
// height can fall into a gutter or climb a bank beyond the suspension stops.
export function placeHub(out,body,geo,index,contact,offset=0){
 const q=geo.axles&&geo.axles[index>>1],x=q?q[0]:index<2?geo.ax:-geo.ax,z=(index%2?1:-1)*((q?q[1]:geo.tr)*.5+offset);
 out.set(x,geo.R,z).applyQuaternion(body.quaternion).add(body.position);
 if(Number.isFinite(contact)){
  const travel=geo.R+contact-out.y;
  out.y+=Math.max(-.085,Math.min(.070,travel));
 }
 return out;
}
const CAR_V=VCOM+NOISE+`uniform vec4 uHurt;/* how badly it has been rammed: tail, left side, right side, nose (hunt.js) */in vec4 position;in vec4 aN;in vec2 aU;uniform mat4 uObj;uniform vec4 uSt,uSh;uniform vec4 uLoads,uAxle;uniform vec3 uDamage,uPipe;uniform float uShake,uAir;
uniform float uEye;out vec3 wheelLocal;out vec4 vN;out vec3 vO;out vec3 vON;flat out int vM;out vec2 vU;
void main(){vec4 lp=vec4(position.xyz,1.);vM=int(position.w+.5);
 if(vM>=29&&vM<=32&&uSt.w>-90.){float S=length(modelMatrix[0].xyz);vec3 p=lp.xyz*S;vec3 q=p-uSt.xyz;float r=length(q);float k=1.-smoothstep(.17,.52,r);if(k>0.&&p.x>uSt.x-.44){float left=step(uSt.z,p.z);float a=clamp(uSt.w,-1.9,1.9)*k*(1.-left*uSh.w);vec3 ax=vec3(.9272,-.3746,0.);float c=cos(a),s=sin(a);q=q*c+cross(ax,q)*s+ax*dot(ax,q)*(1.-c);vec3 hand=uSt.xyz+vec3(-.01,.02,.175);p=uSt.xyz+q+left*uSh.w*k*(uSh.xyz-hand);lp.xyz=p/S;}}
 wheelLocal=lp.xyz*length(modelMatrix[0].xyz);vec4 w=modelMatrix*lp;mat3 m=mat3(modelMatrix);vN=vec4(normalize(m*aN.xyz),aN.w);vec4 o=uObj*w;vO=o.xyz;
 if((vM==0||vM==1||vM==2||vM==43)&&uDamage.z>0.){
   vec3 gap=(vO-vec3(uDamage.x,.53,uDamage.y))*vec3(2.3,4.,2.3);
   w.xyz-=vN.xyz*(.043*uDamage.z*exp(-dot(gap,gap)));
 }
 if(vM==36||vM==37){
   // Collapse just the contact patch, retaining a round spinning sidewall.
   vec3 hub=(uObj*modelMatrix[3]).xyz;
   int j=(hub.x>0.?0:2)+(hub.z>0.?1:0);
   float flatten=uLoads[j]*smoothstep(.83,1.,(hub.y-vO.y)/uAxle.y);
   w.y+=.008*flatten;
   w.xyz+=.006*flatten*vN.xyz;
 }
 if((vM==9||vM==42)&&distance(vO,uPipe)<.36)w.y+=uShake;
 if(vM==31)w.y+=uAir*.004*sin(98.*vO.x+vO.z*76.+uShake*1800.);
 if(dot(uHurt,vec4(1.))>0.&&(vM<36||vM>41)&&(vM<21||vM>34||vM==28)){
   vec3 F=vec3(uObj[0][0],uObj[1][0],uObj[2][0]),Z=vec3(uObj[0][2],uObj[1][2],uObj[2][2]);
   float n1=vns(vO.zy*5.3+3.),n2=vns(vO.xy*4.1+9.),n3=vns(vO.zy*12.+vO.x*3.);
   float r=smoothstep(-1.30,-2.12,vO.x)*uHurt.x,f=smoothstep(1.35,2.08,vO.x)*uHurt.w,q=smoothstep(.40,.78,abs(vO.z))*(vO.z<0.?uHurt.y:uHurt.z)*smoothstep(1.02,.60,vO.y);
   w.xyz+=F*(r*(.03+.20*n1*n1+.05*n3)-f*(.03+.18*n1*n1+.05*n3))+vec3(0.,1.,0.)*((r+f)*(n2-.52)*.11)-Z*sign(vO.z)*q*(.012+.075*vns(vO.xy*vec2(2.6,3.7)+1.7)+.018*vns(vO.xy*9.));
   vN.xyz=normalize(vN.xyz+(vec3(n1,n2,n3)-.5)*(r+f+q*.7)*1.15);
 }
 vON=mat3(uObj)*vN.xyz;vU=aU;place(w.xyz);}`;
const CAR_F=`
uniform vec4 uHurt;uniform samplerCube uEnv;uniform sampler2D uSg,uGauge;uniform sampler2D uLMs,uLMa,uLM2;uniform vec4 uTrk,uTrk2;uniform vec4 uPaint,uPaint2;uniform vec3 uRim;uniform vec4 uLamp,uLamp2;uniform vec4 uOpt;uniform vec2 uPl;uniform float uMip,uSelf,uDisc,uEye,uRow;uniform vec4 uCab,uDk,uBd,uAxle,uKy[7];uniform sampler2D uDec;
in vec4 vN;in vec3 vO;in vec3 vON;flat in int vM;in vec2 vU;
vec3 env(vec3 r,float l){vec3 c=textureLod(uEnv,r,l*uMip).rgb;float m=max(c.r,max(c.g,c.b));return c*(min(m,mix(9.,3.2,uNight))/max(m,.001));}
// The probe is one metre above the axle midpoint. Approximate nearby
// scenery by a sphere, blending to infinite distance for the sky.
vec3 probeRay(vec3 p,vec3 r){
 vec3 dp=p-uTrk.xyz-vec3(0.,1.,0.);
 float b=dot(dp,r);
 float t=sqrt(max(64.-dot(dp,dp)+b*b,0.))-b;
 return mix(normalize(dp+r*t),r,smoothstep(.05,.63,r.y));
}
// sunlight through the trees, looked up where this point's shadow would land on the road
vec4 roadLight(vec3 P){if(uOpt.w>.5)return vec4(1.,1.,0.,0.);vec3 g=P-uTrk.xyz;float h=max(g.y,0.);vec3 q=g-uSunDir*(h/max(uSunDir.y,.12));float s=uTrk.w+q.x*uTrk2.x+q.z*uTrk2.y,d=uTrk2.z-q.x*uTrk2.y+q.z*uTrk2.x;float r=floor(s/512.);float sn=texture(uLMs,vec2((s-r*512.)/512.,(r*113.+56.5+clamp(d,-13.8,13.8)*4.)*uTk.w)).r;s=uTrk.w+g.x*uTrk2.x+g.z*uTrk2.y;d=uTrk2.z-g.x*uTrk2.y+g.z*uTrk2.x;r=floor(s/512.);vec2 u=vec2((s-r*512.)/512.,(r*113.+56.5+clamp(d,-13.8,13.8)*4.)*uTk.w);return vec4(dap(sn,P,0.),texture(uLMa,u).r,0.,0.);}
vec3 lampLight(vec3 P){vec3 g=P-uTrk.xyz;float s=uTrk.w+g.x*uTrk2.x+g.z*uTrk2.y,d=uTrk2.z-g.x*uTrk2.y+g.z*uTrk2.x;float r=floor(s/512.);vec3 l=texture(uLM2,vec2((s-r*512.)/512.,(r*113.+56.5+clamp(d,-13.8,13.8)*4.)*uTk.w)).rgb;return l*l*lampK(s);}
float selfShadow(vec3 P,vec3 N){float s=1.;for(int i=0;i<3;i++){float n=float(i);if(n>=uCarN.x)break;vec4 q=uShM[i]*vec4(P+N*.022,1.);vec3 c=q.xyz;if(c.z<1.&&c.x>n*uCarN.y+.004&&c.x<(n+1.)*uCarN.y-.004&&c.y>.004&&c.y<.996){const float e=.8/1024.;float t=texture(uShT,vec3(c.xy+vec2(-e,-e),c.z-.0006))+texture(uShT,vec3(c.xy+vec2(e,-e),c.z-.0006))+texture(uShT,vec3(c.xy+vec2(-e,e),c.z-.0006))+texture(uShT,vec3(c.xy+vec2(e,e),c.z-.0006));s*=t*.25;}}return s;}
// other car's headlights on this body: diffuse plus a small, distance-faded clear-coat glint
vec3 carBeams(vec3 N,vec3 V,vec3 alb,float ro,float cc){vec3 c=vec3(0.);if(uNight<.01)return c;for(int i=0;i<2;i++){if(uHC[i].w<=0.)continue;vec4 q=uHM[i]*vec4(vW,1.);if(q.w<.25)continue;vec2 u=q.xy/q.w;if(abs(u.x)>1.||abs(u.y)>1.)continue;vec3 L=uHP[i].xyz-vW;float d2=dot(L,L);L*=inversesqrt(d2);float nl=dot(N,L);if(nl<=0.)continue;float b=texture(uCookie,u*.5+.5).r;float E=uHC[i].w*b/(d2+22.)*smoothstep(150.,60.,q.w);vec3 H=normalize(L+V);float nh=sat(dot(N,H)),nv=abs(dot(N,V))+.02;float a=max(ro,.3);a*=a;c+=uHC[i].rgb*(E*nl*alb/PI+min(E,14.)*nl*min(ggx(nh,a)*vis(nl,nv,a)*.05,.35));if(cc>0.){float F=.04+.96*pow(1.-sat(dot(L,H)),5.);c+=uHC[i].rgb*min(E,2.2)*nl*cc*min(ggx(nh,.05)*vis(nl,nv,.05)*F,1.6)*smoothstep(70.,6.,q.w);}}return c;}
float sbar(float x,float w){return smoothstep(w,w*.6,abs(x));}
`;
export function carMaterials(sh,tex){
 const U=()=>({...sh,uLoads:{value:new T.Vector4()},uDamage:{value:new T.Vector3()},uHurt:{value:new T.Vector4()},uPipe:{value:new T.Vector3()},
   uAir:{value:0},uShake:{value:0},uRearHeat:{value:0},uWindow:{value:0},uEnv:{value:null},uSg:tex.sg,uDec:{value:tex.decal},uRow:{value:0},uDk:{value:new T.Vector4(-.40,.50,.56,.30)},uKy:{value:Array.from({length:7},()=>new T.Vector4())},uAxle:{value:new T.Vector4()},uBd:{value:new T.Vector4(.685,.42,.735,0)},uGauge:{value:tex.gauge},uTrk:{value:new T.Vector4()},uTrk2:{value:new T.Vector4(1,0,0,0)},uPaint:{value:new T.Vector4(.8,.8,.8,.25)},uPaint2:{value:new T.Vector4(.02,.02,.02,0)},uRim:{value:new T.Vector3(.6,.6,.62)},uLamp:{value:new T.Vector4()},uLamp2:{value:new T.Vector4()},uOpt:{value:new T.Vector4()},uPl:{value:new T.Vector2()},uMip:{value:1},uSelf:{value:1},uDisc:{value:0},uObj:{value:new T.Matrix4()},uSt:{value:new T.Vector4(0,0,0,-99)},uSh:{value:new T.Vector4()},uEye:{value:-99},uCab:{value:new T.Vector4()},uBlurW:{value:new T.Vector4()}});
 return{U,make(u){
  const solid=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:u,side:T.DoubleSide,vertexShader:CAR_V,fragmentShader:FCOM+CAR_F+`
  in vec3 wheelLocal;uniform vec3 uDamage,uPipe;uniform float uRearHeat;
  // Factory emblems on grille, deck lid and rotating hub caps. Fold the
  // fine lines into the enamel when the stamp is smaller than a few pixels.
  float stamp(vec2 p,float footprint){
    float x=abs(p.x),y=p.y;
    float d;
    if(uRow<.5){ // magpie wings and split tail
      float wing=max(abs(y-.64*x+.12)-.106,x-.72);
      float tail=max(abs(y+.95*x+.12)-.075,x-.31);
      d=min(wing,tail);
    }else if(uRow<1.5){ // a faceted snow crystal
      d=min(abs(x+.98*abs(y)-.52)-.098,x+abs(y)-.128);
    }else if(uRow<2.5){
      d=max(abs(y-.92*x+.39)-.132,x-.615);
    }else if(uRow<3.5){ // three sweeping cat marks
      float z=abs(p.x-.33*y);
      d=max(min(z,abs(z-.37))-.084,abs(y)+.38*z-.492);
    }else if(uRow<4.5){ // equaliser
      float z=abs(x-.32);
      d=max(min(min(z,x),abs(x-.64))-.094,abs(y)-.55+x*.51);
    }else{ // forked antler
      float tine=max(abs(x-.23)-.073,abs(y-.16)-.36);
      float shaft=max(abs(y-1.26*x+.51)-.115,x-.71);
      d=min(shaft,tine);
    }
    float w=clamp(footprint*.51,.029,.25);
    return mix(1.-smoothstep(-w,w,d),.16,smoothstep(.22,.64,footprint));
  }
  // Five embossed 3x5 characters, indexed around the rotating sidewall.
  float lettering(float theta,float radius){
   vec2 grid=vec2((theta+.39)*25.,(.913-radius)*50.);
   if(any(lessThan(grid,vec2(0)))||grid.x>=20.||grid.y>=5.)return 0.;
   int word[5]=int[5](0x7492,0x7497,0x796f,0x79a7,0x6bad);
   int x=int(grid.x),bit=14-3*int(grid.y)-x%4;
   return x%4==3?0.:float((word[x/4]>>bit)&1);
  }
  void main(){vec3 N=normalize(vN.xyz);vec3 V=normalize(cameraPosition-vW);float ao=clamp(vN.w,0.,1.);ao*=ao*.35+.65;bool sgA=vM==49,sgB=vM==50,kit=vM==43||sgA;/* bolted on: the car's paint without the seams, strips and arch shadows of the body behind */int m=kit?0:vM;if(!gl_FrontFacing)N=-N;
   // World-space pixel footprint before any material-specific branches.
   vec3 span=fwidth(vO);
   float pixel=max(span.x,max(span.y,span.z));
   if(vM>=29&&vM<=32&&vO.x<uEye)discard;vec3 a=vec3(.02),em=vec3(0.);float ro=.5,f0=.04,cc=0.,met=0.;vec3 sp=vec3(.04);
   float nx=abs(vON.z);
   if(m==0||m==1||m==27){vec3 c=uPaint.rgb;float fl=uPaint.w;
     // liveries (object space)
     float lv=uOpt.x;if(m!=1&&lv>.5&&lv<1.5&&nx>.45){float u=vO.x+vO.y*.75;float k=0.;for(int i=0;i<4;i++){float w=.050-.006*float(i);k=max(k,smoothstep(w,w-.006,abs(u+.62+float(i)*.17+.03*sin(vO.y*9.+float(i))))*smoothstep(.27+.05*float(i),.30+.05*float(i),vO.y)*smoothstep(.80-.03*float(i),.77-.03*float(i),vO.y));}c=mix(c,uPaint2.rgb,k);}
     else if(lv>1.5&&lv<2.5){float k=smoothstep(.150,.146,abs(vO.z))*smoothstep(.030,.034,abs(vO.z))*step(.5,vON.y+step(nx,.3)*.3);c=mix(c,uPaint2.rgb,k);}
     else if(lv>2.5&&nx>.3){float k=smoothstep(.498,.494,vO.y);c=mix(c,uPaint2.rgb,k);c=mix(c,uPaint2.rgb*.0+vec3(.45,.30,.05),smoothstep(.0045,.003,abs(vO.y-.512)));}
     if(m==1&&uOpt.y>.5){vec2 w=vec2(vO.x+vO.z,vO.x-vO.z)*46.;float q=step(.5,fract((floor(w.x)+floor(w.y))*.5));a=mix(vec3(.010),vec3(.030,.031,.034),q*.8*smoothstep(9.,2.,vZ)+.2);ro=.34;sp=vec3(.05);cc=.9;}
     else{// Flakes darken head-on and pick up a cooler pearl sheen at grazing angles.
       float edge=1.-sat(abs(dot(N,V)));
       met=fl;
       a=c*(.63+.23*edge)*(1.-met*.48);
       sp=mix(vec3(.032,.036,.044),c,met*.72);
       ro=uPaint2.w;cc=1.-.78*smoothstep(.32,.55,ro);}
     // lettering and stickers
     {vec2 du=vec2(-9.);float sd=vO.z>0.?1.:-1.;if(nx>.55){vec2 a1=vec2((vO.x*sd+.40)/.80,(vO.y-uDk.y)/.173),a2=vec2((sd>0.?vO.x-uDk.z:uDk.z+.30-vO.x)/.30,(vO.y-uDk.w)/.0686);if(a1.x>0.&&a1.x<1.&&a1.y>0.&&a1.y<1.)du=vec2(16.+a1.x*480.,140.+(1.-a1.y)*104.);else if(a2.x>0.&&a2.x<1.&&a2.y>0.&&a2.y<1.)du=vec2(522.+a2.x*494.,134.+(1.-a2.y)*116.);}else if(vON.x<-.5){vec2 a3=vec2((vO.z+uBd.y*.5)/uBd.y,(vO.y-uBd.x)/(uBd.y*.27));if(a3.x>0.&&a3.x<1.&&a3.y>0.&&a3.y<1.)du=vec2(16.+a3.x*480.,10.+(1.-a3.y)*112.);}
      vec4 dc=textureLod(uDec,(du+vec2(0.,uRow*256.))/vec2(1024.,2048.),clamp(log2(vZ*.32),0.,5.));if(du.x>-1.&&uOpt.x>.5){vec3 tc=du.x>512.&&du.y>128.?dc.rgb:(dot(c,vec3(.3,.6,.1))>.22?vec3(.025):vec3(.80));a=mix(a,tc,dc.a);met*=1.-dc.a;sp=mix(sp,vec3(.04),dc.a);}}
     // Stamped bonnet edges, retractable lamp doors and the bumper joint.
     if(vO.x>.78&&!kit){
       float z=abs(vO.z),front=smoothstep(1.35,1.82,vO.x);
       float lip=uKy[0].x;
       float seam=abs(vO.y-lip);
       float reveal=front*(1.-smoothstep(.003,.013,seam));
       float bonnet=abs(z-uKy[0].y+.045*(vO.x-1.1));
       float gap=(1.-smoothstep(.002,.009,bonnet))*smoothstep(.5,.95,vON.y);
       if(uKy[1].z>0.&&vO.y>.66){
         vec2 door=abs(vec2(vO.x,z)-uKy[1].xy)-uKy[1].zw;
         gap=max(gap,1.-smoothstep(.002,.009,abs(max(door.x,door.y))));
       }
       float shadow=max(reveal,gap)*smoothstep(.78,1.,vO.x);
       a*=1.-.89*shadow;cc*=1.-shadow;sp*=1.-.76*shadow;
       a*=1.-.32*front*(1.-smoothstep(.18,.37,vO.y));
     }
     // Satin valance and a moulded bumper crease below the lights.
     float rear=kit?0.:smoothstep(.56,.91,-vON.x)*step(vO.x,-1.45);
     float edgeHeight=.305+.055*smoothstep(.46,.83,abs(vO.z));
     float trim=rear*(1.-smoothstep(edgeHeight-.006,edgeHeight+.006,vO.y));
     a=mix(a,vec3(.012,.016,.022),trim);
     ro=mix(ro,.62,trim);cc*=1.-trim;
     float crease=abs(vO.y-uKy[0].z);
     a*=1.-.68*rear*(1.-smoothstep(.002,.009,crease));
     float dt=(1.-smoothstep(.12,.55,vO.y))*.075;a=mix(a,vec3(.12,.10,.075),dt*nx);}
   else if(m==2){a=vec3(.016);ro=.52;if(vON.x<-.5&&vO.x<-1.){vec2 a3=vec2((vO.z+uBd.y*.5)/uBd.y,(vO.y-uBd.x)/(uBd.y*.27));vec4 dc=textureLod(uDec,(vec2(16.+a3.x*480.,10.+(1.-a3.y)*112.)+vec2(0.,uRow*256.))/vec2(1024.,2048.),clamp(log2(vZ*.32),0.,5.));if(a3.x>0.&&a3.x<1.&&a3.y>0.&&a3.y<1.){a=mix(a,vec3(.42,.42,.44),dc.a);sp=mix(sp,vec3(.3),dc.a);ro=mix(ro,.25,dc.a);}}}
   else if(m==3){a=vec3(.002);ro=1.;sp=vec3(0.);ao*=.4;}
   // Blackbear GT-4. Paired optics on a shallow, continuous upper datum.
   else if(m>=96&&m<=112){
     vec2 p=vU*2.-1.;
     float rz=abs(vO.z),facing=sat(dot(N,V));
     float resol=1.-smoothstep(4.5,12.,vZ);
     float iso=.5+.5*cos(vO.y*886.);
     float steps=.5+.5*cos(rz*901.);
     float flute=mix(.48,steps*.58+iso*.42,resol*(1.-smoothstep(.002,.005,pixel)));
     float flash=vO.z>0.?uLamp2.y:uLamp2.x;
     float edge=max(abs(p.x),abs(p.y));
     float crown=1.-smoothstep(.75,1.,edge);
     float intact=uHurt.x>.42&&vO.z>0.?0.:uHurt.x>.8?.12:1.;
     if(m==96||m==101){
       a=m==96?vec3(.006,.007,.008):vec3(.032,.036,.041);
       a*=.66+.32*crown;
       ro=m==96?.61:.375;sp=m==96?vec3(.013):vec3(.058,.062,.065);
     }else if(m==97){
       float skirt=.6+.4*crown;
       a=vec3(.009,.014,.021)*skirt*(.65+flute*.55);
       sp=vec3(.035,.05,.064);ro=.34;
       float ring=smoothstep(.72,.75,p.x);
       a+=vec3(.115,.080,.038)*ring;
       em=vec3(.55,.40,.28)*(.12*uLamp.y+.032*uLamp.x);
     }else if(m==98||m==99||m==106||m==105){
       bool fog=m==106;
       vec2 lens=p+vec2(dot(V,vec3(-N.z,0.,N.x)),V.y)*.155;
       float r=length(lens),theta=atan(lens.y,lens.x+.00001);
       float circle=.5+.5*cos(r*33.+.2*sin(theta*9.));
       float rib=.5+.5*sin(theta*18.+.68);
       float scoop=.1+.55*pow(max(.0,-lens.y+.14),.45)+.12*circle;
       float caustic=pow(max(.0,1.-abs(lens.y+.29-.19*lens.x)),9.);
       float sparkle=.11+.89*pow(max(.0,1.-abs(r-.61)),8.);
       float filament=exp(-dot(lens,lens)*13.);
       vec3 optic=fog?vec3(.78,.44,.115):vec3(.65,.75,.80);
       float skirt=1.-smoothstep(.68,1.04,r);
       float facets=.4*rib+.6*circle;
       float bevel=exp(-122.*(r-.85)*(r-.85));
       float sweep=exp(-28.*abs(lens.y+.49-.23*lens.x*lens.x));
       a=optic*((.56*scoop+.125*caustic+.088*flute+.14*facets*sparkle)*(.55+.39*skirt)
        +.21*bevel+.18*sweep);
       sp=vec3(.17,.185,.19)*(.21+sparkle*.63+bevel*.35);ro=.215;cc=.36;
       if(m==105){
         float arc=exp(-20.*abs(lens.y-.34+.54*lens.x*lens.x));
         float pupil=pow(max(0.,1.-.8*dot(lens,lens)),4.);
         a=vec3(.026,.042,.062)*(.35+1.66*pupil)+vec3(.21,.3,.33)*caustic+vec3(.12,.19,.24)*arc;
         sp=vec3(.12,.145,.19);ro=.145;cc=.54;
       }else if(!fog){
         a+=vec3(.51,.48,.42)*bevel*facets;
         a+=vec3(.08,.062,.045)*exp(-length(lens)*4.);
       }
       float lampPower=(fog||vO.y<.465?uLamp2.w:m==98?max(.24*uLamp.y,uLamp.x):uLamp.y);
       em=(fog?vec3(1.,.59,.145):vec3(1.,.889,.67))*
         lampPower*(fog?.63:1.75)*(1.05+filament*6.2+1.44*sparkle+.35*flute);
     }else if(m==100||m==110||m==111){
       bool clearLens=m==110;
       float bulb=exp(-dot(p,p)*3.2);
       float backing=clearLens?.18+.09*flute:.28+.19*flute;
       a=backing*(clearLens?vec3(.75,.768,.79):vec3(1.,.326,.049))*(.52+.48*crown)*(.72+bulb);
       ro=.23;cc=.58;sp=vec3(.037);
       em=(clearLens?vec3(1.,.93,.76):vec3(1.,.26,.018))*(clearLens?uLamp2.z:flash)*(1.8+bulb*8.+flute*1.9);
       if(m==100)em+=vec3(.39,.12,.008)*uLamp.x*(.48+bulb);
     }else if(m==102){
       vec2 ribs=vO.zy*vec2(72.,142.);
       float yCell=floor(ribs.y);
       float zigzag=.5*mod(yCell,2.);
       float wire=max(abs(fract(ribs.y)-.5),abs(fract(ribs.x+zigzag)-.5));
       float screen=mix(.087,smoothstep(.30,.48,wire),resol*(1.-smoothstep(.002,.006,pixel)));
       float through=p.y*.08+.59;
       a=vec3(.009,.011,.012)*(1.+.99*screen);
       sp=vec3(.009+.024*screen);ro=.45;
       if(vO.y<.49){
         float cooler=smoothstep(.03,.25,1.-edge)*through;
         float fin=.48+.52*sin(vO.y*1098.);
         a+=vec3(.026,.03,.031)*cooler*(.65+.46*resol*fin);
       }
     }else if(m==103||m==104){
       float brushed=.65+.19*flute+.13*(1.-facing);
       a=vec3(.077,.086,.093)*brushed;sp=vec3(.245,.26,.27)*brushed;
       if(m==104){a*=1.75;sp*=1.57;}
       ro=m==103?.347:.228;cc=.14;
     }else if(m==107){
       float ridge=stamp(p,pixel*43.);
       float frame=smoothstep(.85,.933,edge);
       float k=max(ridge,frame);
       a=mix(vec3(.011,.013,.014),vec3(.55,.56,.56),k);sp=vec3(.042+.26*k);ro=.255;cc=.52;
     }else{
       vec2 q=vec2(p.x*.94,p.y);
       float r=length(q);
       float cell=.5+.5*cos(930.*rz)*sin(vO.y*884.);
       float jewel=pow(.5+.5*cos(r*38.),1.5)*resol;
       float flashback=.19+.41*max(.0,-p.y)+flute*.19;
       float hot=exp(-dot(q,q)*3.);
       float red=m==112?.33+.15*hot+.08*jewel+.084*cell*resol:m==108?.137:.059;
       a=vec3(red,.007,.008)*(.48+.27*flute+.27*flashback)*(.76+.24*crown);
       ro=.178;cc=.42;sp=vec3(.023,.009,.008);
       if(m==112||m==108)em+=vec3(1.,.014,.003)*intact*(m==112?.22+1.18*hot+.11*jewel:.035)*(uLamp.z*.77+uLamp.w*4.1);
     }
   }

   else if(m==117||m==118){
     // Ribbed sidelights and passive retroreflectors on older bodies.
     vec2 p=vU*2.-1.;
     float atten=1.-smoothstep(3.8,10.,vZ);
     float prism=.5+.5*atten*cos(vO.y*836.)*sin(vO.z*1042.);
     float hot=1.-smoothstep(.01,.8,dot(p,p));
     float lip=1.-smoothstep(.828,.97,max(abs(p.x),abs(p.y)));
     a=(m==117?vec3(.307,.354,.368):vec3(.26,.006,.003))*(.57+.44*prism+.45*hot)*(.69+.32*lip);
     sp=vec3(.038);cc=.44;ro=.22;
     if(m==117)em=vec3(1.,.86,.61)*uLamp.x*(.61+.66*prism+hot*1.87);
   }
   else if(m>=113&&m<=116){
     vec3 alloy=mix(vec3(.30,.338,.372),clamp(uRim*.64,vec3(.084),vec3(.88)),.42);
     float metal=length(wheelLocal.xy);
     float radial=clamp(.48+metal*2.65,0.,1.);
     float feather=1.-smoothstep(2.6,7.,vZ);
     float tool=.94+feather*.06*(1.-smoothstep(.001,.0038,pixel))*sin(metal*1330.);
     if(m==113){
       a=alloy*.24;sp=alloy*.52;ro=.36;cc=.33;
     }else if(m==114){
       a=alloy*.086;sp=alloy*.245;ro=.53;
     }else if(m==115){
       a=alloy*.61*tool;sp=alloy*.84*tool;ro=.29;cc=.17;
     }else{
       vec2 p=wheelLocal.xy*52.;
       float crest=stamp(p,pixel*52.);
       a=mix(vec3(.006,.009,.018),vec3(.57),crest);sp=vec3(.048+.30*crest);ro=.23;cc=.54;
     }
     // Reflected lamp-light stays softer inside the rim than on its lip.
     sp*=.78+.22*radial;
     ao*=(.53+.47*smoothstep(.0,.26,vO.y))*(1.-.47*smoothstep(1.03,1.93,vO.y/uAxle.y));
   }

   else if(m==6||m==7||m==8||m==17||m==18){
     // Glass flutes over a chromed bowl. Use the popup pivot radius
     // so the reflector stays centred as the housing rotates.
     float z=abs(vO.z);
     bool fog=m==17||m==18;
     vec2 uv;
     if(m==7)uv=vec2((z-uKy[3].z)/.102,(uKy[3].w-length(vO.xy-uKy[3].xy))/.023);
     else if(m==8)uv=vec2(abs(z-uKy[2].x)-uKy[2].y,vO.y-uKy[2].z)/uKy[2].w;
     else if(m==6)uv=(vec2(z,vO.y)-uKy[4].xy)/uKy[4].zw;
     else uv=(vec2(z,vO.y)-uKy[5].xy)/uKy[5].z;
     float r=(m==7||m==6)?length(uv*vec2(.87,.96)):length(uv);
     float nearLens=1.-smoothstep(4.,13.,vZ);
     float prism=.5+.5*cos(uv.x*34.+.55*sin(uv.y*11.));
     float ring=1.-smoothstep(.035,.11,abs(r-.76));
     float core=exp(-r*r*8.);
     // Polished facets sit behind a convex cover. The caustic moves
     // across the bowl as the spectator moves past the car.
     float rim=1.-smoothstep(.83,1.04,r);
     vec2 lens=uv*(1.-.075*nearLens*rim)+.018*nearLens*vec2(prism-.5,sin(uv.y*21.))+.19*vec2(dot(V,normalize(vec3(N.z,0.,-N.x)+vec3(.0001))),V.y);
     float facet=.5+.5*cos(atan(lens.y,lens.x+.0001)*24.);
     float caustic=exp(-65.*pow(abs(length(lens)-.56),2.));
     float bowl=.07+.33*sat(.45-uv.y)+.16*prism*nearLens+.46*ring
        +caustic*(.15+.48*facet)*nearLens;
     vec3 tint=m==17?vec3(1.,.58,.04):vec3(.81,.91,1.);
     a=mix(vec3(.018,.024,.03),tint*bowl,rim);
     float cover=exp(-30.*abs(lens.y+.42-.18*lens.x*lens.x))*nearLens;
     sp=vec3(.09+.32*ring+.11*prism+.28*cover);ro=.085;cc=.76;
     a+=vec3(.36,.56,.72)*cover*rim;
     a+=vec3(.19,.22,.24)*rim*nearLens*facet*pow(sat(r),3.)*(.4+.6*prism);
     float power=fog?uLamp2.w:m==6?uLamp.x:uLamp.y;
     em=(m==17?vec3(1.,.61,.085):vec3(1.,.94,.81))*power*rim*
        (m==6?.44:fog?2.6:4.5)*(.034+4.4*core+.18*ring+.065*prism+.14*caustic);
   }
   else if(m==9){a=vec3(.026);sp=vec3(.63,.69,.74);ro=.15;cc=.6;}
   else if(m==10){a=vec3(.015,.023,.031);sp=vec3(.20,.23,.28);ro=.21;em+=vec3(.85,.93,1.)*uLamp.y*.12;}
   else if(m==11||m==16){vec2 ce=vec2(fract(vO.z*34.)-.5,fract(vO.y*34.)-.5);float near_=smoothstep(9.,2.5,vZ);float g=mix(.80,.55+.9*max(abs(ce.x),abs(ce.y)),near_);float bz=(fract(abs(vO.z)/uKy[6].x+uKy[6].y)-.5)*uKy[6].x,by=vO.y-uBd.z;float hot=exp(-(bz*bz+by*by)*760.);float rim=smoothstep(.030,.024,length(vec2(bz,by)))*.5+.5;a=vec3(.27,.003,.006)*g*mix(.6,1.,rim);float ribs=.5+.5*cos(vO.y*390.);
     float ring=1.-smoothstep(.002,.009,abs(length(vec2(bz,by))-.038));
     g*=.74+.26*ribs;
     a*=.52+.45*ribs+.7*ring;
     hot+=.43*ring;
     ro=.10;cc=1.;if(m==11)em+=vec3(1.,.013,.006)*(uLamp.z*(.30+.95*hot)+uLamp.w*(.85+4.6*hot))*(.55+.45*g)*(uHurt.x>.42&&vO.z>0.?0.:uHurt.x>.8?.12:1.);}
   else if(m==12||m==14||m==15){float g=.8+.2*sin(vO.y*380.)*sin(vO.z*380.);a=vec3(.42,.15,.012)*g;ro=.12;cc=.9;float side=vO.z>0.?uLamp2.y:uLamp2.x;em+=vec3(1.,.36,.02)*side*7.*g;if(m==14)em+=vec3(1.,.5,.15)*uLamp.x*.55;}
   else if(m==13){a=vec3(.38);ro=.14;cc=.9;em+=vec3(1.,.97,.92)*uLamp2.z*6.;}
   else if(m==19){
     vec2 q=vec2(vO.z*39.,vO.y*62.);
     float wire=min(abs(fract(q.x+q.y)-.5),abs(fract(q.x-q.y)-.5));
     float mesh=(1.-smoothstep(.035,.115,wire))*(1.-smoothstep(4.,10.,vZ));
     a=vec3(.004+.044*mesh);sp=vec3(.012+.14*mesh);ro=.44;ao*=.5+.5*mesh;
   }
   else if(m==20){float k=.5+.5*sin(vO.y*520.);float b=step(.86,fract(vO.y*22.));a=mix(vec3(.10),vec3(.32),b)*(.5+.5*k);sp=vec3(.35);ro=.45;ao*=.55+.45*k;}
   else if(m==21){a=vec3(.030,.031,.034);ro=.88;}
   else if(m==22){a=vec3(.050,.050,.055)*(.8+.4*vns(vO.xy*300.));ro=.95;}
   else if(m==23){a=vec3(.018);ro=.5;}
   else if(m==42){/* titanium that has been hot: blue at the end, through purple and straw to grey */float d=sat((vO.x-uPipe.x+.03)/.27+.10*(vns(vO.xy*31.+vO.z*17.)-.5));vec3 q=d<.25?mix(vec3(.10,.21,.60),vec3(.40,.15,.52),d*4.):d<.5?mix(vec3(.40,.15,.52),vec3(.76,.49,.20),d*4.-1.):mix(vec3(.76,.49,.20),vec3(.60,.585,.56),sat(d*3.4-1.7));a=q*.05;sp=q*.92;ro=.19;}
   else if(m==24||m==33){a=vec3(.10);sp=vec3(.42);ro=.38;if(m==33){a=uPaint.rgb*.8;sp=vec3(.05);ro=.3;}}
   else if(m==25){vec3 g=texture(uGauge,vU).rgb;a=g*.05;ro=.4;em+=g*mix(.55,1.35,uNight);}
   else if(m==26){a=vec3(.01);sp=vec3(0.);ro=.3;em+=min(env(reflect(-V,normalize(N+vec3(0.,.22,0.))),.25),vec3(2.2)/(1.+uNight*3.))*.42;}
   else if(m==28){a=texture(uDec,(uPl+vec2(vU.x*240.,vU.y*120.))/vec2(1024.,2048.)).rgb;ro=.35;em+=a*uLamp.z*.55;}
   else if(m==29){
     float belt=(1.-smoothstep(.021,.026,abs(vO.z+.37+.75*(vO.y-.82))))*smoothstep(.55,.64,vO.y);
     a=mix(vec3(.028,.032,.045),vec3(.007+.002*cos(vO.y*740.)),belt);ro=.90-.38*belt;}else if(m==30){a=vec3(.42,.24,.16);ro=.6;}else if(m==31){a=vec3(.010);ro=.55;}else if(m==32){a=vec3(.05,.03,.02);ro=.7;}
   else if(m==34){/* a twill you can see from close by, plain dark lacquer from further off */vec3 q3=abs(vON);vec2 w=(q3.y>max(q3.x,q3.z)?vO.xz:q3.z>q3.x?vO.xy:vO.zy)*150.;float q=step(.5,fract((floor(w.x)+floor(w.y)+floor((w.x+w.y)*.5))*.5));a=mix(vec3(.013),mix(vec3(.007),vec3(.027),q),smoothstep(4.2,1.6,vZ));ro=.28;cc=.85;}
   else if(m==35){a=vec3(.7);ro=.25;}
   else if(m==36||m==37){a=vec3(.0105);ro=.92;sp=vec3(.012);if(m==37)a=vec3(.014);}
   else if(m==38){a=uRim*.16;sp=uRim*.85;ro=.22;}
   else if(m==39){a=vec3(.04);sp=vec3(.72,.72,.74);ro=.13;}
   else if(m==40){
     float theta=atan(wheelLocal.y,wheelLocal.x+.00001);
     float dist=length(wheelLocal.xy);
     float vent=length(vec2((fract(theta*3.8197+.5)-.5)*.034,dist-uAxle.y*.46));
     if(vZ<4.5&&vent<.0034)discard;
     float cut=.5+.5*cos(length(wheelLocal.xy)*1080.);
     cut=mix(.5,cut,1.-smoothstep(1.5,4.,vZ));
     a=vec3(.041+.03*cut);sp=vec3(.36+.15*cut);ro=.35-.105*cut;float heat=vO.x<0.?uRearHeat:uDisc;
     em+=vec3(1.,.105,.008)*heat*heat*(2.+3.*cut);}
   else if(m==41){
    float rib=.5+.5*cos(wheelLocal.y*290.);
    a=vec3(.36,.012,.010)*(.71+.45*rib);ro=.29;cc=.74;
    if(length(abs(wheelLocal.xy)-vec2(.085,.042))<.008){a=vec3(.2);sp=vec3(.39);}
   }
   else if(m==44){/* H-iron somebody painted in stripes and welded on */float q=(vO.z*sign(vO.z+.0001)+vO.y)*5.2,st=smoothstep(.47,.50,fract(q))*smoothstep(1.,.97,fract(q)),n=vns(vO.zy*23.+vO.x*31.),w=vns(vO.zy*vec2(7.,61.)+3.);a=mix(vec3(.62,.36,.012),vec3(.016),st);float ch=smoothstep(.66,.74,n*.72+w*.36);a=mix(a,vec3(.085,.034,.016)*(.6+.8*w),ch);ro=mix(.46,.86,ch);sp=vec3(.04);ao*=.7+.3*ao;}
   else if(m==45){float n=vns(vO.xy*31.+vO.z*17.);a=vec3(.010,.060,.23)*(.82+.3*n);ro=.40;cc=.25;}
   else if(m==46){/* canvas */float n=vns(vec2(vO.z*8.,vO.x*31.+vO.y*27.)),t=.5+.5*sin(vO.z*900.)*sin((vO.x+vO.y)*900.);a=vec3(.040,.075,.045)*(.60+.75*n)*(.85+.3*t*smoothstep(5.,1.5,vZ));ro=.93;sp=vec3(.02);}
   else if(m==47){/* the floor of the bed: paint gone, bare where things are dragged over it, rust in the grooves */float n=vns(vO.xz*vec2(3.1,9.)),f=vns(vO.xz*vec2(4.,140.)+vO.y*9.),g=vns(vO.xz*37.+vO.y*60.);a=mix(vec3(.105,.047,.022),vec3(.145,.142,.135),smoothstep(.42,.70,f*.55+n*.5));a=mix(a,vec3(.050,.020,.011),smoothstep(.55,.8,g)*.75);sp=mix(vec3(.05),vec3(.30),smoothstep(.5,.75,f*.55+n*.5));ro=.58;}
   else if(m==48){/* broken marble */vec3 q=wheelLocal*17.;vec2 h=vec2(q.x+q.y*.6,q.z-q.y*.7);float n=vns(h),n2=vns(h*2.7+5.),n3=vns(h*.23);a=mix(vec3(.58,.575,.555),vec3(.88,.875,.86),n)*(.70+.42*n2)*(.86+.24*n3);N=normalize(N+(vec3(n,n2,vns(h*1.7+9.))-.5)*.9);ro=.95;sp=vec3(.02);ao*=.70+.4*n2;}
   else if(sgB){vec4 dc=textureLod(uDec,(vec2(772.,1920.)+vU*vec2(240.,120.))/vec2(1024.,2048.),clamp(log2(vZ*.32),0.,5.));a=mix(vec3(.014),vec3(.62,.60,.55),dc.a);ro=.7;}
   else if(m==51){float n=vns(vec2(vO.x*2.+floor(vO.z*7.)*3.7,vO.z*90.));a=vec3(.17,.105,.060)*(.55+.8*n);ro=.85;}
   else if(m==52){vec4 t=textureLod(uDec,vU,clamp(log2(vZ*.30),0.,4.));a=t.rgb;ro=.85;sp=vec3(.03);}
   else if(m==53){a=vec3(.42,.022,.016);ro=.42;cc=.22;}
   else if(m==54){a=vec3(.60,.38,.03);ro=.45;cc=.2;}
   else if(m==65){/* a light box: the tubes are behind the picture */vec4 t=textureLod(uDec,vU,clamp(log2(vZ*.30),0.,4.));a=t.rgb*.5;ro=.35;sp=vec3(.04);em+=t.rgb*t.rgb*mix(.12,1.25,uNight);}
   else if(m==66){/* snow: matt, a little blue where the light went through it, here and there a grain that glints */vec3 q=wheelLocal*(1.+0.);float n=vns(vec2(q.x*5.3+q.y*3.1,q.z*5.7-q.y*2.3)),n2=vns(vec2(q.x*31.+q.y*17.,q.z*29.-q.y*23.)),n3=vns(vec2(q.x*1.7,q.z*1.9+q.y));a=vec3(.80,.835,.885)*(.80+.13*n+.10*n2)*(.90+.12*n3);N=normalize(N+(vec3(n,n2,vns(vec2(q.z*27.+q.y*13.,q.x*25.)))-.5)*vec3(.34,.24,.34));ro=.93;sp=vec3(.035);ao=mix(ao,1.,.25);}
   else if(m==67){a=vec3(.66,.155,.014);ro=.62;sp=vec3(.04);}
   else if(m==68){/* cabbage */vec3 q=wheelLocal;float n=vns(vec2(q.x*9.+q.y*7.,q.z*9.-q.y*5.)),v=vns(vec2(atan(q.z,q.x)*9.,q.y*23.));a=mix(vec3(.205,.330,.085),vec3(.50,.60,.27),smoothstep(.25,.85,n*.7+v*.35));ro=.62;sp=vec3(.045);cc=.06;}
   else if(m==69){/* the red bar of an ambulance: one half, then the other */float f=fract(uTime*1.55+(vO.z>0.?.5:0.)),k=smoothstep(0.,.05,f)*smoothstep(.46,.36,f);k*=.55+.45*step(.18,abs(f-.18)*4.);a=vec3(.30,.010,.008);ro=.12;cc=.8;em+=vec3(1.,.030,.018)*k*mix(5.,15.,uNight);}
   else if(m==70){/* an amber lamp, its mirror goes round inside */float f=uTime*7.4+(vO.x>0.?1.6:0.)+vO.z*2.;vec2 w=normalize(cameraPosition.xz-vW.xz+1e-4);float k=pow(sat(dot(w,vec2(cos(f),sin(f)))),10.);a=vec3(.46,.17,.012);ro=.12;cc=.8;em+=vec3(1.,.42,.035)*(.10+k)*mix(4.,17.,uNight);}
   else if(m==71){/* a cold tube on the ceiling */a=vec3(.6);em+=vec3(.86,.97,1.)*mix(1.2,7.,uNight);}
   else if(m==72){/* the green line on its screen */vec2 q=vO.xy*vec2(18.,14.)+vec2(uTime*.9,0.);float x=fract(q.x),y=(vO.y-1.03)*14.,s=x<.40?0.:x<.46?(x-.40)*9.:x<.52?.54-(x-.46)*19.:x<.58?-.60+(x-.52)*10.:0.;a=vec3(.01);ro=.2;em+=vec3(.06,1.,.32)*smoothstep(.16,.04,abs(y-s))*mix(2.,6.,uNight)+vec3(.004,.05,.02);}
   else if(m==73){float n=vns(vO.xy*vec2(60.,9.)+vO.z*40.);a=vec3(.115,.070,.040)*(.7+.6*n);ro=.95;sp=vec3(.02);}
   else if(m==55){a=vec3(.4);em+=vec3(1.,.58,.22)*mix(1.3,8.,uNight);}
   else if(m==56){/* sixteen panels of an umbrella, light comes through them */float k=step(.5,fract(atan(vO.z,vO.x)*1.2732));a=mix(vec3(.44,.030,.020),vec3(.66,.62,.52),k);ro=.8;sp=vec3(.03);em+=a*(uSunCol*.055*max(uSunDir.y,0.)*(1.-uNight)+vec3(1.,.55,.22)*.34*uNight*step(vON.y,0.));}
   else if(m==57){vec4 t=texture(uDec,vU);if(t.a<.20)discard;a=vec3(.74,.77,.62);ro=1.;sp=vec3(.02);}
   else if(m==58){float n=vns(vO.xz*60.+uTrk.w);a=vec3(.32,.14,.018);ro=.07;cc=.8;N=normalize(N+vec3(n-.5,0.,vns(vO.zx*70.)-.5)*.35);}
   else if(m==59){float n=vns(vO.xz*41.+vO.y*70.);a=mix(vec3(.46,.17,.022),vec3(.68,.36,.075),n);ro=.45;cc=.2;}
   else if(m==60){a=vec3(.10);sp=vec3(.55);ro=.30;}
   else if(m==61){float n=vns(vO.xy*vec2(90.,7.)+vO.z*40.);a=vec3(.36,.235,.125)*(.88+.24*n);ro=.93;sp=vec3(.02);}
   else if(m==62||m==63){/* the bed of a gravel lorry: red oxide, dented and rubbed bare on every edge, white dust in the corners and over the lower half; the name of the firm sprayed on through tin */vec3 q=wheelLocal;float ln=q.x+q.z*1.7,n=vns(vec2(ln*1.3,q.y*2.1)),n2=vns(vec2(ln*7.,q.y*9.)+3.),sc=vns(vec2(ln*2.3+q.y*3.1,q.y*70.)),dn=vns(vec2(ln*3.1+9.,q.y*3.7)),run=vns(vec2(ln*26.,q.y*1.3));
    a=mix(vec3(.205,.036,.018),vec3(.150,.030,.018),n);if(m==63)a=mix(a,vec3(.66,.64,.58),smoothstep(.93,.78,n2*.62+sc*.42));a*=.80+.30*run;
    float bare=smoothstep(.72,.80,sc*.60+n2*.46+n*.10)*(m==63?.35:1.);a=mix(a,vec3(.115,.060,.036),bare*.8);sp=mix(vec3(.04),vec3(.16),bare);
    float du=smoothstep(1.95,1.10,q.y)*(.32+.55*n2)+smoothstep(.62,.95,n)*.22+max(vON.y,0.)*.75;a=mix(a,vec3(.40,.385,.36),clamp(du,0.,.86)*.72);ro=mix(.56,.88,clamp(du,0.,1.));cc=.05*(1.-clamp(du*1.4,0.,1.));N=normalize(N+(vec3(dn,n2*.4,vns(vec2(ln*3.3+31.,q.y*3.9)))-.5)*vec3(.16,.06,.16));}
   else if(m==64){/* windows with black film on them: nothing of the inside is drawn */a=vec3(.006,.009,.012);ro=.05;cc=1.;sp=vec3(.05);}
   if(sgA){vec4 dc=textureLod(uDec,(vec2(264.,1920.)+vU*vec2(500.,120.))/vec2(1024.,2048.),clamp(log2(vZ*.32),0.,5.));float w=dc.a*(1.-.55*smoothstep(.62,.75,vns(vO.xy*37.)));a=mix(a,vec3(.70,.69,.64),w);met*=1.-w;ro=mix(ro,.5,w);cc*=1.-.6*w;}
   if(m==4||m==5)discard;
   if(dot(uHurt,vec4(1.))>0.&&(m==0||m==1||m==2)){
    float z=max(max(smoothstep(-1.30,-2.0,vO.x)*uHurt.x,smoothstep(1.35,1.98,vO.x)*uHurt.w),smoothstep(.40,.74,abs(vO.z))*(vO.z<0.?uHurt.y:uHurt.z)*smoothstep(.98,.62,vO.y));
    float ln=vO.x+vO.z*1.3,pt=vns(vec2(ln*1.9+3.,vO.y*3.4))*.65+vns(vec2(ln*5.,vO.y*8.+2.))*.35,c=smoothstep(.70-.42*z,.86-.30*z,pt)*step(.02,z);
    float s1=vns(vec2(ln*4.2,vO.y*150.)),s2=vns(vec2(ln*1.7+5.,vO.y*46.)),k=c*max(smoothstep(.70,.80,s1)*.9,smoothstep(.66,.74,s2*.72+s1*.28));
    a=mix(a,mix(vec3(.115,.110,.105),vec3(.035,.032,.030),vns(vO.xy*11.+vO.z*5.)),k*.92);met*=1.-k;cc*=1.-.9*k;ro=mix(ro,.58,k);
    /* 掉漆的邊、蹭上去的髒 */float du=c*smoothstep(.30,.70,vns(vec2(ln*8.,vO.y*21.)));a*=1.-.42*du;cc*=1.-.45*du;
   }
   if((m==0||m==1||m==2)&&uDamage.z>0.){
    vec3 delta=vO-vec3(uDamage.x,.53,uDamage.y);
    float edge=length(delta*vec3(1.6,5.1,1.6));
    float scrape=smoothstep(.55,.79,vns(vec2((delta.x+delta.z)*9.,delta.y*172.)))*(1.-smoothstep(.28,1.,edge))*uDamage.z;
    a=mix(a,vec3(.23,.20,.18),scrape);ro+=scrape*.47;cc*=1.-scrape;
   }
   float inn=((m>=21&&m<=27)||(m>=29&&m<=33))?1.:0.;if(m==2||m==3||m==35){inn=max(inn,step(vO.x,uCab.x-.03)*step(uCab.w,vO.x)*step(abs(vO.z),.70)*step(vO.y,uCab.z-.02)*step(.15,vO.y));}if(!gl_FrontFacing&&(m==0||m==1||m==2)){a=vec3(.085,.086,.090)*(.75+.5*vns(vO.xy*260.+vO.z*90.));cc=0.;ro=.95;sp=vec3(.03);inn=1.;em=vec3(0.);}
   // Occlusion under the sills, in tyre shoulders and inside the alloy barrels.
   if(m==36||m==37){
    float radius=length(wheelLocal.xy)/uAxle.y;
    float angle=atan(wheelLocal.x,wheelLocal.y+.00001);
    float nearWheel=1.-smoothstep(2.,7.,vZ);
    float tread=abs(wheelLocal.z)/uAxle.w;
    float siping=abs(fract(angle*10.186+tread*.69)-.5);
    float groove=1.-smoothstep(.025,.08,min(abs(tread-.32),abs(tread-.69)));
    float rubber=max(groove,1.-smoothstep(.04,.12,siping))*smoothstep(.94,.995,radius);
    float letters=lettering(angle,radius)*step(.75,tread);
    a*=1.+nearWheel*(letters*1.52-rubber*.73);
    float shoulder=smoothstep(.11,.78,abs(vON.y));
    float grain=vns(vec2(vO.x+vO.z,vO.y)*139.)-.5;
    a*=.91+.27*shoulder+.25*grain*(1.-smoothstep(2.,5.,vZ));
    sp=vec3(.019,.021,.024);ro=.82-.16*shoulder+.10*rubber-.16*letters;
   }
   if(m>=36&&m<=41){
    ao*=.46+.54*smoothstep(.005,.24,vO.y);
    // The upper tyre and the recessed barrel see less sky than the rim lip.
    float tucked=1.-smoothstep(uAxle.z-.05,uAxle.z+uAxle.w,abs(vO.z));
    float arch=smoothstep(.94,1.93,vO.y/uAxle.y);
    ao*=(1.-.63*arch)*(1.-.44*tucked);
    a*=1.-arch*.27;
    sp*=1.-.52*tucked;
    if(m==38||m==39)ro=clamp(ro+.055*(vns(vO.xy*vec2(18.,140.))-.5),.12,.36);
   }
   float ik=1.-.80*inn;
   float gt=uBd.w;
   float valance=gt*(1.-smoothstep(.42,.76,vO.y));
   if(gt>.5&&(m==0||m==1)){
    ro=max(ro,.252+.155*valance);
    sp*=.71-.32*valance;
    cc*=.88-.32*valance;
   }
   vec4 rl=roadLight(vW);float sn=rl.x*(uSelf>.5?selfShadow(vW,N):1.);float sky=mix(.35,1.,rl.y);float nv=abs(dot(N,V))+.001;vec3 R=reflect(-V,N);
   /* in the shade of a house or a wood the paint goes quiet: pale cars above all */float shade=(m==0||m==1)&&uOpt.w<1.5?mix(1.-.30*(1.-uNight),1.,sn):1.;vec3 c=a*shade*shI(N)*mix(ao,ao*.55+.45,inn*step(-90.,uEye))*sky*(1.+inn*(step(-90.,uEye)*(1.35-1.25*uNight)-.30));vec3 L=uSunDir;float nl=dot(N,L);
   if(nl>0.){vec3 H=normalize(L+V);float nh=sat(dot(N,H)),al=ro*ro;float F=pow(1.-sat(dot(L,H)),5.);vec3 s=(sp+(1.-sp)*F)*min(ggx(nh,al)*vis(nl,nv,al),4.);c+=uSunCol*sn*nl*(a/PI+s);if(cc>0.)c+=uSunCol*sn*nl*cc*(.05+.95*F)*min(ggx(nh,.026)*vis(nl,nv,.08),5.)*.45;}
   float fr=pow(max(1.-nv,0.),5.);float so=mix(sat(ao*1.5-.15),1.,.15);c+=env(R,ro*1.05)*(sp+(max(vec3(1.-ro),sp)-sp)*fr)*so*(m==3?0.:1.)*(1.-.72*inn);if(cc>0.){
     bool paint=m==0||m==1;
     vec3 coat=env(probeRay(vW,R),paint?max(.015+.175*gt+.145*valance,ro-.27):.025);
     if(paint){
       // A broad sky reflection and a narrow horizon line trace curved fenders.
       // Flakes below the clear coat use object coordinates, not screen noise.
       vec2 enamel=vO.xy+vO.z*vec2(.53,.87);
       float flake=vns(enamel*182.)-.5;
       float micro=(1.-smoothstep(.0012,.0052,pixel))*(1.-smoothstep(2.8,6.,vZ));
       float pearl=pow(sat(dot(R,L)),12.)*sn;
       coat+=env(probeRay(vW,R),.21)*(.053+.11*pow(1.-sat(nv),3.));
       coat+=uSunCol*pearl*(.26+1.5*micro*max(flake,0.));
       c*=1.+flake*micro*.16;
       float skyBand=smoothstep(-.16,.24,R.y);
       float streak=1.-smoothstep(.012,.105,abs(R.y-.115));
       // Preserve dark reflected trees against the sky, especially on pale paint.
       float openSky=smoothstep(.10,1.35,dot(coat,vec3(.21,.72,.07)));
       float open=uOpt.w>1.5?.10:1.;/* a roof over the car: only what the room really shows */coat+=vec3(.66,.81,1.)*(.43*skyBand+1.25*streak)*(.32+.68*openSky)*sky*mix(1.,.24,uNight)*open;
       float side=smoothstep(.35,.92,abs(vON.z));
       float shoulder=smoothstep(.44,.89,vO.y);
       // Roll the fender highlight around the wheel opening in body space.
       vec2 hub=vec2(abs(vO.x)-uAxle.x,vO.y-uAxle.y);
       float lip=length(hub)-uAxle.y;
       float flank=side*smoothstep(-.12,.05,hub.y)*(1.-smoothstep(8.,23.,vZ));
       float crown=flank*exp(-abs(lip-.091)*29.);
       float cavity=kit?0.:flank*(1.-smoothstep(.025,.083,lip));
       c*=1.-.45*cavity;
       coat*=1.-.60*cavity;
       coat+=vec3(.63,.76,1.)*crown*sky*(.35+1.25*sat(hub.y/uAxle.y))*(1.-.82*uNight)*open;
       // Sky-facing panels and downward returns receive different indirect light.
       float facing=smoothstep(-.46,.48,vON.y);
       c*=mix(.67,1.09,facing);
       coat*=mix(.54,1.10,facing);
       if(gt>.5){

        float road=1.-smoothstep(-.36,.12,R.y);
        float diffuse=dot(coat,vec3(.2126,.7152,.0722));
        coat=mix(coat,vec3(diffuse),road*.71);
        coat*=.73-.35*valance*road;
       }
       // Diffuse road bounce along the lower valance instead of a mirror-white strip.
       float sill=1.-smoothstep(.18,.51,vO.y);
       coat=mix(coat,min(coat,vec3(.45,.39,.34)),sill);
       fr*=1.-.72*sill;
       float glint=pow(1.-abs(clamp(R.y-.29,-1.,1.)),14.);
       coat+=vec3(.73,.84,1.)*glint*side*(.6+1.55*shoulder)*sky*mix(1.,.20,uNight)*open;
       c*=mix(.38,1.08,smoothstep(.08,.77,vO.y))*mix(.49,1.,ao);
       c+=vec3(.045,.057,.076)*side*shoulder*sky*mix(1.,.16,uNight)*(.28+fr)*open;

     }
     if(uFwK>0.)coat+=fwR(R,paint?.012+.10*gt+.20*valance:.02)*3.4;c=c*(1.-cc*(.05+.60*fr))+coat*mix(1.,shade,.6)*cc*(.105+.84*fr)*so*mix(.55,1.,sky);
   }
   vec3 ll=lampLight(vW)*ik;c+=ll*(a/PI*2.2+(sp+.04*cc)*.35)*(.35+.65*sat(N.y))*ao;
   c+=carBeams(N,V,a,ro,cc)*(1.-.94*inn);
   if(uBea.w>0.){vec3 bl;vec3 bk=beaK(vW,bl);c+=bk*(a*sat(dot(N,bl)*.85+.15)+cc*pow(sat(dot(N,normalize(bl+V))),90.)*.35)*(1.-.9*inn);}
   if(uFir.w>0.){vec3 bl;vec3 bk=firK(vW,bl);c+=bk*(a*sat(dot(N,bl)*.8+.2)+cc*pow(sat(dot(N,normalize(bl+V))),24.)*.12)*(1.-.8*inn);}
   c=fogC(c+em,vW);oC=vec4(min(max(c,0.),vec3(60.)),-1./vZ);}`});
  const glass=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:u,transparent:true,depthWrite:false,side:T.FrontSide,vertexShader:CAR_V,fragmentShader:FCOM+CAR_F+`
  uniform mat4 uObj;uniform float uWindow;
  void main(){
   vec3 N=normalize(vN.xyz),V=normalize(cameraPosition-vW);
   float lip=mix(uCab.z+.035,uCab.y-.07,uWindow)-vO.y;
   float pixel=max(.00055,fwidth(lip));
   float crown=0.;
   if(vM==4){
     if(uWindow>0.&&vON.z<-.62&&vO.x>-.55&&vO.x<uCab.x){
       if(lip<0.)discard;
       crown=smoothstep(.004,.036,uWindow)*(1.-smoothstep(.005,.005+pixel,lip));
     }
     // Bow the reflection across the width of each pane in car space.
     vec3 tangent=mix(vec3(0.,0.,vO.z),vec3(vO.x,0.,0.),smoothstep(.45,.85,abs(vON.z)));
     tangent.y=.48*(vO.y-1.);
     N=normalize(N+.094*transpose(mat3(uObj))*tangent);
   }
   if(dot(N,V)<0.)N=-N;float nv=dot(N,V)+.001;float F=.045+.955*pow(max(1.-nv,0.),5.);vec4 rl=roadLight(vW);float sn=rl.x;vec3 R=probeRay(vW,reflect(-V,N));vec3 c=env(R,.02)*F*1.15;if(uFwK>0.)c+=fwR(reflect(-V,N),.008)*(F+.10)*3.2;float nl=dot(N,uSunDir);if(nl>0.){vec3 H=normalize(uSunDir+V);c+=uSunCol*sn*nl*F*min(ggx(sat(dot(N,H)),.004),300.)*.12;}
   c+=carBeams(N,V,vec3(0.),.3,1.);float al=vM==5?.10:mix(.46,.75,smoothstep(.80,1.26,vO.y));if(vM==5){
    float cut=.5+.5*sin(vO.z*480.);
    float glint=1.-smoothstep(.001,.007,abs(vO.y-uKy[0].w));
    c+=vec3(.65,.84,1.)*(.045*cut+.25*glint+uLamp.y*.19);
   }vec3 tint=vec3(.004,.012,.020);
   if(vM==4){
     // The rear interface of laminated glass picks up a softer, slightly
     // displaced image. Increase absorption along the longer grazing path.
     float rim=pow(1.-sat(nv),3.);
     vec3 rear=normalize(R+.028*(N-R*dot(N,R)));
     c+=env(rear,.105)*(.037+.105*rim)*vec3(.72,.91,1.);
     // Coated outer surface. Let the cabin show through at normal
     // incidence and retain the probe's actual horizon through a turn.
     float upper=smoothstep(.86,1.32,vO.y);
     vec3 scene=env(R,.038);
     c+=scene*(.135+.14*rim)*vec3(.87,.99,1.);
     float path=1./sqrt(.56+.44*nv*nv)*(uCab.w>0.?2.9:1.);/* a lorry's big windows wear dark film */
     al=1.-exp(-(.54+.50*upper)*path)*(1.-F);
     tint=mix(vec3(.004,.014,.018),vec3(.008,.031,.038),upper);
     c+=vec3(.028,.058,.069)*upper*rl.y*(1.-.92*uNight);
     al=clamp(al,0.,1.);
     if(vON.x<-.25&&vO.x<-.40){
       float wire=abs(fract(vO.y*22.)-.5);
       c+=vec3(.070,.041,.018)*(1.-smoothstep(.0,.045,wire))*(1.-smoothstep(5.,10.,vZ));
     }
     if(crown>0.){
       float rimLight=1.-smoothstep(0.,max(.0023,pixel),lip);
       vec3 edge=mix(vec3(.019,.069,.068)+scene*.09,
         vec3(.42,.66,.64)*(1.-.84*uNight)+scene*.42,rimLight);
       c=mix(c,edge,crown);al=mix(al,.92,crown);
     }
   }al=max(al,F);c=c+tint*al;c=fogC(c,vW);oC=vec4(min(max(c,0.),vec3(60.)),al);}`});
  glass.blending=T.CustomBlending;glass.blendSrc=T.OneFactor;glass.blendDst=T.OneMinusSrcAlphaFactor;glass.blendSrcAlpha=T.ZeroFactor;glass.blendDstAlpha=T.OneFactor;
  const blur=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:u,transparent:true,depthWrite:false,side:T.DoubleSide,vertexShader:VCOM+`in vec3 position;out vec2 vQ;out vec3 vN;flat out float vB;uniform vec4 uBlurW;uniform mat4 uObj;void main(){vQ=position.xy;vec4 w=modelMatrix*vec4(position,1.);vec3 o=(uObj*modelMatrix[3]).xyz;int i=(o.x>0.?0:2)+(o.z>0.?1:0);vB=uBlurW[i];vN=normalize(mat3(modelMatrix)*vec3(0.,0.,1.));place(w.xyz);}`,
   fragmentShader:FCOM+CAR_F.replace('in vec4 vN;in vec3 vO;in vec3 vON;flat in int vM;in vec2 vU;','in vec2 vQ;in vec3 vN;flat in float vB;const vec3 vO=vec3(0.);')+`void main(){float r=length(vQ);if(r>1.)discard;vec3 N=normalize(vN),V=normalize(cameraPosition-vW);if(dot(N,V)<0.)N=-N;float sp=.45+.55*smoothstep(.95,.25,r);vec3 R=reflect(-V,N);vec3 c=(shI(N)*uRim*.35+env(R,.55)*uRim*.9)*sp*.55;float an=atan(vQ.y,vQ.x);c*=1.+.35*cos(an*2.+1.)*smoothstep(.1,.6,r);c+=uSunCol*roadLight(vW).x*max(dot(N,uSunDir),0.)*uRim*.05;c=mix(c,c*1.8,smoothstep(.93,.97,r));c+=beams(vW,N,V,uRim*.4,.4);float al=vB*smoothstep(1.,.97,r)*mix(.72,1.,smoothstep(.2,.95,r));oC=vec4(fogC(c,vW)*al,al);}`});
  blur.blending=T.CustomBlending;blur.blendSrc=T.OneFactor;blur.blendDst=T.OneMinusSrcAlphaFactor;blur.blendSrcAlpha=T.ZeroFactor;blur.blendDstAlpha=T.OneFactor;
  return{solid,glass,blur};}};}
let _bd=null;function blurDisc(){if(_bd)return _bd;const p=[0,0,0],ix=[];for(let i=0;i<=40;i++){const a=i/40*Math.PI*2;p.push(Math.cos(a),Math.sin(a),0);if(i<40)ix.push(0,i+1,i+2);}_bd=new T.BufferGeometry();_bd.setAttribute('position',new T.BufferAttribute(new Float32Array(p),3));_bd.setIndex(ix);return _bd;}
const depthMat=new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader:`precision highp float;in vec4 position;uniform mat4 modelMatrix,viewMatrix,projectionMatrix;void main(){gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position.xyz,1.);}`,fragmentShader:`precision mediump float;out vec4 o;void main(){o=vec4(1.);}`});depthMat.side=T.DoubleSide;
// A recessed plate in a dark carrier with steel fasteners. Use the same
// atlas as the rear plate, with the horizontal axis reversed at the nose.
const frontTrim={};
function noseGeometry(id){
 if(frontTrim[id])return frontTrim[id];
 const [x,y,z]=shapeOf(id).front;
 const pos=[],normal=[],uv=[],index=[];
 const box=(cx,cy,cz,dx,dy,dz,mat)=>{
  const geo=new T.BoxGeometry(dx,dy,dz),base=pos.length/4;
  const {position:p,normal:n}=geo.attributes;
  for(let j=0;j<p.count;j++){
   pos.push(p.getX(j)+cx,p.getY(j)+cy,p.getZ(j)+cz,mat);
   normal.push(n.getX(j),n.getY(j),n.getZ(j),.87);
   uv.push(.5-p.getZ(j)/dz,.5-p.getY(j)/dy);
  }
  for(const j of geo.index.array)index.push(base+j);
 };
 // Two recessed mounts stand off the bumper, with only a narrow, dark
 // rolled surround visible from the side.
 box(x-.004,y,z,.021,.176,.346,2);
 for(const sign of [-1,1])box(x-.033,y,z+sign*.101,.039,.088,.042,2);
 box(x+.008,y,z,.004,.16,.33,28);
 for(const sign of [-1,1])box(x+.012,y+.062,z+sign*.118,.005,.011,.011,9);
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,4));
 geo.setAttribute('aN',new T.Float32BufferAttribute(normal,4));
 geo.setAttribute('aU',new T.Float32BufferAttribute(uv,2));
 geo.setIndex(index);
 return frontTrim[id]=geo;
}
// The cabins are built a little wider than the bodies, so from the driver's seat the nose is stretched to meet the pillars. It is also raised two
// centimetres and tipped up two degrees about the rear edge of the bonnet: a line of paint shows over the wipers, as in a photograph from the seat.
const NOSE={wide:1.08,lift:.055,tilt:.060},REAR={tsubame:[.86,.866,0],kitsune:[.90,.848,.014],okami:[.90,.931,.014],shihu:[.98,.917,.004],mikado:[.97,.818,.034],rusa:[.93,.950,0]}/* where the bonnet begins; the last number: how much more it is raised, so that it is seen over the dash (the raised lamps stand on it, not in the air) */;
export class CarView{
 constructor(id,pk,mats,slot){this.id=id;this.pk=pk;this.slot=slot;this.g=new T.Group();this.g.matrixAutoUpdate=true;this.u=mats.U();const M=mats.make(this.u);this.mat=M;const d=pk.h.cars[id];this.d=d;this.geo=GEO[id];this.u.uPipe.value.fromArray(this.geo.ex);this.u.uAxle.value.set(this.geo.ax,this.geo.R,this.geo.tr*.5,this.geo.W*.5);this.lods={};this.wheels=[];this.parts={};const no=ROWS.indexOf(id)+(slot===1?6:0);if(LORRY[id])this.u.uPl.value.fromArray(LORRY[id].pl);else this.u.uPl.value.set(8+252*(no%4),1544+124*(no>>2));this.u.uCab.value.set(this.geo.cab[0],this.geo.cab[1],this.geo.cab[2],this.geo.back??-1.25);
  const geom=(l)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pk.get(l.p),4));g.setAttribute('aN',new T.BufferAttribute(pk.get(l.n),4,true));if(l.u)g.setAttribute('aU',new T.BufferAttribute(pk.get(l.u),2,true));g.setIndex(new T.BufferAttribute(pk.get(l.i),1));g.boundingSphere=new T.Sphere(new T.Vector3(),(this.geo.axles?5.2:2.9)/l.sc);return g;};
  const mesh=(l,mt,par,o)=>{const m=new T.Mesh(l.geo||(l.geo=geom(l)),mt);m.scale.setScalar(l.sc);par.add(m);m.frustumCulled=false;if(o)m.renderOrder=o;m.layers.enable(1);return m;};
  this.body=new T.Group();this.g.add(this.body);this.trim=new T.Mesh(noseGeometry(id),M.solid);this.body.add(this.trim);this.meshL=d.body.map((l,i)=>mesh(l,M.solid,this.body));this.glassL=d.glass.map((l,i)=>mesh(l,M.glass,this.body,40));
  for(const k of['pop','wip','aero1','aero2','kit1','kit2','ex0','ex1','ex2','steer','shift','cage','driver','bed','gate','heap','ram'])if(d[k]){const h=new T.Group();(k==='gate'||k==='heap'?this.parts.bed:this.body).add(h);this.parts[k]=h;h.userData.l=d[k].map(l=>mesh(l,M.solid,h));}
  for(const k of['steer','shift','driver'])if(!this.parts[k]){/* nobody can look into this one */const h=this.parts[k]=new T.Group();this.body.add(h);h.userData.l=[];}
  if(this.parts.pop){const p=this.geo.pop;const h=this.parts.pop;h.children.forEach(m=>m.position.set(-p[0],-p[1],0));h.position.set(p[0],p[1],0);}
  if(this.parts.bed){const[hx,hy]=this.geo.hinge,[gx,gy]=this.geo.gate,P=this.parts,at=(h,x,y)=>h.children.forEach(m=>{if(m.isMesh)m.position.set(-x,-y,0);});P.bed.position.set(hx,hy,0);at(P.bed,hx,hy);P.gate.position.set(gx-hx,gy-hy,0);at(P.gate,gx,gy);at(P.heap,hx,hy);P.ram.position.set(this.geo.hoist[0],this.geo.hoist[1],0);this.tip(0,0,1);}
  const cb=this.geo.cab;const sp=[cb[0]-.50,cb[1]-.035,-.36];this.parts.steer.children.forEach(m=>m.position.set(-sp[0],-sp[1],-sp[2]));this.parts.steer.position.set(...sp);const sf=[cb[0]-.60,.375,.02];this.parts.shift.children.forEach(m=>m.position.set(-sf[0],-sf[1],-sf[2]));this.parts.shift.position.set(...sf);
  for(let i=0;i<(this.geo.axles?this.geo.axles.length*2:4);i++){const w=new T.Group(),sp2=new T.Group();w.add(sp2);const ls=Object.keys(d).filter(k=>k.startsWith('wheel')).map((_,k)=>{const q=new T.Group();sp2.add(q);d['wheel'+k].forEach((l,j)=>{const m=mesh(l,M.solid,q);m.visible=j===0;});return q;});const cal=mesh(d.caliper[0],M.solid,w);const L=i%2===0;if(L){sp2.scale.z=-1;cal.scale.z*=-1;}cal.rotation.z=0;if(i>=2){}else cal.rotation.z=Math.PI;this.g.add(w);this.wheels.push({g:w,s:sp2,k:ls,L,cal});}
  const bg=blurDisc();this.wheels.forEach(w=>{const m=new T.Mesh(bg,M.blur);m.scale.set(this.geo.R*.70,this.geo.R*.70,1);m.position.z=this.geo.W*.5-.030;m.renderOrder=39;m.frustumCulled=false;w.s.add(m);w.blur=m;});
  this.setLod(0);this.config({});this.pop=0;this.popT=0;}
 config(c){const p=PAINTS[c.paint??0],col=new T.Color(p[1]);this.u.uPaint.value.set(col.r,col.g,col.b,p[3]);const dk=(col.r+col.g+col.b)>.55;this.u.uPaint2.value.set(...(dk?[.012,.012,.013]:[.55,.55,.52]),p[2]);this.u.uOpt.value.x=c.livery??0;const H=shapeOf(this.id);this.u.uRow.value=Math.max(0,ROWS.indexOf(this.id));this.u.uBd.value.set(H.badge[0],H.badge[1],H.lamp,this.id==='okami'?1:0);this.u.uDk.value.set(-.40,H.door,H.side,.29);H.k.forEach((v,i)=>this.u.uKy.value[i].fromArray(v));const t=c.tune||{};this.u.uOpt.value.y=(t.weight===2)?1:0;if(this.parts.aero1)this.parts.aero1.visible=t.aero===1;if(this.parts.aero2)this.parts.aero2.visible=t.aero===2;const on=(k,v)=>{if(this.parts[k])this.parts[k].visible=v;};on('kit1',t.kit===1);on('kit2',t.kit===2);for(const i of[0,1,2])on('ex'+i,(t.pipe||0)===i);
  /* under wide arches the wheels stand further out, on wider rubber */this.off=t.kit===2?.044:0;this.wheels.forEach(w=>{w.s.scale.z=(w.L?-1:1)*(t.kit===2?1.10:1);});if(this.parts.cage)this.parts.cage.visible=(t.weight||0)>=1;const rk=c.wheel??H.wheel;this.rk=rk;this.wheels.forEach((w,j)=>{const r=this.geo.axles?this.geo.axles[j>>1][2]:rk;w.k.forEach((g,i)=>g.visible=i===r);});const rc=[[.62,.62,.64],[.07,.07,.075],[.62,.40,.16],[.85,.85,.84]][c.rim??0];this.u.uRim.value.set(...rc);}
 /** height of the outer skin above a point of the plan (x forward, z right) */
 roofAt(x,z){const l=this.d.body[0],P=this.meshL[0].geometry.getAttribute('position'),s=l.sc,a=P.array;let y=0;for(let i=0;i<a.length;i+=4){const dx=a[i]*s-x,dz=a[i+2]*s-z;if(dx*dx+dz*dz<.022&&a[i+1]*s>y)y=a[i+1]*s;}return y||this.geo.cab[2]-.04;}
 /** a tipping lorry. a: how far the bed is up (radians), g: how far its gate hangs open, l: how much of the load is left 0..1 */
 tip(a,g,l){const P=this.parts,[fx,fy,tx,ty]=this.geo.hoist,[hx,hy]=this.geo.hinge,c=Math.cos(a),s=Math.sin(a),dx=tx-hx,dy=ty-hy,x=hx+dx*c-dy*s-fx,y=hy+dx*s+dy*c-fy;P.bed.rotation.z=a;P.gate.rotation.z=g-a*.0;P.heap.visible=l>.02;P.heap.scale.y=Math.max(.02,l);P.heap.position.y=(1-l)*(1.23-hy);P.ram.rotation.z=Math.atan2(-x,y);P.ram.scale.y=Math.hypot(x,y);}
 setLod(l){if(this.lod===l)return;this.lod=l;this.trim.visible=l<2;const n=(a)=>Math.min(l,a-1);this.meshL.forEach((m,i)=>m.visible=i===n(this.meshL.length));this.glassL.forEach((m,i)=>m.visible=i===n(this.glassL.length));for(const k in this.parts)this.parts[k].userData.l.forEach((m,i,a)=>m.visible=i===n(a.length)&&!(l>1&&(k==='steer'||k==='shift'||k==='cage')));this.wheels.forEach(w=>w.k.forEach(g=>g.children.forEach((m,i,a)=>m.visible=i===n(a.length))));}
 /** what the driver sees of his own car through the windscreen: bonnet, wings, raised lamps. The rest of the body stays outside the cabin's picture */
 nose(on){
  const b=this.body,pop=this.parts.pop;
  if(!on){for(const[m,v]of this._w||[])m.visible=v;this._w=null;this.nz.visible=false;if(pop){pop.scale.z=1;pop.position.set(this.geo.pop[0],this.geo.pop[1],0);pop.rotation.z-=NOSE.tilt;}b.updateMatrixWorld(true);return;}
  const[px,py,up]=REAR[this.id],co=Math.cos(NOSE.tilt),si=Math.sin(NOSE.tilt),at=(q,x,y)=>q.position.set(px+(x-px)*co-(y-py)*si,py+(x-px)*si+(y-py)*co+NOSE.lift+up,0);
  if(!this.nz){const l=this.meshL[0],q=new T.BufferGeometry();for(const n of['position','aN','aU'])if(l.geometry.getAttribute(n))q.setAttribute(n,l.geometry.getAttribute(n));q.setIndex(new T.BufferAttribute(this.pk.get(this.d.nose),1));
   const z=this.nz=new T.Mesh(q,this.mat.solid);z.scale.copy(l.scale);z.scale.z*=NOSE.wide;at(z,0,0);z.rotation.z=NOSE.tilt;z.frustumCulled=false;b.add(z);}
  this._w=[];for(const m of[...this.g.children,...b.children])if(m!==b&&m!==this.nz&&m!==pop){this._w.push([m,m.visible]);m.visible=false;}
  this.nz.visible=true;if(pop){pop.scale.z=NOSE.wide;at(pop,...this.geo.pop);pop.rotation.z+=NOSE.tilt;}b.updateMatrixWorld(true);}
 /** st: {x,y,z,psi,pit,rol,zcg,steer,wheels:[{hub,spin,om}],s,d,...lamp levels} */
 pose(st,dt){const g=this.g;this.wm=(this.wm??4)-1;/* the first few pictures draw everything the car has, so nothing is left to be built at speed */g.position.set(st.x,st.y-st.hcg,st.z);g.rotation.order='YZX';g.rotation.set(st.flip||0,-st.psi,0);/* over on its side: it lies on the edge of the wheels, not half in the road */if(st.flip)g.position.y+=(this.geo.tr*.5+this.geo.W*.5+.02)*Math.abs(Math.sin(st.flip));const b=this.body;b.rotation.order='YZX';b.position.y=st.drop||0;b.rotation.z=st.pit;b.rotation.x=-st.rol;const G=this.geo;
  for(let i=0;i<this.wheels.length;i++){const w=this.wheels[i],q=st.w[i]||st.w[2+i%2],fr=i<2,sg=i%2?1:-1;const cam=this.geo.axles?0:(st.camber||.03)*(fr?1.25:1);if(i<4)this.u.uLoads.value.setComponent(i,Math.min(1.4,Math.max(0,(q.load??2800)/4200)));placeHub(w.g.position,b,G,i,q.y,this.off);w.g.rotation.order='YXZ';w.g.rotation.y=fr?-st.steer:0;const compression=w.g.position.y-G.R-b.position.y;
   w.g.rotation.x=-sg*(cam+Math.min(.034,Math.max(-.019,compression*.32)));w.s.rotation.z=-q.spin;const om=Math.abs(q.om||0);w.blur.visible=om>26||this.wm>0;if(om>26&&i<4)this.u.uBlurW.value.setComponent(i,Math.min(.80,(om-26)/75));}
  if(this.parts.bed)this.tip(st.tilt||0,st.gate||0,st.load??1);
  
  // spin the wheel about its own tilted axis
  const ax=new T.Vector3(Math.cos(-22*Math.PI/180),Math.sin(-22*Math.PI/180),0);this.parts.steer.quaternion.setFromAxisAngle(ax,(st.steerIn??st.steer*4.2));this.parts.shift.rotation.z=(st.shiftA||0)*.30;this.parts.shift.rotation.x=(st.shiftB||0)*.12;{const sa=st.steerIn??st.steer*4.2,q=this.parts.steer.position,k=this.parts.shift.position;this.u.uSt.value.set(q.x,q.y,q.z,sa);this.u.uSh.value.set(k.x-.02-(st.shiftA||0)*.05,k.y+.215,k.z+.02,st.hand||0);}
  if(this.parts.pop){const t=st.headOn?1:0;this.pop+=(Math.max(-1,Math.min(1,(t-this.pop)*8)))*Math.min(.05,dt)*2.6;this.pop=Math.max(0,Math.min(1,this.pop));const e=this.pop;this.parts.pop.rotation.z=e*e*(3-2*e)*.66;}
  g.updateMatrixWorld(true);this.u.uObj.value.copy(b.matrixWorld).invert();const u=this.u;u.uTrk.value.set(st.x,st.y-st.hcg,st.z,(st.ls??st.s)||0);u.uTrk2.value.set(Math.cos((st.lth??st.th)||0),Math.sin((st.lth??st.th)||0),st.d||0,0);u.uLamp.value.set(st.pos||0,st.head||0,st.tail||0,st.brake||0);u.uLamp2.value.set(st.turnL||0,st.turnR||0,st.rev||0,st.fog||0);u.uDisc.value=st.glow||0;
  u.uRearHeat.value=Math.min(1,Math.max(0,((st.rearHeat||0)-310)/430));
  const d=st.damage;u.uDamage.value.set(d?.x||0,d?.z||0,d?.k||0);if(st.hurt)u.uHurt.value.fromArray(st.hurt);else u.uHurt.value.set(0,0,0,0);
  this.vibe=((this.vibe||0)+(st.rpm||900)*dt*.036)%6.283185;
  u.uShake.value=.003*Math.sin(this.vibe);
  u.uAir.value=u.uWindow.value*Math.min(1,(st.spd||0)/24);}
 shadow(on){if(on){this._v=[];this.g.traverse(m=>{if(m.isMesh){this._v.push([m,m.material,m.visible]);m.material=depthMat;if(m.userData.bare)m.visible=false;}});this.meshL.forEach((m,i)=>m.visible=i===(this.shLod??1));this.glassL.forEach(m=>m.visible=true&&m===this.glassL[this.glassL.length-1]);this.wheels.forEach(w=>{w.blur.visible=false;w.k.forEach(g=>g.children.forEach((m,i,a)=>m.visible=i===a.length-1));});for(const k of['steer','shift','driver'])if(this.parts[k])this.parts[k].userData.l.forEach(m=>m.visible=false);}else for(const[m,a,v]of this._v){m.material=a;m.visible=v;}}
}
