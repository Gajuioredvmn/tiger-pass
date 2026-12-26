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
 // A connected sheet folds over the parapet. Its leading edge lands
 // on the same clock as the tyre impulse, with smaller jets above it.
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
     float f=edge.z,u=edge.w,x=f*78.;
     float ripple=sin(x*1.45)+.44*sin(x*3.8+u*2.);
     float a=max(0.,uWv.x-.18*(f-.5)-.04*ripple);
     float t=a/${SEA.land};
     // Advect the crest farther than the foot. It curls over, then
     // falls back into the lane in the window of the surface impulse.
     float reach=smoothstep(.12,1.08,t);
     float tongue=sin(2.1*x-3.*a)+.54*sin(4.7*x+6.*a);
     float roll=smoothstep(.23,.78,t);
     float breaker=sin(3.14159*min(1.,t))*(3.78+.84*sin(x*.52)+.39*ripple)*uWv.y;
     float curl=smoothstep(.64,.99,u);
     float lip=sin(3.14159*u)*roll;
     float fall=max(0.,t-1.);
     float y=-1.28+u*(1.28+breaker)+sin(3.14159*u)*(.97+2.42*reach)
       +(.16+.23*smoothstep(.56,1.,u))*tongue+.77*lip-15.*fall;
     float inland=7.68+1.23*sin(x*.36)+.84*ripple;
     float z=-.29+(u*u*.79+.19*curl+.21*lip)*reach*inland*(.51+.49*uWv.y)
       +.37*roll*sin(5.*u+.65*x)+.33*curl*tongue;
     strip=vec2(x,u);
     wet=smoothstep(.0,.035,min(f,1.-f))*smoothstep(.06,.27,t)
       *(1.-smoothstep(1.,1.24,t))*smoothstep(.01,.27,y);
     place(position+vec3(edge.x*z,y,edge.y*z));
    }`,
   fragmentShader:FCOM+`
    in vec2 strip;in float wet;uniform vec4 uWv;
    void main(){
     if(wet<.005)discard;
     vec2 st=vec2(strip.x,strip.y*5.-uWv.x*4.1);
     vec2 warp=vec2(vns(st*vec2(1.1,.67)),vns(st*1.7+11.))-.5;
     st+=.38*warp;
     float lace=.57*vns(st*vec2(2.7,1.6))+.43*vns(st*vec2(9.,3.7));
     float curl=smoothstep(.54,.92,strip.y+.23*warp.y);
     vec3 V=normalize(cameraPosition-vW);
     vec3 N=normalize(cross(dFdx(vW),dFdy(vW))+.0000001);
     if(N.y<0.)N=-N;
     N=normalize(N+vec3(warp.x,.17,warp.y));
     float glint=pow(max(0.,1.-abs(dot(N,V))),3.);
     float bubbles=vns(st*vec2(23.,18.));
     float threads=vns(st*vec2(14.,1.55));
     float froth=lace+.28*curl+.16*glint+.23*(bubbles-.5)+.16*(threads-.5);
     float foam=smoothstep(.56,.94,froth);
     float torn=strip.y+.19*(.54-lace)+.079*(.5-bubbles);
     float cut=(1.-smoothstep(.74,.99,torn))*(1.-smoothstep(.9,1.,strip.y));
     float holes=smoothstep(.32,.60,lace+.18*(1.-curl)+.19*(threads-.5));
     float a=wet*cut*(.34+.40*foam)*holes*smoothstep(1.35,4.2,length(cameraPosition-vW));
     if(a<.008)discard;
     vec3 sea=mix(vec3(.025,.107,.14),vec3(.117,.34,.355),.25+.72*lace);
     vec3 base=mix(sea,vec3(.76,.85,.87),foam);
     vec3 light=shI(normalize(N+vec3(0.,1.3,0.)))+.22*uSunCol*(1.-uCast);
     vec3 c=fogC((base*(.66+.36*bubbles)+vec3(.07,.093,.096)*glint)*light,vW);
     oC=vec4(c*a,a);
    }`
  })),46);
 }
 /** one wave: sheets and rags of water thrown up through the clefts under the road, over the parapet and down on the tarmac. The graphics chip works out where each of them is from its age */
 surf(p){const t=this.t,R=seeded(4711),L=p.b-p.a,P=[],V=[],S=[];this.sp=SPOUTS.map(([q,late,k])=>{const s=p.a+L*q,h=t.at(t.hr,s),o=t.pos(s,h+1.7),th=t.th_(s);return{s,h,late,k,x:o.x,y:t.pos(s,0).y,z:o.z,ix:Math.sin(th),iz:-Math.cos(th),ax:Math.cos(th),az:Math.sin(th)};});
  for(const o of this.sp)for(let i=0;i<65;i++){const c=(R()+R()+R()-1.5)*1.3,k=R(),e=Math.max(0,1-c*c*.62);// the middle of a spout goes highest
    const up=(5.5+5.1*e*(.35+.65*Math.sqrt(k)))*Math.sqrt(o.k),along=c*2.6+(R()-.5)*1.8,inl=2.1+6.8*R()*(.4+.6*k),a0=o.late+.02+.42*R()*R();
    P.push(o.x+o.ax*c*2.5+o.ix*(R()-.5)*1.2,o.y-2.6+1.0*R(),o.z+o.az*c*2.5+o.iz*(R()-.5)*1.2,.11+.215*R());V.push(o.ix*inl+o.ax*along,up,o.iz*inl+o.az*along,.88+1.18*R());S.push(a0,1.56+.55*R(),R(),o.y);}
  const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.BufferAttribute(QD,2));g.setIndex(QI);for(const[n,a]of[['aP',P],['aV',V],['aS',S]])g.setAttribute(n,new T.InstancedBufferAttribute(new Float32Array(a),4));g.instanceCount=P.length/4;
  const U=this.wu={...this.fx.U,uWv:{value:new T.Vector4(9,0,0,0)}};
  this.breaker(p,U);
  // each sheet is stretched along the way it flies: fingers on the way up, a curtain on the way down
  this.wave=this.add(g,over(new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,vertexShader:VCOM+`in vec2 position;in vec4 aP,aV,aS;uniform vec4 uWv;out vec2 vQ;out vec4 vK;out float vY;
   void main(){float a=uWv.x-aS.x,t=a/aS.y;if(t<0.||t>=1.||uWv.y<=0.){gl_Position=vec4(0,0,2,1);return;}float pw=mix(.80,1.,uWv.y);vec3 v=aV.xyz*vec3(1.,pw,1.);float dr=(1.-exp(-a*.5))/.5;
    vec3 c=aP.xyz+vec3(v.x*dr,v.y*a-4.3*a*a,v.z*dr),w=vec3(v.x*exp(-a*.5),v.y-8.6*a,v.z*exp(-a*.5));float low=c.y-aS.w,sz=aP.w*(1.+aV.w*(1.-exp(-a*1.7)));/* what falls on the road breaks up there */
    vec3 E=cameraPosition-c;float r=length(E);E/=r;vec3 D=w-E*dot(w,E);float m=length(D);D/=max(m,1e-3);vec3 X=normalize(cross(D,E)+1e-5);float len=sz*(.79+.07*m);if(low<len*.5)c.y+=max(0.,min(len*.5-low,1.2))*step(w.y,0.);
    vQ=position;vK=vec4(smoothstep(0.,.05,a)*(1.-smoothstep(.45,1.,t))*smoothstep(-3.6,-.9,low)*smoothstep(1.2,4.5,r),t,aS.z,step(0.,w.y));vec3 g=c+X*position.x*sz*.80+D*position.y*len;vY=g.y-aS.w;place(g);}`,
   fragmentShader:FCOM+`in vec2 vQ;in vec4 vK;in float vY;void main(){float q=vK.z,t=vK.y;vec2 p=vQ;p.x+=.22*(vns(vec2(p.y*1.7+q*9.,q*31.))-.5);float e=1.-smoothstep(.30,1.,length(p*vec2(1.,.86)));if(e<=.002)discard;
    float n1=vns(vec2(p.x*3.4+q*41.,p.y*1.15-t*2.+q*7.)),n2=vns(vec2(p.x*9.7+q*17.,p.y*2.9-t*4.2)),n3=vns(vec2(p.x*27.+q*63.,p.y*9.-t*9.)),k=(n1*.44+n2*.33+n3*.23)*(.45+.75*e);
    float th=.16+.34*t,al=smoothstep(th,th+.20,k)*sat(e*2.6)*vK.x*(.32-.18*t)*smoothstep(-.02,.75,vY+.35*(n2-.5));/* solid where it leaves the rock, torn to threads and drops on the way */if(al<.012)discard;
    vec3 V=normalize(cameraPosition-vW),N=normalize(V*.8+vec3(uSunDir.x*.3,.7,uSunDir.z*.3)+vec3(n2-.5,0.,n1-.5));float bk=pow(max(dot(-V,uSunDir),0.),4.),w=dot(N,uSunDir)*.5+.5,d=smoothstep(th,th+.42,k);
    vec3 a=mix(vec3(.16,.30,.34),vec3(.62,.75,.79),d*.8+.2*n3);vec3 c=a*(shI(N)*.92+uSunCol*(w*w*.20+bk*.40)*(1.-.7*uCast));c+=beams(vW,N,V,a,.5)+tails(vW,V,a*.5);c=fogC(c,vW);oC=vec4(min(c,vec3(40.))*al,al);}`})),47);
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
    const radius=.005+.024*Math.pow(R(),4);
    P2.push(foot.x-iz*r,foot.y+(low?.06:.81)+.24*R(),foot.z+ix*r,radius);
    V2.push(ix*cross-iz*drift,dy,iz*cross+ix*drift,.004+.005*R());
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
    float rad=aP.w+.00125*min(dist,34.);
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
