// The river of the basin: broad, slow, green with silt. What it shows upside down is worked out: the sky, and along the far bank the blocks of flats, by night with their windows lit
import * as T from '../lib/three.module.min.js';
import {VCOM,FCOM} from './glsl.js';
/** r: {y: level, w: half its width, d: how far behind the water the houses begin, p: [x,z,x,z,…] its middle} */
export function riverOf(sh,sky,r){
 const n=r.p.length/2,P=[],C=[],N=[],I=[],L=[-1,-.6,0,.6,1];let s=0;
 for(let i=0;i<n;i++){const a=Math.max(0,i-1),b=Math.min(n-1,i+1),x=r.p[2*i],z=r.p[2*i+1];let tx=r.p[2*b]-r.p[2*a],tz=r.p[2*b+1]-r.p[2*a+1];const l=Math.hypot(tx,tz);tx/=l;tz/=l;if(i)s+=Math.hypot(x-r.p[2*i-2],z-r.p[2*i-1]);
  L.forEach((u,j)=>{P.push(x-tz*u*r.w,r.y,z+tx*u*r.w);C.push(u*r.w,s);N.push(-tz,tx);if(i&&j){const o=i*5+j;I.push(o,o-1,o-6,o,o-6,o-5);}});}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(P),3));g.setAttribute('aC',new T.BufferAttribute(new Float32Array(C),2));g.setAttribute('aN',new T.BufferAttribute(new Float32Array(N),2));g.setIndex(I);
 const U=Object.assign({},sh,{uSkyT:sky.uSkyT,uSkyR:sky.uSkyR,uSkyK:sky.uSkyK,uShift:sky.uShift,uBk:{value:r.d}});
 const m=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,side:T.DoubleSide,vertexShader:VCOM+`in vec3 position;in vec2 aC,aN;out vec2 vC,vB;void main(){vC=aC;vB=aN;place(position);gl_Position.z=min(gl_Position.z,gl_Position.w*.999995);}`,
  fragmentShader:FCOM+`uniform sampler2D uSkyT;uniform float uSkyR,uSkyK,uShift,uBk;in vec2 vC,vB;
  vec3 skyR(vec3 d,float l){float el=max(asin(clamp(d.y,-1.,1.))*57.29578-uShift,.12);vec3 e=textureLod(uSkyT,vec2(fract(atan(d.z,d.x)/(2.*PI)+uSkyR),1.-min(el,89.9)/90.),l).rgb;return e/max(1.-e,vec3(.012))*uSkyK;}
  void main(){vec3 V=normalize(cameraPosition-vW);vec2 p=vW.xz;float t=uTime,nr=1.-smoothstep(40.,520.,vZ);
   /* wind on slow water: small waves, and streaks where there is none */float calm=smoothstep(.38,.66,vns(vec2(vC.y*.006-t*.004,vC.x*.030)));
   vec2 r=(vec2(vns(p*1.3+t*.8),vns(p*1.3+vec2(9.,-t*.7)))+vec2(vns(p*.33-t*.30),vns(p*.33+vec2(17.,t*.26)))*1.2-1.1)*mix(.045,.014,calm)*nr;vec3 M=normalize(vec3(r.x,1.,r.y));
   vec3 R=reflect(-V,M);R.y=max(R.y,.004);vec3 s=skyR(R,mix(3.,1.4,nr));
   /* the bank across the water: how far it is along this ray, how high the ray stands there, which house that is. The waves pull it into long upright strokes, so this ray bends less than the one that asks the sky */
   vec3 R2=reflect(-V,normalize(vec3(r.x*.16,1.,r.y*.16)));vec2 h=normalize(R2.xz);float rl=dot(h,vB),d=(uBk-vC.x*sign(rl))/max(abs(rl),.04),y=d*max(R2.y,.002)/length(R2.xz)-4.4+(vns(vec2(vC.y*.9,vC.x*.16+t*.5))-.5)*(1.5+d*.012),al=vC.y+dot(h,vec2(vB.y,-vB.x))*d,id=floor(al/31.),q=h21(vec2(id,step(0.,rl)+3.)),hh=9.+17.*q+34.*step(.86,q)*fract(q*57.),sm_=2.2+d*.012;
   float on=(1.-smoothstep(hh-sm_,hh+sm_,y))*smoothstep(0.,30.,900.-d);vec3 wall=mix(vec3(.46,.42,.36),vec3(.42,.27,.20),step(.62,fract(q*13.)))*(.75+.4*fract(q*91.)),lg=shI(vec3(-h.x,.25,-h.y))+uSunCol*max(dot(uSunDir,normalize(vec3(-h.x,.1,-h.y))),0.)*.30;
   float col=al/3.4,cw=fwidth(col)+.02,ci=floor(col),cf=abs(fract(col)-.5),st=(1.-smoothstep(.30-cw,.30+cw,cf))*(1.-smoothstep(.35,1.,cw)),fl=mix(.8,.55+.45*sin(y*1.9),nr*.5);vec3 b=wall*lg*(1.-.22*st*fl)*.36;
   float lit_=step(h21(vec2(ci,id)),.46),am=mix(lit_*st,.24,smoothstep(.35,1.,cw));b+=am*(.35+.65*fl)*mix(vec3(1.,.70,.38),vec3(.80,.90,1.),step(.72,h21(vec2(id,ci))))*uEmis*uEmis*.30*(1.-.5*smoothstep(0.,hh,y));
   float tr=(1.-smoothstep(2.,6.5+4.*vns(vec2(al*.21,1.)),y));b=mix(b,vec3(.050,.075,.028)*lg,tr*.85);s=mix(s,b,on);
   float fr=.022+.978*pow(1.-sat(dot(M,V)),5.);vec3 c=mix(vec3(.052,.070,.040),vec3(.085,.088,.055),smoothstep(.72,1.,abs(vC.x)/112.))*(shI(vec3(0.,1.,0.))+uSunCol*max(uSunDir.y,0.)*.26);c=mix(c,s,min(fr*1.05,.96));
   vec3 H=normalize(V+uSunDir);float t2=(1.-H.y*H.y)/max(H.y*H.y,1e-3);const float S2=.0060;float D=exp(-t2/S2)/(PI*S2*pow(H.y,4.)),F=.02+.98*pow(1.-max(dot(V,H),0.),5.),k=F*D/(4.*max(V.y,.06))*mix(1.,smoothstep(.42,.80,vns(p*vec2(1.1,1.6)+t*.9)*.6+vns(p*vec2(.4,.6)-t*.4)*.5)*2.2,nr);c+=uSunCol*(k/(1.+k*.12))*(1.-on*.9);
   fin(c,vW);}`});
 const q=new T.Mesh(g,m);q.frustumCulled=false;q.renderOrder=17;q.matrixAutoUpdate=false;return q;}
