// 天氣：什麼時候變陰、什麼時候下雨、颱風的風往哪裡吹、浪什麼時候打上來。只有數字，沒有畫面（畫面在 storm.js、sky.js、env.js）
// The weather as numbers only. Everything is worked out from a clock, so both cars, a friend's phone and the film afterwards live in the same weather.
import {SEA} from './surface.js'
const cl=(v,a,b)=>v<a?a:v>b?b:v,ease=x=>x*x*(3-2*x),sm=(a,b,x)=>ease(cl((x-a)/(b-a),0,1)),mix=(a,b,k)=>a+(b-a)*k,frac=x=>x-Math.floor(x)
const h1=n=>frac(Math.sin(n*12.9898+4.1)*43758.5453)

/** 四種選法。會變：自己放晴、變陰、下雨 */
export const ORDER=['auto','dry','rain','gale']
export const WXN={auto:'會變',dry:'晴',rain:'下雨',gale:'颱風'}
/** 雪地裡換一種說法 */
export const WXS={auto:'會變',dry:'放晴',rain:'下雪',gale:'風雪'}
export const wxName=(w,snow)=>(snow?WXS:WXN)[w]
/** which one is chosen. S.rain is the older switch: whoever sets only that one is obeyed */
export function wxOf(S){const w=S.wx,wet=w==='rain'||w==='gale';return ORDER.includes(w)&&wet===!!S.rain?w:S.rain?'rain':'dry'}
export function setWx(S,w){S.wx=w;S.rain=w==='rain'||w==='gale';return w}

/** 天氣怎麼輪流：[雲多厚, 雨多大, 最短幾秒, 最長幾秒, 接下來可能是哪幾種]。想讓雨下得更久、更常放晴，改這張表就好 */
export const SPELL={
 fine:   [0,  0,  48,85,['cloudy']],
 cloudy: [.78,0,  20,34,['drizzle','drizzle','pour','fine']],
 drizzle:[1,  .34,24,40,['pour','pour','clear']],
 pour:   [1,  1,  38,64,['drizzle','clear']],
 clear:  [.40,0,  16,26,['fine']],
}
/** 颱風：風眼每隔幾秒過來一次、待多久 */
export const EYE={every:290,from:196,last:36}
const STEP=.5,N=2400// twenty minutes, then it begins again

/** k: how far the sky has closed, r: how hard it rains, w: how wet the road is, g: how hard it blows; all 0..1. turn: 1, or -1 when the eye has passed and the wind comes from the other side */
export class Climate{
 constructor(mode='dry',seed=1){this.mode=mode;this.seed=seed|0||1;this.q={k:0,r:0,w:0,g:0,turn:1,eye:0};if(mode==='auto')this.draw()}
 /** the table of the changing weather: twenty minutes, twice a second */
 draw(){
  let u=this.seed;const R=()=>{u=(u*48271)%2147483647;return u/2147483647},K=this.K=new Float32Array(N+1),A=this.A=new Float32Array(N+1),W=this.W=new Float32Array(N+1)
  this.turns=[];let n='fine',left=SPELL.fine[2]*(.35+.5*R()),k0=0,k=0,r0=0,r=0,w=0
  for(let i=0;i<=N;i++){
   const near=N*STEP-i*STEP;if(near<130)n=near<100?'fine':'clear';// the end has to meet the beginning
   else if((left-=STEP)<=0){const L=SPELL[n][4];n=L[R()*L.length|0];left=SPELL[n][2]+(SPELL[n][3]-SPELL[n][2])*R();this.turns.push([i*STEP,n])}
   const S=SPELL[n];k0+=(S[0]-k0)*STEP/6;k+=(k0-k)*STEP/5;r0+=(S[1]*sm(.45,.9,k)-r0)*STEP/5;r+=(r0-r)*STEP/3.5
   const to=Math.min(1,r*1.35);w=to>w?w+(to-w)*STEP/10:Math.max(to,w-STEP*(.0085+.010*w)*(1+.7*(1-k)));
   K[i]=k;A[i]=r<.004?0:r;W[i]=w<.004?0:w
  }
 }
 /** a moment from which something happens within the next minute: for a race, which lasts only two */
 soon(seed=1){if(this.mode!=='auto')return 0;const L=this.turns.filter(q=>q[0]<1040&&(q[1]==='pour'||q[1]==='clear')),q=L[Math.floor(h1(seed)*L.length)]||[60];return Math.max(0,q[0]-8-18*h1(seed+3))}
 at(t){
  const q=this.q,m=this.mode;t=Math.max(0,t)
  if(m==='auto'){const x=(t%(N*STEP))/STEP,i=x|0,f=x-i,L=a=>a[i]+(a[Math.min(N,i+1)]-a[i])*f;q.k=L(this.K);q.r=L(this.A);q.w=L(this.W);q.g=0;return q}
  if(m==='gale'){
   const n=Math.floor(t/EYE.every),a=t-n*EYE.every,e=q.eye=sm(EYE.from,EYE.from+9,a)*(1-sm(EYE.from+EYE.last-7,EYE.from+EYE.last,a))
   q.turn=((n+(a>EYE.from+EYE.last/2?1:0))&1)?-1:1
   q.k=1-.5*e;q.r=(.70+.30*Math.sin(t*.083+1)*Math.sin(t*.031))*(1-e);q.w=1;q.g=(.86+.14*Math.sin(t*.047))*(1-.94*e);return q}
  q.k=q.r=q.w=m==='rain'?1:0;q.g=0;return q
 }
}

