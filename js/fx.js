// Moving effects: tyre smoke, sparks, skid marks, kicked-up leaves, exhaust flames, tail-light streaks, beam haze
import {waterLevel,puddle,crosswind} from './weather.js';import {patchAt,swept} from './surface.js';import {flood} from './climate.js';import {KICK,WATER} from './kick.js';
import * as T from '../lib/three.module.min.js';
import {VCOM,FCOM} from './glsl.js';
const rnd=()=>Math.random();const P2=(m)=>{m.blending=T.CustomBlending;m.blendEquation=T.AddEquation;m.blendSrcAlpha=T.ZeroFactor;m.blendDstAlpha=T.OneFactor;m.transparent=true;m.depthWrite=false;return m;};
function smokeTex(){const N=256,c=document.createElement('canvas');c.width=c.height=N*2;const x=c.getContext('2d');const im=x.createImageData(N*2,N*2);
 const G=(s)=>{const g=new Float32Array(33*33);let r=s*7919+1;for(let i=0;i<g.length;i++){r=(r*16807)%2147483647;g[i]=r/2147483647;}return(u,v)=>{u=((u%32)+32)%32;v=((v%32)+32)%32;const i=u|0,j=v|0,f=u-i,h=v-j;const a=f*f*(3-2*f),b=h*h*(3-2*h);return(g[j*33+i]*(1-a)+g[j*33+i+1]*a)*(1-b)+(g[(j+1)*33+i]*(1-a)+g[(j+1)*33+i+1]*a)*b;};};
 for(let q=0;q<4;q++){const n=G(q+3),m=G(q+11);const H=new Float32Array(N*N);for(let j=0;j<N;j++)for(let i=0;i<N;i++){const u=(i+.5)/N*2-1,v=(j+.5)/N*2-1;const w=(m(i/40,j/40)-.5)*.55,w2=(m(i/40+9,j/40+5)-.5)*.55;const U=u+w,V=v+w2;const r=Math.hypot(U,V);let f=0,a=.5,k=3.2;for(let o=0;o<5;o++){f+=Math.abs(n(U*k+16,V*k+16)*2-1)*a;a*=.52;k*=2.03;}const b=Math.max(0,1-r*r*1.35);const e=Math.max(0,1-Math.max(Math.abs(u),Math.abs(v))**6);{const q=Math.max(0,Math.min(1,b*1.30-f*.62));H[j*N+i]=q*q*(3-2*q)*e;}}
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const h=H[j*N+i],hx=H[j*N+Math.min(N-1,i+2)]-H[j*N+Math.max(0,i-2)],hy=H[Math.min(N-1,j+2)*N+i]-H[Math.max(0,j-2)*N+i];const k=((j+(q>>1)*N)*N*2+i+(q&1)*N)*4;im.data[k]=Math.max(0,Math.min(255,128-hx*330));im.data[k+1]=Math.max(0,Math.min(255,128-hy*330));im.data[k+2]=h*255;im.data[k+3]=255;}}
 x.putImageData(im,0,0);const t=new T.CanvasTexture(c);t.colorSpace=T.NoColorSpace;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.flipY=false;return t;}
class Ring{// instanced ring buffer; only freshly spawned slots are uploaded
 constructor(n,attrs,base,index){this.n=n;this.i=0;const g=this.g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(base),2));g.boundingSphere=new T.Sphere(new T.Vector3(),1e6);g.setIndex(index||[0,1,2,1,3,2]);this.a={};for(const[k,s]of Object.entries(attrs)){const b=new T.InstancedBufferAttribute(new Float32Array(n*s).fill(k==='aT'?-99:0),s);b.setUsage(T.DynamicDrawUsage);b.onUpload(()=>{b.full=0;});g.setAttribute(k,b);this.a[k]=b;}g.instanceCount=n;this.lo=1e9;this.hi=-1;}
 put(o){const i=this.i;this.i=(i+1)%this.n;for(const k in o){const b=this.a[k],v=o[k];b.array.set(v,i*b.itemSize);}this.lo=Math.min(this.lo,i);this.hi=Math.max(this.hi,i);}
 flush(){if(this.hi<0)return;for(const k in this.a){const b=this.a[k];if(!b.full&&b.updateRanges.length>24){b.clearUpdateRanges();b.full=1;/* nothing listed: all of it goes up */}else if(!b.full)b.addUpdateRange(this.lo*b.itemSize,(this.hi-this.lo+1)*b.itemSize);b.needsUpdate=true;}this.lo=1e9;this.hi=-1;}}
