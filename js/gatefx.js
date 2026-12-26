// What moves at the bends that have to be conquered: the sea that comes up over the parapet, the wind in the gap with its sock and its rags of cloud, water that drips off the rock, stones that are still coming down, leaves that let go.
// Everything that the driving depends on (surface.js: swell, gust) is worked out from the race clock, so both cars, both phones and the film afterwards see the same wave.
import * as T from '../lib/three.module.min.js';
import {VCOM,FCOM} from './glsl.js';
import {SEA,swell,tideAt,gust,follow} from './surface.js';import {sheets} from './gorge.js';
const rnd=Math.random,cl=(v,a,b)=>v<a?a:v>b?b:v,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);};
const over=m=>{m.transparent=true;m.depthWrite=false;m.blending=T.CustomBlending;m.blendEquation=T.AddEquation;m.blendSrc=T.OneFactor;m.blendDst=T.OneMinusSrcAlphaFactor;m.blendSrcAlpha=T.ZeroFactor;m.blendDstAlpha=T.OneFactor;return m;};
const QD=new Float32Array([-1,-1,1,-1,-1,1,1,1]),QI=[0,1,2,1,3,2];
/** always the same numbers: the water has the same shape every time somebody looks */
const seeded=s=>()=>{s=(s*16807)%2147483647;return s/2147483647;};
/** 浪從哪幾個岩縫噴上來：[離這段路起點的比例, 晚幾秒, 多高（1＝最高）]。浪沿著海岸掃過來，一個接一個 */
const SPOUTS=[[.07,0,.80],[.33,.13,1],[.60,.27,.88],[.88,.42,.96]];
export class Bends{
 /** K: the road, t: its track, sh: shared uniforms, fx: effects (smoke picture, puffs, leaves), own: what gates.png says about itself (sock: where the wind sock hangs) */
 constructor(K,t,sh,fx,own={}){this.K=K;this.o=own;this.t=t;this.sh=sh;this.fx=fx;this.g=new T.Group();this.g.matrixAutoUpdate=false;this.own=[];this.a={};this.now=0;this.W={};this.out=[];/* what the ear should know */this.ear={fall:0,river:0};this.gusty=0;
  this.sea=(t.pcs||[]).find(p=>p.q.tide)||null;this.gale=t.gale||null;this.drip=(t.pcs||[]).filter(p=>p.k===13&&!p.part);
  this.slide=(t.pcs||[]).filter(p=>p.k===3).map(p=>({...p,side:p.lo>-9&&p.hi>=9?1:-1}));this.wood=(t.pcs||[]).filter(p=>p.k===16);
  if(this.sea)this.surf(this.sea);if(this.gale)this.wind(this.gale);{const f=sheets(own.falls,this.fx.U);if(f)this.add(f[0],f[1],40);this.runs=(own.falls||[]).map(q=>{const n=q.p.length/7|0,j=(n>>1)*7;return[q.p[j],q.p[j+1],q.p[j+2],Math.max(...q.p.filter((_,i)=>i%7===3))];});}this.veil={k:0};sh.uTide.value.set(0,9);sh.uVeil.value.set(0,0,0,0);
  // the hail lies on the grass as well
  const H=(t.pcs||[]).find(p=>p.k===12);if(H){const p=t.pos(H.m,0);sh.uHail.value.set(p.x,p.z,(H.b-H.a)*.5+10,1);}else sh.uHail.value.set(0,0,1,0);}
 add(g,m,ro){if(!g.boundingSphere)g.boundingSphere=new T.Sphere(new T.Vector3(),1e6);const q=new T.Mesh(g,m);q.frustumCulled=false;q.matrixAutoUpdate=false;q.renderOrder=ro;this.g.add(q);this.own.push(g,m);return q;}
 // Foam climbs the rock face in lobes. The faster tops spill over in
 // separate tongues, then the weight of the water pulls them apart.
 breaker(p,U){
  const g=new T.BufferGeometry(),P=[],A=[],idx=[],n=244,m=20;
  for(let i=0;i<=n;i++){
   const f=i/n,s=p.a+(p.b-p.a)*f,t=this.t,a=t.th_(s);
   const q=t.pos(s,t.at(t.hr,s)+1.1);
   for(let j=0;j<=m;j++){
    const k=P.length/3;
    P.push(q.x,q.y,q.z);
    A.push(Math.sin(a),-Math.cos(a),f,j/m);
    if(i&&j)idx.push(k-2-m,k-1,k,k,k-1-m,k-2-m);
   }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(P,3));
  g.setAttribute('edge',new T.Float32BufferAttribute(A,4));g.setIndex(idx);
  this.crest=this.add(g,over(new T.RawShaderMaterial({
   glslVersion:T.GLSL3,side:T.DoubleSide,uniforms:U,
   vertexShader:VCOM+`
    in vec3 position;in vec4 edge;uniform vec4 uWv;
    out vec2 strip;out float wet;
    void main(){
     float f=edge.z,u=edge.w,x=f*float(${p.b-p.a});
     float pulse=sin(.31*x+.7)+.64*sin(.77*x-1.2)+.37*sin(1.84*x+u);
     float serration=sin(3.9*x+3.*u)+.51*sin(8.1*x-5.*u);
     float a=max(0.,uWv.x-.22*(f-.5)+.071*pulse-.026*serration);
     float t=a/${SEA.land};
     float face=smoothstep(.08,.54,t)*(1.-smoothstep(.75,1.28,t));
     float run=smoothstep(.32,1.18,t);
     float crest=(2.86+1.01*pulse+.34*serration)*face*uWv.y;
     float over=sin(3.14159*u);
     float breakUp=smoothstep(.30,1.,u);
     float y=-.42+u*(.93+crest)+over*(.81+1.35*run)
       +.28*serration*breakUp-18.*max(0.,t-.84)*u*u-6.*max(0.,t-1.);
     float inland=(6.64+1.14*pulse+.57*serration)*(.51+.49*uWv.y);
     float z=-.58+u*(.28+run*inland*(.31+.69*u))
       +.24*over*sin(x*3.1+u*4.-7.*a);
     strip=vec2(x,u);
     wet=smoothstep(0.,.018,min(f,1.-f))*smoothstep(.08,.35,t)
       *(1.-smoothstep(.94,1.35,t))*smoothstep(.01,.30,y);
     place(position+vec3(edge.x*z,y,edge.y*z));
    }`,
   fragmentShader:FCOM+`
    in vec2 strip;in float wet;uniform vec4 uWv;
    void main(){
     if(wet<.005)discard;
     float u=strip.y;
     vec2 st=vec2(strip.x,u*4.1-uWv.x*3.8);
     vec2 curl=vec2(vns(st*vec2(1.21,.92)),vns(st*1.67+11.))-.5;
     st+=curl*.48;
     float billow=vns(st*vec2(2.7,1.8));
     float lace=vns(st*vec2(8.3,6.8));
     float strings=vns(st*vec2(24.,4.));
     float bubbles=vns(st*vec2(46.,29.));
     float froth=.43*billow+.26*lace+.13*strings+.18*bubbles;
     float cut=1.-smoothstep(.43,.93,u+.65*(.51-froth)-.16*curl.y);
     float holes=smoothstep(.04+.34*u,.35+.24*u,froth+.18*(1.-u));
     float a=wet*cut*holes*(1.-smoothstep(.94,1.,u))*smoothstep(1.8,4.65,length(cameraPosition-vW));
     if(a<.008)discard;
     vec3 N=normalize(cross(dFdx(vW),dFdy(vW))+.0000001);
     if(N.y<0.)N=-N;
     float scatter=smoothstep(.19,.71,froth+.20*curl.y+.12*u);
     vec3 foam=mix(vec3(.092,.129,.14),vec3(.72,.805,.86),scatter);
     vec3 sky=shI(normalize(N*.38+vec3(.0,1.,.0)))+.20*uSunCol*(1.-uCast);
     vec3 c=fogC(foam*sky*(.58+.32*bubbles+.23*strings),vW);
     oC=vec4(c*a,a);
    }`
  })),46);
 }
 // The broken crest spreads into a low bore. Sample the banked road so the
 // foam follows the camber and bends away from the rail with the tarmac.
 runup(p,U){
  const g=new T.BufferGeometry(),P=[],A=[],I=[],n=170,m=23,t=this.t;
  for(let i=0;i<=n;i++){
   const f=i/n,x=(p.b-p.a)*f,s=p.a+x,left=t.at(t.hl,s),right=t.at(t.hr,s);
   for(let j=0;j<=m;j++){
    const d=j/m*(left+right+.36),q=t.pos(s,right+.18-d),k=P.length/3;
    P.push(q.x,q.y,q.z);A.push(x,d,f,j/m);
    if(i&&j)I.push(k-m-2,k-1,k,k,k-m-1,k-m-2);
   }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(P,3));
  g.setAttribute('wash',new T.Float32BufferAttribute(A,4));g.setIndex(I);
  this.runoff=this.add(g,over(new T.RawShaderMaterial({
   glslVersion:T.GLSL3,side:T.DoubleSide,uniforms:U,
   vertexShader:VCOM+`
    in vec3 position;in vec4 wash;uniform vec4 uWv;
    out vec2 plane;out float lead,wet,peak;
    void main(){
     float x=wash.x,d=wash.y;
     float age=uWv.x-(${SEA.land}-.66)-.20*(wash.z-.5);
     float swell=.85*sin(.52*x)+.5*sin(1.23*x-1.7)+.32*sin(3.5*x+1.7*age);
     float advance=(age*10.8+swell)*uWv.y;
     float back=max(0.,age-1.14);
     lead=min(advance,10.8*uWv.y+.36*swell-6.2*back)-d;
     float margin=min(wash.z,1.-wash.z);
     wet=smoothstep(.0,.034,margin)*(1.-smoothstep(.91,1.,wash.w))
       *smoothstep(.0,.35,age)*(1.-smoothstep(1.03,2.51,age))*uWv.y;
     float ridge=1.-smoothstep(.0,1.10,abs(lead-.34));
     float ripple=.5+.5*sin(4.*d+1.65*swell-12.8*age+sin(x*4.6));
     peak=ridge+.49*ripple;
     float h=.018+wet*(.022+.045*ripple+.139*ridge)*(1.-smoothstep(-.3,.5,-lead));
     plane=vec2(x,d-6.3*age+5.3*back+2.6*back*back);
     place(position+vec3(0.,h,0.));
    }`,
   fragmentShader:FCOM+`
    in vec2 plane;in float lead,wet,peak;
    void main(){
     if(wet<.008||lead<-.72)discard;
     vec2 drift=vec2(vns(plane*1.32),vns(plane.yx*1.47+3.))-.5;
     vec2 flow=plane+drift*.75;
     float foam=vns(flow*vec2(2.13,1.54));
     float strand=vns(flow*vec2(9.5,4.51));
     float fizz=vns(flow*vec2(31.,19.4));
     float front=lead+.72*(foam-.5)+.44*(strand-.5);
     float aeration=.38*foam+.33*strand+.29*fizz+.29*peak;
     // The advancing rim is white. Behind it the wash tears into strands,
     // with the lane markings visible through the thinner film.
     float rim=1.-smoothstep(.06,1.36,abs(front-.44));
     float gaps=smoothstep(.22,.75,foam+.31*drift.x);
     float mass=mix(.16+.51*gaps,.96,rim);
     float al=mass*wet*smoothstep(-.14,.24,front)*smoothstep(.30,.69,aeration);
     if(al<.007)discard;
     vec3 sky=shI(vec3(0.,1.,0.))+.21*uSunCol*(1.-uCast);
     vec3 c=sky*mix(vec3(.10,.154,.17),vec3(.68,.77,.81),smoothstep(.27,.78,aeration));
     oC=vec4(fogC(c*(.72+.45*fizz),vW)*al,al);
    }`
  })),45);
 }
 /** one wave: sheets and rags of water thrown up through the clefts under the road, over the parapet and down on the tarmac. The graphics chip works out where each of them is from its age */
 surf(p){const t=this.t,R=seeded(4711),L=p.b-p.a,P=[],V=[],S=[];this.sp=SPOUTS.map(([q,late,k])=>{const s=p.a+L*q,h=t.at(t.hr,s),o=t.pos(s,h+1.7),th=t.th_(s);return{s,h,late,k,x:o.x,y:t.pos(s,0).y,z:o.z,ix:Math.sin(th),iz:-Math.cos(th),ax:Math.cos(th),az:Math.sin(th)};});
  for(const o of this.sp)for(let i=0;i<96;i++){const c=(R()+R()+R()-1.5)*1.3,k=R(),e=Math.max(0,1-c*c*.62);// the middle of a spout goes highest
    const up=(5.5+5.1*e*(.35+.65*Math.sqrt(k)))*Math.sqrt(o.k),along=c*2.6+(R()-.5)*1.8,inl=1.53+6.9*R()*(.52+.48*k),a0=o.late+.02+.42*R()*R();
    P.push(o.x+o.ax*c*2.5+o.ix*(R()-.5)*1.2,o.y-2.6+1.0*R(),o.z+o.az*c*2.5+o.iz*(R()-.5)*1.2,.182+.343*R());V.push(o.ix*inl+o.ax*along,up,o.iz*inl+o.az*along,.88+1.18*R());S.push(a0,1.56+.55*R(),R(),o.y);}
  // Water still spilling back over the parapet after the initial spray.
  const cascade=seeded(127);
  for(let i=0;i<136;i++){
   const f=(i+cascade())/136,s=p.a+L*f,a=t.th_(s),h=t.at(t.hr,s);
   const o=t.pos(s,h+.28),u=cascade(),burst=.48+.21*f+.18*cascade();
   const v=1.27+2.7*u,up=5.+3.21*cascade();
   P.push(o.x,o.y-.56,o.z,.15+.21*cascade());
   V.push(Math.sin(a)*v,up,-Math.cos(a)*v,.56+.78*u);
   S.push(burst,1.32+.42*cascade(),cascade(),o.y);
  }
  const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.BufferAttribute(QD,2));g.setIndex(QI);for(const[n,a]of[['aP',P],['aV',V],['aS',S]])g.setAttribute(n,new T.InstancedBufferAttribute(new Float32Array(a),4));g.instanceCount=P.length/4;
  const U=this.wu={...this.fx.U,uWv:{value:new T.Vector4(9,0,0,0)}};
  this.breaker(p,U);
  this.runup(p,U);
  // each sheet is stretched along the way it flies: fingers on the way up, a curtain on the way down
  this.wave=this.add(g,over(new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,vertexShader:VCOM+`in vec2 position;in vec4 aP,aV,aS;uniform vec4 uWv;out vec2 vQ;out vec4 vK;out float vY;
   void main(){float a=uWv.x-aS.x,t=a/aS.y;if(t<0.||t>=1.||uWv.y<=0.){gl_Position=vec4(0,0,2,1);return;}float pw=mix(.80,1.,uWv.y);vec3 v=aV.xyz*vec3(1.,pw,1.);float dr=(1.-exp(-a*.5))/.5;
    vec3 c=aP.xyz+vec3(v.x*dr,v.y*a-4.3*a*a,v.z*dr),w=vec3(v.x*exp(-a*.5),v.y-8.6*a,v.z*exp(-a*.5));float low=c.y-aS.w,sz=aP.w*(1.+aV.w*(1.-exp(-a*1.7)));/* what falls on the road breaks up there */
    vec3 E=cameraPosition-c;float r=length(E);E/=r;vec3 D=w-E*dot(w,E);float m=length(D);D/=max(m,1e-3);vec3 X=normalize(cross(D,E)+1e-5);float len=sz*(.99+.073*m+.82*smoothstep(1.,5.,-w.y));if(low<len*.5)c.y+=max(0.,min(len*.5-low,1.2))*step(w.y,0.);
    vQ=position;vK=vec4(smoothstep(0.,.05,a)*(1.-smoothstep(.51,1.,t))*smoothstep(-3.6,-.9,low)*smoothstep(1.2,4.5,r),t,aS.z,step(0.,w.y));vec3 g=c+X*position.x*sz*.88+D*position.y*len;vY=g.y-aS.w;place(g);}`,
   fragmentShader:FCOM+`
    in vec2 vQ;in vec4 vK;in float vY;
    void main(){
     if(vK.x<.002||vY<-.06)discard;
     float seed=vK.z,t=vK.y;
     vec2 st=vQ+vec2(55.*seed,13.*seed-t*1.8);
     vec2 drift=vec2(vns(st*2.9),vns(st*3.42-5.))-.5;
     vec2 p=vQ+.31*drift;
     float rim=1.-smoothstep(.16,1.,length(p));
     if(rim<=.002)discard;
     st+=.22*drift;
     float churn=vns(st*vec2(4.4,2.58));
     float spray=vns(st*vec2(15.6,8.5)-t);
     float fizz=vns(st*vec2(48.,35.)-t*2.);
     float density=.38*churn+.29*spray+.33*fizz+.13*drift.y;
     float a=smoothstep(.49,.86,rim*.70+density*.75)*(.74-.35*t)
       *vK.x*smoothstep(-.04,.42,vY+.38*(spray-.5))*rim;
     if(a<.006)discard;
     float fall=1.-vK.w;
     float stria=vns(st*vec2(30.,3.)-t*vec2(.0,8.));
     float depth=smoothstep(.28,.72,density+.135*(stria-.5)+.08*p.y+.27*drift.x);
     // Shadow under the overturning lip. The steep lines whiten as the
     // stream shreds into aerated water, leaving the core steel grey.
     float light=mix(.32,.95,smoothstep(-.42,2.75,vY+.45*drift.y));
     light*=.82+.17*seed+.16*stria+.20*fall;
     vec3 bright=shI(vec3(0.,1.,0.))+.20*uSunCol*(1.-.78*uCast);
     vec3 foam=mix(vec3(.13,.169,.19),vec3(.82,.885,.93),depth);
     vec3 c=fogC(foam*light*(.65+.59*fizz)*bright,vW);
     oC=vec4(c*a,a);
    }`})),47);
  // A fan shares an origin and launch vector. The fine spray separates
  // from the lip first. Low secondary fans bounce off the wet lane.
  // Only the race clock changes per frame, including when seeking a replay.
  const P2=[],V2=[],S2=[];
  for(let j=0;j<320;j++){
   const f=(j+R())/320,s=p.a+L*f,th=t.th_(s),ix=Math.sin(th),iz=-Math.cos(th);
   const low=j%5===0,foot=t.pos(s,t.at(t.hr,s)+(low?-R()*7:1.05));
   const start=low?SEA.land-.1+.38*R():.14+.27*f+.32*R();
   const up=low?2+3*R():4.9+3.4*R()+.88*Math.sin(f*41);
   const inshore=low?1+R()*3:4.7+R()*5,along=(R()-.5)*5;
   for(let i=0;i<28;i++){
    const spread=.18+R()*R(),r=R()-.5,drift=along+spread*(R()-.5)*5;
    const cross=inshore+spread*(R()-.5)*5,dy=up+(R()-.5)*spread*5;
    const radius=.003+.014*Math.pow(R(),5);
    P2.push(foot.x-iz*r,foot.y+(low?.06:.81)+.24*R(),foot.z+ix*r,radius);
    V2.push(ix*cross-iz*drift,dy,iz*cross+ix*drift,.003+.004*R());
    S2.push(start+.121*R(),low?1.32:2.34,R(),foot.y);
   }
  }
  const g2=new T.InstancedBufferGeometry();
  g2.setAttribute('position',new T.BufferAttribute(QD,2));g2.setIndex(QI);
  for(const[n,a]of[['aP',P2],['aV',V2],['aS',S2]])g2.setAttribute(n,new T.InstancedBufferAttribute(new Float32Array(a),4));
  g2.instanceCount=P2.length/4;
  this.beads=this.add(g2,over(new T.RawShaderMaterial({
   glslVersion:T.GLSL3,side:T.DoubleSide,uniforms:U,vertexShader:VCOM+`
   in vec2 position;in vec4 aP,aV,aS;uniform vec4 uWv;
   uniform float uBoxK;uniform mat4 uBox;
   out vec2 vQ;out vec2 vK;
   void main(){
    float a=uWv.x-aS.x;
    if(a<0.||a>aS.y||uWv.y<=0.){gl_Position=vec4(0,0,2,1);return;}
    vec3 v=aV.xyz*vec3(1.,mix(.8,1.,uWv.y),1.);
    float drag=exp(-.48*a);
    vec3 p=aP.xyz+vec3(v.x*(1.-drag)/.48,(v.y-4.9*a)*a,v.z*(1.-drag)/.48);
    float h=p.y-aS.w;
    if(h<=0.){gl_Position=vec4(0,0,2,1);return;}
    // As for wheel spray, cut the exterior spray off at the cabin.
    // The glass pass owns the drops that have already landed.
    if(uBoxK>.5){
     vec3 seat=(uBox*vec4(p,1.)).xyz;
     if(abs(seat.x-.27)<.95&&abs(seat.y+.36)<.72&&seat.z>-1.2&&seat.z<1.7){
      gl_Position=vec4(0,0,2,1);return;
     }
    }
    vec3 toEye=cameraPosition-p;
    float dist=max(.01,length(toEye));
    vec3 E=toEye/dist;
    vec3 velocity=vec3(v.x*drag,v.y-9.8*a,v.z*drag);
    vec3 tangent=velocity-E*dot(velocity,E);
    float speed=length(tangent);
    vec3 D=tangent/max(.0001,speed),S=cross(D,E);
    float rad=aP.w+.00105*min(dist,34.);
    float len=rad+.5*speed*aV.w;
    vQ=position;
    vK=vec2(smoothstep(0.,.06,a)*smoothstep(.0,.25,h)*smoothstep(.65,2.4,dist)
       *(1.-smoothstep(22.,78.,dist))*(1.-smoothstep(aS.y-.24,aS.y,a)),aS.z);
    place(p+D*len*position.x+S*rad*position.y);
   }`,fragmentShader:FCOM+`
   in vec2 vQ;in vec2 vK;
   void main(){
    float r=dot(vQ,vQ);
    if(r>1.)discard;
    float al=(1.-smoothstep(.23,1.,r))*(.48+.44*vK.y)*vK.x;
    float highlight=1.-smoothstep(.06,.63,length(vQ-vec2(.22,-.23)));
    vec3 c=vec3(.81,.92,.99)*(shI(vec3(0.,1.,0.))+uSunCol*.31*(1.-.7*uCast));
    c*=.62+1.1*highlight+.32*r;
    oC=vec4(fogC(c,vW)*al,al);
   }`
  })),48);
 }
 /** the gap in the ridge: grass and drizzle that fly past level with the road, and the sock on its pole */
 wind(W){const t=this.t,R=seeded(99),n=210,P=[];for(let i=0;i<n;i++)P.push(R(),R(),R(),R());const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.BufferAttribute(QD,2));g.setIndex(QI);g.setAttribute('aP',new T.InstancedBufferAttribute(new Float32Array(P),4));g.instanceCount=n;
  const s=(W[0]+W[1])/2,th=t.th_(s),dir=new T.Vector3(-Math.sin(th)*W[2],-.05,Math.cos(th)*W[2]);this.blowTo=dir;
  this.gu={...this.fx.U,uGd:{value:new T.Vector4(dir.x,dir.y,dir.z,0)},uGo:{value:0}};
  this.streak=this.add(g,over(new T.RawShaderMaterial({glslVersion:T.GLSL3,side:T.DoubleSide,uniforms:this.gu,vertexShader:VCOM+`in vec2 position;in vec4 aP;uniform vec4 uGd;uniform float uGo;out vec2 vQ;out float vK;
   void main(){if(uGd.w<.01){gl_Position=vec4(0,0,2,1);return;}vec3 d=normalize(uGd.xyz);const vec3 B=vec3(34.,7.5,34.);vec3 o=vec3(aP.x,aP.y*aP.y,aP.z)*B+d*uGo*(.75+.5*aP.w);vec3 c=cameraPosition-vec3(0.,1.4,0.);o=mod(o-c+vec3(B.x*.5,0.,B.z*.5),B)-vec3(B.x*.5,0.,B.z*.5)+c;o.y+=.16*sin(uGo*.9+aP.w*40.);
    vec3 S=normalize(cross(d,normalize(cameraPosition-o))+1e-5);float l=.35+.85*aP.w;vQ=position;float r=distance(o,cameraPosition);vK=uGd.w*smoothstep(1.2,3.5,r)*(1.-smoothstep(12.,17.,r));place(o+d*position.x*l+S*position.y*(.0030+.0009*r));}`,
   fragmentShader:FCOM+`in vec2 vQ;in float vK;void main(){float al=(1.-vQ.y*vQ.y)*(1.-vQ.x*vQ.x)*(1.-vQ.x*vQ.x)*.42*vK;vec3 c=vec3(.90,.93,.96)*(shI(vec3(0.,1.,0.))+uSunCol*.20*(1.-.7*uCast));c=fogC(c,vW);oC=vec4(c*al,al);}`})),47);
  // the sock: six rings of red and white cloth, thick end first
  const sk=this.o.sock;if(sk){const m=7,q=14,Q=[],Uv=[],I=[];for(let i=0;i<m;i++)for(let j=0;j<=q;j++){Q.push(i/(m-1),j/q*6.28318,0);Uv.push(i/(m-1),j/q);}for(let i=0;i<m-1;i++)for(let j=0;j<q;j++){const a=i*(q+1)+j;I.push(a,a+1,a+q+1,a+1,a+q+2,a+q+1);}
   const G=new T.BufferGeometry();G.setAttribute('position',new T.BufferAttribute(new Float32Array(Q),3));G.setIndex(I);this.gu.uSo={value:new T.Vector3(...sk)};
   this.add(G,new T.RawShaderMaterial({glslVersion:T.GLSL3,side:T.DoubleSide,uniforms:this.gu,vertexShader:VCOM+`in vec3 position;uniform vec4 uGd;uniform vec3 uSo;uniform float uGo,uTime;out vec3 vN;out float vA;
    void main(){vec3 d=normalize(vec3(uGd.x,0.,uGd.z)),up=vec3(0.,1.,0.);float u=position.x,L=2.7,g=max(uGd.w,.16);/* a full wind holds it straight out, a lull lets it hang */float sag=mix(1.15,.06,smoothstep(.15,.85,g));vec3 ax=normalize(d*cos(sag*u*1.1)-up*sin(sag*u*1.1)+vec3(-d.z,0.,d.x)*.10*sin(uGo*.55-u*5.)*u);vec3 c=uSo+d*L*(u-sag*sag*u*u*u*.16)-up*L*sag*u*u*.52+vec3(-d.z,0.,d.x)*(.20*sin(uGo*.55-u*5.))*u*u+up*.08*sin(uGo*.9-u*7.)*u;
     vec3 X=normalize(cross(ax,up)),Y=cross(X,ax);float r=mix(.34,.17,u);vec3 q=X*cos(position.y)+Y*sin(position.y);vN=q;vA=u;place(c+q*r);}`,
    fragmentShader:FCOM+`in vec3 vN;in float vA;void main(){vec3 V=normalize(cameraPosition-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;float b=mod(floor(vA*4.999),2.);vec3 a=mix(vec3(.72,.055,.030),vec3(.78,.77,.74),b);float th=pow(max(dot(-N,uSunDir),0.),1.)*.45;vec3 c=a*(shI(N)+uSunCol*(max(dot(N,uSunDir),0.)+th)*.32)+beams(vW,N,V,a,.6)+tails(vW,N,a);fin(c,vW);}`}),12);}}
 /** every frame. o: {clock seconds of the race, car the one you follow, other, at the picture: covered, wet, snow} */
 update(cam,dt,o){const t=this.t,fx=this.fx,sh=this.sh,p=cam.position,c=o.car,s=c?c.s:-999,q=Math.min(dt,.05),now=o.clock||0,go=dt>0;
  if(this.sea){const P=this.sea,w=swell(now,this.W),near=Math.hypot(this.sp[1].x-p.x,this.sp[1].z-p.z)<460;this.crest.visible=this.wave.visible=near&&w.size>0&&w.age<2.7;
   this.runoff.visible=near&&w.size>0&&w.age>SEA.land-.76&&w.age<SEA.land+2.;
   this.beads.visible=near&&w.size>0&&w.age<3.25;this.wu.uWv.value.set(w.age,w.size,0,0);sh.uTide.value.set(tideAt(now),Math.max(0,w.age-SEA.land));fx.tide=tideAt(now);if(w.n!==this.nw){if(this.nw!==undefined&&w.age<.3&&w.size>0)this.out.push({k:'wave',x:this.sp[1].x,z:this.sp[1].z,r:52,size:w.size});this.nw=w.n;}
   // where it comes down the air stays white for a while
   if(go&&near&&w.size>0&&w.age>SEA.land-.15&&w.age<SEA.land+.75){this.a.m=(this.a.m||0)+q*32;while(this.a.m>1){this.a.m-=1;const o1=this.sp[rnd()*this.sp.length|0],r=(rnd()-.5)*9,d=1.5+rnd()*(o1.h+1.5);fx.puff(o1.x+o1.ax*r+o1.ix*d,o1.y+.25,o1.z+o1.az*r+o1.iz*d,o1.ix*(1+2.5*rnd())+o1.ax*(rnd()-.5)*3,.5+1.4*rnd(),o1.iz*(1+2.5*rnd())+o1.az*(rnd()-.5)*3,.31+.14*rnd(),1.43+.92*rnd(),.46+.47*rnd(),o1.y,[.71,.83,.88],1+.18);}}}
  if(this.gale){const W=this.gale,e=sm(W[0]-110,W[0]-10,s)*sm(W[1]+70,W[1],s),f=gust(now);this.gu.uGo.value+=dt*(7+17*f);this.gu.uGd.value.w=Math.max(.05,e*f);this.streak.visible=e>.01;this.gusty=e*f;
   // the cloud on the far side of the ridge spills through the gap and runs across the road
   if(go&&e>.05){this.a.g=(this.a.g||0)+q*27*e*f;while(this.a.g>1){this.a.g-=1;const S=W[0]-6+rnd()*(W[1]-W[0]+12),b=t.pos(S,-W[2]*(t.at(W[2]<0?t.hr:t.hl,S)+3.5)),v=11+8*f;if(Math.hypot(b.x-p.x,b.z-p.z)<120)fx.puff(b.x,b.y+.2+1.2*rnd(),b.z,this.blowTo.x*v,-.3+.5*rnd(),this.blowTo.z*v,.8+.8*rnd(),2.9+2.0*rnd(),1.6+.9*rnd(),b.y-.9,[.84,.88,.92],1+.20+.10*rnd());}}}
  // springs: strings of drops off the overhanging rock
  for(const P of this.drip)if(go&&sh.uSnow.value<.5&&s>P.a-75&&s<P.b+12){this.a.d=(this.a.d||0)+q*46;while(this.a.d>1){this.a.d-=1;const S=P.a+(P.b-P.a)*((rnd()*9|0)+.5)/9+(rnd()-.5)*.5;const b=t.pos(S,-(t.at(t.hl,S)+.55)),y=b.y+3.6+1.4*rnd();fx.leaf.put({aP:[b.x,y,b.z,.012+.010*rnd()],aV:[(rnd()-.5)*.3,-1,(rnd()-.5)*.3,3.7],aT:[fx.t,.85,b.y,rnd()],aC:[.88,.95,1,2]});if(rnd()<.10)fx.puff(b.x,b.y+.1,b.z,(rnd()-.5)*.8,.5,(rnd()-.5)*.8,.10,3,.5,b.y,[.84,.90,.93],1.16);}}
  // the slope has not come to rest: a handful of stones every few seconds, and the dust they make
  for(const P of this.slide)if(go&&s>P.a-150&&s<P.b+20){P.t=(P.t??1+2*rnd())-dt;if(P.t<0){P.t=1.6+3.4*rnd();P.S=P.a+(P.b-P.a)*(.12+.76*rnd());P.n=8+12*rnd()|0;}if(P.n>0&&rnd()<dt*26){P.n--;const g=P.side,S=P.S+(rnd()-.5)*2.5,h=t.at(g>0?t.hr:t.hl,S),b=t.pos(S,g*(h+1.5)),i=t.pos(S,g*(h-1.2)),y=b.y+3.8+1.6*rnd(),m=.34+.22*rnd();
    fx.leaf.put({aP:[b.x,y,b.z,.055+.13*rnd()*rnd()],aV:[(i.x-b.x)*(.45+.5*rnd()),-1.5,(i.z-b.z)*(.45+.5*rnd()),3.4],aT:[fx.t,1.5+rnd(),b.y+.02,rnd()],aC:[m,m*.95,m*.87,2]});if(rnd()<.5)fx.puff(b.x+(i.x-b.x)*.3,b.y+.5+2*rnd(),b.z+(i.z-b.z)*.3,(i.x-b.x)*.3,.2,(i.z-b.z)*.3,.26,4,1.3+rnd(),b.y,[.74,.70,.62],1.16);if(!P.said||this.now-P.said>1.4){P.said=this.now;this.out.push({k:'stones',x:b.x,z:b.z,r:26});}}}
  this.now+=dt;if(this.runs.length){let f=0;for(const m of this.runs){const d=Math.hypot(p.x-m[0],p.y-m[1],p.z-m[2]),q=(.10+.13*m[3])/(1+(d/9)**1.8);if(q>f){f=q;this.ear.x=m[0];this.ear.z=m[2];}}this.ear.fall=f;}
  // big old trees over the road let go of their leaves
  if(go&&!this.K.gorge)for(const P of this.wood)if(s>P.a-60&&s<P.b){this.a.l=(this.a.l||0)+q*17;while(this.a.l>1){this.a.l-=1;const S=cl(s+4+34*rnd(),P.a-8,P.b+8),b=t.pos(S,(rnd()-.5)*11),k=fx.LD[rnd()*5|0],f=.8+.3*rnd();fx.leaf.put({aP:[b.x,b.y+2.0+4.2*rnd(),b.z,.055+.045*rnd()],aV:[.7*rnd(),-.25,.6*(rnd()-.5),0],aT:[fx.t,3.6+2*rnd(),b.y+.01,rnd()],aC:[k[0]*f,k[1]*f,k[2]*f,1]});}break;}
  // 跟車的人看不到路: whoever went through first has left his dust hanging in the air
  {const k=o.other&&c?follow(t,c,o.other,this.trail||(this.trail=[]),now):0,V=this.veil;V.k+=(k-V.k)*Math.min(1,dt*(k>V.k?5:2.2));if(o.cut)V.k=k;const u=sh.uVeil.value;if(V.k<.004)u.w=0;else{const L=sh.uSH.value[0],S=sh.uSunCol.value,e=Math.max(0,sh.uSunDir.value.y);u.set(.68*(L.x*.30+S.x*.10*e),.655*(L.y*.30+S.y*.10*e),.605*(L.z*.30+S.z*.10*e),V.k*(o.wet?.010:.033));/* at twenty metres the edge of the road is still a shadow */}}}
 /** what has happened since the ear asked last: how near, on which side. at: where the listener is, right: his right hand (x, z) */
 say(at,right){const L=this.out.splice(0);for(const e of L){const dx=e.x-at.x,dz=e.z-at.z,d=Math.hypot(dx,dz);e.near=1/(1+(d/e.r)**2);e.pan=right&&d>4?cl((dx*(right.rx||0)+dz*(right.rz||0))/d,-1,1)*.7:0;}return L;}
 dispose(){for(const q of this.own)q.dispose();this.sh.uVeil.value.w=0;this.sh.uHail.value.w=0;this.sh.uTide.value.set(0,9);this.fx.tide=0;}
}
