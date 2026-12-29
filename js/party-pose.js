// 跨年夜人群的動作：抬頭看、舉手歡呼、數拍子、鼓掌、拍照、指天空、驚呼、仙女棒、趴在欄杆上。手放哪裡是先決定的，肩膀和手肘照每個人自己的手臂長度算出來
// What the people at a lookout do on New Year's Eve; eve-crowd.js decides who does it and when. The palms are given a place, shoulder and elbow are solved from the joints of each figure, so it fits all of them whatever they hold at rest.
/** uTask.x is 200 + act + 16 × the act before; .y since when; .z how far up he looks (thousandths, from .2 below the horizon) and, behind the point, how far the handrail is (a thousand more: he is speaking); .w how far round he looks */
export const ACT={rest:0,cheer:1,pump:2,clap:3,film:4,point:5,wow:6,rail:7,sparkle:8,wave:9}
/** the palms, from the shoulders, for an arm of .56 m: across (outwards), up, ahead; and where the elbow goes */
export const SPOT={sparkle:[.085,.02,.455]}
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
  J.push(S,E,H)}
 // In the source drawing the sleeve hem is used to swing a bent arm.
 // It is several centimetres above the elbow on a short sleeve. Keep
 // those landmarks for the original grips, but use an anatomical elbow
 // for an articulated arm. The reach of each figure stays the same.
 const lengths=[]
 for(let i=0;i<6;i+=3){
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
  const upper=dist(J[i],J[i+1]),reach=upper+dist(J[i+1],J[i+2])
  const humerus=reach*.40+upper*.2
  lengths.push(humerus,reach-humerus)
 }
 const hand=/^(?:lady|girl|sitlady|sitgirl|child)$/.test(a.n)?.90:
  /^(?:porter|uncle|fishman|fishwife|situncle|granny|sitgranny)$/.test(a.n)?1.10:1
 return {J,W,F:[...(HELD[a.n]||[1,1]),slip],lengths,hand}
}
/** in the vertex shader of crowd.js */
export const PARTY=`
uniform highp sampler2D uPose;
uniform vec4 uParty;
in float aRow;
vec4 poseAt(int j){return texelFetch(uPose,ivec2(j,int(aRow+.5)),0);}
// One continuous surface. Tube axes are shared across each seam.
// Normals are rotated by the same frames as both ink and colour.
void sleeve(inout vec3 p,inout vec3 n,int g,float joint,float size){
 int i=((g-16)&1)*6,part=(g-16)>>1;
 float side=i==0?-1.:1.;
 vec4 S=poseAt(i),E=poseAt(i+1),H=poseAt(i+2);
 vec4 palm=poseAt(i+4);
 vec4 direction=poseAt(i+5);
 vec3 D=direction.xyz,Y=palm.xyz,X=cross(Y,D);
 if(part<2){
  vec3 U=normalize(E.xyz-S.xyz),L=normalize(H.xyz-E.xyz);
  vec4 elbow=poseAt(i+3);
  vec3 B=elbow.xyz;
  vec3 Z=part==0?normalize(U+joint*L):p.z<.2?normalize(L+joint*U):normalize(mix(L,D,joint));
  vec3 W=B;
  if(part==1){
   float angle=elbow.w*smoothstep(.0,.88,p.z);
   W=joint>.5?X:B*cos(angle)+cross(L,B)*sin(angle);
  }
  vec3 R=cross(Z,W);
  mat3 frame=mat3(W,R,Z);
  float u=p.z;
  // Ease the cuff up the upper arm and leave space on the inside of
  // the elbow when the hands come together. The elbow ring stays put.
  float fold=1.-smoothstep(-.76,.62,dot(U,L));
  if(part==0)u-=fold*.127*smoothstep(.17,.83,u)*(1.-smoothstep(.83,1.,u));
  else u+=fold*.105*smoothstep(.0,.14,u)*(1.-smoothstep(.14,.59,u));
  vec3 center=part==0?mix(S.xyz,E.xyz,u):mix(E.xyz,H.xyz,u);
  // Material space stays on the shirt as the elbow moves.
  vP=S.xyz+vec3(p.x,part==0?-p.z*length(E.xyz-S.xyz):-length(E.xyz-S.xyz)-p.z*length(H.xyz-E.xyz),p.y);
  vec3 ring=frame*vec3(p.xy,0.);
  n=frame*n;
  if(part==0&&p.z<.348){
   // A shirt grows out of the clavicle. Bend the last few rings
   // in towards the collar, so raising the arm never presents an
   // end cap to the viewer. Parallel-transport the folds with it.
   float t=clamp((.348-p.z)/.688,0.,1.);
   vec3 collar=vec3(side,0.,0.);
   float bend=mix(.47,.78,smoothstep(-.25,.50,U.x*side));
   center+=(U-collar)*(.344*bend*t*t*length(E.xyz-S.xyz));
   vec3 tangent=normalize(mix(U,collar,t*bend));
   vec3 axis=cross(U,tangent);
   float k=1./max(.1,1.+dot(U,tangent));
   vec3 cr=cross(axis,ring),cn=cross(axis,n);
   ring+=cr+cross(axis,cr)*k;
   n+=cn+cross(axis,cn)*k;
   vP=mix(vP,center+ring,smoothstep(.24,.82,t));
  }
  p=center+ring;
  return;
 }
 mat3 hand=mat3(X,Y,D);
 if(part>=3){
  // The distant mitten spans all four knuckles, not just the index.
  float j=joint>.5?1.5:float(part-3),h=p.z/size;
  bool thumb=part==7;
  float spread=E.w,curl=part==3?H.w:S.w;
  float root=(.028-.0187*j)*side;
  vec3 o=thumb?vec3(.025*side,.003,-.014):vec3(root,.001,.029-.003*(j-1.)*(j-1.));
  // Flex the entire finger around the palm, more at the end. Separate
  // index and thumb keep a point or pinch distinct from an open wave.
  float angle=thumb?mix(.56,1.18,curl):.022+curl*(.62+.096*j);
  float bend=(thumb?1.3:2.24)*curl;
  // On a fist the first knuckles fold, then the fingertips tuck back
  // against the palm. Leave the index straight when pointing.
  float grip=palm.w;
  if(!thumb){
   float tuck=smoothstep(0.,.68,grip);
   if(part==3)tuck*=smoothstep(.07,.33,curl);
   angle=mix(angle,1.24+.059*j,tuck);
   bend=mix(bend,2.77+.206*j,tuck);
  }
  if(thumb&&direction.w>0.){
   angle=mix(angle,.051,direction.w);
   bend=mix(bend,.018,direction.w);
  }
  float q=max(h,0.)*bend/(thumb?.065:.081);
  float fan=thumb?side*(.65-1.04*curl):root*(1.65+10.*spread)*(1.-curl);
  if(thumb)fan+=side*.42*max(0.,direction.w);
  vec3 U=vec3(cos(fan),0.,-sin(fan)),V=vec3(0.,1.,0.),Z=vec3(sin(fan),0.,cos(fan));
  float mid=angle+.5*q;
  vec3 axis=V*sin(mid)+Z*cos(mid);
  float arc=q>.001?2.*sin(.5*q)/q:1.;
  o+=axis*h*arc;
  mat3 f=mat3(U,V*cos(angle+q)-Z*sin(angle+q),Z*cos(angle+q)+V*sin(angle+q));
  if(thumb&&grip>0.){
   // Come around the OUTSIDE of the curled index. Follow an arch
   // from the thenar pad across the index and middle fingers.
   // Move out first. The thumb can cross the palm only once the
   // index has curled underneath or straightened to point.
   float t=h/.063,point=1.-smoothstep(.06,.18,H.w);
   float close=smoothstep(.58,1.,grip)*max(point,smoothstep(.32,.65,H.w));
   float reach=smoothstep(0.,.41,grip);
   vec3 a=mix(vec3(.068,.062,.038),vec3(.119,.107,.035-.015*point),close);
   vec3 b=mix(vec3(.024,.012,0.),vec3(.135+.011*point,.049+.010*point,0.),close);
   vec3 pad=(vec3(.027,.004,-.016)+t*(a-t*b))*vec3(side,1.,1.);
   vec3 along=normalize((a-2.*t*b)*vec3(side,1.,1.));
   vec3 across=normalize(vec3(along.y,-along.x,0.));
   o=mix(o,pad,reach);
   vec3 z=normalize(mix(f[2],along,reach));
   vec3 y=normalize(cross(z,mix(f[0],across,reach)));
   f=mat3(cross(y,z),y,z);
  }
  // In landscape the screen faces the thumbs. Travel around the
  // short edge before curling over the back. Anchor the contact pads
  // relative to the case so the same phone fits different hand sizes.
  if(direction.w<0.){
   float t=clamp(h/(thumb?.063:.075),0.,1.);
   vec2 a=thumb?vec2(.003,-.014):vec2(.002,.029-.003*(j-1.)*(j-1.));
   vec2 b=thumb?vec2(.011,.022):vec2(-.009,.074);
   vec2 c=thumb?vec2(.019,.040):vec2(0.,.077);
   vec2 d=thumb?vec2(.055,.044):vec2(.045,.064+.0022*max(0.,1.-abs(j-1.)));
   vec2 from=mix(mix(a,b,t),mix(b,c,t),t),to=mix(mix(b,c,t),mix(c,d,t),t);
   vec3 v=normalize(vec3(0.,to-from));
   vec3 u=vec3(1.,0.,0.);
   vec2 edge=vec2(.015,.055);
   vec2 centre=mix(from,to,t)+edge*(1./size-1.);
   float across=thumb?side*(.025-.012*t*t+.020*sin(3.14159265*t)):root;
   float w=-direction.w;
   o=mix(o,vec3(across,centre),w);
   vec3 z=normalize(mix(f[2],v,w));
   vec3 y=normalize(cross(z,mix(f[0],u,w)));
   f=mat3(cross(y,z),y,z);
  }
  p=o*size+f*vec3(p.xy,0.);n=f*n;
 }
 p=H.xyz+hand*p;n=hand*n;
 vP=p;
}
void party(inout vec3 p,inout vec3 n,int g,float seed,vec4 cue,bool seated,float near_){
 int act=int(cue.x-199.5)&15;
 float turn=cue.w,up=mod(floor(cue.z),1000.)*.001-.2,says=step(1000.,cue.z);
 float big=uParty.y*exp(-max(0.,uTime-uParty.z-.15*seed)*1.1);
 vec4 body=poseAt(12);
 if(g>=16)sleeve(p,n,g,aG.y,aG.z*255./180.);
 if(g==0&&p.y>uJa.x-.22){
  vec3 socket=poseAt(p.x<0.?0:6).xyz;
  float lift=clamp(socket.y-uJa.x,0.,.04);
  float fabric=smoothstep(.055,.16,abs(p.x))*smoothstep(-.22,-.01,p.y-uJa.x);
  p.y+=fabric*lift*.90;
  p.x-=sign(p.x)*fabric*lift*.19;
 }
 if(g==5){
  vec3 x=uHd-vec3(0.,.103,.018);float a=turn-body.x+.05*sin(uTime*.7+seed*30.),b=up*.80+.10*big;
  p.xz=x.xz+turn2(p.xz-x.xz,a);n.xz=turn2(n.xz,a);bend(p,n,x.yz,b);
  float talk=max(says*.8,act==1||act==2?.95:act==6?.8:.55*big);
  vLook.z=max(vLook.z,near_*talk*(act==2?exp(-3.*fract(uParty.x)):.72+.28*sin(uTime*9.+seed*20.)));
  vLook.w=near_*min(1.,.45+.6*big);vLook.x*=1.-big;
 }
 float w=g>=16||g==3||g==4||g==5?1.:g==0?smoothstep(uJa.x-.42,uJa.x-.05,p.y):0.;
 p.xz=turn2(p.xz,body.x*w);n.xz=turn2(n.xz,body.x*w);
 bend(p,n,vec2(uJa.x-.36,0.),body.y*w);
 p.x+=body.z*max(w,smoothstep(.1,1.2,p.y));
 p.y+=body.w;
}
`