const QD=[-1,-1,1,-1,-1,1,1,1];
/** fallen leaves where a road does not name its own (tracks.js: litter) */
const DRY=[[.30,.185,.065],[.40,.27,.095],[.235,.125,.045],[.44,.35,.13],[.195,.145,.055]];
export class FX{
 constructor(sh,leafTex,q=1){this.sh=sh;this.g=new T.Group();this.g.matrixAutoUpdate=false;this.t=0;const U=this.U={...sh,uT:{value:0},uSm:{value:smokeTex()},uSmokeK:{value:1},uBox:{value:new T.Matrix4()},uBoxK:{value:0}};this.LMU=`uniform sampler2D uLMs;`;
  const add=(geo,mat,ro)=>{const m=new T.Mesh(geo,mat);m.frustumCulled=false;m.matrixAutoUpdate=false;m.renderOrder=ro;this.g.add(m);return m;};
  // ---- smoke -----
  this.smoke=new Ring(Math.round(460*q),{aP:4,aV:4,aT:4,aC:4},QD);
  const sm=P2(new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,vertexShader:VCOM+`in vec2 position;in vec4 aP,aV,aT,aC;uniform float uT;out vec2 vU,vQ;out vec4 vC;out float vK;flat out vec3 vX,vY;
   void main(){float t=(uT-aT.x)/aT.y;if(t<0.||t>=1.){gl_Position=vec4(0,0,2,1);return;}float a=t*aT.y;float dr=(1.-exp(-a*2.6))/2.6;vec3 c=aP.xyz+aV.xyz*dr+vec3(.35*sin(aT.w*9.+a*.8),.55,.35*cos(aT.w*7.+a*.7))*a*(.6+.6*t);float sz=aP.w*(1.+aV.w*(1.-exp(-a*1.9)));float ro=aT.w*6.28+a*(fract(aT.w*7.)-.5)*1.5;float cs=cos(ro),sn=sin(ro);
   vec3 X=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),Y=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vec2 p=position*mat2(cs,-sn,sn,cs);vX=X*cs+Y*sn;vY=-X*sn+Y*cs;vec3 w=c+(X*p.x+Y*p.y)*sz;w.y=max(w.y,aT.z+.02);vQ=position;float q=floor(fract(aT.w*13.)*4.);vU=(position*.5+.5+vec2(mod(q,2.),floor(q*.5)))*.5;vC=aC;vK=smoothstep(0.,.06,t)*pow(1.-t,1.6)*smoothstep(.25,1.4,distance(c,cameraPosition))*smoothstep(-.1,.45,w.y-aT.z);place(w);}`,
   fragmentShader:FCOM+`uniform sampler2D uSm;uniform float uSmokeK;in vec2 vU,vQ;in vec4 vC;in float vK;flat in vec3 vX,vY;void main(){vec3 s=texture(uSm,vU).rgb;float al=vC.a>1.?s.b*vK*(vC.a-1.)*smoothstep(.9,3.4,vZ):s.b*vK*vC.a*uSmokeK*smoothstep(1.2,11.,vZ)*(.55+.45*smoothstep(8.,40.,vZ));if(al<.004)discard;vec3 V=normalize(cameraPosition-vW);vec2 n=s.xy*2.-1.;vec3 N=normalize(vX*n.x+vY*n.y+V*.75);float w=dot(N,uSunDir)*.5+.5;float fw=pow(max(dot(-V,uSunDir),0.),6.);vec3 a=vC.rgb;vec3 c=a*(shI(N)*1.05+uSunCol*(w*w*.30+fw*.55)*.8);
    for(int i=0;i<2;i++){if(uHC[i].w>0.){vec4 q=uHM[i]*vec4(vW,1.);if(q.w>.3){vec2 u=q.xy/q.w;if(abs(u.x)<1.&&abs(u.y)<1.){float d2=dot(uHP[i].xyz-vW,uHP[i].xyz-vW);/* spray right at the lamp must not blind the driver behind it */c+=a*uHC[i].rgb*uHC[i].w*texture(uCookie,u*.5+.5).r*smoothstep(1.5,42.,d2)/(d2+30.)*(.10+.5*pow(max(dot(-V,normalize(vW-uHP[i].xyz)),0.),3.));}}}
     float k=uTailK[i];if(k>0.){vec3 L=uTailP[i].xyz-vW;c+=a*vec3(1.,.05,.03)*min(k,3.)*.22/(dot(L,L)+1.6);}}
    {vec3 L;if(uBea.w>0.)c+=a*beaK(vW,L)*.55;if(uFir.w>0.)c+=a*firK(vW,L)*.8;}
    c=fogC(c,vW);oC=vec4(min(max(c,0.),vec3(30.))*al,al);}`}));sm.blendSrc=T.OneFactor;sm.blendDst=T.OneMinusSrcAlphaFactor;this.smokeM=add(this.smoke.g,sm,46);
  // Each contact patch emits overlapping mist sheets. They stay in world
  // space after release, so the wake follows the path through a corner.
  this.mist=new Ring(320,{aP:4,aV:4,aT:4},QD);
  this.sprayPhase=new Float32Array(8);
  this.side=[0,0];
  const mist=P2(new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,
   vertexShader:VCOM+`in vec2 position;in vec4 aP,aV,aT;uniform float uT;
    out vec2 uv;out float fade;out float lift;flat out vec2 trail;
    void main(){
     float age=uT-aT.x,t=age/aT.y;
     if(t<0.||t>=1.){gl_Position=vec4(0,0,2,1);return;}
     float drag=(1.-exp(-age*3.6))/3.6;
     vec3 center=aP.xyz+aV.xyz*drag;
     float dist=distance(cameraPosition,center);
     float spread=1.-exp(-age*5.);
     float width=.38+spread*aV.w;
     float height=.32+spread*(.71+.36*aV.y);
     // Tyre spray from traffic starts low and fans away from the axle.
     // Project the lateral direction into the current view. The sign
     // reverses naturally on approach and fades to zero for a side view.
     trail=vec2(0.);
     vec2 corner=position*vec2(width,height);
     if(aT.w!=0.){
      vec2 side=sign(aT.w)*vec2(-aV.z,aV.x)/max(length(aV.xz),.1);
      float wing=dot(vec2(viewMatrix[0].x,viewMatrix[2].x),side);
      corner.y*=.59;
      corner.x+=wing*(.112+.277*spread)*position.y;
      trail=vec2(1.,(abs(aT.w)-1.)*(1.-smoothstep(0.,.29,age)));
     }
     vec3 offset=transpose(mat3(viewMatrix))*vec3(corner,0.);
     // Lean the lower edge toward the viewer so it feathers into the
     // sloping road instead of cutting a horizontal line across the asphalt.
     lift=center.y+offset.y-aP.y+.10;
     vec3 point=center+offset;
     point=mix(point,cameraPosition,mix(.52,.11,trail.x)*max(0.,-position.y));
     uv=(position*.5+.5+vec2(mod(aT.z,2.),floor(aT.z*.5)))*.5;
     fade=aP.w*smoothstep(.0,.038,age)*(1.-smoothstep(.09,1.,t))*
       smoothstep(1.25,3.15,dist)*(1.-smoothstep(45.,85.,dist));
     place(point);
    }`,
   fragmentShader:FCOM+`uniform sampler2D uSm;uniform float uBoxK;in vec2 uv;in float fade,lift;flat in vec2 trail;
    void main(){
     float cloud=texture(uSm,uv).b;
     vec2 freq=mix(vec2(3.73),vec2(5.7,3.3),trail.x);
     vec3 grain=texture(uSm,fract(uv*freq)).rgb;
     float fringe=grain.b;
     float a=cloud*(.79+.53*fringe)*fade*smoothstep(-.16,.28,lift+.08*fringe);
     if(trail.x>.5)a*=clamp(1.+(grain.r-grain.g)*1.14,.47,1.48);
     a*=smoothstep(1.45,3.4,vZ)*(1.-.30*uBoxK);
     if(a<.003)discard;
     vec3 col=mix(vec3(.53,.63,.71),vec3(.12,.17,.23),uNight);
     col+=vec3(.226,.023,.008)*trail.y*smoothstep(.05,.58,lift)*uNight;
     for(int i=0;i<2;i++){
      vec3 delta=vW-uTailP[i].xyz;
      col+=vec3(.47,.046,.018)*min(2.,uTailK[i])/(1.+.57*dot(delta,delta));
     }
     // Scatter each headlight cookie inside the moving spray volume.
     if(uNight>.05)for(int j=0;j<2;j++){
      vec4 beam=uHM[j]*vec4(vW,1.);
      if(beam.w<.7||uHC[j].w<=0.)continue;
      vec2 q=beam.xy/beam.w;
      if(max(abs(q.x),abs(q.y))<1.){
       float cone=texture(uCookie,q*.5+.5).r;
       col+=min(vec3(.48),uHC[j].rgb*uHC[j].w*cone/(42.+beam.w*beam.w))*.64;
      }
     }
     oC=vec4(col*a,a);
    }`}));
  mist.blendSrc=T.OneFactor;mist.blendDst=T.OneMinusSrcAlphaFactor;
  this.mistMesh=add(this.mist.g,mist,47);
  // ---- sparks -----
  this.spark=new Ring(170,{aP:4,aV:4,aT:4},QD);const sp=P2(new T.RawShaderMaterial({glslVersion:T.GLSL3,side:T.DoubleSide/* seen from either side */,uniforms:U,vertexShader:VCOM+`in vec2 position;in vec4 aP,aV,aT;uniform float uT;out vec2 vQ;out float vK;
   vec3 at(float a){float dr=(1.-exp(-a*1.1))/1.1;vec3 p=aP.xyz+aV.xyz*dr+vec3(0,-4.9*a*a,0);float g=aT.z+.015;if(p.y<g)p.y=g+(g-p.y)*.32;return p;}
   void main(){float a=uT-aT.x,t=a/aT.y;if(t<0.||t>=1.){gl_Position=vec4(0,0,2,1);return;}vec3 p=at(a),q=at(max(0.,a-.022));vec3 d=p-q;float l=length(d);d/=max(l,1e-4);vec3 V=normalize(cameraPosition-p);vec3 S=normalize(cross(d,V)+1e-5);float w=aP.w*(.6+.004*distance(p,cameraPosition)/.01*.25);vec3 o=mix(q,p,position.x*.5+.5)+S*position.y*w;vQ=position;vK=pow(1.-t,.7);place(o);}`,
   fragmentShader:FCOM+`in vec2 vQ;in float vK;void main(){float k=(1.-vQ.y*vQ.y)*(.4+.6*(vQ.x*.5+.5));vec3 c=mix(vec3(1.,.22,.03),vec3(1.,.75,.35),vK)*vK*k*26.;oC=vec4(fogC(c,vW)*1.,0.);}`}));sp.blendSrc=T.OneFactor;sp.blendDst=T.OneFactor;add(this.spark.g,sp,47);
  // ---- leaves -----
  this.leaf=new Ring(Math.round(170*q),{aP:4,aV:4,aT:4,aC:4},QD);const lf=new T.RawShaderMaterial({glslVersion:T.GLSL3,side:T.DoubleSide,uniforms:{...U,uLeaf:{value:leafTex}},vertexShader:VCOM+`in vec2 position;in vec4 aP,aV,aT,aC;uniform float uT,uBoxK;uniform mat4 uBox;out vec2 vQ;out vec3 vN;flat out vec4 vC;
   void main(){float a=uT-aT.x,t=a/aT.y;if(t<0.||t>=1.){gl_Position=vec4(0,0,2,1);return;}float dr=(1.-exp(-a*1.7))/1.7;vec3 p=aP.xyz+aV.xyz*dr+vec3(0,-1.15*a*a/(1.+a*.55)-aV.w*a*a,0)+vec3(sin(a*3.+aT.w*20.),0.,cos(a*2.6+aT.w*13.))*.16*min(a,1.)/(1.+aV.w*3.);/* aV.w: how heavy it is. A leaf sails, a stone falls */float fl=step(p.y,aT.z+.02);p.y=max(p.y,aT.z+.02);float r1=aT.w*40.+a*(6.+4.*aT.w)*(1.-fl),r2=aT.w*17.+a*5.*(1.-fl);if(fl>.5){r1=0.;}vec3 X=vec3(cos(r2),0.,sin(r2)),Z=vec3(-sin(r2),0.,cos(r2)),Y=vec3(0,1,0);vec3 U1=X*cos(r1)+Y*sin(r1);vN=normalize(cross(Z,U1));float s=aP.w*min(1.,(1.-t)*5.);if(uBoxK>.5){/* never through the cabin you sit in */vec3 l=(uBox*vec4(p,1.)).xyz;if(abs(l.x-.27)<.95&&abs(l.y+.36)<.72&&l.z>-1.2&&l.z<1.7)s=0.;}vQ=position;vC=aC;place(p+(U1*position.x+Z*position.y*.8)*s);}`,
   fragmentShader:FCOM+`in vec2 vQ;in vec3 vN;flat in vec4 vC;void main(){vec2 q=vQ;/* bamboo and acacia: long, narrow, pointed. 2: the petal of a cherry, round, with a nick at its tip. 3: a maple leaf, five pointed lobes on a stalk */if(vC.w>2.5){float a=atan(q.y,q.x+.12),r=length(vec2(q.x+.12,q.y)),l=abs(fract(a/1.05+.5)-.5)*2.;float e=mix(1.02,.40,pow(l,.72))*mix(1.,.62,smoothstep(1.2,2.6,abs(a)));if(r>e*.96&&!(q.x<-.1&&abs(q.y)<.035))discard;}else if(abs(q.y)>(vC.w>1.5?.70*sqrt(max(1.-q.x*q.x,0.))*(1.+.28*q.x):.34*(1.-q.x*q.x)*(1.-.25*q.x)))discard;if(vC.w>1.5&&vC.w<2.5&&q.x>.66&&abs(q.y)<(q.x-.66)*.9)discard;vec3 V=normalize(cameraPosition-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;vec3 al=vC.rgb*(vC.w>2.5?.80+.30*smoothstep(.10,.0,abs(sin(atan(q.y,q.x+.12)*3.))*length(q)):vC.w>1.5?.92+.14*q.x:.75+.35*smoothstep(.03,.0,abs(q.y)));vec3 c=al*shI(N)+uSunCol*al/PI*(abs(dot(N,uSunDir))*.7+.2)*.7+beams(vW,normalize(N+V),V,al,.8)+tails(vW,V,al);c=fogC(c,vW);oC=vec4(c,1./vZ);}`});add(this.leaf.g,lf,14);
  // ---- exhaust flames ------
  this.flame=new Ring(14,{aP:4,aV:4,aT:4},QD);const fl=P2(new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,vertexShader:VCOM+`in vec2 position;in vec4 aP,aV,aT;uniform float uT;out vec2 vQ;out vec3 vK;void main(){float a=uT-aT.x,t=a/aT.y;if(t<0.||t>=1.){gl_Position=vec4(0,0,2,1);return;}vec3 d=normalize(aV.xyz);vec3 p=aP.xyz+vec3(aV.w,0.,aT.z)*a+d*(position.x*.5+.5)*aP.w*(.50+.75*sqrt(t));vec3 V=normalize(cameraPosition-p);/* this way round it faces the eye: the other way it was culled and nobody ever saw a flame */vec3 S=normalize(cross(V,d)+1e-5);float end=pow(abs(dot(d,V)),4.);vQ=position;vK=vec3(1.-t,aT.w,end);place(p+S*position.y*aP.w*(.19+.05*end));}`,
   fragmentShader:FCOM+`in vec2 vQ;in vec3 vK;uniform float uT;
   // a tongue of burning petrol: blue where it leaves the pipe, then yellow, torn orange at its tip
   void main(){float x=vQ.x*.5+.5,q=uT*31.+vK.y*50.;float n=vns(vec2(x*4.-q,vQ.y*2.2+vK.y*9.)),n2=vns(vec2(x*9.-q*1.7,vQ.y*5.+vK.y*23.));float yy=abs(vQ.y+(n-.5)*.55*x);float w=mix(.34,.86,smoothstep(0.,.28,x))*(1.-x*.82);float k=(1.-smoothstep(w*.18,w,yy+n2*.22*x))*(1.-smoothstep(.45,.98,x+n*.42-.12))*smoothstep(0.,.05,x);k*=vK.x*(1.-.55*vK.z);
    vec3 c=mix(vec3(.10,.22,1.)*3.4,mix(vec3(1.,.55,.13)*8.5,vec3(1.,.20,.025)*5.,smoothstep(.35,.85,x+n2*.2)),smoothstep(.02,.30,x))*k;c+=vec3(1.,.80,.46)*k*k*k*6.*smoothstep(.62,.10,x);oC=vec4(c,0.);}`}));fl.blendSrc=T.OneFactor;fl.blendDst=T.OneFactor;add(this.flame.g,fl,48);
  // ---- skid marks: one long ribbon ring per tyre --------
  const SN=this.SN=420;this.skid=[];const sk=P2(new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,vertexShader:VCOM+`in vec4 position;in vec2 aK;out vec2 vK;void main(){vK=aK;place(position.xyz+vec3(0,.004,0));}`,fragmentShader:FCOM+`in vec2 vK;void main(){float e=smoothstep(1.,.72,abs(vK.y));float n=vns(vec2(vW.x*7.+vW.z*3.,vW.z*9.-vW.x*2.));float k=vK.x*e*(.55+.55*n)*smoothstep(130.,40.,vZ);oC=vec4(vec3(1.-.74*sat(k)),1.);}`}));sk.blendSrc=T.ZeroFactor;sk.blendDst=T.SrcColorFactor;sk.polygonOffset=true;sk.polygonOffsetFactor=-3;sk.polygonOffsetUnits=-6;
  for(let i=0;i<8;i++){const g=new T.BufferGeometry();const p=new T.BufferAttribute(new Float32Array(SN*2*4),4),k=new T.BufferAttribute(new Float32Array(SN*2*2),2);p.setUsage(T.DynamicDrawUsage);k.setUsage(T.DynamicDrawUsage);g.setAttribute('position',p);g.setAttribute('aK',k);const ix=[];for(let j=0;j<SN-1;j++)ix.push(j*2,j*2+1,j*2+2,j*2+1,j*2+3,j*2+2);g.setIndex(ix);const m=add(g,sk,5);this.skid.push({p,k,i:0,on:false,lx:0,lz:0,g,m});}
  // ---- tail-lamp streaks ------
  const TN=this.TN=26;this.trail=[];this.trU={...U,uTK:{value:0}};const tm=P2(new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:this.trU,side:T.DoubleSide,vertexShader:VCOM+`in vec3 position;in vec3 aD;in vec2 aK;out vec2 vK;void main(){vec3 V=normalize(cameraPosition-position);vec3 S=normalize(cross(aD+vec3(1e-5),V));vK=aK;place(position+S*aK.y*(.026*aK.x+.007));}`,fragmentShader:FCOM+`uniform float uTK;in vec2 vK;void main(){float e=1.-vK.y*vK.y;vec3 c=vec3(1.,.035,.018)*e*vK.x*vK.x*uTK*2.6;oC=vec4(fogC(c,vW)-fogC(vec3(0.),vW),0.);}`}));tm.blendSrc=T.OneFactor;tm.blendDst=T.OneFactor;
  for(let i=0;i<4;i++){const g=new T.BufferGeometry();const mkA=n=>{const b=new T.BufferAttribute(new Float32Array(TN*2*n),n);b.setUsage(T.DynamicDrawUsage);return b;};const p=mkA(3),d=mkA(3),k=mkA(2);g.setAttribute('position',p);g.setAttribute('aD',d);g.setAttribute('aK',k);const ix=[];for(let j=0;j<TN-1;j++)ix.push(j*2,j*2+1,j*2+2,j*2+1,j*2+3,j*2+2);g.setIndex(ix);this.trail.push({p,d,k,h:[],m:add(g,tm,45)});}
  this.acc=[0,0,0,0,0,0,0,0];this.gd=[0,0,0,0,0,0,0,0];this.bt=[0,0,0,0,0,0,0,0];this.tide=0;this.wade=-9;this.la=[0,0];this.LC=[[.11,.19,.035],[.22,.25,.05],[.36,.32,.10],[.08,.14,.03],[.62,.16,.27]];this.LC0=this.LC;this.pink=0;}
 /** what lies on this road and is swept up by the tyres */
 litter(K){this.LC=K.litter||this.LC0;this.LD=K.litter||DRY;this.pink=0;}
 petal(x,y,z,vx,vy,vz,gy,deep){const q=.82+.18*rnd();this.leaf.put({aP:[x,y,z,.030+.016*rnd()],aV:[vx,vy,vz,0],aT:[this.t,3.6+1.6*rnd(),gy,rnd()],aC:deep?[.72*q,.13*q,.27*q,2]:[.93*q,.66*q,.76*q,2]});}
 /** one leaf that lets go of its tree and sails down */
 drift(x,y,z,vx,vy,vz,gy){const c=this.LC[(rnd()*5)|0],q=.8+.3*rnd();this.leaf.put({aP:[x,y,z,.050+.024*rnd()],aV:[vx,vy,vz,0],aT:[this.t,4+2.4*rnd(),gy,rnd()],aC:[c[0]*q,c[1]*q,c[2]*q,3]});}
 clear(){this.sprayPhase.fill(0);this.side.fill(0);for(const r of[this.mist,this.smoke,this.spark,this.leaf,this.flame]){r.a.aT.array.fill(-99);r.lo=0;r.hi=r.n-1;}for(const s of this.skid){s.k.array.fill(0);s.k.needsUpdate=true;s.on=false;}for(const t of this.trail)t.h.length=0;}
 puff(x,y,z,vx,vy,vz,size,grow,life,gy,col,al){this.smoke.put({aP:[x,y,z,size],aV:[vx,vy,vz,grow],aT:[this.t,life,gy,rnd()],aC:[...col,al]});}
 sparks(x,y,z,vx,vy,vz,n,gy,spr=2.4){for(let i=0;i<n;i++)this.spark.put({aP:[x+(rnd()-.5)*.1,y+(rnd()-.5)*.1,z+(rnd()-.5)*.1,.006+.006*rnd()],aV:[vx*(.35+.6*rnd())+(rnd()-.5)*spr,vy+rnd()*spr*.9,vz*(.35+.6*rnd())+(rnd()-.5)*spr,0],aT:[this.t+rnd()*.02,.25+.5*rnd()*rnd()+.1,gy,rnd()]});}
 leaves(x,y,z,vx,vy,vz,n,gy,pal){for(let i=0;i<n;i++){const pk=!pal&&rnd()<this.pink*.85,c=pk?[.92,.62+.10*rnd(),.74]:(pal||this.LC)[(rnd()*5)|0];this.leaf.put({aP:[x+(rnd()-.5)*1.4,y,z+(rnd()-.5)*1.4,.035+.03*rnd()],aV:[vx+(rnd()-.5)*2.4,vy*(.4+rnd()),vz+(rnd()-.5)*2.4,0],aT:[this.t,1.6+1.8*rnd(),gy,rnd()],aC:[...c,pk?2:1]});}}
 /** a flame out of the pipe; vx, vz: it goes along with the car */
 fire(x,y,z,dx,dy,dz,s,vx=0,vz=0){this.flame.put({aP:[x,y,z,s],aV:[dx,dy,dz,vx],aT:[this.t+.012*rnd(),.075+.065*rnd(),vz,rnd()]});}
 /** one drop of water that flies and is gone */
 drop(x,y,z,vx,vy,vz,gy){this.leaf.put({aP:[x,y,z,.010+.013*rnd()],aV:[vx,vy,vz,2.6],aT:[this.t,.45+.35*rnd(),gy,rnd()],aC:[.90,.97,1.,2]});}
 /** one crumb of whatever lies there. B: a line of kick.js */
 crumb(B,x,y,z,vx,vy,vz,gy){const c=B[0][rnd()*B[0].length|0],q=.82+.36*rnd();this.leaf.put({aP:[x,y,z,B[2]*(.55+.9*rnd()*rnd()+.1)],aV:[vx,vy,vz,B[5]],aT:[this.t,.65+.55*rnd(),gy,rnd()],aC:[c[0]*q,c[1]*q,c[2]*q,B[4]]});}
 /** the nose dives into water, or off the tarmac onto whatever lies there: one wide sheet to both sides */
 plunge(i,c,cv,k,v,n0){if(!cv||!cv.g.visible||v<4)return;const K=KICK[k],n=n0||K&&K.in;if(!n)return;const cs=Math.cos(c.psi),sn=Math.sin(c.psi),g=cv.geo,y=c.y-c.zcg,q=Math.min(1,v/24),rain=(this.sh.uWeather?.value.x||0)>0;for(let j=0;j<n;j++){const s=j&1?1:-1,x=g.ax+.35*(rnd()-.3),z=s*(g.tr/2+.1*rnd()),px=c.x+cs*x-sn*z,pz=c.z+sn*x+cs*z,o=s*(1.6+4.4*rnd())*(.4+.6*q);
   if(k===5){
    // Wheels throw fans outwards. The breaker carries its spray inland.
    this.wade=this.t;
    // First contact at the seaward A pillar and wing. Spray shears
    // backwards over the roof and scatters off the near edge of the hood.
    if(n0&&j%3!==0){
     const dx=g.ax+.28-1.72*rnd(),dz=g.tr*(.37+.17*rnd());
     const X=c.x+cs*dx-sn*dz,Z=c.z+sn*dx+cs*dz,Y=y+.78+.51*rnd();
     const inward=-3.2-6.3*rnd(),vx=c.vx*.80-inward*sn,vz=c.vz*.80+inward*cs;
     this.drop(X,Y,Z,vx,.5+3.7*rnd(),vz,y);
     this.drop(X,Y,Z,vx*.91,.35+2.6*rnd(),vz*.91,y);
     if(j%4===0)this.mist.put({aP:[X,Y,Z,.11+.18*rnd()],aV:[vx,.22+2.3*rnd(),vz,.71+.62*rnd()],aT:[this.t,.24+.19*rnd(),rnd()*4|0,0]});
     continue;
    }
    const side=n0?-2.5-5*rnd():o*1.32;
    const up=(1.4+4.6*rnd())*q;
    this.drop(px,y+.10,pz,c.vx*.78-sn*side,up,c.vz*.78+cs*side,y);
    this.drop(px,y+.08,pz,c.vx*.64-sn*side*1.4,up*.68,c.vz*.64+cs*side*1.4,y);
    if(!(j%2))this.mist.put({aP:[px,y+.13,pz,.22+.23*rnd()],aV:[c.vx*.56-sn*side,up*.73,c.vz*.56+cs*side,1.05+.51*rnd()],aT:[this.t,.28+.22*rnd(),rnd()*4|0,0]});
   }
   else if(WATER[k]){this.wade=this.t;this.mist.put({aP:[px,y+.12,pz,.62+.34*rnd()],aV:[c.vx*.55-sn*o*1.25,1.6+3.6*rnd()*q,c.vz*.55+cs*o*1.25,1.3+1.9*rnd()],aT:[this.t-.03*rnd(),.62+.42*rnd(),rnd()*4|0,0]});this.drop(px,y+.1,pz,c.vx*.8-sn*o*(1.2+rnd()),2.2+3.4*rnd()*q,c.vz*.8+cs*o*(1.2+rnd()),y);if(j%3===0)this.puff(px,y+.2,pz,c.vx*.5-sn*o*.8,2.2+2.4*rnd(),c.vz*.5+cs*o*.8,.22,3.6,.55+.3*rnd(),y,[.80,.86,.88],1+.30);}
   else{const D=K.dust,w=D&&(rain?K.wet:D[0]);if(D)this.puff(px,y+.12,pz,c.vx*.30-sn*o*.4,.5+.7*rnd(),c.vz*.30+cs*o*.4,.34*D[2],(4.5+2*rnd())*D[3],(rain?.5:1.3+.8*rnd())*D[4],y,w,1+Math.min(.62,.42*q*D[5]));
    if(K.bits)for(let u=0;u<2;u++)this.crumb(K.bits,px,y+.08,pz,c.vx*(.55+.3*rnd())-sn*o*(.7+rnd()),(.5+rnd())*K.bits[3]*q,c.vz*(.55+.3*rnd())+cs*o*(.7+rnd()),y);
    if(K.leaf)this.leaves(px,y+.10,pz,c.vx*.35-sn*o*.9,1.8+2.2*rnd()*q,c.vz*.35+cs*o*.9,2,y,this.LD);}}}
 /** feed one car's state every frame. gy = road height under a wheel */
 car(i,c,cv,dt,o){const g=cv.geo,mw=cv.g.matrixWorld,v=this._v||(this._v=new T.Vector3());const cs=Math.cos(c.psi),sn=Math.sin(c.psi);
  cv.water=0;cv.contact=0;cv.leftWater=cv.rightWater=0;
  const tunRange=c.tr?.kit?.tun,weather=this.sh.uWeather?.value;
  const wet=tunRange&&c.s>tunRange[0]&&c.s<tunRange[1]?0:
   weather?weather.x*waterLevel(c.s,weather.y):this.sh.uRain.value;
  const yaw=c.r||0;
  const force=-(c.ay||yaw*c.spd)*.32-(c.beta||0)*5;
  this.side[i]+=(Math.max(-6,Math.min(6,force))-this.side[i])*(1-Math.exp(-dt*6));
  const gust=weather?crosswind(c.s,weather.y):0;
  const side=gust+this.side[i]+4.8*Math.sin(c.beta||0)*Math.min(1,c.spd/24),rush=Math.min(1,Math.max(0,(c.spd-6)/25));
  for(let k=0;k<4;k++){const w=c.w[k];const wx=k<2?g.ax:-g.ax,wz=(k&1?1:-1)*g.tr/2;const x=c.x+cs*wx-sn*wz,z=c.z+sn*wx+cs*wz,y=w.yr??c.y-.45;const id=i*4+k;const S=this.skid[id];
   // smoke
   const sl=w.skid||0;
   // Shared mountain breeze in world axes; hot rubber hangs longer than dust.
   const heat=Math.max(0,Math.min(1,((w.T??65)-42)/68));
   const wind=.8+.47*Math.sin(this.t*.54+z*.014);
   const along=w.s||c.s+wx,across=w.d??c.d+wz,lies=c.tr&&c.tr.pa?patchAt(c.tr,along,across):null,kd=lies&&!(lies.q.rut>1.5&&swept(lies,along,across))?lies.k:0,KK=KICK[kd],water=Math.max(kd===20?this.tide:WATER[kd]||0,this.sh.uFloodK&&this.sh.uFloodK.value>.05&&c.tr?.9*flood(c.tr,along,this.sh.uFloodK.value):0),ford=water>.1,cover=!!(KK&&KK.cover),spray=wet>0&&!cover||ford;/* what lies under this wheel */
   if(ford)this.wade=this.t;
   if(KK&&c.spd>2.5&&w.Fz>150&&!(o.seat&&k<2)){// loose ground: it hangs behind the car as dust, jumps up in crumbs; in the rain only dark spatter
    const mud=wet>.12,slide=Math.min(1,sl+Math.abs(c.beta||0)*1.6),go=Math.min(1,c.spd/23),axle=(k>1?1:.42)*(o.smoke??1),D=KK.dust,B=KK.bits,tick=Math.min(.08,dt);
    if(D){const q=(.30+.70*go)*(1+1.5*slide)*(k>1?1:.42);this.gd[id]+=tick*(mud?11:D[1])*q*(o.smoke??1);
     while(this.gd[id]>1){this.gd[id]-=1;const f=.90+.20*rnd(),l=(rnd()-.5)*1.6+.55*side*rnd(),C=mud?KK.wet:D[0];
      if(mud)this.puff(x-cs*.25,y+.10,z-sn*.25,c.vx*.34-sn*l,.7+.9*rnd(),c.vz*.34+cs*l,.13+.10*rnd(),2.6,.45+.25*rnd(),y,[C[0]*f,C[1]*f,C[2]*f],1+.30);
      else this.puff(x-cs*.35-c.vx*.02*rnd(),y+.10,z-sn*.35-c.vz*.02*rnd(),c.vx*(.16+.20*rnd())-sn*l+wind*.8,(.30+.55*rnd()*Math.min(1.4,q))*Math.min(1.2,D[2]),c.vz*(.16+.20*rnd())+cs*l-.5*wind,(.28+.22*rnd())*D[2],(4.8+4.2*rnd()+1.6*sl)*D[3],(1.25+1.55*rnd())*D[4],y,[C[0]*f,C[1]*f,C[2]*f],1+Math.min(.72,(.26+.22*q)*D[5])*(i?1:.72));}}
    if(B){this.bt[id]+=tick*B[1]*(KK.slip?1.7*slide*slide+.03:.25+.75*go+slide)*axle*(mud&&KK.dry?.3:1);
     while(this.bt[id]>1){this.bt[id]-=1;const l=(rnd()-.5)*1.6+.55*side*rnd(),e=.45+.25*rnd();this.crumb(B,x-cs*.2,y+.05,z-sn*.2,c.vx*e-sn*l*1.7,(.35+.95*rnd())*B[3]*(.45+.55*go),c.vz*e+cs*l*1.7,y);}}
    if(KK.leaf){this.bt[id]+=tick*KK.leaf*(.2+go+slide)*axle*(mud?.35:1);while(this.bt[id]>1){this.bt[id]-=1;const l=(rnd()-.5)*2.4+.7*side*rnd();this.leaves(x-cs*.3,y+.06,z-sn*.3,c.vx*(.22+.2*rnd())-sn*l,1.1+2.3*rnd()*go,c.vz*(.22+.2*rnd())+cs*l,1,y,this.LD);}}}
   if(spray&&w.Fz>150)cv.contact+=.25;
   if(spray&&c.spd>6&&w.Fz>150){
    const load=ford?Math.min(1,.30+c.spd/26)*(.45+.55*water):Math.min(1,c.spd/36)*wet;
    // Replays and remote ghosts have no local contact history.
    const pool=ford?(.80+.20*rnd())*Math.sqrt(water):w.pool??puddle(along,across,weather?waterLevel(along,weather.y):wet);
    if(k%2)cv.rightWater=Math.max(cv.rightWater,pool);
    else cv.leftWater=Math.max(cv.leftWater,pool);
    cv.water=Math.max(cv.water,pool);
    if(!o.seat&&rush>0){
     const rear=k>=2,sg=Math.sign(wz);
     const intensity=load*(.38+.62*rush);
     // Spread releases across the distance travelled, even at low FPS.
     const rate=(rear?54:22)*(.50+.50*rush)*(ford?1+.5*water:1);
     this.sprayPhase[id]+=Math.min(.10,dt)*rate;
     while(this.sprayPhase[id]>=1){
      const age=--this.sprayPhase[id]/rate;
      // A deep puddle throws a low sheet outboard and a taller inner plume.
      const jet=pool>.56&&rnd()<.52;
      const fan=jet?.85+.15*rnd():rnd()*(pool>.56?.42:1),lateral=.62*side+sg*(1.25+1.65*rush+pool*(2.+8.*fan)+Math.abs(side)*fan*.56+rnd());
      const speed=.24+.15*rnd();
      const rise=(rear?1.4:.74)*(.52+rnd()*.75)*rush+pool*(2.8+1.9*rush-3.1*fan)+(ford?(1.1+1.3*rnd())*water:0);
      const strength=(rear?.255:.119)*intensity*(1.+pool*.85)*(ford?1+1.7*water:1);
      if(ford&&rnd()<.45*water)this.drop(x-sn*sg*.1,y+.1,z+cs*sg*.1,c.vx*(.5+.4*rnd())-sn*sg*(1.4+3*rnd()),1.4+3.4*rnd()*rush,c.vz*(.5+.4*rnd())+cs*sg*(1.4+3*rnd()),y);
      this.mist.put({
       aP:[x-c.vx*age,y+.10,z-c.vz*age,strength],
       aV:[c.vx*speed-sn*lateral,rise,c.vz*speed+cs*lateral,1.1+1.12*rush+pool*.72],
       aT:[this.t-age,.44+.39*rush+.16*rnd(),Math.floor(rnd()*4),0]});
     }
    }
   }
   if(!spray&&!cover&&sl>.06&&w.Fz>150){const off=w.sf.rough>.4||w.sf.mu<.8;this.acc[id]+=dt*(14+44*sl)*(off?1:.76+.46*heat)*(o.smoke??1);while(this.acc[id]>1){this.acc[id]-=1;const ang=(w.om*c.sp.Rw-(w.vl||0));const bx=-cs*Math.min(5,Math.max(-1,ang*.25)),bz=-sn*Math.min(5,Math.max(-1,ang*.25));const col=off?[.42,.33,.23]:[.80,.80,.82];this.puff(x+(rnd()-.5)*.2,y+.10,z+(rnd()-.5)*.2,c.vx*.34+bx+wind+(rnd()-.5)*.9,.35+rnd()*.5,c.vz*.34+bz-.65*wind+(rnd()-.5)*.9,.24+.16*rnd(),3.2+3.6*sl+rnd()*1.6,(.83+1.7*sl+rnd()*.7)*(off?1:.92+.24*heat),y,col,Math.min(.36,.05+.34*sl)*(off?1:.74+.43*heat)*(k<2?.6:1)*(o.smokeA??1));}}
   // his own rear tyres in a slide: low, short-lived smoke that is dragged along, so the slide can be seen without hiding the road
   if(!spray&&!cover&&i===0&&k>1&&c.kd>.2&&c.spd>7&&Math.abs(c.beta)>.12&&w.sf.rough<.4&&w.Fz>150){
    const lateral=c.spd*Math.sin(c.beta)+c.r*wx;
    const load=Math.min(1.25,w.Fz/(c.sp.m*2.45));
    const q=Math.min(1,c.kd*Math.abs(lateral)*.105*load);this.own=(this.own||[0,0]);this.own[k-2]+=dt*44*q*(1+1.7*Math.exp(-(c.kT??9)*7));/* a burst when the tail lets go */while(this.own[k-2]>1){this.own[k-2]-=1;const f=.42+.22*rnd(),age=Math.min(.05,dt)*rnd();
    const spread=(k===2?-1:1)*(.45+rnd())-.16*lateral;
    // A compact hot plume and a lighter, wider wake alternate in the
    // existing particle budget. Tyre load controls opacity.
    const wake=rnd()<.34;
    this.puff(x-cs*.15-c.vx*age,y+.13,z-sn*.15-c.vz*age,
      c.vx*f-sn*spread+wind,(wake?.57:.19)+rnd()*.34+.14*heat,c.vz*f+cs*spread-.65*wind,
      wake?.39:.22+.09*rnd(),wake?6.+4*q:3.8+3*q,(wake?.88:.47)+.25*rnd()+.13*heat,y,
      wake?[.73,.78,.84]:[.87,.86,.84],1+(wake?.17+.14*q:.36+.38*q));}}
   // getting going again after a real crash: the spinning tyres smoke, so everybody sees why the car is slow to pick up
   if(i===0&&k>1&&c.brn>0&&c.thr>.3&&w.sf.rough<.4&&!cover&&!ford){const q=Math.min(1,c.brn/1.3);this.own=(this.own||[0,0]);this.own[k-2]+=dt*46*q;while(this.own[k-2]>1){this.own[k-2]-=1;const b=1.6+1.6*rnd();this.puff(x-cs*.25+(rnd()-.5)*.14,y+.14,z-sn*.25+(rnd()-.5)*.14,c.vx*.45-cs*b+(rnd()-.5)*1.1,.35+rnd()*.6,c.vz*.45-sn*b+(rnd()-.5)*1.1,.26+.18*rnd(),4.2,.75+.4*rnd(),y,[.84,.84,.86],1+.46*q);}}
   if(w.sf.rough>.5&&c.spd>7&&rnd()<dt*22)this.puff(x,y+.08,z,c.vx*.3,.5,c.vz*.3,.22,3.4,1.1,y,[.40,.31,.21],.26);
   // rubber on the road
   const on=(sl>.10||(w.sl>1.02&&c.spd>5&&w.Fz>600))&&w.Fz>150&&!w.sf.gut&&!cover&&!ford;const dx=x-S.lx,dz=z-S.lz;if(S.on&&dx*dx+dz*dz>100){S.on=false;const pj=(S.i+this.SN-1)%this.SN;S.k.array[pj*4]=S.k.array[pj*4+2]=0;S.k.needsUpdate=true;}if(on){if(!S.on||dx*dx+dz*dz>.16*(1+c.spd*.03)){const vx=c.vx-c.r*(z-c.z),vz=c.vz+c.r*(x-c.x);const l=Math.hypot(vx,vz)||1;const nx=-vz/l,nz=vx/l,h=c.sp.tw*.47;const j=S.i;const a=S.on?Math.min(.9,.22+.85*sl):0;const P=S.p.array,K=S.k.array;const e=c.tr.at(c.tr.e,w.s||c.s),th=c.tr.th_(w.s||c.s);const ex=(nx*-Math.sin(th)+nz*Math.cos(th))*e;
      const wr=(jj,sd)=>{const q=(jj*2+sd)*4;const s=sd?1:-1;P[q]=x+nx*h*s;P[q+1]=y+.006-ex*h*s;P[q+2]=z+nz*h*s;K[(jj*2+sd)*2]=a;K[(jj*2+sd)*2+1]=s;};wr(j,0);wr(j,1);let nj=j+1;if(nj===this.SN){wr(0,0);wr(0,1);nj=1;}wr(nj,0);wr(nj,1);K[nj*4]=K[nj*4+2]=0;if(nj+1<this.SN)K[nj*4+4]=K[nj*4+6]=0;S.i=nj;S.p.needsUpdate=true;S.k.needsUpdate=true;S.on=true;S.lx=x;S.lz=z;}}
   else if(S.on){S.on=false;const j=S.i;const K=S.k.array;const pj=(j+this.SN-1)%this.SN;K[pj*4]=K[pj*4+2]=0;S.k.needsUpdate=true;}}
  // grinding on a barrier
  if(c.scr>.12&&c.scrP&&o.sparks!==0){this.sa=(this.sa||0)+dt*70*c.scr;while(this.sa>1){this.sa-=1;const q=c.scrP;this.sparks(q.x,c.y+.05+rnd()*.25,q.z,c.vx*.75,.6,c.vz*.75,1,c.y-c.zcg);}}
  if(c.hook>0&&c.spd>9&&rnd()<dt*26*c.hook){const k=c.hookSide>0?1:0;const w=c.w[k+(rnd()<.5?2:0)];const wx=(rnd()<.5?g.ax:-g.ax),wz=(k?1:-1)*g.tr/2;this.sparks(c.x+cs*wx-sn*wz,c.y-c.zcg+.02,c.z+sn*wx+cs*wz,c.vx*.7,.4,c.vz*.7,2,c.y-c.zcg-.1,1.6);}
  // leaves in the wake
  if(c.spd>14&&o.leaves!==0){this.la[i]+=dt*(c.spd-12)*.55*(.4+(o.leafK??1));while(this.la[i]>1){this.la[i]-=1;const s=rnd()<.5?-1:1;const wx=-g.ax-1.0,wz=s*(.5+rnd()*.9);this.leaves(c.x+cs*wx-sn*wz,c.y-c.zcg+.05,c.z+sn*wx+cs*wz,c.vx*.30-sn*s*1.2,1.2+c.spd*.05,c.vz*.30+cs*s*1.2,1,c.y-c.zcg-.02);}}
  // light streaks
  const K=o.trail||0;for(let s=0;s<2;s++){const tr=this.trail[i*2+s];v.set(g.tail[0]-.02,g.tail[1],(s?1:-1)*g.tail[2]).applyMatrix4(cv.body.matrixWorld);
   // Never bridge a reset, replay seek or inactive light with a ribbon.
   const last=tr.h[0];
   if(!K||last&&(this.t-last[3]>.26||
      Math.hypot(v.x-last[0],v.y-last[1],v.z-last[2])>1.6+1.5*c.spd*dt))tr.h.length=0;
   tr.h.unshift([v.x,v.y,v.z,this.t]);const keep=.10+.16*Math.min(1,c.spd/30);while(tr.h.length>this.TN||(tr.h.length>2&&this.t-tr.h[tr.h.length-1][3]>keep))tr.h.pop();const n=tr.h.length,P=tr.p.array,D=tr.d.array,Q=tr.k.array;for(let j=0;j<this.TN;j++){const a=tr.h[Math.min(j,n-1)],b=tr.h[Math.min(j+1,n-1)],f=tr.h[Math.max(0,Math.min(j-1,n-1))];const kk=j<n&&K>0?Math.max(0,1-(this.t-a[3])/keep):0;for(let u=0;u<2;u++){const q=(j*2+u);P[q*3]=a[0];P[q*3+1]=a[1];P[q*3+2]=a[2];D[q*3]=f[0]-b[0];D[q*3+1]=f[1]-b[1];D[q*3+2]=f[2]-b[2];Q[q*2]=kk;Q[q*2+1]=u?1:-1;}}tr.p.needsUpdate=tr.d.needsUpdate=tr.k.needsUpdate=true;tr.m.visible=K>0&&n>2;}this.trU.uTK.value=K;}
 update(dt){this.t+=dt;this.U.uT.value=this.t;this.trU.uT.value=this.t;this.mistMesh.visible=(this.sh.uWeather?.value.x??this.sh.uRain.value)>0||this.t-this.wade<1.2;this.mist.flush();this.smoke.flush();this.spark.flush();this.leaf.flush();this.flame.flush();}
}

