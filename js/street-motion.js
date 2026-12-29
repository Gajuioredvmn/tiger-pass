import {sceneKeys,beats} from './street-scenes.js'
// Same authored silhouette at every distance. The first four numbers
// are step length at a brisk walk, shoulder drive, sway, and tempo of
// business between steps. The last three describe what the arms are
// already holding. Never swing a hand away from a bag or out of a pocket.
const BEHIND=1,BASKET=2,VENDOR=3,STRAPS=4,POCKET=5,SCREEN=6,TOTE=7,
  SIGN=8,YOUNG=9,BOWL=10,CHAT=11,SIT=12,LISTEN=13
const profiles={
 uncle:    [.611,.79,1.09,.91, BEHIND, 0,0],
 granny:   [.521,.76,1.06,.82, BASKET,.73,.23],
 fishman:  [.613,1.0,.92,1.11, VENDOR,.40,.37],
 fishwife: [.564,.92,1.02,1.19,VENDOR,.34,.39],
 girl:     [.617,1.1,.91,1.09, STRAPS,.99,.95],
 boy:      [.636,1.1,.93,1.16, STRAPS,.12,.13],
 courier:  [.652,.97,.83,1.13, POCKET,0,0],
 lady:     [.607,.95,1.04,.99, TOTE,.31,.93],
 tourist:  [.589,.91,1.12,1.04,SCREEN,.79,.05],
 clerk:    [.657,.97,.84,1.07,POCKET,.93,0],
 child:    [.574,1.29,1.18,1.35,YOUNG,1,1],
 fisher:   [.618,.91,.96,.97, SIGN,.77,.94],
 auntie:   [.557,.97,1.09,.93,SCREEN,.8,.05],
 grandpa:  [.535,.74,1.12,.79,BEHIND,0,0],
 porter:   [.605,1.02,.96,1.0,POCKET,.08,.09],
 sitman:   [0,.89,.94,1.02,BOWL,0,0],
 sitlady:  [0,.83,1,.98,CHAT,0,0],
 situncle: [0,.88,1.09,.85,SIT,0,0],
 sitgranny:[0,.81,.99,.76,SIT,0,0],
 sitgirl:  [0,.89,.87,1.12,SCREEN,0,0],
 sitclerk: [0,.92,.95,1,LISTEN,0,0]
}
const other=[0,0,0,0,0,0,0]
export const habitOf=name=>profiles[name]||other

// The bag, apron, phone and outstretched hands do not all fit in
// the same circle. Cover their widest point in a resting gesture.
const width={fishwife:.447,fishman:.452,girl:.436,child:.556,granny:.399,
 lady:.435,auntie:.417,tourist:.417,fisher:.49,clerk:.452,porter:.405}
export const roomFor=(name,scale)=>(width[name]||.37)*scale

// During a turnaround the elbow, bag or loose sleeve sweeps across
// the lane before the second foot comes around. Include that arc in
// both the reserved pavement and the space left by a passing driver.
const sweep={girl:.495,clerk:.495,fisher:.53,granny:.411,
 uncle:.39,courier:.391,grandpa:.39,boy:.39}
export const laneRoom=name=>Math.max(width[name]||0,sweep[name]||.45)

// At heel strike the front shoe reaches beyond the hand. Use the
// fitted length, including on the short paths that turn at a kerb.
export const strideRoom=(r,len,scale,k)=>
 r+Math.max(0,.24*scale+.557*len-r)*Math.min(1,k)

// An odd number of steps on each length puts the outside foot down
// first at *both* ends. No change of feet when the clock wraps.
function strideLength(name,scale,speed){
 const normal=profiles[name]?.[0]||.62
 return scale*normal*Math.min(1.13,Math.max(.67,.49+.384*speed/scale))
}
export function laneSteps(name,scale,speed,extent){
 const normal=strideLength(name,scale,speed)
 const n=Math.max(3,1+2*Math.floor(extent/normal))
 return Math.min(255,2*extent>1.117*n*normal?n+2:n)
}
export function stepSize(name,scale=1,speed=1.32,extent=0){
 if(extent>.1)return 2*extent/laneSteps(name,scale,speed,extent)
 return strideLength(name,scale,speed)
}

