// The ponds of 月世界: rain water, thick with fine mud, green as jade. They show the cliffs behind them, the sky, the moon. And the lamps of the plain far below
import * as T from '../lib/three.module.min.js';
import {VCOM,FCOM} from './glsl.js';
const FAR='gl_Position.z=min(gl_Position.z,gl_Position.w*.999995);';
export function buildPonds(pk,sh,tex){const h=pk.h,group=new T.Group();
 const g=new T.BufferGeometry(),P=[],C=[],I=[];h.pond.forEach(([x,z,a,b,t,y],k)=>{const o=P.length/3,c=Math.cos(t),s=Math.sin(t);P.push(x,y,z);C.push(0,0,k);for(let r=1;r<=3;r++)for(let i=0;i<40;i++){const f=i/40*Math.PI*2,u=Math.cos(f)*r/3*1.16,v=Math.sin(f)*r/3*1.16;P.push(x+u*a*c-v*b*s,y,z+u*a*s+v*b*c);C.push(u,v,k);}for(let i=0;i<40;i++){const j=(i+1)%40;I.push(o,o+1+j,o+1+i);for(let r=0;r<2;r++){const p=o+1+r*40;I.push(p+i,p+j,p+40+i,p+j,p+40+j,p+40+i);}}});
 g.setAttribute('position',new T.BufferAttribute(new Float32Array(P),3));g.setAttribute('aC',new T.BufferAttribute(new Float32Array(C),3));g.setIndex(I);
 const hz=new Float32Array(48*h.pond.length);h.hz.forEach((r,k)=>r.forEach((v,i)=>hz[k*48+i]=v));const ht=new T.DataTexture(hz,48,h.pond.length,T.RedFormat,T.FloatType);ht.needsUpdate=true;
 const U=Object.assign({},sh,{uSkyT:tex.sky.uSkyT,uSkyR:tex.sky.uSkyR,uSkyK:tex.sky.uSkyK,uShift:tex.sky.uShift,uHz:{value:ht},uBall:{value:new T.Vector4(...(h.ball||[0,-999,0,1]))},uFl:{value:h.flood.slice(0,3).map(q=>new T.Vector4(q[4],q[5],q[6],Math.atan2(q[2]-h.pond[0][1],q[0]-h.pond[0][0])))}});
 const m=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,side:T.DoubleSide,vertexShader:VCOM+`in vec3 position,aC;out vec3 vC;void main(){vC=aC;place(position);}`,
 fragmentShader:FCOM+`uniform sampler2D uSkyT;uniform highp sampler2D uHz;uniform float uSkyR,uSkyK,uShift;uniform vec4 uFl[3],uBall;in vec3 vC;
  vec3 skyR(vec3 d,float l){float el=max(asin(clamp(d.y,-1.,1.))*57.29578-uShift,.12);vec3 e=textureLod(uSkyT,vec2(fract(atan(d.z,d.x)/(2.*PI)+uSkyR),1.-min(el,89.9)/90.),l).rgb;return e/max(1.-e,vec3(.012))*uSkyK;}
  float hzn(float a,float k){float f=fract(a/(2.*PI))*48.,i=floor(f);int r=int(k+.5);return mix(texelFetch(uHz,ivec2(int(mod(i,48.)),r),0).r,texelFetch(uHz,ivec2(int(mod(i+1.,48.)),r),0).r,f-i);}
  void main(){vec3 V=normalize(cameraPosition-vW);vec2 p=vW.xz;float t=uTime,nr=1.-smoothstep(30.,320.,vZ);
   vec2 r=(vec2(vns(p*1.9+t*.55),vns(p*1.9+vec2(9.,-t*.5)))+vec2(vns(p*.55-t*.22),vns(p*.55+vec2(17.,t*.18)))-1.)*.020*nr;vec3 M=normalize(vec3(r.x,1.,r.y)),R=reflect(-V,M);R.y=abs(R.y)+.004;
   float dp=smoothstep(1.02,.55,length(vC.xy)+.10*(vns(p*.3)-.5));vec3 w=mix(vec3(.215,.215,.165),vec3(.066,.118,.088),dp);vec3 c=w*(shI(vec3(0.,1.,0.))+uSunCol*max(uSunDir.y,0.)*.30);
   // the banks stand on their heads in the water: how high they rise in every direction was measured
   float az=atan(R.z,R.x),el=asin(R.y)*57.29578,hy=hzn(az,vC.z)+1.6*(vns(vec2(az*34.,3.))-.5)+.7*(vns(vec2(az*110.,7.))-.5);float b=smoothstep(hy+.7+4.*(1.-nr),hy-.3,el);
   vec3 bn=normalize(vec3(-cos(az),.55,-sin(az))),bc=vec3(.36,.355,.335)*(.55+.55*vns(vec2(az*60.,el*.12)))*(.75+.25*smoothstep(0.,hy,el));vec3 bk=bc*(shI(bn)*.8+uSunCol*sat(dot(bn,uSunDir))*.31);if(uNight>.5&&vC.z<.5)for(int i=0;i<3;i++){float da=abs(mod(az-uFl[i].w+PI,2.*PI)-PI);bk+=bc*uFl[i].rgb*exp(-da*da*9.)*smoothstep(hy+3.,1.,el)*.17;}
   vec3 s=mix(skyR(R,1.2),bk,b);
   {vec3 Q=uBall.xyz-vW;float tb=dot(Q,R),d2=dot(Q,Q)-tb*tb;float k=tb>0.?smoothstep(uBall.w*1.05,uBall.w*.90,sqrt(max(d2,0.))):0.;s=mix(s,vec3(1.0,.93,.76)*mix(.75,1.9,uNight),k);s+=vec3(1.,.86,.60)*uNight*.10*exp(-max(sqrt(max(d2,0.))-uBall.w,0.)*.55)*step(0.,tb);}float fr=.022+.978*pow(1.-sat(dot(M,V)),5.);c=mix(c,s,min(fr*1.08,.97));
   vec3 H=normalize(V+uSunDir);float t2=(1.-H.y*H.y)/(H.y*H.y);const float S2=.0045;float D=exp(-t2/S2)/(PI*S2*pow(H.y,4.)),F=.02+.98*pow(1.-max(dot(V,H),0.),5.);float g=F*D/(4.*max(V.y,.06))*mix(1.,smoothstep(.42,.80,vns(p*vec2(1.7,2.3)+t*.9)*.6+vns(p*vec2(.6,.9)-t*.4)*.5)*2.2,nr);c+=uSunCol*(g/(1.+g*.12))*(1.-smoothstep(-1.,2.,hzn(atan(uSunDir.z,uSunDir.x),vC.z)-asin(uSunDir.y)*57.3));
   c+=beams(vW,M,V,vec3(.03),.2);fin(c,vW);}`});
 const q=new T.Mesh(g,m);q.frustumCulled=false;q.renderOrder=17;q.matrixAutoUpdate=false;group.add(q);
 // the lamps of 阿蓮 and 岡山 on the plain
 const o=h.lamp,G=new T.BufferGeometry();G.setAttribute('position',new T.BufferAttribute(pk.get(o.p),4));G.setAttribute('aC',new T.BufferAttribute(pk.get(o.c),4,true));const UL=Object.assign({},sh,{uPx:{value:600},uO:{value:new T.Vector3(...o.o)},uS:{value:o.sc}});
 const pm=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:UL,transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,vertexShader:VCOM+`in vec4 position;in vec4 aC;uniform float uPx,uTime,uNight,uS;uniform vec3 uO;out vec4 vC;void main(){vec3 w=position.xyz*uS+uO;float d=distance(w,cameraPosition),k=position.w*.001;place(w);float s=1.6*sqrt(k)*uPx/max(vZ,1.)*2.,lo=max(2.1,uPx*.0050),q=clamp(s,lo,20.);vC=vec4(aC.rgb*aC.rgb*k*(.9+.1*sin(uTime*(2.+3.*aC.w)+aC.w*60.))*7.*min(1.,s*s/(q*q)+.34)*exp(-d*.000060)*uNight*uNight,1.);gl_PointSize=q;${FAR}if(uNight<.05)gl_Position=vec4(2.,2.,2.,1.);}`,fragmentShader:`precision highp float;in vec4 vC;layout(location=0) out highp vec4 oC;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.)discard;float g=1.-r;oC=vec4(vC.rgb*(g*g*.55+smoothstep(.16,.0,r)*1.6),0.);}`});
 const L=new T.Points(G,pm);L.frustumCulled=false;L.renderOrder=60;L.matrixAutoUpdate=false;L.userData.lite=true;group.add(L);
 return{group,U,update(cam,time,q_,ph){UL.uPx.value=(ph||600)/(2*Math.tan(cam.fov*Math.PI/360));L.visible=sh.uNight.value>.05;},dispose(){ht.dispose();}};}