// Both arms share one mesh. Local x runs along the blade, z is height
// above the glass. The lip flexes independently of the metal bridge.
/** where the arms are pivoted on the glass (metres across and up from its foot), how far apart, and how far up they swing: just short of the pillar */
export const WIPE={x:-.395,gap:.705,y:-.004,up:1.61,tip:.746,heel:.112};
export function wiperMotion(t){
 const phase=t*.79%1,theta=phase*Math.PI*2;
 const turn=phase%.5,velocity=Math.sin(theta);
 const chatter=.004*Math.sin(turn*108)*Math.exp(-turn*29);
 return [.055+(WIPE.up-.055)/2*(1-Math.cos(theta)),Math.tanh(velocity*8),chatter];
}
export function makeWipers(){
 const points=[],normals=[],parts=[];
 function part(geo,x,y,z,shade,kind=0,tilt=0){
  geo.rotateY(tilt).translate(x,y,z);
  const {position,normal}=geo.attributes;
  for(let j=0;j<geo.index.count;j++){
   const k=geo.index.getX(j);
   points.push(position.getX(k),position.getY(k),position.getZ(k));
   normals.push(normal.getX(k),normal.getY(k),normal.getZ(k));
   parts.push(shade,kind);
  }
  geo.dispose();
 }
 const bar=(x,y,z,l,w,h,s,k,r)=>part(new T.BoxGeometry(l,w,h),x,y,z,s,k,r);
 const hub=(x,z,r,h,s,k)=>part(new T.CylinderGeometry(r,r,h,12).rotateX(Math.PI/2),x,0,z,s,k);
 hub(0,.019,.031,.035,.22);
 hub(0,.04,.015,.009,.74);
 bar(.067,0,.031,.115,.036,.025,.23);
 bar(.247,0,.041,.287,.019,.014,.39,0,-.065);
 bar(.389,0,.045,.064,.036,.032,.24,1);
 for(const side of [-1,1]){
  bar(.389,side*.018,.043,.043,.004,.017,.86,1);
  bar(.245,side*.009,.044,.272,.003,.004,.93,0,-.065);
 }
 hub(.389,.064,.009,.006,.93,1);
 for(const side of [-1,1]){
  bar(.389+side*.097,0,.032,.205,.018,.011,.48,1,side*.115);
  bar(.389+side*.19,0,.02,.028,.026,.019,.27,1);
 }
 // Four pressure points, split steel retainers and a tapered rubber lip.
 for(const side of [-1,1]){
  for(const end of [-1,1]){
   const x=.389+side*.19+end*.042;
   bar(x,0,.019,.086,.012,.006,.5,1,end*.085);
   bar(x+end*.04,0,.014,.013,.021,.011,.36,1);
  }
  bar(.389,side*.008,.011,.571,.003,.004,.71,1);
 }
 bar(.389,0,.013,.57,.016,.009,.16,1);
 bar(.389,0,.018,.558,.006,.002,.64,1);
 bar(.389,0,.005,.575,.009,.01,.055,2);
 const geo=new T.BufferGeometry();
 for(const [key,arr,n] of [['position',points,3],['normal',normals,3],['part',parts,2]])
  geo.setAttribute(key,new T.Float32BufferAttribute(arr,n));
 geo.scale(WIPE.tip/.6765,1,1);
 const uniforms={cab:{value:new T.Matrix4()},motion:{value:new T.Vector3()},night:{value:0}};
 const mat=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms,side:T.DoubleSide,
  vertexShader:`precision highp float;
   uniform mat4 projectionMatrix,viewMatrix,cab;
   uniform vec3 motion;
   in vec3 position,normal;in vec2 part;out vec3 N;out float metal,depth;
   void main(){
    float a=motion.x+step(.5,part.y)*motion.z;
    mat2 spin=mat2(cos(a),sin(a),-sin(a),cos(a));
    vec3 p=position;
    if(part.y>1.5){
     p.y*=.32+66.*p.z;
     p.y-=motion.y*(.01-p.z)*.56;
    }
    vec2 glass=spin*p.xy+vec2(${WIPE.x}+${WIPE.gap}*float(gl_InstanceID),${WIPE.y});
    float crown=.004+.006*max(0.,1.-pow(abs(glass.x-.27)/.84,2.));
    p.z+=crown;
    mat3 slope=mat3(1.,0.,0.,0.,.5855,.8107,0.,.8107,-.5855);
    vec3 q=vec3(0.,-.225,-1.0954)+slope*vec3(glass,p.z);
    vec4 v=viewMatrix*cab*vec4(q,1.);
    N=slope*vec3(spin*normal.xy,normal.z);metal=part.x;depth=-v.z;
    gl_Position=projectionMatrix*v;
   }`,
  fragmentShader:`precision highp float;
   uniform float night;in vec3 N;in float metal,depth;out vec4 color;
   void main(){
    float lit=.027+.16*max(N.y,0.)+.083*abs(N.x)+.19*smoothstep(.57,.9,metal);
    float rim=pow(max(0.,dot(N,normalize(vec3(.29,.77,.57)))),14.);
    vec3 c=vec3(.004,.005,.006)+vec3(.76,.87,1.)*metal*(lit+.37*rim)*(1.-.39*night);
    color=vec4(c,-1./depth);
   }`});
 const mesh=new T.InstancedMesh(geo,mat,2);
 mesh.frustumCulled=false;
 return (renderer,cam,cab,motion,night)=>{
  uniforms.cab.value.copy(cab);uniforms.motion.value.copy(motion);uniforms.night.value=night;
  renderer.render(mesh,cam);
 };
}