// ---- wind ------------------------------------------------------------------------------------------------------------------------------------
/** 陣風：每幾秒一陣、平常的風佔多少、最大推多用力（每秒每秒幾公尺） */
export const GUST={every:7.6,base:.26,push:3.5}
/** how hard it blows at this moment, 0..1.1: a gust swells, holds its breath and lets go; no two are alike */
export function gustAt(t,g=1){
 if(g<.01)return 0
 let s=0;const E=GUST.every,n0=Math.floor(t/E)
 for(let n=n0-1;n<=n0;n++){const a=t-n*E-2.2*h1(n),hold=.7+1.5*h1(n+.37),z=.58+.42*h1(n+.71);s=Math.max(s,z*sm(0,1.15,a)*(1-sm(1.15+hold,2.9+hold,a)))}
 return g*(GUST.base*(1+.35*Math.sin(t*1.31)+.2*Math.sin(t*3.17))+(1-GUST.base)*s)
}
/** does a gust begin within the next moments? For the ear and for the arrow on the glass */
export const swelling=(t,g)=>gustAt(t+.8,g)-gustAt(t,g)>.22*g
const OPEN={tunnel:0,street:.42,house:.5,plaza:.6,rock:.62,bank:.62,wall:.66,stone:.7,block:.82,rail:.88,pipe:.88,curb:.75,bridge:1.12}
/** how open every metre of the road lies: nothing in a tunnel, everything on a bridge and beside the sea */
export function openness(t){
 if(t.open)return t.open
 const n=t.n,a=new Float32Array(n),b=new Float32Array(n),L=t.L,K=t.of||t.kit||{},T=K.tuns||(K.tun?[K.tun]:[]),flip=!!t.fwd,at=q=>flip?[L-q[1],L-q[0]]:q
 for(let i=0;i<n;i++){const l=OPEN[t.types[t.tl[i]]]??.7,r=OPEN[t.types[t.tr[i]]]??.7;a[i]=.35*Math.min(l,r)+.65*Math.max(l,r)}
 for(const z of coast(t))for(let i=Math.max(0,z.a|0);i<Math.min(n,z.b);i++)a[i]=Math.max(a[i],1)
 for(const q of T){const[x,y]=at(q);for(let i=Math.max(0,x|0);i<Math.min(n,y);i++)a[i]=0}
 let s=0;const R=9;for(let i=-R;i<n;i++){s+=a[cl(i+R,0,n-1)]-(i-R-1>=0?a[i-R-1]:0);if(i>=0)b[i]=s/(2*R+1)}
 for(let i=0;i<n;i++)if(b[i]>1.12)b[i]=1.12
 return t.open=b
}
/** the stretches where the sea can reach the road, in the direction one drives. kit.coast: [from, to, side (1 right), how far beyond the edge of the road the wall stands, how high above the water] */
export function coast(t){if(t.sea_)return t.sea_;const L=t.L,flip=!!t.fwd;return t.sea_=((t.kit||{}).coast||[]).map(([a,b,sd,out,h,o])=>flip?{a:L-b,b:L-a,sd:-sd,out,h,...o}:{a,b,sd,out,h,...o})}
/** low places where the water stands */
export function pools(t){if(t.low_)return t.low_;const L=t.L,flip=!!t.fwd,P=((t.kit||{}).flood||[]).map(s=>flip?L-s:s);while(P.length<4)P.push(-999);return t.low_=P.slice(0,4)}
export const POOL=34
export function flood(t,s,k){if(!(k>0))return 0;let m=9;for(const p of pools(t))m=Math.min(m,Math.abs(s-p)/POOL);return m<1?k*(1-sm(.42,1,m)):0}
/** the way the wind blows over this road, as an angle in the world (x east, z south): from the sea, or square across the longest bridge */
export function bearing(t){
 if(t.wind_!==undefined)return t.wind_
 const B=t.fwd||t;if(B!==t)return t.wind_=bearing(B)
 const Z=(B.kit&&B.kit.coast||[]).filter(z=>!z[5]||!z[5].calm)[0];let s,sd
 if(Z){s=(Z[0]+Z[1])/2;sd=Z[2]}else{let m=0;s=B.L*.5;sd=1;for(const[a,b]of B.bridges||[])if(b-a>m){m=b-a;s=(a+b)/2}}
 const th=B.th_(s);// from the side of the water to the other one, a little along the road
 return t.wind_=Math.atan2(Math.cos(th),-Math.sin(th))+(sd>0?Math.PI:0)+.32
}
const D={x:1,z:0}
export function windDir(t,q,time,o=D){const a=bearing(t)+.30*Math.sin(time*.023)+(q.turn<0?Math.PI:0);o.x=Math.cos(a);o.z=Math.sin(a);return o}
/** what the wind does to a car at s: metres per second squared to the right (a valley turns the wind across the road, so there is always a good part of it from the side) */
export function sideWind(t,s,time,q){
 if(!(q.g>.01))return 0
 const o=windDir(t,q,time),th=t.th_(s),lat=-Math.sin(th)*o.x+Math.cos(th)*o.z,open=openness(t)[cl(s|0,0,t.n-1)]
 return GUST.push*open*gustAt(time,q.g)*Math.sign(lat||1)*(.45+.55*Math.abs(lat))
}

