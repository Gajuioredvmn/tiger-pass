import {recordedResponse} from './driver-response.js';
import {activities,BETEL} from './routine.js';
import {separateCars} from './sim.js';
// Records both cars at 60 Hz and plays them back as sim-shaped objects, so cameras, effects and sound work unchanged
export const STRIDE=73+recordedResponse.length;const F=STRIDE,HZ=60;const wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a;};
export class Recorder{
 constructor(max=330){this.cap=max*HZ;this.a=[new Float32Array(this.cap*F),new Float32Array(this.cap*F)];this.n=0;this.acc=0;this.ev=[];this.on=false;}
 clear(){this.n=0;this.acc=0;this.ev.length=0;this.on=true;}
 step(dt,cars){if(!this.on)return;this.acc+=dt;while(this.acc>=1/HZ&&this.n<this.cap){this.acc-=1/HZ;for(let i=0;i<2;i++)this.write(this.a[i],this.n*F,cars[i]);this.n++;}}
 write(A,o,c){
  for(let j=0;j<recordedResponse.length;j++)A[o+73+j]=c.response?.[recordedResponse[j]]||0;
  A[o+72]=c.lipDraw||0;
  A[o+71]=c.exhaleTime||0;
  A[o+67]=Math.max(0,activities.indexOf(c.activity));
  A[o+68]=c.actTime||0;A[o+69]=c.actExit||0;A[o+70]=c.chewTime||0;
  A[o+66]=c.passAge??-1;
  A[o+61]=c.bites||0;A[o+62]=c.spits||0;
  A[o+63]=c.burn||0;A[o+64]=c.ashLength||0;A[o+65]=c.flick||0;
  A[o+59]=c.roadGesture||0;A[o+60]=c.roadExit||0;
  A[o+50]=c.damage?.x||0;A[o+51]=c.damage?.z||0;A[o+52]=c.damage?.k||0;
  A[o+53]=c.brkT[0];A[o+54]=c.brkT[1];
  for(let i=0;i<4;i++)A[o+55+i]=c.w[i].Fz;
  A[o+45]=c.cruise?1:0;A[o+44]=c.resetId||0;A[o]=c.x;A[o+1]=c.y;A[o+2]=c.z;A[o+3]=c.psi;A[o+4]=c.pit+(c.swP||0);A[o+5]=c.rol+(c.swR||0);A[o+6]=c.wheelA??c.steerA;A[o+7]=c.s;A[o+8]=c.d;A[o+9]=c.spd;A[o+10]=c.beta;A[o+11]=c.rpm;A[o+12]=c.gear;A[o+13]=c.thr;A[o+14]=c.brk;A[o+15]=c.boost;A[o+16]=c.scr;A[o+17]=c.hook*(c.hookSide||1);A[o+18]=c.ax;A[o+19]=c.ay;A[o+20]=c.shT>0?1:0;A[o+21]=c.load||0;A[o+22]=c.scrP?c.scrP.x:0;A[o+23]=c.scrP?c.scrP.z:0;for(let k=0;k<4;k++){const w=c.w[k];A[o+46+k]=w.T??65;A[o+24+k]=w.yr??(c.y-c.zcg);A[o+28+k]=w.spin;A[o+32+k]=w.skid;A[o+36+k]=w.om;A[o+40+k]=w.sf.rough+(w.sf.gut?10:0);}}
 event(e){if(this.on&&this.n<this.cap)this.ev.push({...e,f:this.n});}
 get len(){return this.n/HZ;}
}
// Subtracting one tick from the recording length can put an exact
// frame one rounding error early. Snap that residue only. Discrete
// contacts (a breath, a bite, a gear change) all use the same edge.
function frameAt(t){
 const f=t*HZ,n=Math.round(f);
 return Math.abs(f-n)<1e-8?n:f;
}
export class Player{
 constructor(rec,cars){this.R=rec;this.t=0;this.ei=0;this.c=cars.map(c=>({sp:c.sp,tr:c.tr,zcg:c.zcg,w:[0,1,2,3].map(()=>({sf:{rough:0,mu:1,gut:0},Fz:2500})),vy:0,r:0,brkT:[150,150],stat:1,shT:0}));this.seek(0);}
 seek(t){this.t=t;const f=frameAt(t);this.ei=0;while(this.ei<this.R.ev.length&&this.R.ev[this.ei].f<f)this.ei++;this.apply();}
 step(dt,out){this.t+=dt;const f=frameAt(this.t);while(this.ei<this.R.ev.length&&this.R.ev[this.ei].f<=f){out&&out.push(this.R.ev[this.ei]);this.ei++;}this.apply();return this.t>=this.R.len-.05;}
 apply(){const R=this.R,n=R.n;if(!n)return;const f=Math.max(0,Math.min(n-1,frameAt(this.t))),i=f|0,u=f-i;for(let k=0;k<2;k++){const A=R.a[k],o=i*F,c=this.c[k];
 // A recovery is a cut, not a drive through the barrier. Hold the last
 // complete sample until the first post-reset frame (including velocities).
 const p=i+1<n&&A[o+44]===A[o+F+44]?o+F:o;
 c.cruise=!!A[o+45];
 const L=j=>A[o+j]+(A[p+j]-A[o+j])*u;c.damage=A[o+52]?{x:A[o+50],z:A[o+51],k:A[o+52]}:null;
 // Never interpolate a cancellation back through pickup and delivery.
 const cut=Math.abs(A[o+59]-A[p+59])>.1||A[o+60]>A[p+60];
 c.resetId=A[o+44];c.bites=A[o+61];c.spits=A[o+62];
 c.activity=activities[A[o+67]];
 const snap=A[o+67]!==A[p+67]||A[p+68]<A[o+68]||A[p+69]<A[o+69];
 c.actTime=snap?A[o+68]:L(68);c.actExit=snap?A[o+69]:L(69);
 c.response??={};
 for(let j=0;j<recordedResponse.length;j++)c.response[recordedResponse[j]]=L(73+j);
 c.lipDraw=L(72);
 c.exhaleTime=A[o+71]>0&&A[p+71]>=A[o+71]?L(71):A[o+71];
 c.chewTime=A[o+70]>0&&A[p+70]>=A[o+70]?L(70):A[o+70];
 c.passAge=A[o+66]<0?null:A[p+66]<A[o+66]?A[o+66]:L(66);
 c.burn=L(63);c.ashLength=A[o+64];
 c.flick=A[o+65]>A[p+65]?A[o+65]:L(65);
 c.roadGesture=cut?A[o+59]:L(59);c.roadExit=cut?A[o+60]:L(60);
 // Match the interpolated prop on the frame crossing contact.
 if(!cut&&c.roadGesture<=-BETEL.release)c.spits=A[p+62];
 if(!cut&&c.roadGesture>=BETEL.bite)c.bites=A[p+61];
 c.brkT[0]=L(53);c.brkT[1]=L(54);
 for(let i=0;i<4;i++)c.w[i].Fz=L(55+i);
 const nm=['x','y','z',0,'pit','rol','steerA','s','d','spd','beta','rpm'];for(let j=0;j<12;j++)if(nm[j])c[nm[j]]=L(j);c.psi=A[o+3]+wrap(A[p+3]-A[o+3])*u;c.r=wrap(A[p+3]-A[o+3])*HZ;c.gear=A[o+12];c.thr=L(13);c.brk=L(14);c.boost=L(15);c.scr=A[o+16];c.hook=Math.abs(A[o+17]);c.hookSide=Math.sign(A[o+17])||1;c.ax=L(18);c.ay=L(19);c.shT=A[o+20];c.load=L(21);c.scrP=c.scr>0?{x:A[o+22],z:A[o+23]}:null;c.vx=(A[p]-A[o])*HZ;c.vz=(A[p+2]-A[o+2])*HZ;c.vh=Math.atan2(c.vz,c.vx);if(c.spd<1)c.vh=c.psi;c.fwd=c.spd;for(let q=0;q<4;q++){const w=c.w[q];w.T=L(46+q);w.yr=L(24+q);w.spin=L(28+q);w.skid=L(32+q);w.sl=w.skid>0?1.1+w.skid*2:.3;w.om=A[o+36+q];w.vl=c.spd;const r=A[o+40+q];w.sf.gut=r>=10?1:0;w.sf.rough=r>=10?r-10:r;w.s=0;}}
 // Recorded channel 6 already contains the filtered rack angle.
 for(const c of this.c)c.wheelA=c.steerA;
 separateCars(this.c[0],this.c[1]);
 }
}