// One persistent water history per angular strip, shared by the identical
// wiper arcs. The last texel is reserved for glass outside either arc.
// A 512 x 256 height field in glass coordinates. Mass is proportional to
// projected area. A small spatial grid limits contact tests to neighbours.
// Track-space separation stays continuous around bends. Only loaded tyres
// outside the tunnel feed the wake. Intensity is independent of rainfall.
export function tyreWake(driver,lead,tunnel,pool=0,wind=0){
 if(!lead||lead.spd<=6||(tunnel&&lead.s>=tunnel[0]&&lead.s<=tunnel[1]))return 0;
 const gap=lead.s-driver.s;
 if(gap<2||gap>=37)return 0;
 const width=1.85+.057*gap;
 const offset=Math.abs(lead.d-driver.d+wind*Math.min(.58,gap/((driver.spd||0)+12))*.52)/width;
 if(offset>=1)return 0;
 let contact=0;
 for(const wheel of lead.w)if(wheel.Fz>150)contact+=.25;
 const pace=Math.min(1,(lead.spd-6)/26);
 const proximity=Math.min(1,(37-gap)/33);
 return Math.min(1,contact*pace*proximity**1.65*(1-offset*offset)**2*(1+.42*pool));
}

export class RainDrops{
 constructor(){
  this.pixels=new Uint8Array(512*256);
  this.map=new T.DataTexture(this.pixels,512,256,T.RedFormat);
  this.map.magFilter=this.map.minFilter=T.LinearFilter;
  this.head=new Int16Array(64*32);
  this.drops=[];
  this.pending=0;this.seed=473;
  this.nextHit=0;this.hit=null;
 }
 random(){
  this.seed=Math.imul(1664525,this.seed)+1013904223>>>0;
  return this.seed/4294967296;
 }
 add(x,y,m){
  if(this.drops.length<900)this.drops.push({x,y,m,vx:0,vy:0,next:-1});
 }
 // Map the two wheel fans or the seaward side onto the same glass
 // coordinates and blade arcs used for rain.
 drench(power,sea){
  for(let i=0;i<110+235*power&&this.drops.length<900;i++){
   const side=i%2?1:-1;
   const x=sea?512*(1-this.random()**1.6):256+side*(30+this.random()*209);
   const h=sea?.48+.52*x/512:1-Math.abs(Math.abs(x-256)-128)/310;
   this.drops.push({x,y:256*h*this.random(),m:.7+4.8*this.random()*power,
    vx:sea?-58:side*32,vy:sea?-32:53,road:true,next:-1});
  }
 }
 // A burst seeds persistent beads and a short-lived fan of fine spray.
 // Use the same event for the audio transient, even at low frame rates.
 spray(dt,pressure,bias){
  if(this.hit)this.hit.age+=dt;
  if(pressure<.035){this.nextHit=0;this.hit=null;return;}
  this.nextHit-=dt;
  if(this.nextHit>0)return;
  this.nextHit=(.76+.46*this.random())/(1.3+7.5*pressure);
  const pan=Math.max(-1,Math.min(1,bias+(this.random()-.5)*.84));
  const power=pressure*(.70+.30*this.random());
  this.hit={age:0,pan,power};
  const cx=256+pan*173,cy=49+this.random()*68;
  for(let i=0;i<12+power*86;i++){
   const x=cx+(this.random()+this.random()-1)*168;
   const y=cy+(this.random()+this.random()-1)*92;
   if(x>=0&&x<512&&y>=0&&y<256)this.add(x,y,.42+this.random()*(1+power*2.8));
  }
 }
 step(dt,rain,speed,lateral,brake,age,pressure=0,bias=0){
  const drops=this.drops,head=this.head,h=this.pixels;
  const wind=Math.min(2.6,(speed/17)**2);
  this.spray(dt,pressure,bias);
  this.pending+=dt*rain*(560+wind*175);
  while(this.pending>=1){
   this.pending--;
   const x=this.random()*512,y=this.random()*256;
   this.add(x,y,.55+this.random()*1.4);
   if(this.random()<.10+.12*rain){
    const n=3+Math.floor(wind);
    for(let j=0;j<n;j++){
     const a=this.random()*6.283,r=2+this.random()*6;
     this.add(x+r*Math.cos(a),y+r*Math.sin(a),.32+.57*this.random());
    }
   }
  }
  head.fill(-1);h.fill(0);
  let count=0;
  for(const p of drops){
   const x=p.x/320-.53,y=p.y/320-WIPE.y;
   if(p.x<0||p.y<0||p.x>=512||p.y>=256)continue;
   let cleared=false;
   for(let j=0;j<2;j++){
    const dx=x-WIPE.x-j*WIPE.gap,r2=dx*dx+y*y;
    if(r2<WIPE.heel**2||r2>WIPE.tip**2)continue;
    const arc=(Math.atan2(y,dx)-.055)/(WIPE.up-.055);
    if(arc>=0&&arc<=1&&age[Math.round(254*arc)]<=dt){cleared=true;break;}
   }
   if(cleared)continue;
   p.m=Math.min(23,p.m+dt*(rain?rain*5.8:p.road?-2.1:-11));
   if(p.m<=0)continue;
   const col=p.x>>3,row=p.y>>3;
   let near=null;
   for(let j=Math.max(0,row-1);j<=Math.min(31,row+1)&&!near;j++){
    for(let i=Math.max(0,col-1);i<=Math.min(63,col+1)&&!near;i++){
     for(let k=head[j*64+i];k>=0;k=drops[k].next){
      const q=drops[k];
      if((q.x-p.x)**2+(q.y-p.y)**2<=(Math.sqrt(p.m)+Math.sqrt(q.m))**2){near=q;break;}
     }
    }
   }
   if(near){
    const total=near.m+p.m;
    near.x+=(p.x-near.x)*p.m/total;
    near.y+=(p.y-near.y)*p.m/total;
    near.m=Math.min(23,total);
    continue;
   }
   p.next=head[row*64+col];head[row*64+col]=count;
   drops[count++]=p;
  }
  drops.length=count;
  for(const p of drops){
   // Contact line pins small beads. Wind pressure rises with speed squared.
   const slip=Math.min(1,Math.max(0,(p.m+wind-4)*.27));
   const response=1-Math.exp(-dt*9);
   p.vy+=((wind-1-.85*brake)*65*slip-p.vy)*response;
   p.vx+=((Math.max(-1,Math.min(1,lateral))*29+(p.x-256)*.087*wind+6*Math.sin(p.y*.18))*slip-p.vx)*response;
   p.x+=p.vx*dt;p.y+=p.vy*dt;
   const r=Math.sqrt(p.m),tail=p.vy*.075;
   const extent=r+Math.abs(tail);
   for(let j=Math.max(0,Math.floor(p.y-extent));j<=Math.min(255,p.y+extent);j++){
    const dy=j-p.y,trail=tail*dy<0&&Math.abs(dy)<Math.abs(tail);
    for(let i=Math.max(0,Math.floor(p.x-r));i<=Math.min(511,p.x+r);i++){
     const dx=i-p.x;
     const cap=1-(dx*dx+dy*dy)/p.m;
     const line=trail?.36*(1-Math.abs(dy/tail))-.4*dx*dx:0;
     const k=j*512+i;
     h[k]=Math.max(h[k],Math.max(cap,line)*255);
    }
   }
  }
  this.map.needsUpdate=true;
 }
}

