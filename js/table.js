// 撞球桌：警察宿舍樓下那張沒人要的檯子。桌面上用粉筆畫著山路，六顆球是六個人；底下在塌，桌子中間越陷越深，球自己往中間滾
import * as T from '../lib/three.module.min.js';
import {VCOM,FCOM,NOISE} from './glsl.js';import {MAPS} from './maps.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);},PI=Math.PI,mix=(a,b,t)=>a+(b-a)*t;
const X=1.12,Z=.56,R=.050;// 檯面一半長、一半寬、球的半徑（球畫大一點，看得到臉）
/** 每一章洞有多深、多大、破了沒 */
export const SINK=[[.012,.30,0],[.030,.36,0],[.055,.42,0],[.090,.48,0],[.135,.54,.02],[.19,.60,.055],[.26,.68,.10],[.36,.80,.17]];
/** 桌上有誰：號碼、顏色、臉、一開始在哪裡、第幾章才出現 */
export const BALLS=[
 {id:0,c:'#f6f1e2',p:[-.80,.02],on:0},
 {id:1,c:'#f0b21a',who:'ming',p:[.86,-.40],on:0},{id:2,c:'#1c4aa6',who:'fen',p:[-.42,.44],on:0},{id:3,c:'#d22c1a',who:'xue',p:[.94,.24],on:0},
 {id:4,c:'#63308c',who:'lu',p:[-.36,-.45],on:0},{id:5,c:'#e8731a',who:'shu',p:[.40,.46],on:0},{id:6,c:'#14794a',who:'chen',p:[.26,-.47],on:0},
 {id:7,c:'#7d1a22',who:'kun',p:[-.94,-.42],on:3},{id:8,c:'#0c0c0f',who:'hu',p:[-.98,.42],on:5}];
