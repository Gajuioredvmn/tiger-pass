// The Lanyang plain below the road: rice fields, towns, the expressway, the sea and Guishan island. By night it is a sea of lights
import * as T from '../lib/three.module.min.js';
import {VCOM,FCOM} from './glsl.js';
const FAR='gl_Position.z=min(gl_Position.z,gl_Position.w*.999995);';// what lies beyond the far plane is kept, painted in order from far to near
/** ground of the plain. Used by its own mesh and by the terrain tiles at the foot of the mountain, so that nobody sees where one ends */
export const PLF=`
uniform sampler2D uPl,uGl,uSkyT;uniform float uSkyR,uSkyK,uShift;uniform vec4 uF0;
float coastX(float z){float q=(z-2500.)/800.;return 4670.-.52*z+296.*(q>30.?q:log(1.+exp(q)))+90.*sin(z/1900.+1.)+34.*sin(z/610.);}
vec2 plUV(vec2 p){float x0=1172.-(p.y-250.)*.839426,L=max(coastX(p.y)+80.-x0,200.);return vec2(asinh(4.*(p.x-x0)/L)/2.0947125,.5+.5*asinh(14.*(p.y-400.)/7600.)/3.3334776);}
vec3 skyR(vec3 d,float l){float el=max(asin(clamp(d.y,-1.,1.))*57.29578-uShift,.12);vec3 e=textureLod(uSkyT,vec2(fract(atan(d.z,d.x)/(2.*PI)+uSkyR),1.-min(el,89.9)/90.),l).rgb;vec3 c=e/max(1.-e,vec3(.012))*uSkyK;float s=max(dot(d,uSunDir),0.);return mix(c,uFogA+uFogS*(pow(s,5.)*.35+pow(s,40.)*.8),smoothstep(2.5,-1.5,d.y*57.3)*.85);}
// shadows of the clouds wander over the plain by day
float cloudS(vec3 P){float h=smoothstep(.45,.62,uSunDir.y);if(h<.01)return 1.;vec2 p=P.xz-uTime*vec2(3.2,1.1);float n=vns(p/760.)*.58+vns(p/290.+7.)*.28+vns(p/110.+3.)*.14;return 1.-.56*h*smoothstep(.50,.63,n)*smoothstep(260.,900.,vZ);}
vec3 plainA(vec3 P,float z,inout vec3 N,out float ro,out float wa){vec2 p=P.xz,q=p-uF0.xy;float a=dot(q,uF0.zw),b=dot(q,vec2(-uF0.w,uF0.z)),ab=abs(b);float n1=vns(p*.9),n2=vns(p*.13),n3=vns(p*4.7);
 vec4 m=texture(uPl,plUV(p));vec3 c=m.rgb;float w=smoothstep(.62,.90,m.a),nr=1.-smoothstep(260.,520.,z),dry=1.-w;ro=.92;
 if(nr>0.&&a>-754.&&a<986.&&ab>12.5&&ab<885.5){float i=floor(a/29.),j=floor((ab-12.5)/97.);vec2 f=vec2(a-i*29.,ab-12.5-j*97.),ce=vec2((i+.5)*29.,sign(b)*(12.5+j*97.+46.));vec4 k=textureLod(uPl,plUV(uF0.xy+ce.x*uF0.zw+ce.y*vec2(-uF0.w,uF0.z)),0.);
  float on=nr*smoothstep(.18,.32,m.a)*step(.3,k.a);if(on>0.){float e=min(min(f.x,29.-f.x),min(f.y,92.-f.y)),fe=max(fwidth(e),.04);float fl=smoothstep(.62,.90,k.a),dk=1.-smoothstep(.36,.36+fe*1.5,e+(n3-.5)*.10);vec3 kc=k.rgb;
   // rice stands in straight rows, 30 cm apart, until they melt together
   float r=smoothstep(.45,.85,1.-abs(fract(f.y/.30)-.5)*2.),fw=smoothstep(.22,.75,fwidth(f.y)/.30),pl=smoothstep(.965,.90,k.a);r=mix(r*(.55+.7*vns(vec2(f.x*5.,floor(f.y/.30)*3.7))),.34,fw);
   vec3 mud=vec3(.052,.043,.028)*(.8+.4*n2);kc=mix(mix(kc*(.80+.42*n1)*(1.-.30*r*(1.-fw)),mix(mud,vec3(.060,.105,.022),r*.9),fl*pl),mud,fl*(1.-pl));
   vec3 bk=mix(vec3(.050,.076,.020),vec3(.112,.090,.052),smoothstep(.55,.80,n1*.6+n2*.4))*(.7+.6*n3);kc=mix(kc,bk,dk);c=mix(c,kc,on);w=mix(w,fl*(1.-dk)*(1.-pl*r*.85),on);}}
 c*=mix(1.,.72+.56*n3,(1.-smoothstep(20.,160.,z))*(1.-w)*.8)*(.90+.20*n1);
 if(a>158.&&ab<8.5){float hw=5.35,s=a+5420.,pn=.55*vns(vec2(b,s)*vec2(3.,.8)+3.)+.45*vns(vec2(b,s)*vec2(9.,7.));vec3 t=texture(uA,vec3(b/2.6,s/2.6,8.)).rgb*(.86+.28*vns(vec2(b*.6,s*.09)))*mix(.72,1.32,sat(texture(uA,vec3(b/11.+.3,s/11.+.3,9.)).g*9.));float aa=max(fwidth(b),.004);
  float wt=exp(-pow((ab-1.02)/.30,2.))+exp(-pow((ab-2.62)/.30,2.));t*=1.-.16*wt;float wear=smoothstep(.16,.34,pn+.12);t=mix(t,vec3(.60,.60,.57)*.9,smoothstep(aa,-aa,abs(ab-(hw-.27))-.075)*wear*.92);t=mix(t,vec3(.62,.38,.035)*.9,smoothstep(aa,-aa,ab-.06)*smoothstep(0.,.12,.4-abs(fract(s/10.)-.5)-.2)*wear*.92);
  float in_=smoothstep(hw+.12,hw-.05,ab);c=mix(mix(c,vec3(.055,.070,.024)*(.6+.8*n3),smoothstep(8.5,6.6,ab)),t,in_);w*=1.-smoothstep(8.5,7.5,ab);ro=mix(ro,.86,in_);}
 wa=w;return c;}
vec3 plainL(vec3 a,vec3 N,vec3 V,float ro,float wa,float ao,float sn){vec3 c=(a*shI(N)*ao+uSunCol*sn*lit(uSunDir,N,V,a,ro,.03))*(1.-.42*uNight);
 if(wa>.01){float k=1.-smoothstep(40.,420.,vZ);vec2 r=(vec2(vns(vW.xz*2.7+uTime*.7),vns(vW.xz*2.7+vec2(9.,-uTime*.6)))+vec2(vns(vW.xz*.7-uTime*.3),vns(vW.xz*.7+17.))-1.)*.030*k;vec3 M=normalize(vec3(r.x,1.,r.y)),R=reflect(-V,M);R.y=abs(R.y);float fr=.022+.978*pow(1.-sat(dot(M,V)),5.);fr=mix(fr,1.,.34*smoothstep(.5,1.,wa));
  vec3 s=skyR(R,2.4)*mix(vec3(.34,.40,.36),vec3(1.),smoothstep(.012,.085,R.y+.02*vns(vec2(atan(R.z,R.x)*60.,3.))));c=mix(c,s,fr*wa*.94);c+=uSunCol*sn*wa*lit(uSunDir,M,V,vec3(0.),mix(.34,.20,k),.022);}
 return c;}
vec3 glowL(vec3 a,vec3 P){if(uNight<.02)return vec3(0.);vec3 g=texture(uGl,plUV(P.xz)).rgb;g*=g;return a*g*(2.3*uNight*uNight);}
`;
const cl=(v,a,b)=>v<a?a:v>b?b:v,sst=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);};
const coastX=z=>{const q=(z-2500)/800;return 4670-.52*z+296*(q>30?q:Math.log(1+Math.exp(q)))+90*Math.sin(z/1900+1)+34*Math.sin(z/610);};
export function buildPlain(ren,pk,sh,tex){
 const h=pk.h,F0=h.f0,[FX,FZ,NX,NZ]=h.foot,group=new T.Group();const U=Object.assign({},sh,{uA:{value:tex.arrA},uPl:{value:tex.map},uGl:{value:tex.glow},uSkyT:tex.sky.uSkyT,uSkyR:tex.sky.uSkyR,uSkyK:tex.sky.uSkyK,uShift:tex.sky.uShift,uF0:{value:new T.Vector4(...F0)},uPx:{value:600}});
 const mat=(vs,fs,o={})=>new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:Object.assign({},U,o.un||{}),vertexShader:VCOM+vs,fragmentShader:FCOM+(o.pl?'uniform sampler2DArray uA;'+PLF:'')+fs,side:o.side??T.FrontSide,transparent:!!o.add,depthWrite:!o.add,...(o.add?{blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor}:{}),...(o.off?{polygonOffset:true,polygonOffsetFactor:0,polygonOffsetUnits:o.off}:{})});
 const add=(g,m,order,lite,R)=>{const q=new T.Mesh(g,m);q.renderOrder=order;q.matrixAutoUpdate=false;q.userData.lite=!!lite;if(R)g.boundingSphere=new T.Sphere(new T.Vector3(R[0],R[1],R[2]),R[3]);else q.frustumCulled=false;group.add(q);return q;};
 const wld=(a,b)=>[F0[0]+a*F0[2]-b*F0[3],F0[1]+a*F0[3]+b*F0[2]],pY=(x,z)=>Math.max(1.3,11+.0027*Math.min((x-FX)*NX+(z-FZ)*NZ,0));
 const BA=(a,n,nm)=>new T.BufferAttribute(a,n,nm);
 // ---- the ground ----------------------------------------------------------------------------------------------------------
 {const zs=[],P=[],I=[],nu=22;for(let j=0;j<=60;j++)zs.push(400+Math.sinh((j/60*2-1)*Math.asinh(14))*7600/14);zs.unshift(-10400,-8600);zs.push(9600,12000,16000,23000,34000);zs.forEach((z,j)=>{const x0=1172-(z-250)*.839426,L=Math.max(coastX(z)+80-x0,200);for(let i=0;i<=nu;i++){const x=x0+Math.sinh(i/nu*Math.asinh(4))*L/4,dc=x-coastX(z);P.push(x,(pY(x,z)-.35)*(1-sst(-75,20,dc))-.8*sst(-40,60,dc),z);}if(j)for(let i=0;i<nu;i++){const a=(j-1)*(nu+1)+i,b=a+nu+1;I.push(a,b,a+1,a+1,b,b+1);}});
  const g=new T.BufferGeometry();g.setAttribute('position',BA(new Float32Array(P),3));g.setIndex(I);add(g,mat(`in vec3 position;void main(){place(position);${FAR}}`,`void main(){vec3 N=vec3(0.,1.,0.);float ro,wa;vec3 a=plainA(vW,vZ,N,ro,wa),V=normalize(cameraPosition-vW);vec3 c=plainL(a,N,V,ro,wa,1.,cloudS(vW))+glowL(a,vW);c+=beams(vW,N,V,a,ro);fin(c,vW);}`,{pl:1,off:8}),14);
  // the road runs on, straight at the island
  const E=h.ext,Q=[],J=[],cs=[[-10.6,-1.05],[-8.2,-.35],[-6.2,-.05],[-5.4,0],[0,.07],[5.4,0],[6.2,-.05],[8.2,-.35],[10.6,-1.05]];E.forEach(([a,y],k)=>{for(const[b,d]of cs){const[x,z]=wld(a,b);Q.push(x,y+d,z);}if(k)for(let i=0;i<8;i++){const p=(k-1)*9+i,q=p+9;J.push(p,p+1,q,p+1,q+1,q);}});const g2=new T.BufferGeometry();g2.setAttribute('position',BA(new Float32Array(Q),3));g2.setIndex(J);add(g2,group.children[0].material.clone(),13).material.uniforms=group.children[0].material.uniforms;group.children[1].material.polygonOffset=false;group.children[1].material.side=T.DoubleSide;}
 // ---- the sea --------------------------------------------------------------------------------------------------------------
 {const zs=[-60000,-34000,-20000,-14000,-11000];for(let z=-9600;z<=9600;z+=400)zs.push(z);zs.push(11500,15000,21000,32000,60000);const dx=[-14,-3,8,22,45,90,180,420,1000,2400,5600,12000,26000,60000,130000],P=[],I=[],n=dx.length;zs.forEach((z,j)=>{const c=coastX(z);for(const d of dx)P.push(c+d,0,z);if(j)for(let i=0;i<n-1;i++){const a=(j-1)*n+i,b=a+n;I.push(a,b,a+1,a+1,b,b+1);}});const g=new T.BufferGeometry();g.setAttribute('position',BA(new Float32Array(P),3));g.setIndex(I);
  add(g,mat(`in vec3 position;void main(){place(position);${FAR}}`,`void main(){vec2 p=vW.xz;float dc=(vW.x-coastX(vW.z))*.88,t=uTime;vec3 V=normalize(cameraPosition-vW);float wob=vns(vec2(p.y/46.,2.))*9.+vns(vec2(p.y/13.,7.))*3.;float run=-4.+4.5*sin(t*.42+vns(vec2(p.y/160.,1.))*7.);if(dc+wob-6.<run)discard;dc=max(dc,0.);
   vec3 wt=mix(vec3(.105,.165,.120),vec3(.026,.090,.098),smoothstep(6.,240.,dc));wt=mix(wt,vec3(.008,.040,.070),smoothstep(200.,1900.,dc));wt*=.86+.28*vns(p/vec2(310.,620.));
   float nr=1.-smoothstep(300.,2600.,vZ);vec2 s=(vec2(vns(p*.21+t*.5),vns(p*.21+vec2(31.,-t*.45)))+vec2(vns(p*.052+t*.2),vns(p*.052+vec2(3.,t*.17)))-1.)*.34*nr+(vec2(vns(p/90.+t*.03),vns(p/90.+vec2(8.,t*.02)))-.5)*.10;vec3 M=normalize(vec3(s.x,1.,s.y));
   vec3 R=reflect(-V,M);R.y=abs(R.y)+.07;R=normalize(R);float cs=max(dot(M,V),.02),fr=.02+.98*pow(1.-cs,5.);fr=mix(fr,min(fr,.62),.8);vec3 c=wt*(shI(vec3(0.,1.,0.))+uSunCol*max(uSunDir.y,0.)*.32*cloudS(vW));c=mix(c,skyR(R,4.),fr);
   // the path of the sun or the moon on the waves
   vec3 H=normalize(V+uSunDir);float t2=(1.-H.y*H.y)/(H.y*H.y);const float S2=.030;float D=exp(-t2/S2)/(PI*S2*pow(H.y,4.)),F=.02+.98*pow(1.-max(dot(V,H),0.),5.);float sp=mix(1.,smoothstep(.50,.92,vns(p*vec2(.16,.30)+t*.9)*.6+vns(p*vec2(.06,.11)-t*.4)*.5)*3.4,1.-smoothstep(1500.,9000.,vZ));c+=uSunCol*min(F*D/(4.*max(V.y,.045)),1.5)*sp*.85;
   // surf: four lines of foam rolling in and breaking up
   float fo=0.;for(int i=0;i<4;i++){float ph=fract(t*.045+float(i)*.25),x=150.*pow(1.-ph,1.35)-2.,w=mix(1.6,6.5,ph),br=vns(vec2(p.y/38.+float(i)*17.+floor(t*.045+float(i)*.25)*9.,ph*2.))*.75+vns(vec2(p.y/9.,x*.12+float(i)))*.35;float l=smoothstep(w,0.,x-dc-wob*.5)*step(0.,x-dc-wob*.5+w*.2)*smoothstep(0.,.25,ph);fo=max(fo,l*smoothstep(.36,.62,br)*(.55+.45*vns(p*.7)));}
   fo=max(fo,smoothstep(run+7.,run+1.,dc+wob-6.)*.75*(.5+.5*vns(p*1.3)));c=mix(c,vec3(.62,.66,.66)*(shI(vec3(0.,1.,0.))+uSunCol*max(uSunDir.y,.10)*.30),fo*.9);fin(c,vW);}`,{pl:1,off:4}),20);}
 // ---- mountains and the island ------------------------------------------------------------------------------------------------
 {const m=h.mtn,g=new T.BufferGeometry();g.setAttribute('position',BA(pk.get(m.p),3));g.setAttribute('aN',BA(pk.get(m.n),4,true));g.setAttribute('aC',BA(pk.get(m.c),4,true));g.setIndex(BA(pk.get(m.i),1));
  add(g,mat(`in vec3 position;in vec4 aN;in vec4 aC;out vec3 vN;out vec2 vC;void main(){vN=aN.xyz;vC=vec2(aC.x,aC.w);place(position);${FAR}}`,`in vec3 vN;in vec2 vC;void main(){vec3 n=normalize(vN),V=normalize(cameraPosition-vW);vec2 q=vW.xz;float k=smoothstep(9000.,2500.,vZ);float a1=vns(q/9.),a2=vns(q/27.+5.),a3=vns(q/110.+2.),a5=vns(vec2(q.x+q.y,vW.y*2.2)/34.);vec3 a=mix(vec3(.034,.056,.022),vec3(.082,.112,.030),mix(.5,a2,k)*.6+a3*.4);a*=mix(.86,.62+.75*a1,k);
   a=mix(a,mix(vec3(.17,.15,.11),vec3(.10,.09,.07),a5)*(.8+.4*a2),vC.x*smoothstep(.25,.60,a5*.5+a3*.6));vec3 b=vec3(a1-vns((q+vec2(2.5,0.))/9.),0.,a1-vns((q+vec2(0.,2.5))/9.))*k;vec3 N=normalize(n+b*1.3);vec3 c=a*shI(N)*.86+uSunCol*cloudS(vW)*lit(uSunDir,N,V,a,.95,.03);
   // surf at the foot of the island
   c=mix(c,vec3(.6)*shI(vec3(0.,1.,0.)),vC.y*smoothstep(9.,2.,vW.y)*.6);fin(c,vW);}`,{pl:1,side:T.DoubleSide}),21);}
 // ---- expressway, tunnel mouth, breakwaters --------------------------------------------------------------------------------------
 {const m=h.st,g=new T.BufferGeometry();g.setAttribute('position',BA(pk.get(m.p),3));g.setAttribute('aN',BA(pk.get(m.n),4,true));g.setAttribute('aC',BA(pk.get(m.c),4,true));g.setIndex(BA(pk.get(m.i),1));g.computeBoundingSphere();const s=g.boundingSphere;
  add(g,mat(`in vec3 position;in vec4 aN;in vec4 aC;out vec3 vN;out vec4 vC;void main(){vN=aN.xyz;vC=aC;place(position);${FAR}}`,`in vec3 vN;in vec4 vC;void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);vec3 a=vC.rgb*vC.rgb;float tp=step(.75,vC.a),em=step(.25,vC.a)*(1.-tp);a*=.80+.34*vns(vec2(vW.x+vW.z,vW.y*.35)*.6)-.22*smoothstep(.45,.85,vns(vec2((vW.x-vW.z)*1.7,vW.y*.12)))*(1.-tp);vec3 c=a*shI(N)*mix(.62,1.,sat(N.y*.5+.6))+uSunCol*cloudS(vW)*lit(uSunDir,N,V,a,.9,.03);c+=em*vec3(1.6,1.1,.5)*(.5+1.5*uNight);c+=(a+.02)*tp*uNight*uNight*vec3(1.5,1.55,1.6)*.5;fin(c,vW);}`,{pl:1,side:T.DoubleSide}),5,true,[s.center.x,s.center.y,s.center.z,s.radius]);}
 // ---- houses --------------------------------------------------------------------------------------------------------------------
 {const m=h.house,A=pk.get(m.a),B=pk.get(m.b),C=pk.get(m.c),D=pk.get(m.d);const P=[],N=[],I=[];const q=(a,b,c,d,n)=>{const k=P.length/4;for(const v of[a,b,c,d]){P.push(...v);N.push(...n);}I.push(k,k+1,k+2,k,k+2,k+3);};const x=.5;
  // walls; w = 0 wall, 1 flat roof, 2 metal roof slope, 3 gable end, 4 the hut on the roof
  q([-x,0,-x,0],[-x,1,-x,0],[x,1,-x,0],[x,0,-x,0],[0,0,-1]);q([x,0,x,0],[x,1,x,0],[-x,1,x,0],[-x,0,x,0],[0,0,1]);q([x,0,-x,0],[x,1,-x,0],[x,1,x,0],[x,0,x,0],[1,0,0]);q([-x,0,x,0],[-x,1,x,0],[-x,1,-x,0],[-x,0,-x,0],[-1,0,0]);q([-x,1,-x,1],[-x,1,x,1],[x,1,x,1],[x,1,-x,1],[0,1,0]);
  const r=.545;q([-r,.98,-r,2],[-r,1.3,0,2],[r,1.3,0,2],[r,.98,-r,2],[0,.86,-.5]);q([r,.98,r,2],[r,1.3,0,2],[-r,1.3,0,2],[-r,.98,r,2],[0,.86,.5]);for(const s of[-1,1]){const k=P.length/4;P.push(s*x,.98,-x,3,s*x,1.29,0,3,s*x,.98,x,3);for(let i=0;i<3;i++)N.push(s,0,0);I.push(k,k+1,k+2);}
  q([-.34,1,-.3,4],[-.34,2,-.3,4],[.04,2,-.3,4],[.04,1,-.3,4],[0,0,-1]);q([.04,1,.12,4],[.04,2,.12,4],[-.34,2,.12,4],[-.34,1,.12,4],[0,0,1]);q([.04,1,-.3,4],[.04,2,-.3,4],[.04,2,.12,4],[.04,1,.12,4],[1,0,0]);q([-.34,1,.12,4],[-.34,2,.12,4],[-.34,2,-.3,4],[-.34,1,-.3,4],[-1,0,0]);q([-.34,2,-.3,4],[-.34,2,.12,4],[.04,2,.12,4],[.04,2,-.3,4],[0,1,0]);
  const pa=BA(new Float32Array(P),4),na=BA(new Float32Array(N),3),full=I.length,ix=BA(new Uint16Array(I),1);
  const hm=mat(`in vec4 position;in vec3 aN;in vec4 iA,iB,iC,iD;out vec3 vN,vP;flat out vec4 vW1,vR;flat out vec3 vS;flat out float vK;
   void main(){vec3 s=vec3(iB.x*31.875,iB.z*63.75,iB.y*31.875);float ga=step(.5,iC.w);vec3 p=position.xyz;float k=position.w;vK=k;vec3 n=aN;if((k==1.&&ga>.5)||((k==2.||k==3.)&&ga<.5)||(k==4.&&(ga>.5||iB.w<.30)))p=vec3(0.);
    vec3 l;if(k>3.5)l=vec3(p.x*s.x,s.y+(p.y-1.)*2.5,p.z*s.z);else if(k>1.5)l=vec3(p.x*s.x,s.y+(p.y-.98)*min(s.z*.9,7.),p.z*s.z);else l=p*s;float c=cos(iA.w*1e-4),sn=sin(iA.w*1e-4);vec3 w=vec3(l.x*c-l.z*sn,l.y,l.x*sn+l.z*c)+vec3(iA.x*.25,iA.z*.01,iA.y*.25);vN=vec3(n.x*c-n.z*sn,n.y,n.x*sn+n.z*c);vP=vec3(abs(n.x)>.5?l.z:l.x,l.y,abs(n.x)>.5?s.z:s.x);vW1=vec4(iC.rgb*iC.rgb,iB.w);vR=vec4(iD.rgb*iD.rgb,ga);vS=s;place(w);${FAR}}`,
   `in vec3 vN,vP;flat in vec4 vW1,vR;flat in vec3 vS;flat in float vK;void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);float sd=vW1.w;vec3 a=vW1.rgb;vec3 e=vec3(0.);float ao=mix(.55,1.,smoothstep(0.,5.,vP.y));
    if(vK<.5){float fh=vS.y<4.6?vS.y:3.2,nw=max(1.,floor(vP.z/2.7)),wx=(vP.x/vP.z+.5)*nw,wy=vP.y/fh;vec2 f=vec2(abs(fract(wx)-.5),fract(wy)),id=vec2(floor(wx),floor(wy));vec2 fw=vec2(fwidth(wx),fwidth(wy));float lod=smoothstep(.18,.7,max(fw.x,fw.y));float w=smoothstep(.31+fw.x,.31-fw.x,f.x)*smoothstep(.28-fw.y,.28+fw.y,f.y)*smoothstep(.76+fw.y,.76-fw.y,f.y);if(vS.y<4.6)w*=.8;w=mix(w,.26,lod);a*=.86+.22*vns(vec2(vP.x,vP.y*.4)*.9+sd*40.);a=mix(a,vec3(.030,.038,.046),w*.88);
      float on=step(.62,h21(id+floor(sd*97.)));e=mix(vec3(1.,.70,.36),vec3(.80,.92,1.),step(.72,h21(id.yx+sd*31.)))*mix(on,.36,lod)*w*uNight*uNight*1.15;}
    else if(vK<1.5)a=vec3(.36,.355,.33)*(.75+.4*vns(vW.xz*.5));else if(vK<2.5){a=vR.rgb*(.80+.3*vns(vW.xz*.35));a*=1.-.14*smoothstep(.35,.5,abs(fract(vP.x*1.3)-.5))*(1.-smoothstep(.2,.6,fwidth(vP.x*1.3)));}else if(vK>3.5)a=mix(vec3(.42,.42,.40),vR.rgb,step(.6,sd));
    vec3 c=a*shI(N)*ao+uSunCol*cloudS(vW)*lit(uSunDir,N,V,a,.8,.04)*mix(.8,1.,ao)+e+glowL(a,vW)*mix(.55,.10,sat(vP.y/7.));fin(c,vW);}`,{pl:1,side:T.DoubleSide});
  for(const[o,n,x0,z0,r0]of m.g){const g=new T.InstancedBufferGeometry();g.setAttribute('position',pa);g.setAttribute('aN',na);g.setIndex(ix);g.instanceCount=n;const S=(a,t)=>new T.InstancedBufferAttribute(a.subarray(o*4,(o+n)*4),4,t);g.setAttribute('iA',S(A,false));g.setAttribute('iB',S(B,true));g.setAttribute('iC',S(C,true));g.setAttribute('iD',S(D,true));const far=Math.hypot(x0-1300,z0-250)>4200;if(far)g.setDrawRange(0,54);add(g,hm,4,true,[x0,10,z0,r0]);}}
 // ---- traffic: every vehicle knows its road and its speed, the shader does the rest ---------------------------------------------------
 const pd=new Float32Array(256*3*4);['hwy','r9','r2'].forEach((k,i)=>pd.set(pk.get(h.path[k][0]),i*1024));const pt=new T.DataTexture(pd,256,3,T.RGBAFormat,T.FloatType);pt.needsUpdate=true;const PL=['hwy','r9','r2'].map(k=>h.path[k][1]);
 let sd=7;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;const car=[],cc=[];for(const[row,n,v,off,L]of[[0,104,25,7.6,PL[0]],[1,70,15,2.6,PL[1]],[2,44,16,2.4,PL[2]]])for(let i=0;i<n;i++){const d=i&1?1:-1,tr=rnd()<.13;car.push(row,rnd()*L,d*v*(.86+.28*rnd())*(tr?.86:1),d*(off+(row?0:(rnd()<.5?-1.9:1.9))));const w=rnd();cc.push(...(tr?[.55,.62,.66]:w<.4?[.82,.83,.84]:w<.62?[.40,.42,.44]:w<.82?[.05,.055,.06]:w<.92?[.45,.05,.04]:[.06,.16,.38]),tr?1:0);}
 const ca=new T.InstancedBufferAttribute(new Float32Array(car),4),cb=new T.InstancedBufferAttribute(new Float32Array(cc),4);const PV=`in vec4 iA,iB;uniform highp sampler2D uPath;uniform vec3 uLen;uniform float uTime;vec3 at(float s,int r,float L){float f=clamp(s/L,0.,1.)*255.;int i=int(min(f,254.));return mix(texelFetch(uPath,ivec2(i,r),0).xyz,texelFetch(uPath,ivec2(i+1,r),0).xyz,f-float(i));}
 void road(out vec3 c,out vec3 d){int r=int(iA.x+.5);float L=r==0?uLen.x:r==1?uLen.y:uLen.z,s=mod(iA.y+iA.z*uTime,L);c=at(s,r,L);d=normalize(at(min(s+16.,L),r,L)-at(max(s-16.,0.),r,L));c+=vec3(-d.z,0.,d.x)*iA.w;d*=sign(iA.z);}`,pu={uPath:{value:pt},uLen:{value:new T.Vector3(...PL)}};
 // A single paired profile for everything crossing the plain. Cargo box
 // and saloon share indices, draw, lane texture, night lights and culling.
 {const g=new T.InstancedBufferGeometry();
  const edge=[ // rear sill, front sill, nose, scuttle, windscreen, roof, rear glass, boot
   [-.5,-.004,-.5,-.002],[.5,-.004,.5,-.002],[.5,.49,.5,.38],[.31,.56,.493,.44],
   [.114,1,.462,.81],[-.225,1,.275,1],[-.414,.58,-.50,1],[-.5,.55,-.5,.45]
  ];
  const p=[],uv=[],n=[],idx=[],count=edge.length;
  // Distant roofs and windows read from a few pixels, without transparent layers.
  const knot=(k,z,nx,ny,nz)=>{
   const [x,y,x1,y1]=edge[k];p.push(x,y,z);uv.push(x1,y1);n.push(nx,ny,nz)
  };
  for(const z of [-.5,.5]){
   const a=p.length/3;
   edge.forEach((_,i)=>knot(i,z,0,0,z*2));
   for(let j=1;j<count-1;j++)idx.push(a,a+j+(z<0?1:0),a+j+(z>0?1:0))
  }
  for(let i=0;i<count;i++){
   const a=p.length/3,j=(i+1)%count,x=edge[j][1]-edge[i][1],y=edge[i][0]-edge[j][0],d=1/Math.hypot(x,y);
   for(const z of [-.5,.5])for(const k of [i,j])knot(k,z,x*d,y*d,0);
   idx.push(a,a+1,a+2,a+2,a+1,a+3)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('aN',new T.Float32BufferAttribute(n,3));g.setAttribute('aBox',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);
  g.setAttribute('iA',ca);g.setAttribute('iB',cb);g.instanceCount=car.length/4;
  const M=add(g,mat(`in vec3 position,aN;in vec2 aBox;${PV}
   out vec3 vN,vC;out vec4 vQ;
   void main(){
    vec3 c,d;road(c,d);
    vec3 r=vec3(-d.z,0.,d.x),s=iB.w>.5?vec3(9.,3.1,2.4):vec3(4.5,1.45,1.8);
    vec3 p=vec3(mix(position.xy,aBox,iB.w),position.z);
    vQ=vec4(p,iB.w);vC=iB.rgb;
    p.z*=1.-(1.-iB.w)*.34*max(0.,p.y-.52);
    vN=d*aN.x+vec3(0.,aN.y,0.)+r*aN.z;
    place(c+d*p.x*s.x+vec3(0.,p.y*s.y,0.)+r*p.z*s.z);${FAR}
   }`,`in vec3 vN,vC;in vec4 vQ;
   void main(){
    vec3 N=normalize(vN),V=normalize(cameraPosition-vW);
    float glass=vQ.w>.5?step(.30,vQ.x)*step(.49,vQ.y)*step(vQ.y,.78):step(.587,vQ.y)*step(vQ.y,.93);
    vec3 a=mix(vC,vec3(.032,.061,.089),glass);
    float side=step(.47,abs(vQ.z)),part=abs(vQ.x);
    float tyre=step(length(vec2(3.04*(part-.312),vQ.y-.119)),.109);
    a*=.18+.82*smoothstep(.035,.205,vQ.y);
    a=mix(a,vec3(.009),side*tyre);
    float lens=step(.47,part)*step(.228,abs(vQ.z))*step(.296,abs(vQ.y))*step(vQ.y,.44);
    a=mix(a,vQ.x<0.?vec3(.47,.015,.007):vec3(.74,.72,.56),lens);
    a*=1.-glass*step(abs(vQ.x+.045),.031)*.5;
    vec3 c=a*shI(N)+uSunCol*lit(uSunDir,N,V,a,.35,.05);
    fin(c,vW);
   }`,{un:pu}),6,true,[1300,20,2500,7000]);M.userData.day=1;}

 const PT=`out vec4 vC;uniform float uPx,uNight;float FG(vec3 w){float d=distance(w,cameraPosition);return exp(-d*.000075-.05);}void dot_(vec3 w,vec3 c,float k,float r){place(w);float s=r*uPx/max(vZ,1.)*2.;float lo=max(2.2,uPx*.0052),q=clamp(s,lo,26.);vC=vec4(c*k*min(1.,s*s/(q*q)+.42)*FG(w)*uNight*uNight,1.);gl_PointSize=q;${FAR}if(uNight<.05)gl_Position=vec4(2.,2.,2.,1.);}`,PF=`in vec4 vC;layout(location=0) out highp vec4 oC;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.)discard;float g=(1.-r);oC=vec4(vC.rgb*(g*g*.55+smoothstep(.16,.0,r)*1.6),0.);}`;
 const pmat=(vs,un)=>{const m=mat(vs,'',{add:1,un});m.fragmentShader='precision highp float;'+PF;return m;};
 {const m=h.light,g=new T.BufferGeometry();g.setAttribute('position',BA(pk.get(m.p),4));g.setAttribute('aC',BA(pk.get(m.c),4,true));const q=new T.Points(g,pmat(`in vec4 position;in vec4 aC;uniform float uTime;${PT}void main(){float tw=.90+.10*sin(uTime*(2.+3.*aC.w)+aC.w*60.);dot_(position.xyz,aC.rgb*aC.rgb*1.05+.02,position.w*tw*7.5,1.7*sqrt(position.w));}`));q.frustumCulled=false;q.renderOrder=60;q.matrixAutoUpdate=false;q.userData.lite=true;q.userData.night=1;group.add(q);
  const n=car.length/4,g2=new T.InstancedBufferGeometry();g2.setAttribute('position',BA(new Float32Array([1,0,0,-1,0,0]),3));g2.setAttribute('iA',ca);g2.setAttribute('iB',cb);g2.instanceCount=n;const q2=new T.Points(g2,pmat(`in vec3 position;${PV}${PT}void main(){vec3 c,d;road(c,d);vec3 w=c+d*position.x*mix(2.2,4.45,iB.w)+vec3(0.,.8,0.);float f=dot(normalize(cameraPosition-w),d)*position.x;dot_(w,position.x>0.?vec3(1.,.95,.82):vec3(1.,.07,.03),smoothstep(-.25,.7,f)*(position.x>0.?3.4:1.9),1.2);}`,pu));q2.frustumCulled=false;q2.renderOrder=61;q2.matrixAutoUpdate=false;q2.userData.lite=true;q2.userData.night=1;group.add(q2);}
 // ---- rice plants beside the finish straight: whole rows as upright strips ---------------------------------------------------------------
 if(h.rice){const A=pk.get(h.rice.a),B=pk.get(h.rice.b),n=B.length/3,g=new T.InstancedBufferGeometry();g.setAttribute('position',BA(new Float32Array([-.5,0,.5,0,-.5,1,.5,1]),2));g.setIndex([0,1,2,2,1,3]);g.setAttribute('iA',new T.InstancedBufferAttribute(A,4));g.setAttribute('iB',new T.InstancedBufferAttribute(B,3));g.instanceCount=n;
   const m=mat(`in vec2 position;in vec4 iA;in vec3 iB;uniform vec4 uF0;uniform float uTime;out vec3 vU;flat out vec3 vK;void main(){vec3 w=iA.xyz+vec3(uF0.z,0.,uF0.w)*position.x*28.;w.y+=(position.x+.5)*iB.z;float s=sin(w.x*.35+uTime*1.7)*.5+sin(w.z*.6+w.x*.2+uTime*2.6)*.3;w+=vec3(.25,0.,1.)*s*position.y*iA.w*.16;w.y+=position.y*iA.w-.01;vU=vec3(position.x*28.,position.y,iA.w);vK=iB;place(w);}`,
    `in vec3 vU;flat in vec3 vK;void main(){float u=vU.x/.17+vK.y*31.,id=floor(u),f=fract(u)-.5,r=h21(vec2(id,floor(vK.y*999.))),y=vU.y/(.62+.38*r),fw=fwidth(u);float al=0.;if(y<1.){for(int i=0;i<3;i++){float k=float(i)-1.;float x=f-k*.16*y*y*(1.+.5*r)-(r-.5)*.3;al=max(al,smoothstep(.075*(1.-y)+.012+fw,.075*(1.-y)*.3,abs(x)));}}al=mix(al,.42*(1.-vU.y)+.06,smoothstep(.35,1.4,fw));al*=1.-smoothstep(130.,230.,vZ);if(al<.03)discard;vec3 V=normalize(cameraPosition-vW);vec3 a=(vK.x<1.5?vec3(.085,.135,.024):vK.x<3.5?vec3(.060,.110,.020):vK.x<4.5?mix(vec3(.06,.10,.02),vec3(.52,.40,.03),smoothstep(.55,.8,vU.y)):vec3(.050,.095,.034))*(.55+.75*vU.y)*(.8+.4*r);vec3 N=normalize(vec3(0.,1.,0.)+V*.5);float bk=pow(sat(dot(-V,uSunDir)),3.);vec3 c=a*shI(N)+uSunCol*a/PI*(.55+1.6*bk)*max(sat(uSunDir.y*1.2+.12),.2);c+=beams(vW,N,V,a,.8);c=fogC(c,vW);oC=vec4(min(c,vec3(40.)),al);}`,{side:T.DoubleSide});
   m.alphaToCoverage=true;m.blending=T.CustomBlending;m.blendSrc=T.OneFactor;m.blendDst=T.ZeroFactor;m.blendSrcAlpha=T.ZeroFactor;m.blendDstAlpha=T.OneFactor;add(g,m,12,true,[F0[0]+60,11,F0[1],620]);}
 // ---- paragliders over the take-off at 61K ---------------------------------------------------------------------------------------------
 {const P=[],N=[],I=[],C=[],R=7.2;const n=12;for(let i=0;i<=n;i++){const t=(i/n-.5)*1.72,c=1.15*Math.sqrt(1-Math.pow(i/n*2-1,4)*.86);for(const[u,dy]of[[.62,0],[.1,.20],[-1,0]]){P.push(u*c,R*Math.cos(t)+dy,R*Math.sin(t));N.push(0,Math.cos(t),Math.sin(t));C.push(i/n);}}for(let i=0;i<n;i++)for(let k=0;k<2;k++){const a=i*3+k,b=a+3;I.push(a,b,a+1,a+1,b,b+1);}
  let k=P.length/3;for(const i of[0,2,4,5,7,8,10,12]){const t=(i/n-.5)*1.72;P.push(.1,R*Math.cos(t),R*Math.sin(t),.1,.9,Math.sign(t)*.2,.16,.9,Math.sign(t)*.2);for(let j=0;j<3;j++){N.push(0,1,0);C.push(-1);}I.push(k,k+1,k+2);k+=3;}const b=new T.BoxGeometry(1.25,.55,.5);const bp=b.attributes.position.array,bn=b.attributes.normal.array;for(let i=0;i<bp.length;i+=3){P.push(bp[i]-.2,bp[i+1]+.4,bp[i+2]);N.push(bn[i],bn[i+1],bn[i+2]);C.push(-2);}for(const i of b.index.array)I.push(i+k);
  const g=new T.InstancedBufferGeometry();g.setAttribute('position',BA(new Float32Array(P),3));g.setAttribute('aN',BA(new Float32Array(N),3));g.setAttribute('aK',BA(new Float32Array(C),1));g.setIndex(I);const G=[[800,342,72,44,.0],[868,358,-22,56,1.9],[792,352,212,46,3.6],[930,334,150,62,5.0],[985,308,34,66,2.7]],K=[[.86,.12,.06],[.95,.62,.04],[.06,.32,.75],[.12,.55,.22],[.80,.10,.42]];g.setAttribute('iA',new T.InstancedBufferAttribute(new Float32Array(G.flatMap(q=>q.slice(0,4))),4));g.setAttribute('iB',new T.InstancedBufferAttribute(new Float32Array(G.flatMap((q,i)=>[...K[i],q[4]])),4));g.instanceCount=G.length;
  const M=add(g,mat(`in vec3 position,aN;in float aK;in vec4 iA,iB;uniform float uTime;out vec3 vN;out float vK;flat out vec3 vC;void main(){float s=mod(iB.w,2.)<1.?1.:-1.,f=iB.w+uTime*9.5/iA.w*s;vec3 r=vec3(cos(f),0.,sin(f)),d=vec3(-r.z,0.,r.x)*s;vec3 c=iA.xyz+r*iA.w+vec3(0.,14.*sin(uTime*.07+iB.w*3.),0.);vec3 in_=-r,up=normalize(vec3(0.,1.,0.)+in_*.42),sd=cross(d,up);vK=aK;vC=iB.rgb;vN=d*aN.x+up*aN.y+sd*aN.z;place(c+(d*position.x+up*position.y+sd*position.z)*1.4);}`,`in vec3 vN;in float vK;flat in vec3 vC;void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);if(dot(N,V)<0.)N=-N;vec3 a=vK>-.5?mix(vC,vec3(.86),step(.5,fract(vK*3.+.25))*.9):vK<-1.5?vec3(.05,.06,.08):vec3(.05);float b=vK>-.5?.55*sat(uSunDir.y):0.;vec3 c=a*shI(N)+uSunCol*(lit(uSunDir,N,V,a,.8,.03)+a/PI*b*.6);fin(c,vW);}`,{side:T.DoubleSide}),7,true);M.userData.day=2;}
 group.traverse(q=>{q.updateMatrix&&q.updateMatrix();});
 return{group,U,update(cam,time,q,ph){U.uPx.value=(ph||600)/(2*Math.tan(cam.fov*Math.PI/360));const nt=sh.uNight.value,sy=sh.uSunDir.value.y;for(const m of group.children){const d=m.userData;if(d.night)m.visible=nt>.05;else if(d.day)m.visible=d.day===2?sy>.5&&nt<.05:nt<.5;}},dispose(){pt.dispose();}};}