// Travel under the roof cannot count as rain exposure. Start at the
// portal, with a short spatial ramp for the nose-to-glass distance.
// Multiple bores are stored as distances in the original direction.
// The tunnel selected for the light rig can be kilometres from a car
// that a pedestrian left parked. Use the car's own portal for glass.
export function boreAt(t,s,out){
 const ranges=t.kit?.tuns
 if(!ranges?.length)return t.kit?.tun
 const x=t.up?t.L-s:s
 let nearest,gap=Infinity
 for(let i=0;i<ranges.length;i++){
  const r=ranges[i],d=Math.max(0,r[0]-x,x-r[1])
  if(d<gap){nearest=r;gap=d}
 }
 if(!t.up)return nearest
 out[0]=t.L-nearest[1];out[1]=t.L-nearest[0]
 return out
}
export function tunnelCover(tunnel,s){
 if(!tunnel||s<=tunnel[0]||s>=tunnel[1]+3)return 0;
 const t=Math.min(1,(s-tunnel[0])/7,(tunnel[1]+3-s)/3);
 return t*t*(3-2*t);
}

export class Windshield{
 constructor(){
  this.beads=new RainDrops();this.elapsed=0;
  this.data=new Uint8Array(256*4);
  this.map=new T.DataTexture(this.data,256,1);
  this.map.magFilter=this.map.minFilter=T.LinearFilter;
  this.crossings=Float64Array.from({length:256},(_,i)=>Math.acos(1-2*Math.min(i/254,1))/(Math.PI*2));
  this.load=new Float32Array(256);
  this.age=new Float32Array(256);
  // Blue stores tyre spray independently of the ordinary rain channel,
  // which is often saturated at both short and long following distances.
  this.wash=new Float32Array(256);
  this.reset();
 }
 reset(){
  this.beads.spray(0,0,0);
  this.beads.drops.length=this.beads.pending=0;
  this.beads.pixels.fill(0);this.beads.map.needsUpdate=true;
  this.load.fill(0);this.age.fill(0);this.wash.fill(0);
  this.data.fill(0);this.map.needsUpdate=true;
  this.elapsed=this.cycle=this.rate=this.dryTime=this.flow=this.exposure=0;
  this.stopAt=this.delay=0;this.impact=null;
 }
 drench(hit){
  this.impact=hit;
  this.dryTime=0;
  this.delay=this.rate?0:.15;
  this.stopAt=Math.floor(this.cycle)+2;
  // Cover the swept area too. Index 255 represents only the margins.
  for(let i=0;i<256;i++){
   const load=hit.power*(hit.sea?1.14-.48*i/255:.89+.17*Math.cos(i*.043));
   this.load[i]=Math.max(this.load[i],load);
   this.age[i]=2;
  }
  this.beads.drench(hit.power,hit.sea);
 }
 update(dt,rain,speed,plume,lateral,brake=0,inside=true,bias=0,roadWet=rain,gust=0){
  const spray=Math.max(rain,roadWet);
  const receiving=rain>0||plume*spray>.06;
  const target=.39+.55*rain+.11*plume;
  // Only new impacts use this clock. Existing films drain normally.
  this.exposure=rain>0?Math.min(2,this.exposure+dt):0;
  this.dryTime=receiving?0:this.dryTime+dt;
  const forced=this.stopAt>0;
  const prev=this.cycle;
  // A dry blade reacts after the first splash. A moving blade keeps
  // its phase, speeds up and resumes normal rain control at the park.
  const wait=forced?Math.min(dt,this.delay):0;
  this.delay-=wait;
  if(forced)this.rate=this.delay>0?0:1.12;
  else if(!this.rate&&this.dryTime<=.68)this.rate=target;
  this.cycle+=(dt-wait)*this.rate;
  if(Math.floor(prev)!==Math.floor(this.cycle)&&this.cycle>=this.stopAt){
   const park=forced?!receiving:this.dryTime>.68;
   if(park)this.cycle=Math.floor(this.cycle);
   this.rate=park?0:target;
   this.stopAt=0;
  }
  this.flow+=dt*Math.max(-1,Math.min(1,lateral))*.058;
  const deposit=rain*(1.05+Math.min(speed/40,1)*.95)+spray*plume*3.7;
  const pressure=Math.max(0,Math.min(1,(plume-.13)/.67));
  const incoming=pressure*pressure*(3-2*pressure)*spray;
  const response=1-Math.exp(-12*dt);
  const secondsPerCycle=(dt-wait)/(this.cycle-prev||1);
  for(let i=0;i<256;i++){
   const pass=this.crossings[i];
   // Compare absolute crossings, including a turnaround between frames.
   const crossed=i<255&&this.cycle>prev&&(
    (i===0&&prev===Math.floor(prev))||
    Math.floor(this.cycle-pass)>Math.floor(prev-pass)||
    Math.floor(this.cycle+pass)>Math.floor(prev+pass));
   if(crossed){
    // Count the part of a slow frame already spent behind the blade.
    const up=this.cycle-pass,back=this.cycle+pass;
    this.age[i]=Math.min(up-Math.floor(up),back-Math.floor(back))*secondsPerCycle;
    this.load[i]=0;this.wash[i]=0;
   }
   else {
    this.age[i]+=dt;
    // The rubber leaves a clean strip before another sheet can build.
    if(this.age[i]>.15){
     const old=this.wash[i];
     const elapsed=this.age[i]-.15;
     const rate=elapsed>=dt?response:1-Math.exp(-12*elapsed);
     this.wash[i]=incoming>old?old+(incoming-old)*rate:Math.max(incoming,old-dt*1.45);
    }
    this.load[i]=Math.min(1.5,Math.max(0,this.load[i]+dt*(deposit-(receiving?0:.46))));
   }
   this.data[4*i]=Math.round(Math.min(1,this.load[i])*255);
   this.data[4*i+2]=Math.round(this.wash[i]*255);
   this.data[4*i+1]=Math.min(255,Math.round(this.age[i]*128));
  }
  this.elapsed+=dt;
  if(this.elapsed>=1/30){
   if(inside)this.beads.step(Math.min(this.elapsed,.08),rain,speed*(1+.42*gust),lateral,brake,this.age,plume*spray,bias);
   else {this.beads.drops.length=0;this.beads.spray(0,0,0);}
   this.elapsed=0;
  }
  this.map.needsUpdate=true;
 }
}
