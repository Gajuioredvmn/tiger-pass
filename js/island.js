// 整個台灣：真的地形（內政部 20 公尺網格，政府資料開放授權）、七條山路、雲、海、夜晚的燈。鏡頭可以轉、可以拉近，也可以一路往下衝到某一條路上
// 一個單位是一公里；高度畫成實際的 EX 倍，不然從天上看山是平的
import * as T from '../lib/three.module.min.js';
import {HEAD,NOISE} from './glsl.js';import {fetchBuf,parsePack} from './pack.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);},PI=Math.PI;
export const EX=2.3,ROADS=['beiyi','suhua','hehuan','tiger','alishan','moon','beiheng'];
const TINT={beiyi:'#8fa0ff',suhua:'#2fd6c8',hehuan:'#a6e2ff',tiger:'#5be08a',alishan:'#ff9ec4',moon:'#f6dc8c',beiheng:'#ff7a44'};
/** 幾點鐘的光：太陽多高、什麼顏色、天空什麼顏色。h 0–24 */
const SKY=[// 時間、太陽高度、方位（0 東 90 南 180 西）、太陽色、天光色、霧色、夜
 [0,-30,270,[.20,.26,.42],[.022,.034,.072],[.008,.013,.030],1],[4.6,-12,-20,[.20,.26,.42],[.034,.050,.104],[.022,.030,.062],1],[5.4,4,-12,[2.8,1.30,.70],[.20,.23,.40],[.36,.24,.27],.5],[6.4,14,-4,[3.8,2.45,1.45],[.33,.43,.66],[.42,.38,.41],.0],
 [9,40,30,[3.5,3.05,2.5],[.48,.66,.95],[.42,.55,.72],0],[12,58,90,[3.6,3.35,2.95],[.52,.72,1.02],[.42,.57,.76],0],[15.6,30,158,[3.7,2.85,1.95],[.44,.60,.88],[.40,.47,.58],0],[17.2,13,178,[4.1,2.10,.95],[.33,.38,.60],[.46,.32,.27],.05],[18.0,4,186,[3.0,1.02,.42],[.22,.22,.40],[.38,.20,.22],.45],[18.9,-9,196,[.24,.28,.46],[.050,.066,.140],[.045,.045,.090],1],[24,-30,270,[.20,.26,.42],[.022,.034,.072],[.008,.013,.030],1]];
export function light(h){h=((h%24)+24)%24;let i=0;while(i<SKY.length-2&&SKY[i+1][0]<=h)i++;const a=SKY[i],b=SKY[i+1],t=sm(0,1,(h-a[0])/(b[0]-a[0])),m=k=>Array.isArray(a[k])?a[k].map((v,j)=>mix(v,b[k][j],t)):mix(a[k],b[k],t);let az=a[2]+((((b[2]-a[2])%360)+540)%360-180)*t,el=m(1);const nt=m(6);/* 晚上換月亮，掛在西南邊 */if(el<-3){el=34;az=228;}const e=Math.max(2,el)*PI/180,z=az*PI/180;return{dir:[Math.cos(e)*Math.cos(z),Math.sin(e),Math.cos(e)*Math.sin(z)],sun:m(3),sky:m(4),fog:m(5),night:nt};}
const COM=`uniform vec3 uSun,uSunC,uSkyC,uFogC;uniform float uNight,uTime,uCloud,uMist;uniform sampler2D tW;uniform vec3 cameraPosition;
 const float EX=${EX.toFixed(2)},CY=9.7;
 float cumul(vec2 p){vec2 q=p*.0072+vec2(uTime*.00055,uTime*.00016);float a=texture(tW,q).r*.66+texture(tW,q*2.7+.31).r*.30+texture(tW,q*7.1+.7).r*.14;return a;}
 float puff(vec2 p){return cumul(p)+.60*(texture(tW,p*.0019+vec2(.13,.42)+uTime*.00012).g-.57)-(.80-.45*uCloud);}
 float cover(vec2 p){return smoothstep(0.,.22,puff(p));}
 vec3 haze(vec3 c,vec3 w){vec3 d=w-cameraPosition;float L=length(d);float k=1.-exp(-L*.00036*(1.+.9*exp(-max(w.y,0.)*.34)));float s=pow(clamp(dot(d/L,uSun),0.,1.),6.);float g=.5+.5*dot(normalize(d.xz+1e-4),normalize(uSun.xz+1e-4));return mix(c,mix(uSkyC*.72,uFogC,mix(g*g,1.,uNight))+uSunC*.08*s*(1.-uNight),k);}`;
