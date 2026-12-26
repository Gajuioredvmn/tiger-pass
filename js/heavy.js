// 砂石車：八公尺長、二十一噸。不走 sim.js 的輪胎，照著路滾：車頭壓哪條線由這一章的規則決定，後輪自己跟著切內線，車身會晃、會點頭。只有規則，不碰畫面
import {wrap} from './sim.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);};
/** 前軸到後面兩軸中間、三根軸離車身中心多遠、左右輪距的一半、車頭車尾離中心多遠 */
export const WB=4.9,AX=2.45,AXLE=[2.45,-1.79,-3.11],HALF=[1.025,.92,.92],NOSE=3.95,TAIL=4.36,WIDE=1.25;
/** 懸崖底下的地面：at(幾公尺外) 每兩公尺量一次，量不到的地方用兩邊補，再抹平一點 */
export function slope(at,top,n=75){const P=[];for(let i=0;i<=n;i++)P.push(at(i*2));P[0]=P[0]<-90?top-9:Math.min(P[0],top-6);let k=0;for(let i=1;i<=n;i++)if(P[i]>-90){for(let j=k+1;j<i;j++)P[j]=P[k]+(P[i]-P[k])*(j-k)/(i-k);k=i;}for(let i=k+1;i<=n;i++)P[i]=P[k]-2*(i-k);const L=[];for(let i=0;i<n;i++)L.push(P[i],(P[i]+P[i+1])/2);return L.map((v,i)=>(L[Math.max(0,i-1)]+2*v+L[Math.min(L.length-1,i+1)])/4);}
/** 往哪個方向滾最快到海邊：從車頭方向往外轉，挑一個最近的。at(x,z)：地面多高 */
export function downhill(at,x,z,psi,top){let B=null;for(let i=0;i<=5;i++){const a=psi+i*.21,c=Math.cos(a),s=Math.sin(a);let q=12,up=0,was=top;for(;q<130;q+=8){const y=at(x+c*q,z+s*q);if(y>was+1.5)up+=y-was;if(y>-90)was=y;if(y<=0&&y>-90)break;}const v=q+up*6+i*2;if(!B||v<B.v)B={v,a,q};}return B.a;}
export class Heavy{
 constructor(car){this.c=car;this.t=car.tr;car.heavy=this;while(car.w.length<6)car.w.push({...car.w[2+car.w.length%2],sf:{...car.w[2].sf}});this._a={};this._b={};this._l={s:0,d:0};this.put(car.tr.start,0,0);}
 /** 前軸擺在路上 s 的地方，離中線 d */
 put(s,d,v){const o=this.t.pos(s,d,0,this._a);this.s=s;this.d=d;this.v=v;this.u=0;this.acc=0;this.psi=o.th;this.roll=0;this.rv=0;this.nod=0;this.nv=0;this.tilt=0;this.gate=0;this.load=1;this.brk=0;this.off=null;this.gone=false;this.gear=0;this.sync(0);return this;}
 /** 車尾、車頭在路上的哪裡 */
 get tail(){return this.s-AX-TAIL;}get nose(){return this.s-AX+NOSE;}
 /** 這一邊還有多寬的路給前軸走（車身寬度已經扣掉） */
 room(s,right,m=.30){return this.t.lim(s,right)-WIDE-m;}
 /** 一步。v 想開多快、d 車頭想壓在哪、o.go 加速 o.stop 煞車（公尺／秒平方）、o.side 橫移最快多少、o.quick 方向盤打多快 */
 step(dt,v,d,o={}){const T=this.t;if(this.off){this.fly(dt);return;}
  const v0=this.v;this.v=Math.max(0,v0+cl(v-v0,-(o.stop??5.5)*dt,(o.go??3.0)*dt));this.acc=(this.v-v0)/Math.max(dt,1e-5);this.brk=this.acc<-1.2?1:0;
  const lim=Math.min(this.v*.30,o.side??2.4),want=cl((d-this.d)*1.8,-lim,lim),u0=this.u;this.u+=(want-this.u)*Math.min(1,dt*(o.quick??3.4));
  const k=T.at(T.k,this.s);this.s=Math.min(T.L-2,this.s+this.v*dt/Math.max(.4,1-k*this.d));this.d+=this.u*dt;
  for(const right of[true,false]){const m=this.room(this.s,right,.12),q=right?1:-1;if(this.d*q>m){this.d=q*m;if(this.u*q>0)this.u=0;}}
  const phi=T.th_(this.s)+Math.atan2(this.u,Math.max(this.v,1)),e=wrap(phi-this.psi);this.yaw=this.v*Math.sin(e)/WB;this.psi+=this.yaw*dt+(this.v<.5?e*Math.min(1,dt*.2):0);this.c.steerA=cl(e*1.15,-.6,.6);
  /* 車身：重心高，一換邊就晃；煞車點頭 */const lat=this.v*this.v*k+(this.u-u0)/Math.max(dt,1e-5)*.55,rt=cl(lat*.0085,-.095,.095);this.rv+=((rt-this.roll)*34-this.rv*5.2)*dt;this.roll+=this.rv*dt;const nt=cl(this.acc*.0042,-.030,.022);this.nv+=((nt-this.nod)*46-this.nv*6.5)*dt;this.nod+=this.nv*dt;
  this.sync(dt);}
 /** 把上面這些翻成別的程式看得懂的一台車（位置、輪子、引擎轉速） */
 sync(dt){const c=this.c,T=this.t,F=T.pos(this.s,this.d,0,this._a),cs=Math.cos(this.psi),sn=Math.sin(this.psi),x=F.x-AX*cs,z=F.z-AX*sn,o=T.locate(x,z,this.s-AX,this._l);let yf=0,yr=0,yl=0,yq=0;
  for(let i=0;i<6;i++){const ax=AXLE[i>>1],h=(i%2?1:-1)*HALF[i>>1],q=T.locate(x+cs*ax-sn*h,z+sn*ax+cs*h,this.s-AX+ax,this._b),y=T.pos(q.s,q.d,0,this._p||(this._p={})).y,w=c.w[i];w.yr=y;w.om=this.v/.52;w.spin=((w.spin||0)+w.om*dt)%6.283185;w.Fz=2800;w.skid=0;w.kap=w.al=w.sl=0;if(i<2)yf+=y/2;else yr+=y/4;if(i%2)yq+=y/3;else yl+=y/3;}
  c.x=x;c.z=z;c.psi=this.psi;c.r=this.yaw||0;c.s=o.s;c.d=o.d;c.loc.s=o.s;c.loc.d=o.d;c.y=(yf+yr)/2+c.zcg;const g=(yf-yr)/WB;c.pit=(Math.atan(g)+this.nod)/1.09;c.rol=(-Math.atan2(yl-yq,1.9)+this.roll)/1.12;
  const vd=T.th_(this.s)+Math.atan2(this.u,Math.max(this.v,1)),hd=(this.psi+vd)/2;c.vx=Math.cos(hd)*this.v;c.vz=Math.sin(hd)*this.v;c.vy=this.v*g;c.spd=c.fwd=this.v;c.ax=this.acc;c.ay=this.v*this.v*T.at(T.k,this.s);c.beta=0;c.brk=this.brk;c.thr=this.acc>.4?.9:this.acc<-.4?0:.35;c.load=c.thr;
  /* 柴油引擎：轉速低，換檔慢 */const G=[4,7.5,12,17.5,24,40];while(this.gear<5&&this.v>G[this.gear])this.gear++;while(this.gear>0&&this.v<G[this.gear-1]*.80)this.gear--;const top=G[this.gear];c.gear=this.gear+1;c.rpm+=(cl(760+1500*this.v/top,760,2500)-c.rpm)*Math.min(1,Math.max(dt,.001)*5);c.cv=c.ct=0;c.tilt=this.tilt;c.gate_=this.gate;c.load_=this.load;}
 // ---- 衝出護欄：車頭懸在外面，一上一下 ----
 /** 從現在的位置一直線出去。D：車頭碰到護欄之後再走幾公尺停下來 */
 leave(D=5.0){const c=this.c;this.off={x:c.x,z:c.z,y:c.y-c.zcg,v0:Math.max(this.v,9),q:0,D,hit:false,t:0,p:-.02,pv:0,p0:c.pit*1.09,fall:0};return this.off;}
 fly(dt){const f=this.off,c=this.c,T=this.t,cs=Math.cos(this.psi),sn=Math.sin(this.psi);f.t+=dt;
  if(!f.fall){/* 撞上護欄以前照樣衝，撞上以後一路刮，停在懸崖邊 */const v=f.hit?f.v0*Math.sqrt(Math.max(0,1-f.q/f.D)):f.v0;this.v=v<.35?0:v;const m=this.v*dt;f.x+=cs*m;f.z+=sn*m;if(f.hit)f.q+=m;
   const n=T.locate(f.x+cs*NOSE,f.z+sn*NOSE,this.s,this._b);if(!f.hit&&n.d>T.lim(n.s,true)-.1){f.hit=true;f.s=n.s;f.d=T.lim(n.s,true);const w=T.pos(f.s,f.d,0,{});f.w=[w.x,w.y,w.z];}
   const r=T.locate(f.x-cs*AX,f.z-sn*AX,this.s-AX,this._l),yr=T.pos(r.s,Math.min(r.d,T.lim(r.s,true)),0,this._p||(this._p={})).y,fr=T.locate(f.x+cs*AX,f.z+sn*AX,this.s,this._b),out=fr.d-T.lim(fr.s,true);this.s=fr.s;this.d=fr.d;
   /* 前輪出了路面就往下掉，底盤卡在路邊，後輪還在路上：蹺蹺板 */const g=out>.25?-.205+.020*Math.sin(f.t*1.05)+.008*Math.sin(f.t*2.3+1):f.p0;f.pv+=((g-f.p)*(out>.25?30:60)-f.pv*(out>.25?3.2:9))*dt;f.p+=f.pv*dt;f.y0=yr;f.y=yr+AX*Math.sin(f.p);this.roll+=((out>.25?.035:0)-this.roll)*Math.min(1,dt*3);}
  else if(f.path){/* 掉下去：車頭先栽，砸在山坡上，一路滾到海裡 */const a=f.fall+=dt,G=11.5,dc=Math.cos(f.dir),ds=Math.sin(f.dir),at=q=>{const i=Math.max(0,Math.min(f.path.length-1.001,q)),j=i|0;return f.path[j]+(f.path[j+1]-f.path[j])*(i-j);};
   if(f.y>0||at(f.q2)>0){f.vy-=G*dt;if(!f.hits){f.vx+=(a<.9?2.6:.3)*dt;f.pv+=(a<1.1?-1.15:-.10)*dt;}}else{/* 進水：慢下來，往下沉 */if(!f.wet){f.wet=true;f.at=[f.x+dc*2,0,f.z+ds*2];}f.vx*=Math.exp(-5*dt);f.vy+=(-4.2-f.vy)*Math.min(1,dt*4);f.pv*=Math.exp(-1.6*dt);f.rx*=Math.exp(-1.6*dt);}
   f.x+=dc*f.vx*dt;f.z+=ds*f.vx*dt;f.q2+=f.vx*dt;f.y+=f.vy*dt;this.psi+=wrap(f.dir-this.psi)*Math.min(1,dt*.9);f.p+=f.pv*dt;this.roll+=f.rx*dt;this.v=0;
   const low=Math.abs(Math.sin(f.p))*3.9+Math.abs(Math.cos(f.p))*(Math.cos(this.roll)>0?.1:2.6),gy=at(f.q2);if(f.y-low<gy&&gy>-2){const sl=Math.atan2(at(f.q2+2)-at(f.q2-2),4),c1=Math.cos(sl),s1=Math.sin(sl),vt=f.vx*c1+f.vy*s1,vn=-f.vx*s1+f.vy*c1;f.y=gy+low;if(vn<0){const hit=-vn;f.vt=Math.min(30,vt*.96+1.6);const n=hit*.30;f.vx=Math.max(4.5,f.vt*c1-n*s1);f.vy=f.vt*s1+n*c1;f.pv+=(-f.vx/3.6-f.pv)*.55;f.rx+=((f.hits%2?-1:1)*.9-f.rx)*.5;if(hit>1.6){f.hits++;f.last={v:hit,x:f.x,y:gy,z:f.z,n:f.hits};}}}}
  else{/* 掉下去：先往前滑，再翻，最後落海 */const a=f.fall+=dt;f.vy-=9.81*dt;f.x+=cs*f.vx*dt;f.z+=sn*f.vx*dt;f.y+=f.vy*dt;f.vx+=(a<.9?2.6:.2)*dt;f.pv+=(a<1.1?-1.15:-.10)*dt;f.p+=f.pv*dt;f.rx+=.30*dt;this.roll+=f.rx*dt;this.v=0;if(!f.wet&&f.y<(f.sea??0)){f.wet=true;f.at=[f.x,f.y,f.z];}}
  c.x=f.x;c.z=f.z;c.y=f.y+c.zcg;c.psi=this.psi;c.pit=f.p/1.09;c.rol=this.roll/1.12;c.r=0;c.vx=cs*this.v;c.vz=sn*this.v;c.vy=0;c.spd=c.fwd=this.v;c.ax=c.ay=0;c.brk=0;c.thr=0;c.load=0;c.rpm+=(820-c.rpm)*Math.min(1,dt*2);c.cv=c.ct=0;c.loc.s=c.s=Math.min(T.L-2,this.s-AX);c.loc.d=c.d=Math.min(this.d,T.lim(this.s,true)+2);c.steerA=-.25;c.tilt=this.tilt;c.gate_=this.gate;c.load_=this.load;
  for(let i=0;i<6;i++){const w=c.w[i];w.om=i<2?this.v/.52+ (this.v>0?0:2.2*Math.exp(-f.t*.25)):this.v/.52;w.spin=(w.spin+w.om*dt)%6.283185;w.yr=f.fall||i<2&&f.hit?c.y-c.zcg-2:f.y0??c.y-c.zcg;}}
 /** 推下去。path：順著車頭方向，每一公尺的地面多高（有給的話會一路滾下去，沒給就直直落海） */
 drop(sea=0,path=null,dir=this.psi){const f=this.off;if(f&&!f.fall){f.fall=1e-3;f.vy=0;f.vx=.8;f.rx=0;f.sea=sea;f.path=path;f.dir=dir;f.q2=0;f.hits=0;f.last=null;}}
}
