// 台鐵和高鐵：時刻表、平交道的柵欄、燈和噹噹聲。列車照著路上車流的時鐘跑，柵欄放下來的時候車會停；硬闖會把柵欄撞斷，被車頭碰到就被推走
// The railway of a town. Everything follows one clock (that of the traffic), so nothing has to be remembered: where a train is, how far the bars are down, which lamp burns, all follow from the time.
import * as T from '../lib/three.module.min.js'
import {VCOM,FCOM} from './glsl.js'
import {HillTrain,HILL} from './hilltrain.js'
const cl=(v,a,b)=>v<a?a:v>b?b:v,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)}
/** seconds between two trains; how long before one the bars begin to fall, how long they take */
export const EVERY=78,WARN=13.5,FALL=5,RISE=4
/** local: four carriages, stops at the station. express: eight, goes through */
const KIND=[{n:4,v:16,stop:1,paint:0},{n:8,v:23,stop:0,paint:1}],CAR=19.6,GAP=.7,FAST={n:10,v:62,L:24.4,every:96}
/** the mountain line: one train at a time, up and down by turns; so far apart that two never meet on the single track */
const UP={n:1,L:HILL,v:8.5,stop:1,hill:1},EVERY_UP=150
const NONE=[],DWELL=13,ACC=.85
/** metres run t seconds after standing still */
const run=(t,v)=>t<=0?0:t<v/ACC?.5*ACC*t*t:.5*v*v/ACC+v*(t-v/ACC)
/** nose of a train that stands at 0 from t=0 to t=DWELL */
const halt=(t,v)=>t<0?-run(-t,v):t<DWELL?0:run(t-DWELL,v)
function line(P){const n=P.length,c=new Float32Array(n);for(let i=1;i<n;i++)c[i]=c[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][2]-P[i-1][2]);return{P,c,L:c[n-1],i:0,
 at(s,o){let i=this.i;if(s<c[i]||s>=c[i+1]){let a=0,b=n-1;while(b-a>1){const m=a+b>>1;c[m]<=s?a=m:b=m}i=this.i=a}const u=(s-c[i])/Math.max(1e-6,c[i+1]-c[i]),A=P[i],B=P[i+1];o[0]=A[0]+(B[0]-A[0])*u;o[1]=A[1]+(B[1]-A[1])*u;o[2]=A[2]+(B[2]-A[2])*u;return o},
 near(x,z){let b=1e18,s=0;for(let i=0;i<n-1;i++){const ax=P[i][0],az=P[i][2],ex=P[i+1][0]-ax,ez=P[i+1][2]-az,l=ex*ex+ez*ez,t=cl(((x-ax)*ex+(z-az)*ez)/l,0,1),d=(x-ax-ex*t)**2+(z-az-ez*t)**2;if(d<b){b=d;s=c[i]+Math.sqrt(l)*t}}return s}}}
