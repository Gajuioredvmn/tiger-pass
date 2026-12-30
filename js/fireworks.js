// 跨年煙火：從港口的船上、碼頭、堤防和大橋打上去，在鎮的上空開花。每一朵的光是真的燈（glsl.js 的 fwI），打在房子、海、山壁、路面、車和人身上；煙留在天上，被下一朵照亮
// Fireworks over the harbour. Every spark is worked out from the moment its shell burst, on the graphics chip: nothing is sent to it but where, when and what colour. What goes up when is written in fireshow.js.
import * as T from '../lib/three.module.min.js'
import {VCOM,FCOM} from './glsl.js'
export const SLOTS=20,PUFFS=56
const cl=(v,a,b)=>v<a?a:v>b?b:v,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)}
/** what the salts burn like: strontium, barium, copper… as light, not as paint. Less than nothing of the other colours, or the last step to the screen (post.js) would make chalk of them */
export const SALT={red:[1,-.10,-.08],green:[-.10,1,-.05],blue:[-.05,.02,1],violet:[.52,-.10,1],lemon:[1,.72,-.10],aqua:[-.08,.78,1],pink:[1,.02,.36],orange:[1,.20,-.08],silver:[1,.92,.82],gold:[1,.45,-.02]}
/** k: number for the shader; drag: how soon the sparks are slow; life; tail (seconds); sink: how fast they fall in the end; lum: how much light; fade: how long that lasts; late: it opens a moment after it burst */
export const KINDS={
 peony:{k:0,drag:2.5,life:2.1,tail:.10,sink:4.2,lum:1,fade:.95},
 mum:{k:1,drag:1.95,life:2.7,tail:.62,sink:4.6,lum:1,fade:1.25},
 willow:{k:2,drag:1.30,life:5.0,tail:1.5,sink:7.6,lum:.92,fade:2.5},
 palm:{k:3,drag:1.55,life:3.1,tail:.95,sink:7,lum:.80,fade:1.5},
 ring:{k:4,drag:2.4,life:2.2,tail:.12,sink:4,lum:.75,fade:1.0},
 many:{k:5,drag:1.9,life:3.2,tail:.12,sink:3.4,lum:.95,fade:1.5,late:1.0},
 glitter:{k:6,drag:2.0,life:3.9,tail:.05,sink:5.6,lum:.9,fade:2.2},
 shape:{k:7,drag:3.0,life:4.6,tail:.03,sink:1.6,lum:.9,fade:2.4},
 row:{k:8,drag:1.05,life:2.1,tail:.80,sink:9,lum:.42,fade:1.1,low:true},
 fall:{k:9,drag:1,life:9,tail:.3,sink:9,lum:.50,fade:7,low:true,steady:true},
 cross:{k:11,drag:1.7,life:2.6,tail:.26,sink:4.8,lum:.8,fade:1.15},
 dome:{k:12,drag:2.2,life:2.3,tail:.42,sink:5,lum:.85,fade:.9},
 salute:{k:13,drag:4,life:.7,tail:.16,sink:3,lum:1.5,fade:.16},
 bees:{k:14,drag:1,life:12,tail:.14,sink:9,lum:.38,fade:9,low:true,steady:true}
}
// ---- figures in the sky ---------------------------------------------------------------------------------------------------------------------
const arc=(x,y,r,q,a,b,n=14)=>Array.from({length:n+1},(_,i)=>{const t=(a+(b-a)*i/n)*Math.PI/180;return[x+r*Math.cos(t),y+q*Math.sin(t)]})
/* each digit is 1 wide and 1.7 high, its middle at 0, 0 */
const DIGIT={0:[arc(0,0,.5,.85,90,450,36)],1:[[[-.26,.55],[.08,.85],[.08,-.85]]],2:[[...arc(0,.38,.47,.47,165,-28,18),[-.5,-.85],[.52,-.85]]],3:[[...arc(0,.42,.42,.43,150,-80,16),...arc(0,-.38,.5,.47,80,-150,18)]],4:[[[.22,-.85],[.22,.85],[-.5,-.28],[.5,-.28]]],5:[[[.44,.85],[-.38,.85],[-.44,.10],...arc(0,-.33,.5,.52,115,-150,20)]],6:[[...arc(.28,-.33,.78,1.18,95,180,14),...arc(0,-.36,.5,.49,180,540,26)]],7:[[[-.5,.85],[.5,.85],[-.12,-.85]]],8:[arc(0,.42,.41,.43,-90,270,24),arc(0,-.40,.5,.45,90,450,28)],9:[[...arc(0,.36,.5,.49,0,360,26),...arc(-.28,.33,.78,1.18,0,-85,14)]]}
/* the coast of the island, degrees */
const ISLE=[[121.54,25.30],[121.36,25.16],[121.05,25.05],[120.90,24.80],[120.68,24.52],[120.48,24.22],[120.27,23.92],[120.13,23.58],[120.08,23.22],[120.06,23.04],[120.19,22.76],[120.29,22.52],[120.48,22.41],[120.63,22.26],[120.71,22.07],[120.74,21.94],[120.85,21.90],[120.87,22.10],[120.92,22.35],[121.05,22.65],[121.18,22.78],[121.35,23.06],[121.42,23.26],[121.50,23.50],[121.60,23.80],[121.63,24.00],[121.73,24.20],[121.80,24.40],[121.87,24.55],[121.83,24.76],[121.88,24.96],[122.00,25.02],[121.93,25.12],[121.77,25.17],[121.65,25.28],[121.54,25.30]]
export const SHAPES={
 heart:[Array.from({length:61},(_,i)=>{const a=i/60*2*Math.PI;return[Math.pow(Math.sin(a),3),(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))/16]})],
 smile:[arc(0,0,1,1,90,450,60),arc(0,-.02,.58,.58,-155,-25,24),arc(-.34,.30,.07,.13,0,360,8),arc(.34,.30,.07,.13,0,360,8)],
 /* a mackerel, what this harbour lives on */
 fish:[[...arc(-.12,-1.02,1.42,1.36,128,52,20)].map(([x,y])=>[x,y]),[...arc(-.12,1.02,1.42,1.36,-128,-52,20)],[[.74,.05],[1.12,.40],[1.0,0],[1.12,-.40],[.74,-.05]],arc(-.68,.07,.05,.05,0,360,6),[[-.52,.18],[-.47,0],[-.52,-.18]],[[-.20,.30],[-.12,.12]],[[.06,.30],[.14,.12]],[[.30,.25],[.37,.10]],[[-.05,.34],[.02,.50],[.20,.30]]],
 taiwan:[ISLE.map(([x,y])=>[(x-121.0)*.916/1.72,(y-23.6)/1.72])],
 star:[Array.from({length:11},(_,i)=>{const a=(90+i*36)*Math.PI/180,r=i%2?.42:1;return[Math.cos(a)*r,Math.sin(a)*r]})]}
