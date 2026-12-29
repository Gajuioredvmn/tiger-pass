// 跨年夜人群的動作：抬頭看、舉手歡呼、數拍子、鼓掌、拍照、指天空、驚呼、仙女棒、趴在欄杆上。手放哪裡是先決定的，肩膀和手肘照每個人自己的手臂長度算出來
// What the people at a lookout do on New Year's Eve; eve-crowd.js decides who does it and when. The palms are given a place, shoulder and elbow are solved from the joints of each figure, so it fits all of them whatever they hold at rest.
/** uTask.x is 200 + act + 16 × the act before; .y since when; .z how far up he looks (thousandths, from .2 below the horizon) and, behind the point, how far the handrail is (a thousand more: he is speaking); .w how far round he looks */
export const ACT={rest:0,cheer:1,pump:2,clap:3,film:4,point:5,wow:6,rail:7,sparkle:8,wave:9}
/** the palms, from the shoulders, for an arm of .56 m: across (outwards), up, ahead; and where the elbow goes */
export const SPOT={film:[-.095,.225,.365],sparkle:[.085,.02,.455]}
const v3=a=>`vec3(${a.map(x=>x.toFixed(4)).join()})`
/** whose arm is not free: a basket on it, a hand deep in a pocket. [right, left] */
export const HELD={granny:[1,0],clerk:[1,0],courier:[0,0]}
const CARRIED=[6,7,9,10,11]
/** shoulder, elbow, palm of the right and the left arm in his own rest pose, and what the weights of each arm have to be multiplied by (some figures were made with less than the whole). a: his entry in crowd.png */
export function armsOf(pk,a){const m=a.l[0],P=pk.get(m.p),G=pk.get(m.g),J=[],W=[];let slip=.42
 for(const g of[3,4]){const S=[0,a.ja[0],a.ja[1]],E=[0,a.ja[2],a.ja[3]],s=g===3?-1:1,near=(y,z,r)=>{let x=0,n=0;for(let i=0;i<P.length;i+=4){if(G[i]!==g)continue;const Y=P[i+1]*m.sc-y,Z=P[i+2]*m.sc-z;if(Y*Y+Z*Z<r*r){x+=P[i]*m.sc;n++}}return n?x/n:null}
  let u=1,w=1;for(let i=0;i<P.length;i+=4)if(G[i]===g){u=Math.max(u,G[i+1]);w=Math.max(w,G[i+2])}W.push(255/u,255/w)
  S[0]=near(S[1],S[2],.09)??s*.17;E[0]=near(E[1],E[2],.05)??s*.2
  /* the far end of the lower arm, without what it carries */const L=[];for(let i=0;i<P.length;i+=4){if(G[i]!==g||G[i+2]<.9*w||CARRIED.includes(P[i+3]))continue;const x=P[i]*m.sc,y=P[i+1]*m.sc,z=P[i+2]*m.sc,d=Math.hypot(x-E[0],y-E[1],z-E[2]);if(d<.36)L.push([d,x,y,z])}L.sort((p,q)=>q[0]-p[0]);const k=L.slice(0,Math.max(1,L.length*.3|0)),H=L.length?[1,2,3].map(j=>k.reduce((q,p)=>q+p[j],0)/k.length):[E[0],E[1]-.24,E[2]+.03]
  /* how far a short sleeve may slip: the arm in it is not there all the way up. Looked at from every side, at every distance he is drawn at: skin counts only where it goes round the bone (a collar or a cheek may carry a little of the same weight) */
  {const l=Math.hypot(...S.map((v,j)=>E[j]-v)),d=S.map((v,j)=>(E[j]-v)/l),X=[d[1],-d[0],0],n=Math.hypot(...X)||1;X[0]/=n;X[1]/=n;const Y=[d[1]*X[2]-d[2]*X[1],d[2]*X[0]-d[0]*X[2],d[0]*X[1]-d[1]*X[0]]
   for(const M of a.l){const p=pk.get(M.p),q=pk.get(M.g),hem=Array(8).fill(0),sk=Array(8).fill(9);let any=0;for(let i=0;i<p.length;i+=4){if(q[i]!==g||p[i+3]!==3&&p[i+3]!==0)continue;const c=[0,1,2].map(j=>p[i+j]*M.sc-S[j]),x=c[0]*d[0]+c[1]*d[1]+c[2]*d[2],y=c[0]*X[0]+c[1]*X[1]+c[2]*X[2],z=c[0]*Y[0]+c[1]*Y[1]+c[2]*Y[2],k=((Math.atan2(z,y)/Math.PI*4+8.5)|0)%8;if(p[i+3]===3){hem[k]=Math.max(hem[k],x);any=1}else if(q[i+1]>.6*u&&Math.hypot(y,z)<.062&&x<l+.03)sk[k]=Math.min(sk[k],x)}
if(!any)continue;for(let k=0;k<8;k++){if(hem[k]<.08)continue;const t=Math.max(...[7,0,1].map(j=>sk[(k+j)%8]));slip=Math.min(slip,t>8?0:Math.max(0,1-(t+.022)/hem[k]))}}}
  J.push(S,E,H)}return{J,W,F:[...(HELD[a.n]||[1,1]),slip]}}
