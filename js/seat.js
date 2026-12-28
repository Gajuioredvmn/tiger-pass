// 從自己的腳上回到車子旁邊，和從車子旁邊站起來：轉過身、手撐一下坐上去、靠上去、滑坐到地上、趴到車頂。全部看得到，沒有剪掉
// Between his own feet and his car: he turns his back to it and sits down, leans back, lets himself slide to the ground, bends over the roof; and the other way round. Nothing is cut away.
import * as T from '../lib/three.module.min.js'
import {pose,held,WAY,CAN,CUP,BAG} from './lean.js'
import {take,between,standing} from './posing.js'
const cl=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,k)=>a+(b-a)*k,sm=k=>{k=cl(k,0,1);return k*k*(3-2*k)},wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a}
/** in: seconds from standing to sitting; out: back up; hop: how much higher the hips go on the way; hands: how early the hands are there; near: how close he stands with his back to it before */
export const SIT={tsubame:{in:.98,out:.80,hop:.115,hands:.55,near:.33},shihu:{in:.62,out:.52,hop:.012,hands:.8,near:.24},kitsune:{in:1.35,out:1.15,hop:0,hands:.75,near:.24},mikado:{in:.95,out:.74,hop:.01,hands:1,near:.24,clear:.12},rusa:{in:.70,out:.58,hop:0,hands:1,near:.24},okami:{in:1.05,out:.86,hop:0,hands:1,near:.24,clear:.12}}
/** which hand takes what he had put down */
const TAKES={can:CAN,cup:CUP,bag:BAG}
export function thing(id){for(const s of['L','R']){const m=WAY[id][s];if(TAKES[m])return{side:s,name:m,o:TAKES[m]}}return null}
export class Seat{
 /** o: down: true onto the car; x, z, yaw: where he stands now; to: {x, z} where he will stand (up); spot: {p, n} where the thing stands; floor, look, t, up as for pose() */
 constructor(f,id,o){this.f=f;this.id=id;this.down=o.down;this.t=0;const W=WAY[id],S=SIT[id],s=W.z<0?-1:1,yaw=-Math.PI/2+W.turn,Q=this.end={x:W.x,z:W.z,yaw},floor=o.floor,at=(way,x,z)=>{pose(f,id,{t:o.t,look:o.look,up:0,floor,way});return take(f,x,z,yaw)},now=take(f,o.x,o.z,o.yaw),N=thing(id),spot=o.spot
  let G=null;if(N&&spot){const c=spot.p.clone().addScaledVector(spot.n,N.o.h/2+.0005);G=()=>at({...W,[N.side]:'take',...(N.name==='bag'?{R:'hang'}:{}),grab:{at:c,n:spot.n,R:N.o.r}},W.x,W.z)}
  const K=this.keys=[{at:now}],feet=this.down?{x:W.x,z:s*(Math.abs(W.z)+S.near)}:o.to,stand=at(standing(feet.x,feet.z,yaw),feet.x,feet.z),turn=Math.abs(wrap(yaw-o.yaw)),far=Math.hypot(feet.x-o.x,feet.z-o.z)
  if(this.down){K.push({at:stand,d:cl(.34+.27*turn+.45*far,.4,1.5),o:{tight:1}},{at:G?G():null,d:S.in,o:{...S,over:'in'},live:!G});if(G)K.push({at:null,d:.62,live:true,take:true})}
  else{if(G)K.push({at:G(),d:.46,put:true});K.push({at:stand,d:S.out,o:{hop:S.hop*.7,hands:1,clear:S.clear,over:'out'}})}
  /* the next thing begins before the last one has quite ended */let t=0;K.forEach((k,i)=>{if(!i)return;k.t0=t;t+=k.d*(k.put||K[i+1]?.take?1:.80)});this.long=K.at(-1).t0+K.at(-1).d;this.x=o.x;this.z=o.z;this.yaw=o.yaw;/* put the figure back where it was: between() of nothing */between(f,now,now,1)}
 get done(){return this.t>=this.long-1e-6}
 /** does he hold it at this moment? */
 get holds(){const K=this.keys,t=this.t;if(this.down){const k=K.find(k=>k.take);return!!k&&t>=k.t0}const k=K.find(k=>k.put);return!!k&&t<k.t0+k.d}
 /** sets the figure; live: the way he is on the car at this very moment, as snapshot */
 set(live){const K=this.keys,f=this.f;let i=1;while(i<K.length-1&&this.t>=K[i].t0+K[i].d)i++;let a=i>1?(K[i-1].live?live:K[i-1].at):K[0].at,P={x:a.x,z:a.z,yaw:a.yaw};
  for(let first=true;i<K.length&&(first||this.t>K[i].t0);i++){const k=K[i],b=k.live?live:k.at,u=cl((this.t-k.t0)/k.d,0,1),e=sm(u);between(f,a,b,u,k.o);P={x:mix(P.x,b.x,e),z:mix(P.z,b.z,e),yaw:P.yaw+wrap(b.yaw-P.yaw)*e};first=false;if(i+1<K.length&&this.t>K[i+1].t0)a=take(f,P.x,P.z,P.yaw)}
  this.x=P.x;this.z=P.z;this.yaw=P.yaw;return P}
}
