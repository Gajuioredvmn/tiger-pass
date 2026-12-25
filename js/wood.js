// What hangs in the air of the forest road: sun between the trunks, the cones of lamps in the fog and the glow round every light, fireflies, and the petals of the cherry trees
import * as T from '../lib/three.module.min.js';
import {VCOM,FCOM} from './glsl.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v,ss=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);},rnd=Math.random;
const ADD={transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor};
// how much of a light gets through the cloud to the eye; the same closed form as belt() in glsl.js, without its drifting banks
const SEEN=`uniform vec4 uLay,uLayC;float seen(vec3 w){if(uLayC.w<=0.)return 1.;float c=cameraPosition.y,d=distance(w,cameraPosition),dy=w.y-c;vec4 q=(vec4(c,w.y,c,w.y)-uLay.xxyy)/uLay.z,g=max(q,0.)+log(1.+exp(-abs(q)));vec2 G=uLay.z*(g.xy-g.zw);float t=abs(dy)>.4?d*(G.y-G.x)/dy:d*(1./(1.+exp(-q.x))-1./(1.+exp(-q.z)));return mix(1.,exp(-max(t,0.)*uLay.w),uLayC.w);}
 float cloud(float y){vec2 q=(y-uLay.xy)/uLay.z;return clamp(1./(1.+exp(-q.x))-1./(1.+exp(-q.y)),0.,1.);}`;
// a ribbon that turns its flat side to you: foot and width, axis and width at the far end, colour and kind
const RV=VCOM+SEEN+`in vec2 position;in vec4 iF,iD,iK;out vec2 vQ;out vec2 vE;flat out vec4 vK;void main(){vec3 p=iF.xyz+iD.xyz*position.y,a=normalize(iD.xyz),V=cameraPosition-p,S=cross(a,V);float l=length(S),d=max(length(V),.01);S/=max(l,1e-3);vE=vec2(smoothstep(.05,.34,l/d)*seen(p),cloud(p.y));vQ=position;vK=iK;place(p+S*position.x*mix(iF.w,iD.w,position.y));}`;
const RF=FCOM+`in vec2 vQ;in vec2 vE;flat in vec4 vK;void main(){float e=max(1.-vQ.x*vQ.x,0.),k;vec3 c;vec3 v=vW-cameraPosition;float d=length(v);
 if(vK.w<.5){/* sun between two crowns: dust and mist drift through it */e*=e*e;float n=.28+.86*vns(vec2(vQ.x*1.9+vK.x*31.,vQ.y*4.6-uTime*.05+vK.x*17.))+.34*vns(vec2(vQ.x*6.7+vK.x*71.,vQ.y*1.4));k=e*n*smoothstep(0.,.05,vQ.y)*(1.-smoothstep(vK.y,1.,vQ.y))*smoothstep(1.6,8.,d)*(1.-smoothstep(80.,140.,d));c=uSunCol*(.34+1.9*pow(max(dot(v/d,uSunDir),0.),4.))*(.0045+.029*smoothstep(0.,.45,vE.y))*vK.z;}
 else{/* a lamp in the fog */float x=vQ.y*vQ.y;k=e*e*(1.-vQ.y)*(1.-vQ.y)/(1.+26.*x)*smoothstep(.9,3.4,d);c=vK.rgb;}
 oC=vec4(c*k*vE.x,0.);}`;
const GV=VCOM+SEEN+`in vec2 position;in vec4 iP,iK;out vec2 vQ;flat out vec4 vK;void main(){vec3 v=cameraPosition-iP.xyz,f=normalize(v),s=normalize(cross(vec3(0,1,0),f)),u=cross(f,s);vQ=position;float k=seen(iP.xyz);vK=vec4(iK.rgb*mix(k,sqrt(k),.45),iK.w);place(iP.xyz+f*.30+(s*position.x+u*position.y)*iP.w);}`;
const GF=FCOM+`in vec2 vQ;flat in vec4 vK;void main(){float r=length(vQ);if(r>1.)discard;oC=vec4(vK.rgb*(exp(-r*r*240.*vK.w)*1.6+exp(-r*7.)*.34*(1.-r)+(1.-r)*(1.-r)*.05*vK.w),0.);}`;
const BOX='78.';
const FV=VCOM+SEEN+`in vec2 position;in vec4 iS;uniform float uTime;uniform vec4 uAt;out vec2 vQ;out float vK;void main(){float t=uTime*(.22+.2*iS.w);vec2 h=iS.xz*${BOX}+vec2(sin(t*1.7+iS.x*40.)+.6*sin(t*3.1+iS.z*20.),cos(t*1.3+iS.w*30.)+.5*cos(t*2.7+iS.y*50.))*1.4,q=mod(h-uAt.xz+${BOX}*.5,${BOX})-${BOX}*.5;vec3 p=vec3(uAt.x+q.x,uAt.y+.30+3.*iS.y*iS.y+.35*sin(t*2.3+iS.x*9.),uAt.z+q.y);
 // each has its own rhythm: a slow swell, a pause
 float d=distance(p,cameraPosition),b=smoothstep(.05,.8,sin(uTime*(1.2+1.1*iS.w)+iS.z*60.));vK=b*uAt.w*(1.-smoothstep(27.,38.,length(q)))*smoothstep(1.7,3.6,d)*seen(p);vQ=position;vec3 f=normalize(cameraPosition-p),s=normalize(cross(vec3(0,1,0),f));place(p+(s*position.x+cross(f,s)*position.y)*max(.085,d*.0042));}`;