/** in the vertex shader of crowd.js */
export const PARTY=`
uniform vec3 uArm[6];uniform vec4 uArmW;uniform vec3 uArmF;uniform vec4 uParty;/* the second of the show, how big the last one was, when it burst, how light the hearts are */
vec3 spin(vec3 x,vec3 a,vec3 b,float k){vec3 v=cross(a,b);float s=length(v),c=dot(a,b);if(s<1e-4)return x;v/=s;float q=atan(s,c)*k,C=cos(q),S=sin(q);return x*C+cross(v,x)*S+v*dot(v,x)*(1.-C);}
/* where the palm of this arm is in that act; m: how long the arm is */
vec3 palm(int act,float s,vec3 S,vec3 H,float m,float seed,vec4 cue,vec3 sky,float right){
 float T=uTime+seed*7.;vec3 v;
 if(act==1){float b=sin(T*(7.4+1.6*seed));v=vec3(.15+.05*b*(right>.5?1.:-1.),.495+.03*b,.09);}
 else if(act==2){if(right<.5)return H;float f=fract(uParty.x),b=exp(-5.*f)*(1.-exp(-40.*f));v=vec3(.05,.30+.20*b,.20);}
 else if(act==3){float b=abs(sin(T*(8.6+1.7*seed)));v=vec3(-(.155-.100*b),-.03+.05*seed,.285);}
 else if(act==4)v=${v3(SPOT.film)};
 else if(act==5){if(right<.5)return H;vec3 d=sky;d.z=max(d.z,.15);return S+normalize(d)*m*.985;}
 else if(act==6)v=vec3(-.105,.135,.175);
 else if(act==7)return vec3(s*(.13+.05*seed),1.178/fW.w,fract(cue.z)/fW.w);
 else if(act==8){if(right<.5)return H;v=${v3(SPOT.sparkle)}+vec3(.10*sin(T*2.9),.085*sin(T*5.8),0.);}
 else if(act==9){if(right<.5)return H;float b=sin(T*6.2);v=vec3(.12+.13*b,.46-.03*abs(b),.12);}
 else return H;
 return S+vec3(s*v.x,v.yz)*(m/.56);}
void party(inout vec3 p,inout vec3 n,int g,float w1,float w2,float seed,vec4 cue,bool seated,float near_){
 int code=int(cue.x-199.5),act=code&15,was=code>>4;float k=smoothstep(0.,1.,(uTime-cue.y)/(act==1||act==6?.26:.42));
 /* where he looks, each of them a little later or earlier than the next (eve-crowd.js) */float turn=cue.w,up=mod(floor(cue.z),1000.)*.001-.2,says=step(1000.,cue.z);
 float big=uParty.y*exp(-max(0.,uTime-uParty.z-.15*seed)*1.1);
 float chest=act==7||seated?.12:.36;
 /* the strokes on his fingers belong to the hand */if(g==0&&vM==11){vec2 d=vec2(distance(p,uArm[2]),distance(p,uArm[5]));if(min(d.x,d.y)<.12){g=d.x<d.y?3:4;w1=w2=1.;}}else if(g==3)w1*=uArmW.x,w2*=uArmW.y;else if(g==4)w1*=uArmW.z,w2*=uArmW.w;
 if((g==3||g==4)&&(g==3?uArmF.x:uArmF.y)<.5)act=was=0;
 if(g==3||g==4){bool R=g==3;vec3 S=uArm[R?0:3],E=uArm[R?1:4],H=uArm[R?2:5];float side=R?-1.:1.,l1=distance(S,E),l2=distance(E,H),m=l1+l2;
  vec3 look=vec3(sin(turn*(1.-chest))*cos(up),sin(up),cos(turn*(1.-chest))*cos(up));vec3 a=palm(was,side,S,H,m,seed,cue,look,R?1.:0.),b=palm(act,side,S,H,m,seed,cue,look,R?1.:0.),t=mix(a,b,k);t+=vec3(side,0.,.55)*.10*sin(PI*k)*step(.5,abs(float(act-was)));
  float still=(act==0?k:0.)+(was==0?1.-k:0.);if(act==0&&was==0)still=1.;
  vec3 d=t-S;float len=clamp(length(d),.12,m*.996);d=normalize(d);vec3 pole=normalize(mix(vec3(side*.42,-.88,-.22),vec3(side,.05,-.10),smoothstep(.42,.92,d.y)));/* at rest the elbow is where it was */pole=normalize(mix(pole,normalize(E-S-dot(E-S,normalize(H-S))*normalize(H-S)+vec3(side*.004,0.,-.004)),still));
  float along=(l1*l1-l2*l2+len*len)/(2.*len),h=sqrt(max(0.,l1*l1-along*along));vec3 q=normalize(pole-d*dot(pole,d)),E2=S+d*along+q*h,H2=S+d*len,u=(E-S)/l1,v=normalize(E2-S);
  /* a short sleeve slips down to the shoulder when the arm goes up, and hangs less wide */float along_=dot(p-S,u),slip=uArmF.z*smoothstep(-.35,.75,v.y)*w1;if((vM==3||vM==11&&along_<.30)&&slip>0.){vec3 c=p-S-u*along_;p=S+u*along_*(1.-slip)+c*(1.-.55*slip);w2*=1.-min(1.,slip*4.);}
  p=S+spin(p-S,u,v,w1);n=spin(n,u,v,w1);vec3 f=spin((H-E)/l2,u,v,1.),e=normalize(H2-E2);p=mix(p,E2+spin(p-E2,f,e,1.),w2);n=mix(n,spin(n,f,e,1.),w2);
  /* the sleeve follows a shoulder that goes up */p.y+=.030*smoothstep(.1,.9,d.y)*(1.-.5*w1);
  /* he films with the telephone he had in his hand all along (eve-crowd.js draws it) */if((vM==9||vM==10)&&(act==4||was==4&&k<.5))p=H2;}
 if(g==5){vec3 x=uHd-vec3(0.,.103,.018);float a=turn*(1.-chest)+.05*sin(uTime*.7+seed*30.),b=up*.80+.10*big;p.xz=x.xz+turn2(p.xz-x.xz,a);n.xz=turn2(n.xz,a);bend(p,n,x.yz,b);float talk=max(says*.8,act==1||act==2?.95:act==6?.8:.55*big);
  vLook.z=max(vLook.z,near_*talk*(act==2?exp(-3.*fract(uParty.x)):.72+.28*sin(uTime*9.+seed*20.)));vLook.w=near_*min(1.,.45+.6*big);vLook.x*=1.-big;}
 {float w=g==3||g==4||g==5?1.:g==0?smoothstep(uJa.x-.42,uJa.x-.05,p.y):0.,a=turn*chest*w;p.xz=turn2(p.xz,a);n.xz=turn2(n.xz,a);
  /* he leans back a little to see it */float r=(.05*smoothstep(.1,.6,up)+.05*big)*w*(act==7?-1.4:1.);bend(p,n,vec2(uJa.x-.36,0.),r);
  /* and shifts from foot to foot with the music */p.x+=(seated?.4:1.)*.012*uParty.w*sin(uTime*3.27+seed*6.3)*smoothstep(.1,1.2,p.y);}
 if(!seated){float j=(act==1?k:0.)+(was==1?1.-k:0.),f=fract(uTime*(1.62+.35*seed)+seed);p.y+=j*step(.30,seed)*.13*4.*f*(1.-f);}}
`
