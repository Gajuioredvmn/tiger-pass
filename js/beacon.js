// 放在車頂上的警示燈：磁鐵座、燈罩、捲線，兩道光繞著轉，一紅一藍，照到山壁、護欄、別人的車上
import * as T from '../lib/three.module.min.js';
import {VCOM,FCOM} from './glsl.js';
const PI=Math.PI,cl=(v,a,b)=>v<a?a:v>b?b:v;
/** 車頂放燈的位置（車身座標：x 往前，z 往右）。左駕，所以從左邊窗戶伸手放上去 */
export const SEATED={tsubame:[-.10,-.30],kitsune:[-.14,-.30],okami:[-.16,-.32],shihu:[-.12,-.32],mikado:[-.16,-.28],rusa:[-.10,-.33]};
const SPIN=2*PI*1.35;// 一秒轉一圈多
function lathe(P,n=20){const v=[],N=[],ix=[];for(let i=0;i<P.length;i++)for(let j=0;j<=n;j++){const a=j/n*2*PI,[r,y]=P[i],p=P[Math.max(0,i-1)],q=P[Math.min(P.length-1,i+1)],dx=q[0]-p[0],dy=q[1]-p[1],l=Math.hypot(dx,dy)||1;v.push(r*Math.cos(a),y,r*Math.sin(a));N.push(dy/l*Math.cos(a),-dx/l,dy/l*Math.sin(a));}for(let i=0;i<P.length-1;i++)for(let j=0;j<n;j++){const a=i*(n+1)+j,b=a+n+1;ix.push(a,b,a+1,a+1,b,b+1);}return[v,N,ix];}
function cable(C,r=.0042){const v=[],N=[],ix=[],m=6;for(let i=0;i<C.length;i++){const a=C[Math.max(0,i-1)],b=C[Math.min(C.length-1,i+1)],d=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize(),u=new T.Vector3(0,1,0).cross(d).normalize(),w=d.clone().cross(u);for(let j=0;j<=m;j++){const q=j/m*2*PI,x=Math.cos(q),y=Math.sin(q);const n=[u.x*x+w.x*y,u.y*x+w.y*y,u.z*x+w.z*y];v.push(C[i][0]+n[0]*r,C[i][1]+n[1]*r,C[i][2]+n[2]*r);N.push(...n);}}for(let i=0;i<C.length-1;i++)for(let j=0;j<m;j++){const a=i*(m+1)+j,b=a+m+1;ix.push(a,b,a+1,a+1,b,b+1);}return[v,N,ix];}
export class Beacon{
 constructor(sh){this.sh=sh;this.on=0;this.k=0;this.a=0;const U=this.U={...sh,uDir:{value:new T.Vector2(1,0)},uK:{value:0},uScl:{value:1}};this.g=new T.Group();this.g.visible=false;
  const V=[],N=[],K=[],I=[];const put=([v,n,ix],k)=>{const o=V.length/3;V.push(...v);N.push(...n);for(let i=0;i<v.length/3;i++)K.push(k);for(const q of ix)I.push(q+o);};
  put(lathe([[0,0],[.068,0],[.070,.012],[.060,.026],[.052,.028]]),0);put(lathe([[.052,.028],[.054,.030],[.0535,.074],[.046,.096],[.030,.110],[0,.115]]),1);
  // 捲線一路垂到駕駛座的窗縫
  const C=[];for(let i=0;i<=74;i++){const u=i/74,a=u*2*PI*15,r=.0085*Math.min(1,u*9,(1-u)*9);C.push([-.060-.03*u+Math.cos(a)*r,.010+.010*Math.sin(u*PI)-.105*u*u*u+Math.sin(a)*r*.8,-.03-.285*u]);}put(cable(C),2);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(V),3));g.setAttribute('aN',new T.BufferAttribute(new Float32Array(N),3));g.setAttribute('aK',new T.BufferAttribute(new Float32Array(K),1));g.setIndex(I);g.boundingSphere=new T.Sphere(new T.Vector3(),.6);
  const m=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,side:T.DoubleSide,vertexShader:VCOM+`in vec3 position,aN;in float aK;out vec3 vN,vO;out float vK;void main(){vec4 w=modelMatrix*vec4(position,1.);vN=normalize(mat3(modelMatrix)*aN);vO=position;vK=aK;place(w.xyz);}`,
   fragmentShader:FCOM+`uniform vec2 uDir;uniform float uK;in vec3 vN,vO;in float vK;void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);if(dot(N,V)<0.)N=-N;vec3 c;float nv=sat(dot(N,V));
    if(vK<.5||vK>1.5){vec3 a=vec3(.018);c=a*shI(N)+uSunCol*(a/PI+.04*pow(sat(dot(N,normalize(uSunDir+V))),40.))*sat(dot(N,uSunDir));c+=vec3(.05,.055,.06)*pow(1.-nv,4.);}
    else{/* moulded lens: ribs, and behind them the mirror that goes round */float an=atan(vO.z,vO.x),rib=.72+.28*cos(an*28.);vec2 v=normalize(V.xz+1e-4);float r=pow(sat(dot(v,uDir)),7.),b=pow(sat(-dot(v,uDir)),7.);vec3 body=mix(vec3(.30,.012,.010),vec3(.012,.03,.30),smoothstep(-.012,.012,vO.x*uDir.x+vO.z*uDir.y)*0.+smoothstep(-.004,.004,vO.z));
     c=body*(shI(N)*.55+uSunCol*sat(dot(N,uSunDir))*.16)+vec3(.5)*pow(sat(dot(N,normalize(uSunDir+V))),160.)*uSunCol*.25+vec3(.06)*pow(1.-nv,4.)*shI(reflect(-V,N));
     float h=smoothstep(.030,.052,vO.y)*smoothstep(.108,.080,vO.y);c+=uK*(vec3(9.,.34,.20)*(r*3.+.16*rib)*h*rib+vec3(.5,1.6,11.)*(b*3.+.12*rib)*h*rib);c+=uK*vec3(1.)*(pow(r,3.)+pow(b,3.))*9.*h;}
    c=fogC(c,vW);oC=vec4(min(max(c,0.),vec3(60.)),-1./vZ);}`});
  const M=this.m=new T.Mesh(g,m);M.frustumCulled=false;M.renderOrder=2;this.g.add(M);
  // 對著鏡頭那一瞬間刺眼的光
  const q=new T.BufferGeometry();q.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,-1,1,0,1,1,0]),3));q.setIndex([0,1,2,1,3,2]);q.boundingSphere=new T.Sphere(new T.Vector3(),3);
  const f=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:U,transparent:true,depthWrite:false,blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,vertexShader:VCOM+`in vec3 position;uniform vec2 uDir;out vec2 vQ;out vec2 vR;void main(){vec3 c=(modelMatrix*vec4(0.,.066,0.,1.)).xyz;vec3 V=cameraPosition-c;float d=length(V);vec2 v=normalize(V.xz+1e-4);vR=vec2(pow(sat(dot(v,uDir)),9.),pow(sat(-dot(v,uDir)),9.));vec3 X=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),Y=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);float s=(.26+.020*d)*(.55+.8*max(vR.x,vR.y));vQ=position.xy;place(c+V/d*.10+(X*position.x*1.9+Y*position.y)*s);}`,
   fragmentShader:FCOM+`uniform float uK;in vec2 vQ,vR;void main(){float r=length(vQ);float g=exp(-r*r*9.)*1.2+exp(-r*3.2)*.34*smoothstep(1.,.4,r);float s=exp(-abs(vQ.y)*46.)*smoothstep(1.,.05,abs(vQ.x))*.9;vec3 c=vec3(5.,.30,.16)*(vR.x*(g*2.6+s*1.6)+.05*g)+vec3(.35,1.1,6.4)*(vR.y*(g*2.6+s*1.6)+.05*g);c+=vec3(2.)*exp(-r*r*90.)*(vR.x+vR.y);oC=vec4(c*uK*(.30+.70*uNight),0.);}`});
  const F=this.f=new T.Mesh(q,f);F.frustumCulled=false;F.renderOrder=60;F.userData.bare=1;this.g.add(F);this.g.traverse(o=>{o.layers.enable(1);o.layers.enable(2);o.layers.enable(3);});}
 /** 吸上哪一台車 */
 mount(cv){if(this.cv===cv)return;this.g.parent&&this.g.parent.remove(this.g);this.cv=cv;if(!cv)return;const s=SEATED[cv.id]||[-.12,-.3];const S=cv.body.scale?.x||1;this.g.position.set(s[0]/S,cv.roofAt(s[0],s[1])/S,s[1]/S);this.g.scale.setScalar(1/S);cv.body.add(this.g);}
 /** on: 0 收起來，1 亮著 */
 set(on){this.on=on?1:0;}
 step(dt,seat){const sh=this.sh;this.k+=(this.on-this.k)*Math.min(1,dt*(this.on?9:5));if(!this.on&&this.k<.02)this.k=0;this.a=(this.a+dt*SPIN)%(2*PI);const c=Math.cos(this.a),s=Math.sin(this.a);this.g.visible=!!this.cv&&(this.on||this.k>0)&&this.cv.g.visible;this.f.visible=!seat;this.m.visible=!seat;this.U.uDir.value.set(c,s);this.U.uK.value=this.k;
  if(!this.g.visible){sh.uBea.value.w=0;return;}const e=this.cv.body.matrixWorld.elements,p=this.g.position,x=p.x,y=p.y+.16,z=p.z;sh.uBea.value.set(e[0]*x+e[4]*y+e[8]*z+e[12],e[1]*x+e[5]*y+e[9]*z+e[13],e[2]*x+e[6]*y+e[10]*z+e[14],this.k*(9+66*Math.pow(sh.uNight.value,1.4)));sh.uBeaD.value.set(c,s);}
 off(){this.on=0;this.k=0;this.g.visible=false;this.sh.uBea.value.w=0;}
}
