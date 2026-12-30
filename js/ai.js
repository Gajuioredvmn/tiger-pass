import {shiftCalm} from './mood.js'
// Rival driver: follows a solved racing line with the same physics, pedals and gearbox the player has. Pure logic.
import {shower,waterLevel,puddle} from './weather.js';
import {flood} from './climate.js';import {wrap} from './sim.js';import {ARC} from './arc.js';import {gripAt,span,trail,RUT,follow} from './surface.js';
const G=9.81,cl=(v,a,b)=>v<a?a:v>b?b:v,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);};
export class Line{
 constructor(track,data){this.t=track;const n=this.n=track.n;const D=this.d=new Float32Array(n);for(let s=0;s<n;s++){const q=s/data.h,i=Math.min(data.d.length-2,q|0),f=Math.min(1,q-i);D[s]=data.d[i]*(1-f)+data.d[i+1]*f;}
  /* 小路：靠右慢慢開 */if(track.P)for(let s=track.L+1;s<n;s++)D[s]=Math.max(0,Math.min(1.7,track.hr[s]-1.25));
  this.k=this.curv(D);}
 // curvature of the path at offset array D
 curv(D){const t=this.t,n=this.n,X=new Float64Array(n),Z=new Float64Array(n),k=new Float32Array(n),o=new Float32Array(n);for(let s=0;s<n;s++){X[s]=t.x[s]-Math.sin(t.th[s])*D[s];Z[s]=t.z[s]+Math.cos(t.th[s])*D[s];}
  const w=4;for(let s=w;s<n-w;s++){const x1=X[s]-X[s-w],z1=Z[s]-Z[s-w],x2=X[s+w]-X[s],z2=Z[s+w]-Z[s];k[s]=2*(x1*z2-z1*x2)/(Math.hypot(x1,z1)*Math.hypot(x2,z2)*Math.hypot(x1+x2,z1+z2));}
  for(let s=0;s<n;s++){let a=0,c=0;for(let j=-3;j<=3;j++){const q=s+j;if(q<0||q>=n)continue;a+=k[q];c++;}o[s]=a/c;}if(t.P)for(let s=t.L-w;s<n;s++)o[s]=t.k[s];return o;}
 at(a,s){return this.t.at(a,s);}
 // variant of the line that drops the inside wheels into the open drain where there is one
 hooked(car){const t=this.t,n=this.n,D=Float32Array.from(this.d),H=new Float32Array(n);const seg=[];let a=-1;for(let s=0;s<=n;s++){const L=s<n&&t.gl[s]&&t.k[s]<-.012,R=s<n&&t.gr[s]&&t.k[s]>.012;if(L||R){if(a<0)a=s;}else if(a>=0){if(s-a>24)seg.push([a,s-1]);a=-1;}}
  // only around the apex, where the fast line already brushes the inside edge
  const wt=new Float32Array(n);for(const[p,q]of seg){const sg=t.k[(p+q)>>1]>0?1:-1;for(let s=p+4;s<q-4;s++){const h=(sg<0?t.hl[s]:t.hr[s]);if(sg*this.d[s]>h-1.45)wt[s]=sg;}}
  for(let s=0;s<n;s++){let w=0,c=0;for(let j=-15;j<=15;j++){const q=s+j;if(q<0||q>=n)continue;w+=wt[q];c++;}w/=c;const aw=Math.abs(w);if(aw<.02)continue;const sg=Math.sign(w),ws=aw*aw*(3-2*aw);const h=(sg<0?t.hl[s]:t.hr[s]);const tr=(car.sp.tf+car.sp.tr)/4;D[s]=D[s]*(1-ws)+sg*Math.max(sg*D[s],h+.30-tr)*ws;H[s]=aw>.9?.10:0;}
  const o=Object.create(this);o.d=D;o.k=this.curv(D);o.h=H;return o;}
 /** the same line, kept off whatever is slippery on one side of the road, in the pressed tracks where there are any, and inside a road that is narrowed. q: how well he reads the ground, 0..1 */
 dodge(car,q=1){const t=this.t,n=this.n,P=(t.pcs||[]).filter(p=>p.q.g<.97&&(p.part||p.off||p.q.rut));if(!P.length&&!t.tight)return this;const D0=this.d,hw=car.sp.W/2,w=new Float32Array(n),room=(s,d,m=.38)=>cl(d,-(t.hl[s]-hw-m),t.hr[s]-hw-m);
  for(const p of P){const a=Math.max(0,Math.floor(p.a)),b=Math.min(n-1,Math.ceil(p.b));let m=0;for(let s=a;s<=b;s++)m+=D0[s];const lane=(m>=0?1:-1)*RUT.m;
   for(let s=a;s<=b;s++){const d=D0[s];let g=d;if(p.off)g=trail(p.off,s);else if(p.q.rut&&!p.part)g=lane;else{const[lo,hi]=span(p,s);if(hi<=lo||d+hw+.15<lo||d-hw-.15>hi)continue;const l=lo-hw-.22,r=hi+hw+.22,L=l>=-(t.hl[s]-hw-.38),R=r<=t.hr[s]-hw-.38;g=!L&&!R?(lo+t.hl[s]>t.hr[s]-hi?l:r):L&&(!R||d-l<r-d)?l:r;}
    const v=(room(s,g)-d)*q;if(Math.abs(v)>Math.abs(w[s]))w[s]=v;}}
  if(t.tight)for(const[a,b]of t.tight)for(let s=a;s<=b;s++){const v=room(s,D0[s]+w[s],.30)-D0[s];w[s]=v;}
  let u=new Float32Array(n);for(let s=0;s<n;s++){let v=0;for(let j=-11;j<=11;j++){const x=w[Math.max(0,Math.min(n-1,s+j))];if(Math.abs(x)>Math.abs(v))v=x;}u[s]=v;}
  for(let r=0;r<2;r++){const o=new Float32Array(n),R=11;let c=0;for(let j=-R;j<=R;j++)c+=u[Math.max(0,Math.min(n-1,j))];for(let s=0;s<n;s++){o[s]=c/(2*R+1);c+=u[Math.min(n-1,s+R+1)]-u[Math.max(0,s-R)];}u=o;}
  const D=Float32Array.from(D0,(v,i)=>Math.abs(u[i])<.004?v:room(i,v+u[i],.30)),o=Object.create(this);o.d=D;o.k=this.curv(D);if(this.h)o.h=Float32Array.from(this.h,(v,i)=>Math.abs(u[i])>.12?0:v);return o;}
 /** the same road with the door shut: over to the inside in good time before a bend, and there until the fast line comes in by itself. g: how firmly */
 shut(car,g){const t=this.t,n=this.n,w=new Float32Array(n),seg=[];let a=-1,sg=0;for(let s=0;s<=n;s++){const k=s<n?t.k[s]:0,q=Math.abs(k)>.009?Math.sign(k):0;if(a>=0&&q!==sg){if(s-a>14)seg.push([a,s-1,sg]);a=-1;}if(a<0&&q){a=s;sg=q;}}
  let last=30;for(const[p,q,sg]of seg){/* where only one line is swept there is nothing to shut */if((t.pcs||[]).some(c=>c.off&&c.a<q+20&&c.b>p-20)){last=q;continue;}for(let s=Math.max(last,p-95);s<(p+q)/2;s++){const h=((sg<0?t.hl[s]:t.hr[s])-car.sp.W/2-1.15)*(1.25*g-.33);const m=sg*h-this.d[s];if(m*sg<=0){if(s>=p-12)break;continue;}w[s]=m;}last=q;}
  let u=w;for(let r=0;r<2;r++){const o=new Float32Array(n),R=19;let c=0;for(let j=-R;j<=R;j++)c+=u[Math.max(0,Math.min(n-1,j))];for(let s=0;s<n;s++){o[s]=c/(2*R+1);c+=u[Math.min(n-1,s+R+1)]-u[Math.max(0,s-R)];}u=o;}
  const D=Float32Array.from(this.d,(v,i)=>v+u[i]),o=Object.create(this);o.d=D;o.k=this.curv(D);if(this.h)o.h=Float32Array.from(this.h,(v,i)=>Math.abs(u[i])>.12?0:v);return o;}
 // fastest speed at every metre for a given car and commitment (1 = everything the tyres have)
 profile(sp,c,kk,rain){const t=this.t,di=sp.dirt||1,lane=(t.pcs||[]).filter(p=>p.off),gr=t.pa?s=>{let g=gripAt(t,s,rain,this.d[s]);/* on a line one car wide nobody drives at the very limit */for(const p of lane)if(s>p.a-30&&s<p.b)g*=.88;return di===1?g:g*(1+(di-1)*Math.min(1,Math.max(0,1-g)*2.4));}:()=>1,n=this.n,k=kk||this.k,V=new Float32Array(n);const mu=(sp.muR??sp.mu)*.5+(sp.muF??sp.mu)*.5,mL=sp.aM||mu,ae=.5*1.2*sp.cl*1.9/sp.m;
  for(let s=0;s<n;s++){const K=Math.abs(k[s]);const bank=t.e[s]*(k[s]>0?1:-1)*(Math.abs(t.k[s])>1e-4?1:0);const m=(mL*c*.955+Math.max(-.03,Math.min(.07,bank))+(this.h?this.h[s]:0))*gr(s);const den=K-ae*mu*c;V[s]=den>1e-5?Math.min(95,Math.sqrt(m*G/den)):95;}
  for(let s=n-2;s>=0;s--){const v=V[s+1];const lat=v*v*Math.abs(k[s]);const cap=mu*c*(sp.brkA??.90)*G*gr(s);const lo=sp.aM?Math.sqrt(Math.max(.22,1-Math.min(1,(lat/(mL*c*G))**2))):Math.sqrt(Math.max(.05,1-Math.min(1,(lat/cap)**2)));const a=cap*lo+t.g[s]*G+.35;V[s]=Math.min(V[s],Math.sqrt(v*v+2*Math.max(1.2,a)));}
  return V;}
}
/** automatic gearbox logic shared by the rival and the player's AT mode */
export class Auto{
 constructor(grace=0){this.t=0;this.hold=0;this.grace=grace;this.bt=0;}
 step(dt,c,thr,brk){
  // Let a committed press ask for a lower gear before the gesture
  // changes. Hold through small thumb corrections, release on braking.
  if(c.streetDrive){
   // A thumb passes through part throttle on its way down. Hold the
   // current gear briefly on a rising edge so the relaxed upshift
   // doesn't immediately have to be undone. Never wait at redline.
   const prev=c.lastPedal||0
   c.upWait=(thr-prev>.11||thr>.04&&prev<=.04)?.19:Math.max(0,(c.upWait||0)-dt)
   c.lastPedal=thr
   c.pullTime=brk>=.1?0:thr>=.88?.46:Math.max(0,(c.pullTime||0)-dt)
  }else if(c.pullTime||c.lastPedal||c.upWait)c.pullTime=c.lastPedal=c.upWait=0
  this.t-=dt;this.bt=brk>.15?this.bt+dt:0;if(c.shT>0||this.t>0)return 0;const e=c.sp.eng,r=c.rpm;const g=c.gear;const slip=Math.max(c.w[2].kap,c.w[3].kap);
  if(c.asst.arc>0){// always in the meat of the engine: up at the red line, straight down to the right gear when it is not
   // in the street he changes up early and lets it pull; when he gets serious the same line brings the revs back (mood.js)
   const cm=shiftCalm(c,thr),ease=(c.easeUp||.45)+.20*thr;
   if(g<c.sp.gears.length&&r>e.red*(.975+(ease-.975)*cm)&&brk<.1&&
    !(c.upWait>0&&r<e.red*.975)){this.t=.16+.24*cm;return 1;}
   if(g>1&&!(this.bt>0&&this.bt<this.grace)){let n=0;const lim0=brk>.15?.86:thr>.2?.80:.70,lim=e.red*(lim0+(ease-.12-lim0)*cm);while(g-n>1&&c.rpmIn(g-n-1)<lim)n++;if(n){this.t=.20;return brk>.15?-1:-n;}}
   return 0;}
  const up=(e.red*(.985))*(thr>.8?1:.80+.12*thr);if(g<c.sp.gears.length&&r>up&&slip<.22&&brk<.1&&!(c.drift>.5&&c.rpmIn(g+1)<e.red*.52)){this.t=.42;return 1;}
  if(g>1&&!(this.bt>0&&this.bt<this.grace)){const d=c.rpmIn(g-1);const lim=brk>.15?e.red*.90:(c.drift>.4?e.red*.50:thr>.7?e.red*.72:e.red*.46);if(d<lim){this.t=brk>.3?.26:.45;return -1;}}return 0;}
}
/** 六位對手各自的開法。想調難度，改這張表就好；跑一次 node tests/rivals.mjs 就看得到每個人在每條路的成績。
 *  c 敢用掉幾成抓地　pw 油門踩多深　react 反應慢多少　look 提早多遠看下一個煞車點
 *  late 追你的時候多敢晚煞　nerve 被貼著多不怕（1 就是完全不怕）　calm 失手之後幾秒才會再失手　slip 沒人逼也會自己失手，每分鐘幾次　guard 內線關得多緊
 *  shift 換檔漂亮的機會　drift、ang 甩尾的次數和角度　sl 車尾滑出去多開（1 是一般）　tw 滑著走的時候多留住多少抓地　hook 會不會跑水溝　wet 下雨時多留住幾成抓地　read 看得懂路面多少：會不會避開滑的那一側（1 是全避開）
 *  dig 落後時多跑幾成　wait 領先超過幾秒才放慢，在 span 秒內慢慢放到 slow（過彎）和 rest（油門） */