// ---- the sea comes over the wall -------------------------------------------------------------------------------------------------------------
/** 大浪和瘋狗浪。every 幾秒一道、rogue 瘋狗浪隔幾秒、warn 海先退下去到它打上來幾秒、land 水花幾秒後落在路上、half 沿著路多寬、reach 從路邊往內打到幾公尺、push 往內側推多少、slick 少抓多少地、stay 水幾秒才退 */
export const SURGE={every:[1.5,2.7],rogue:[13,19],first:5,warn:3.7,
 big:{land:1.42,half:27,reach:9.5,push:7.4,slick:.42,stay:3.2},
 small:{land:SEA.land,half:13,reach:4.6,push:4.2,slick:.30,stay:2.0}}
const between=(a,k)=>a[0]+(a[1]-a[0])*k
export class Surge{
 constructor(t,rnd=Math.random){this.R=rnd;this.L=[];this.n=0;this.to(t);this.t1=0;this.t2=null}
 /** another direction, another list of places */
 to(t){if(this.t===t)return;if(this.t)for(const w of this.L){w.s=t.L-w.s;w.sd=-w.sd}this.t=t;this.Z=coast(t);this.t2=null}
 add(w){w.n=++this.n;w.hit=[];this.L.push(w);if(this.L.length>60)this.L.shift();return w}
 /** the car everybody looks at decides where the next one comes: a wave that nobody sees is not worth its water */
 step(dt,now,cars,g,ev){
  const c=cars[0],s=c.s,v=Math.max(6,c.spd||0);let Z=null;for(const z of this.Z)if(s>z.a-150&&s<z.b-10){Z=z;break}
  if(!Z||g<.35){this.t2=null}
  else{
   if(this.t2===null){this.t2=now+SURGE.first*(.5+.5*this.R())+Math.max(0,Z.a-s)/v;this.t1=now}
   if(now>=this.t1){this.t1=now+between(SURGE.every,this.R());const S=s+v*(1.1+2.7*this.R())+34*this.R();if(S>Z.a+6&&S<Z.b-6)this.add({at:now+.15+.5*this.R(),s:S,sd:Z.sd,z:Z,size:.62+.38*this.R(),big:0})}
   if(!Z.calm&&now>=this.t2){const S=s+v*(SURGE.warn+SURGE.big.land)+6;if(S>Z.a+15&&S<Z.b-15){this.t2=now+between(SURGE.rogue,this.R());const w=this.add({at:now+SURGE.warn,s:S,sd:Z.sd,z:Z,size:1,big:1});ev&&ev.push({t:'rogue',s:S,sd:Z.sd,in:SURGE.warn})}else this.t2=now+1.2}
  }
  for(let i=0;i<cars.length;i++){const C=cars[i];if(!C)continue;let gk=1,wet=0
   for(const w of this.L){const x=now-w.at-(w.big?SURGE.big:SURGE.small).land;if(x<-.3||x>9)continue;const o=this.touch(w,C,x);if(!o)continue
    if(o.push){const a=this.t.th_(C.s),q=-w.sd*o.push*dt;C.vx-=Math.sin(a)*q;C.vz+=Math.cos(a)*q;if(!w.hit[i]&&o.k>.22){w.hit[i]=1;C.ev.push({t:'surf',v:cl(o.k*(w.big?1.12:.92),0,1.1),spd:C.spd,big:w.big,sd:w.sd})}}
    gk=Math.min(gk,1-o.slick);wet=Math.max(wet,o.wet)}
   C.gk=gk;C.wash=wet}
 }
 /** what this wave does to this car x seconds after it came down */
 touch(w,C,x){
  const A=w.big?SURGE.big:SURGE.small,l=1-sm(A.half*.62,A.half,Math.abs(C.s-w.s));if(l<=0||(w.z&&w.z.calm))return null
  const t=this.t,edge=t.lim(C.s,w.sd>0)*w.sd,in_=(edge-C.d)*w.sd,k=l*w.size*(1-sm(A.reach*.5,A.reach,in_));if(k<=.01)return null
  const p=x<.55?sm(-.16,.02,x)*(1-sm(.16,.55,x)):0,f=x<0?0:Math.exp(-x/A.stay*1.6)*(1-sm(A.stay,A.stay*1.8,x))
  return{k,push:p*k*A.push*(C.spd>4?1:0),slick:A.slick*k*f,wet:k*f}
 }
 /** how much of the sea still runs over the road at (s) — for the picture */
 list(now){return this.L.filter(w=>now-w.at>-SURGE.warn-.1&&now-w.at<5.5)}
}
/** what the typhoon does to a car: the gust pushes, standing water holds it back. C.sky {q, t}, C.steady: how much of the push he takes out by himself */
export function weigh(C,dt,spd){
 const S=C.sky,q=S.q,t=C.tr,s=C.loc.s,a=sideWind(t,s,S.t,q)*(C.steady??1);C.wind=a;if(spd<3)return
 const h=t.th_(s);C.vx-=Math.sin(h)*a*dt;C.vz+=Math.cos(h)*a*dt
 const f=flood(t,s,q.g);if(f>.35&&!C.wade){C.wade=1;if(spd>7)C.ev.push({t:'pool',v:spd})}else if(f<.1)C.wade=0;if(f>.05){const d=f*(.4+3.0*cl(spd/24,0,1.5)**2)*dt/spd;C.vx-=C.vx*d;C.vz-=C.vz*d}
}
