// The water of 北橫, and what the wind carries through the gorge: the emerald river with its rapids, the lake behind the dam, the fall beside the hairpin, leaves off the maples.
// Everything stands still in data/bh/river.png; only the water, the mist and the leaves move, and those move here.
import * as T from '../lib/three.module.min.js';
import {VCOM,FCOM} from './glsl.js';
const rnd=Math.random,cl=(v,a,b)=>v<a?a:v>b?b:v,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);};
const SKY=`uniform sampler2D uSkyT;uniform float uSkyR,uSkyK,uShift;
vec3 skyR(vec3 d,float l){float el=max(asin(clamp(d.y,-1.,1.))*57.29578-uShift,.12);vec3 e=textureLod(uSkyT,vec2(fract(atan(d.z,d.x)/(2.*PI)+uSkyR),1.-min(el,89.9)/90.),l).rgb;return e/max(1.-e,vec3(.012))*uSkyK;}`;
/** blended over what is there; the alpha of the picture (how far away it is) stays as it was */
const over=m=>{m.transparent=true;m.depthWrite=false;m.blending=T.CustomBlending;m.blendEquation=T.AddEquation;m.blendSrc=T.OneFactor;m.blendDst=T.OneMinusSrcAlphaFactor;m.blendSrcAlpha=T.ZeroFactor;m.blendDstAlpha=T.OneFactor;return m;};
/** falling water: sheets from lip to foot. list: [{p:[x,y,z, metres across, metres down from the lip, 0..1 across, how thin (0 solid .. 1 spray)] per corner, i, l: light at that place}] */
export function sheets(list,U){
 const P=[],A=[],I=[],Q=[];for(const f of list||[]){const n=f.p.length/7|0,o=P.length/3;for(let i=0;i<n;i++){const j=i*7;P.push(f.p[j],f.p[j+1],f.p[j+2]);A.push(f.p[j+3],f.p[j+4],f.p[j+5],f.p[j+6]);Q.push(...(f.l||[1,1,1,1]));}for(const v of f.i)I.push(v+o);}
 if(!P.length)return null;const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(P),3));g.setAttribute('aA',new T.BufferAttribute(new Float32Array(A),4));g.setAttribute('aS',new T.BufferAttribute(new Float32Array(Q),4));g.setIndex(I);
 return[g,over(new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,side:T.DoubleSide,vertexShader:VCOM+`in vec3 position;in vec4 aA,aS;out vec4 vA;flat out vec4 vS;void main(){vA=aA;vS=aS;place(position);}`,
    fragmentShader:FCOM+`in vec4 vA;flat in vec4 vS;void main(){float x=vA.x,y=vA.y,t=uTime,v=sqrt(1.2+y*17.),far=smoothstep(60.,420.,vZ);// it falls faster the further it has fallen: the pattern is laid out in time, not in metres
     float ty=(sqrt(1.2+y*17.)-1.1)/8.5;float a=vns(vec2(x*1.9+.4*sin(y*.7),ty*3.1-t*3.1)),b=vns(vec2(x*5.3+3.,ty*6.4-t*6.4)),c=vns(vec2(x*13.,ty*9.5-t*9.5));float s=a*.48+b*.34+c*.18;s=mix(s,.52,far*.75);
     float e=smoothstep(0.,.16,vA.z)*smoothstep(1.,.84,vA.z);float al=smoothstep(.30+.26*vA.w,.62+.24*vA.w,s+.10*e)*e*(1.-.55*vA.w);al=max(al,.34*e*(1.-vA.w));if(al<.01)discard;
     vec3 V=normalize(cameraPosition-vW);float bk=pow(max(dot(-V,uSunDir),0.),3.);vec3 w=mix(vec3(.50,.60,.60),vec3(.88,.92,.93),smoothstep(.35,.75,s));vec3 k=w*(shI(vec3(0.,1.,0.))*mix(.42,.95,vS.z)+uSunCol*(.10+.16*bk)*dot(vS,uLmSel)*(1.-.7*uCast));vec3 L=normalize(V+vec3(0.,.4,0.));k+=beams(vW,L,V,w,.6)+tails(vW,L,w*.4);k=fogC(k,vW);oC=vec4(min(k,vec3(40.))*al,al);}`}))];}