// The toe of a rubber boot rocks on a different point from a sandal.
// Read each sole once. The leg solver below uses the support point of
// the actual shoe at the extremes of its roll, in unscaled model space.
export function shoeContacts(pk,actor){
 if(!habitOf(actor.n)[0])return [0,0,0,0]
 const mesh=actor.l[0],vertices=pk.get(mesh.p),groups=pk.get(mesh.g)
 const contact=[1,-1,1,-1]
 for(let i=0;i<vertices.length;i+=4){
  const j=(groups[i]-1)*2
  if(j<0||j>2)continue
  const y=vertices[i+1]*mesh.sc,z=vertices[i+2]*mesh.sc
  if(y>.15)continue
  contact[j]=Math.min(contact[j],z+y/Math.tan(.202))
  contact[j+1]=Math.max(contact[j+1],z-y/Math.tan(.701))
 }
 return contact
}

// Small pose accents are evaluated in the batched vertex shader. No
// extra meshes, animation players or draw calls per passer-by.
export const streetMotion=`
${sceneKeys}
uniform vec4 uGait;
uniform vec3 uHands;
uniform vec4 uSole;
flat out vec4 vLook;

float beat(float t,float a,float b,float c,float d){
 return smoothstep(a,b,t)*(1.-smoothstep(c,d,t));
}
vec2 turn2(vec2 p,float a){
 float c=cos(a),s=sin(a);
 return vec2(p.x*c+p.y*s,p.y*c-p.x*s);
}
vec2 toBone(vec2 p,vec2 a,vec2 b){
 return (dot(a,b)*p+(a.x*b.y-a.y*b.x)*vec2(-p.y,p.x))/dot(a,a);
}

// Opposite stools are just over a metre apart. Rest one foot a little
// further underneath the knee, alternating the lead by person. A long
// trouser leg may be part of the body mesh, not the shoe's joint.
void tuckAtTable(inout vec3 p,inout vec3 n,float sd){
 if(p.y>.625||p.z<.10)return;
 float side=sd>.5?-1.:1.;
 float tuck=.091+.026*fract(sd*17.)+.031*step(0.,side*p.x);
 float shin=clamp((.507-p.y)/.396,0.,1.);
 float drop=tuck*tuck*1.19;
 p.z-=tuck*shin;
 p.y-=drop*(1.-shin)*smoothstep(.20,.38,p.z)*(1.-smoothstep(.526,.625,p.y));
 n.y-=n.z*(tuck/.396)*smoothstep(.105,.153,p.y)*(1.-smoothstep(.45,.516,p.y));
}

// Heel, full sole, ball, free swing. In support the shoe travels back
// exactly as fast as its owner moves forward. Fit the two lengths from
// the rig to the ankle; avoid acos and keep the shin on its own side.
void stepLeg(inout vec3 p,inout vec3 n,float u,float k,float len,
             float sink,float w1,float w2,vec2 sole){
 vec2 hip=uJb.xy,knee=uJb.zw,ankle=vec2(.078,.039);
 float back=smoothstep(.59,1.,u);
 float roll=k*(.202*(1.-smoothstep(0.,.119,u)+smoothstep(.882,1.,u))
             -.701*beat(u,.413,.66,.695,.911));
 float lift=k*(.073*beat(u,.566,.696,.75,.97)+.027*beat(u,.69,.852,.882,.998));
 float travel=k*len*(.5-2.*u+2.*back);
 vec2 pivot=vec2(0.,roll>0.?sole.x:sole.y);
 vec2 boot=vec2(lift,travel)+pivot;
 vec2 H=hip+vec2(sink,0.),A=boot+turn2(ankle-pivot,roll);
 vec2 AB=knee-hip,BC=ankle-knee,span=A-H;
 float d=dot(span,span);
 float f=.5+.5*(dot(AB,AB)-dot(BC,BC))/d;
 vec2 K=H+f*span+vec2(span.y,-span.x)*sqrt(max(.00008,dot(AB,AB)/d-f*f));
 float bootMix=1.-smoothstep(.096,.194,p.y);
 vec2 high=toBone(p.yz-hip,AB,K-H)+H,low=toBone(p.yz-knee,BC,A-K)+K;
 vec2 leg=mix(p.yz+vec2(sink,0.),mix(high,low,w2),w1);
 p.yz=mix(leg,boot+turn2(p.yz-pivot,roll),bootMix);
 vec2 light=mix(toBone(n.yz,AB,K-H),toBone(n.yz,BC,A-K),w2);
 n.yz=mix(mix(n.yz,light,w1),turn2(n.yz,roll),bootMix);
}

// A skirt or an apron is one panel, not two trouser legs. Drape the
// front over the leading knee, the back over the trailing one, then
// roll the folds into the side seams. Solve only on those panels.
void drape(inout vec3 p,inout vec3 n,float u,float k,float stride,float sink,bool apron){
 vec3 a=p,b=p,m=n,l=n;
 float shin=1.-smoothstep(.407,.547,p.y);
 stepLeg(a,m,u,k,stride,sink,1.,shin,uSole.xy);
 stepLeg(b,l,fract(u+.5),k,stride,sink,1.,shin,uSole.zw);
 float front=apron?1.:smoothstep(-.147,.153,p.z);
 float lead=smoothstep(-.048,.048,a.z-b.z);
 float w=mix(1.-lead,lead,front);
 float seam=(apron?.14:.32)*smoothstep(.09,.222,abs(p.x));
 w=mix(w,1.-smoothstep(-.184,.184,p.x),seam);
 vec3 cloth=mix(b,a,w);
 float hem=1.-smoothstep(.546,.909,p.y);
 float fold=(.013+.007*sin(fU*2.-p.y*4.))*k*hem;
 cloth.z+=(2.*front-1.)*fold;
 vec3 waist=p+vec3(0.,sink,0.);
 p=mix(waist,cloth,hem);
 p.y=mix(waist.y,p.y,.71);
 n=mix(n,mix(l,m,w),hem);
}

// On the last half step the inside shoe turns first, then the
// supporting shoe comes around. Give the trailing sole time to settle
// before the arms swing into the first full step back.
void cornerStep(inout vec3 p,inout vec3 n,vec3 rest,vec3 light,
                float side,float stride,float sink){
 float t=abs(fTurn),dir=sign(fTurn);
 bool inside=dir==side;
 float u=inside?smoothstep(.031,.327,t):smoothstep(.324,.498,t);
 float v=inside?smoothstep(.502,.696,t):smoothstep(.691,.992,t);
 float foot=mix(u,v,inside?.613:.384);
 float body=dir*PI*smoothstep(0.,1.,t);
 float bearing=dir*PI*foot-body;
 float ankle=1.-smoothstep(.084,.627,rest.y);
 float leg=1.-smoothstep(.096,.779,rest.y);
 float raise=u*(1.-u)*(inside?.234:.127)+v*(1.-v)*(inside?.133:.215);
 float s=abs(t*2.-1.);
 // The inside boot comes down slightly behind the other heel.
 float stop=(inside?1.-u:v)+(inside?.053:-.017)*(u-v);
 float drift=stride*(s*s*s*(1.-.5*s)-stop);
 rest.x+=side*leg*.014*(u-v);
 rest.xz=turn2(rest.xz,bearing*ankle)+leg*turn2(vec2(0.,drift),-body);
 light.xz=turn2(light.xz,bearing*ankle);
 rest.z+=raise*leg*(1.-leg)*5.;
 rest.y+=leg*raise+(1.-leg)*sink;
 float w=beat(t,0.,.154,.876,1.);
 p=mix(p,rest,w);n=mix(n,light,w);
}

// A change of camera distance can simplify the gestures and ink.
// The feet, trouser cuffs and apron keep the same contacts at every LOD.
void streetFeet(inout vec3 p,inout vec3 n,int g,float w1,float w2,
                float k,float stride,float aside){
 float step=cos(fU)*k;
 float sink=-k*(.007+.042*step*step)*stride*stride*2.56;
 float side=g==1?-1.:1.;
 if(g==1||g==2){
  vec3 restP=p,restN=n;
  if(k>0.)stepLeg(p,n,fract(fU*.159154943+(g==1?0.:.5)),k,stride,sink,w1,w2,
    g==1?uSole.xy:uSole.zw);
  if(fTurn!=0.)cornerStep(p,n,restP,restN,side,stride,sink);
 }else if(g==6||g==7){
  if(k>0.)drape(p,n,fract(fU*.159154943),k,stride,sink,g==7);
  p.z+=aside*.071*(1.-smoothstep(.54,.86,p.y))*(g==7?1.:sign(p.z));
 }else p.y+=sink;

}

// Accents have a preparation, a decisive motion, a short hold and a
// slower return. Their clock is independent of the driving frame rate.
// Keep the feet and the contact poses on seats, bikes and in cars.
void streetPose(inout vec3 p,inout vec3 n,int g,float w1,float w2,
 float sd,float k,float notice,float nod,float near_,
 float aside,float support,float seated){
 float speed=uGait.w;
 float clock=uTime*speed+sd*107.;
 float air=sin(1.65*clock)+.15*sin(3.30*clock-.6);
 float cycle=fract(clock/(6.84+2.3*sd));
 float glance=beat(cycle,.143,.199,.323,.407);
 float lift=beat(cycle,.217,.289,.393,.527);
 float prep=beat(cycle,.13,.18,.204,.259);
 float echo=beat(cycle,.332,.373,.391,.479);
 float after=beat(cycle,.506,.603,.696,.85);
 float hand=(lift-.26*prep+.17*echo-.09*after)*(1.-.76*k)*.41;
 float rest=1.-max(k,aside);
 float load=rest*(.65*sin(.727*clock)+.37*sin(.424*clock+1.8)-.27*prep+.32*lift);
 float direction=sd<.5?-1.:1.;
 float lead=sin(fU-.13)*k,step=cos(fU)*k;
 float sway=uGait.z*(.030*load-.027*lead+.026*support)*(1.-.74*seated);
 int role=int(uHands.x);
 float freeSide=g==3?uHands.y:uHands.z;
 float side=(g==3||g==1)?-1.:1.;
 float sign_=role==${YOUNG}?1.42:1.;
 float business=hand*sign_;
 float attention=min(1.,abs(notice)+nod);
 float greeting=.7*attention+.42*nod;
 float aim=direction*(.31*glance-.205*after)*sign_*(1.-.68*k);
 float nodding=nod*.179+(.067*lift-.052*echo)*rest;
 float lean=sign_*(.031*load-.043*business)-.023*k;
 float torso=-.071*step*uGait.y+.148*business*direction+.045*load;
 if(fTurn!=0.){
  float t=abs(fTurn),dir=sign(fTurn);
  float turnWeight=smoothstep(.001,.131,abs(t-.5));
  float across=dir*(beat(t,.226,.388,.436,.495)-beat(t,.47,.544,.634,.725)
   +.9*beat(t,.648,.791,.878,.98)-.94*beat(t,.017,.132,.214,.303));
  across*=turnWeight;
  sway+=.028*across;
  support+=across;
  aim+=turnWeight*dir*(.473*beat(t,.013,.235,.364,.645)-.118*beat(t,.629,.759,.821,.989));
  torso+=turnWeight*dir*(.19*beat(t,.057,.267,.416,.683)-.093*beat(t,.61,.754,.814,.965));
  lean-=.071*turnWeight*beat(t,.008,.209,.455,.809);
 }

 // Keep the screen, a sleeve held at a strap and a bowl in the
 // original hand. The close-up pass adds the eyes and mouth.
 vec4 task=texelFetch(uTask,ivec2(fI&127,fI/128),0);
 vec4 arms=vec4(0.);
 float fan_=0.,speaking=0.,expression=0.;
 bool photo=false;
 if(task.x>.5&&task.x<199.){
  float u=clamp((uTime-task.y)*task.z,0.,1.);
  float restTask=1.-4.*fract(task.x);task.x=floor(task.x);
  photo=task.x==${beats.photo.id}.;
  float doing=restTask*(1.-smoothstep(.04,.73,attention))*(1.-aside);
  float still=doing*(1.-.75*k);
  vec4 body=taskKey(u,task.x,0.)*vec4(1.,.55,.26,.41);
  vec4 mood=taskKey(u,task.x,2.);
  // Look first. The shoulders follow a fraction later. A glance
  // while walking takes the head but never breaks the stride.
  aim=.124*aim+.754*doing*task.w*body.x;
  nodding=nod*.179+body.y*doing*(1.-.49*k);
  lean=lean*.63+body.z*still;
  torso=torso*.74+body.w*task.w*still;
  sway+=mood.w*still*.025*(1.-.79*seated);
  arms=taskKey(u,task.x,1.)*vec4(.64,1.25,.64,1.25)*still;
  fan_=mood.x*.27*still;
  speaking=mood.y*still;expression=mood.z*doing;
 }

 // Offset head and shoulder timing. Acknowledging a player takes
 // precedence over the look towards a stall or across the road.
 if(g==5){
  float t=mod(clock,4.65+sd*1.13);
  vLook.x=near_*beat(t,.01,.081,.097,.192);
  vLook.y=near_*clamp(.54*aim+.38*notice,-.39,.39);
  // Stress, a short pause and the next syllable. Only the speaker
  // articulates. A listener or a passer-by can lift the brows instead.
  if(speaking>.01){
   float syllable=.55+.28*sin(21.8*clock)+.17*sin(32.4*clock+.73);
   vLook.z=near_*min(1.,1.44*speaking)*syllable;
  }
  vLook.w=near_*min(1.,.72*nod+.87*expression+.32*abs(speaking));
  float turn=mix(aim+.087*sin(clock*1.29),.63*notice,attention);
  float tilt=.056*load+.068*direction*(glance-.36*after)-.014*lead+.052*notice;
  vec3 axis=uHd-vec3(0.,.103,.018);
  p.xz=axis.xz+turn2(p.xz-axis.xz,turn);n.xz=turn2(n.xz,turn);
  p.xy=axis.xy+turn2(p.xy-axis.xy,tilt);n.xy=turn2(n.xy,tilt);
  bend(p,n,axis.yz,-nodding+.014*air+.014*lead);
 }
 if(g==3||g==4){
  // Free arm swing is opposite the loaded leg. The elbow and wrist
  // follow the shoulder. Hands already in a pocket stay with the coat.
  float rhythm=fU-.13-.115*sd;
  float arc=side*k*uGait.y;
  float sh=freeSide*(arc*(.349*cos(rhythm)+.051*sin(2.*rhythm))
           +.051*air+.071*load+.09*direction*hand);
  float el=freeSide*(k*(.224+.041*air)+arc*.129*cos(rhythm-.46)+.071*load);
  float fan=0.;
  if(fTurn!=0.){
   float t=abs(fTurn);
   float weight_=smoothstep(.002,.11,abs(t-.5));
   float check=weight_*(beat(t,.07,.294,.372,.65)-.66*beat(t,.45,.685,.765,.986));
   sh+=freeSide*sign(fTurn)*side*check*.229;
   el+=freeSide*weight_*beat(t,.026,.243,.665,.946)*.188;
   fan+=freeSide*weight_*beat(t,.027,.298,.683,.907)*.088;
  }
  float reply=greeting*max(0.,side*notice)+.36*aside;
  el+=freeSide*.37*reply;
  sh-=.12*reply*freeSide;
  vec2 add_=g==3?arms.xy:arms.zw;
  float room=freeSide;
  if(seated>.5)room=role==${SIT}?.21:.87;
  if(role==${VENDOR})room=1.;
  if(role==${SCREEN}&&g==4)room=seated>.5?.47:.84;
  if(role==${BASKET}&&g==4)room=.73;
  if(role==${TOTE}&&g==3)room=.62;
  if(role==${STRAPS})room=max(room,.51);
  if(role==${YOUNG})room=.86;
  if(photo&&g==4&&role==${SCREEN}&&seated<.5){
   // The original grip was painted with 31/255 at both joints.
   // Bring the camera up from the elbow and roll the wrist back so
   // that the back of the case still points at the subject.
   float raise=add_.x/.55;
   float wrist=smoothstep(.13,.217,dot(p.yz-uJa.zw,vec2(.32,.947)));
   bend(p,n,vec2(1.137,.231),-.83*raise*wrist);
   sh+=6.36*raise;
   el+=8.226*add_.y;
  }else{
   sh+=add_.x*room;el+=add_.y*room;
  }
  fan+=room*fan_;
  bend(p,n,uJa.zw,w2*el);
  bend(p,n,uJa.xy,w1*sh);
  float out_=-side*fan*w1*(1.-attention);
  p.xy=vec2(p.x-side*.16,p.y-uJa.x);
  p.xy=turn2(p.xy,out_)+vec2(side*.16,uJa.x);n.xy=turn2(n.xy,out_);
 }
 // Transfer support from hip to hip; rotate the rib cage in opposition.
 // Blend through the waist so straps, the skirt and the neck stay sewn.
 float waist=seated>.5?.61:uJb.x;
 float upper=smoothstep(waist-.055,waist+.31,p.y);
 float rise=smoothstep(.08,waist,p.y);
 float yaw=torso*upper+.068*step*(rise-upper);
 float roll=upper*(-.046*load-.033*lead+.029*direction*hand-.037*support);
 p.xz=turn2(p.xz,yaw);n.xz=turn2(n.xz,yaw);
 p.x+=rise*sway;
 p.xy=vec2(0.,waist)+turn2(p.xy-vec2(0.,waist),roll);n.xy=turn2(n.xy,roll);
 bend(p,n,vec2(waist,0.),upper*(lean-.009*air));
 p.y+=upper*(.004*air-.007*prep+.004*echo);
}
`
