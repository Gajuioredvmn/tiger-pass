// 砂石車看得到的東西：滿路滾的石頭、黑煙、煞車冒的白煙、被撞碎的護欄、掉進海裡的水花
import * as T from '../lib/three.module.min.js';
import {VCOM,FCOM} from './glsl.js';import {local} from './cam.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v,rnd=Math.random,PI=Math.PI,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);};
const NR=34,NC=66;
/** 一顆石頭：二十面體，每個角敲歪一點 */
function stone(){const t=(1+Math.sqrt(5))/2,V=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]],F=[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1],k=[.52,.44,.56,.47,.58,.43,.50,.55,.42,.57,.46,.53];return[new Float32Array(V.flatMap((v,i)=>v.map((q,j)=>q*k[i]*[1.05,.80,.92][j]))),F];}
export class Gravel{
 constructor(hv){this.hv=hv;const v=this.v=hv.v,sh=v.sh,[p,ix]=stone(),q=this.q=new T.InstancedBufferGeometry();q.setAttribute('position',new T.BufferAttribute(p,3));q.setIndex(ix);const ia=s=>{const b=new T.InstancedBufferAttribute(new Float32Array((NR+NC)*4),4);b.setUsage(T.DynamicDrawUsage);q.setAttribute(s,b);return b;};this.A=ia('iA');this.B=ia('iB');this.S=ia('iS');q.boundingSphere=new T.Sphere(new T.Vector3(),1e5);q.instanceCount=0;
  // iA：位置、轉了多少　iB：繞著哪根軸轉、自己的號碼　iS：三個方向多大、哪一種（0 白石頭 1 水泥 2 鋼筋）
  const m=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:sh,side:T.DoubleSide,vertexShader:VCOM+`in vec3 position;in vec4 iA,iB,iS;out vec3 vP;flat out vec2 vK;
   void main(){vec3 a=normalize(iB.xyz);float c=cos(iA.w),s=sin(iA.w);vec3 p=position*iS.xyz;p=p*c+cross(a,p)*s+a*dot(a,p)*(1.-c);vP=position*iS.xyz;vK=vec2(iS.w,iB.w);place(iA.xyz+p);}`,
   fragmentShader:FCOM+`in vec3 vP;flat in vec2 vK;void main(){vec3 N=normalize(cross(dFdx(vW),dFdy(vW))),V=normalize(cameraPosition-vW);if(dot(N,V)<0.)N=-N;vec2 h=vec2(vP.x*31.+vP.y*17.,vP.z*29.-vP.y*21.)+vK.y*40.;float n=vns(h*.5),n2=vns(h*1.7);
    vec3 al=vK.x<.5?mix(vec3(.50,.495,.47),vec3(.84,.835,.81),n)*(.74+.36*n2):vK.x<1.5?mix(vec3(.21,.205,.19),vec3(.44,.43,.40),n)*(.78+.34*n2):vec3(.16,.075,.040)*(.6+.7*n2);
    vec3 c=al*shI(N)*mix(.42,1.,sat(N.y*.5+.6))+uSunCol*.75*lit(uSunDir,N,V,al,.92,.04)+beams(vW,N,V,al,.92)+tails(vW,N,al);fin(c,vW);}`});
  this.m=new T.Mesh(q,m);this.m.frustumCulled=false;this.m.matrixAutoUpdate=false;this.m.renderOrder=3;for(const l of[1,2,3])this.m.layers.enable(l);hv.g.add(this.m);this.C=[];this.sm=[0,0];this.bk=0;}
 clear(){this.C.length=0;this.q.instanceCount=0;this.v.sh.uRift.value.z=0;this.plume=null;this.sm=[0,0];this.land=null;}
 put(n,x,y,z,a,ax,ay,az,id,sx,sy,sz,k){this.A.array.set([x,y,z,a],n*4);this.B.array.set([ax,ay,az,id],n*4);this.S.array.set([sx,sy,sz,k],n*4);}
 /** 護欄碎掉：一個洞、一地水泥塊、一大團灰。e：撞在哪裡，T：路，psi：往哪裡衝 */
 crack(e,Tr,psi,far=true){const r=3.1,h=this.v.sh.uRift.value,th=Tr.th_(e.s);h.set(e.x,e.z,r,e.y+.20);const F=this.v.fx,cs=Math.cos(psi),sn=Math.sin(psi),tx=Math.cos(th),tz=Math.sin(th);
  for(let i=0;i<NC;i++){const u=(rnd()-.5)*2*r,k=i<8?2:1,big=k===1?.10+.34*rnd()*rnd():.02,q=5+13*rnd(),out=rnd()<.8?1:-.35,a=rnd()*2*PI;this.C.push({x:e.x+tx*u,y:e.y+.2+.7*rnd(),z:e.z+tz*u,vx:cs*q*out+(rnd()-.5)*5,vy:1.5+5.5*rnd(),vz:sn*q*out+(rnd()-.5)*5,a,w:(rnd()-.5)*14,ax:rnd()-.5,ay:rnd()-.5,az:rnd()-.5,id:rnd(),sx:k===1?big*(1+rnd()):.5+.5*rnd(),sy:k===1?big*(.6+.5*rnd()):.02,sz:k===1?big*(.7+.6*rnd()):.02,k,s:e.s,rest:0});}
  if(far){for(let i=0;i<30;i++){const u=(rnd()-.5)*2*r,g=.80+.25*rnd();F.puff(e.x+tx*u,e.y+.3+1.0*rnd(),e.z+tz*u,cs*(2+7*rnd())+(rnd()-.5)*4,1+3.2*rnd(),sn*(2+7*rnd())+(rnd()-.5)*4,.5+.5*rnd(),5+4*rnd(),1.6+1.6*rnd(),e.y,[.62*g,.60*g,.56*g],1.6);}for(let i=0;i<4;i++)F.sparks(e.x+tx*(rnd()-.5)*4,e.y+.5,e.z+tz*(rnd()-.5)*4,cs*9,2+2*rnd(),sn*9,24,e.y,4);}}
 /** 已經碎了一陣子的護欄：洞還在，水泥塊躺在路邊（劇情的場面用） */
 ruin(Tr,s,psi){const d=Tr.lim(s,true),o=Tr.pos(s,d,0,{});this.C.length=0;this.crack({x:o.x,y:o.y,z:o.z,s},Tr,psi,false);for(const c of this.C){const ds=(rnd()-.5)*7.5,dd=d-.2-2.6*rnd()*rnd(),p=Tr.pos(s+ds,dd,0,{});c.x=p.x;c.z=p.z;c.y=p.y+c.sy*.45;c.vx=c.vy=c.vz=c.w=0;c.rest=1;}}
 /** 砸在山坡上：一大團土、碎石和被掃斷的枝葉 */
 thud(x,y,z,k=1,dir=0){const F=this.v.fx,c=Math.cos(dir),s=Math.sin(dir);for(let i=0;i<30;i++){const a=rnd()*2*PI,q=(1.5+5*rnd())*k,g=.75+.3*rnd();F.puff(x+Math.cos(a)*2,y+.8+2*rnd(),z+Math.sin(a)*2,Math.cos(a)*q+c*5*rnd(),(2+6*rnd())*k,Math.sin(a)*q+s*5*rnd(),(1.1+1.2*rnd())*k,(5+6*rnd())*k,1.8+2*rnd(),y-1,i%4===0?[.20*g,.27*g,.12*g]:[.62*g,.58*g,.50*g],1.7);}}
 /** 掉進海裡：一根白色的水柱，再一圈一圈散開。k：多大 */
 splash(x,y,z,k=1){this.plume={x,y,z,t:0,k};const F=this.v.fx;/* 中間一根往上衝的水柱，外面一圈往外掀的水花，最後才是霧 */for(let i=0;i<44;i++){const a=rnd()*2*PI,h=rnd(),q=(1+3.2*(1-h))*k,up=(8+19*h)*k;F.puff(x+Math.cos(a)*1.6*k,y+.4,z+Math.sin(a)*1.6*k,Math.cos(a)*q,up,Math.sin(a)*q,(.8+.9*rnd())*k,(3.0+2.6*(1-h)+1.5*rnd())*k,1.3+1.5*rnd(),y-2,[.95,.97,.99],1.9);}for(let i=0;i<40;i++){const a=rnd()*2*PI,q=(7+9*rnd())*k;F.puff(x+Math.cos(a)*2*k,y+.3,z+Math.sin(a)*2*k,Math.cos(a)*q,(2+5*rnd())*k,Math.sin(a)*q,(.7+.6*rnd())*k,(2.6+2.2*rnd())*k,1.2+1.2*rnd(),y-2,[.93,.97,.98],1.7);}}
 update(dt,H,C){const v=this.v,F=v.fx,Tr=H&&H.R.t;let n=0;
  // ---- 車斗倒下來的石頭 ----
  if(H)for(const q of H.junk){if(q.k!=='rock'||n>=NR)continue;const p=Tr.pos(q.s,q.d,0,this._p||(this._p={})),r=.10*q.z;const id=q.id??(q.id=rnd()),sz=q.sz||(q.sz=[r*(2.1+rnd()),r*(1.5+.6*rnd()),r*(1.8+.8*rnd())]);this.put(n++,p.x,p.y+q.y+r*.9,p.z,-q.a*1.3,-Math.sin(p.th+id),.3*(id-.5),Math.cos(p.th+id),id,...sz,0);if(q.y<.03&&q.vs>4&&rnd()<dt*7)F.puff(p.x,p.y+.08,p.z,Math.cos(p.th)*q.vs*.4,.4,Math.sin(p.th)*q.vs*.4,.18,2.4,.8,p.y,[.80,.79,.75],1.1);}
  // ---- 護欄的碎塊 ----
  for(const c of this.C){if(!c.rest){c.vy-=9.81*dt;c.x+=c.vx*dt;c.y+=c.vy*dt;c.z+=c.vz*dt;c.a+=c.w*dt;if(Tr){const o=Tr.locate(c.x,c.z,c.s,this._l||(this._l={}));c.s=o.s;if(o.d<Tr.lim(o.s,true)+.3){const y=Tr.pos(o.s,o.d,0,this._q||(this._q={})).y+c.sy*.5;if(c.y<y){c.y=y;if(c.vy<-1.4){c.vy*=-.34;c.w*=.6;}else c.vy=0;c.vx*=.72;c.vz*=.72;if(Math.hypot(c.vx,c.vz)<.35&&c.vy===0)c.rest=1;}}}if(c.y<-80)c.rest=2;}if(c.rest<2&&n<NR+NC)this.put(n++,c.x,c.y,c.z,c.a,c.ax,c.ay,c.az+.01,c.id,c.sx,c.sy,c.sz,c.k);}
  this.q.instanceCount=n;if(n)this.A.needsUpdate=this.B.needsUpdate=this.S.needsUpdate=true;
  // ---- 兩台砂石車：加油時煙囪噴黑煙，煞車燒掉的時候六個輪子一起冒白煙 ----
  if(H&&H.A)for(const[i,L]of[[0,H.A],[1,H.B]]){if(!L||L.gone||L.off&&L.off.fall)continue;const c=L.c,cv=v.cars[i+1];if(!cv||!cv.g.visible&&!cv.ghost)continue;const g=c.y-c.zcg,ex=cv.geo.ex,thr=c.thr>.6?1:c.thr>.2?.35:.12;this.sm[i]+=dt*(5+20*thr);while(this.sm[i]>1){this.sm[i]-=1;const p=local(c,ex[0]-.1,ex[1],ex[2]),k=.05+.05*rnd()+(1-thr)*.10;F.puff(p.x,p.y,p.z,c.vx*.55+(rnd()-.5),1.6+1.5*thr+rnd(),c.vz*.55+(rnd()-.5),.16+.10*rnd(),1.6+1.8*thr+rnd(),.8+.7*rnd(),g,[k,k,k*1.05],.45+.9*thr);}
   if(H.q&&H.q.fade&&i===0&&!L.off&&rnd()<dt*34){const ax=[2.45,-1.79,-3.11][rnd()*3|0],s=rnd()<.5?1:-1,p=local(c,ax,.35,s*1.1);F.puff(p.x,p.y,p.z,c.vx*.6,.8+rnd(),c.vz*.6,.30,3.4+rnd()*1.6,1.1+.6*rnd(),g,[.72,.72,.75],1.25);}
   if(L.off&&L.off.hit&&!L.off.fall&&rnd()<dt*(L.off.t<4?22:5)){const p=local(c,.4+rnd()*1.2,.5,(rnd()-.5)*2);F.puff(p.x,p.y,p.z,(rnd()-.5)*1.5,.6+rnd(),(rnd()-.5)*1.5,.4,3.6,1.6,g-.6,[.62,.60,.57],1.05);}
   if(L.tilt>.05&&L.gate>0&&rnd()<dt*30){const p=local(c,-4.4,1.1,(rnd()-.5)*2);F.puff(p.x,p.y-.3,p.z,c.vx*.45+(rnd()-.5)*2,.5+rnd(),c.vz*.45+(rnd()-.5)*2,.45,3.8+2*rnd(),1.4+.9*rnd(),g,[.80,.79,.75],1.15);}}
  if(this.plume){const p=this.plume;p.t+=dt;if(p.t<5&&rnd()<dt*20){const a=rnd()*2*PI,q=2+5*rnd()+p.t*2;F.puff(p.x+Math.cos(a)*q*p.k,p.y+.2,p.z+Math.sin(a)*q*p.k,Math.cos(a)*1.6,.7,Math.sin(a)*1.6,1.0*p.k,3.6*p.k,1.8,p.y-2,[.92,.96,.98],1.2);}}}
}