/** n points, equally far apart, along strokes */
export function dots(L,n){
 const len=L.map(s=>s.slice(1).reduce((a,p,i)=>a+Math.hypot(p[0]-s[i][0],p[1]-s[i][1]),0)),all=len.reduce((a,b)=>a+b,0),o=new Float32Array(n*2);let j=0,e=0
 L.forEach((s,q)=>{e+=len[q]/all*n;const m=Math.round(e)-j;for(let k=0;k<m&&j<n;k++,j++){let u=len[q]*(m>1?k/(m-1):.5),i=0;for(;i<s.length-2;i++){const d=Math.hypot(s[i+1][0]-s[i][0],s[i+1][1]-s[i][1]);if(u<=d)break;u-=d}const a=s[i],b=s[i+1],d=Math.hypot(b[0]-a[0],b[1]-a[1])||1,t=cl(u/d,0,1);o[j*2]=a[0]+(b[0]-a[0])*t;o[j*2+1]=a[1]+(b[1]-a[1])*t}})
 for(;j<n;j++){o[j*2]=o[0];o[j*2+1]=o[1]}return o}
/** a name of SHAPES, or a number; everything between -1 and 1 */
export function written(what,n){if(SHAPES[what])return dots(SHAPES[what],n);const t=String(what),L=[],w=(t.length-1)*1.36+1;[...t].forEach((c,i)=>{for(const s of DIGIT[c]||[])L.push(s.map(([x,y])=>[(x+(i-(t.length-1)/2)*1.36)*2/w,y*2/w]))});return dots(L,n)}
const VS=VCOM+`
uniform vec4 uS0[${SLOTS}],uS1[${SLOTS}],uS2[${SLOTS}],uS3[${SLOTS}],uS4[${SLOTS}],uS5[${SLOTS}];/* burst and age; kind, width, seed, life; colour, light; second colour, tail; from where it rose, how long; a row: seconds from end to end, lean, way, how many; all others: drag, sink, which way is right as one looks at it */
uniform float uPx,uAsp;uniform vec3 uDrift;uniform float uFall;
in vec2 position;in vec4 aD,aI;out vec4 vK;out vec2 vQ;/*MIRROR*/
float hh(float n){return fract(sin(n*12.9898)*43758.5453);}
vec3 hue(float h){vec3 c=sat(abs(fract(h+vec3(0.,.6667,.3333))*6.-3.)-1.);return c*1.12-.10;}
vec3 A,H,R1,R2;float R,kd,vt,sd;int K;vec4 F;
vec3 ball(float j,float n,float turn){float g=2.39996*j+turn,y=1.-2.*(j+.5)/n,q=sqrt(max(1.-y*y,0.));return vec3(cos(g)*q,y,sin(g)*q);}
vec3 dirn(float k,vec4 d){
 if(K==4){float c=.62;if(k<c){float a=6.2831853*k/c;return cos(a)*R1+sin(a)*R2;}return d.xyz*.40;}
 if(K==3){/* a palm has few leaves, and thick ones */float n=floor(k*NS.+.5),a=2.39996*n,y=.94-1.22*n/22.,q=sqrt(max(1.-y*y,0.));return normalize(vec3(cos(a)*q,y,sin(a)*q))*(.86+.22*d.w);}
 if(K==0)/* one in the heart of the other */return d.xyz*(k>.70?.46:1.)*(.965+.07*d.w);
 if(K==12){/* it bursts on the water: half a ball */vec3 v=d.xyz;v.y=abs(v.y)*1.05+.02;return v*(k>.76?.55:1.)*(.94+.12*d.w);}
 return d.xyz*(.95+.10*d.w);
}
vec3 fly(float t,vec3 v,float k){float e=1.-exp(-k*t);return v*e+(uDrift-vec3(0.,vt,0.))*(t-e/k);}
/* a row: which of them, when it starts, which way it leans */
float turnOf(float j){float p=(j+.5)/F.w,s=mod(F.z,10.);return F.z>=10.?abs(p-.5)*2.*abs(F.x):F.x>=0.?p*F.x:(1.-p)*-F.x;}
vec3 star(float t){
 if(K==7)return H+vec3(F.z,0.,F.w)*aI.z*R*(1.-exp(-kd*t))+vec3(0.,aI.w*R*(1.-exp(-kd*t))-vt*max(t-.6,0.)*.5,0.);
 if(K==5){/* one shell full of small ones: they are thrown out dark and open a moment later */float c=floor(aI.y*12.);vec3 P=H+fly(t,ball(c,12.,0.)*(.70+.36*hh(c+sd))*R,kd);float b=t-1.02-.34*hh(c*3.1+sd);if(b<=0.)return P;return P+ball(fract(aI.y*12.)*NS./12.,NS./12.,c)*R*.30*(1.-exp(-3.4*b));}
 if(K==11){float c=floor(aI.y*30.),m=fract(aI.y*30.);vec3 D=ball(c,30.,0.),P=H+fly(t,D*R*.86,kd);float b=t-.80;if(b<=0.)return P;vec3 X=normalize(cross(D,vec3(.3,1.,.2))),Y=cross(D,X);float a=1.5707963*floor(m*4.)+.6*hh(c);return P+(X*cos(a)+Y*sin(a))*R*.42*(1.-exp(-2.6*b));}
 if(K==8){float j=floor(aI.y*NS.+.5),p=(j+.5)/F.w,s=mod(F.z,10.),a=(s<.5?(p-.5)*2.:s<1.5?(mod(j,2.)<.5?1.:-1.):1.)*F.y,q=max(t,0.);vec2 e=normalize(H.xz-A.xz);return mix(A,H,p)+(vec3(e.x,0.,e.y)*sin(a)+vec3(0.,cos(a),0.))*R*(.93+.14*aD.w)*(1.-exp(-1.05*q))/.86-vec3(0.,2.9*q*q,0.);}
 if(K==9){float f=fract(uFall*F.x+aI.y*37.13+aD.w);vec3 b=mix(A,H,aI.y)+uDrift*f*.6;if(R>60.){float e=2.*aI.y-1.;return b+vec3(0.,(hh(aI.y*51.+floor(uFall*F.x+aI.y*37.13+aD.w))-.5)*.42*R-e*e*.20*R-R*(.42*f+.58*f*f),0.)+normalize(H-A)*R*.26*(f-.5)+vec3(aD.x,0.,aD.z)*40.;}return b-vec3(0.,R*(.30*f+.70*f*f),0.)+vec3(aD.x,0.,aD.z)*(.35+1.1*f);}
 if(K==14){/* a hive of small rockets; t: how far this one has come, 0 to 1 */float n=floor(uFall/(.95+.5*aD.w)+aI.y*61.7),f=t,h=hh(n*3.7+aI.y*91.+sd);vec3 e=normalize(vec3(H.x-A.x,0.,H.z-A.z));float a=(hh(n+aI.y*17.)-.5)*1.5,b=(hh(n*1.7+aI.y*29.)-.5)*1.1;vec3 D=normalize(e*a+vec3(-e.z,0.,e.x)*b+vec3(0.,1.,0.));return mix(A,H,h)+D*R*(.55+.75*aD.w)*(1.-pow(1.-f,1.8))+vec3(sin(f*26.+h*40.),.4*sin(f*31.+h*17.),cos(f*23.+h*31.))*3.2*f*f;}
 return H+fly(t,dirn(aI.y,aD)*R,kd);
}
void none(){gl_Position=vec4(2.,2.,2.,1.);vK=vec4(0.);vQ=vec2(0.);vW=vec3(0.);vZ=1.;}
void main(){
 int s=int(aI.x+.5);vec4 S0=uS0[s],S1=uS1[s],S2=uS2[s],S3=uS3[s],S4=uS4[s];F=uS5[s];K=int(S1.x+.5);H=S0.xyz;A=S4.xyz;R=S1.y;sd=S1.z;kd=F.x;vt=F.y;float t=S0.w,life=S1.w,u=position.x,k=aI.y,n0=floor(k*NS.+.5);
 if(life<=0.){none();return;}bool low=K==8||K==9||K==14;
 {float a=sd*6.28,b=.35+.9*hh(sd*7.);vec3 n=normalize(vec3(cos(a)*sin(b),cos(b),sin(a)*sin(b)));R1=normalize(cross(n,vec3(.31,.2,.93)));R2=cross(n,R1);}
 vec3 p,q;vec3 col=S2.rgb;float gain=0.,wide=.34,tail=S3.w;
 if(t<0.){if(low||K==12){none();return;}
  /* it climbs, and draws a thread of sparks behind it */
  if(n0>3.5||-t>S4.w){none();return;}
  float n=n0,a=S4.w+t,L=min(a,(.45+.05*S4.w)+.22*n),b=max(a-u*L,0.),h=1.-pow(1.-b/S4.w,1.75),h2=1.-pow(1.-max(b-.03,0.)/S4.w,1.75);
  vec3 w=vec3(sin(b*7.+sd*40.),0.,cos(b*6.+sd*20.))*(.35+.5*n)*(1.-h)*(.4+n)+vec3(hh(n+u*9.)-.5,0.,hh(n+u*5.+2.)-.5)*u*1.6*step(.5,n);
  p=mix(A,H,h)+w;q=mix(A,H,h2)+w;gain=(n<.5?1.35:.5)*pow(1.-u,1.6)*(.55+.45*hh(floor(uFall*30.)+n+u*3.))*smoothstep(-.02,-.22,t);col=vec3(1.,.50,.12);wide=.42;
 }else{
  if(K==3&&n0>21.5||K==8&&n0>F.w-.5||K==13&&n0>45.5){none();return;}
  if(K==8){t-=turnOf(n0);life-=abs(F.x);if(t<0.){none();return;}}
  float tt=max(t-u*tail,0.);
  if(K==9){p=star(t);q=p+vec3(0.,1.,0.);if(R>60.){float f=fract(uFall*F.x+k*37.13+aD.w);vec3 v=normalize(vec3(0.,-R*(.42+1.16*f),0.)+normalize(H-A)*R*.26);q=p-v;p-=v*u*(16.+52.*f);}else p.y+=min(u*(2.6+.30*R),mix(A.y,H.y,k)-p.y);}
  else if(K==14){float f=fract(uFall/(.95+.5*aD.w)+k*61.7),g=max(f-u*.17,0.);p=star(g);q=star(max(g-.01,0.));if(g<.001)q=p-vec3(0.,1.,0.);}
  else{p=star(tt);q=star(max(tt-.02,0.));if(tt<.001)q=p-aD.xyz;}
  /* how it burns: white for the first instant, then its colour, at last the second colour, and out, each in its own time */
  float e=life*(.80+.20*aD.w),x=t/e;if(x>=1.){none();return;}
  float out_=1.-smoothstep(.62,1.,x),turn=smoothstep(.34,.52,x+.05*aD.w),hot=exp(-t*8.);
  col=mix(S2.rgb,S3.rgb,turn);gain=S2.w*out_;float along=pow(1.-u,K==2?1.15:K==1||K==3||K==8?1.5:2.2);
  if(K==1){/* the head has a colour, the tail is charcoal */col=mix(vec3(1.,.44,.10)*.62,col,smoothstep(.34,.0,u));if(S2.g>.8&&S2.r>.9)col=S2.rgb*mix(.55,1.,smoothstep(.5,0.,u));}
  if(K==2){float tw=hh(floor(uFall*17.+aD.w*9.)+k*77.+floor(u*5.));col=mix(S2.rgb,mix(vec3(1.,.80,.42),vec3(1.,.97,.95),step(.8,S2.g)),smoothstep(.12,0.,u));gain*=(.30+.95*tw*tw)*mix(1.,.72,x);wide=.40;hot=.10;}
  if(K==3){wide=1.15;gain*=1.25*(.7+.5*hh(floor(uFall*22.)+k*31.+floor(u*4.)));}
  if(K==4&&k>=.62)col=S3.rgb;
  if((K==0&&k>.70)||(K==12&&k>.76))col=mix(S3.rgb,S2.rgb,turn);
  if(K==5){float c=floor(k*12.),b=t-1.02-.34*hh(c*3.1+sd);if(b<=0.){if(fract(k*12.)>.12){none();return;}col=vec3(1.,.5,.15);gain*=.10;}else{float h=hh(c*1.7+sd*3.);col=h<.2?vec3(1.,-.10,-.08):h<.4?vec3(-.10,1.,-.05):h<.58?vec3(-.05,.05,1.):h<.76?vec3(1.,.62,-.08):vec3(.55,-.10,1.);gain*=(1.-smoothstep(.75,1.75,b))*(1.+2.*exp(-b*9.));}}
  if(K==6){/* stars that wink */float f=uFall*(7.+5.*aD.w)+aD.w*50.;gain*=mix(1.,step(.58,hh(floor(f)+k*91.))*2.3,smoothstep(.35,.9,t));}
  if(K==11)gain*=t<.80?step(fract(k*30.)*4.,1.)*.8:1.;
  if(K==7){wide=.95;gain*=1.9*(.88+.25*hh(floor(uFall*14.)+k*61.));}
  if(K==9){float f=fract(uFall*F.x+k*37.13+aD.w);gain=S2.w*(1.-smoothstep(.66,1.,f))*smoothstep(0.,1.6,t-abs(k-.5)*2.4)*(1.-smoothstep(life-2.6,life-.3,t))*(.40+.8*hh(floor(uFall*24.)+k*91.));along=1.-.75*u;wide=.55;col=F.z>.5?mix(hue(.92*k),vec3(1.,.92,.85),.12):mix(S2.rgb,S3.rgb,step(.6,aD.w));if(R>60.)col=mix(col,vec3(.8,.92,1.),smoothstep(.10,0.,u)*.7);hot=0.;}
  if(K==14){float w=.95+.5*aD.w,f=fract(uFall/w+k*61.7),n=floor(uFall/w+k*61.7),end=smoothstep(.90,.93,f)*(1.-smoothstep(.96,1.,f));gain=2.1*S2.w*smoothstep(0.,1.4,t)*(1.-smoothstep(life-1.6,life,t))*(.55+.6*hh(floor(uFall*30.)+k*13.))*(1.-f*.35)*(1.+3.*end*(1.-u));col=mix(hh(n+k*5.)<.24?S3.rgb:S2.rgb,vec3(1.,.95,.85),end);wide=.6+.35*end;along=pow(1.-u,1.15);hot=0.;}
  if(K==8){gain*=1.5*smoothstep(0.,.08,t);wide=.85;col=mix(S3.rgb*.7,col,smoothstep(.30,.0,u));hot=.12;}
  if(K==13){gain*=2.4;wide=.6;hot=1.;}
  col=mix(col,vec3(1.,.90,.74),clamp(hot,0.,1.)*(1.-u));gain*=along*(low?1.:1.+1.4*exp(-t*7.))*(.86+.28*hh(floor(uFall*26.)+k*83.));
 }
 #ifdef MIRROR
 /* where the eye finds it again on the water: the ray to its picture below, cut off at the surface. The waves pull it long and tear it */
 if(p.y>150.||p.y<.2||K==9){none();return;}{float m=1.-smoothstep(60.,150.,p.y),y=p.y;vec3 E=cameraPosition;vec3 a=vec3(p.x,-y,p.z),b=vec3(q.x,-q.y,q.z);p=E+(a-E)*((E.y-.6)/(E.y+y));q=E+(b-E)*((E.y-.6)/(E.y+max(q.y,.1)));vec2 e=normalize(p.xz-E.xz);float j=hh(k*71.+floor(uFall*6.)*.37)-.5;p.xz+=e*j*(3.+.30*y)+vec2(-e.y,e.x)*sin(uFall*2.6+k*90.+y*.2)*(.5+.03*y);q.xz+=e*j*(3.+.30*y);gain*=.42*m;wide*=1.3;}
 #endif
 vec4 c=projectionMatrix*viewMatrix*vec4(p,1.),d=projectionMatrix*viewMatrix*vec4(q,1.);if(c.w<1.||d.w<1.){none();return;}
 vec2 v=(c.xy/c.w-d.xy/d.w)*vec2(uAsp,1.);float l=length(v);v=l>1e-6?v/l:vec2(0.,1.);
 float real=wide*projectionMatrix[1][1]/c.w,w=max(real,uPx);gain*=mix(1.,min(1.,real/w),.55);
 vec2 o=vec2(-v.y,v.x)*position.y*w+v*w*(u<.01?1.:u>.99?-1.:0.);
 c.xy+=o/vec2(uAsp,1.)*c.w;gl_Position=c;vW=p;vZ=c.w;vK=vec4(col*gain,1.);vQ=vec2(position.y,0.);
}`
const FS=FCOM+`in vec4 vK;in vec2 vQ;uniform float uGain;void main(){float a=exp(-vQ.x*vQ.x*2.6);
 /* the air between: it takes light away and adds none */vec3 f=fogC(vec3(1.),vW)-fogC(vec3(0.),vW);oC=vec4(vK.rgb*a*uGain*clamp(dot(f,vec3(.333))*1.15,0.,1.),0.);}`