const VS=VCOM+`in vec3 position;in vec3 normal;in vec4 iA,iB,iC;out vec3 vN,vL,vO;flat out vec3 vK;
void main(){vec3 X=iA.xyz,Y=iB.xyz,Z=cross(X,Y);mat3 R=mat3(X,Y,Z);vec3 s=vec3(iA.w,vec2(iB.w));vec3 p=position*s;vL=p;vO=normalize(normal/s);vN=R*vO;vK=vec3(iC.w,iA.w,iB.w);place(R*p+iC.xyz);}`
// kind: 0 a carriage, 1 the one with the cab in front, 2 with the cab behind; +3: the other paint; 6..8: the fast one; 10: a bar
const FS=FCOM+`in vec3 vN,vL,vO;flat in vec3 vK;uniform float uLitK;
void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW),P=vL;if(dot(N,V)<0.)N=-N;float k=vK.x,ro=.35,ao=1.;vec3 a,e=vec3(0.);
 if(k>9.5){float q=step(.5,fract(P.x/1.1));a=mix(vec3(.72,.50,.02),vec3(.025),q);ro=.6;if(k>10.5)a=vec3(.05);}
 else{bool F=k>5.5;float t=F?k-6.:k>2.5?k-3.:k,L=vK.y,H=F?3.55:3.62,y=P.y,hx_=L*.5-abs(P.x),px=max(fwidth(P.x),fwidth(P.y));bool other=k>2.5&&!F;
  vec3 body=F?vec3(.80,.80,.78):other?vec3(.74,.74,.72):vec3(.72,.73,.74),st=F?vec3(.01,.20,.24):other?vec3(.62,.050,.020):vec3(.020,.085,.34);a=body;
  float band=F?smoothstep(.02,0.,abs(y-1.42)-.16):other?max(smoothstep(.02,0.,abs(y-1.25)-.22),smoothstep(.02,0.,abs(y-3.22)-.05)):max(smoothstep(.02,0.,abs(y-1.32)-.13),smoothstep(.02,0.,abs(y-1.02)-.05));a=mix(a,st,band);
  float side=step(.55,abs(N.y)<.7?1.:0.),cab=t>.5&&t<1.5?smoothstep(L*.5-(F?6.4:1.5),L*.5-(F?6.2:1.45),P.x):t>1.5?smoothstep(L*.5-(F?6.4:1.5),L*.5-(F?6.2:1.45),-P.x):0.;
  float wy=F?smoothstep(.34,.34-px-.01,abs(y-2.28)):smoothstep(.42,.42-px-.01,abs(y-2.24)),cell=F?1.9:1.72,u=abs(fract(P.x/cell)-.5)*cell,wx=F?smoothstep(.60,.60-px-.01,u):smoothstep(.70,.70-px-.01,u),in_=smoothstep(.9,1.2,hx_);
  float dx=F?abs(abs(P.x)-L*.5+2.6):min(abs(abs(P.x)-L*.16),abs(abs(P.x)-L*.36)),door=F?smoothstep(.46,.44,dx):smoothstep(.72,.70,dx);if(!F){a=mix(a,body*.86,door*step(.95,y)*step(y,3.0));a*=1.-.55*smoothstep(.035+px,.01,abs(dx-.71))*step(.9,y)*step(y,3.05)*(1.-smoothstep(.05,.25,px));wx*=1.-door;wx=max(wx,door*smoothstep(.10,.13,dx)*smoothstep(.56,.53,dx));}else wx*=1.-door;
  float w=side*wy*wx*in_*(1.-cab);vec3 R=reflect(-V,N);a=mix(a,vec3(.020,.026,.030),w);ro=mix(ro,.07,w);e+=w*vec3(1.,.90,.72)*(.55+.5*fract(sin(floor(P.x/cell)*12.9+k)*437.))*uLitK*1.5;
  if(cab>.01){/* the face: a dark pane that goes round the corners, two lamps under it */float f=F?0.:step(.6,abs(vO.x));float gl=F?smoothstep(.04,0.,abs(y-2.55)-.34)*smoothstep(L*.5-4.6,L*.5-4.3,abs(P.x))*smoothstep(L*.5-2.5,L*.5-2.8,abs(P.x)):max(f*smoothstep(.03,0.,abs(y-2.35)-.52),(1.-f)*smoothstep(.02,0.,abs(y-2.35)-.45)*smoothstep(.95,.85,hx_)*smoothstep(.30,.36,hx_));a=mix(a,vec3(.016,.020,.024),gl);ro=mix(ro,.06,gl);if(!F)a=mix(a,st,f*smoothstep(.02,0.,abs(y-1.35)-.30));}
  float roof=smoothstep(.55,.8,N.y);a=mix(a,vec3(.30,.31,.32),roof*(F?.25:.9));a=mix(a,vec3(.035),smoothstep(.78,.74,y));ro=mix(ro,.8,smoothstep(.78,.74,y));ao=mix(.45,1.,smoothstep(.1,1.3,y));}
 vec3 c=a*shI(N)*ao+uSunCol*lit(uSunDir,N,V,a,ro,.04)*ao;c+=beams(vW,N,V,a,ro);if(ro<.15){vec3 R=reflect(-V,N);c+=max(shI(R),vec3(0.))*.16*pow(1.-max(dot(N,V),0.),3.)+max(shI(R),vec3(0.))*.05;}fin(c+e,vW);}`
