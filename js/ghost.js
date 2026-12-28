// The friend's car as it is now, made from what his phone said a moment ago. Pure logic, runs headless too.
//
// Each phone drives its own car and nobody else's. Thirty times a second it tells the other one where the car is and what it is doing. That news is
// 20 to 150 ms old when it arrives, which at racing speed is up to five metres, so the car is not drawn where it was: it is carried on along its path and
// the bend of the road to where it must be by now. When fresher news says otherwise the difference is closed over a tenth of a second or so, never in a jump.
import {wrap} from './sim.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v,PI=Math.PI;
// ---- one report: what is in it, how it is written, and by how much it is multiplied -----
const F=[['kind','u8',1],['race','u8',1],['seq','u16',1],['T','f32',1],['x','f32',1],['y','f32',1],['z','f32',1],['s','f32',1],['fin','f32',1],
 ['psi','i16',1e4],['pit','i16',2e4],['rol','i16',2e4],['vx','i16',300],['vz','i16',300],['r','i16',5e3],['rw','i16',5e3],['a','i16',300],['steerA','i16',3e4],['ax','i16',500],['ay','i16',500],['omf','i16',100],['omr','i16',100],['rpm','u16',1],
 ['gear','u8',1],['flag','u8',1],['thr','u8',200],['brk','u8',200],['boost','u8',200],['load','i8',100],['kd','u8',250],['kT','u8',28],['hook','u8',200],['scr','u8',200],['sx','i8',40],['sz','i8',40],
 ['k0','u8',250],['k1','u8',250],['k2','u8',250],['k3','u8',250],['t0','u8',1],['t1','u8',1],['t2','u8',1],['t3','u8',1],['f0','u8',.025],['f1','u8',.025],['f2','u8',.025],['f3','u8',.025],
 ['dx','i8',60],['dz','i8',140],['dk','u8',250],['b0','u8',.25],['b1','u8',.25],['res','u8',1],['score','u8',2]];
const W={u8:[1,'Uint8',0,255],i8:[1,'Int8',-128,127],u16:[2,'Uint16',0,65535],i16:[2,'Int16',-32768,32767],f32:[4,'Float32']};
export const SIZE=F.reduce((a,f)=>a+W[f[1]][0],0),KIND=9;
/** car -> report. T: race time, a: how fast the speed is changing, x: {race, seq, fin, score} */
export function pack(c,T,a,x={}){const w=c.w,d=c.damage,sp=c.scr>0&&c.scrP,v={kind:KIND,race:x.race||0,seq:x.seq||0,T,x:c.x,y:c.y,z:c.z,s:c.s,fin:x.fin||0,psi:wrap(c.psi),pit:c.pit,rol:c.rol,vx:c.vx,vz:c.vz,r:c.r,rw:c.rw,a,steerA:c.wheelA??c.steerA,ax:c.ax,ay:c.ay,
  omf:(w[0].om+w[1].om)/2,omr:(w[2].om+w[3].om)/2,rpm:c.rpm,gear:c.gear,flag:(c.shT>0?1:0)|(c.hb>.3?2:0)|(c.cruise?4:0)|(c.hs?8:0)|(sp&&c.scrP.right?16:0)|(c.hookSide>0?32:0)|((c.lamp||0)<<6),thr:c.thr,brk:c.brk,boost:c.boost,load:c.load||0,kd:c.kd||0,kT:c.kT||0,hook:c.hook||0,scr:c.scr||0,
  sx:sp?c.scrP.x-c.x:0,sz:sp?c.scrP.z-c.z:0,dx:d?d.x:0,dz:d?d.z:0,dk:d?d.k:0,b0:c.brkT[0],b1:c.brkT[1],res:(c.resetId||0)&255,score:x.score??100};
 for(let i=0;i<4;i++){v['k'+i]=w[i].skid;v['t'+i]=w[i].T;v['f'+i]=w[i].Fz;}
 const b=new DataView(new ArrayBuffer(SIZE));let o=0;for(const[n,t,m]of F){const q=W[t];let k=(+v[n]||0)*m;if(q.length>2)k=cl(Math.round(k),q[2],q[3]);b['set'+q[1]](o,k,true);o+=q[0];}return b.buffer;}
export function unpack(b){if(b.byteLength!==SIZE||b.getUint8(0)!==KIND)return null;const v={};let o=0;for(const[n,t,m]of F){const q=W[t],k=b['get'+q[1]](o,true)/m;if(!Number.isFinite(k))return null;v[n]=k;o+=q[0];}return v;}