/** 粉筆畫的山路：放在檯面哪裡（中心 x z、大小、轉幾度） */
const ROADS={tiger:[.03,.01,.30,20],beiyi:[.66,-.27,.36,-14],hehuan:[.13,-.36,.27,86],suhua:[.80,.17,.40,64],beiheng:[.36,.25,.32,8],alishan:[-.33,.27,.36,-30],moon:[-.62,-.24,.40,12]};
export const NAME={tiger:'虎口山道',beiyi:'北宜',hehuan:'合歡山',suhua:'舊蘇花',beiheng:'北橫',alishan:'阿里山',moon:'月世界'};
const LIGHT=[[-.62,.80,.02],[0,.80,-.02],[.62,.80,.02]];
const COM=`uniform vec3 uL[3];uniform vec4 uB[9];uniform vec4 uW;uniform vec4 uHole;uniform float uOn;
// 檯面往下陷多少；uW：中心、深度、範圍
float well(vec2 p){float r=length(p-uW.xy);float q=r/uW.w;float a=atan(p.y-uW.y,p.x-uW.x);float k=1.+.10*sin(a*3.+1.)+.07*sin(a*5.+2.6);return -uW.z*exp(-q*q*2.5*k)*(1.+.10*sin(a*7.)*smoothstep(.1,.6,q));}
`;
const FX=COM+`
float ballSh(vec3 P,vec3 L,float D){float s=1.;for(int i=0;i<9;i++){if(uB[i].w<=0.)continue;vec3 c=uB[i].xyz-P;float t=dot(c,L);if(t<=.004||t>D)continue;float d=length(c-L*t);float w=.10*t+.004;s*=smoothstep(uB[i].w-w*.5,uB[i].w+w,d);}return s;}
float ballAO(vec3 P,vec3 N){float a=1.;for(int i=0;i<9;i++){if(uB[i].w<=0.)continue;vec3 c=uB[i].xyz-P;float d2=dot(c,c),r=uB[i].w;a*=1.-sat(dot(N,c)/sqrt(d2)*.9+.1)*min(1.,r*r/d2);}return a;}
// 三盞吊燈：燈罩把光收成一圈，出了圈就暗下來
vec3 lamps(vec3 P,vec3 N,vec3 V,vec3 al,float ro,float f0){vec3 c=vec3(0.);for(int i=0;i<3;i++){vec3 L=uL[i]-P;float d2=dot(L,L),D=sqrt(d2);L/=D;float cone=smoothstep(.42,.86,L.y);float k=cone/(d2+.10)*ballSh(P,L,D);c+=vec3(1.,.80,.54)*2.15*uOn*k*lit(L,N,V,al,ro,f0);}return c;}
vec3 amb(vec3 P,vec3 N){return mix(vec3(.030,.021,.016),vec3(.050,.044,.040),N.y*.5+.5)*(.35+.65*uOn);}
`;
export class Table{
 constructor(v){this.v=v;this.on=false;this.t=0;this.ch=0;this.k=0;this.sink=SINK[0].slice();this.cam={p:{x:0,y:1,z:1.6},q:{x:0,y:0,z:0},fov:38};this.want=null;}
 async load(){return this.ready||(this.ready=this.build());}
 async build(){const v=this.v,sh=v.sh,mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d')];};const F=document.fonts;if(F&&F.load)await Promise.race([Promise.all(['40px Dela','40px Kai','40px Num'].map(f=>F.load(f,'虎口山道北宜合歡蘇花橫阿里月世界0123456789撞球'))).catch(()=>{}),new Promise(r=>setTimeout(r,2500))]);
  const U=this.U={...sh,uL:{value:LIGHT.map(a=>new T.Vector3(...a))},uB:{value:BALLS.map(()=>new T.Vector4(0,0,0,0))},uW:{value:new T.Vector4(.03,.01,.01,.3)},uHole:{value:new T.Vector4()},uOn:{value:1},uMap:{value:null},uWall:{value:null},uAt:{value:null}};
  const tex=(c,srgb=1)=>{const t=new T.CanvasTexture(c);t.flipY=false;t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=8;return t;};
  // ---- 粉筆地圖 ----
  const[mc,mx]=mk(2048,1024);this.mc=mc;this.mx=mx;U.uMap.value=this.mt=tex(mc,0);
  // ---- 球的貼紙：每顆一塊 512×256，中間是臉、背面是號碼 ----
  const[ac,ax]=mk(1536,768);this.ac=ac;this.ax=ax;U.uAt.value=this.at=tex(ac);await this.dressBalls();
  const[wc,wx]=mk(1024,512);this.wall(wx);U.uWall.value=tex(wc);
  const mat=(vs,fs,o={})=>new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,side:T.DoubleSide,vertexShader:VCOM+NOISE+COM.replace('uniform vec4 uHole;uniform float uOn;','')+vs,fragmentShader:FCOM+FX+fs,...o});const g=this.g=new T.Group();const add=(geo,m,o=0)=>{const q=new T.Mesh(geo,m);q.frustumCulled=false;q.renderOrder=o;g.add(q);return q;};
  // ---- 檯布 ----
  const pl=new T.PlaneGeometry(2*X+.10,2*Z+.10,150,76);pl.rotateX(-PI/2);
  this.cloth=add(pl,mat(`in vec3 position;out vec2 vP;out vec3 vN;void main(){vec3 p=position;p.y=well(p.xz);float e=.006;vN=normalize(vec3(well(p.xz-vec2(e,0.))-well(p.xz+vec2(e,0.)),2.*e,well(p.xz-vec2(0.,e))-well(p.xz+vec2(0.,e))));vP=p.xz;place(p);}`,
   `uniform sampler2D uMap;in vec2 vP;in vec3 vN;void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);vec2 q=vP-uW.xy;float r=length(q),a=atan(q.y,q.x);
    float rag=uHole.x*(1.+.34*vns(vec2(a*2.2+9.,3.))+.30*vns(vec2(a*7.,1.))-.18+.10*vns(vec2(a*23.,7.)));if(r<rag)discard;
    /* 毛料：順著一個方向的短毛，被踩平、被燙過的地方亮一點 */float f1=vns(vP*vec2(420.,900.)),f2=vns(vP*vec2(150.,260.)+4.),f3=vns(vP*9.),f4=vns(vP*vec2(3.1,2.3)+2.);vec3 al=mix(vec3(.012,.088,.062),vec3(.022,.128,.090),f3*.5+f4*.5)*(.72+.34*f1*(1.-smoothstep(.6,2.,vZ))+.22*f2);N=normalize(N+vec3(f1-.5,0.,f2-.5)*.16);
    /* 陷下去的地方布被扯緊，一道一道往中間的皺摺 */float st=smoothstep(uW.w*1.25,uW.w*.25,r)*smoothstep(.02,.10,uW.z);float cr=abs(sin(a*17.+sin(a*5.)*2.+r*6.));al*=1.-st*.34*smoothstep(.55,1.,cr);N=normalize(N+vec3(-sin(a),0.,cos(a))*cos(a*17.+sin(a*5.)*2.+r*6.)*st*.26);
    /* 粉筆 */vec4 m=texture(uMap,vec2(vP.x/(2.*1.12)+.5,vP.y/(2.*.56)+.5));float ch=m.r*(.45+.75*smoothstep(.25,.75,f2*.6+f1*.5)),re=m.g*(.5+.7*smoothstep(.25,.75,f2*.6+f1*.5));al=mix(al,vec3(.60,.60,.56),sat(ch)*.86);al=mix(al,vec3(.62,.055,.030),sat(re)*.92);
    /* 破口邊緣露出木板的纖維 */float ed=smoothstep(rag+.030,rag,r)*step(.0001,uHole.x);al=mix(al,vec3(.20,.15,.09)*(.6+.8*f1),ed*.8);
    float ao=ballAO(vW,N)*mix(1.,.40,smoothstep(0.,.30,-vW.y));vec2 e=vec2(1.12,.56)-abs(vP);ao*=.55+.45*smoothstep(0.,.10,min(e.x,e.y));
    vec3 c=al*amb(vW,N)*ao+lamps(vW,N,V,al,.92,.03)*mix(1.,ao,.55);c+=al*pow(1.-sat(dot(N,V)),4.)*.10*uOn;oC=vec4(min(c,vec3(60.)),1./vZ);}`));
  // ---- 洞裡面：斷掉的木板、土、看不到底 ----
  const pit=new T.CylinderGeometry(1,.45,1.5,56,14,true);pit.translate(0,-.75,0);this.pit=add(pit,mat(`in vec3 position;out vec3 vO;uniform vec4 uHole;void main(){vO=position;vec3 p=position;float n=vns(vec2(atan(p.z,p.x)*3.,p.y*9.));p.xz=uW.xy+p.xz*(uHole.x*1.18+.012)*(.86+.5*n*smoothstep(0.,-.12,p.y));p.y-=uW.z*.80;place(p);}`,`in vec3 vO;void main(){vec3 V=normalize(cameraPosition-vW),N=normalize(cross(dFdx(vW),dFdy(vW)));if(dot(N,V)<0.)N=-N;float n=vns(vec2(atan(vO.z,vO.x)*9.,vO.y*26.))*.6+vns(vW.xz*60.+vW.y*40.)*.4;vec3 al=mix(vec3(.10,.066,.040),vec3(.040,.032,.028),smoothstep(-.06,-.30,vO.y))*(.5+n);float k=exp(vO.y*6.5);vec3 c=al*(amb(vW,N)*k*2.+lamps(vW,N,V,al,.95,.02)/max(al,vec3(.01))*k*1.2);oC=vec4(c,1./vZ);}`));
  // ---- 木框、庫邊 ----
  const box=[],B=(x0,x1,y0,y1,z0,z1,m)=>box.push([x0,x1,y0,y1,z0,z1,m]);const c=.075,W=.135,o=.052,jx=.075;
  for(const s of[-1,1]){B(-X+jx,-jx,-.03,.040,s*Z,s*(Z+o),1);B(jx,X-jx,-.03,.040,s*Z,s*(Z+o),1);B(s*X,s*(X+o),-.03,.040,-Z+jx,Z-jx,1);B(-X-o-W,X+o+W,-.20,.046,s*(Z+o),s*(Z+o+W),0);B(s*(X+o),s*(X+o+W),-.20,.0458,-Z-o,Z+o,0);}
  const P=[],N=[],K=[],I=[];for(const[x0,x1,y0,y1,z0,z1,m]of box){const a=[Math.min(x0,x1),y0,Math.min(z0,z1)],b=[Math.max(x0,x1),y1,Math.max(z0,z1)];const V=(i,j,k)=>[i?b[0]:a[0],j?b[1]:a[1],k?b[2]:a[2]];for(const[n,f]of[[[0,1,0],[[0,1,0],[0,1,1],[1,1,1],[1,1,0]]],[[0,0,1],[[0,0,1],[1,0,1],[1,1,1],[0,1,1]]],[[0,0,-1],[[0,0,0],[0,1,0],[1,1,0],[1,0,0]]],[[1,0,0],[[1,0,0],[1,1,0],[1,1,1],[1,0,1]]],[[-1,0,0],[[0,0,0],[0,0,1],[0,1,1],[0,1,0]]]]){const o=P.length/3;for(const q of f){const p=V(...q);if(m===1){/* 庫邊的橡皮往裡斜 */if(q[1]===0){const cx=(a[0]+b[0])/2,cz=(a[2]+b[2])/2;if(Math.abs(cz)>Z)p[2]+=Math.sign(cz)*(Math.abs(p[2])<Math.abs(cz)?.018:0);else p[0]+=Math.sign(cx)*(Math.abs(p[0])<Math.abs(cx)?.018:0);}}P.push(...p);N.push(...n);K.push(m);}I.push(o,o+1,o+2,o,o+2,o+3);}}
  const bg=new T.BufferGeometry();bg.setAttribute('position',new T.BufferAttribute(new Float32Array(P),3));bg.setAttribute('aN',new T.BufferAttribute(new Float32Array(N),3));bg.setAttribute('aK',new T.BufferAttribute(new Float32Array(K),1));bg.setIndex(I);
  this.frame=add(bg,mat(`in vec3 position,aN;in float aK;out vec3 vN;out float vK;void main(){vN=aN;vK=aK;place(position);}`,`in vec3 vN;in float vK;void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);vec3 al;float ro=.32,f0=.045;
    if(vK>.5){float f1=vns(vW.xz*vec2(420.,900.)+vW.y*300.);al=vec3(.016,.105,.074)*(.75+.4*f1);ro=.92;}
    else{bool lx=abs(vW.z)>.612;vec2 u=lx?vW.xz:vW.zx;u.y+=vW.y;float g=vns(vec2(u.x*2.4,u.y*46.)),g2=vns(vec2(u.x*11.,u.y*210.)),k=vns(vec2(u.x*1.1,u.y*7.));al=mix(vec3(.070,.024,.010),vec3(.165,.066,.026),g*.6+k*.5)*(.72+.5*g2);
     /* 顆星：庫邊上的珍珠點 */if(N.y>.9){vec2 d=lx?vec2(abs(fract((vW.x+1.12)/.28)-.5)-.5,abs(vW.z)-.68):vec2(abs(fract((vW.z+.56)/.28)-.5)-.5,abs(vW.x)-1.24);d.x*=.28;float s=length(d);if(s<.0085&&(lx?abs(vW.x)<1.08:abs(vW.z)<.52)){al=vec3(.62,.60,.54);ro=.2;}
      /* 放過菸、放過杯子的印子 */float w=abs(length(vW.xz-vec2(-.73,.70))-.035);al*=1.-.4*smoothstep(.004,.0,w);}
     float wear=smoothstep(.55,.9,vns(vW.xz*7.+3.)*.7+g2*.35);al=mix(al,vec3(.24,.15,.085),wear*.35);ro=mix(.26,.6,wear);}
    float ao=ballAO(vW,N);vec3 c=al*amb(vW,N)*ao+lamps(vW,N,V,al,ro,f0);vec3 Rr=reflect(-V,N);c+=vec3(.05,.038,.030)*pow(1.-sat(dot(N,V)),5.)*(1.-ro)*uOn;oC=vec4(min(c,vec3(60.)),1./vZ);}`));
  // ---- 六個袋口 ----
  const pk=new T.CircleGeometry(.066,36);pk.rotateX(-PI/2);const pr=new T.TorusGeometry(.067,.010,10,40);pr.rotateX(PI/2);const pm=mat(`in vec3 position;out vec2 vQ;void main(){vQ=position.xz;place((modelMatrix*vec4(position,1.)).xyz);}`,`in vec2 vQ;void main(){float r=length(vQ)/.066;oC=vec4(vec3(.004,.0035,.003)*(1.+2.*r*r),1./vZ);}`),rm=mat(`in vec3 position,normal;out vec3 vN;void main(){vN=normal;place((modelMatrix*vec4(position,1.)).xyz);}`,`in vec3 vN;void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW),al=vec3(.030,.024,.020);vec3 c=al*amb(vW,N)+lamps(vW,N,V,al,.42,.05);oC=vec4(c,1./vZ);}`);
  for(const[x,z]of[[-X-.018,-Z-.018],[0,-Z-.040],[X+.018,-Z-.018],[-X-.018,Z+.018],[0,Z+.040],[X+.018,Z+.018]]){const a=add(pk,pm,1);a.position.set(x,.0475,z);const b=add(pr,rm,1);b.position.set(x,.047,z);}
  // ---- 球 ----
  const sg=new T.SphereGeometry(1,56,40);this.balls=BALLS.map((b,i)=>{const m=mat(`in vec3 position;in vec2 uv;out vec3 vN,vO;void main(){vec3 q=mat3(modelMatrix)*position;vN=normalize(q);vO=position;place((modelMatrix*vec4(position,1.)).xyz);}`,`uniform sampler2D uAt;uniform float uId;uniform float uGlow;in vec3 vN,vO;
    // 桌燈在球上的倒影：三個燈罩口，亮的圓片
    vec3 shine(vec3 P,vec3 R){vec3 c=vec3(0.);for(int i=0;i<3;i++){float t=(uL[i].y-.03-P.y)/max(R.y,.001);if(R.y<=0.)continue;vec2 q=P.xz+R.xz*t-uL[i].xz;float r=length(q)/.13;c+=vec3(1.,.84,.62)*(smoothstep(1.04,.92,r)*(2.2+7.*exp(-r*r*9.)));}c+=vec3(.05,.040,.034)*smoothstep(-.2,.9,R.y);c+=vec3(.010,.050,.036)*smoothstep(.15,-.6,R.y);return c*uOn;}
    void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);vec3 o=normalize(vO);float u=.5-atan(o.z,o.x)/(2.*PI),w=acos(clamp(o.y,-1.,1.))/PI;vec2 cell=vec2(mod(uId,3.),floor(uId/3.));vec2 t=(cell+vec2(clamp(fract(u),.004,.996),clamp(w,.01,.99)))/3.;vec2 dx=dFdx(o.xz)*0.;vec3 al=textureLod(uAt,t,clamp(log2(vZ*1.9),0.,3.)).rgb;
     float ao=.42+.58*smoothstep(-.9,.5,N.y);vec3 c=al*amb(vW,N)*ao*1.3+al*vec3(.012,.085,.058)*sat(-N.y*.7+.25)*uOn*1.1;for(int i=0;i<3;i++){vec3 L=uL[i]-vW;float d2=dot(L,L),D=sqrt(d2);L/=D;float s=1.;for(int j=0;j<9;j++){if(j==int(uId+.5)||uB[j].w<=0.)continue;vec3 q=uB[j].xyz-vW;float tt=dot(q,L);if(tt<0.||tt>D)continue;s*=smoothstep(uB[j].w*.8,uB[j].w*1.25,length(q-L*tt));}c+=vec3(1.,.80,.54)*2.15*uOn*smoothstep(.42,.86,L.y)/(d2+.10)*s*al/PI*pow(sat(dot(N,L)*.85+.15),1.2);}
     float F=.035+.965*pow(1.-sat(dot(N,V)),5.);c=c*(1.-F)+shine(vW,reflect(-V,N))*F*2.;c+=al*uGlow*.55;oC=vec4(min(c,vec3(60.)),1./vZ);}`);m.uniforms={...U,uId:{value:i},uGlow:{value:0}};const q=add(sg,m,2);q.scale.setScalar(R);return{m:q,u:m.uniforms,x:b.p[0],z:b.p[1],v:0,q:new T.Quaternion(),y:0,...b};});
  // ---- 燈罩、燈泡、燈下的煙 ----
  const cn=new T.CylinderGeometry(.036,.155,.115,40,1,true),bu=new T.SphereGeometry(.034,20,14);const cm=mat(`in vec3 position,normal;out vec3 vN;out vec3 vO;void main(){vN=normal;vO=position;place((modelMatrix*vec4(position,1.)).xyz);}`,`in vec3 vN;in vec3 vO;void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);bool ins=dot(N,V)<0.;vec3 al=vec3(.012,.060,.040);vec3 c;if(ins)c=vec3(1.,.80,.52)*(.9+1.6*smoothstep(-.05,.05,vO.y))*uOn;else c=al*.10+vec3(.05,.045,.04)*pow(1.-abs(dot(N,V)),4.)+vec3(.9,.62,.30)*uOn*smoothstep(-.050,-.0575,vO.y);oC=vec4(c,1./vZ);}`),bm=mat(`in vec3 position;void main(){place((modelMatrix*vec4(position,1.)).xyz);}`,`void main(){oC=vec4(vec3(26.,19.,11.)*uOn,1./vZ);}`);
  for(const L of LIGHT){const a=add(cn,cm);a.position.set(L[0],L[1]+.055,L[2]);const b=add(bu,bm);b.position.set(L[0],L[1]+.03,L[2]);const w=add(new T.CylinderGeometry(.004,.004,1.4,6),rm);w.position.set(L[0],L[1]+.80,L[2]);}
  const hz=new T.CylinderGeometry(.13,.66,.80,44,1,true),hm=mat(`in vec3 position,normal;out vec3 vN;out vec3 vO;void main(){vN=normal;vO=position;place((modelMatrix*vec4(position,1.)).xyz);}`,`in vec3 vN;in vec3 vO;void main(){vec3 V=normalize(cameraPosition-vW);float f=pow(abs(dot(normalize(vN),V)),1.7),y=max(vO.y/.80+.5,0.);float n=vns(vec2(atan(vO.z,vO.x)*1.6+uTime*.05,vO.y*3.-uTime*.10))*.6+vns(vec2(atan(vO.z,vO.x)*4.,vO.y*9.-uTime*.17))*.4;float k=f*(.10+.90*pow(y,1.6))*(.45+.75*n)*smoothstep(0.,.10,y);oC=vec4(vec3(1.,.80,.55)*k*.085*uOn,0.);}`,{transparent:true,depthWrite:false,blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor});for(const L of LIGHT){const a=add(hz,hm,30);a.position.set(L[0],L[1]-.40,L[2]);}
  // ---- 房間：後面的牆（海報、霓虹、窗外的雨）、地板 ----
  const wl=new T.PlaneGeometry(9,4.5);const wa=add(wl,mat(`in vec3 position;in vec2 uv;out vec2 vU;void main(){vU=uv;place((modelMatrix*vec4(position,1.)).xyz);}`,`uniform sampler2D uWall;in vec2 vU;void main(){vec3 c=textureLod(uWall,vec2(vU.x,1.-vU.y),1.4).rgb;c*=c*2.6+.12;c+=vec3(.040,.026,.017)*smoothstep(.0,.55,1.-abs(vU.x-.5)*1.3)*uOn;oC=vec4(c*(.62+.38*uOn),1./vZ);}`));wa.position.set(.55,.86,-2.5);
  const fl=new T.PlaneGeometry(9,7);fl.rotateX(-PI/2);const fo=add(fl,mat(`in vec3 position;void main(){place((modelMatrix*vec4(position,1.)).xyz);}`,`void main(){vec2 u=vW.xz/.30,f=abs(fract(u)-.5);float ln=smoothstep(.47,.49,max(f.x,f.y));float h=h21(floor(u));vec3 al=mix(vec3(.050,.042,.036),vec3(.082,.066,.050),h)*(1.-.6*ln)*(.7+.5*vns(vW.xz*4.));float s=smoothstep(1.35,.55,abs(vW.x)*.72)*smoothstep(1.1,.35,abs(vW.z));vec3 N=vec3(0.,1.,0.),V=normalize(cameraPosition-vW);vec3 c=al*.05+al*vec3(1.,.8,.55)*.09*uOn/(1.+dot(vW.xz,vW.xz)*.5)*(1.-.92*s);c+=vec3(.5,.06,.05)*.010*smoothstep(1.5,3.,-vW.z);oC=vec4(c,1./vZ);}`));fo.position.y=-.82;
  const leg=mat(`in vec3 position,normal;out vec3 vN;void main(){vN=normal;place((modelMatrix*vec4(position,1.)).xyz);}`,`in vec3 vN;void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW),al=vec3(.045,.018,.009);oC=vec4(al*.14+al*pow(1.-sat(dot(N,V)),3.)*.3,1./vZ);}`);for(const[x,z]of[[-.98,-.5],[.98,-.5],[-.98,.5],[.98,.5]]){const a=add(new T.CylinderGeometry(.075,.055,.62,18),leg);a.position.set(x,-.50,z);}
  this.den=new T.Scene();this.den.matrixWorldAutoUpdate=false;this.den.children=[g];this.chalk(0,[]);this.lay(0,true);return this;}
 /** 球的貼紙 */
 async dressBalls(){const x=this.ax,W=512,H=256,img=u=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=u;});const I=await Promise.all(BALLS.map(b=>b.who?img(`tex/cast/${b.who}_i.webp`):null));
  BALLS.forEach((b,i)=>{const ox=(i%3)*W,oy=Math.floor(i/3)*H;x.save();x.beginPath();x.rect(ox,oy,W,H);x.clip();x.fillStyle=b.c;x.fillRect(ox,oy,W,H);if(b.id){
    // 正面：臉（貼圖攤平，靠赤道的地方左右不變形）
    const cx=ox+W*.5,cy=oy+H*.5,r=H*.315;x.fillStyle='#fbf8ef';x.beginPath();x.arc(cx,cy,r,0,7);x.fill();if(I[i]){x.save();x.beginPath();x.arc(cx,cy,r*.985,0,7);x.clip();x.drawImage(I[i],cx-r*1.02,cy-r*1.04,r*2.04,r*2.04);x.restore();}x.lineWidth=H*.016;x.strokeStyle='#14151a';x.beginPath();x.arc(cx,cy,r,0,7);x.stroke();
    // 背面和兩側：號碼
    for(const u of[0,1]){const nx=ox+W*u,n=H*.17;x.fillStyle='#fbf8ef';x.beginPath();x.arc(nx,cy,n,0,7);x.fill();x.fillStyle='#14151a';x.font=`${n*1.45}px Num`;x.textAlign='center';x.textBaseline='middle';x.fillText(b.id,nx,cy+n*.08);}
    for(const u of[.25,.75]){const nx=ox+W*u,n=H*.13;x.fillStyle='#fbf8ef';x.beginPath();x.arc(nx,cy,n,0,7);x.fill();x.fillStyle='#14151a';x.font=`${n*1.45}px Num`;x.textAlign='center';x.textBaseline='middle';x.fillText(b.id,nx,cy+n*.08);}}
   else{/* 母球：一個小小的紅點，看得出在轉 */x.fillStyle='#c6241a';for(const u of[.25,.75]){x.beginPath();x.arc(ox+W*u,oy+H*.5,7,0,7);x.fill();}}x.restore();});this.at.needsUpdate=true;}
 /** 後面的牆 */
 wall(x){const W=1024,H=512,g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'#0e0b0a');g.addColorStop(.6,'#1c1512');g.addColorStop(1,'#120e0c');x.fillStyle=g;x.fillRect(0,0,W,H);let s=5;const r=()=>(s=(s*16807)%2147483647)/2147483647;for(let i=0;i<900;i++){x.fillStyle=`rgba(${r()<.5?'255,220,180':'0,0,0'},${.012+.02*r()})`;x.fillRect(r()*W,r()*H,2+r()*60,1+r()*4);}
  x.translate(0,128);
  // 窗：外面在下雨，一盞路燈
  x.fillStyle='#0a1420';x.fillRect(700,96,190,196);const q=x.createRadialGradient(840,150,4,840,150,120);q.addColorStop(0,'#ffd9a0');q.addColorStop(.12,'#b98a4d');q.addColorStop(.5,'#23303c');q.addColorStop(1,'#0a141f');x.fillStyle=q;x.fillRect(700,96,190,196);x.strokeStyle='rgba(180,210,230,.28)';for(let i=0;i<60;i++){const a=700+r()*190,b=96+r()*180;x.beginPath();x.moveTo(a,b);x.lineTo(a-2,b+10+r()*20);x.stroke();}x.strokeStyle='#2a1d14';x.lineWidth=9;x.strokeRect(700,96,190,196);x.beginPath();x.moveTo(795,96);x.lineTo(795,292);x.moveTo(700,190);x.lineTo(890,190);x.stroke();
  // 霓虹
  x.save();x.translate(440,214);x.rotate(-.04);x.font='74px Dela';x.textAlign='center';x.textBaseline='middle';for(const[b,c,w]of[[34,'#ff2a1a',7],[14,'#ff5a3a',4],[4,'#ffb8a0',2]]){x.shadowColor='#ff2a10';x.shadowBlur=b;x.strokeStyle=c;x.lineWidth=w;x.strokeText('撞球',0,0);}x.restore();
  // 海報、球桿架
  for(const[a,b,w,h,c]of[[90,120,92,128,'#6a5236'],[206,150,70,96,'#3f535e'],[214,264,60,74,'#5b3a2a'],[610,170,66,92,'#6b3426']]){x.fillStyle=c;x.fillRect(a,b,w,h);x.fillStyle='rgba(255,235,200,.35)';x.fillRect(a+8,b+10,w-16,h*.46);x.fillStyle='rgba(0,0,0,.35)';for(let k=0;k<4;k++)x.fillRect(a+10,b+h*.64+k*8,w-22-(k*9)%20,4);}
  x.fillStyle='#1f130b';x.fillRect(926,130,80,14);x.fillRect(926,330,80,14);for(let i=0;i<6;i++){x.strokeStyle=['#8a5a2c','#a06a34','#6d4522'][i%3];x.lineWidth=4;x.beginPath();x.moveTo(936+i*12,100);x.lineTo(934+i*12,360);x.stroke();}}
 /** 粉筆：每條路一條白線；斷掉的打紅叉。cut：斷了的路 */
 chalk(ch,cut,hot){const x=this.mx,W=2048,H=1024;x.setTransform(1,0,0,1,0,0);x.fillStyle='#000';x.fillRect(0,0,W,H);x.globalCompositeOperation='lighter';x.lineCap=x.lineJoin='round';let s=11;const r=()=>(s=(s*16807)%2147483647)/2147483647-.5;
  for(const id in ROADS){const[cx,cz,sz,an]=ROADS[id],M=MAPS[id];if(!M)continue;const P=M.p,a=an*PI/180,c=Math.cos(a),n=Math.sin(a);let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;const Q=P.map(p=>[p[0]*c-p[1]*n,p[0]*n+p[1]*c]);for(const q of Q){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);}const k=sz/Math.max(x1-x0,(z1-z0)),f=W/(2*X),pt=q=>[((q[0]-(x0+x1)/2)*k+cx+X)*f,((q[1]-(z0+z1)/2)*k+cz+Z)*f];const dead=cut.includes(id),on=hot===id;
   for(let rep=0;rep<(on?4:3);rep++){x.strokeStyle=`rgba(${dead?'70':on?'235':'165'},0,0,.42)`;x.lineWidth=(on?9:5.5)*(.7+.3*rep);x.beginPath();Q.forEach((q,i)=>{const p=pt(q),j=on?2.2:1.8;i?x.lineTo(p[0]+r()*j,p[1]+r()*j):x.moveTo(p[0],p[1]);});x.stroke();}
   const e=pt(Q[Math.floor(Q.length*.5)]),t=NAME[id];x.fillStyle=`rgba(${dead?'90':'225'},0,0,.95)`;x.font=`${on?64:50}px Kai`;x.textAlign='center';x.textBaseline='middle';const mz=pt([0,z1])[1];x.fillText(t,(cx+X)*f,cl(mz+40,40,H-34));
   if(dead){x.strokeStyle='rgba(0,235,0,.9)';for(let rep=0;rep<2;rep++){x.lineWidth=13-3*rep;const u=58;x.beginPath();x.moveTo(e[0]-u+r()*8,e[1]-u*.8+r()*8);x.lineTo(e[0]+u+r()*8,e[1]+u*.8+r()*8);x.moveTo(e[0]+u*.92+r()*8,e[1]-u*.86+r()*8);x.lineTo(e[0]-u*.95+r()*8,e[1]+u*.84+r()*8);x.stroke();}}
   if(on){x.strokeStyle='rgba(0,235,0,.85)';x.lineWidth=8;x.beginPath();for(let i=0;i<=40;i++){const a=i/40*6.7-.4,rr=1+.03*Math.sin(a*3);x[i?'lineTo':'moveTo']((cx+X)*f+Math.cos(a)*(sz*f*.62)*rr,(cz+Z)*f+Math.sin(a)*(sz*f*.42)*rr);}x.stroke();}}
  x.globalCompositeOperation='source-over';this.mt.needsUpdate=true;}
 h(x,z){const W=this.U.uW.value,dx=x-W.x,dz=z-W.y,r=Math.hypot(dx,dz),q=r/W.w,a=Math.atan2(dz,dx),k=1+.10*Math.sin(a*3+1)+.07*Math.sin(a*5+2.6);return -W.z*Math.exp(-q*q*2.5*k)*(1+.10*Math.sin(a*7)*sm(.1,.6,q));}
 /** 第 ch 章開始時，第 i 顆球在哪裡：一章比一章靠近 */
 seat(i,ch){const b=BALLS[i];if(!b.id){return[-.80+.02*ch,.02];}const f=[1,.95,.86,.75,.62,.47,.31,.16][ch]??1,cx=.03,cz=.01,a=(ch*.10)*(i%2?1:-1),dx=b.p[0]-cx,dz=b.p[1]-cz,c=Math.cos(a),s=Math.sin(a),n=b.on&&b.on>ch;/* 還沒出場的停在袋口外 */if(n)return null;let g=f;if(b.id>6)g=Math.max(f,.30);return[cl(cx+(dx*c-dz*s)*g,-X+R+.02,X-R-.02),cl(cz+(dx*s+dz*c)*g,-Z+R+.02,Z-R-.02)];}
 /** 直接擺成第 ch 章的樣子 */
 lay(ch,face){this.ch=ch;const S=SINK[ch]||SINK[0];this.sink=S.slice();this.U.uW.value.set(.03,.01,S[0],S[1]);this.U.uHole.value.x=S[2];this.balls.forEach((b,i)=>{const p=this.seat(i,ch);b.on_=!!p;b.m.visible=b.on_;if(p){b.x=p[0];b.z=p[1];if(face)this.turn(b,i);}});this.put();}
 /** 臉朝著鏡頭 */
 turn(b,i,to){const c=to||{x:-.05,y:.95,z:1.70},x=new T.Vector3(c.x-b.x,c.y,c.z-b.z).normalize(),y=new T.Vector3(.10*Math.sin(i*3.7),1,0).addScaledVector(x,-x.y).normalize(),z=new T.Vector3().crossVectors(x,y).normalize();y.crossVectors(z,x);b.q.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));}
 /** 兩顆球不能疊在一起：靠太近就彼此推開。回傳有沒有碰到 */
 part(n=3){let hit=0;const D=2*R+.003,L=this.balls.filter(b=>b.on_);for(let k=0;k<n;k++)for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){const a=L[i],b=L[j];let dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);if(d>=D)continue;if(d<1e-5){dx=.01;dz=.004*(i+1);d=Math.hypot(dx,dz);}const m=(D-d)/2/d;if(k===0&&D-d>.0006)hit=1;this.rollTo(a,a.x-dx*m,a.z-dz*m);this.rollTo(b,b.x+dx*m,b.z+dz*m);}return hit;}
 put(){const hit=this.part(this.f||this.rl?3:14);if(hit&&(this.f||this.rl)&&!(this.t<(this.ck||0))){this.ck=this.t+.16;this.say&&this.say('click');}const B=this.U.uB.value;this.balls.forEach((b,i)=>{{const e=.012,gx=(this.h(b.x+e,b.z)-this.h(b.x-e,b.z))/(2*e),gz=(this.h(b.x,b.z+e)-this.h(b.x,b.z-e))/(2*e);b.y=this.h(b.x,b.z)+R*Math.sqrt(1+gx*gx+gz*gz);}b.m.position.set(b.x,b.y,b.z);b.m.quaternion.copy(b.q);B[i].set(b.x,b.y,b.z,b.m.visible?R:0);});}
 /** 塌一次：從第 ch 章到 ch+1。桌子先一震，中間往下陷，球慢慢滾過來 */
 fall(ch,done){this.lay(ch,true);this.f={t:0,a:SINK[ch],b:SINK[Math.min(SINK.length-1,ch+1)],from:this.balls.map((b,i)=>b.on_?[b.x,b.z]:null),to:this.balls.map((b,i)=>this.seat(i,ch+1)),ch,done,hit:0};}
 step(dt){this.t+=dt;const F=this.f,U=this.U;if(F){F.t+=dt;const t=F.t,k=t<.35?0:1-Math.exp(-(t-.35)*3.0)*Math.cos((t-.35)*7.5);for(let i=0;i<3;i++)this.sink[i]=mix(F.a[i],F.b[i],cl(k,0,1.25));U.uW.value.z=Math.max(.004,this.sink[0]);U.uW.value.w=this.sink[1];U.uHole.value.x=Math.max(0,this.sink[2]);this.jolt=t>.33&&t<1.2?Math.exp(-(t-.33)*6)*.010:0;if(t>.33&&!F.hit){F.hit=1;this.say&&this.say('crack',F.ch);}
   let live=0;this.balls.forEach((b,i)=>{const a=F.from[i],q=F.to[i];if(!q)return;if(!a){/* 新來的從旁邊滾進來 */if(t<1.2)return;if(!b.on_){b.on_=b.m.visible=true;b.x=BALLS[i].p[0]*1.0;b.z=BALLS[i].p[1]*1.0;this.turn(b,i);F.from[i]=[b.x,b.z];}}const A=F.from[i],T0=.55+.13*((i*5)%7)*.5,D=2.1+.25*((i*3)%5),u=cl((t-T0)/D,0,1),e=u<1?1-Math.pow(1-u,2.4):1;if(u<1)live=1;const nx=mix(A[0],q[0],e)+Math.sin(e*PI)*.018*(i%2?1:-1),nz=mix(A[1],q[1],e)+Math.sin(e*PI)*.018*(i%3?1:-1);this.rollTo(b,nx,nz);});this.put();if(!live&&t>3.4){const d=F.done;this.f=null;this.ch=F.ch+1;d&&d();}}
  this.balls.forEach((b,i)=>{const w=this.lit===i?.55+.25*Math.sin(this.t*4):0;b.u.uGlow.value+=(w-b.u.uGlow.value)*Math.min(1,dt*8);});}
 rollTo(b,x,z){const dx=x-b.x,dz=z-b.z,d=Math.hypot(dx,dz);if(d>1e-6){b.q.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(dz/d,0,-dx/d),d/R));}b.x=x;b.z=z;}
 /** 滾一顆球給你看：從手邊放下去，自己滾到中間 */
 drop(i,x,z,done){const b=this.balls[i];b.on_=b.m.visible=true;b.x=x;b.z=z;this.rl={b,vx:0,vz:0,t:0,done};}
 roll(dt){const q=this.rl;if(!q)return;const b=q.b,cx=.03,cz=.01,n=Math.max(1,Math.ceil(dt/.012)),h=dt/n;q.t+=dt;
  /* 整塊地都往中間斜：一開始幾乎沒動，然後越來越快，到了凹下去的地方來回晃兩下才停 */for(let i=0;i<n;i++){const dx=cx-b.x,dz=cz-b.z,r=Math.hypot(dx,dz)||1e-6,a=.30*sm(0,.9,q.t)*Math.min(1,r/.07),k=.10+2.1*sm(.20,.03,r);q.vx+=(dx/r*a-q.vx*k)*h;q.vz+=(dz/r*a-q.vz*k)*h;this.rollTo(b,b.x+q.vx*h,b.z+q.vz*h);}
  this.put();if(q.t>2&&Math.hypot(q.vx,q.vz)<.010&&Math.hypot(cx-b.x,cz-b.z)<.05||q.t>9){const d=q.done;this.rl=null;d&&d();}}
 // ---- 進出、鏡頭 ----
 enter(){const v=this.v,sh=v.sh;this.on=true;const P=v.post.U;this.keep={};sh.uFog.value.set(0,1e6,0,0);sh.uNight.value=.9;sh.uLayC.value.w=0;sh.uSea.value.set(-999,1,0,0);sh.uRain.value=0;P.sat.value=1.06;P.con.value=1.05;P.lift.value.set(.003,.0025,.002);P.tint.value.set(1.02,1,.97);P.bl.value=.10;P.expo.value=1.25;v.cut=true;this.cut=true;}
 leave(){if(!this.on)return;this.on=false;const v=this.v;v.tod(v.todN,v.cast);v._cl=null;v.cut=true;}
 /** name：看整張桌子 all、低角度 low、只看洞 hole、某一顆球 ball（i） */
 view(name,i,snap){const b=this.balls[i||0];this.want=name==='low'?{p:{x:-.95,y:.30,z:.92},q:{x:.10,y:-.02,z:-.05},fov:40}:name==='hole'?{p:{x:.10,y:.62,z:.86},q:{x:.03,y:-.06,z:0},fov:34}:name==='ball'?{p:{x:b.x*.94+.02,y:b.y+.17,z:b.z+.50},q:{x:b.x+.06,y:b.y-.01,z:b.z},fov:30}:name==='top'?{p:{x:.0,y:2.05,z:.42},q:{x:.0,y:0,z:.02},fov:36}:{p:{x:-.12,y:.90,z:1.72},q:{x:-.02,y:.055,z:-.10},fov:40};if(snap){this.cam=JSON.parse(JSON.stringify(this.want));this.cut=true;}}
 draw(dt){const v=this.v,sh=v.sh,post=v.post,U=post.U,cam=v.cam;this.step(dt);this.roll(dt);const W=this.want,C=this.cam;if(W){const k=1-Math.exp(-dt*2.6);for(const n of['p','q'])for(const a of['x','y','z'])C[n][a]+=(W[n][a]-C[n][a])*k;C.fov+=(W.fov-C.fov)*k;}const t=this.t,j=this.jolt||0,p={x:C.p.x+.020*Math.sin(t*.23)+j*Math.sin(t*61),y:C.p.y+.010*Math.sin(t*.31+1)+j*Math.sin(t*73),z:C.p.z+.014*Math.sin(t*.19+2)};
  this.U.uOn.value=1-.05*Math.max(0,Math.sin(t*2.1)*Math.sin(t*7.7)-.75)*4-(j>.001?.45*Math.max(0,Math.sin(t*47))*Math.min(1,j*120):0);v.r.info.reset();v.time+=dt;sh.uTime.value=v.time;const asp=v.cw/v.ch,fv=C.fov*(asp<1.9?1+.18*(1.9-asp):1);v.look(p,C.q,fv,0);this.g.updateMatrixWorld(true);
  this.v.r.setRenderTarget(post.rt);v.r.setClearColor(0,1/300);v.r.clear(true,true,false);v.r.render(this.den,cam);const PV=v._pv||(v._pv=new T.Matrix4());PV.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);if(v.cut||this.cut){v.pPV.copy(PV);v.cut=false;this.cut=false;}U.iPV.value.copy(PV).invert();U.pPV.value.copy(v.pPV);U.cam.value.copy(cam.position);cam.getWorldDirection(U.camF.value);const f=Math.hypot(p.x-C.q.x,p.y-C.q.y,p.z-C.q.z);
  U.mb.value=0;U.sunS.value.z=0;U.inside.value=0;U.dof.value.set(.0016,f,0,1);U.lb.value=0;U.flash.value=0;U.fade.value=1;U.ink.value=0;U.ca.value=.0012;U.weather.value.set(0,0,0,0);U.motor.value.set(0,0,0,0);U.surge.value.set(0,0,9,0);U.brine.value.set(0,0);U.sprayHit.value.set(0,0,9);U.plume.value=U.roadWet.value=U.exposure.value=U.lightning.value=0;if(U.ttl)U.ttl.value.y=0;U.tm.value=(v.time*60)%997;U.expo.value=1.25;post.render(null);v.pPV.copy(PV);}
}