const GV=VCOM+`in vec2 position;in vec4 iP,iC;out vec2 vQ;flat out vec3 vC;void main(){vQ=position;vC=iC.rgb;vec3 d=cameraPosition-iP.xyz;vec4 v=viewMatrix*vec4(iP.xyz+normalize(d)*.35,1.);vZ=-v.z;vW=iP.xyz;v.xy+=position*iP.w*(1.+.012*min(vZ,260.));gl_Position=projectionMatrix*v;}`
const GF=FCOM+`in vec2 vQ;flat in vec3 vC;void main(){float r=length(vQ);if(r>1.)discard;float a=.9*exp(-r*r*26.)+.16*exp(-r*3.)*(1.-r);vec3 f=fogC(vec3(1.),vW)-fogC(vec3(0.),vW);oC=vec4(vC*a*clamp(dot(f,vec3(.333)),0.,1.),0.);}`
/** a body pulled out of one cross-section. nose: the end at +x runs in */
function body(nose,fast){const S=fast?[[-1.45,.35],[1.45,.35],[1.66,1.1],[1.66,2.2],[1.45,3.05],[.9,3.5],[0,3.6],[-.9,3.5],[-1.45,3.05],[-1.66,2.2],[-1.66,1.1]]:[[-1.35,.42],[1.35,.42],[1.45,.9],[1.46,2.9],[1.28,3.35],[.75,3.60],[0,3.68],[-.75,3.60],[-1.28,3.35],[-1.46,2.9],[-1.45,.9]]
 const m=S.length,X=nose?fast?[[-.5,1,0],[.235,1,0],[.32,.97,.03],[.40,.84,.10],[.46,.62,.22],[.49,.38,.34],[.5,.12,.45]]:[[-.5,1,0],[.462,1,0],[.49,.96,.02],[.5,.90,.05]]:[[-.5,1,0],[.5,1,0]],P=[],N=[],I=[]
 for(const[x,k,dn]of X)for(const[z,y]of S)P.push([x,fast?(y-.35)*(k*(1-dn*.55)+(1-k)*.18)+.35:(y-.42)*(1-(1-k)*.5)+.42,z*k])
 const q=[],r=[],put=(a,b,c)=>{const A=P[a],B=P[b],C=P[c],u=[(B[0]-A[0])*20,B[1]-A[1],B[2]-A[2]],v=[(C[0]-A[0])*20,C[1]-A[1],C[2]-A[2]],n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1;for(const p of[A,B,C]){q.push(...p);r.push(n[0]/l*.05*20,n[1]/l,n[2]/l)}}
 for(let i=0;i<X.length-1;i++)for(let j=0;j<m;j++){const a=i*m+j,b=i*m+(j+1)%m;put(a,b,b+m);put(a,b+m,a+m)}
 for(const[i,s]of[[0,-1],[X.length-1,1]])for(let j=1;j<m-1;j++)s>0?put(i*m,i*m+j,i*m+j+1):put(i*m,i*m+j+1,i*m+j)
 const len=fast?24.4:19.6,cube=(x,y,z,w,h,d)=>{for(const[ax,sg]of[[0,1],[0,-1],[1,-1],[2,1],[2,-1]]){const c=[x,y,z],e=[w/2,h/2,d/2],u=(ax+1)%3,v=(ax+2)%3,C=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>{const p=[...c];p[ax]+=e[ax]*sg;p[u]+=e[u]*i;p[v]+=e[v]*j;p[0]/=len;return p}),n=[0,0,0];n[ax]=ax?sg:sg/len*20;for(const t of[0,1,2,0,2,3]){q.push(...C[t]);r.push(...n)}}}
 for(const x of[-.36,.36]){const X_=x*len;for(const s of[-1,1]){cube(X_,.50,s*.98,2.9,.34,.16);for(const w of[-1.05,1.05])cube(X_+w,.42,s*.60,.80,.80,.12)}cube(X_,.45,0,.5,.3,1.9)}cube(0,.46,0,fast?8:6.4,.5,2.1)
 /* the winding may run either way: the face is lit toward whoever looks, and both sides are drawn */return[new Float32Array(q),new Float32Array(r)]}