export class Gorge{
 constructor(pk,sh,tex){const h=pk.h;this.h=h;this.sh=sh;this.g=new T.Group();this.g.matrixAutoUpdate=false;this.own=[];this.acc=0;this.lf=0;
  const S={uSkyT:tex.sky.uSkyT,uSkyR:tex.sky.uSkyR,uSkyK:tex.sky.uSkyK,uShift:tex.sky.uShift},U=this.U=Object.assign({},sh,S,{uO:{value:new T.Vector3(...h.river.o)}});
  const add=(g,m,ro)=>{const q=new T.Mesh(g,m);q.frustumCulled=false;q.matrixAutoUpdate=false;q.renderOrder=ro;this.g.add(q);this.own.push(g,m);return q;};
  {// ---- the river ----
   const r=h.river,g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pk.get(r.p),4));g.setAttribute('aA',new T.BufferAttribute(pk.get(r.a),4));g.setAttribute('aD',new T.BufferAttribute(pk.get(r.d),4,true));g.setAttribute('aL',new T.BufferAttribute(pk.get(r.l),4,true));g.setIndex(new T.BufferAttribute(pk.get(r.i),1));
   add(g,new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,side:T.DoubleSide,vertexShader:VCOM+`in vec4 position,aA,aD,aL;uniform vec3 uO;out vec4 vA,vL;out vec2 vD;out float vP;void main(){vA=vec4(aA.x*.01,aA.y*.25,aA.zw*.001);vD=aD.xy;vL=aL;vP=position.w*.001;place(position.xyz*vec3(.125,.02,.125)+uO);}`,
   fragmentShader:FCOM+SKY+`in vec4 vA,vL;in vec2 vD;in float vP;
   float fbw(vec2 q){return vns(q)*.60+vns(q*2.3+7.)*.40;}
   void main(){if(vP<-.35)discard;vec3 V=normalize(cameraPosition-vW);float t=uTime,nr=1.-smoothstep(70.,480.,vZ),fl=vA.z,lk=max(vA.w,0.),pn=step(vA.w,-.5),v=mix(1.5+4.6*fl,.05,lk);vec2 q=vA.xy;vec3 al=vec3(vD.x,0.,vD.y),ac=vec3(-vD.y,0.,vD.x);
    // ripples travel down with the stream; on the lake they only shiver
    vec2 w1=vec2(q.x*.62,(q.y-v*t)*.30),w2=vec2(q.x*1.9+3.,(q.y-v*t*1.2)*.95+t*.2);const vec2 e=vec2(.12,0.);float h0=fbw(w1),h1=vns(w2);vec2 s=vec2(fbw(w1+e)-h0,fbw(w1+e.yx)-h0)/.12*vec2(.62,.30)*(.11+.24*fl)*(1.-.72*lk)+vec2(vns(w2+e)-h1,vns(w2+e.yx)-h1)/.12*vec2(1.9,.95)*(.030+.075*fl)*(1.-.45*lk);
    vec3 N=normalize(vec3(0.,1.,0.)-(ac*s.x+al*s.y)*nr);float dp=vP+.7*(vns(q*.21)-.5)*(1.-lk),sd=dot(vL,uLmSel),sh_=sd*mix(1.,.35,smoothstep(.2,.8,uCast));
    // jade: the finest rock flour hangs in it. Over the gravel it is clear, in the pools it is green, in the lake the green is deep and milky
    vec3 b=mix(vec3(.170,.165,.120),vec3(.070,.190,.142),smoothstep(-.1,1.1,dp));b=mix(b,mix(vec3(.018,.104,.086),vec3(.028,.138,.112),lk),smoothstep(.9,4.2,dp));b*=.86+.28*vns(q*vec2(.09,.035)+t*.01);b=mix(b,vec3(.020,.052,.040)+vec3(.05,.06,.045)*smoothstep(.9,.2,dp),pn);/* the pool under the fall lies in the shade of its cliff */
    vec3 up=vec3(0.,1.,0.),c=b*(shI(up)*mix(.45,1.,vL.b)+uSunCol*max(uSunDir.y,.05)*.31*sh_);
    // what it mirrors: the walls of the gorge up to forty degrees, the sky above them
    vec3 R=reflect(-V,N);R.y=abs(R.y)+.003;float az=atan(R.z,R.x),hz=.60+.16*(vns(vec2(az*3.1,2.))-.5)+.05*(vns(vec2(az*21.,7.))-.5),k=smoothstep(hz-.03,hz+.05,R.y);vec3 bn=normalize(vec3(-R.x,.45,-R.z)),bk=mix(vec3(.028,.044,.018),mix(vec3(.17,.045,.014),vec3(.21,.13,.028),vns(vec2(az*9.,3.))),smoothstep(.50,.72,vns(vec2(az*26.,R.y*11.))));vec3 r=mix(bk*(shI(bn)+uSunCol*sat(dot(bn,uSunDir))*.22),skyR(R,1.5),k);
    float fr=.02+.98*pow(1.-sat(dot(N,V)),5.);c=mix(c,r,min(fr*1.05,.96));
    vec3 H=normalize(V+uSunDir);float nh=sat(dot(N,H)),a2=mix(.006,.0016,lk),D=exp(-(1.-nh*nh)/(nh*nh)/a2)/(PI*a2*pow(max(nh,.05),4.)),F=.02+.98*pow(1.-max(dot(V,H),0.),5.);c+=uSunCol*min(F*D/(4.*max(V.y,.08)),9.)*sh_*mix(.55,1.,nr);
    // white water: long tongues where it falls, a lace along the stones
    float tg=vns(vec2(q.x*.95,(q.y-v*t)*.13))*.55+vns(vec2(q.x*2.6+7.,(q.y-v*t*1.12)*.42))*.45,ed=smoothstep(.55,.0,abs(vP-.12))*(1.-lk*.85);float fo=smoothstep(.70-.44*fl,.93-.40*fl,tg+.20*ed)*(.18+.82*smoothstep(.04,.34,fl+.55*ed));fo*=1.-lk*.9;fo=mix(fo,fo*.72+.10*fl,1.-nr);
    c=mix(c,vec3(.70,.745,.74)*(shI(up)*mix(.55,1.,vL.b)+uSunCol*(.10+.24*sh_)),sat(fo)*.88);c+=beams(vW,N,V,b,.5);fin(c,vW);}`}),17);}
  {const f=sheets(h.falls,U);if(f)this.fall=add(f[0],f[1],40);}
  /** how loud the water is for an ear at p: 0..1 for the fall, 0..1 for the river */
  this.ear={fall:0,river:0};}
 /** o: s of the car you follow, its speed, fx for mist and leaves, tod, wet */
 update(cam,dt,o){const p=cam.position,fx=o.fx,h=this.h;let f=0;
  for(const m of h.mist||[]){const d=Math.hypot(p.x-m[0],p.y-m[1],p.z-m[2]),q=m[4]/(1+(d/m[5])**1.7);if(q>f){f=q;this.ear.x=m[0];this.ear.z=m[2];}if(d<190&&fx){m.a=(m.a||0)+Math.min(dt,.05)*m[3]*(d<90?1:.5);while(m.a>1){m.a-=1;const a=rnd()*6.283,r=rnd()*m[6];fx.puff(m[0]+Math.cos(a)*r,m[1]+.3+rnd()*m[7],m[2]+Math.sin(a)*r,m[8]*(.5+rnd())+(rnd()-.5)*1.4,.5+1.1*rnd(),m[9]*(.5+rnd())+(rnd()-.5)*1.4,.55+.5*rnd(),2.6+2*rnd(),1.7+1.5*rnd(),m[1]-.6,[.80,.86,.88],1+.10+.09*rnd());}}}
  this.ear.fall=f;this.ear.river=h.river&&o.s>1300&&o.s<4200?1:.25;
  // leaves let go of the maples and drift across the road, more where the wood is red
  if(fx&&!o.wet&&dt>0){const k=sm(2900,3050,o.s)*sm(4260,4100,o.s)*.95+.16*sm(140,260,o.s);this.lf+=Math.min(dt,.05)*17*k;const fw=this._f||(this._f=new T.Vector3());cam.getWorldDirection(fw);while(this.lf>1){this.lf-=1;const a=(rnd()-.5)*1.7,c=Math.cos(a),s=Math.sin(a),r=7+34*rnd();fx.drift(p.x+(fw.x*c-fw.z*s)*r,p.y+1.2+5.5*rnd(),p.z+(fw.x*s+fw.z*c)*r,.9+.8*rnd(),-.25,.5*(rnd()-.5),p.y-3.2);}}
 }
 dispose(){for(const q of this.own)q.dispose();}
}