// the first flash, and the air round a shell that glows with it
const GV=VCOM+`uniform vec4 uS0[${SLOTS}],uS1[${SLOTS}],uS4[${SLOTS}];uniform vec3 uGl[${SLOTS}];uniform vec4 uS5[${SLOTS}];in vec2 position;in float aI;flat out vec3 vC;flat out vec2 vT;flat out vec4 vF;out vec2 vQ;void main(){int s=int(aI+.5);vec4 P=uS0[s],Q=uS1[s];vec3 g=uGl[s];vQ=position;vC=g;vT=vec2(P.w,Q.z);vF=vec4(0.);bool low=Q.x>7.5&&Q.x<9.5||Q.x>13.5;if(P.w<0.||dot(g,vec3(1.))<.002||low&&P.y>200.){gl_Position=vec4(2.,2.,2.,1.);vW=vec3(0.);vZ=1.;return;}vec3 F=normalize(cameraPosition-P.xyz),X=normalize(vec3(F.z,0.,-F.x)),Y=cross(F,X);if(Q.x>8.5&&Q.x<9.5){/* a curtain along the line it hangs from */vec3 A=uS4[s].xyz;float f=position.x*.5+.5;vF=vec4(1.,length(P.xz-A.xz),Q.y*1.12,uS5[s].z);vQ=vec2(f,.5-.5*position.y);place(mix(A,P.xyz,f)-vec3(0.,vF.z*vQ.y,0.));return;}
 if(low){vec3 A=uS4[s].xyz,c=(A+P.xyz)*.5;float w=length((P.xyz-A).xz)*.62+40.;c.y=Q.x<9.?Q.y*.30:Q.x<10.?P.y*.4:Q.y*.35;vT.x=9.;place(c+X*position.x*w+vec3(0.,1.,0.)*position.y*(Q.x<10.&&Q.x>8.5?46.:Q.y*.85));return;}float r=Q.x>12.5?150.:Q.y*1.7;place(P.xyz+(X*position.x+Y*position.y)*r-vec3(0.,.04*r*P.w,0.));}`
