// The Pacific below the old coast road: a real wind sea, milky turquoise under the cliffs, surf on the rocks and on the pebble beach, the path of the sun or the moon, fishing lamps by night
import * as T from '../lib/three.module.min.js';
import {VCOM,FCOM} from './glsl.js';
const FAR='gl_Position.z=min(gl_Position.z,gl_Position.w*.999995);';
const SEA=`
uniform sampler2D uSho,uWv,uSkyT;uniform float uSkyR,uSkyK,uShift,uSun2;uniform vec4 uNr,uFr,uLp[6];uniform vec3 uCov;uniform vec4 uSwell;
/* what the typhoon sends: long hills of water, metres high and what they lean */
vec3 hill(vec2 p,float t){vec2 a=vec2(.82,.57),b=vec2(.31,.95),c=vec2(-.45,.89);float x=dot(p,a)*.105-t*1.02,y=dot(p,b)*.171-t*1.30+1.7,z=dot(p,c)*.262-t*1.61+.4;return uSwell.y*vec3(.62*sin(x)+.34*sin(y)+.17*sin(z),.62*.105*cos(x)*a+.34*.171*cos(y)*b+.17*.262*cos(z)*c);}
vec3 skyR(vec3 d,float l){float el=max(asin(clamp(d.y,-1.,1.))*57.29578-uShift,.12);vec3 e=textureLod(uSkyT,vec2(fract(atan(d.z,d.x)/(2.*PI)+uSkyR),1.-min(el,89.9)/90.),l).rgb;vec3 c=e/max(1.-e,vec3(.012))*uSkyK;float s=max(dot(d,uSunDir),0.);return mix(c,uFogA+uFogS*(pow(s,5.)*.35+pow(s,40.)*.8),smoothstep(2.5,-1.5,d.y*57.3)*.85);}
float cloudS(vec3 P){float h=smoothstep(.45,.62,uSunDir.y);if(h<.01)return 1.;vec2 p=P.xz-uTime*vec2(3.2,1.1);float n=vns(p/900.)*.58+vns(p/340.+7.)*.28+vns(p/120.+3.)*.14;return 1.-.45*h*smoothstep(.52,.66,n)*smoothstep(260.,900.,vZ);}
/* metres to the shore; b: 1 where it is a beach */
float shoreD(vec2 p,out float b){vec2 a=(p-uNr.xy)*uNr.z,f=(p-uFr.xy)*uFr.z;vec3 t=texture(uSho,a).rgb;float e=smoothstep(0.,.02,min(min(a.x,a.y),min(1.-a.x,1.-a.y)));t.r=(t.r-.08)/.92;float n=t.r*abs(t.r)*400.,g=texture(uSho,f).g;g=g*g*4000.;b=t.b*e;return mix(g,n>392.?max(g,392.):n,e);}
vec3 wv(vec2 q){vec3 t=texture(uWv,q).xyz;return vec3((t.xy*2.-1.)*.6,t.z);}
`;
/** a harbour: the same picture of the shore says where the water is quiet (0), where there is rock (a half) and where there is a beach (1) */
const QUIET=SEA.replace('b=t.b*e;','float w=mix(.5,t.b,e);gQ=sat(1.-2.*w);b=sat(2.*w-1.);').replace('float shoreD(','float gQ=0.;float shoreD(');
export function buildSea(sh,tex){const HB=!!tex.quiet,SEA_=HB?QUIET:SEA;
 const U=Object.assign({},sh,{uSho:{value:tex.shore},uWv:{value:tex.wave},uSkyT:tex.sky.uSkyT,uSkyR:tex.sky.uSkyR,uSkyK:tex.sky.uSkyK,uShift:tex.sky.uShift,uNr:{value:new T.Vector4(...tex.nr,0)},uFr:{value:new T.Vector4(...tex.fr,0)},uLp:{value:Array.from({length:6},()=>new T.Vector4(0,-1,0,0))}});
 // rings round the camera, wider and wider, out to the horizon
 const P=[0,0,0],I=[],m=72;let r=2.5,n=0;while(r<64000){for(let i=0;i<m;i++){const a=(i+(n&1)*.5)/m*Math.PI*2;P.push(Math.cos(a)*r,0,Math.sin(a)*r);}n++;r*=1.185;}
 for(let i=0;i<m;i++)I.push(0,1+(i+1)%m,1+i);for(let k=0;k<n-1;k++)for(let i=0;i<m;i++){const a=1+k*m+i,b=1+k*m+(i+1)%m,c=a+m,d=b+m;if(k&1)I.push(a,d,c,a,b,d);else I.push(a,b,c,b,d,c);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(P),3));g.setIndex(I);
 const mt=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,side:T.DoubleSide,vertexShader:VCOM+`uniform float uTime;in vec3 position;${HB?'\n#define HARBOUR\n':''}${SEA_.slice(0,SEA_.indexOf('vec3 skyR('))}void main(){vec3 w=(modelMatrix*vec4(position,1.)).xyz;w.y+=.10*sin(uTime*.52)+uSwell.x;if(uSwell.y>.01){float r=distance(w.xz,cameraPosition.xz),q=1.-smoothstep(170.,460.,r);
#ifdef HARBOUR
vec2 a=(w.xz-uNr.xy)*uNr.z;if(min(min(a.x,a.y),min(1.-a.x,1.-a.y))>.02)q*=mix(.20,1.,smoothstep(.05,.45,textureLod(uSho,a,0.).b));
#endif
if(q>.001)w.y+=hill(w.xz,uTime).x*q;}place(w);${FAR}}`,fragmentShader:FCOM+(HB?'\n#define HARBOUR\n':'')+SEA_+`
 void main(){vec2 p=vW.xz;float t=uTime,z=vZ,b;float ds=shoreD(p,b);float Gs=uSwell.y;if(uSwell.z>0.)ds=ds<0.?(ds+uSwell.z)*6./uSwell.z:6.+ds*.92;vec3 V=normalize(cameraPosition-vW);if(ds<-1.2){fin(vec3(.022,.030,.014)*shI(vec3(0.,1.,0.)),vW);return;}ds=max(ds,0.);
  float w1=vns(p/95.+vec2(t*.010,0.)),w2=vns(p/310.+3.),w3=vns(p/27.-t*.02);
  // four sizes of the same sea, turned and running at their own speed
  vec2 r1=vec2(p.x*.82-p.y*.57,p.x*.57+p.y*.82),r2=vec2(p.x*.31+p.y*.95,-p.x*.95+p.y*.31),r3=vec2(-p.x*.71+p.y*.70,-p.x*.70-p.y*.71);
  vec3 a1=wv(p/17.+vec2(.040,.021)*t),a2=wv(r1/43.+vec2(.022,-.012)*t),a3=wv(r2/131.+vec2(-.011,.013)*t),a4=wv(r3/520.+vec2(.004,.005)*t);
  float calm=mix(.55,1.,smoothstep(0.,90.,ds)),nr=1.-smoothstep(500.,4200.,z);
  vec2 s=(a1.xy*.42+vec2(a2.x*.82+a2.y*.57,-a2.x*.57+a2.y*.82)*.50+vec2(a3.x*.31-a3.y*.95,a3.x*.95+a3.y*.31)*.42+vec2(-a4.x*.71-a4.y*.70,a4.x*.70-a4.y*.71)*.30)*calm*(.85+.35*w2);
#ifdef HARBOUR
  s=mix(s,(a1.xy*.16+vec2(a2.x*.82+a2.y*.57,-a2.x*.57+a2.y*.82)*.10)*(.6+.5*w3),gQ);
#endif
  vec3 H3=vec3(0.);if(Gs>.01){H3=hill(p,t);float q=1.-smoothstep(900.,2600.,z);s=s*(1.+.75*Gs)-H3.yz*q*3.2*calm;}
  vec3 M=normalize(vec3(-s.x,1.,-s.y));
  // the water itself: chalk and marble dust make it milky under the cliffs, then a clear line, then the deep
  float d=ds+(w1-.5)*70.*smoothstep(0.,60.,ds)+(w2-.5)*150.*smoothstep(30.,200.,ds)+(w3-.5)*12.;
  vec3 wt=mix(vec3(.200,.330,.290),vec3(.050,.245,.245),smoothstep(4.,85.,d));wt=mix(wt,vec3(.012,.112,.160),smoothstep(70.,210.,d));wt=mix(wt,vec3(.0045,.034,.078),smoothstep(190.,620.,d));wt=mix(wt,vec3(.0028,.020,.055),smoothstep(700.,3600.,ds));
  wt*=.84+.32*w2;wt=mix(wt,wt*vec3(1.25,1.18,1.08),smoothstep(.55,.8,vns(vec2(dot(p,vec2(.8,-.6))/60.,dot(p,vec2(.6,.8))/420.)+t*.004))*.5);
#ifdef HARBOUR
  wt=mix(wt,mix(vec3(.006,.024,.026),vec3(.013,.036,.032),w3*.6+w1*.4),gQ*.92);
#endif
  if(Gs>.01){/* churned up: sand and rain near the shore, slate grey further out */wt=mix(wt,mix(vec3(.105,.100,.075),vec3(.030,.052,.056),smoothstep(10.,150.,ds)),.80*Gs);wt*=1.+.35*H3.x;}
  float cs=cloudS(vW);vec3 up=vec3(0.,1.,0.);vec3 c=wt*(shI(up)+uSunCol*max(uSunDir.y,0.)*.34*cs);
  // light shining through the crests
  c+=wt*uSunCol*cs*pow(sat(dot(-V,uSunDir)*.5+.5),3.)*sat(a2.z*1.6-.45)*.22*nr;
  float cm=max(dot(M,V),.02),fr=.02+.98*pow(1.-cm,5.);float far=smoothstep(300.,5000.,z);fr=mix(fr,min(fr,.55),.35+.55*far);
  vec3 R=reflect(-V,M);R.y=abs(R.y)+.035+.07*far;R=normalize(R);vec3 sk=skyR(R,3.6);
  // close under the wall the water mirrors dark rock and not the sky
  sk=mix(sk,sk*vec3(.34,.38,.36),smoothstep(120.,8.,ds)*(1.-b)*.75*smoothstep(.75,.15,R.y));c=mix(c,sk,fr);
  // the path of the sun or the moon
  vec3 H=normalize(V+uSunDir);float dn=max(dot(H,M),.0),dm=max(H.y,.0);float A1=mix(.0065,.030,far),t1=(1.-dn*dn)/max(dn*dn,.0001),D1=exp(-t1/A1)/(PI*A1*pow(max(dn,.05),4.));float A2=.036,t2=(1.-dm*dm)/max(dm*dm,.0001),D2=exp(-t2/A2)/(PI*A2*pow(max(dm,.05),4.));
  float F=.02+.98*pow(1.-max(dot(V,H),0.),5.);float gl=mix(D1,D2*(1.+.9*(a3.z-.3)+.8*(a2.z-.35)),far);float G=F*gl/(4.*max(V.y,.035)),cp=mix(5.,.30,far);c+=uSunCol*cs*G/(1.+G/cp)*.85;
  // lamps of the fishing boats
  if(uNight>.2)for(int i=0;i<6;i++){if(uLp[i].w<=0.)continue;vec3 l=uLp[i].xyz-vW;float d2=dot(l,l);l*=inversesqrt(d2);vec3 h=normalize(V+l);float q=max(dot(h,normalize(mix(up,M,.55))),.01),tt=(1.-q*q)/(q*q);c+=vec3(1.,.97,.82)*uLp[i].w*exp(-tt/.022)/(PI*.022*q*q*q*q)*(.02+.98*pow(1.-max(dot(V,h),0.),5.))/(4.*max(V.y,.05))/(d2+400.)*uNight;}
  // fireworks over the harbour: every wave that leans the right way carries a piece of them
  if(uFwK>0.){/* drawn out towards the eye, narrow across it */vec2 e=normalize(V.xz);float sp=.22+1.9*smoothstep(.40,.74,a2.z*.55+a1.z*.45);for(int i=0;i<3;i++){vec3 l=uFwP[i].xyz-vW;float d2=dot(l,l);l*=inversesqrt(d2);vec3 h=normalize(V+l);vec2 hs=h.xz/max(h.y,.05)+M.xz*.9;float q=dot(hs,e),u=dot(hs,vec2(-e.y,e.x));c+=uFwC[i].rgb*exp(-q*q/.46-u*u/(.024+.45*uFwP[i].w*uFwP[i].w/d2))*.40*sp*(3.4e5/(d2+2.2e5));}}
  // foam: the swell breaks white on the rocks and runs up the beach in lines
  float pt=a1.z*.55+a2.z*.45,sw=.5+.5*sin(t*.58-ds*.10+w1*9.+w2*14.);float wd=mix(3.5,11.,vns(p/34.+9.))*(.55+.75*sw);float fo=smoothstep(wd,wd*.25,ds+(w3-.5)*6.)*(1.-b*.6);fo=max(fo*smoothstep(.16,.52,pt+fo*.34),smoothstep(2.4,.3,ds)*.85);
  float tr=smoothstep(46.,8.,ds+(w1-.5)*34.)*smoothstep(.46,.72,pt*.75+w3*.35+.12*sw)*.62;fo=max(fo,tr*(1.-b*.5));
  if(b>.05)for(int i=0;i<3;i++){float ph=fract(t*.060+float(i)*.3333+w2*.35),x=74.*pow(1.-ph,1.3)-1.,q=x-ds-(w3-.5)*9.-(w1-.5)*16.,wi=mix(1.2,7.5,ph);float l=smoothstep(-wi*.22,0.,q)*smoothstep(wi*2.2,0.,q)*smoothstep(0.,.18,ph);fo=max(fo,b*l*smoothstep(.24,.56,pt+.16));}
  if(Gs>.01){/* white horses on every crest, and foam drawn out along the wind */vec2 u=vec2(dot(p,uWind.xy),dot(p,vec2(-uWind.y,uWind.x)));float cr=a3.z*.50+a2.z*.36+.20*H3.x/max(Gs,.1);fo=max(fo,Gs*smoothstep(.56,.84,cr+.18*(a1.z-.4))*(.55+.45*a1.z*1.6)*(1.-.55*far));float sk=vns(vec2(u.x*.035-t*.10,u.y*.42+1.5*vns(u*.03)))*.6+vns(vec2(u.x*.09-t*.2,u.y*1.1))*.4;fo=max(fo,Gs*smoothstep(.62,.86,sk)*.34*(1.-smoothstep(260.,900.,z)));fo=max(fo,Gs*(1.-b*.3)*smoothstep(26.,3.,ds+(w3-.5)*14.)*smoothstep(.22,.55,pt+.2));}
  fo=max(fo,smoothstep(.70,.92,a3.z*.62+a2.z*.46)*smoothstep(120.,420.,ds)*.55*smoothstep(.5,.75,w2)*(1.-far));
#ifdef HARBOUR
  fo*=1.-gQ;
#endif
  c=mix(c,vec3(.74,.78,.78)*(shI(up)*.95+uSunCol*max(uSunDir.y,.12)*.33*cs),sat(fo)*.93);fin(c,vW);}`});
 const q=new T.Mesh(g,mt);q.frustumCulled=false;q.renderOrder=15;q.matrixAutoUpdate=false;q.matrixWorldAutoUpdate=false;
 // ---- boats: small white ones by day, by night only their lamps -------------------------------------------------------------------------------------
 const B=tex.boats||[],group=new T.Group();group.add(q);
 {const V=[],N=[],K=[],J=[];const quad=(a,b,c,d,k)=>{const o=V.length/3,u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[d[0]-a[0],d[1]-a[1],d[2]-a[2]];let x=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const L=Math.hypot(...x)||1;x=x.map(e=>e/L);for(const e of[a,b,c,d]){V.push(...e);N.push(...x);K.push(k);}J.push(o,o+1,o+2,o,o+2,o+3);};
  const S=[[-5.4,1.55,1.5],[-3.,1.8,1.25],[0,1.85,1.2],[3.2,1.45,1.5],[5.4,.62,1.95],[6.7,.04,2.35]];for(let i=0;i<S.length-1;i++){const[x0,w0,h0]=S[i],[x1,w1,h1]=S[i+1];for(const s of[-1,1]){quad([x0,h0,s*w0],[x1,h1,s*w1],[x1,-.4,s*w1*.6],[x0,-.4,s*w0*.72],0);quad([x0,h0,s*w0],[x1,h1,s*w1],[x1,h1-.16,s*w1*1.03],[x0,h0-.16,s*w0*1.03],1);}quad([x0,h0-.35,-w0],[x0,h0-.35,w0],[x1,h1-.35,w1],[x1,h1-.35,-w1],2);}quad([-5.4,1.5,-1.55],[-5.4,1.5,1.55],[-5.4,-.4,1.1],[-5.4,-.4,-1.1],0);
  const bx=(x0,x1,y0,y1,w,k)=>{quad([x0,y0,w],[x1,y0,w],[x1,y1,w*.94],[x0,y1,w*.94],k);quad([x0,y0,-w],[x1,y0,-w],[x1,y1,-w*.94],[x0,y1,-w*.94],k);quad([x1,y0,-w],[x1,y0,w],[x1-.25,y1,w*.94],[x1-.25,y1,-w*.94],k);quad([x0,y0,-w],[x0,y0,w],[x0,y1,w*.94],[x0,y1,-w*.94],k);quad([x0-.2,y1,-w],[x1+.1,y1,-w],[x1+.1,y1,w],[x0-.2,y1,w],k===3?0:k);};bx(-2.8,.9,1.0,2.35,1.15,0);bx(-2.6,.75,2.35,3.0,1.05,3);bx(-2.7,.8,3.0,3.15,1.2,0);bx(-1.2,-1.05,3.1,6.2,.07,3);bx(3.0,3.12,1.2,4.6,.06,3);
  const G=new T.InstancedBufferGeometry();G.setAttribute('position',new T.BufferAttribute(new Float32Array(V),3));G.setAttribute('aN',new T.BufferAttribute(new Float32Array(N),3));G.setAttribute('aK',new T.BufferAttribute(new Float32Array(K),1));G.setIndex(J);const A=[],C=[];B.forEach(([x,z,a,v,k],i)=>{A.push(x,z,a,v);C.push(...[[.10,.32,.62],[.62,.10,.07],[.08,.42,.30],[.78,.52,.08]][i%4],k);});G.setAttribute('iA',new T.InstancedBufferAttribute(new Float32Array(A),4));G.setAttribute('iB',new T.InstancedBufferAttribute(new Float32Array(C),4));G.instanceCount=B.length;
  const PO=`uniform float uTime,uNight;uniform vec4 uSwell;in vec4 iA,iB;vec3 seat(out vec2 f){float a=iA.z+.10*sin(uTime*.05+iB.w*3.);f=vec2(cos(a),sin(a));return vec3(iA.x+f.x*iA.w*uTime,.22*sin(uTime*.9+iB.w*7.)*(1.+4.*uSwell.y)+uSwell.x,iA.y+f.y*iA.w*uTime);}`;
  const bm=new T.Mesh(G,new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,side:T.DoubleSide,vertexShader:VCOM+`in vec3 position,aN;in float aK;${PO}out vec3 vN;out vec3 vC;void main(){vec2 f;vec3 o=seat(f);float s=iB.w>4.5?6.5:1.15,ro=.06*sin(uTime*1.1+iB.w*5.),pi_=.03*sin(uTime*.8+iB.w*2.);vec3 q=position*s;q.y+=q.x*pi_+q.z*ro;vec3 r=vec3(-f.y,0.,f.x),d=vec3(f.x,0.,f.y);vN=d*aN.x+vec3(0.,aN.y,0.)+r*aN.z;vC=aK<.5?(iB.w>4.5&&position.y<1.3?iB.rgb*.7:vec3(.74,.76,.76)):aK<1.5?iB.rgb:aK<2.5?vec3(.28,.26,.22):vec3(.05,.07,.08);place(o+d*q.x+vec3(0.,q.y,0.)+r*q.z);${FAR}}`,fragmentShader:FCOM+`in vec3 vN,vC;void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);if(dot(N,V)<0.)N=-N;vec3 c=vC*shI(N)+uSunCol*lit(uSunDir,N,V,vC,.45,.04);fin(c,vW);}`}));bm.frustumCulled=false;bm.renderOrder=17;bm.matrixAutoUpdate=false;bm.userData.lite=true;group.add(bm);
  // lamps: a ball of light on the mast, seen for miles
  const L=new T.InstancedBufferGeometry();L.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));L.setIndex([0,1,2,0,2,3]);L.setAttribute('iA',G.attributes.iA);L.setAttribute('iB',G.attributes.iB);L.instanceCount=B.length;
  const lm=new T.Mesh(L,new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,vertexShader:VCOM+`in vec3 position;${PO}out vec2 vU;flat out float vK;void main(){vec2 f;vec3 o=seat(f);o.y+=iB.w>4.5?26.:7.;vec3 e=o-cameraPosition;float d=length(e);vec3 r=normalize(cross(e,vec3(0.,1.,0.))),u=normalize(cross(r,e));float s=max(5.,d*.0135);vU=position.xy;vK=(iB.w>4.5?.35:1.)*uNight*uNight/(1.+d*.00016);place(o+(r*position.x+u*position.y)*s);${FAR}if(uNight<.1)gl_Position=vec4(2.,2.,2.,1.);}`,fragmentShader:FCOM+`in vec2 vU;flat in float vK;void main(){float r=dot(vU,vU);if(r>1.)discard;float g=1.-r;oC=vec4(vec3(1.,.96,.80)*(g*g*g*.42+smoothstep(.030,.0,r)*7.)*vK,0.);}`}));lm.frustumCulled=false;lm.renderOrder=60;lm.matrixAutoUpdate=false;lm.userData.lite=true;group.add(lm);}
 /** lamps on the quays and what the water makes of them: a broken streak from the foot of every lamp toward whoever looks */
 group.userData.shine=list=>{const n=list.length;if(!n)return;const G=new T.InstancedBufferGeometry(),A=new Float32Array(n*4),C=new Float32Array(n*4);list.forEach((q,i)=>{A.set(q.slice(0,4),i*4);C.set([q[4],q[5],q[6],i*.618%1],i*4);});G.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,0,0,1,0,0,1,1,0,-1,1,0]),3));G.setIndex([0,1,2,0,2,3]);G.setAttribute('iA',new T.InstancedBufferAttribute(A,4));G.setAttribute('iC',new T.InstancedBufferAttribute(C,4));G.instanceCount=n;
  const m=new T.Mesh(G,new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-8,
   vertexShader:VCOM+`in vec3 position;in vec4 iA,iC;uniform float uNight;uniform vec4 uSwell;out vec2 vU;out vec3 vK;flat out float vS;void main(){vec3 L=iA.xyz;vec2 d=cameraPosition.xz-L.xz;float D=length(d),H=max(cameraPosition.y,.6);d/=max(D,.01);float r=D*L.y/(L.y+H),a=r*.42,b=min(D*.97,r*2.1+3.);float w=.28+.012*D;vec2 s=vec2(-d.y,d.x);vU=vec2(position.x,position.y);vS=iC.w;vK=iC.rgb*iA.w*uNight*smoothstep(420.,160.,D)*smoothstep(.0,.05,uNight);vec2 q=L.xz+d*mix(a,b,position.y)+s*position.x*w;place(vec3(q.x,.05+uSwell.x+.25*uSwell.y,q.y));if(uNight<.05||D>420.)gl_Position=vec4(2.,2.,2.,1.);}`,
   fragmentShader:FCOM+`in vec2 vU;in vec3 vK;flat in float vS;void main(){float y=vU.y,e=smoothstep(0.,.30,y)*smoothstep(1.,.42,y);vec2 p=vW.xz;float n=vns(p*vec2(1.3,1.3)+vec2(uTime*.9,vS*40.))*.6+vns(p*3.1-uTime*1.3+vS*9.)*.4,x=vU.x+(n-.5)*.9;float g=exp(-x*x*5.)*e*smoothstep(.30,.62,n+.10*e);oC=vec4(min(vK*g*.55,vec3(2.2)),0.);}`}));m.frustumCulled=false;m.renderOrder=16;m.matrixAutoUpdate=false;m.userData.lite=true;m.name='shine';group.add(m);return m;};
 return{group,U,update(cam,time){const e=q.matrix.elements;e[12]=cam.position.x;e[14]=cam.position.z;q.matrixWorld.copy(q.matrix);let j=0;for(const[x,z,a,v,k]of B){if(j>5)break;if(k>4.5)continue;const h=a+.10*Math.sin(time*.05+k*3);U.uLp.value[j++].set(x+Math.cos(h)*v*time,7,z+Math.sin(h)*v*time,2.6e4);}},dispose(){}};}
