// 路上的車：計程車、小發財、公車、垃圾車、砂石車、一般人的車。照路走、看號誌、跟著前車、轉彎讓人；被撞到就照自己的重量被推開、打轉，停下來打雙黃燈，過一陣子再開走
// The cars other people drive. Pure logic, runs headless too. They live on the road as the file has it (never turned round): s and side always mean the same place.
import {collide,separateCars} from './sim.js'
import {projectStreet,projectHull} from './open.js'
import {Walkers} from './walkers.js'
import {DOOR} from './street-door.js'
const PI=Math.PI,cl=(v,a,b)=>v<a?a:v>b?b:v,wrap=a=>{while(a>PI)a-=2*PI;while(a<-PI)a+=2*PI;return a},sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)}
/** L 長　W 寬　H 高　m 公斤　R 輪胎半徑（公尺）　f 前輪軸在車子正中間前面幾公尺　wb 前後輪距　v 開多快（比一般車）　a 起步　n 多常見　big 只走大路 */
export const KIND={
 sedan:  {quick:1,L:4.66,W:1.80,H:1.49,x0:-.053,m:1420, f:1.39,R:.322,wb:2.68,v:1,   a:2.2,n:5},
 taxi:   {quick:1,L:4.66,W:1.80,H:1.62,x0:-.053,m:1450, f:1.39,R:.322,wb:2.68,v:1.08,a:2.6,n:4},
 suv:    {quick:1,L:4.56,W:1.86,H:1.68,x0:.046, m:1720, f:1.37,R:.352,wb:2.84,v:1,   a:2.0,n:4},
 hatch:  {L:4.01,W:1.72,H:1.49,x0:.037, m:1080, f:1.22,R:.3,wb:2.51,v:.96, a:2.1,n:4},
 van:    {L:4.73,W:1.76,H:2.00,x0:.005, m:1650, f:1.385,R:.308,wb:2.78,v:.94,a:1.8,n:3},
 truck:  {L:4.37,W:1.66,H:1.98,x0:-.121,m:1500, f:1.40,R:.285,wb:2.42,v:.90, a:1.7,n:5},
 bus:    {L:10.59,W:2.50,H:3.23,x0:.108,m:11800,f:2.59,R:.48,wb:5.42,v:.80, a:1.1,n:1.3,big:1},
 garbage:{L:8.87,W:2.50,H:3.30,x0:-.349,m:12500,f:2.80,R:.52,wb:4.90,v:.62, a:.9, n:.9,big:1},
 dumper: {L:8.45,W:2.52,H:3.30,x0:-.139,m:21000,f:2.59,R:.52,wb:4.90,v:.85, a:.9, n:1,big:1},
 moto:   {L:1.89,W:.69,H:1.69,x0:-.066,m:190,  f:.711,R:.225,wb:1.19,v:1.06,a:2.9,n:7,two:1},
 scoot:  {L:1.89,W:.69,H:1.69,x0:-.066,m:185,  f:.711,R:.225,wb:1.19,v:.94, a:2.4,n:7,two:1},
 /* 第二包（data/cars/street2.png）。wild: 只在地圖點名的地方出現 */
 reefer:   {L:4.38,W:1.72,H:2.33,x0:-0.117,m:2300,f:1.37,R:.285,wb:2.50,v:.88, a:1.6,n:1.2,tall:1},
 veg:      {L:4.38,W:1.68,H:1.98,x0:-0.117,m:2400,f:1.37,R:.285,wb:2.50,v:.82, a:1.4,n:.7,tall:1},
 canvas:   {L:4.38,W:1.68,H:2.08,x0:-0.117,m:2100,f:1.37,R:.285,wb:2.50,v:.88, a:1.6,n:1.6,tall:1},
 pickup:   {L:4.56,W:1.89,H:1.66,x0:0.046,m:2050,f:1.37,R:.352,wb:2.84,quick:1,v:1,   a:1.9,n:1.6},
 farm:     {L:3.75,W:1.45,H:1.68,x0:-0.137,m:1250,f:1.32,R:.31,wb:2.16,v:.34, a:.9, n:1,wild:1},
 reeferL:  {L:8.47,W:2.5,H:3.59,x0:-0.152,m:15500,f:2.60,R:.52,wb:4.90,v:.84, a:.95,n:.35,big:1},
 lorry:    {L:8.5,W:2.53,H:3.3,x0:-0.167,m:17000,f:2.62,R:.52,wb:4.90,v:.84, a:.9, n:.5,big:1},
 mixer:    {L:8.86,W:2.5,H:3.76,x0:-0.344,m:24000,f:2.79,R:.52,wb:4.90,v:.78, a:.8, n:.45,big:1},
 container:{L:8.5,W:2.5,H:3.8,x0:-0.167,m:22000,f:2.62,R:.52,wb:4.90,v:.82, a:.85,n:.35,big:1},
 coach:    {L:10.59,W:2.51,H:3.53,x0:0.108,m:14500,f:2.59,R:.48,wb:5.42,v:.90, a:1.1,n:.45,big:1},
 amb:      {L:4.73,W:1.77,H:2.06,x0:0.005,m:2350,f:1.39,R:.308,wb:2.78,quick:1,v:1.12,a:2.2,n:.18,tall:1},
 police:   {L:4.66,W:1.8,H:1.56,x0:-0.053,m:1480,f:1.39,R:.322,wb:2.68,quick:1,v:.86,a:2.3,n:.28},
}
/** 車子的顏色（一般人買的那幾種） */
export const PAINT=[[.46,.46,.45],[.46,.46,.45],[.36,.37,.38],[.17,.175,.185],[.022,.023,.027],[.022,.023,.027],[.26,.014,.012],[.022,.045,.135],[.17,.14,.095],[.050,.095,.085]]
const FIRM=[[.014,.070,.25],[.56,.56,.55],[.014,.070,.25],[.012,.105,.060],[.27,.018,.012],[.50,.27,.010]]
export const HUE={reefer:FIRM,veg:FIRM.slice(0,4),canvas:FIRM,reeferL:FIRM,lorry:FIRM,mixer:FIRM,container:FIRM,coach:[.60,.60,.58],amb:[.62,.62,.60],police:[.62,.62,.60],farm:[[.42,.080,.012],[.27,.020,.010],[.012,.105,.060]],taxi:[.62,.29,.002],truck:[.014,.070,.25],garbage:[.60,.31,.003],bus:[.008,.12,.27],dumper:[.27,.016,.010]}
const BIKE=[[.56,.56,.54],[.026,.027,.03],[.33,.018,.014],[.030,.075,.21],[.30,.31,.32],[.50,.36,.20],[.07,.16,.13],[.45,.17,.17]]
/** 紅綠燈幾秒：大路綠、黃、全紅、小路綠、黃、全紅 */
export const PHASE=[15,3,1.6,8.5,3,1.6],CYCLE=PHASE.reduce((a,b)=>a+b,0)
/** 0 綠 1 黃 2 紅，還剩幾秒。side：小路那一邊 */
export function lightAt(time,off,side){let x=((time+off)%CYCLE+CYCLE)%CYCLE,i=0;while(x>=PHASE[i]){x-=PHASE[i];i++}const left=PHASE[i]-x;if(!side)return i===0?[0,left]:i===1?[1,left]:[2,left+PHASE.slice(i+1).reduce((a,b)=>a+b,0)];return i===3?[0,left]:i===4?[1,left]:[2,i<3?left+PHASE.slice(i+1,3).reduce((a,b)=>a+b,0):left+PHASE[0]+PHASE[1]+PHASE[2]]}
const BRAKE=3.2,GAP=2.1,LOOK=46,FLAG={brake:1,left:2,right:4,head:8,back:16,roof:32,beacon:64}
export {FLAG}
// Start a planned turn with a visible flash, including in daylight.
// Keep the left and right hazard lamps together. The car's number
// sets their phase if a collision took the car off its planned route.
export function lampFlags(b,time){
 const flags=b.flags,signal=flags&(FLAG.left|FLAG.right)
 if(!signal)return flags
 const age=b.mode==='road'&&b.signal!=null?b.t-b.signal:time+(b.no%23)*(.84/23)
 return age%.84<.44?flags:flags&~(FLAG.left|FLAG.right)
}
let seq=1
/** how far before the middle of a junction the bumper stops at red */
export const stopAt=(m,dir,K)=>m.own?m.u+(K.two?.35:.6):m.h+(dir>0?m.x0:m.x1)+(K.two?5.4:8.9)
class Body{
 constructor(kind,rnd){const K=KIND[kind];this.kind=kind;this.K=K;this.id=seq++;this.sp={L:K.L,W:K.W,m:K.m,id:'*'};this.Iz=K.m*(K.L*K.L+K.W*K.W)/12*1.05;this.x=this.z=this.y=this.psi=this.vx=this.vz=this.r=0;this.v=0;this.pit=this.rol=0;this.pv=this.rv=0;this.spin=0;this.steer=0;this.flags=0;this.dents=[];this.hurt=0;this.lamp=15;/* the four corners whose lamps still work */this.mode='road';this.t=0;this.wait=0;this.acc=0;this.gone=false
  const hue=HUE[kind];this.paint=hue?Array.isArray(hue[0])?hue[rnd()*hue.length|0]:hue:(K.two?BIKE[rnd()*BIKE.length|0]:PAINT[rnd()*PAINT.length|0]);this.temper=.88+.26*rnd();this.blink=0;this.rx=this.rz=0;this.no=1000+rnd()*8999|0}
 get spd(){return this.mode==='road'||this.mode==='back'?this.v:Math.hypot(this.vx,this.vz)}
}
// The painted scooter lane ends before a short taper. Give traffic room
// to merge over a few vehicle lengths. Sample it once along the main road
// in both directions, independent of the player's speed or position.
function laneTaper(t){
 const end=Math.ceil(t.P?.[0][1]??t.L)
 const width=new Float32Array(end+1)
 let w=Infinity
 for(let i=0;i<=end;i++){
  // The road flares out behind the mouth of the tunnel. Its outer
  // shoulders are still shielded by the portals, even at the wide end.
  const portal=t.types[t.tl[i]]==='tunnel'&&t.types[t.tr[i]]==='tunnel'
  const span=(t.hl[i]+t.hr[i])*.5
  width[i]=w=Math.min(span,portal?5.78:Infinity,w+.082)
 }
 for(let i=end-1;i>=0;i--)width[i]=Math.min(width[i],width[i+1]+.082)
 return width
}
/** the streets as those see them who live there */
export class Streets{
 constructor(t){this.t=t;this.taipei=t.kit?.id==='tp';this.taper=t.kit?.id==='kh'||t.kit?.id==='tnn'||t.kit?.id==='cyi'||t.kit?.id==='tpe'||t.kit?.id==='tch'?laneTaper(t):null;const P=this.P=(t.P||[[0,t.L]]).map(([a,b],i)=>i?[a,b]:[a,b+(t.ext||0)]).map(([a,b],i)=>({i,a,b,len:b-a,hw:(t.hl[(a+b)/2|0]+t.hr[(a+b)/2|0])/2,out:[],dead:false}));for(const q of P)q.thin=!!q.i&&q.hw<2.95/* an alley: only two wheels come through here */
  this.M=(t.info&&t.info.mouths||[]).map(([s,sd,h,p,u=3.0,x0=0,x1=0])=>{/* u: from the end of the side street back to its stop line; x0, x1: how much further its corners reach along the main road, before and behind */const m={s:t.far(s),sd,h,p:t.far(p),u,x0,x1};m.on=t.P?t.pi[m.s|0]:0;m.of=t.pi[m.p|0];m.end=Math.abs(m.p-P[m.of].a)<4?0:1;return m});
  for(const m of this.M){P[m.on].out.push(m);P[m.of].out.push({...m,own:1})}
  for(const q of P)if(q.i)q.dead=q.out.filter(m=>m.own).length<2
  /* a roundabout: round the island everybody goes the same way. Half of it is a stretch of the main road (a to b), the other half a street of its own (j) */
  /* 圓環：一座城可以有好幾個。on：圓環的另外半圈在哪一條路上（大路是 0） */this.rings=(t.P&&t.kit&&t.kit.ring?[].concat(t.kit.ring):[]).filter(R=>P[R.j]).map(R=>{const O=P[R.j].out.filter(m=>m.own);return{on:0,...R,from:O.find(m=>!m.end),to:O.find(m=>m.end)}});this.ring=this.rings[0]||null
  // where lights hang: [chainage of the main road (as the file counts), offset of the cycle]
  this.S=((t.info&&t.info.lights)||(t.kit&&t.kit.lights)||[]).map(([s,off])=>{const S=t.far(s);let m=null,b=14;for(const q of this.M){const d=Math.abs(q.s-S);if(q.on===t.pi?.[S|0]||!t.pi){if(d<b){b=d;m=q}}}return{s:S,off,m}});for(const l of this.S)if(l.m)l.m.light=l}
 /** how far right of the middle one drives */
 off(j,s,K){
  const t=this.t,w=(t.at(t.hl,s)+t.at(t.hr,s))/2
  const one=w>4.2?Math.min(w-1.7,w*.5):Math.max(.95,Math.min(w-1.15,w*.49))
  if(this.oneway(j,s))return K?.two?w-.95:K?.quick?-w*.22:w*.34
  if(this.taper&&!j){
   const a=this.taper,i=cl(Math.floor(s),0,a.length-2)
   const span=a[i]+(a[i+1]-a[i])*cl(s-i,0,1)
   // At 10 m the divider extends to 1.85 m. The through lanes
   // divide at 4.15 m and scooters run outside the 7.35 m line.
   if(K?.two)return span-1.08-.26*sm(7.5,10,span)
   if(K?.quick){
    const inner=1.61+.23*(span-6)*sm(6,7,span)
    return inner+(2.99-inner)*sm(8.35,9.95,w)
   }
   return 3.35+.55*(span-5.6)-.22*sm(6.6,8.6,span)*(1-sm(8.6,10,span))
  }
  // Keep right on clear, broad stretches of Taipei's quay and on
  // the last straight. No invitation to pass in the market, at the
  // temple junction, or where the kerb runs into a crossing.
  if(this.taipei&&!j&&K&&w>5.2){
   const quay=sm(874,919,s)*(1-sm(1196,1242,s))
   const straight=sm(4440,4480,s)*(1-sm(4590,4634,s))
   const share=Math.max(quay,straight)
   if(share){
    const start=K.two?Math.min(one+1.25,w-.62):one
    const right=K.two?w-.94:w-K.W*.5-(quay?.81:1.04)
    return start+(right-start)*share
   }
  }
  // The 7 m pinch at the foot of the Taipei flyover still fits
  // two lanes. Don't sweep both streams into the same slot there.
  const through=this.taipei&&!j&&w<7.4&&s>=2820&&s<=2890
  if(through){
   // Ease the path in before the kerb pinches. Front wheels steer,
   // but the rear axle of a bus still takes another 5.4 m to follow.
   const blend=sm(2843,2862,s)*(1-sm(2868,2886,s))
   const width=w+(6.34-w)*blend
   return K?.two?width-.95:(width-.27)*(K?.quick?.25:.75)
  }
  const k=sm(5.9,6.7,w)
  // The wide boulevards in Kaohsiung have a separate scooter lane.
  const boulevard=sm(9,9.6,w)
  const m=one+((w-.27)*(K?.quick?.25:.75)*(1-boulevard)+(K?.quick?2.6:K?.big?5.88:5.75)*boulevard-one)*k
  return K?.two?Math.max(m,Math.min(m+1.25,w-(k>.5?.95:.62))):m
 }
 /** may one only drive onward here, never back? */
 oneway(j,s){return this.rings.some(R=>j===R.j||j===R.on&&s>R.a&&s<R.b)}
 /** is street j the half of a round that has a name of its own */
 round(j){return this.rings.some(R=>R.j===j)}
 limit(j,s){if(j)return this.P[j].thin?5.4:7.6;const t=this.t,ty=t.typeAt(s,true),tl=t.typeAt(s,false);return ty==='street'||tl==='street'?10.8:ty==='curb'||tl==='curb'?12.2:13.4}
 // Road speed, m/s. The same target is used at spawn and in motion.
 // Do not read the player's controls, distance or time to collision.
 pace(j,s,K){
  const base=this.limit(j,s)*K.v
  if(j||!this.taipei||K.two)return base
  const express=sm(1324,1588,s)*(1-sm(2585,2798,s))
  if(!express)return base
  const target=K.quick?20.5:K.big?16.8:16.3
  return base+(target*K.v-base)*express
 }
 /** the lane: place and heading of somebody who drives at s in direction dir */
 lane(j,s,dir,o,d0){const t=this.t,d=dir*(d0??this.off(j,s)),q=t.pos(s,d,0,o);o.psi=q.th+(dir<0?PI:0);return o}
}
const A={},Bq={},C={}
// One contact may have pushed the player towards a car already
// processed this tick. Skip the pair sweep when nobody can touch.
function nearbyCars(near,p,contact,chain){
 if(chain)return true
 if(!contact)return false
 let one=false
 for(const b of near){
  if(b.gone||b.K.two)continue
  const dx=p.x-b.x,dz=p.z-b.z,r=b.K.L/2+3.4
  if(dx*dx+dz*dz>r*r)continue
  if(one)return true
  one=true
 }
 return false
}
function syncRoad(t,p){
 t.locate(p.x,p.z,p.loc.s,p.loc)
 p.s=p.loc.s;p.d=p.loc.d
}
export class Traffic{
 /** t: the road, never turned round; o: {n, rnd, hide, land} */
 constructor(t,o={}){this.t=t;this.net=new Streets(t);this.rnd=o.rnd||Math.random;this.want=o.n??12;this.kinds=o.kinds||null;this.L=[];this.ev=[];this.time=0;this.acc=0;this.land=o.land||t.land||null;this.hide=o.hide||null;this.cool=0;this.tick=0;this.near=[];this.mix=o.mix||{};this.areas=o.areas||null;this.walk=this.net.S.some(l=>l.m)?new Walkers(t,this.net,this.rnd):null}
 clear(){this.L.length=this.near.length=this.ev.length=0}
 /** which kinds belong here. areas: [from, to, {kind: how many times as common}] along the road, side streets by their name */
 local(j,s){for(const[a,b,m]of this.areas)if(typeof a==='number'?j===0&&s>=a&&s<b:j>0)return m;return this.mix}
 pick(big,j=0,s=0){const thin=this.net.P[j]?.thin;const m=this.areas?this.local(j,s):this.mix,E=Object.entries(KIND).filter(([k,K])=>(big||!K.big)&&(!thin||K.two)&&(m[k]??(K.wild?0:1))>0);let w=this.rnd()*E.reduce((a,[k,K])=>a+K.n*(m[k]??(K.wild?0:1)),0);for(const[k,K]of E)if((w-=K.n*(m[k]??(K.wild?0:1)))<=0)return k;return'sedan'}
 /** put one on the road */
 add(kind,j,s,dir,v){const b=new Body(kind,this.rnd),K=b.K,o=this.net.lane(j,s,dir,A,this.net.off(j,s,K));b.seg={j,dir,s};b.d=this.net.off(j,s,K);b.v=v??this.net.pace(j,s,K)*.8;/* the light ahead is not green: he is braking for it already */if(v===undefined)for(const m of this.net.P[j].out){const l=m.light;if(!l||m.own&&(m.end?1:-1)!==dir)continue;const d=dir*((m.own?m.p:m.s)-s)-stopAt(m,dir,K)-(K.L/2-K.f);if(d>-3&&d<60&&lightAt(this.time,l.off,m.own)[0])b.v=Math.min(b.v,Math.sqrt(5*Math.max(0,d-1)))}const r=s-dir*K.wb,q=this.net.lane(j,r,dir,Bq,b.d);b.rx=q.x;b.rz=q.z;this.pose(b,o,1e-3);b.y=this.ground(b);b.fresh=1;this.lit(b);this.L.push(b);return b}
 /** the body hangs between the front wheels, which follow the lane, and the back wheels, which are dragged along */
 pose(b,o,dt){const K=b.K;let dx=o.x-b.rx,dz=o.z-b.rz;const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;b.rx=o.x-dx*K.wb;b.rz=o.z-dz*K.wb;const p=Math.atan2(dz,dx);b.r=dt>0?cl(wrap(p-b.psi)/dt,-2,2):0;b.psi=p;b.x=o.x-dx*K.f;b.z=o.z-dz*K.f;b.vx=dx*b.v;b.vz=dz*b.v;b.steer+=(cl(wrap(o.psi-p),-.62,.62)-b.steer)*Math.min(1,dt*8);b.th=o.th??b.th??0}
 ground(b){const t=this.t,j=b.seg?b.seg.j:0;if(this.land&&!(t.deck&&t.deck[b.s0|0])&&(b.mode!=='road'||b.turn))return this.land.y(b.x,b.z);const o=t.locate(b.x,b.z,b.s0??(b.seg?b.seg.s:0),C);b.s0=o.s;b.d0=o.d;return t.pos(o.s,cl(o.d,-t.at(t.hl,o.s),t.at(t.hr,o.s)),0,Bq).y}
 // ---- the way ahead --------------------------------------------------------------------------------------------------------------------
 /** points along the way in front of the bumper: [x,z,heading,metres] */
 ahead(b,W){const N=this.net,K=b.K;let n=0,g=b.turn,s=b.seg.s,j=b.seg.j,dir=b.seg.dir,u=g?g.u:0;const nose=K.L/2-K.f;const reach=Math.min(LOOK,9+b.v*2.6);
  for(let m=1;m<=reach+nose&&n<15;m+=m<10?2:4){let o;if(g){const q=u+m;if(q<g.len)o=along(g,q,A);else{const S=g.to.s+g.to.dir*(q-g.len);o=N.lane(g.to.j,S,g.to.dir,A,N.off(g.to.j,S,K))}}else{const S=s+dir*m;if(b.plan&&dir*(b.plan.s0-S)<0){const q=dir*(S-b.plan.s0);o=q<b.plan.len?along(b.plan,q,A):N.lane(b.plan.to.j,b.plan.to.s+b.plan.to.dir*(q-b.plan.len),b.plan.to.dir,A,N.off(b.plan.to.j,b.plan.to.s,K))}else o=N.lane(j,S,dir,A,b.over&&dir*(b.over.s-S)>0?N.off(j,S,K)+b.over.k+(b.d-N.off(j,s,K)-b.over.k)*Math.max(0,1-m/9):b.d)}
   const w=W[n]||(W[n]=[0,0,0,0]);w[0]=o.x;w[1]=o.z;w[2]=o.psi;w[3]=m-nose;n++}return n}
 /** a way round a corner */
 /* something long looks first how it gets round: it swings out as far as this corner needs, no more */
 curve(b,m,from,to){if(!b.K.big||!to.own||!this.t.land)return this.curve_(b,m,from,to,4,4);let best=null,most=-9;for(const[c,e]of[[4,4],[2.6,5],[5.4,5.4],[2,6.5]]){const q=this.curve_(b,m,from,to,c,e),r=this.room_(b,q);if(r>most+.02){most=r;best=q}if(r>.25)break}return best}
 /** how much room the body has all the way round a curve */
 room_(b,q){const K=b.K,L=this.t.land,g=q.from,s=q.s0-g.dir*K.wb,A=this.net.lane(g.j,s,g.dir,{},this.net.off(g.j,s,K));let rx=A.x,rz=A.z,m=9;for(let i=1;i<q.n*2-1;i++){const j=i>>1,f=(i&1)*.5,x=q.X[j]+(f?(q.X[j+1]-q.X[j])*f:0),z=q.Z[j]+(f?(q.Z[j+1]-q.Z[j])*f:0),dx=x-rx,dz=z-rz,l=Math.hypot(dx,dz)||1,c=dx/l,n=dz/l;rx=x-c*K.wb;rz=z-n*K.wb;const cx=x-c*K.f,cz=z-n*K.f;for(const u of[-.5,-.25,0,.25,.5])for(const w of[-.5,.5])m=Math.min(m,L.sd(cx+c*u*K.L-n*w*K.W,cz+n*u*K.L+c*w*K.W))}return m}
 curve_(b,m,from,to,c_,e_){/* from: on which road it is now, to: which road it wants */const N=this.net,t=this.t,h=from.hw??m.h,c=(from.own?5.2:4.6+m.h)+(b.K.big?c_:0),e=(to.own?6.2:5.0+m.h)+(b.K.big?e_:0)
  const S0=from.s-from.dir*c,S1=to.s+to.dir*e,a=N.lane(from.j,S0,from.dir,{},N.off(from.j,S0,b.K)),z=N.lane(to.j,S1,to.dir,{},N.off(to.j,S1,b.K)),L=Math.hypot(z.x-a.x,z.z-a.z)*.46,p=[a.x+Math.cos(a.psi)*L,a.z+Math.sin(a.psi)*L],q=[z.x-Math.cos(z.psi)*L,z.z-Math.sin(z.psi)*L],n=15,X=new Float32Array(n),Z=new Float32Array(n),U=new Float32Array(n)
  for(let i=0;i<n;i++){const u=i/(n-1),v=1-u;X[i]=v*v*v*a.x+3*v*v*u*p[0]+3*v*u*u*q[0]+u*u*u*z.x;Z[i]=v*v*v*a.z+3*v*v*u*p[1]+3*v*u*u*q[1]+u*u*u*z.z;U[i]=i?U[i-1]+Math.hypot(X[i]-X[i-1],Z[i]-Z[i-1]):0}
  return{X,Z,U,n,len:U[n-1],u:0,s0:S0,to:{j:to.j,dir:to.dir,s:S1},turn:Math.sign(wrap(z.psi-a.psi)),m,from:{j:from.j,dir:from.dir}}}
 /** what to do at the next corner */
 think(b){if(b.plan||b.turn||b.halt)return;const N=this.net,g=b.seg,p=N.P[g.j],big=b.K.big;for(const m of p.out){const s=m.own?m.p:m.s,d=g.dir*(s-g.s);if(d<12||d>44||b.last===m.s+m.of*1e5)continue
   if(N.round(m.of)&&!m.own){/* against the stream he goes round by the other half; nobody turns into it any other way */if(g.dir>0||m.end)continue;b.plan=this.curve(b,m,{j:g.j,s:m.s,dir:g.dir,hw:m.h},{own:1,j:m.of,s:m.p,dir:1});b.plan.must=1;b.last=m.s+m.of*1e5;return}
   if(m.own){/* my street ends there */if((m.end?1:-1)!==g.dir)continue;const o=N.P[m.on],w=N.round(m.of)?-1:N.oneway(m.on,m.s)?1:this.rnd()<.55?m.sd:-m.sd;/* right turn out, or left across */b.plan=this.curve(b,m,{own:1,j:g.j,s:m.p,dir:g.dir},{j:m.on,s:m.s,dir:w});b.plan.give=N.round(m.of)?0:1;/* out of the round the road ahead is his alone */b.last=m.s+m.of*1e5;return}
   const q=N.P[m.of];b.last=m.s+m.of*1e5;if(q.dead||big&&q.hw<4.3||q.thin&&!b.K.two||this.rnd()>(g.j?.45:this.t.at(this.t.hl,m.s)+this.t.at(this.t.hr,m.s)>12.2?.46:.24))continue;const left=g.dir*m.sd<0;if(left&&b.K.two)continue;/* two wheels do not cut across from the kerb */if(!g.j&&this.t.at(this.t.hl,m.s-g.dir*20)+this.t.at(this.t.hr,m.s-g.dir*20)>12.2&&left!==!!b.K.quick)continue;/* two lanes: left from the inner one, right from the outer */b.plan=this.curve(b,m,{j:g.j,s:m.s,dir:g.dir,hw:m.h},{own:1,j:m.of,s:m.p,dir:m.end?-1:1});b.plan.cross=left?1:0;return}}
 // ---- one step of thought and driving --------------------------------------------------------------------------------------------------
 drive(b,dt,all){const N=this.net,K=b.K,t=this.t,g=b.seg;b.t+=dt;this.think(b)
  let vmax=N.pace(g.j,g.s,K)*b.temper,a=1e9;const W=this.W||(this.W=[]),n=this.ahead(b,W)
  // bends
  for(let i=1;i<n;i++){const k=Math.abs(wrap(W[i][2]-W[i-1][2]))/Math.max(1,W[i][3]-W[i-1][3]);if(k>.004){const v=Math.sqrt((K.big?1.5:2.3)/k+2*BRAKE*.6*Math.max(0,W[i][3]));if(v<vmax)vmax=v}}
  if(b.plan&&!b.turn){const d=g.dir*(b.plan.s0-g.s),v=Math.sqrt((K.big?9:16)+2*1.9*Math.max(0,d));vmax=Math.min(vmax,v)}if(b.turn)vmax=Math.min(vmax,K.big?3.4:4.9)
  // who is in the way
  let merge=0;
  let gap=1e9,dv=0,who=null;for(const q of all){if(q===b||q.gone)continue;const dx=q.x-b.x,dz=q.z-b.z,R=LOOK+8;if(dx*dx+dz*dz>R*R||Math.abs((q.yb??q.y)-b.y)>2.6)continue;const c=Math.cos(b.psi),s=Math.sin(b.psi);if(dx*c+dz*s<-1-(q.sp.L>5?q.sp.L/2:0))continue;const qc=Math.cos(q.psi),qs=Math.sin(q.psi),sq=b.turn&&b.wait>4&&!q.me/* half round the corner and the other one waits for him: he squeezes by */,l=q.sp.L/2+(sq?.12:.5),w=q.sp.W/2+K.W/2+(sq?-.02:b.wait>5?.10:K.two||q.K&&q.K.two?.17:.32)+(q.turn&&q.turn.from.j!==g.j&&!b.turn&&(q.spd||0)>.3?.9:0)+(q.man?/* on foot, he may take another step */.12+Math.min(1.5,(q.spd||0)*.75):0)
   // A narrowing may no longer fit two vehicles side by side. When
   // paths converge, the trailing NPC yields gradually. Never intervene
   // on the player car or put a through lane on hold for a parked car.
   if(N.taper&&!g.j&&!b.turn&&!b.plan&&!b.over&&!q.me&&q.mode==='road'&&
      q.K&&!q.turn&&!q.plan&&!q.halt&&q.seg?.j===0&&g.dir===q.seg.dir&&!N.oneway(0,g.s)&&
      (K.two!==q.K.two||K.quick!==q.K.quick)){
    const length=(K.L+q.K.L)*.5
    const lead=g.dir*(q.seg.s-g.s)+K.f-q.K.f
    if(lead<length+2.7*b.v+4&&(lead>0||lead===0&&b.id>q.id)){
     const at=g.s+g.dir*(12+3.65*b.v)
     const near=g.s+g.dir*(5+1.4*b.v)
     const width=(K.W+q.K.W)*.5+.43+Math.max(K.wb,q.K.wb)*.075
     if(Math.abs(N.off(0,near,K)-N.off(0,near,q.K))<width||
        Math.abs(N.off(0,at,K)-N.off(0,at,q.K))<width){
      const extra=length+1.9+1.08*b.v-lead
      const relative=b.v-q.v
      if(extra>0||relative>0){
       const yieldRate=relative*1.27+extra*.34
       merge=Math.max(merge,Math.min(3.03,yieldRate))
      }
     }
    }
   }
   for(let i=0;i<n;i++){const e=W[i],x=e[0]-q.x,z=e[1]-q.z,lx=x*qc+z*qs,lz=-x*qs+z*qc;if(Math.abs(lx)<l&&Math.abs(lz)<w){const along=(q.vx||0)*Math.cos(e[2])+(q.vz||0)*Math.sin(e[2]);/* somebody who comes towards me on his own side is not in my way */const f=Math.max(0,e[3]-.6);if(f<gap){gap=f;dv=b.v-Math.max(along,-3);who=q}break}}}
  const idm=(gp,rel,s0=GAP)=>{const want=s0+Math.max(0,b.v*1.15+b.v*rel/(2*Math.sqrt(K.a*2.2)));return K.a*(1-(want/Math.max(gp,.4))**2)};a=K.a*(1-(b.v/Math.max(vmax,.3))**4);if(b.v>vmax*1.04)a=Math.max(a,-3.4);if(gap<LOOK)a=Math.min(a,idm(who&&who.halt&&!b.over&&!b.halt?/* room to swing out */Math.max(.3,gap-(K.big?9:K.two?2.5:5)):gap,dv))
  if(merge>0)a=Math.min(a,-merge)
  // lights, and giving way
  let hold=false;const stop=d=>{if(d>-1.4&&d<LOOK)a=Math.min(a,idm(Math.max(d,.25),b.v,.9));if(d<3)hold=true};const nose=K.L/2-K.f
  if(this.gate)for(const B_ of this.gates){if(g.j!==B_.j)continue;const d=g.dir*(B_.s-g.s)-9.3-nose;if(d>-1.6&&d<LOOK&&(this.rail.shut(this.time,B_.i)&&d>b.v*b.v/(2*5.5)-1||all.some(q=>!q.me&&q!==b&&q.seg&&q.seg.j===g.j&&q.seg.dir===g.dir&&q.v<1&&g.dir*(q.seg.s-B_.s)>-8&&g.dir*(q.seg.s-B_.s)<9+K.L+q.K.L*.5)))stop(d)}
  if(!b.turn){for(const m of N.P[g.j].out){const L=m.light;if(!L)continue;const d=g.dir*((m.own?m.p:m.s)-g.s)-stopAt(m,g.dir,K)-nose;if(d>LOOK||m.own&&(m.end?1:-1)!==g.dir)continue;const[c,left]=lightAt(this.time,L.off,m.own);if(d<-2.5){/* he stands on the crossing already, but nobody comes by there yet: he does not creep on when it turns red */if(!m.own&&d+stopAt(m,g.dir,K)-m.h>1.6&&(c===2&&b.v<1.8||c===1&&b.v<.5)){a=Math.min(a,-5);hold=true}continue}if(c===2||c===1&&(d>b.v*b.v/(2*3.0)||d>b.v*(left-.15)&&d>b.v*b.v/(2*5.2)))stop(d)}
   if(b.plan&&b.plan.give&&!b.plan.m.light){const m=b.plan.m,d=g.dir*(m.p-g.s)-3.0-nose;if(d>-1.6&&!this.clear_(b,m,all)){stop(d)}else if(d>.4&&b.t-(b.stood||-9)>9){/* always a short stop at the line */stop(d);if(b.v<.4&&d<2.2)b.stood=b.t}}
   if(b.plan&&b.plan.cross){const d=g.dir*(b.plan.s0-g.s)-nose*.4;if(d>-1.4&&!this.oncoming(b,b.plan.m,g,all))stop(d)}
   /* one at a time through the mouth of a street */
   if(b.plan){const d=g.dir*(b.plan.s0-g.s)-nose*.6;if(d>-1.2&&d<LOOK&&this.busy(b))stop(d)}}
  else if(b.turn.give&&b.turn.u<3.4&&!b.turn.m.light&&!this.clear_(b,b.turn.m,all))a=-6
  if(b.halt){/* pulls over: somebody wants to get in or out */const d=g.dir*(b.halt.s-g.s);/* over to the kerb first, as soon as nobody is beside him there */if(!b.halt.go&&d<36&&this.beside(b,null,N.off(g.j,g.s,K)+b.halt.k,5,all,8))b.halt.go=1;if(d<-4||b.turn||!b.halt.go&&d<15)b.halt=null;else{a=Math.min(a,d<.25?-4:idm(Math.max(d+.6,.25),b.v,.5));if(d<.6&&b.v<.5)a=-6}}
  b.who_=who;b.gap_=gap;b.held=!b.halt&&(hold||!!(who&&who.held&&gap<7));if(b.halt)b.wait=0;a=cl(a,who&&who.man&&gap<b.v*b.v/9?-12.5:-7.5,K.a);if(who&&who.man&&a<-5&&this.time-(b.honk||-9)>4){b.honk=this.time;this.ev.push({t:'horn',x:b.x,y:b.y+1,z:b.z,kind:b.kind,k:.7})}if(b.v<.25&&a<.12&&(hold||gap<4||b.turn&&a<-2)){b.v=0;a=0}b.acc+=(a-b.acc)*Math.min(1,dt*7);b.v=Math.max(0,b.v+a*dt);
  // stuck behind something: first the horn, then a little courage
  if(b.v<.3&&!b.held&&gap<5){b.wait+=dt;if(who&&who.me&&b.wait>2.2&&this.time-(b.honk||-9)>3.6+b.temper*2){b.honk=this.time;this.ev.push({t:'horn',x:b.x,y:b.y+1,z:b.z,kind:b.kind,k:b.wait>7?1:.5})}}else b.wait=Math.max(0,b.wait-dt*2)
  if(b.halt&&b.v<.05&&g.dir*(b.halt.s-g.s)<2.4){b.v=0;b.acc=0}
  if(b.wait>7&&who&&!who.me&&who.wait>3&&b.id<who.id&&gap>.9)b.v=Math.max(b.v,.9);if(b.wait>6&&b.plan&&!b.turn&&!b.plan.give&&!b.plan.must||b.halt&&!b.turn)b.plan=null;if(b.wait>18)b.lost=1
  // somebody stands there and does not move: round him, when nobody comes the other way
  /* somebody has pulled over with his hazard lights on: past him inside one's own half, without stopping first */
  if(!b.over&&!b.halt&&!b.turn&&!b.plan&&who&&who.halt&&who.seg&&who.seg.dir===g.dir&&(who.spd||0)<.6&&gap<(K.two?14:K.big?34:24)){const D=who.d-who.K.W/2-(who.empty||who.door>0?1.25:.55)-K.W/2;if(D-K.W/2>.25&&this.beside(b,who,D,gap,all))b.over={s:g.s+g.dir*(gap+nose+who.sp.L+K.L*.8+3),k:Math.min(0,D-N.off(g.j,g.s,K)),own:1}}
  if(!b.over&&!b.turn&&!b.plan&&b.wait>(K.two?1.4:4.5)&&who&&!who.halt&&(who.spd||0)<.35&&gap<7){const l=who.sp.L,D=who.seg&&who.seg.dir===g.dir?who.d-who.K.W/2-.5-K.W/2:0;/* on a wide road the lane beside is enough */if(D-K.W/2>.25){if(this.beside(b,who,D,gap,all))b.over={s:g.s+g.dir*(gap+nose+l+K.L*.8+3),k:Math.min(0,D-N.off(g.j,g.s,K)),own:1}}else if(this.free(b,g,all,who))b.over={s:g.s+g.dir*(gap+nose+l+K.L*.8+4),k:K.two?-2.7:-2*N.off(g.j,g.s)*(N.P[g.j].hw>4.2?.92:.84)}}
  if(b.over&&(b.turn||b.wait>16))b.over=null;else if(b.over&&g.dir*(g.s-b.over.s)>0){/* back to the right only when there is room */if(b.over.own&&!b.plan&&!this.beside(b,null,N.off(g.j,g.s,K),9+b.v*.8,all))b.over.s=g.s+g.dir*2;else b.over=null}
  // along the way
  let ds=b.v*dt;/* he stands with his nose in somebody's way: a little back, as one does at a round */if(!b.halt&&!(this.gate&&this.gates.some(B=>Math.hypot(b.x-B.x,b.z-B.z)<55))&&(b.v<1.3||b.v<6&&(b.turn?b.turn.give&&b.turn.u<4.5:b.plan&&b.plan.give&&g.dir*(b.plan.m.p-g.s)<9))){const q=this.nosed(b,all);if(q){if(b.v<.9){b.v=0;b.acc=Math.min(b.acc,0);ds=-Math.min(1.7*dt,b.turn?b.turn.u:9)}else{b.v=Math.max(0,b.v-8.5*dt);ds=b.v*dt}}}if(b.turn){b.turn.u+=ds;if(b.turn.u>=b.turn.len){const T=b.turn.to;b.seg={j:T.j,dir:T.dir,s:T.s+T.dir*(b.turn.u-b.turn.len)};b.last=b.turn.m.s+b.turn.m.of*1e5;b.turn=b.plan=null;b.d=N.off(b.seg.j,b.seg.s,K);b.s0=b.seg.s}}
  else{const k=t.at(t.k,g.s)*b.d*g.dir;g.s+=g.dir*ds/cl(1-k,.4,1.8);{// Anticipate the narrowing at the foot of the flyover. The
    // change of lateral position is filtered below and the rear wheels
    // trail the front axle, especially on the city buses.
    const preview=N.taper&&!g.j&&N.rings.every(R=>R.on||Math.abs(g.s-R.a)>14&&Math.abs(g.s-R.b)>14)?Math.min(11,b.v*.45+K.wb*.30):N.taipei&&!g.j&&g.s>2816&&g.s<2908?
     Math.min(10,b.v*.40+K.wb*.25)*sm(2816,2835,g.s)*(1-sm(2890,2908,g.s)):0
    const w=N.off(g.j,g.s+g.dir*preview,K)+(b.over?b.over.k:0)+(b.halt&&b.halt.go?b.halt.k:0),q=w-b.d;const mv=.34*b.v*dt+Math.min(.002,b.v*.004);let e=cl(q*Math.min(1,dt*1.6),-mv,mv);if(Math.abs(q)>.06)for(const o of all){if(o===b||o.gone)continue;const dx=o.x-b.x,dz=o.z-b.z;if(dx*dx+dz*dz>90)continue;const c=Math.cos(b.psi),s=Math.sin(b.psi),u=dx*c+dz*s,y=dz*c-dx*s;if(Math.abs(u)<(o.sp.L+K.L)/2+.5&&y*e>0&&Math.abs(y)<(o.sp.W+K.W)/2+.45){e=0;break}}b.d+=e}if(b.plan&&g.dir*(g.s-b.plan.s0)>=0){b.turn=b.plan;b.turn.u=g.dir*(g.s-b.plan.s0)}}
  const o=b.turn?along(b.turn,b.turn.u,A):N.lane(b.seg.j,b.seg.s,b.seg.dir,A,b.d);if(b.turn)o.th=b.th;this.pose(b,o,dt)
  b.spin=(b.spin+ds/K.R)%(2*PI)
  // lamps
  let f=b.acc<-.55||b.v<.2?FLAG.brake:0
  const tn=b.turn||b.plan&&g.dir*(b.plan.s0-g.s)<34&&b.plan
  if(tn?.turn)f|=tn.turn>0?FLAG.right:FLAG.left
  if(b.halt)f|=b.v<.3?FLAG.right|FLAG.left:g.dir*(b.halt.s-g.s)<36?FLAG.right:0
  if((f^b.flags)&(FLAG.left|FLAG.right))b.signal=b.t
  b.flags=f
  this.lean(b,dt,b.acc,b.v*b.r)}
 /** whoever drives across his nose now or within the next moment, as long as there is room behind him */
 nosed(b,all){const K=b.K,c=Math.cos(b.psi),s=Math.sin(b.psi),L=K.L/2;let hit=null;for(const q of all){if(q===b||q.me||q.gone||!q.sp||q.man)continue;const dx=q.x-b.x,dz=q.z-b.z,r=L+q.sp.L/2+6;if(dx*dx+dz*dz>r*r||Math.abs((q.yb??q.y)-b.y)>2.6)continue;const u=dx*c+dz*s,y=dz*c-dx*s;/* behind him */if(u<0){if(u>-L-q.sp.L/2-.9&&Math.abs(y)<(K.W+q.sp.W)/2)return null;continue}
  const h=wrap(q.psi-b.psi),v=q.spd||0;if(Math.abs(Math.sin(h))<.26&&Math.cos(h)>0||v<.3&&!this.lies(b,q,0,.02))continue;if(!hit&&this.lies(b,q,Math.min(8,v*1.35),.25))hit=q}return hit}
 /** do two bodies lie in each other? far: the other one's box drawn out that far ahead; room: with that much to spare */
 lies(b,q,far,room){const B=[Math.cos(b.psi),Math.sin(b.psi),b.sp.L/2,b.sp.W/2,b.x,b.z],c=Math.cos(q.psi),s=Math.sin(q.psi),Q=[c,s,(q.sp.L+far)/2,q.sp.W/2,q.x+c*far/2,q.z+s*far/2],dx=Q[4]-B[4],dz=Q[5]-B[5];for(const[A,C]of[[B,Q],[Q,B]])for(const[x,z,h]of[[A[0],A[1],A[2]],[-A[1],A[0],A[3]]])if(h+Math.abs(C[0]*x+C[1]*z)*C[2]+Math.abs(-C[1]*x+C[0]*z)*C[3]+room<Math.abs(dx*x+dz*z))return false;return true}
 busy(b){const m=b.plan.m,k=m.s+m.of*1e5;for(const q of this.L)if(q!==b&&q.turn&&q.turn.m&&q.turn.m.s+q.turn.m.of*1e5===k&&!(q.turn.from.j===b.plan.from.j&&q.turn.from.dir===b.plan.from.dir&&q.turn.to.j===b.plan.to.j&&q.turn.to.dir===b.plan.to.dir))return true;return false}
 /** may he leave his street now? Nobody close on the road he wants */
 clear_(b,m,all){for(const q of all){if(q===b||q.gone)continue;const t=this.t,x=t.at(t.x,m.s),z=t.at(t.z,m.s),dx=x-q.x,dz=z-q.z,d=Math.hypot(dx,dz);if(d>70||Math.abs((q.yb??q.y)-b.y)>2.6)continue;const v=((q.vx||0)*dx+(q.vz||0)*dz)/Math.max(d,1);if(q.seg&&q.seg.j===b.seg.j&&!q.turn&&!q.me)continue;if(d<9&&!(q.seg&&q.seg.j===b.seg.j)&&(q.spd||0)>.6)return false;if(v>1&&(d-q.sp.L/2)/v<(b.K.big?7:5.6))return false}return true}
 /** room to pass at that distance from the middle of the road? */
 beside(b,who,D,gap,all,more=0){const c=Math.cos(b.psi),s=Math.sin(b.psi),L=b.K.L/2,far=L+gap+(who?who.sp.L+5:0);for(const q of all){if(q===b||q===who||q.gone)continue;const dx=q.x-b.x,dz=q.z-b.z,u=dx*c+dz*s,y=dz*c-dx*s;const d=b.d+y
   const margin=(q.sp.W+b.K.W)/2+.3
   if(!who&&b.over){
    if(d<Math.min(b.d,D)-margin||d>Math.max(b.d,D)+margin)continue
   }else if(Math.abs(d-D)>margin)continue
   const v=(q.vx||0)*c+(q.vz||0)*s,l=q.sp.L/2;if(v<-.5){if(u>-L&&u-l<far-v*4)return false;continue}if(u+l>L?u-l<far&&v<2.5:u+l>-L-2.5-more-Math.max(0,v-b.v)*2.2)return false}return true}
 /** is the other lane empty far enough to go round him? */
 free(b,g,all,who){const t=this.t,o=t.pos(g.s,0,0,C),h=o.th+(g.dir<0?PI:0),c=Math.cos(h),s=Math.sin(h);for(const q of all){if(q===b||q===who||q.gone)continue;const dx=q.x-o.x,dz=q.z-o.z,l=dx*c+dz*s,w=-dx*s+dz*c;if(l<-6||l>62||w>.8||w<-7)continue;return false}return true}
 /** left across the other lane */
 oncoming(b,m,g,all){const t=this.t,x=t.at(t.x,m.s),z=t.at(t.z,m.s),h=t.th_(m.s)+(g.dir<0?PI:0),c=Math.cos(h),s=Math.sin(h),wd=Math.max(6.4,t.at(t.hl,m.s),t.at(t.hr,m.s)),T=2.9+Math.max(0,wd-5)*.75+(b.K.big?1.6:0);/* the wider the road, the longer it takes to get across */for(const q of all){if(q===b||q.gone)continue;const dx=q.x-x,dz=q.z-z,l=dx*c+dz*s,w=-dx*s+dz*c;if(l<-3||l>62||w>1.0||w<-wd-.6)continue;const v=-((q.vx||0)*c+(q.vz||0)*s);if(l<7&&v>-.5||v>.15&&l<9+wd||v>1&&(l-q.sp.L/2)/v<T)return false}return true}
 /** the body nods and rolls on its springs */
 lean(b,dt,ax,ay){if(b.K.two){/* into the bend */const w=-Math.atan(cl(ay,-7,7)/9.8)*.95;b.rol+=(w-b.rol)*Math.min(1,dt*7);b.pit+=(cl(ax,-6,4)*.004-b.pit)*Math.min(1,dt*8);return}const big=b.K.m>5000,k=big?26:52,c=big?6.5:9;b.pv+=((cl(ax,-8,4)*(big?.0040:.0070)-b.pit)*k-b.pv*c)*dt;b.pit+=b.pv*dt;b.rv+=((cl(ay,-7,7)*(big?.0085:.0110)-b.rol)*k-b.rv*c)*dt;b.rol+=b.rv*dt}
 // ---- knocked about ----------------------------------------------------------------------------------------------------------------------
 loose(b){if(b.mode!=='free'){b.mode='free';b.turn=b.plan=b.over=null;b.t=0;b.wait=0}b.rest=0}
 /** tyres dragged sideways, brakes on */
 slide(b,dt){const c=Math.cos(b.psi),s=Math.sin(b.psi),big=b.K.m>5000;let u=b.vx*c+b.vz*s,w=-b.vx*s+b.vz*c;const v=Math.hypot(u,w),au=(b.t<.35?1.2:big?4.2:5.2),aw=big?6.2:7.4;const du=Math.min(Math.abs(u),au*dt),dw=Math.min(Math.abs(w),aw*dt);u-=Math.sign(u)*du;w-=Math.sign(w)*dw;b.vx=u*c-w*s;b.vz=u*s+w*c;b.r-=Math.sign(b.r)*Math.min(Math.abs(b.r),(1.1+Math.abs(b.r)*.9)*dt);b.x+=b.vx*dt;b.z+=b.vz*dt;b.psi=wrap(b.psi+b.r*dt);b.t+=dt;b.spin=(b.spin+u*dt*.6/b.K.R)%(2*PI);b.skid=Math.abs(w)>1.2||v>3&&b.t>.35?1:0;this.lean(b,dt,-Math.sign(u)*(v>.3?au:0),-Math.sign(w)*(Math.abs(w)>.3?aw:0));this.solid(b,dt)
  b.v=v;b.flags=FLAG.brake|FLAG.left|FLAG.right;if(v<.12&&Math.abs(b.r)<.06){b.vx=b.vz=b.r=0;b.rest+=dt;b.skid=0}
  // off he goes again, if his car still will
  if(b.rest>5.5&&b.hurt<.75&&!b.job){const o=this.t.locate(b.x,b.z,b.s0??0,C),t=this.t,dir=Math.cos(b.psi-t.th_(o.s))>=0?1:-1,j=t.pi?t.pi[o.s|0]:0,h=Math.abs(wrap(b.psi-t.th_(o.s)-(dir<0?PI:0)));const lim=o.d>0?t.at(t.hr,o.s):t.at(t.hl,o.s);if(h<.95&&Math.abs(o.d)<lim+2.2)this.back(b,j,o.s,dir);else if(b.rest>14)b.lost=1}}
 back(b,j,s,dir){const N=this.net,K=b.K,S=s+dir*(K.two?9:15+K.L),q=N.lane(j,S,dir,{},N.off(j,S,K)),fx=b.x+Math.cos(b.psi)*K.f,fz=b.z+Math.sin(b.psi)*K.f,L=Math.hypot(q.x-fx,q.z-fz)*.42,p=[fx+Math.cos(b.psi)*L,fz+Math.sin(b.psi)*L],r=[q.x-Math.cos(q.psi)*L,q.z-Math.sin(q.psi)*L],n=15,X=new Float32Array(n),Z=new Float32Array(n),U=new Float32Array(n)
  for(let i=0;i<n;i++){const u=i/(n-1),v=1-u;X[i]=v*v*v*fx+3*v*v*u*p[0]+3*v*u*u*r[0]+u*u*u*q.x;Z[i]=v*v*v*fz+3*v*v*u*p[1]+3*v*u*u*r[1]+u*u*u*q.z;U[i]=i?U[i-1]+Math.hypot(X[i]-X[i-1],Z[i]-Z[i-1]):0}
  b.rx=fx-Math.cos(b.psi)*K.wb;b.rz=fz-Math.sin(b.psi)*K.wb;b.seg={j,dir,s};b.v=0;b.mode='road';b.t=0;b.turn={X,Z,U,n,len:U[n-1],u:0,to:{j,dir,s:S},turn:0,m:{s:-9,of:0},from:{j,dir}}}
 /** walls, rails and what stands about */
 // Project the traffic hull without repeating an impulse when a car
 // is already squeezed between the player and a solid street object.
 projectBody(b){
  const t=this.t,g=this.land,K=b.K,c=Math.cos(b.psi),s=Math.sin(b.psi)
  const l=K.L/2,w=K.W/2,loc=t.locate(b.x,b.z,b.s0??0,C)
  b.s0=loc.s
  const i=loc.s|0
  // The terrain above a tunnel is not a kerb inside it.
  if(g&&!t.deck?.[i]&&t.types?.[t.tl?.[i]]!=='tunnel')
   return projectHull(g,b,l,l,w,w,.06)
  let best=0,nx=0,nz=0,px=0,pz=0
  for(let i=-2;i<=5;i++){
   const a=i<0?(i===-2?l:-l):l-K.L*(i>>1)/2
   const d=i<0?0:i&1?w:-w,x=b.x+c*a-s*d,z=b.z+s*a+c*d
   const q=t.locate(x,z,loc.s+a,Bq),R=q.d>0,e=Math.abs(q.d)-t.lim(q.s,R)
   if(e>best){
    const h=t.th_(q.s)
    best=e;nx=R?Math.sin(h):-Math.sin(h);nz=R?-Math.cos(h):Math.cos(h)
    px=x;pz=z
   }
  }
  if(best<1e-7)return
  const push=Math.min(best,.5)
  b.x+=nx*push;b.z+=nz*push
  const wall=b.streetWall??={}
  wall.nx=nx;wall.nz=nz;wall.px=px;wall.pz=pz;wall.push=push
  return wall
 }
 solid(b,dt){
  const wall=this.projectBody(b)
  if(!wall)return
  const {nx,nz,px,pz}=wall,K=b.K
  const rx=px-b.x,rz=pz-b.z,vx=b.vx-b.r*rz,vz=b.vz+b.r*rx,vn=vx*nx+vz*nz
  if(vn>=0)return
  const rn=rx*nz-rz*nx,J=-vn*1.2/(1/K.m+rn*rn/b.Iz)
  b.vx+=nx*J/K.m;b.vz+=nz*J/K.m;b.r=cl(b.r+rn*J/b.Iz,-3,3)
  if(vn< -1.6){
   this.dent(b,px,pz,-vn)
   if(!(this.touchTime<b.wallUntil))
    this.ev.push({t:'crash',v:-vn,x:px,y:b.y+.6,z:pz,kind:b.kind,wall:1})
   b.wallUntil=this.touchTime+.19
  }
 }
 /** a mark on the sheet metal, in the car's own frame */
 dent(b,x,z,v){const dx=x-b.x,dz=z-b.z,c=Math.cos(b.psi),s=Math.sin(b.psi),lx=cl(dx*c+dz*s,-b.K.L/2,b.K.L/2),lz=cl(-dx*s+dz*c,-b.K.W/2,b.K.W/2),k=cl((v-1.2)*(b.K.m>5000?.014:.027),0,.46);if(k<.02)return;b.hurt=Math.min(1,b.hurt+k*1.05);const near=b.dents.find(d=>Math.hypot(d[0]-lx,d[1]-lz)<.7);if(near)near[2]=Math.min(.46,near[2]+k*.6);else if(b.dents.length<3)b.dents.push([lx,lz,k]);else{b.dents.sort((p,q)=>q[2]-p[2]);b.dents[2]=[lx,lz,Math.max(k,b.dents[2][2])]}
  if(v>4&&Math.abs(lx)>b.K.L*.32)b.lamp&=~(lx>0?lz>0?1:2:lz>0?4:8)}
 /** the player and everybody close to him, as often as the tyres are asked. p: the player's car (sim.js) */
 /** an open door, with whoever stands in it, is as solid as the car it belongs to */
 wing(p,b){const D=DOOR[b.kind];if(!D)return null;const q=this.wg||(this.wg={sp:{L:1.35,W:.95,m:0,id:'*'}}),c=Math.cos(b.psi),s=Math.sin(b.psi),X=D.hinge-.62-b.K.x0,Z=D.side*(b.K.W/2+.46);q.sp.m=b.K.m;q.Iz=b.Iz;q.y=b.y;q.psi=b.psi;const x=q.x=b.x+c*X-s*Z,z=q.z=b.z+s*X+c*Z;q.vx=b.vx;q.vz=b.vz;q.r=b.r;const h=collide(p,q);if(!h)return null;b.x+=q.x-x;b.z+=q.z-z;b.vx=q.vx;b.vz=q.vz;b.r=q.r;return h}
 // A second car can push the player into a median AFTER the tyre step.
 // Alternate the two wall constraints, returning blocked displacement
 // along the contact axis without adding a second collision impulse.
 pinned(p,b,h){
  const t=p.tr?.root
  if(!t&&!p.K)return
  const {nx,nz}=h
  if(t)syncRoad(t,p)
  // Most contacts have no wall. At an oblique angle a long bus
  // may be wedged against both edges at once: converge on that same
  // physics tick rather than showing a frame inside either boundary.
  for(let i=0;i<16;i++){
   const wall=t?projectStreet(p):this.projectBody(p)
   if(wall){
    const {nx:bx,nz:bz,push}=wall
    const vn=p.vx*bx+p.vz*bz
    if(vn<0){p.vx-=vn*bx;p.vz-=vn*bz}
    const back=push*(bx*nx+bz*nz)
    if(back>0){
     if(b.mode==='road')this.loose(b)
     b.x+=back*nx;b.z+=back*nz
     const approach=(p.vx-b.vx)*nx+(p.vz-b.vz)*nz
     if(approach>0){b.vx+=approach*nx;b.vz+=approach*nz}
    }
   }
   const other=b.mode==='free'&&this.projectBody(b)
   if(other){
    const {nx:bx,nz:bz,push}=other
    const vn=b.vx*bx+b.vz*bz
    if(vn<0){b.vx-=vn*bx;b.vz-=vn*bz}
    const back=push*(bx*nx+bz*nz)
    if(back<0){
     p.x+=back*nx;p.z+=back*nz
     if(t)syncRoad(t,p)
     const approach=(p.vx-b.vx)*nx+(p.vz-b.vz)*nz
     if(approach>0){p.vx-=approach*nx;p.vz-=approach*nz}
    }
   }
   if(!wall&&!other)break
  }
 }
 // A scrape can last dozens of physics ticks. Trigger the impact once
 // per car, then require a physical break before another impact sound.
 bump(p,b,h){
  const now=this.touchTime
  const held=b.pushId===p.resetId&&now<b.pushUntil
  if(held)b.pushUntil=now+.19
  if(h.v<=.6)return
  if(held)return
  b.pushId=p.resetId;b.pushUntil=now+.19
  this.dent(b,h.x,h.z,h.v)
  if(h.v>1.4)p.dent(h.x,h.z,h.v*.085)
  this.ev.push({t:'crash',v:h.v,x:h.x,y:b.y+.6,z:h.z,kind:b.kind,me:1,m:b.K.m})
  if(this.time-(b.honk??-9)>1.2){
   b.honk=this.time+.4
   this.ev.push({t:'horn',x:b.x,y:b.y+1,z:b.z,kind:b.kind,k:.9})
  }
 }
 /** 平交道：在哪一條街、從哪裡到哪裡。柵欄要放下來的時候沒有人開上去；前面塞住了也先停在外面 */
 rails(R){this.rail=R||null;this.gate=null;this.gates=[];if(!R)return;(R.gates||[R]).forEach((G,i)=>{const c=G.C.s,S=this.t.far?this.t.far(c):c,P=this.net.P.find(q=>S>=q.a&&S<q.b);if(P)this.gates.push({j:P.i,s:S,i,x:this.t.at(this.t.x,S),z:this.t.at(this.t.z,S)})});this.gate=this.gates[0]||null}
 touch(p,dt){
  this.touchTime=(this.touchTime||0)+dt
  if(this.rail&&dt){const e=this.rail.meet(p,this.time);if(e){if(e.t==='bar')this.ev.push({t:'crash',v:2.2,x:e.x,y:p.y,z:e.z,kind:'moto',me:1,m:40});else if(this.time-(this.hitAt??-9)>.45){this.hitAt=this.time;p.dent(e.x,e.z,Math.min(3.2,e.v*.16));this.ev.push({t:'crash',v:Math.min(24,e.v),x:e.x,y:p.y+.4,z:e.z,kind:'bus',me:1,m:38000});this.ev.push({t:'horn',x:e.x,y:p.y+2,z:e.z,kind:'bus',k:1.3})}}}
  let contact=false,chain=false
  for(const b of this.near){
   if(b.gone)continue
   if(b.K.two){if(dt)this.dodge(b,p,dt);continue}
   if(dt&&b.mode==='free')this.slide(b,dt)
   const R=b.K.L/2+3.4,dx=b.x-p.x,dz=b.z-p.z
   if(dx*dx+dz*dz>=R*R)continue
   const y=b.y,vx=b.vx,vz=b.vz
   if(b.mode==='road'){b.vx=Math.cos(b.psi)*b.v;b.vz=Math.sin(b.psi)*b.v}
   b.y=y+p.zcg
   const x0=b.x,z0=b.z,h=collide(p,b)||b.door>.15&&this.wing(p,b)
   b.y=y
   if(!h)continue
   if(b.mode==='road'){
    if(h.v<.7&&Math.hypot(b.vx-vx,b.vz-vz)<.35){
     // A light brush need not stop the bus. Let the player slide past it.
     p.x-=b.x-x0;p.z-=b.z-z0;b.x=x0;b.z=z0;b.v*=.9
    }else this.loose(b)
   }
   contact=true
   this.pinned(p,b,h)
   this.bump(p,b,h)
  }
  // A second car can squeeze the first back into the player even
  // after the player contact has already been resolved for this tick.
  for(let i=0;i<this.near.length;i++){
   const a=this.near[i]
   if(a.mode!=='free'||a.gone)continue
   for(const b of this.L){
    if(a===b||b.gone||b.mode==='free'&&b.id<a.id)continue
    if(b.K.two){if(dt&&a.spd>.4)this.dodge(b,a,dt);continue}
    const R=(a.K.L+b.K.L)/2+.6,dx=b.x-a.x,dz=b.z-a.z
    if(dx*dx+dz*dz>R*R||a.spd<.2&&b.spd<.2)continue
    if(b.mode==='road'){b.vx=Math.cos(b.psi)*b.v;b.vz=Math.sin(b.psi)*b.v}
    const h=collide(a,b)
    if(!h)continue
    chain=true
    if(b.mode==='road')this.loose(b)
    if(!this.near.includes(b))this.near.push(b)
    this.pinned(a,b,h)
    const first=a.id<b.id?a:b,second=a.id<b.id?b:a
    const held=this.touchTime<first.knocks?.get(second)
    if(held||h.v>.5)(first.knocks??=new WeakMap()).set(second,this.touchTime+.19)
    if(held||h.v<=.5)continue
    this.dent(a,h.x,h.z,h.v);this.dent(b,h.x,h.z,h.v)
    this.ev.push({t:'crash',v:h.v,x:h.x,y:b.y+.6,z:h.z,kind:b.kind,m:b.K.m})
   }
  }
  if(nearbyCars(this.near,p,contact,chain))this.settle(p)
 }
 // Impulses above use vehicle mass. Only unload residual overlap here.
 // Equal position shares converge even for a bus pushing a small car
 // against the divider. Never replay the impact sound or damage.
 settle(p){
  const near=this.near
  for(let step=0;step<20;step++){
   let again=false
   for(let i=-1;i<near.length;i++){
    const a=i<0?p:near[i]
    if(i>=0&&(a.gone||a.K.two))continue
    for(let j=i+1;j<near.length;j++){
     const b=near[j]
     if(b.gone||b.K.two||i>=0&&a.mode!=='free'&&b.mode!=='free')continue
     const r=(a.sp.L+b.sp.L)*.5+.7,dx=b.x-a.x,dz=b.z-a.z
     if(dx*dx+dz*dz>r*r)continue
     const y=b.y
     if(i<0)b.y+=p.zcg||0
     const h=separateCars(a,b,true)
     b.y=y
     if(!h)continue
     again=true
     if(i>=0&&a.mode==='road')this.loose(a)
     if(b.mode==='road')this.loose(b)
     const {nx,nz}=h
     const closing=(a.vx-b.vx)*nx+(a.vz-b.vz)*nz
     if(closing>0){
      const u=closing*h.mA/h.tot,v=closing-u
      a.vx-=u*nx;a.vz-=u*nz
      b.vx+=v*nx;b.vz+=v*nz
     }
     this.pinned(a,b,h)
    }
   }
   if(!again)break
  }
 }
 /** people on scooters are never hit: they see it coming, throw the scooter to the side and stop. q: what comes at them */
 dodge(b,q,dt){const vq=Math.hypot(q.vx,q.vz),slow=vq<1.2;if(slow&&b.mode==='road')return;const h=slow?q.psi:Math.atan2(q.vz,q.vx),c=Math.cos(h),s=Math.sin(h),dx=b.x-q.x,dz=b.z-q.z,u=dx*c+dz*s,w=-dx*s+dz*c,yaw=wrap(q.psi-h),L=Math.abs(Math.cos(yaw))*q.sp.L/2+Math.abs(Math.sin(yaw))*q.sp.W/2+1.0,W_=Math.abs(Math.sin(yaw))*q.sp.L/2+Math.abs(Math.cos(yaw))*q.sp.W/2+.42,bv=b.mode==='road'?b.v:0,cs=vq-(Math.cos(b.psi)*c+Math.sin(b.psi)*s)*bv,far=slow?L:L+Math.max(0,cs)*.62;
  /* he turns while he jumps aside, and then he is as wide as he is long */let W=W_;{const q=Math.abs(wrap(b.psi-h)),r=Math.abs(Math.sin(q))*b.K.L/2+Math.abs(Math.cos(q))*b.K.W/2;W=Math.max(W,W-.42+r+.14)}
  if(u<-L||u>far||Math.abs(w)>W+.30||Math.abs((q.yb??(q.y-(q.zcg||0)))-b.y)>2.4)return;if(u>L&&Math.abs(w)>W+.06&&b.mode==='road')return
  let e=b.mode==='dodge'&&b.side?b.side:0;if(!e){e=Math.sign(w)||1;const g=this.land;if(g&&g.sd&&Math.abs(w)<W*.72){const r=k=>g.sd(b.x-s*k*(W+.5-k*w),b.z+c*k*(W+.5-k*w));const a=r(1),z=r(-1);if(Math.min(a,z)<.5)e=a>z?1:-1}}
  if(b.mode!=='dodge'){b.mode='dodge';b.turn=b.plan=b.over=null;b.t=0;b.side=e;b.dv=b.v;if(this.time-(b.honk||-9)>1.5){b.honk=this.time;this.ev.push({t:'horn',x:b.x,y:b.y+1,z:b.z,kind:b.kind,k:.7})}}b.t=Math.min(b.t,.3);b.side=e
  const need=W+.32-e*w;if(need<=0)return;const T=u>L?(u-L)/Math.max(cs,.5):0,inner=u<L&&u>-L&&e*w<W;let m=inner?cs>14?W-e*w:Math.max(9*dt,(W-e*w)*.5):Math.min(need,cl(need/Math.max(T*.75,.05),1.5,9)*dt);const x0=b.x,z0=b.z;b.x-=s*e*m;b.z+=c*e*m;const wl=((b.x-x0)*-Math.sin(b.psi)+(b.z-z0)*Math.cos(b.psi))/dt;b.rol+=(-Math.atan(cl(wl,-6,6)*.09)-b.rol)*Math.min(1,dt*12);b.psi=wrap(b.psi+cl(wl,-5,5)*.10*dt)}
 /** he has got out of the way: rolls to a stop, looks round, and goes on */
 dodged(b,dt,p){b.t+=dt;b.v=Math.max(0,(b.dv??b.v)-6*dt);b.dv=b.v;b.x+=Math.cos(b.psi)*b.v*dt;b.z+=Math.sin(b.psi)*b.v*dt;b.vx=Math.cos(b.psi)*b.v;b.vz=Math.sin(b.psi)*b.v;b.r=0;b.spin=(b.spin+b.v*dt/b.K.R)%(2*PI);b.rol+=(0-b.rol)*Math.min(1,dt*3);b.flags=FLAG.brake;b.steer*=1-Math.min(1,dt*4);const t=this.t,o=t.locate(b.x,b.z,b.s0??0,C);b.s0=o.s;if(b.t>1.6&&Math.hypot(b.x-p.x,b.z-p.z)>5.5){const dir=Math.cos(b.psi-t.th_(o.s))>=0?1:-1,j=t.pi?t.pi[o.s|0]:0,lim=o.d>0?t.at(t.hr,o.s):t.at(t.hl,o.s);b.side=0;if(Math.abs(o.d)<lim+3)this.back(b,j,o.s,dir);else if(b.t>9)b.lost=1}}
 // ---- who is there at all ----------------------------------------------------------------------------------------------------------------
 /** once every frame. p: {x,y,z,psi,vx,vz,spd,sp} the player as an obstacle; eye: where one looks from */
 step(dt,p,eye){this.time+=dt;this.ev.length=0;const all=this.all||(this.all=[]);all.length=0;const me=this.meB||(this.meB={me:1,sp:p.sp});me.sp=p.sp;me.x=p.x;me.z=p.z;me.y=p.y;me.yb=p.y-(p.zcg||.5);me.psi=p.psi;me.vx=p.vx;me.vz=p.vz;me.spd=p.spd;all.push(me,...this.L);/* his owner has got out and walks about: the car stands there with its hazard lights on, and nobody runs him over */if(this.foot){all.push(this.foot);const t=this.t,o=t.locateFull(me.x,me.z,this.fo_||(this.fo_={})),dir=Math.cos(me.psi-t.th_(o.s))>=0?1:-1;me.halt=me.halt||{};me.seg=me.seg||{j:0};me.seg.dir=dir;me.seg.s=o.s;me.d=dir*o.d;me.K={W:p.sp.W,L:p.sp.L};me.empty=1}else if(me.halt)me.halt=me.seg=null;if(this.walk){all.push(...this.walk.step(dt,this.time,me,this.L,eye||p));if(this.walk.ev.length){this.ev.push(...this.walk.ev);this.walk.ev.length=0}}if(this.err)for(const p of this.err.P)if(!(p.c>.05))all.push(p)
  const E=eye||p;for(const b of this.L){if(b.mode==='road'){const d=Math.hypot(b.x-p.x,b.z-p.z);
    // Stagger distant traffic on phones but never discard an ordinary
    // frame at 20 or 30 Hz. Two substeps at most for the usual rates.
    b.lag=(b.lag||0)+dt
    if(d<90||b.lag>=.09999||((this.tick+b.id)&3)===0){
     const T=Math.min(.2,b.lag);b.lag=0;for(let q=T;q>1e-4;){const h=Math.min(q,.05);this.drive(b,h,all);q-=h}const y=this.ground(b);b.y=b.fresh?y:b.y+(y-b.y)*Math.min(1,T*14);if(b.seg&&!b.turn){const t=this.t,g=b.seg,f=t.at(t.g,g.s-g.dir*b.K.f)*g.dir;b.gr=(b.gr||0)+(Math.atan(f)-(b.gr||0))*(b.fresh?1:Math.min(1,T*8))}b.fresh=0}}else if(b.mode==='dodge')this.dodged(b,dt,p);else if(!this.near.includes(b))this.slide(b,dt);
   if(b.mode!=='road'){const y=this.ground(b);b.y+=(y-b.y)*Math.min(1,dt*14)}}
  for(const b of this.L)this.lit(b)
  this.near.length=0;for(const b of this.L)if(Math.hypot(b.x-p.x,b.z-p.z)<22+p.spd*.4||b.mode==='free'&&Math.hypot(b.x-p.x,b.z-p.z)<80)this.near.push(b)
  // those far behind are taken off the road, new ones come round the corner
  this.tick++;for(const b of this.L){const d=Math.hypot(b.x-E.x,b.z-E.z),g=b.seg,q=g&&this.net.P[g.j],end=g&&!b.turn?(g.dir>0?q.b-g.s:g.s-q.a):1e9;if(d>300||d>150&&this.unseen(b,E)&&(d>210||b.lost)||b.wait>26&&d>26&&this.unseen(b,E)||p.spd>4&&d>115&&(b.x-p.x)*p.vx+(b.z-p.z)*p.vz<-.7*d*p.spd/* left behind */||g&&g.j===0&&end<38||b.lost&&d>70&&this.unseen(b,E)||end<1)b.gone=true}
  if(this.L.some(b=>b.gone))this.L=this.L.filter(b=>!b.gone);this.cool-=dt;if(this.L.length<this.want&&this.cool<=0){this.cool=.12;this.bring(p,E)}}
 /** on which part of the road's picture of light it stands */
 lit(b){const t=this.t,g=b.turn;if(g){const far=g.u>g.len*.5,h=far?g.to.s:g.s0;if(b.lk!==h){b.lk=h;b.s1=h}}else if(b.mode==='road'&&b.seg){b.s1=b.seg.s;b.lk=null}const o=t.locate(b.x,b.z,b.s1??b.s0??0,C);b.s1=o.s;b.ls=t.raw(o.s);/* in the tunnel at the end: the light of the one at the beginning */if(t.ext&&b.seg&&b.seg.j===0&&b.seg.s>t.L)b.ls=30+b.seg.s%24;b.ld=o.d;b.lth=t.th_(o.s)}
 unseen(b,E){return!!(this.hide&&this.hide.on&&this.hide.spot(b.x,b.y+b.K.H,b.z,b.K.L/2))}
 /** somebody new, where nobody is looking. first: at the very beginning also in plain sight */
 arriving(road,s,dir){
  for(const m of road.out){
   const dist=((m.own?m.p:m.s)-s)*dir
   if(dist< -5||dist>60)continue
   // No new car may appear in the junction or beyond its stop line.
   // An already moving car must still judge its own braking distance.
   if(m.light&&dist<stopAt(m,dir,{two:false})+2)return true
   if(dist<9)return true
   for(const q of this.L){
    const path=q.turn||q.plan
    if(path?.m?.of===m.of&&path.m.s===m.s&&
     (q.turn||path.cross&&q.seg.dir*(path.s0-q.seg.s)<7))return true
   }
  }
  return false
 }
 bring(p,E,first){const t=this.t,N=this.net,R=this.rnd;for(let k=0;k<10;k++){const W=N.P.filter(q=>!q.dead);/* a narrow street gets one now and then */const lot=q=>q.len*(q.i?q.thin?.12:q.hw<4.3?.35:.8:1);let w=R()*W.reduce((a,q)=>a+lot(q),0),q=W[0];for(q of W)if((w-=lot(q))<=0)break;let s;if(q.i===0){/* near him on the long road */const c=t.pi&&p.s0===undefined?null:p.s0;s=c!==null&&c!==undefined&&c<=t.L?c+(R()<(first?.66:p.spd>6?.8:.6)?1:-1)*(first?25+R()*240:55+R()*225)*(p.dir||1):q.a+R()*q.len}else s=q.a+8+R()*(q.len-16);if(s<q.a+45||s>q.b-(q.i?8:60))continue;const x=t.at(t.x,s),z=t.at(t.z,s),d=Math.hypot(x-E.x,z-E.z);const back=!first&&((x-E.x)*Math.cos(p.psi)+(z-E.z)*Math.sin(p.psi))<-.35*d;/* behind his back nobody notices; far ahead a car fades in as small as a match */if(d<(first?24:back?48:95)||d>285||back&&p.spd>10)continue;const y=t.at(t.y,s);if(!first&&!back&&d<190&&!(this.hide&&this.hide.on&&this.hide.spot(x,y+2,z,4)))continue;const along=Math.cos(p.psi-t.th_(s))>=0?1:-1,dir=N.oneway(q.i,s)?1:back?along:q.i===0&&p.spd>4?along*(R()<.64?-1:1):R()<.5?1:-1;/* nobody starts a few steps before the round with his nose the wrong way: there would be no time to turn off */if(N.ring&&q.i===0&&dir<0&&s>=N.ring.b&&s<N.ring.b+48)continue;if(this.arriving(q,s,dir))continue
   /* with room between them: there must always be a way past */if(this.L.some(b=>Math.hypot(b.x-x,b.z-z)<(this.want>16?17:b.seg&&b.seg.j===q.i&&b.seg.dir===dir?55:24)))continue;const big=q.hw>=4.3&&this.L.filter(b=>b.K.big).length<3;return this.add(this.pick(big,q.i,s),q.i,s,dir)}return null}
 fill(p,E){for(let i=0;i<this.want*3&&this.L.length<this.want;i++)this.bring(p,E||p,true)}
}
function along(g,u,o){let i=1;while(i<g.n-1&&g.U[i]<u)i++;const a=g.U[i-1],b=g.U[i],f=cl((u-a)/Math.max(b-a,1e-4),0,1),dx=g.X[i]-g.X[i-1],dz=g.Z[i]-g.Z[i-1];o.x=g.X[i-1]+dx*f;o.z=g.Z[i-1]+dz*f;o.psi=Math.atan2(dz,dx);o.y=0;return o}