const GFs=FCOM+`flat in vec3 vC;flat in vec2 vT;flat in vec4 vF;in vec2 vQ;uniform float uFall;
vec3 hue(float h){vec3 c=sat(abs(fract(h+vec3(0.,.6667,.3333))*6.-3.)-1.);return c*1.12-.10;}
void main(){if(vF.x>.5){/* sparks by the thousand, seen as one: threads that fall side by side */float x=vQ.x*vF.y,y=vQ.y*vF.z+vT.x*0.;float S=y-uFall*13.;float a=vns(vec2(x*.85,S*.085+floor(x*.42)*3.7)),b=vns(vec2(x*2.1+7.,S*.21+floor(x*1.05)*5.3)),hang=vns(vec2(x*.16,uFall*.23)),L=1.-smoothstep(.45+.5*hang,.62+.5*hang,vQ.y);float k=(.30+1.5*a*a+1.1*b*b*b)*L*(1.-.45*vQ.y)+2.2*exp(-y*1.1)*(.6+.6*b);
  k*=smoothstep(0.,1.8,vT.x-abs(vQ.x-.5)*2.4);vec3 c=vF.w>.5?mix(hue(.92*vQ.x),vec3(1.,.92,.85),.12)*max(vC.r,vC.b):vC;oC=vec4(max(c,vec3(0.))*k*.42,0.);return;}
 float r=length(vQ);if(r>1.)discard;float e=1.-r;/* thin smoke: where there is some, it shines more */float n=.62+.76*vns(vQ*3.1+vT.x*.13+vT.y*70.);oC=vec4(vC*(e*e*.020*n+exp(-r*r*900.)*7.*exp(-vT.x*11.)+exp(-r*r*60.)*.5*exp(-vT.x*7.)),0.);}`
