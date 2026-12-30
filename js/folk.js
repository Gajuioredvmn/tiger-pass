// Street life: scooters, parked cars, people, folding tables. Every kind is one mesh per distance band, drawn wherever one of them stands; those who walk are moved and swung by the graphics chip alone, so a full street costs the phone next to nothing
import {conversations,leaveConversation} from './street-talk.js'
import {TownLife} from './town-life.js'
import {parkedScooters,numberScooters,parkedTurn,reserveParking} from './parked-scooters.js'
import {scooterFinish} from './scooter-finish.js'
import {actingStrip} from './street-scenes.js'
import {arrangeStreet} from './street-space.js'
import {streetFloor} from './street-floor.js'
import {StreetPeople,streetPath,lanePosition,routePhase} from './street-people.js'
import * as T from '../lib/three.module.min.js';
import {VCOM} from './glsl.js';import {buildCrowd,pick,FREE} from './crowd.js';
const W=128,BEAST=56,GOES={uncle:1,clerk:1,auntie:1,lady:1,tourist:1,courier:1,boy:1,granny:1,grandpa:1,porter:1};
const roam=`float P=4.*fW.x/fW.y,u=fract(uTime/P+fW.z),s=sin(6.2831853*u),w=sin(min(1.5,6.2831853*.42/P));o+=vec3(sin(fP.w),0.,cos(fP.w))*fW.x*(1.-4.*abs(u-.5))*1.;fA_+=PI*(1.-smoothstep(-w,w,s));fK=smoothstep(0.,w,abs(s));fU=u*4.*fW.x/.68*PI;`
const GET=people=>`uniform highp sampler2D uPos;uniform sampler2D uDat;uniform highp float uTime;in float aI;
${people?'uniform highp sampler2D uLaneY;':''}
vec4 fP,fW,fA,fB,fL,fE;int fI;float fA_,fU,fK,fTurn;/* where, how it walks, colours, light; phase of the step, how far into the stride */
vec3 stand(){fI=int(aI+.5);ivec2 q=ivec2(fI&${W-1},fI/${W});fP=texelFetch(uPos,ivec2(q.x*2,q.y),0);fW=texelFetch(uPos,ivec2(q.x*2+1,q.y),0);fA=texelFetch(uDat,ivec2(q.x*4,q.y),0);fB=texelFetch(uDat,ivec2(q.x*4+1,q.y),0);fL=texelFetch(uDat,ivec2(q.x*4+2,q.y),0);fE=texelFetch(uDat,ivec2(q.x*4+3,q.y),0);
 vec3 o=fP.xyz;fA_=fP.w;fU=0.;fK=0.;fTurn=0.;if(fW.x>.1){${people?`if(fB.r>.006){${streetPath}}else{${roam}}`:roam}}
 return o;}
`;
const VS=(main,verge=false)=>VCOM+GET(false)+(verge?`#define LOOKOUT_BIKE 1
vec2 grade(){return (vec2(fA.a,fB.a)*255.-128.)/1024.;}
`:'')+main;
const MAIN=`in vec4 position;in vec4 aN;in vec4 aC;in vec2 aU;in vec4 aG;uniform vec4 uSwell;uniform float uSc,uWalk;uniform vec2 uPl;out vec4 vN;out vec3 vC;out vec2 vU;out vec4 vL;out vec3 vE;flat out int vM;flat out vec2 vH;flat out float vP;
 #ifdef TURN_STAND
 ${parkedTurn}
 #endif
 void bend(inout vec3 p,inout vec3 n,float y,float z,float a){float c=cos(a),s=sin(a);vec2 q=vec2(p.y-y,p.z-z);p.y=y+q.x*c+q.y*s;p.z=z+q.y*c-q.x*s;q=n.yz;n.y=q.x*c+q.y*s;n.z=q.y*c-q.x*s;}
 void main(){vec3 o=stand(),p=position.xyz*uSc,n=aN.xyz;int sl=int(aC.a*255.+.5),g=int(aG.x*255.+.5);vM=int(position.w+.5);vU=aU/32000.;
  if(uWalk>1.5){float t=uTime*(1.+.5*uSwell.y)+fW.z*40.,g=1.+2.6*uSwell.y,r=(.016*sin(t*.9)+.008*sin(t*1.7+1.))*g,q=.008*sin(t*.7+2.)*g;p.y+=.05*sin(t*.8)*(1.+3.*uSwell.y)+uSwell.x+p.x*r+p.z*q;}else if(uWalk>.5){float t=uTime*1.1+fW.z*40.,k=fK,f=fU+(g==1||g==5||g==4||g==8?0.:PI);
   if(g==5||g==6)bend(p,n,.47,.01,-k*(.10+.95*max(0.,cos(f))));
   if(g==1||g==5||g==2||g==6)bend(p,n,.86,0.,k*.46*sin(f)+k*.06);
   if(g==7||g==8)bend(p,n,1.10,-.004,k*(.42+.22*sin(f))+(1.-k)*(.10+.05*sin(t)));
   if(g==3||g==7||g==4||g==8)bend(p,n,1.34,0.,k*.42*sin(f)+(1.-k)*.03*sin(t*.7));
   p.y+=k*.022*cos(fU*2.);if(k<.5&&g<1)p.x+=.006*sin(t*.6)*p.y;}
  #ifdef TURN_STAND
  if(aG.x>.5)turnedFork(p,n,fW.y);
  #endif
  #ifdef LOOKOUT_BIKE
  vec2 slope=grade();
  p.y+=dot(p.xz,slope);n.xz-=n.y*slope;
  #endif
  p*=fW.w;float c=cos(fA_),s=sin(fA_);p=vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s);n=vec3(n.x*c+n.z*s,n.y,n.z*c-n.x*s);vN=vec4(n,aN.w);
  vC=aC.rgb;int k4=int(fA.a*255.+.5),k5=int(fB.a*255.+.5);if(sl==1)vC*=fA.rgb;else if(sl==2)vC*=fB.rgb;else if(sl==3)vC*=k4==0?vec3(.847,.659,.533):k4==1?vec3(.784,.596,.470):k4==2?vec3(.878,.706,.580):vec3(.722,.533,.408);else if(sl==4)vC*=k5==0?vec3(.078,.063,.055):k5==1?vec3(.110,.082,.070):k5==2?vec3(.165,.110,.078):k5==3?vec3(.29,.19,.125):vec3(.46,.45,.44);else if(sl==9||sl==10){int tag=sl==10?int(fW.z+.5):fI;vU+=uPl*vec2(float(tag&3),float((tag>>2)&1));}
  if(vM==36)vC.b=float((fI*73+int(vC.b*255.))&255)/255.;
  vL=fL;vE=fE.rgb;vH=vec2(0.);vP=0.;if(fE.a<.998){vC*=fE.r;vP=fE.a*255.;vM=29;if(vU.x<=0.)vU=vec2(-1.);}
  place(o+p);}`;