export class Ghost{
 constructor(car){this.c=car;this.t=car.tr;this.q=[];this.last=null;this.shown=null;this.ex=this.ez=this.ep=0;this.imp=[];this.cut=0;this.n=0;this.o={x:0,z:0,p:0,vx:0,vz:0,r:0};this.b={x:0,z:0,p:0,vx:0,vz:0,r:0};this.lo={};this.sf={};this.late=0;this.fin=0;this.score=100;}
 /** a report came in */
 take(S){if(!S)return;const L=this.last;if(S.fin)this.fin=S.fin;if(L&&S.T<=L.T){if(S.T>this.q[0].T&&!this.q.some(q=>q.T===S.T)){this.ground(S);let i=this.q.length;while(i&&this.q[i-1].T>S.T)i--;this.q.splice(i,0,S);}return;}
  this.ground(S);this.q.push(S);if(this.q.length>45)this.q.shift();this.last=S;this.score=S.score;}
 /** how high the body rides over the road there: the road under it is looked up again where the car is drawn */
 ground(S){const o=this.t.locate(S.x,S.z,S.s,{});S.s=o.s;S.d=o.d;S.dy=S.y-this.t.pos(o.s,o.d,0,this.lo).y;}
 /** where a report e seconds old puts the car. He keeps doing what he did, then what the road asks of him */
 carry(S,e,o){const t=this.t;let V=Math.hypot(S.vx,S.vz),h=V>.6?Math.atan2(S.vz,S.vx):S.psi,x=S.x,z=S.z,p=S.psi,s=S.s,r=S.r;const be=V>.6?wrap(S.psi-h):0;e=cl(e,0,1.6);
  if(V>.3&&e>0){const n=Math.ceil(e/.034),dt=e/n;for(let i=0;i<n;i++){const q=(i+.5)*dt,f=Math.min(1,q/.40),kR=V*t.at(t.k,s+V*dt*.5),w=S.rw*(1-f)+(kR-wrap(h-t.th_(s))*1.6)*f;V=Math.max(0,V+S.a*(1-Math.min(1,q/.5))*dt);const hm=h+w*dt*.5;x+=Math.cos(hm)*V*dt;z+=Math.sin(hm)*V*dt;s+=V*dt;h+=w*dt;r=S.r*(1-f)+w*f;p+=r*dt;}
   // after a while a slide has ended one way or another
   const k=Math.max(0,1-Math.max(0,e-.25)*1.6);p=h+wrap(p-h)*k+(be?0:0);}
  o.x=x;o.z=z;o.p=p;o.vx=Math.cos(h)*V;o.vz=Math.sin(h)*V;o.r=r;return o;}
 /** the raw picture at time T: between two reports, or carried on from the last one */
 raw(T,o,S=this.last){const q=this.q;if(T<S.T&&q.length>1){let i=q.length-1;while(i>0&&q[i-1].T>T)i--;const b=q[i],a=q[i-1]||b,u=b===a?0:cl((T-a.T)/(b.T-a.T),0,1);if(a.res!==b.res){const k=u<1?a:b;return this.carry(k,0,o);}
   o.x=a.x+(b.x-a.x)*u;o.z=a.z+(b.z-a.z)*u;o.p=a.psi+wrap(b.psi-a.psi)*u;o.vx=a.vx+(b.vx-a.vx)*u;o.vz=a.vz+(b.vz-a.vz)*u;o.r=a.r+(b.r-a.r)*u;return o;}
  return this.carry(S,T-S.T,o);}
 /** move the car to where it is at race time T */
 step(T,dt){const S=this.last,c=this.c;if(!S)return false;const o=this.raw(T,this.o),old=this.shown;this.late=T-S.T;
  if(old!==S){
   if(!old||old.res!==S.res){this.ex=this.ez=this.ep=0;this.imp.length=0;this.cut++;c.resetId=(c.resetId||0)+1;c.s=S.s;}
   else{const b=this.raw(T,this.b,old);this.ex+=b.x-o.x;this.ez+=b.z-o.z;this.ep=wrap(this.ep+wrap(b.p-o.p));/* knocks from before this report are in the report */this.settle(S.T-.03);if(this.ex*this.ex+this.ez*this.ez>64)this.ex=this.ez=this.ep=0;}
   this.shown=S;}
  const far=Math.hypot(this.ex,this.ez),k=Math.exp(-dt/(far>1.5?.10:.15));this.ex*=k;this.ez*=k;this.ep*=Math.exp(-dt/.12);
  let ix=0,iz=0,ip=0,ivx=0,ivz=0;if(this.imp.length){this.settle(T-.45);const kv=Math.exp(-dt*3.5),kr=Math.exp(-dt*5);for(const I of this.imp){I.x+=I.vx*dt;I.z+=I.vz*dt;I.p+=I.r*dt;I.vx*=kv;I.vz*=kv;/* his tyres take hold again */I.r*=kr;ix+=I.x;iz+=I.z;ip+=I.p;ivx+=I.vx;ivz+=I.vz;}}
  c.x=o.x+this.ex+ix;c.z=o.z+this.ez+iz;c.psi=o.p+this.ep+ip;c.vx=o.vx+ivx;c.vz=o.vz+ivz;c.r=o.r;
  // he may be drawn a little wrong, but never through a rail
  let l=this.t.locate(c.x,c.z,c.s,c.loc);const hz=Math.abs(wrap(c.psi-this.t.th_(l.s))),m=this.t.lim(l.s,l.d>0)-.47*c.sp.L*Math.sin(Math.min(hz,1.57))-.465*c.sp.W*Math.max(0,Math.cos(hz))+.05;if(Math.abs(l.d)>m&&this.late>.02){const d=l.d>0?m:-m,th=this.t.th_(l.s);c.x-=Math.sin(th)*(d-l.d);c.z+=Math.cos(th)*(d-l.d);l.d=d;}
  c.s=l.s;c.d=l.d;c.y=this.t.pos(l.s,l.d,0,this.lo).y+S.dy;
  if(this.n++%4===0)this.dress(S,dt*4);return true;}
 /** everything that is not the place: engine, pedals, wheels, marks. For the picture and the ear */
 dress(S,dt){const c=this.c,t=this.t,g=S.flag,V=Math.hypot(c.vx,c.vz),q=Math.min(1,dt*22),to=(k,v)=>{c[k]+=(v-c[k])*q;};c.spd=c.fwd=c.u=V;c.v=0;c.vy=0;to('pit',S.pit);to('rol',S.rol);to('steerA',S.steerA);c.wheelA=c.steerA;c.wheelV=0;to('thr',S.thr);to('brk',S.brk);to('ax',S.ax);to('ay',S.ay);
  const he=wrap(c.psi-t.th_(c.s));c.rpm=S.rpm<100?c.rpm:c.rpm+(S.rpm-c.rpm)*Math.min(1,dt*30);c.we=c.rpm*PI/30;c.gear=S.gear||1;c.boost=S.boost;c.load=S.load;c.shT=g&1?Math.max(c.shT,.05):0;c.shTo=c.gear;c.hb=g&2?1:0;c.cruise=!!(g&4);c.hs=null;c.lamp=g>>6;c.kd=S.kd;c.kT=S.kT+Math.max(0,this.late);c.rw=S.rw;c.beta=V>2?wrap(Math.atan2(c.vz,c.vx)-c.psi):0;c.head=he;
  c.hook=S.hook;c.hookSide=g&32?1:-1;c.scr=S.scr;c.scrP=S.scr>0?{x:c.x+S.sx,z:c.z+S.sz,right:!!(g&16)}:null;c.damage=S.dk>.01?{x:S.dx,z:S.dz,k:S.dk}:null;c.brkT[0]=S.b0;c.brkT[1]=S.b1;
  const cs=Math.cos(c.psi),sn=Math.sin(c.psi);for(let i=0;i<4;i++){const w=c.w[i],x=c.x+cs*w.x-sn*w.y,z=c.z+sn*w.x+cs*w.y,o=t.locate(x,z,c.s+w.x,w.lo||(w.lo={}));w.s=o.s;w.d=o.d;t.surf(o.s,o.d,w.sf);w.yr=w.yr===undefined||Math.abs(w.yr-w.sf.y)>.3?w.sf.y:w.yr+(w.sf.y-w.yr)*Math.min(1,dt*42);
   w.om=i<2?S.omf:S.omr;w.spin+=w.om*dt;w.vl=V;w.skid=S['k'+i];w.sl=w.skid>0?1.1+w.skid*2:.3;w.T=S['t'+i];w.Fz=S['f'+i];}}
 /** he was touched: his own phone will say so shortly; until then he gives way here by himself */
 knock(T,vx,vz,r,x,z){this.ex+=x;this.ez+=z;if(!vx&&!vz&&!r)return;const I=this.imp[this.imp.length-1];if(I&&T-I.t<.02){I.vx+=vx;I.vz+=vz;I.r+=r;}else this.imp.push({t:T,vx,vz,r,x:0,z:0,p:0});}
 /** knocks up to this moment are no longer guessed at; what they moved him here melts away with the other errors */
 settle(t){while(this.imp.length&&this.imp[0].t<t){const I=this.imp.shift();this.ex+=I.x;this.ez+=I.z;this.ep=wrap(this.ep+I.p);}}
 /** the line is gone, or the race is over: from here on the car is driven on this phone */
 wake(){const c=this.c,V=Math.hypot(c.vx,c.vz),h=V>1?Math.atan2(c.vz,c.vx):c.psi,rw=c.rw,k=c.kd,n=c.resetId,y=c.y,b=wrap(h-c.psi),dm=c.damage,T=c.w.map(w=>w.T),g=c.gear,s={x:c.x,z:c.z,psi:c.psi,vx:c.vx,vz:c.vz,r:c.r,pit:c.pit,rol:c.rol,steerA:c.steerA,rpm:c.rpm};
  c.reset(c.s,c.d,V);Object.assign(c,s);c.y=y;c.resetId=n;c.damage=dm;c.we=s.rpm*PI/30;c.wr=V/c.sp.Rw;c.rw=cl(rw||0,-2,2);c.rf=c.rw;c.kd=V>7?k||0:0;c.bT=-b;c.gear=cl(Math.round(g)||1,1,c.sp.gears.length);c.launch=0;c.w.forEach((w,i)=>{w.T=T[i];});}
}