// what stays: smoke, dark until the next one bursts beside it
const SV=VCOM+`uniform vec4 uFwP[3],uFwC[3];uniform float uNow;uniform vec3 uDrift;in vec2 position;in vec4 aP,aQ;out vec2 vQ;flat out vec4 vC;flat out float vS;void main(){float t=uNow-aP.w,life=aQ.y;vQ=position;vS=aQ.z;if(t<0.||t>life){gl_Position=vec4(2.,2.,2.,1.);vW=vec3(0.);vZ=1.;vC=vec4(0.);return;}
 vec3 p=aP.xyz+uDrift*t+vec3(0.,1.1*sqrt(t)-.35*t,0.);float r=aQ.x*(.55+.62*sqrt(t/3.));vec3 F=normalize(cameraPosition-p),X=normalize(vec3(F.z,0.,-F.x)),Y=cross(F,X);float c=cos(aQ.z*9.+t*.03),s=sin(aQ.z*9.+t*.03);vec2 q=position*r;
 vec3 l=vec3(.0055,.0060,.0085);for(int i=0;i<3;i++){vec3 d=uFwP[i].xyz-p;float m=dot(d,d);l+=uFwC[i].rgb*(.080*3.6e4/(m+3.6e4));}
 vC=vec4(l,aQ.w*smoothstep(0.,1.2,t)*pow(1.-t/life,1.4));place(p+X*(c*q.x-s*q.y)+Y*(s*q.x+c*q.y)*.82);}`