export const LEVELS=[
 {id:0,n:'在地快手',c:.78,pw:.85,react:.16,look:.26,late:.0,nerve:.55,guard:0,slip:0,shift:.25,drift:.6,ang:.46,hook:0,wet:1,read:0.35,dig:.08,wait:.30,span:1.3,slow:.13,rest:.12,tune:{}},
 {id:1,n:'夜市快腳',c:.862,pw:.90,react:.098,look:.24,late:.9,nerve:.65,guard:.95,slip:1.3,shift:.50,drift:.9,ang:.40,sl:.88,tw:.286,hook:0,wet:1,read:0.55,dig:.06,wait:.38,span:1.6,slow:.09,rest:.08,tune:{engine:1,kit:1,pipe:1}},
 {id:2,n:'山路老手',c:.94,pw:.95,react:.12,look:.19,late:.35,nerve:.75,guard:.55,slip:0,shift:.65,drift:.8,ang:.42,sl:1.2,tw:.32,hook:0,wet:1,read:0.85,dig:.045,wait:.45,span:1.9,slow:.06,rest:.05,tune:{weight:1,kit:1,pipe:1}},
 {id:3,n:'順線高手',c:.972,pw:.928,react:.15,look:.30,late:.2,nerve:.42,calm:4,guard:0,slip:0,shift:.85,drift:.03,ang:.26,sl:.5,tw:.458,hook:0,wet:1,read:1,dig:.03,wait:.52,span:2.1,slow:.045,rest:.035,tune:{pipe:1,aero:1,weight:1}},
 {id:4,n:'林道行家',c:.981,pw:.98,react:.103,look:.167,late:.5,nerve:1,guard:.2,slip:0,shift:.85,drift:.6,ang:.34,sl:1,tw:.60,hook:1,wet:1.10,read:1,dig:.02,wait:.58,span:2.4,slow:.025,rest:.02,tune:{tire:1,weight:1,kit:1}},
 {id:5,n:'虎口山主',c:.99,pw:.99,react:.08,look:.12,late:.7,nerve:.92,guard:.7,slip:0,shift:.95,drift:.75,ang:.30,tw:.56,hook:1,wet:1,read:1,dig:.01,wait:.65,span:2.6,slow:0,rest:0,tune:{tire:1,engine:1,weight:1,aero:1,kit:2,pipe:1}},
];
export class Driver{
 constructor(car,line,lv,seed=7){this.c=car;this.line=line;this.lv=lv;this.sd=seed;this.auto=new Auto();if(lv.hook)line=line.hooked(car);line=line.dodge(car,lv.read??1);this.line=line;this.V=line.profile(car.sp,1,null,car.rain);if(lv.guard>0){this.B=line.shut(car,lv.guard).dodge(car,lv.read??1);this.VB=this.B.profile(car.sp,1,null,car.rain);}this.m=0;this.mw=0;this.I={st:0,thr:0,brk:0,hb:0};this.off=0;this.offT=0;this.nerve=1;this.press=0;this.mist=null;this.mistT=0;this.block=0;this.cool=6;this.gain=1;this.t=0;this.state='line';this.side=0;this.say=[];this.thrF=0;this.brkF=0;this.stF=0;this.dr=null;car.asst={abs:1,steer:.95,spin:.9,line:0,tc:0,auto:1,al:1,arc:1,mag:0,grd:0,tw:lv.tw||0,sl:lv.sl||1};
  // tight bends where a slide is worth showing
  this.bends=[];const t=car.tr;let a=-1;for(let s=80;s<t.finish-40;s++){const h=Math.abs(t.k[s])>1/30;if(h&&a<0)a=s;else if(!h&&a>=0){if(s-a>18)this.bends.push([a,s,Math.sign(t.k[(a+s)>>1]),Math.abs(t.k[(a+s)>>1])]);a=-1;}}this.bi=-1;this.sl=0;this.slT=0;}
 rnd(){this.sd=(this.sd*16807)%2147483647;return this.sd/2147483647;}
 // target speed at s with the present confidence
 vt(s,c){let v=this.line.at(this.V,s);if(this.m>0){const b=this.line.at(this.VB,s);v+=(b-v)*this.m;}const K=this.c.sky;if(K){/* standing water: nobody goes through it flat out */const f=flood(this.c.tr,s,K.q.g);if(f>.15)v=Math.min(v,25-5*f);}return v>=94?v:v*Math.sqrt(c);}
 /** where across the road he means to be, and how hard that path bends: the fast line, the one with the door shut, or on the way from the one to the other */
 lat(s){const L=this.line,a=L.at(L.d,s);return this.m>0?a+(L.at(this.B.d,s)-a)*this.m:a;}
 cur(s){const L=this.line,a=L.at(L.k,s);return this.m>0?a+(L.at(this.B.k,s)-a)*this.m:a;}
 /** shut the door or open it again: never in a hurry. He moves over while there is still road left, and lets go once the two lines lie together */
 door(on,dist,dt){const c=this.c,was=this.m;if(!this.B)return;if(!!this.mw!==on){const g=this.line.at(this.B.d,c.s)-this.line.at(this.line.d,c.s),q=this.line.at(this.B.d,c.s+c.spd*.7)-this.line.at(this.line.d,c.s+c.spd*.7);if(Math.abs(g)<.5&&Math.abs(q)<1.4||on&&dist>c.spd*1.7)this.mw=on?1:0;}
  this.m+=cl(this.mw-this.m,-dt/1.1,dt/1.1);this.mv=(this.m-was)/dt;}
 step(dt,o){const c=this.c,t=c.tr,L=this.line,I=this.I;this.t+=dt;const v=c.spd;const lv=this.lv;
  let com=lv.c*this.gain;// commitment
  // ---- mistakes ----
  let wob=0,mo=0;if(this.mist){if(!this.mist0)this.mist0=this.mistT;this.mistT-=dt;const el=this.mist0-this.mistT;if(this.mist==='late'){com*=el<.55?1.20:.70;mo=el<.35?0:1.5;}else if(this.mist==='wobble'){wob=Math.sin(this.t*6.5)*.42;com*=.78;}else if(this.mist==='wide'){com*=.80;mo=1.8;}if(this.mistT<=0){this.mist=null;this.mist0=0;this.cool=(lv.calm||8)*(1+this.rnd()*.875);}}
  this.miO=(this.miO||0)+((mo?-Math.sign(t.at(t.k,c.s+8))*mo:0)-(this.miO||0))*Math.min(1,dt*(mo?3.2:1.6));
  // in the other one's dust he sees no more than anybody else: he lifts, the good ones a little less
  if(t.dusty&&o&&c.rainTime==null)com*=1-(.13-.05*(lv.read??1))*follow(t,c,o,this.trail||(this.trail=[]),c.clock||0);
  // ---- lateral target -----
  const look=.16+.0;const sp=c.s+Math.max(2.5,v*look);this.off+=cl(this.offT-this.off,-dt*2.2,dt*2.2);
  const margin=.35+.98*sm(39,46,v);const hx=L.h&&Math.abs(this.off)<.4?.75:0;const xw=c.asst.arc>0?Math.abs(Math.sin(c.beta))*.95:0;const hl=t.at(t.hl,sp)-c.sp.W/2-margin-(c.beta>0?xw:0)+(hx&&t.at(t.gl,sp)?hx:0),hr=t.at(t.hr,sp)-c.sp.W/2-margin-(c.beta<0?xw:0)+(hx&&t.at(t.gr,sp)?hx:0);let dT=cl(this.lat(sp)+this.off+this.miO,-hl,hr);
  const dN=cl(this.lat(c.s)+this.off+this.miO,-hl,hr);
  // path heading relative to the road
  const e=1.5;const dp=(cl(this.lat(c.s+e)+this.off,-hl,hr)-cl(this.lat(c.s-e)+this.off,-hl,hr))/(2*e)+(this.mv?this.mv*(L.at(this.B.d,c.s)-L.at(L.d,c.s))/Math.max(v,6):0);const kr=t.at(t.k,c.s+v*.04);
  const vh=v>3?Math.atan2(c.vz,c.vx):c.psi;const he=wrap(vh-t.th_(c.s)-Math.atan(dp/(1-kr*c.d)));const de=c.d-dN;
  const kp=this.cur(c.s+v*.10);const vv=Math.max(v,4);
  // wanted lateral acceleration: follow the bend, pull heading and offset back
  const w0=1.27+Math.min(1.1,14/vv);let alat=vv*vv*kp-2*.9*w0*vv*Math.sin(he)-w0*w0*de;alat+=wob*vv;
  const mu=(c.sp.muF??c.sp.mu);const cap=mu*G*.97;let q=cl(alat/cap,-.985,.985);const s=1-Math.sqrt(1-Math.abs(q));let st=Math.sign(q)*s*(.128/.142);
  // yaw damping toward the path rate (keeps the tail in check without killing a slide)
  const rd=alat/vv;st+=cl((rd-c.r)*.16,-.22,.22);
  // ---- showmanship: throw the tail out in tight bends and hold it on the throttle
  let hb=0,sl=0;for(let b=0;b<this.bends.length;b++){const B=this.bends[b];if(c.s>B[0]-9&&c.s<B[1]-3){if(this.bi!==b){this.bi=b;this.do=this.rnd()<lv.drift*(B[3]>1/22?1:.35)&&this.side===0&&Math.abs(this.off)<1.2;this.slT=0;}if(this.do)sl=B;break;}}
  this.sl=sl?1:0;if(sl&&v>7){const sg=sl[2],bt=-sg*(sl[3]>1/22?lv.ang:.26);this.slT+=dt;const early=c.s<sl[1]-14;if(early&&this.slT<.75&&Math.abs(c.beta)<.24&&v>9&&c.s>sl[0]-6){hb=1;st=sg*Math.max(.75,Math.abs(st));}else if(Math.abs(c.beta)>.10){const kb=early?1.5:.5;st=cl(st*.72+(c.beta-(early?bt:0))*kb*(early?1:.4)-cl((c.r-rd)*.10,-.2,.2),-1,1);}}
  if(c.asst.arc>0){const qv=Math.min(c.sp.aM*c.sg*(c.gk??1)*G/Math.max(v,3),Math.max(v,3)/ARC.rMin);st=cl((alat/vv)/qv,-1,1);hb=sl&&v>9&&this.slT<.14&&c.s>sl[0]-5?1:0;}this.hbF=hb;this.stF+=(st-this.stF)*Math.min(1,dt/.035);I.st=cl(this.stF,-1,1);
  // ---- speed -----
  // Read the line ahead, giving the brakes extra lead before a wet bend.
  let early=0;
  if(c.rainTime!=null&&v>12){
   const s=c.s+v*.48,tun=t.kit?.tun;
   if(!tun||s<tun[0]||s>tun[1]){
    const d=this.lat(s)+this.off,level=waterLevel(s,c.rainTime+.48)*(c.wl??1);
    const depth=Math.max(puddle(s,d-.76,level),puddle(s,d+.76,level));
    early=.075*shower(s,c.rainTime)*(c.wl??1)+.19*depth;
   }
  }
  this.wetLead=(this.wetLead||0)+(early-(this.wetLead||0))*Math.min(1,dt*9);
  const ahead=v*this.wetLead;
  const V=Math.min(this.vt(c.s+v*(.05+lv.react*.25),com),this.vt(c.s+v*(.05+lv.react*.25)+ahead,com));const Va=this.vt(c.s+v*lv.look+ahead,com);let brk=0,thr=0;const dv=v-V;
  // A pressured driver tolerates a small overspeed before braking.
  const delay=this.block||this.mist||this.side?0:(this.brakeRisk||0);
  if(dv>.25+.88*delay){brk=cl(dv*.42+.12,0,1);if(brk<.16)brk=0;}else{const need=cl((Va-v)*.55+.55,0,1);thr=need;}
  // friction circle on throttle: ease in while the car is still loaded sideways
  const latU=c.asst.arc>0?0:Math.abs(c.ay)/(mu*G);const rs=Math.max(c.w[2].sl,c.w[3].sl);if(thr>0&&!this.sl){thr*=1-.75*sm(.80,1.02,latU);if(rs>1.15&&!(c.asst.arc>0))thr*=cl(1-(rs-1.15)*1.6,.25,1);}
  {const ow=-de*Math.sign(kp||1)*(Math.abs(kp)>.006?1:0);thr*=1-.85*sm(.38,1.12,ow);if(ow>1.08&&v>12)brk=Math.max(brk,.14);/* below the pressure that throws the tail out: running wide is no moment for a slide */}
  if(Math.abs(c.beta)>.18&&!(c.asst.arc>0)){thr=Math.max(thr,this.sl?cl(.62+(V-v)*.12,.35,1):.35);brk*=this.sl?.15:.4;}
  if(v<4&&V>6){thr=1;brk=0;}
  thr*=cl(lv.pw*(1-(this.ease||0)),.45,1);
  // Never trade collision avoidance for a late brake.
  if(delay&&dv<3)brk*=1-.45*delay;
  if(this.block>0){thr=0;brk=Math.max(brk,this.block);}
  this.thrF+=(thr-this.thrF)*Math.min(1,dt/.05);this.brkF+=(brk-this.brkF)*Math.min(1,dt/.04);I.thr=this.thrF;I.brk=this.brkF<.03?0:this.brkF;I.hb=this.hbF;if(hb)I.thr=0;
  // ---- gears -----
  const g=this.auto.step(dt,c,I.thr,I.brk);if(g)c.shift(g,this.rnd()<lv.shift);
  return I;}
}