export class Island{
 constructor(v){this.v=v;this.on=false;this.t=0;this.hour=17.1;this.run=0;this.ready=null;this.cam={x:4,z:6,d:330,az:.42,el:.92,f:34};this.want={...this.cam};this.k=2.2;this.sel=0;this.hot=0;this.shake=0;}
 load(){return this.ready||(this.ready=this.build());}
 async build(){const v=this.v,D='data/isle/',N=['c','n','l','r','w'].map(k=>D+k+'.webp');await v.fetchAll(N);const io=v.io(),[c,n,l,r,w,b]=await Promise.all([io.tx(N[0],1,true,null,8),io.tx(N[1],0,true,null,8),io.tx(N[2],0,true,null,4),io.tx(N[3],0,false),io.tx(N[4],0,true,T.RepeatWrapping,4),fetchBuf(D+'height.png')]);w.wrapT=T.RepeatWrapping;
  const pk=parsePack(b),I=pk.h.isle,W=this.W=I.w,H=this.H=I.h,Z=this.Z=pk.get(I.z);this.KX=I.km[0];this.KZ=I.km[1];this.road=pk.h.road;const V3=()=>({value:new T.Vector3()}),F=x=>({value:x});
  const U=this.U={uSun:V3(),uSunC:V3(),uSkyC:V3(),uFogC:V3(),uNight:F(0),uTime:F(0),uCloud:F(.42),uMist:F(.7),tW:{value:w},tC:{value:c},tN:{value:n},tL:{value:l},tR:{value:r},uKm:{value:new T.Vector2(this.KX,this.KZ)},uRd:{value:ROADS.map(k=>{const q=new T.Color(TINT[k]);return new T.Vector3(q.r,q.g,q.b);})},uSel:F(0),uHot:{value:new T.Vector2(-1,0)},uRoad:F(1)};
  this.den=new T.Scene();this.g=new T.Group();this.den.add(this.g);
  // ---- 陸地：一張大網，照遠近挑粗細 ----
  const VS=HEAD+`uniform mat4 viewMatrix,projectionMatrix;uniform vec2 uKm;in float aH;out vec2 vU;out vec3 vP;out float vZ;const float EX=${EX.toFixed(2)};void main(){int i=gl_VertexID;vec2 g=vec2(float(i%${W}),float(i/${W}))/vec2(${W-1}.,${H-1}.);vU=g;vP=vec3((g.x-.5)*uKm.x,aH>.5?aH*.001*EX:-.03,(g.y-.5)*uKm.y);vec4 q=viewMatrix*vec4(vP,1.);vZ=-q.z;gl_Position=projectionMatrix*q;}`;
  const LAND=`${COM}uniform sampler2D tC,tN,tL,tR;uniform vec2 uKm;uniform vec3 uRd[7];uniform float uSel,uRoad;uniform vec2 uHot;
   vec3 sea(vec3 al,vec3 P,vec3 V,float cs){vec2 q=P.xz;vec2 w=(texture(tW,q*.031+uTime*vec2(.0012,.0007)).bg-.5)+(texture(tW,q*.083-uTime*vec2(.0021,-.0013)).bg-.5)*.7+(texture(tW,q*.33+uTime*vec2(-.004,.003)).bg-.5)*.45;vec3 N=normalize(vec3(w.x*.16,1.,w.y*.16));float fr=.03+.97*pow(1.-max(dot(N,V),0.),5.);vec3 R=reflect(-V,N);vec3 sk=mix(uFogC*1.1+uSkyC*.25,uSkyC*.9,clamp(R.y*1.4,0.,1.));float sp=pow(max(dot(R,uSun),0.),190.)*7.+pow(max(dot(R,uSun),0.),22.)*.10;return al*(uSunC*max(uSun.y,0.)*.8*cs+uSkyC*.95)*(1.-fr)+sk*fr+uSunC*sp*cs;}
   vec3 road(vec3 c,vec2 u,float up){/* 七條路：深色的邊、亮的芯，選到的那條有光在跑 */vec3 r=texture(tR,u).rgb;float d=(1.-r.r)*5.;int id=int(texelFetch(tR,ivec2(u*vec2(textureSize(tR,0))),0).g*255./28.+.5)-1;float th=(1.-texture(tN,u).a)*4.;float px=max(fwidth(d),.02);float l2=smoothstep(.16+px,.10,th)*.55*(1.-smoothstep(120.,420.,up));c=mix(c,mix(vec3(.42,.40,.36),vec3(1.4,.72,.24),uNight),l2*(.55+.45*uNight));
    if(id<0||d>4.9)return c;vec3 k=uRd[id];float s=float(id)==uSel-1.?1.:0.,a=float(id)==uHot.x?uHot.y:0.;float w=mix(.40,.60,s)*(.62+up*.0032),core=smoothstep(w+px*1.4,w-px*.6,d),rim=smoothstep(w*1.9+px*1.4,w*1.5,d);c*=1.-.55*rim*(1.-core);vec3 lit=mix(vec3(.92,.90,.84),k*1.15,.62+.38*s)*mix(1.,1.7,uNight);float f=fract(r.b*mix(7.,11.,s)-uTime*(.10+.22*s));float run=smoothstep(.0,.10,f)*smoothstep(.62,.10,f);lit*=.80+(.55+1.6*s)*run+.8*a;c=mix(c,lit,core*uRoad);c+=k*(exp(-d*mix(1.7,.85,s))*(.10+.42*s+.30*uNight+.5*a)+.0)*uRoad;return c;}`;
  const FS=HEAD+NOISE+LAND+`in vec2 vU;in vec3 vP;in float vZ;layout(location=0) out highp vec4 oC;
   void main(){vec4 C=texture(tC,vU),n4=texture(tN,vU);vec3 V=normalize(cameraPosition-vP),L=texture(tL,vU).rga;float land=C.a;vec3 al=C.rgb;float near=1.-smoothstep(16.,90.,vZ);
    /* 貼近看的時候，補上原圖沒有的細節 */vec3 dt=texture(tW,vP.xz*.21).rgb,d2=texture(tW,vP.zx*.77+.3).rgb;float de=(dt.b*.6+d2.b*.4-.5);al*=1.+near*de*1.25*land;
    vec2 sl=(n4.rg-.5019)*3.;sl+=near*(vec2(dt.g,dt.b)-.5)*.32*land;vec3 N=normalize(vec3(-sl.x*EX,1.,-sl.y*EX));float up=length(cameraPosition-vP);
    float el=degrees(asin(clamp(uSun.y,0.,1.))),hz=mix(L.g,L.r,smoothstep(-.35,.35,uSun.x))*70.*${(EX/1.9).toFixed(2)},sh=mix(smoothstep(-3.,6.,el-hz),1.,smoothstep(46.,60.,el));
    vec2 cp=vP.xz+uSun.xz/max(uSun.y,.16)*(CY-vP.y);float cs=1.-.60*cover(cp)*(1.-.55*uNight);
    float sky=mix(1.,n4.b,.92);vec3 c;
    if(land>.5){float nl=max(dot(N,uSun),0.),hv=max(uSun.y,.0);vec3 H=normalize(uSun+V);c=al*(uSunC*nl*sh*cs*1.12+uSkyC*sky*(.62+.38*N.y)*1.15+uSunC*uSkyC*.10*(1.-sky)*hv);c+=uSunC*pow(max(dot(N,H),0.),24.)*.012*sh*cs;}
    else c=sea(al*2.1,vP,V,cs);
    /* 夜裡的燈 */float tw=.72+.28*sin(uTime*2.2+h21(floor(vU*900.))*60.);float li=L.b*L.b*land;c+=mix(vec3(1.7,.78,.26),vec3(1.5,1.25,.95),h21(floor(vU*620.)))*li*uNight*(.50*tw+.14);c+=vec3(1.2,.55,.18)*textureLod(tL,vU,3.5).a*uNight*.10;
    c=road(c,vU,up);
    /* 雲海：填在山谷裡，山尖露出來 */float mt=smoothstep(.965,.86,textureLod(tN,vU,5.).b),y=vP.y/EX;float nb=cumul(vP.xz*2.3+40.);float dens=smoothstep(.46,.72,texture(tW,vP.xz*.0053+vec2(.6,.2)+uTime*.0002).g+uMist*.24-.10);float fg=mt*dens*uMist*smoothstep(1.36,.86,y+(nb-.42)*1.5)*smoothstep(.05,.38,y);float ls=max(0.,cumul(vP.xz*2.3+40.)-cumul(vP.xz*2.3+40.+uSun.xz*5.));vec3 fc=uSunC*(.20+.34*max(uSun.y,.12))*(.75-ls*2.4)*cs+uSkyC*.92;c=mix(c,fc,clamp(fg,0.,.94));
    c=haze(c,vP);oC=vec4(c,-1./max(vZ,.05));}`;
  const mk=(vs,fs,o={})=>new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,vertexShader:vs,fragmentShader:fs,...o});this.mat=mk(VS,FS);
  const h=new T.BufferAttribute(Float32Array.from(Z),1),ball=new T.Sphere(new T.Vector3(),1e4);this.ch=[];const CX=45,CZ=40;
  for(let z0=0;z0<H-1;z0+=CZ)for(let x0=0;x0<W-1;x0+=CX){const x1=Math.min(W-1,x0+CX),z1=Math.min(H-1,z0+CZ),lod=[[],[]];let mx=0;for(const[s,o]of[[1,lod[0]],[5,lod[1]]])for(let z=z0;z<z1;z+=s)for(let x=x0;x<x1;x+=s){const X=Math.min(x1,x+s),Y=Math.min(z1,z+s);let any=0;for(let q=z;q<=Y&&!any;q++)for(let p=x;p<=X;p++)if(Z[q*W+p]>0){any=1;break;}if(!any)continue;const a=z*W+x,b2=z*W+X,c2=Y*W+x,d=Y*W+X;if((x/s+z/s)&1)o.push(a,c2,b2,b2,c2,d);else o.push(a,c2,d,a,d,b2);}
   if(!lod[0].length)continue;for(let q=z0;q<=z1;q++)for(let p=x0;p<=x1;p++)mx=Math.max(mx,Z[q*W+p]);const P=lod.map(ix=>{const g=new T.BufferGeometry();g.setAttribute('aH',h);g.setIndex(new T.BufferAttribute(new Uint32Array(ix),1));g.boundingSphere=ball;const m=new T.Mesh(g,this.mat);m.frustumCulled=false;m.matrixAutoUpdate=false;this.g.add(m);return m;});const cx=((x0+x1)/2/(W-1)-.5)*this.KX,cz=((z0+z1)/2/(H-1)-.5)*this.KZ;this.ch.push({P,s:new T.Sphere(new T.Vector3(cx,mx*.0005*EX,cz),Math.hypot((x1-x0)/(W-1)*this.KX,(z1-z0)/(H-1)*this.KZ)/2+mx*.0005*EX)});}
  // ---- 海：圖外面一直延伸到天邊 ----
  const q=new T.BufferGeometry();q.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,1,-1,-1,1,1,1]),2));q.setIndex([0,2,1,1,2,3]);q.boundingSphere=ball;
  // 海圖交給 ClampToEdgeWrapping 收邊。預先夾住兩軸會讓遠海角落的取樣梯度全為零。
  const sea=new T.Mesh(q,mk(HEAD+`uniform mat4 viewMatrix,projectionMatrix;in vec2 position;out vec3 vP;out float vZ;void main(){vP=vec3(position.x*2600.,0.,position.y*2600.);vec4 q=viewMatrix*vec4(vP,1.);vZ=-q.z;gl_Position=projectionMatrix*q;}`,
   HEAD+NOISE+LAND+`in vec3 vP;in float vZ;layout(location=0) out highp vec4 oC;void main(){vec2 u=vP.xz/uKm+.5;vec3 V=normalize(cameraPosition-vP);float e=smoothstep(.0,.13,min(min(u.x,1.-u.x),min(u.y,1.-u.y)));vec3 far=mix(vec3(.018,.095,.160),vec3(.007,.026,.060),smoothstep(.10,.95,u.x+(u.y-.5)*.12));vec4 C=texture(tC,u);vec3 al=mix(far,C.rgb,e);vec2 cp=vP.xz+uSun.xz/max(uSun.y,.16)*CY;float cs=1.-.55*cover(cp)*(1.-.55*uNight);vec3 c=sea(al*2.1,vP,V,cs);c+=vec3(1.2,.55,.18)*textureLod(tL,clamp(u,.0,1.),4.).a*uNight*.08*e;
    /* 夜裡海上的漁火 */vec2 g=floor(vP.xz/9.),f=fract(vP.xz/9.)-.5;float hs=h21(g+3.7);vec2 o=(vec2(h21(g+1.3),h21(g+8.1))-.5)*.7;float r=length(f-o)*9.;if(hs>.86&&C.a<.5)c+=vec3(1.5,1.3,.9)*uNight*(exp(-r*r*5.)*2.2+exp(-r*1.6)*.10);
    if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.)c=road(c,u,length(cameraPosition-vP));c=haze(c,vP);oC=vec4(c,-1./max(vZ,.05));}`));sea.frustumCulled=false;sea.renderOrder=1;this.g.add(sea);
  // ---- 天空 ----
  const sky=new T.Mesh(q,mk(HEAD+`uniform mat4 projectionMatrix,viewMatrix;in vec2 position;out vec3 vD;void main(){vec4 a=vec4(position,1.,1.);vec3 v=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.);vD=transpose(mat3(viewMatrix))*v;gl_Position=vec4(position,.99999,1.);}`,HEAD+NOISE+COM+`in vec3 vD;layout(location=0) out highp vec4 oC;void main(){vec3 d=normalize(vD);float h=max(d.y,0.);float s=max(dot(d,uSun),0.);vec3 c=mix(uFogC,uSkyC*.62,1.-exp(-h*4.5));c+=uSunC*(pow(s,1400.)*9.*(1.-uNight*.4)+pow(s,18.)*.09);float st=h21(floor(d.xz/(abs(d.y)+.25)*190.));c+=vec3(1.)*step(.9972,st)*uNight*.7*smoothstep(.02,.25,h);oC=vec4(c,-1./9000.);}`,{depthWrite:false}));sky.frustumCulled=false;sky.renderOrder=0;this.g.add(sky);
  // ---- 雲：疊四層，上面那層最稀，看起來就有厚度 ----
  this.cloud=[];for(let i=0;i<4;i++){const m=new T.Mesh(q,new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:{...U,uI:{value:i}},transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,side:T.DoubleSide,vertexShader:HEAD+`uniform mat4 viewMatrix,projectionMatrix;uniform float uI;in vec2 position;out vec3 vP;out float vZ;void main(){vP=vec3(position.x*900.,${(9.7).toFixed(1)}+uI*.62,position.y*900.);vec4 q=viewMatrix*vec4(vP,1.);vZ=-q.z;gl_Position=projectionMatrix*q;}`,
    fragmentShader:HEAD+NOISE+COM+`uniform float uI;in vec3 vP;in float vZ;layout(location=0) out highp vec4 oC;void main(){vec2 p=vP.xz-uSun.xz*uI*.3;float a=puff(p)-uI*.055;if(a<=0.)discard;float d=smoothstep(0.,.20,a);float a2=puff(p+uSun.xz*4.)-uI*.055;float sh=clamp((a2-a)*2.6,-.45,.55);vec3 c=uSunC*(.30+.30*max(uSun.y,.1))*(.78-sh+uI*.085)+uSkyC*(.80+.10*uI);c=haze(c,vP);float up=abs(cameraPosition.y-vP.y);d*=smoothstep(.0,7.,up)*.62*(1.-smoothstep(420.,900.,length(vP.xz)));oC=vec4(c*d,d);}`}));m.frustumCulled=false;m.renderOrder=10+i;this.g.add(m);this.cloud.push(m);}
  this.fr=new T.Frustum();this.m4=new T.Matrix4();return this;}
 // ---- 地上的位置 ----
 /** 地面多高（公里，已經乘過倍數） */
 ground(x,z){const u=cl((x/this.KX+.5)*(this.W-1),0,this.W-1.001),w=cl((z/this.KZ+.5)*(this.H-1),0,this.H-1.001),i=u|0,j=w|0,a=u-i,b=w-j,Z=this.Z,W=this.W,k=j*W+i;return((Z[k]*(1-a)+Z[k+1]*a)*(1-b)+(Z[k+W]*(1-a)+Z[k+W+1]*a)*b)*.001*EX;}
 /** 某一條路上的一點。t：從頭到尾 0–1 */
 at(road,t,o={}){const P=this.road[road],n=P.length-1,q=cl(t,0,1)*n,i=Math.min(n-1,q|0),f=q-i,a=P[i],b=P[i+1];o.x=(mix(a[0],b[0],f)-.5)*this.KX;o.z=(mix(a[1],b[1],f)-.5)*this.KZ;o.y=Math.max(this.ground(o.x,o.z),.02);o.a=Math.atan2((b[1]-a[1])*this.KZ,(b[0]-a[0])*this.KX);return o;}
 /** 世界座標落在畫面上哪裡（0–1）。山擋住就是 null */
 spot(p,lift=0,o={}){const v=this.v.sv.set(p.x,p.y+lift,p.z,1).applyMatrix4(this.v.cam.matrixWorldInverse).applyMatrix4(this.v.cam.projectionMatrix);if(v.w<=.05)return null;o.x=.5+.5*v.x/v.w;o.y=.5-.5*v.y/v.w;o.w=v.w;return o;}
 // ---- 鏡頭 ----
 /** 看哪裡：x z 中心、d 多遠、az 從哪個方向（0 從南邊往北看）、el 多高的角度。k 越大越快；snap 直接跳過去 */
 look(o,k=2.2,snap=false){Object.assign(this.want,o);this.k=k;if(snap){Object.assign(this.cam,this.want);this.v.cut=true;}}
 whole(snap,wide){this.look({x:-6,z:4,d:wide?300:262,az:.36,el:1.02,f:36},1.8,snap);}
 to(road,t=.5,d=62,snap){const p=this.at(road,t,{});this.look({x:p.x,z:p.z,d,az:this.want.az,el:.74,f:34},2.4,snap);}
 enter(){const v=this.v,P=v.post.U;this.on=true;P.sat.value=1.16;P.con.value=1.12;P.lift.value.set(.001,.0015,.003);P.tint.value.set(1.0,1,1.0);P.bl.value=.07;v.cut=true;}
 leave(){if(!this.on)return;this.on=false;const v=this.v;v.tod(v.todN,v.cast);v._cl=null;v.cut=true;}
 step(dt){this.t+=dt;if(this.run)this.hour=(this.hour+dt*this.run)%24;const C=this.cam,W=this.want,k=1-Math.exp(-dt*this.k);for(const n of['x','z','d','el','f'])C[n]+=(W[n]-C[n])*k;C.az+=((((W.az-C.az)%(2*PI))+3*PI)%(2*PI)-PI)*k;this.hot=Math.max(0,this.hot-dt*1.6);}
 draw(dt){const v=this.v,post=v.post,P=post.U,cam=v.cam,U=this.U;this.step(dt);const L=light(this.hour),C=this.cam;U.uSun.value.fromArray(L.dir);U.uSunC.value.fromArray(L.sun);U.uSkyC.value.fromArray(L.sky);U.uFogC.value.fromArray(L.fog);U.uNight.value=L.night;U.uTime.value=this.t;U.uSel.value=this.sel;U.uHot.value.y=this.hot;
  const t=this.t,ce=Math.cos(C.el),se=Math.sin(C.el),gy=this.ground(C.x,C.z)*.8,q={x:C.x,y:gy,z:C.z},d=C.d,p={x:C.x+Math.sin(C.az)*ce*d+d*.004*Math.sin(t*.21),y:gy+se*d+d*.003*Math.sin(t*.17+1),z:C.z+Math.cos(C.az)*ce*d};if(this.shake){const s=this.shake*d*.002;p.x+=s*Math.sin(t*61);p.y+=s*Math.sin(t*73);}
  const asp=v.cw/v.ch;v.r.info.reset();v.time+=dt;v.sh.uTime.value=v.time;cam.near=Math.max(.05,d*.02);cam.far=6000;cam.updateProjectionMatrix();v.look(p,q,C.f*(asp<1.9?1+.16*(1.9-asp):1),0);this.g.updateMatrixWorld(true);const PV=v._pv||(v._pv=new T.Matrix4());PV.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);this.fr.setFromProjectionMatrix(PV);
  for(const c of this.ch){const vis=this.fr.intersectsSphere(c.s),far=c.s.center.distanceTo(cam.position)-c.s.radius>95;c.P[0].visible=vis&&!far;c.P[1].visible=vis&&far;}
  v.r.setRenderTarget(post.rt);v.r.setClearColor(0,1/9000);v.r.clear(true,true,false);v.r.render(this.den,cam);if(v.cut){v.pPV.copy(PV);v.cut=false;}P.iPV.value.copy(PV).invert();P.pPV.value.copy(v.pPV);P.cam.value.copy(cam.position);cam.getWorldDirection(P.camF.value);
  P.mb.value=this.mb||0;P.sunS.value.z=0;P.inside.value=0;P.dof.value.set(.00042*(d/262>1?1:.4+.6*d/262),d,0,1);P.lb.value=this.lb||0;P.flash.value=0;P.fade.value=this.fade??1;P.ink.value=0;P.ca.value=.0007;P.weather.value.set(0,0,0,0);P.motor.value.set(0,0,0,0);P.surge.value.set(0,0,9,0);P.brine.value.set(0,0);P.sprayHit.value.set(0,0,9);P.plume.value=P.roadWet.value=P.exposure.value=P.lightning.value=0;if(P.ttl)P.ttl.value.y=0;P.tm.value=(v.time*60)%997;P.expo.value=1.15+.50*L.night;post.render(null);v.pPV.copy(PV);cam.near=.12;cam.far=9000;cam.updateProjectionMatrix();}
}
