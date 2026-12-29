// 環狀賽道：把城市裡的幾條街接成一圈，跑好幾圈。量好的一圈在 data/<地方>/loop.json（tools: loop.mjs），這裡把它攤平成一條長長的路，賽車的規則、對手、鏡頭、重播都不用另外寫
// A circuit through the streets of a town. One lap was measured once; here it is unrolled, lap after lap, into one long road, so that rivals, cameras, comic and replay need to know nothing about it
import {Track} from './track.js'
const cl=(v,a,b)=>v<a?a:v>b?b:v
/** metres before the line on the first lap, and after it on the last */
export const LEAD=80,TAIL=190
const L_={}
/** B: the road of the town, o: loop.json, laps: how many */
export function unroll(B,o,laps=3){const m=o.n,n=LEAD+m*laps+TAIL,at=i=>((i-LEAD)%m+m)%m,end=o.th[0]-o.th[m-1],turn=o.th[m-1]-o.th[0]+Math.atan2(Math.sin(end),Math.cos(end)),F=k=>Float32Array.from({length:n},(_,i)=>o[k][at(i)]),h=Math.round(turn/(2*Math.PI))*2*Math.PI
 const ty=q=>{const a=B.types.indexOf('block'),b=B.types.indexOf('curb');return Uint8Array.from({length:n},(_,i)=>o[q][at(i)]==='1'?a:b)}
 const hl=F('hl'),hr=F('hr'),ll=F('ll').map((v,i)=>v-hl[i]),lr=F('lr').map((v,i)=>v-hr[i]);/* the barriers stand on the tarmac: the road is as wide as what lies between them */for(const[H,A]of[[hl,ll],[hr,lr]])for(let i=0;i<n;i++)if(A[i]<.08){H[i]+=A[i]-.08;A[i]=.08}
 const t=new Track({n,start:LEAD,finish:LEAD+m*laps,types:B.types},{x:F('x'),y:F('y'),z:F('z'),th:Float32Array.from({length:n},(_,i)=>o.th[at(i)]+Math.floor((i-LEAD)/m)*h),k:F('k'),e:new Float32Array(n),hl,hr,ll,lr,tl:ty('bl'),tr:ty('br'),gl:new Uint8Array(n),gr:new Uint8Array(n)})
 t.loop={n:laps,len:m,lead:LEAD};t.src=F('src');t.cross=F('cross');t.town=B
 /** which lap, from one; how far round, 0 to 1 */
 t.lap=s=>cl(Math.floor((s-LEAD)/m)+1,1,laps);t.round=s=>(((s-LEAD)%m+m)%m)/m
 /** the same place on the roads of the town: what is drawn there is laid out along those */
 t.home=(s,d,q)=>{const i=cl(s|0,0,n-1),x=t.at(t.x,s)-Math.sin(t.th_(s))*d,z=t.at(t.z,s)+Math.cos(t.th_(s))*d,l=B.locate(x,z,t.src[i],L_);q.s=l.s;q.d=l.d;return q}
 /* where two streets meet the ground is as it was built, not as the middle line would have it */const G=B.land,base=t.surf;if(G)t.surf=(s,d,q)=>{base.call(t,s,d,q);const w=t.cross[cl(s|0,0,n-1)];if(w>.01){const h=t.th_(s),y=G.y(t.at(t.x,s)-Math.sin(h)*d,t.at(t.z,s)+Math.cos(h)*d);q.y+=(y-q.y)*w}return q}
 /** nearest place on the lap where he is now */
 t.locateFull=(x,z,q)=>{let b=1e18,bi=LEAD;for(let i=LEAD;i<LEAD+m;i+=3){const e=(x-t.x[i])**2+(z-t.z[i])**2;if(e<b){b=e;bi=i}}return t.locate(x,z,bi,q)}
 t.line_={h:1,d:Array.from({length:n},(_,i)=>o.d[at(i)])};return t}
/** 這一圈跑多久 every time a car comes over the line: {who, lap, time, best} */
export class Laps{
 constructor(t){this.t=t;this.c=[0,1].map(()=>({lap:1,t0:0,T:[],best:1e9}))}
 step(i,s,time){const c=this.c[i],t=this.t,k=t.loop,L=k.lead+c.lap*k.len;if(s<L||c.lap>k.n)return null;const v=time-c.t0,first=c.T.length===0,best=v<c.best;c.T.push(v);c.t0=time;c.best=Math.min(c.best,v);c.lap++;return{w:i,lap:c.lap-1,left:k.n-c.lap+1,time:v,best:best&&!first}}
}
/** everything a circuit is: the road unrolled, and what is written down about it (places.js) in its own metres */
export function circuit(B,o,K){const t=unroll(B,o,K.laps||3),m=o.n,near=s=>{let b=1e9,j=0;for(let i=0;i<m;i++){const e=Math.abs(B.raw(o.src[i])-s);if(e<b){b=e;j=i}}return LEAD+j}
 const gates=[];for(let l=0;l<t.loop.n;l++)(K.gates||[]).forEach((g,i)=>gates.push({...g,a:g.a+l*m,b:g.b+l*m,i}))
 t.dress({...K,tun:null,tuns:null,park:null,surf:null,tight:null,gale:null,deck:null,flood:null,coast:null,decks:null,shut:null,views:(K.views||[]).length?K.rounds||[]:[],gates,sec:Array.from({length:t.loop.n-1},(_,i)=>LEAD+(i+1)*m),climax:t.finish-m*.55,rise:LEAD+m*1.5,title:K.title&&{...K.title,s:near(K.title.s)},tips:K.ltips||{easy:[],normal:[],expert:[]},keytips:K.lkeys||K.ltips||{easy:[],normal:[],expert:[]}},false);return t}