const SHADE=`in vec2 position;uniform vec3 uSh;out vec2 vQ;flat out float vK;void main(){vec3 o=stand();vec2 q=position*(uSh.xy+.34);float c=cos(fA_),s=sin(fA_);vQ=q;vK=uSh.z;float rise=.022;
 #ifdef LOOKOUT_BIKE
 rise+=dot(grade(),q);
 #endif
 place(o+vec3(q.x*c+q.y*s,rise,q.y*c-q.x*s));}`;
export function buildFolk(pk,sh,props,cp=null,faces=null,rig=null){const H=pk.h,n=H.n,N=n+FREE+BEAST,h=Math.ceil(N/W),f=pk.get(H.f),d=pk.get(H.d),pa=new Float32Array(W*2*h*4),da=new Uint8Array(W*4*h*4);pa.set(f);da.set(d);
 const off=new Uint8Array(N)
 const parking=H.r.map(([a,n],j)=>[a,n,H.k[j]?.n]).filter(([,,id])=>/^sc[ABC]$/.test(id))
 numberScooters(parking,pa,off);
 const tx=(a,w,t)=>{const x=new T.DataTexture(a,w,h,T.RGBAFormat,t);x.needsUpdate=true;return x;},U=Object.assign({},props.U,{uPos:{value:tx(pa,W*2,T.FloatType)},uDat:{value:tx(da,W*4,T.UnsignedByteType)}});
 if(cp){
  const {data,width,height}=actingStrip()
  const acts=new T.DataTexture(data,width,height,T.RGBAFormat,T.UnsignedByteType)
  acts.minFilter=acts.magFilter=T.LinearFilter;acts.needsUpdate=true
  U.uTask={value:tx(new Float32Array(W*h*4),W,T.FloatType)}
  U.uActs={value:acts}
  const lane=new T.DataTexture(new Uint8Array([128]),1,1,T.RedFormat,T.UnsignedByteType)
  lane.minFilter=lane.magFilter=T.LinearFilter;lane.needsUpdate=true
  U.uLaneY={value:lane}
 }
 const g=new T.Group(),D=[],quad=new T.BufferAttribute(new Float32Array([-1,-1,1,-1,-1,1,1,1]),2);
 // the people themselves are drawn by crowd.js; here is only who stands where
 const C=cp?buildCrowd(cp,faces,GET(true),U,N):null,cast=new Uint8Array(N);if(C){H.k.forEach((k,j)=>{if(j>6)return;const[a,m]=H.r[j];for(let i=a;i<a+m;i++){const x=Math.sin((i+1)*91.7+j*17.3)*43758.5453,u=x-Math.floor(x),job=da[i*16+3]>>3,id=pick(j,job,u);cast[i]=C.by[id];if(id==='child')pa[i*8+7]*=.72;C.set(i,C.by[id],i)}});C.ready();g.add(C.group)}
 H.k.forEach((k,i)=>{const[a,m]=H.r[i];if(!m)return;const cr=C&&i<7
  const scooters=parkedScooters(k.n)
  // Adjacent stalls in each family alternate at load time. Keep a single
  // distant batch per family and a single shadow per parking space.
  const other=scooters&&parkedScooters(k.n,1)
  const levels=other&&other!==scooters?[...scooters,other[0],other[1]]:scooters||k.l
  const get=b=>scooters?b:pk.get(b)
  // Each town has its own atlas. Keep the artist's plate UVs and
  // instance variants, even though the scooter geometry is shared.
  let tag=k.plate
  if(scooters&&!tag){
   const orig=k.l[0],paint=pk.get(orig.c),uv=pk.get(orig.u)
   for(let i=3;i<paint.length;i+=4)if(paint[i]===9){
    const a=(i-3)/2
    tag=uv.subarray(a,a+8)
    break
   }
  }
  const L=cr?null:levels.map((l,j)=>{
   const q=new T.InstancedBufferGeometry(),at=(n,b,c,z)=>q.setAttribute(n,new T.BufferAttribute(get(b),c,z));
   at('position',l.p,4,false);at('aN',l.n,4,true);at('aC',l.c,4,true);at('aU',l.u,2,false);at('aG',l.g,4,true);
   if(scooters&&tag){
    const uv=l.u.slice()
    const i=l.c.findIndex((a,i)=>(i&3)===3&&a===10)
    if(i>=0)uv.set(tag,(i-3)/2)
    q.setAttribute('aU',new T.BufferAttribute(uv,2))
   }
   q.setIndex(new T.BufferAttribute(get(l.i),1));const ar=new Float32Array(m),ia=new T.InstancedBufferAttribute(ar,1);ia.setUsage(T.DynamicDrawUsage);q.setAttribute('aI',ia);q.instanceCount=0;
   const u=Object.assign({},U,{uSc:{value:l.sc},uWalk:{value:scooters?0:i<4?1:k.sea?2:0},uPl:{value:new T.Vector2(...H.pl)},uRange:{value:new T.Vector4(k.far,k.far,k.far,k.far)}}),t=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:u,side:T.DoubleSide,vertexShader:VS(l.axis?`#define TURN_STAND 1\n`+MAIN:MAIN,H.verge),fragmentShader:scooters&&props.common?props.common+(rig?'#define STREET_GLASS 1\n':'')+scooterFinish:props.mat.fragmentShader}),o=new T.Mesh(q,t);
   // Reuse the car's street capture. The stand is on layer 0 and
   // the cube draws layer 1, so no feedback or per-mirror render.
   if(scooters&&rig){
    u.uStreetCube={value:rig.cube.texture}
    u.uStreetMip={value:rig.mips}
   }
   if(l.axis){
    u.uFork={value:new T.Vector3(...l.axis)}
    u.uSteerer={value:new T.Vector3(...l.pivot)}
   }
   q.boundingSphere=new T.Sphere(new T.Vector3(),1e5);o.frustumCulled=false;o.matrixAutoUpdate=false;g.add(o);return{q,ar,ia,n:0};});
  let S=null;if(k.sh[2]>0&&!cr){const q=new T.InstancedBufferGeometry();q.setAttribute('position',quad);q.setIndex([0,2,1,1,2,3]);q.boundingSphere=new T.Sphere(new T.Vector3(),1e5);const ar=new Float32Array(m),ia=new T.InstancedBufferAttribute(ar,1);ia.setUsage(T.DynamicDrawUsage);q.setAttribute('aI',ia);q.instanceCount=0;
   const t=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:Object.assign({},U,{uSh:{value:new T.Vector3(...k.sh)}}),transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.ZeroFactor,blendDst:T.SrcColorFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,vertexShader:VS(SHADE,H.verge),fragmentShader:`precision highp float;in vec2 vQ;flat in float vK;in highp float vZ;uniform vec3 uSh;layout(location=0) out highp vec4 oC;void main(){vec2 d=max(abs(vQ)-uSh.xy+vec2(.10),0.);oC=vec4(vec3(1.-vK*exp(-dot(d,d)*22.)*smoothstep(75.,45.,vZ)),1.);}`}),o=new T.Mesh(q,t);o.frustumCulled=false;o.matrixAutoUpdate=false;o.renderOrder=1;g.add(o);S={q,ar,ia,n:0};}
  // Keep a bound for the entire kit, the shadow pad and both ends
  // of a walking lane. The seated and standing crowd share the full
  // range of arm motion. Boats follow the swell outside this bound.
  let radius=cr?2.8:0
  for(const l of levels){
   const pts=get(l.p),s=l.sc
   let y=0,r2=0
   for(let j=0;j<pts.length;j+=4){
    y=Math.max(y,pts[j+1])
    r2=Math.max(r2,pts[j]*pts[j]+pts[j+1]*pts[j+1]+pts[j+2]*pts[j+2])
   }
   if(l===levels[0])k.top=y*s
   else if(scooters)k.top=Math.max(k.top,y*s)
   radius=Math.max(radius,Math.sqrt(r2)*s)
  }
  if(k.sh?.[2])radius=Math.max(radius,Math.hypot(k.sh[0]+.34,k.sh[1]+.34))
  D.push({k,a,m,L,S,cr,radius,hi:k.top*1.08+.15,n2:scooters?8.25*8.25:k.near*k.near,mid2:scooters?25*25:0,f2:(cr?1.35:1)*k.far*k.far});});
 const NO=[{n:0},{n:0}],up=e=>{if(!e.q)return;e.q.instanceCount=e.n;if(e.n){e.ia.clearUpdateRanges();e.ia.addUpdateRange(0,e.n);e.ia.needsUpdate=true;}},last=new T.Vector3(1e9,0,0),ld=new T.Vector3(),dir=new T.Vector3();
 // 人會閃車：車子衝過來就往旁邊跳開，走了再慢慢走回去。only the few in front of the car are looked at closely
 const walk=D.filter(c=>!H.verge&&H.k.indexOf(c.k)<4),base=pa.slice(),moved=new Map();
 const shy=(cars,dt,land,time)=>{if(!(dt>0))return;let put=false;
  for(const c of cars){if(!c||c.vis===false)continue;const v=c.spd||0,co=Math.cos(c.psi),si=Math.sin(c.psi),far=(7+v*1.3)**2;
   for(const w of walk)for(let i=w.a,e=w.a+w.m;i<e;i++){if(off[i])continue;const j=i*8,dx=base[j]-c.x,dz=base[j+2]-c.z,A=base[j+4];if(dx*dx+dz*dz>far+A*A+40)continue;if(Math.abs(base[j+1]-c.y)>3)continue;
    let ox=0,oz=0;if(A>.1){const u=routePhase(base,da,i,time),q=lanePosition(A,da[i*16+4],u);ox=Math.sin(base[j+3])*q;oz=Math.cos(base[j+3])*q}
    const m=moved.get(i)||{x:0,z:0,h:0,s:0},X=dx+ox+m.x,Z=dz+oz+m.z,a=X*co+Z*si,b=-X*si+Z*co,room=1.75;if(a<-2.9||a>2.9+v*1.15||Math.abs(b)>=room||c.off_===false)continue;
    if(!m.s){m.s=b<0?-1:1;if(land){const q=1.9*m.s;if(land.sd(c.x+X-si*q,c.z+Z+co*q)<.3&&land.sd(c.x+X+si*q,c.z+Z-co*q)>.4)m.s=-m.s}}
    const left=a>2.5?(a-2.4)/Math.max(v,1.5):.05,need=room-b*m.s,sp=Math.min(9,Math.max(1.8,need/Math.max(.10,left*.8))),st=a<2.45&&Math.abs(b)<1.2?Math.max(0,1.25-b*m.s):Math.min(need,sp*dt);
    m.x+=-si*m.s*st;m.z+=co*m.s*st;if(m.h<=0&&sp>2.6){m.h=.34;api.jumped={x:base[j]+m.x,y:base[j+1]+1.4,z:base[j+2]+m.z}}m.on=.5;moved.set(i,m)}}
  for(const[i,m]of moved){const j=i*8;m.on-=dt;if(m.h>0)m.h=Math.max(0,m.h-dt);if(m.on<0){m.s=0;const l=Math.hypot(m.x,m.z),q=Math.max(0,l-dt*.9)/Math.max(l,1e-6);m.x*=q;m.z*=q}
   pa[j]=base[j]+m.x;pa[j+2]=base[j+2]+m.z;const u=m.h/.34;pa[j+1]=base[j+1]+.34*4*u*(1-u);put=true;if(m.on<0&&Math.hypot(m.x,m.z)<.01){pa[j]=base[j];pa[j+1]=base[j+1];pa[j+2]=base[j+2];moved.delete(i)}}
  if(put)U.uPos.value.needsUpdate=true;return moved.size};
 /* who is out at this hour: at night the children and the trippers have gone home and the street has thinned, at sunrise it belongs to those who work */
 const STAY={night:[.62,1,.95,.10,.22,.25,.0,.12,.9,.7],dawn:[.62,1,1,.75,.30,.95,.35,1,.7,.9]};
 const freeSlots=new Array(FREE),zoo=[];let away=false,again=false;/* parked cars close by are drawn as the ones that drive (traffic-view.js) */const CARK={c_sedan:'sedan',c_hatch:'hatch',c_suv:'suv',c_van:'van'},stand_=[],cars_=[];const OUT=c=>/^(man|wom|ride|table|dog|cat)/.test(c.k.n||'');
 /** somebody who stands within r metres of p */
 const beside=(p,r)=>{for(const w of D)if(w.cr&&H.k.indexOf(w.k)!==6)for(let i=w.a+((p.x*7|0)%Math.max(1,w.m)+w.m)%Math.max(1,w.m),n=0;n<w.m;n++,i=i+1<w.a+w.m?i+1:w.a){if(off[i])continue;const j=i*8,x=pa[j]-p.x,z=pa[j+2]-p.z;if(x*x+z*z<r*r&&Math.abs(pa[j+1]-p.y)<3)return{x:pa[j],y:pa[j+1]+1.4,z:pa[j+2]}}return null};
 const walkers=D.filter(c=>c.cr).map(c=>({a:c.a,m:c.m,kind:H.k.indexOf(c.k)}))
 const street=C?new StreetPeople(walkers,base,pa,da,off,moved,U,()=>!away,cast,C.A):null
 if(street)street.tables=D.find(c=>c.k.n==='table')
 const life=street?(street.life=new TownLife(street)):null
 const clip=new T.Frustum(),view=new T.Matrix4(),volume=new T.Sphere(),lastQ=new T.Quaternion()
 let bounds=false,px0=0,py0=0
 const api={/* for eve-crowd.js: the rows themselves */rows:{pa,da,off,base,moved},again(){again=true},street,group:g,U,n,shy,beside,jumped:null,st:{near:0,far:0},/** nothing that was put down for show may stand where somebody drives: a parked car in a lane is taken away. t: the road */
  tidy(t,land=t.land,world,props){
   const park=place=>reserveParking(parking,base,off,land?.feet||land,place)
   if(street){
    street.land=land
    arrangeStreet(street,land,park)
    streetFloor(street,world,props)
   }else park()
   let n=0;H.k.forEach((k,j)=>{if(!CARK[k.n])return;const[a,m]=H.r[j];for(let i=a;i<a+m;i++){const p=i*8,q=t.locateFull(pa[p],pa[p+2],{});if(Math.abs(pa[p+1]-t.pos(q.s,0).y)<1.6&&Math.abs(q.d)-.9<(q.d>0?t.at(t.hr,q.s):t.at(t.hl,q.s))-.25){off[i]=2;n++}}});if(street)conversations(street,land);return n},
  /** dogs and cats, out of data/<road>/air.json: [an, x, y, z, yaw, which, how far it walks, how fast, phase, size] */
  beasts(L,t){if(!C)return;zoo.length=0;for(const e of L){if(e[0]!=='an'||zoo.length>=BEAST||C.by[e[5]]===undefined)continue;const i=n+FREE+zoo.length,p=i*8,q=i*16,o=t.locateFull(e[1],e[3],{}),s=Math.max(0,Math.round(o.s));cast[i]=C.by[e[5]];/* its light: that of whoever stands nearest in the open, else what lies on the road there */let nb=-1,nd=49;for(let k=0;k<n;k++){const r=k*8,dx=pa[r]-e[1],dz=pa[r+2]-e[3],d=dx*dx+dz*dz;if(d<nd&&da[k*16+15]>253&&Math.abs(pa[r+1]-e[2])<1){nd=d;nb=k}}C.set(i,cast[i],zoo.length*3+1,nb<0?4:0);pa.set([e[1],e[2],e[3],e[4],e[6],e[7],e[8],e[9]],p);da[q]=s>>8;da[q+1]=s&255;da[q+2]=Math.max(0,Math.min(255,Math.round(o.d*8+127)));da[q+15]=255;if(nb>=0)for(let k=8;k<16;k++)da[q+k]=da[nb*16+k];zoo.push(i)}base.set(pa.subarray((n+FREE)*8),(n+FREE)*8);C.ready();U.uPos.value.needsUpdate=U.uDat.value.needsUpdate=true;again=true},
  // An hour change may thin the crowd, but it must never put a
  // customer who left in a taxi back beside their former partner.
  hour(h){
   const S=STAY[h]
   H.k.forEach((k,j)=>{
    if(j>6)return
    const[a,m]=H.r[j]
    for(let i=a;i<a+m;i++){
     if(off[i]===2)continue
     const x=Math.sin((i+1)*37.3)*9173.13,u=x-Math.floor(x)
     off[i]=S&&u>(S[da[i*16+3]>>3]??.6)?1:0
    }
   })
   if(street){
    const family=street.family
    // A taxi can take an adult away between two changes of hour.
    // Never respawn just the child on their own at the next change.
    if(family)for(let i=0;i<family.length;i++)
     if(family[i]>=0&&off[family[i]]&&da[i*16+3]>>3===6&&!off[i])off[i]=1
    conversations(street,street.land)
    life.plan(h)
   }
   again=true
  },
  /** 颱風天街上沒有人 */calm(on){if(!!on!==away){away=!!on;again=true;}},/** who is close enough to be seen; asked again after every two metres */
  update(cam,force,k=1,hide=null){
   const p=cam.position
   cam.getWorldDirection(dir)
   const proj=cam.isPerspectiveCamera?cam.projectionMatrix.elements:null
   const bounded=proj&&proj[0]>0&&proj[5]>0&&Math.abs(proj[8])+Math.abs(proj[9])<.001
   // Reuse the selection while the camera stays within the margin
   // used below. Account for roll and a widening field of view too.
   const reuse=bounded?bounds&&Math.abs(lastQ.dot(cam.quaternion))>.99875&&
    proj[0]>=px0*.99&&proj[5]>=py0*.99:!bounds&&dir.dot(ld)>.995
   if(!force&&!again&&reuse&&p.distanceToSquared(last)<(hide?.8:4)){
    life?.tick(U.uTime.value)
    return
   }
   bounds=!!bounded
   if(bounds){
    clip.setFromProjectionMatrix(view.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
    lastQ.copy(cam.quaternion);px0=proj[0];py0=proj[5]
   }
   again=false;last.copy(p);ld.copy(dir)
   this.st.near=this.st.far=0
   const px=p.x,py=p.y,pz=p.z,ux=dir.x,uz=dir.z,kk=k*k
   if(C){C.begin();life.near.length=0}
   stand_.length=0
   for(const c of D){
    const cr=c.cr,[A,B,M,alt,mid]=c.L||NO,S=c.S,hi=c.hi
    const wd=Math.max(.5,c.k.sh?Math.hypot(c.k.sh[0],c.k.sh[1]):1)
    A.n=B.n=0
    if(M)M.n=0
    if(alt)alt.n=mid.n=0
    if(S)S.n=0
    if(away&&OUT(c)){up(A);up(B);if(M)up(M);if(alt){up(alt);up(mid)}if(S)up(S);continue}
    const cars=this.still&&CARK[c.k.n]
    for(let i=c.a,e=c.a+c.m;i<e;i++){
     if(off[i])continue
     const j=i*8,x=pa[j]-px,y=pa[j+1]-py,z=pa[j+2]-pz,r=pa[j+4],q=x*x+y*y+z*z
     if(cr&&q<(r+29)**2)life.visit(i)
     if(q>c.f2||x*ux+z*uz<-5-r)continue
     if(hide&&q>200&&hide.spot(pa[j],pa[j+1]+hi,pa[j+2],wd+r))continue
     // Live and parked traffic use both main and mirror cameras.
     if(cars&&q<14400){
      stand_.push(cars_[i]||(cars_[i]=this.car(i,cars)))
      continue
     }
     if(bounds&&!c.k.sea&&q>25){
      volume.center.set(pa[j],pa[j+1],pa[j+2])
      volume.radius=c.radius*Math.max(1,pa[j+7])+Math.max(0,r)+2.25+.11*Math.sqrt(q)
      if(!clip.intersectsSphere(volume)){
       // A shadow reaching in from the side stays on the pavement.
       if(cr)C.shade(i,cast[i],q)
       continue
      }
     }
     if(cr)C.put(i,cast[i],q,kk)
     else{
      const variant=alt&&(i&1)
      const group=q<c.n2*kk?(variant?alt:A):M&&q>=c.mid2*kk?M:variant?mid:B
      group.ar[group.n++]=i
     }
     if(S&&q<5600)S.ar[S.n++]=i
    }
    up(A);up(B);if(M)up(M);if(alt){up(alt);up(mid)}if(S)up(S)
    this.st.near+=A.n+(alt?.n||0);this.st.far+=B.n+(M?.n||0)+(mid?.n||0)
   }
   if(!away)for(const i of zoo){
    const j=i*8,x=pa[j]-px,z=pa[j+2]-pz,q=x*x+z*z
    if(q<4900&&x*ux+z*uz>-5-pa[j+4])C.put(i,cast[i],q*1.6,kk)
   }
   if(C){C.end();life.tick(U.uTime.value,true)}
  },C,cast,get away_(){return away},n0:n,still:null,stand:stand_,
  /** for errands.js: somebody who stands about within r metres of a place, not one who works there */
  idle(x,z,r){if(!C)return-1;let k=-1,m=r*r;for(const c of D){if(!c.cr||H.k.indexOf(c.k)>3)continue;for(let i=c.a,e=c.a+c.m;i<e;i++){if(off[i]||moved.has(i)||street.base[i*8+4]>.1||life?.plans?.[i]?.stops?.[0]||life?.plans?.[i]?.chat||away||street.family?.[i]>=0&&!off[street.family[i]])continue;const j=i*8,dx=pa[j]-x,dz=pa[j+2]-z,q=dx*dx+dz*dz;if(q>=m||!GOES[C.A[cast[i]].n]||da[i*16+3]>>3===1||da[i*16+3]>>3===8||da[i*16+3]>>3===6)continue;m=q;k=i}}return k},
  /** nobody walks through anybody. x,z: a place; r: how near; o: takes the way out. Those within a few metres are looked up twice a second */
  close(x,z,r,o){const M=this.by_||(this.by_={x:1e9,z:0,t:0,L:[]}),now=performance.now();if(Math.abs(M.x-x)+Math.abs(M.z-z)>1.6||now-M.t>500){M.x=x;M.z=z;M.t=now;M.L.length=0;for(const c of D){const w=H.k.indexOf(c.k);if(!c.cr||w>5)continue;for(let i=c.a,e=c.a+c.m;i<e;i++){if(off[i]||away)continue;const j=i*8,dx=pa[j]-x,dz=pa[j+2]-z,A=pa[j+4]+4;if(dx*dx+dz*dz<A*A)M.L.push(i)}}}
   o.x=o.z=0;let hit=false;for(const i of M.L){const j=i*8,A=pa[j+4];let px=pa[j],pz=pa[j+2];if(A>.1){const u=routePhase(pa,da,i,U.uTime?.value||0),q=lanePosition(A,da[i*16+4],u);px+=Math.sin(pa[j+3])*q;pz+=Math.cos(pa[j+3])*q}const dx=x+o.x-px,dz=z+o.z-pz,l=Math.hypot(dx,dz);if(l<r&&l>1e-4){o.x+=dx/l*(r-l);o.z+=dz/l*(r-l);hit=true}}return hit},
  /** The taxi takes over a pedestrian. Keep an active family together. */
  take(i){
   if(off[i]||street?.family?.[i]>=0&&!off[street.family[i]])return null
   leaveConversation(street,i);life?.detach(i);off[i]=2;again=true
   const j=i*8
   return{id:C.A[cast[i]].n,seed:i,k:pa[j+7],x:pa[j],y:pa[j+1],z:pa[j+2],yaw:pa[j+3]}
  },
  /** one of them, as js/traffic-view.js wants it */
  car(i,kind){const p=i*8,q=i*16,K=this.still[kind],r=((Math.sin(i*12.9898)*43758.5453)%1+1)%1,d=k=>da[q+k]/255;const hue=[0,1,2].map(k=>Math.pow(d(k),2.2)*.80);if(kind==='sedan'&&r<.14){kind='taxi';K&&(hue[0]=.62,hue[1]=.29,hue[2]=.002)}else if(kind==='van'&&r<.40){kind='truck';hue[0]=.014;hue[1]=.070;hue[2]=.25}const Q=this.still[kind],psi=-pa[p+3]/* a car lies along its frame, people and scooters look out of theirs */;return{parked:1,kind,K:Q,x:pa[p]+Math.cos(psi)*Q.x0*0,y:pa[p+1],z:pa[p+2],psi,pit:0,rol:0,gr:0,flags:0,paint:hue,hurt:0,dents:[],lamp:15,spin:r*6,steer:(r-.5)*.5,fade:1,v:0,no:1000+(r*8999|0),L4:[d(8),d(9),d(10),d(11)],lr:d(12)**2*2.2,lg:d(13)**2*2.2,lb:d(14)**2*2.2,sky:.35+.65*d(10),sun:0}},
  /** somebody the game itself moves: a rider, one waiting at the crossing. j: his place among the free ones; o: who, where, which way, leaning, his spot on the road */
  free(j,o,person){
   const i=n+j,p=i*8,q=i*16
   life?.live(i,o,person)
   // Slots are sorted by range. Two riders of the same build can
   // overtake each other or leave and re-enter on different frames.
   if(o.id!==undefined&&(freeSlots[j]!==o||cast[i]!==C.by[o.id])){
    freeSlots[j]=o;cast[i]=C.by[o.id]
    da[q+5]=((o.seed??j)*157+37)&255;da[q+7]=0
    C.set(i,cast[i],o.seed??j,o.step?3:o.look?2:1);C.ready()
   }
   pa[p]=o.x;pa[p+1]=o.y;pa[p+2]=o.z;pa[p+3]=o.yaw
   // A rider never uses the pedestrian's path fields. Reset them on a
   // slot change so a zebra crossing never picks up the last bike's data.
   da[q+4]=o.foot==null?0:Math.round(Math.min(1,Math.abs(o.speed||0)/21)*255)
   da[q+6]=o.foot==null?0:Math.round((o.load||0)*255)
   // Positive distance is reserved for walks. Negative marks a seated
   // rider and encodes a continuous 0..1 stop in the same float.
   /* somebody who sits down into a car: how far, and how he bends forward; roll is then how far the shins reach out */pa[p+4]=o.foot!=null?-1-o.foot:o.c>.002||o.lean>.002?-(Math.floor((o.lean||0)*64)+Math.min(.985,(o.c||0)/1.3)):(o.passing||0);pa[p+5]=o.roll||0;pa[p+6]=o.pitch||0;pa[p+7]=o.foot==null?(o.k||1):o.steer;const s=Math.max(0,Math.round(o.s||0));da[q]=s>>8;da[q+1]=s&255;da[q+2]=Math.max(0,Math.min(255,Math.round((o.d||0)*8+127)));da[q+15]=255;C.more(i,cast[i],o.q??1e9)},
  dispose(){street?.arcade?.dispose();U.uPos.value.dispose();U.uDat.value.dispose();U.uActs?.value.dispose();U.uLaneY?.value.dispose();U.uTask?.value.dispose();C&&C.dispose();g.traverse(m=>{if(m.geometry)m.geometry.dispose();if(m.material)m.material.dispose();});}};return api;}