const FF=FCOM+`in vec2 vQ;in float vK;void main(){float r=length(vQ);if(r>1.||vK<.01)discard;oC=vec4(vec3(.62,1.,.16)*vK*(exp(-r*r*30.)*2.6+exp(-r*5.)*(1.-r)*.55),0.);}`;
const dyn=(q,n,m)=>{const b=new T.InstancedBufferAttribute(new Float32Array(m*4),4);b.setUsage(T.DynamicDrawUsage);q.setAttribute(n,b);return b;};
const big=()=>new T.Sphere(new T.Vector3(),1e5);
export class Wood{
 constructor(pk,sh,lamps){const h=pk.h;this.sh=sh;const g=this.g=new T.Group();g.matrixAutoUpdate=false;this.beams={};for(const k in h.beams)this.beams[k]=pk.get(h.beams[k][1]);this.cherry=pk.get(h.cherry[1]);this.lamps=(lamps||[]).filter(l=>l[0]!=='tun'&&Math.abs(l[2])>4);
  const mk=(q,vs,fs,un,ro)=>{q.boundingSphere=big();const m=new T.Mesh(q,new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:un,vertexShader:vs,fragmentShader:fs,...ADD}));m.frustumCulled=false;m.matrixAutoUpdate=false;m.renderOrder=ro;g.add(m);return m;};
  {const q=new T.InstancedBufferGeometry(),p=[],ix=[];for(let i=0;i<9;i++){p.push(-1,i/8,1,i/8);if(i)ix.push(i*2-2,i*2-1,i*2,i*2-1,i*2+1,i*2);}q.setAttribute('position',new T.BufferAttribute(new Float32Array(p),2));q.setIndex(ix);this.rib={q,a:['iF','iD','iK'].map(n=>dyn(q,n,130)),n:0,max:130,m:mk(q,RV,RF,sh,44)};}
  const quad=()=>{const q=new T.InstancedBufferGeometry();q.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,1,-1,1,1,-1,1]),2));q.setIndex([0,1,2,0,2,3]);return q;};
  {const q=quad();this.glo={q,a:['iP','iK'].map(n=>dyn(q,n,64)),n:0,max:64,m:mk(q,GV,GF,sh,46)};this.glo.m.layers.enable(3);}
  {const q=quad(),N=280,s=new Float32Array(N*4);for(let i=0;i<s.length;i++)s[i]=rnd();q.setAttribute('iS',new T.InstancedBufferAttribute(s,4));q.instanceCount=N;this.fly=mk(q,FV,FF,{...sh,uAt:{value:new T.Vector4(0,0,0,0)}},45);}
  this.pt=0;this.near=[];this.nt=0;}
 begin(){this.rib.n=this.glo.n=0;}
 /** s: size of the halo in metres; k: strength; f: how foggy it is (a sharp point in clear air, a wide ball in fog) */
 glow(x,y,z,s,r,g,b,k,f){const G=this.glo;if(G.n>=G.max||k<.01)return;const j=G.n++*4;G.a[0].array.set([x,y,z,s*(1+2.6*f)],j);G.a[1].array.set([r*k,g*k,b*k,1/(1+1.6*f)],j);}
 cone(x,y,z,dx,dy,dz,w0,w1,r,g,b){const R=this.rib;if(R.n>=R.max)return;const j=R.n++*4;R.a[0].array.set([x,y,z,w0],j);R.a[1].array.set([dx,dy,dz,w1],j);R.a[2].array.set([r,g,b,1],j);}
 /** o: hour, murk (how deep in the cloud), the cars on screen and their lamps, where the driver is */
 frame(cam,o){const sh=this.sh,p=cam.position,night=sh.uNight.value,murk=o.murk,R=this.rib,e=cam.matrixWorld.elements,fx=-e[8],fy=-e[9],fz=-e[10];
  // beams of the sun
  const B=this.beams[o.tod],sun=sh.uSunDir.value;if(B&&o.beams!==false)for(let i=0;i<B.length&&R.n<R.max-10;i+=5){const x=B[i]-p.x,y=B[i+1]-p.y,z=B[i+2]-p.z,d2=x*x+y*y+z*z;if(d2>19600||x*fx+y*fy+z*fz<-14)continue;const j=R.n++*4,L=B[i+4],w=B[i+3],h=(i*.61803)%1;R.a[0].array.set([B[i],B[i+1],B[i+2],w],j);R.a[1].array.set([sun.x*L,sun.y*L,sun.z*L,w*1.05],j);R.a[2].array.set([h,.30+.25*h,.65+.7*((h*7.3)%1),0],j);}
  // lamps of the two cars
  const fog=Math.max(murk,night*.10),v=this._v||(this._v=new T.Vector3());for(const c of o.cars){const m=c.cv.body.matrixWorld,q=c.cv.geo,E=m.elements,S=Math.hypot(E[0],E[1],E[2]);if(c.head>0)for(const s of[-1,1]){v.set(q.head[0]+.04,q.head[1],q.head[2]*s).applyMatrix4(m);const k=c.head*fog*(.10+.42*night),X=E[0]/S,Y=E[1]/S-.03,Z=E[2]/S;if(!c.own)this.cone(v.x,v.y,v.z,X*17,Y*17,Z*17,.09,2.1,k,k*.94,k*.82);const dx=p.x-v.x,dy=p.y-v.y,dz=p.z-v.z,D=Math.hypot(dx,dy,dz)||1,f=ss(-.05,.7,(X*dx+Y*dy+Z*dz)/D);this.glow(v.x+X*.1,v.y,v.z+Z*.1,.85,1,.93,.80,c.head*f*(night*1.0+murk*1.5*(1-.7*night)),murk);}
   if(c.tail>0&&!c.own&&murk>.05)for(const s of[-1,1]){v.set(q.tail[0]-.05,q.tail[1],q.tail[2]*s).applyMatrix4(m);const dx=p.x-v.x,dz=p.z-v.z,D=Math.hypot(dx,dz)||1,f=ss(-.1,.6,-(E[0]*dx+E[2]*dz)/D/S);this.glow(v.x,v.y,v.z,.62,1,.07,.03,f*murk*(1.1*c.tail+1.9*c.brake)*(1-.80*night),murk*.8);}}
  // street lamps wear a halo in the cloud
  if(night>.15||murk>.3)for(const l of this.lamps){const x=l[3]-p.x,y=l[4]-p.y,z=l[5]-p.z;if(x*x+y*y+z*z>16000||x*fx+y*fy+z*fz<-2)continue;this.glow(l[3],l[4],l[5],l[0]==='pole'?1.5:.8,l[6],l[7],l[8],Math.max(night,murk*.8)*(l[0]==='pole'?1.5:.7),murk);}
  for(const G of[R,this.glo]){G.m.visible=G.n>0;G.q.instanceCount=G.n;if(G.n)for(const a of G.a){a.clearUpdateRanges();a.addUpdateRange(0,G.n*4);a.needsUpdate=true;}}
  // fireflies: warm nights in the forest, not in the thick of the cloud and not over the tea
  const s=o.at.s,F=ss(.45,.85,night)*(ss(150,240,s)*(1-ss(1720,1950,s))+ss(2880,2960,s)*(1-ss(3330,3420,s)));this.fly.visible=F>.02;this.fly.material.uniforms.uAt.value.set(o.at.x,o.at.y,o.at.z,F);
  // petals
  if((this.nt-=o.dt)<0){this.nt=.4;const C=this.cherry;this.near.length=0;for(let i=0;i<C.length;i+=5){const x=C[i]-p.x,z=C[i+2]-p.z,d=x*x+z*z;if(d<2300&&x*fx+z*fz>-6)this.near.push(i);}}
  const n=this.near.length;this.pink=ss(0,2,n);if(n&&o.fx&&o.dt>0){this.pt+=o.dt*Math.min(17,4*n);while(this.pt>1){this.pt-=1;const i=this.near[rnd()*n|0],C=this.cherry,q=C[i+3],a=rnd()*6.283,r=3.0*q*Math.sqrt(rnd());o.fx.petal(C[i]+Math.cos(a)*r,C[i+1]+(3.0+2.6*rnd())*q,C[i+2]+Math.sin(a)*r,.9+rnd()*1.1,.35*rnd(),.5+rnd()*.8,C[i+1]+.03,C[i+4]>.5);}if(this.pt>1)this.pt=0;}}
 dispose(){for(const m of this.g.children){m.geometry.dispose();m.material.dispose();}}
}