/** a line: its track, who runs on it and when */
class Lane{
 constructor(own,P,off,every,half,which){this.own=own;this.A=line(P);this.off=off;this.every=every;/* half the width of what runs here, with a hand to spare */this.half=half;this.which=which;this.st=0}
 long(K){return K.L||K.n*(CAR+GAP)}
 /** how far along its own way the nose of a train is, t seconds after its hour. d: 1 along the line, -1 back */
 nose(K,d,t){const L=this.long(K),at=(d>0?this.st:this.A.L-this.st)+L/2;return K.stop?at+halt(t,K.v):at+K.v*t}
 /** which trains are about at this hour: [kind, way, seconds after its hour, number] */
 about(time){if(this.own.closed)return NONE;const o=[],k=Math.floor(time/this.every);for(let i=k-1;i<=k+1;i++){const t=time-i*this.every-this.every*.45;o.push([this.which(i),i%2?1:-1,t,i])}return o}
 /** somebody on foot: a step aside when a train is beside him or a second and a half away. [dx,dz] or null */
 foot(x,z,time){const c=this.A.near(x,z),q=this._q||(this._q=[0,0,0]),e=this._r||(this._r=[0,0,0]);this.A.at(Math.max(0,c-1),q);this.A.at(Math.min(this.A.L-.01,c+1),e);let tx=e[0]-q[0],tz=e[2]-q[2];const l=Math.hypot(tx,tz)||1;tx/=l;tz/=l;const lat=-(x-q[0])*tz+(z-q[2])*tx;if(Math.abs(lat)>this.off+2.2)return null
  for(const[K,d,t]of this.about(time)){const o=lat-this.off*d;if(Math.abs(o)>this.half+.35)continue;const n=this.nose(K,d,t),v=(this.nose(K,d,t+.05)-this.nose(K,d,t-.05))/.1,u=d>0?c:this.A.L-c;if(u<n+.5+v*1.5&&u>n-this.long(K)-.4){const g=(o>=0?1:-1)*Math.min(this.half+.37-Math.abs(o),.16);return[-tz*g,tx*g]}}return null}
}
/** the metro over the middle of the street: four short cars, a stop every few hundred metres. stops: where the nose of a train going along the line stands */
const TUBE={n:4,v:15.5,stop:1,paint:0,len:13.8},EVERY_TUBE=46,STAND=11
class Metro extends Lane{
 constructor(own,M){super(own,M.rail,M.off,EVERY_TUBE,1.4,()=>TUBE);const L=4*(TUBE.len+GAP),T_=TUBE,B=this.A.L,leg=D=>D<T_.v*T_.v/ACC?2*Math.sqrt(D/ACC):D/T_.v+T_.v/ACC;
  /* for both ways: where it stands and from when to when, seconds after it has left the first stop */this.P=[1,-1].map(d=>{const S=M.stops.map(x=>(d>0?x:B-x)+L/2).sort((a,b)=>a-b);let t=0;return S.map((x,i)=>{if(i)t+=leg(x-S[i-1]);const a=t;t+=STAND;return[x,a,t]})});this.span=Math.max(...this.P.map(P=>P[P.length-1][2]))+(B+L)/T_.v}
 long(){return 4*(TUBE.len+GAP)}
 nose(K,d,t){const P=this.P[d>0?0:1],go=u=>u<TUBE.v/ACC?.5*ACC*u*u:.5*TUBE.v**2/ACC+TUBE.v*(u-TUBE.v/ACC);if(t<P[0][1])return P[0][0]-go(P[0][1]-t);for(let i=0;i<P.length;i++){const[x,a,b]=P[i];if(t<=b)return x;const n=P[i+1];if(!n)return x+go(t-b);if(t<n[1]){const u=t-b,w=n[1]-t;return u<w?x+Math.min(go(u),(n[0]-x)):Math.max(x,n[0]-go(w))}}}
 about(time){const o=[],k=Math.floor(time/this.every),m=Math.ceil(this.span/this.every/2)+1;for(let i=k-2*m;i<=k+m;i++)o.push([TUBE,i%2?1:-1,time-i*this.every,i]);return o}
 foot(){return null}
}
/** a street that crosses a line: boards, bars, lamps */
class Gate{
 constructor(C,w){this.C=C;this.way=w;this.s0=w.A.near(C.at[0],C.at[2]);this.broke=[-1,-1];this.last=[];this.W=new Map()}
 /** when a train of this kind comes to the boards and when its tail has left them: seconds after its hour */
 when(K,d){let q=this.W.get(K);if(!q){/* when the nose comes to the boards and when the tail has left them, for both kinds and both ways; seconds after the train's own hour */
  const w=this.way,at=K=>[1,-1].map(d=>{const L=w.long(K),f=(x)=>{let a=-120,b=150;for(let j=0;j<40;j++){const m=(a+b)/2;w.nose(K,d,m)<x?a=m:b=m}return(a+b)/2};const c=d>0?this.s0:w.A.L-this.s0;return[f(c-5),f(c+L+5)]});this.W.set(K,q=at(K))}return q[d>0?0:1]}
 /** 0 open … 1 shut; how long already it rings; until when */
 bars(time){let k=0,ring=-1;for(const[K,d,t]of this.way.about(time)){const[a,b]=this.when(K,d);if(t>a-WARN&&t<b+RISE){k=Math.max(k,sm(a-WARN+1.5,a-WARN+1.5+FALL,t)*(1-sm(b+.6,b+.6+RISE,t)));if(t<b)ring=t-(a-WARN)}}return[k,ring]}
 /** may one drive on to the boards now? */
 shut(time){const[k,r]=this.bars(time);return r>=0||k>.35}
 /** the train that is on the boards or just before them: {d way, x nose past the middle of the road, L, v} */
 here(time,room=0){for(const[K,d,t]of this.way.about(time)){const[a,b]=this.when(K,d);if(t>a-room&&t<b){const v=(this.way.nose(K,d,t+.05)-this.way.nose(K,d,t-.05))/.1,c=d>0?this.s0:this.way.A.L-this.s0;return{d,x:this.way.nose(K,d,t)-c,L:this.way.long(K),v}}}return null}
 /** a car among bars and wheels. p: x z psi vx vz r sp(L W). What happened: null, {t:'bar'} or {t:'train', v} */
 meet(p,time){const C=this.C,dx=p.x-C.at[0],dz=p.z-C.at[2];if(dx*dx+dz*dz>1600)return null;let out=null;const[k]=this.bars(time),n=Math.floor(time/this.way.every+.5);
  C.arms.forEach((A,i)=>{if(this.broke[i]===n)return;const ux=A[3],uz=A[4],l=A[5],rx=p.x-A[0],rz=p.z-A[2],u=rx*ux+rz*uz,w=-rx*uz+rz*ux,w0=this.last[i];this.last[i]=w;const ex=p.sp.L*.5;if(k>.55&&u>-.5&&u<l+.6&&w0!==undefined&&Math.sign(w-ex*Math.sign(w0))!==Math.sign(w0)&&Math.abs(w)<ex+.6&&Math.hypot(p.vx,p.vz)>1.2){this.broke[i]=n;p.vx*=.97;p.vz*=.97;out={t:'bar',x:p.x,z:p.z,v:Math.hypot(p.vx,p.vz)}}})
  const h=this.here(time,.6);if(h){const q=this._q||(this._q=[0,0,0]),q2=this._r||(this._r=[0,0,0]);this.way.A.at(this.s0-1,q);this.way.A.at(this.s0+1,q2);let tx=(q2[0]-q[0])/2,tz=(q2[2]-q[2])/2;const l=Math.hypot(tx,tz);tx/=l;tz/=l;const nx=-tz,nz=tx,off=this.way.off*h.d,mx=(q[0]+q2[0])/2+nx*off,mz=(q[2]+q2[2])/2+nz*off,along=((p.x-mx)*tx+(p.z-mz)*tz)*h.d,lat=(p.x-mx)*nx+(p.z-mz)*nz,c=Math.abs(Math.cos(p.psi)*nx+Math.sin(p.psi)*nz),s=Math.sqrt(1-c*c),half=this.way.half+.5*(p.sp.L*c+p.sp.W*s),fore=.5*(p.sp.L*s+p.sp.W*c);
   if(Math.abs(lat)<half&&along-fore<h.x&&along+fore>h.x-h.L){const sd=lat>=0?1:-1,pen=half-Math.abs(lat),front=along+fore>h.x-2.2&&h.v>1,va=(p.vx*tx+p.vz*tz)*h.d,vl=p.vx*nx+p.vz*nz;let v=0;
    if(front&&pen>.5){/* the nose has him: along with it, and out to the side he is nearer to */v=Math.max(0,h.v-va);const e=h.v*.92*h.d;p.vx=tx*e+nx*sd*(2.5+h.v*.18);p.vz=tz*e+nz*sd*(2.5+h.v*.18);p.r=cl(p.r+sd*h.d*(1.6+.05*h.v),-3.4,3.4);p.x+=nx*sd*.10+tx*h.d*.16;p.z+=nz*sd*.10+tz*h.d*.16}
    else{/* against its side: it does not give */v=Math.max(0,-vl*sd);p.x+=nx*sd*Math.min(pen,.5);p.z+=nz*sd*Math.min(pen,.5);const g=Math.max(0,-vl*sd)*1.25;p.vx+=nx*sd*g+tx*h.d*cl(h.v-va*1,-6,6)*.10;p.vz+=nz*sd*g+tz*h.d*cl(h.v-va,-6,6)*.10;p.r=cl(p.r+h.d*sd*Math.min(.5,v*.06)*Math.sign(Math.cos(p.psi)*tx+Math.sin(p.psi)*tz||1),-3,3)}
    if(v>.8)out={t:'train',v,x:p.x-nx*sd*.8,z:p.z-nz*sd*.8,front}}}
  return out}
}
export class Railway{
 constructor(J,sh,hill){this.J=J;this.closed=false;this.ways=[J.metro?new Metro(this,J.metro):new Lane(this,J.rail,J.off,EVERY,1.5,i=>KIND[((i%3)+3)%3===2?1:0])];if(J.small)this.ways.push(new Lane(this,J.small.rail,0,EVERY_UP,1.15,()=>UP));this.gates=[...(J.cross?[J.cross]:[]),...(J.more||[])].map(c=>new Gate(c,this.ways[c.line==='s'?1:0]));this.A=this.ways[0].A;this.H=J.hsr?line(J.hsr.map(p=>[p[0],J.hy,p[1]])):null;const C=J.cross;if(C){this.C=C;this.s0=this.gates[0].s0;this.st=this.ways[0].st=this.s0-J.stop}if(J.small)this.ways[1].st=J.small.stop;this.g=new T.Group();this.g.matrixAutoUpdate=false;this.U={...sh,uLitK:{value:0}};/* closed: the streets are shut for a race, no train runs over the crossing that evening */this.T=[];this.time=0;this.hill=J.small&&hill?new HillTrain(hill,J.small.rail):null;if(this.hill)this.g.add(this.hill.g)
  this.m=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:this.U,side:T.DoubleSide,vertexShader:VS,fragmentShader:FS});this.K={}
  const mk=(name,[p,n],max)=>{const q=new T.InstancedBufferGeometry();q.setAttribute('position',new T.BufferAttribute(p,3));q.setAttribute('normal',new T.BufferAttribute(n,3));const a=['iA','iB','iC'].map(k=>{const b=new T.InstancedBufferAttribute(new Float32Array(max*4),4);b.setUsage(T.DynamicDrawUsage);q.setAttribute(k,b);return b});q.boundingSphere=new T.Sphere(new T.Vector3(),1e6);const e=new T.Mesh(q,this.m);e.frustumCulled=false;this.g.add(e);this.K[name]={q,a,e,n:0,max}}
  mk('mid',body(0,0),J.metro?24:16);mk('end',body(1,0),J.metro?24:8);mk('fmid',body(0,1),20);mk('fend',body(1,1),6);{const B=new T.BoxGeometry(1,1,1).toNonIndexed(),p=B.attributes.position.array.slice();for(let i=0;i<p.length;i+=3)p[i]+=.5;mk('bar',[p,B.attributes.normal.array.slice()],12*this.gates.length+4)}
  const q=new T.InstancedBufferGeometry();q.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,1,-1,-1,1,1,1]),2));q.setIndex([0,1,2,1,3,2]);this.G=['iP','iC'].map(k=>{const b=new T.InstancedBufferAttribute(new Float32Array((48+10*this.gates.length)*4),4);b.setUsage(T.DynamicDrawUsage);q.setAttribute(k,b);return b});q.boundingSphere=new T.Sphere(new T.Vector3(),1e6);this.gm=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:this.U,vertexShader:GV,fragmentShader:GF,transparent:true,depthWrite:false,blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor});this.ge=new T.Mesh(q,this.gm);this.ge.frustumCulled=false;this.ge.renderOrder=38;this.g.add(this.ge)}
 nose(K,d,t){return this.ways[0].nose(K,d,t)}
 about(time,i=0){return this.ways[i].about(time)}
 bars(time,i=0){return this.gates[i].bars(time)}
 shut(time,i=0){return this.gates[i].shut(time)}
 here(time,room=0,i=0){return this.gates[i].here(time,room)}
 meet(p,time){for(const G of this.gates){const e=G.meet(p,time);if(e)return e}return null}
 foot(x,z,time){for(const w of this.ways){const e=w.foot(x,z,time);if(e)return e}return null}
 put(name,X,Y,len,wide,P,kind){const G=this.K[name];if(G.n>=G.max)return;const j=G.n++*4;G.a[0].array.set([X[0],X[1],X[2],len],j);G.a[1].array.set([Y[0],Y[1],Y[2],wide],j);G.a[2].array.set([P[0],P[1],P[2],kind],j)}
 glow(x,y,z,s,r,g,b){if(this.ng>=48+10*this.gates.length)return;const j=this.ng++*4;this.G[0].array.set([x,y,z,s],j);this.G[1].array.set([r,g,b,1],j)}
 /** one train: nose at chain s on its own way */
 train(l,d,s,n,len,off,y0,kind,fast,cam,night){const A=this._a||(this._a=[0,0,0]),B=this._b||(this._b=[0,0,0]),h=len*.36;for(let i=0;i<n;i++){const c=s-len/2-i*(len+GAP);if(c<8||c>l.L-8)continue;const u=d>0?c:l.L-c;l.at(u+h*d,A);l.at(u-h*d,B);let X=A[0]-B[0],Y=A[1]-B[1],Z=A[2]-B[2];const q=Math.hypot(X,Y,Z);X/=q;Y/=q;Z/=q;const r=Math.hypot(X,Z),nx=-Z/r,nz=X/r,px=(A[0]+B[0])/2+nx*off*1,py=(A[1]+B[1])/2+y0,pz=(A[2]+B[2])/2+nz*off,D=Math.hypot(px-cam.x,pz-cam.z);if(D>(fast?1900:1000))continue;const e=i===0?1:i===n-1?-1:0;
   this.put(fast?e?'fend':'fmid':e?'end':'mid',e<0?[-X,-Y,-Z]:[X,Y,Z],[-X*Y/r,r,-Z*Y/r],len,1,[px,py,pz],kind+(e?1:0));if(D<this.nr){this.nr=D;this.ear={d:D,x:px,y:py+1,z:pz}}
   if(e){const S=e*(len/2-.1),k=e>0?1:0,hx=px+X*S,hz=pz+Z*S,hy=py+1.35,dx=cam.x-hx,dy=cam.y-hy,dz=cam.z-hz,m=Math.hypot(dx,dy,dz)||1,f=sm(-.05,.6,e*(X*dx+Y*dy+Z*dz)/m)*(.35+.9*night);if(f>.01)for(const w of[-.95,.95])k?this.glow(hx+nx*w,hy,hz+nz*w,.9,f*3.2,f*2.8,f*2.1):this.glow(hx+nx*w,hy,hz+nz*w,.5,f*2.2,f*.10,f*.06)}}}
 draw(time,cam,night,murk=0){this.time=time;const K=this.K;for(const k in K)K[k].n=0;this.ng=0;this.nr=1e9;this.ear=null;this.U.uLitK.value=.10+.9*night;const W=this.ways[0]
  for(const[k,d,t]of W.about(time)){const s=W.nose(k,d,t),L=W.long(k);if(s<0||s-L>W.A.L)continue;this.train(W.A,d,s,k.n,k.len||CAR,W.off,.25,k.paint*3,0,cam,night)}
  if(this.H){const t=((time%FAST.every)+FAST.every)%FAST.every,i=Math.floor(time/FAST.every),s=t*FAST.v-200;if(s>0)this.train(this.H,i%2?1:-1,s,FAST.n,FAST.L,2.2,0,6,1,cam,night)}
  if(this.hill){const w=this.ways[1],h=this.hill;h.clear();for(const[k,d,t]of w.about(time))h.put(w.nose(k,d,t),d,t);h.draw(cam,night,murk,time,this);if(h.ear&&h.ear.d<this.nr){this.nr=h.ear.d;this.ear=h.ear}}
  this.ring=-1;for(const G of this.gates){const C=G.C,far=Math.hypot(cam.x-C.at[0],cam.z-C.at[2]);if(far>520)continue;const[b,ring]=G.bars(time),n=Math.floor(time/G.way.every+.5);if(ring>=0&&(this.ring<0||far<this.ring))this.ring=far
  C.arms.forEach((A,i)=>{const a=(1-b)*1.42,br=G.broke[i]===n,ca=Math.cos(a),sa=Math.sin(a),X=[A[3]*ca,sa,A[4]*ca],Y=[-A[3]*sa,ca,-A[4]*sa],l=br?A[5]*.22:A[5];this.put('bar',X,Y,l,.11*2,[A[0],A[1],A[2]],10);this.put('bar',[-X[0],-X[1],-X[2]],Y,1.1,.36*2,[A[0],A[1],A[2]],11);if(br)this.put('bar',[A[4],0,-A[3]],[0,1,0],A[5]*.74,.22,[A[0]+A[3]*A[5]*.5,C.at[1]+.10,A[2]+A[4]*A[5]*.5],10);
   if(!br)for(const u of[.5,.96]){const on=ring>=0&&(time*1.5%1<.5)===(u<.6);on&&this.glow(A[0]+X[0]*A[5]*u,A[1]+X[1]*A[5]*u+.12,A[2]+X[2]*A[5]*u,.30,2.6*(.5+night),.08,.05)}
   if(ring>=0){const w=(time*1.35%1)<.5?0:1,j=6+w*3;this.glow(A[j],A[j+1],A[j+2],.55,4.2*(.5+.8*night),.16,.08)}})}
  for(const k in K){const G=K[k];G.e.visible=G.n>0;G.q.instanceCount=G.n;if(G.n)for(const a of G.a){a.clearUpdateRanges();a.addUpdateRange(0,G.n*4);a.needsUpdate=true}}this.ge.visible=this.ng>0;this.ge.geometry.instanceCount=this.ng;if(this.ng)for(const a of this.G){a.clearUpdateRanges();a.addUpdateRange(0,this.ng*4);a.needsUpdate=true}}
 dispose(){if(this.hill)this.hill.dispose();for(const k in this.K)this.K[k].q.dispose();this.m.dispose();this.ge.geometry.dispose();this.gm.dispose()}
}
/** the bell at the crossing and the wheels of whatever runs by */
export class RailSound{
 constructor(snd){this.s=snd;this.n=0}
 get c(){return this.s.ctx}
 build(){const c=this.c,s=this.s;const g=this.g=s.G(0,s.car||s.sfx),lp=this.lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=900;lp.connect(g);const L=c.sampleRate*2|0,b=c.createBuffer(1,L,c.sampleRate),a=b.getChannelData(0);let q=0;for(let i=0;i<L;i++){const t=i/c.sampleRate,w=(t*2.1)%1,k=Math.exp(-w*16)+.8*Math.exp(-Math.max(0,w-.13)*18)*(w>.13?1:0);q+=(Math.random()*2-1-q)*.22;a[i]=q*(.55+1.5*k)}const z=this.z=c.createBufferSource();z.buffer=b;z.loop=true;z.connect(lp);z.start()}
 ding(v){const c=this.c,t=c.currentTime+.01,g=this.s.G(0,this.s.sfx);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+.004);g.gain.exponentialRampToValueAtTime(.0005,t+.34);for(const[f,a]of[[704,.6],[1061,.34],[1720,.16]]){const o=c.createOscillator(),m=this.s.G(a,g);o.frequency.value=f*(this.n%2?1:.985);o.connect(m);o.start(t);o.stop(t+.36)}this.n++}
 /** r: the railway or nothing; inside: in the cabin */
 frame(dt,r,inside,quiet){const c=this.c;if(!c||!this.s.ok)return;if(!r){if(this.g)this.g.gain.setTargetAtTime(0,c.currentTime,.1);return}if(!this.g)this.build();const e=r.ear,v=quiet||!e?0:(inside?.10:.17)*cl(1.3/(1+(e.d/16)**1.5),0,1);this.g.gain.setTargetAtTime(v,c.currentTime,.08);this.lp.frequency.setTargetAtTime(inside?520:cl(2600-(e?e.d:200)*14,420,2600),c.currentTime,.1)
  this.t=(this.t||0)-dt;if(!quiet&&r.ring>=0&&r.ring<170&&this.t<=0){this.t=.40;this.ding((inside?.07:.13)*cl(1.2/(1+(r.ring/14)**1.3),0,1))}}
}