const SF=FCOM+`in vec2 vQ;flat in vec4 vC;flat in float vS;void main(){float r=length(vQ);if(r>1.)discard;vec2 q=vQ*1.15+vS*31.;float n=vns(q*1.3)*.5+vns(q*2.9+3.)*.32+vns(q*6.1+7.)*.18;float a=vC.a*smoothstep(1.,.25,r+(.5-n)*.9)*smoothstep(.22,.72,n);if(a<.003)discard;vec3 f0=fogC(vec3(0.),vW),f1=fogC(vec3(1.),vW);vec3 c=mix(f0,f1,vC.rgb*(.55+.9*n));oC=vec4(c*a,a);}`
const V4=n=>Array.from({length:n},()=>new T.Vector4(0,-9e3,0,0))
export class Fireworks{
 kinds=KINDS
 /** sh: the uniforms everything shares; o.n: sparks in one shell */
 constructor(sh,o={}){
  const NS=this.NS=o.n||160,SEG=6,g=this.g=new T.Group();this.sh=sh;this.now=0;this.S=Array.from({length:SLOTS},()=>null);this.ears=[];this.pi=0;this.lights=[null,null,null];this.last=0;this.pts={}
  const U=this.U=Object.assign({},sh,{uS0:{value:V4(SLOTS)},uS1:{value:V4(SLOTS)},uS2:{value:V4(SLOTS)},uS3:{value:V4(SLOTS)},uS4:{value:V4(SLOTS)},uS5:{value:V4(SLOTS)},uGl:{value:Array.from({length:SLOTS},()=>new T.Vector3())},uPx:{value:.002},uAsp:{value:2},uDrift:{value:new T.Vector3()},uFall:{value:0},uNow:{value:0},uGain:{value:1.15}});for(const v of U.uS1.value)v.set(0,0,0,0)
  const add={transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,glslVersion:T.GLSL3,uniforms:U},all=b=>{b.boundingSphere=new T.Sphere(new T.Vector3(),1e5);return b}
  {const b=all(new T.InstancedBufferGeometry()),P=[],I=[];for(let i=0;i<=SEG;i++)P.push(i/SEG,-1,i/SEG,1);for(let i=0;i<SEG;i++){const a=i*2;I.push(a,a+1,a+2,a+1,a+3,a+2)}b.setAttribute('position',new T.BufferAttribute(new Float32Array(P),2));b.setIndex(I)
   const N=SLOTS*NS,D=new Float32Array(N*4),Q=new Float32Array(N*4);let sd=7;const rnd=()=>{sd=(sd*16807)%2147483647;return sd/2147483647},mix=n=>{const a=Array.from({length:n},(_,i)=>i);for(let i=n-1;i>0;i--){const j=rnd()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a}
   /* the sparks of one shell in no order: any part of them is spread over the whole ball */
   for(let s=0;s<SLOTS;s++){const R=mix(NS);for(let i=0;i<NS;i++){const j=(s*NS+i)*4,y=1-2*(i+.5)/NS,q=Math.sqrt(1-y*y),a=2.39996323*i+s,x=Math.cos(a)*q+(rnd()-.5)*.09,z=Math.sin(a)*q+(rnd()-.5)*.09,h=y+(rnd()-.5)*.09,l=Math.hypot(x,h,z);D.set([x/l,h/l,z/l,rnd()],j);Q.set([s,R[i]/NS,0,0],j)}}
   // The sky and water share the same draw list. Keep each shell's
   // deterministic directions and random ranks, even across a seek.
   this.directions=D;this.ids=Q
   this.active=new Uint16Array(SLOTS)
   for(const key of ['aD','aI']){
    const attr=new T.InstancedBufferAttribute(new Float32Array(N*4),4)
    attr.setUsage(T.DynamicDrawUsage)
    b.setAttribute(key,attr)
   }
   b.instanceCount=0
   const m=this.stars=new T.Mesh(b,new T.RawShaderMaterial({...add,side:T.DoubleSide,vertexShader:VS.replace(/NS\./g,NS+'.'),fragmentShader:FS}));m.renderOrder=62;g.add(m)}
  {const m=this.wet=new T.Mesh(this.stars.geometry,new T.RawShaderMaterial({...add,side:T.DoubleSide,vertexShader:VS.replace(/NS\./g,NS+'.').replace('/*MIRROR*/','\n#define MIRROR'),fragmentShader:FS.replace('void main(){float a=','/* the ripples let only pieces of it through */void main(){float a=smoothstep(.34,.66,vns(vec2(dot(vW.xz,vec2(.8,.6))*.16+uTime*.5,dot(vW.xz,vec2(-.6,.8))*.16-uTime*.3)))*')}));m.renderOrder=59;g.add(m)}
  const card=new T.BufferAttribute(new Float32Array([-1,-1,1,-1,-1,1,1,1]),2)
  {const b=all(new T.InstancedBufferGeometry());b.setAttribute('position',card);b.setIndex([0,1,2,1,3,2]);b.setAttribute('aI',new T.InstancedBufferAttribute(Float32Array.from({length:SLOTS},(_,i)=>i),1));b.instanceCount=SLOTS;const m=this.glow=new T.Mesh(b,new T.RawShaderMaterial({...add,side:T.DoubleSide,vertexShader:GV,fragmentShader:GFs}));m.renderOrder=61;g.add(m)}
  {const b=all(new T.InstancedBufferGeometry()),P=this.pp=new T.InstancedBufferAttribute(new Float32Array(PUFFS*4).fill(-1e6),4),Q=this.pq=new T.InstancedBufferAttribute(new Float32Array(PUFFS*4),4);P.setUsage(T.DynamicDrawUsage);Q.setUsage(T.DynamicDrawUsage);b.setAttribute('position',card);b.setIndex([0,1,2,1,3,2]);b.setAttribute('aP',P);b.setAttribute('aQ',Q);b.instanceCount=PUFFS
   const m=this.smoke=new T.Mesh(b,new T.RawShaderMaterial({...add,blendDst:T.OneMinusSrcAlphaFactor,side:T.DoubleSide,vertexShader:SV,fragmentShader:SF}));m.renderOrder=60;g.add(m)}
  this.masts=null;
  for(const m of g.children){m.frustumCulled=false;m.matrixAutoUpdate=false}g.matrixAutoUpdate=false;g.visible=false}
 /** what the waterfalls hang from: cranes on the breakwater and the quay, a steel rope between their booms. L: [[x,y,z],[x,y,z]] from end to end, bays: how many spans */
 hang(L){if(this.masts){this.masts.removeFromParent();this.masts.geometry.dispose();this.masts.material.dispose()}const P=[],N=[],C=[],I=[],box=(a,b,r0,r1,c)=>{const A=new T.Vector3(...a),B=new T.Vector3(...b),d=B.clone().sub(A).normalize(),x=new T.Vector3(d.z,0,-d.x);if(x.lengthSq()<1e-4)x.set(1,0,0);x.normalize();const y=d.clone().cross(x);for(let j=0;j<4;j++){const o=P.length/3,q=j*Math.PI/2+.785,e=q+Math.PI/2,n=x.clone().multiplyScalar(Math.cos(q+.785)).addScaledVector(y,Math.sin(q+.785));for(const[p,r]of[[A,r0],[B,r1]])for(const w of[q,e]){const v=p.clone().addScaledVector(x,Math.cos(w)*r*1.414).addScaledVector(y,Math.sin(w)*r*1.414);P.push(v.x,v.y,v.z);N.push(n.x,n.y,n.z);C.push(...c)}I.push(o,o+1,o+2,o+1,o+3,o+2)}};
  const steel=[.30,.11,.02,0],rope=[.10,.10,.11,0],lamp=[1.,.03,.01,1];
  for(const[a,b,n]of L){const at=f=>[a[0]+(b[0]-a[0])*f,a[1],a[2]+(b[2]-a[2])*f],h=a[1];for(let i=0;i<=n;i++){const p=at(i/n);box([p[0],1,p[2]],[p[0],h+3,p[2]],.75,.5,steel);box([p[0],h+3,p[2]],[p[0],h+4.6,p[2]],.7,.7,lamp);if(i<n){const q=at((i+1)/n);box([p[0],h,p[2]],[q[0],h,q[2]],.16,.16,rope)}}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('tint',new T.Float32BufferAttribute(C,4));g.setIndex(I);
  const m=this.masts=new T.Mesh(g,new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:this.sh,side:T.DoubleSide,vertexShader:VCOM+`in vec3 position,normal;in vec4 tint;out vec3 n;out vec4 c;void main(){n=normal;c=tint;place(position);}`,fragmentShader:FCOM+`in vec3 n;in vec4 c;void main(){vec3 N=normalize(n);if(dot(N,cameraPosition-vW)<0.)N=-N;vec3 l=c.rgb*(shI(N)+.012);oC=vec4(fogC(mix(l,c.rgb*2.6,c.a),vW),-1./vZ);}`}));m.frustumCulled=false;m.matrixAutoUpdate=false;return m}
 /** one shell. from: where it is lit, at: where it opens (a row, a fall: from here to there), kind, a, b: colours, r: how wide it opens, late: how long ago it should have gone, climb: how long it rises, face: which way is right for whoever looks */
 fire(o){const K=KINDS[o.kind];let i=this.S.findIndex(s=>!s);if(i<0||!K)return null;const s={...o,K,i,t0:this.now-(o.late||0),climb:o.climb??(K.low?0:2.0),r:o.r||110,a:SALT[o.a]||o.a||SALT.gold,b:SALT[o.b]||o.b||SALT[o.a]||o.a||SALT.gold,seed:o.seed??Math.random(),gain:o.gain??1,life:o.life??K.life,burst:false,up:false};this.S[i]=s;
  const U=this.U,d=o.face||[1,0];U.uS0.value[i].set(o.at[0],o.at[1],o.at[2],-9);U.uS1.value[i].set(K.k,s.r,s.seed,s.life);U.uS2.value[i].set(...s.a,s.gain);U.uS3.value[i].set(...s.b,(K.k===9&&s.r>60?.8:K.tail)*(o.tail||1));U.uS4.value[i].set(...o.from,s.climb)
  if(K.k===8)U.uS5.value[i].set(o.sweep||0,o.lean??.35,(o.way||0)+(o.mid?10:0),Math.min(o.count||22,this.NS));else if(K.k===9)U.uS5.value[i].set(o.rate||.62,0,o.rainbow?1:0,0);else U.uS5.value[i].set(K.drag,K.sink,...d)
  if(K.k===7){
   const n=this.NS,P=this.pts[o.what]||(this.pts[o.what]=written(o.what,n)),Q=this.ids
   for(let j=0;j<n;j++){Q[(i*n+j)*4+2]=P[j*2];Q[(i*n+j)*4+3]=P[j*2+1]}
   this.repack=true
  }
  return s}
 // Skip exactly the inactive instances that the vertex shader would
 // discard. A rising shell uses four trails. A palm, row or salute uses
 // fewer sparks than a full burst. Only rewrite the buffer when this
 // set changes, in the original order for additive blending.
 pack(){
  const n=this.NS,slots=this.active
  let changed=this.repack
  for(let i=0;i<SLOTS;i++){
   const s=this.S[i]
   let count=0
   if(s){
    const k=s.K.k
    count=this.U.uS0.value[i].w<0?(s.K.low||k===12?0:4):
     k===3?22:k===8?this.U.uS5.value[i].w:k===13?46:n
    count=Math.min(n,Math.floor(count+.5))
   }
   if(count!==slots[i]){slots[i]=count;changed=true}
  }
  if(!changed)return
  const g=this.stars.geometry,{aI,aD}=g.attributes,Q=this.ids,D=this.directions
  let p=0
  for(let i=0;i<SLOTS;i++)if(slots[i]){
   const limit=slots[i],end=(i+1)*n*4
   for(let j=i*n*4;j<end;j+=4){
    if(limit<n&&Math.round(Q[j+1]*n)>=limit)continue
    for(let k=0;k<4;k++,p++){aI.array[p]=Q[j+k];aD.array[p]=D[j+k]}
   }
  }
  g.instanceCount=p/4
  if(p)for(const attr of [aI,aD]){
   attr.clearUpdateRanges()
   attr.addUpdateRange(0,p)
   attr.needsUpdate=true
  }
  this.repack=false
 }
 /** how much light it throws at this moment: its colour, and how strong */
 shine(s,t,o){const K=s.K,q=t-(K.late||0);o[0]=o[1]=o[2]=o[3]=0;if(t<0)return o;let e=q<0?.05:sm(0,.05,q)*Math.exp(-Math.pow(q/K.fade,1.6));if(K.steady)e=sm(0,1.5,t)*(1-sm(s.life-2.4,s.life-.2,t))*(.85+.15*Math.sin(this.now*23)*Math.sin(this.now*7.3));const f=K.low?0:(K.k===13?2.2:.9)*Math.exp(-t*(K.k===13?9:13)),m=sm(.34,.55,t/s.life),k=e*K.lum*s.gain*(K.low?1:Math.pow(s.r/125,s.big?1.35:1.15));for(let j=0;j<3;j++)o[j]=(s.a[j]+(s.b[j]-s.a[j])*m)*k+[1,.9,.76][j]*f;if(s.rainbow){o[0]=o[1]=o[2]=k*.6}o[3]=Math.max(0,o[0])*.3+Math.max(0,o[1])*.55+Math.max(0,o[2])*.35+.25*Math.max(o[0],o[1],o[2]);return o}
 puff(x,y,z,size,life,a){const i=this.pi++%PUFFS;this.pp.array.set([x,y,z,this.now],i*4);this.pq.array.set([size,life,Math.random(),a],i*4);this.pp.needsUpdate=this.pq.needsUpdate=true}
 step(dt,cam,h){
  this.now+=dt;const U=this.U,sh=this.sh,W=sh.uWind.value;U.uNow.value=this.now;U.uFall.value=this.now%600;U.uPx.value=2/Math.max(200,h||700)*Math.max(1.05,(h||700)/400);U.uAsp.value=cam.aspect
  U.uDrift.value.set(W.x*(1.4+W.z*5),0,W.y*(1.4+W.z*5))
  const c=this.c_||(this.c_=[0,0,0,0]);let any=false;const best=[]
  for(let i=0;i<SLOTS;i++){const s=this.S[i],g=U.uGl.value[i];if(!s){U.uS1.value[i].w=0;g.set(0,0,0);continue}
   const t=this.now-s.t0-s.climb,K=s.K;any=true;U.uS0.value[i].w=t;U.uS1.value[i].w=s.life
   if(!s.up&&t>-s.climb){s.up=true;this.tell(K.k===9?'fall':K.k===8?'row':K.k===14?'bees':K.k===12?'dome':'lift',s,s.from)}
   if(!s.burst&&t>=0){s.burst=true;if(!K.low)this.tell('burst',s,s.at);if(!K.low&&K.k!==12){const n=s.small?1:s.r>150?3:2;for(let q=0;q<n;q++){const a=q*2.1+s.seed*6;this.puff(s.at[0]+Math.cos(a)*s.r*.30,s.at[1]+(q-1)*s.r*.16,s.at[2]+Math.sin(a)*s.r*.30,s.r*.55,15+7*Math.random(),.44)}}else if(K.k!==9)for(let q=0;q<2;q++){const f=.25+.5*q;this.puff(s.from[0]+(s.at[0]-s.from[0])*f,22,s.from[2]+(s.at[2]-s.from[2])*f,46,13,.36)}}
   if((K.k===5&&t>1.15||K.k===6&&t>.5||K.k===11&&t>.8)&&!s.crack){s.crack=true;this.tell('crackle',s,s.at)}
   if(t>s.life){this.S[i]=null;U.uS1.value[i].w=0;g.set(0,0,0);continue}
   this.shine(s,t,c);g.set(Math.max(0,c[0]),Math.max(0,c[1]),Math.max(0,c[2]));if(c[3]>.004)best.push({s,k:c[3]*(this.lights.includes(s)?1.5:1),c:[c[0],c[1],c[2]],t})}
  this.pack()
  if(any)this.last=this.now+22;this.g.visible=any||this.now<this.last
  // the three that shine most are lamps for the whole world; the first two throw shadows, and keep their place while they do
  best.sort((a,b)=>b.k-a.k);const top=best.slice(0,3),P=sh.uFwP.value,C=sh.uFwC.value,out=[null,null,null];for(const b of top){const i=this.lights.indexOf(b.s);if(i>=0)out[i]=b}for(const b of top)if(!out.includes(b)){const i=out.indexOf(null);out[i]=b}
  /* what the others give goes to these three, or a sky full of gold would be no brighter than one flower */let rest=0,mine=0;best.forEach((b,i)=>{i<3?mine+=b.k:rest+=b.k});const more=mine>0?1+Math.min(1.1,rest/mine*.62):1
  let sum=0;for(let i=0;i<3;i++){const b=out[i];this.lights[i]=b?b.s:null;if(!b){C[i].set(0,0,0,0);continue}const s=b.s,K=s.K,q=K.low?.5:1-Math.exp(-K.drag*b.t),p=K.low?[(s.from[0]+s.at[0])/2,s.at[1]+(K.k===8?s.r*.5:K.k===14?s.r*.4:-Math.min(s.r,s.at[1])*.4),(s.from[2]+s.at[2])/2]:s.at;P[i].set(p[0],p[1]-K.sink*Math.max(0,b.t-1/K.drag)*(K.low?0:1),p[2],Math.max(4,(K.low?90:s.r)*q));C[i].set(Math.max(0,b.c[0])*more,Math.max(0,b.c[1])*more,Math.max(0,b.c[2])*more,q);sum+=b.k*more}
  /* a sky full of gold is brighter than one flower, but nobody's eyes are blinded by it */{const e=1.15/(1+sum/5.5);for(const c of C){c.x*=e;c.y*=e;c.z*=e}sum*=e}
  sh.uFwK.value=any?1:0;this.sum=sum;return any}
 tell(what,s,at){for(const f of this.ears)f(what,s,at)}
 clear(){this.S.fill(null);this.active.fill(0);this.stars.geometry.instanceCount=0;this.lights.fill(null);for(const v of this.U.uS1.value)v.w=0;for(const v of this.sh.uFwC.value)v.set(0,0,0,0);this.sh.uFwK.value=0;this.pp.array.fill(-1e6);this.pp.needsUpdate=true;this.g.visible=false;this.last=0}
 dispose(){this.clear();if(this.masts){this.masts.removeFromParent();this.masts.geometry.dispose();this.masts.material.dispose()}this.g.removeFromParent();for(const m of this.g.children){m.geometry.dispose();m.material.dispose()}}
}
