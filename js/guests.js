// 觀景台上的人：咖啡車的老闆、來買咖啡的、坐在傘下的、靠在欄杆邊看海的。人本身用城裡那一套（folk.js、crowd.js），這裡只說誰站在哪裡
// Who is at a lookout. The people are those of the towns; no pack of their own, only a list worked out from where the van, the tables and the railing are.
import * as T from '../lib/three.module.min.js'
const NAME=['manA','manB','womA','womB','manS','womS','rideA'],NEAR=[20,20,20,20,13,13,26],WEAR=[[74,96,120],[166,62,54],[226,214,188],[60,88,74],[120,98,140],[206,154,66],[48,56,74],[190,120,104],[96,140,150],[236,232,222]],LOW=[[44,52,70],[92,80,66],[58,58,62],[150,136,112],[36,38,44]]
/** cafe: cafe.js; K: the road (tracks.js), its `guests`: {rail:[side, metres from the middle, [s…]]}; ground(x,z). Gives back what buildFolk wants to read */
export function guests(track,cafe,K,ground){const P=[],v=new T.Vector3(),rnd=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x)}
 const add=(kind,x,y,z,yaw,o={})=>P.push({kind,x,y,z,yaw,...o}),face=(M,x,z)=>{const e=M.elements;return Math.atan2(e[0]*x+e[8]*z,e[2]*x+e[10]*z)}
 const inside=(e,x,y,z)=>v.set(x,y,z).applyMatrix4(e.M)
 let n=0;for(const e of cafe?cafe.L:[]){const y0=e.U.uYard.value;n++
  if(e.set){/* the chairs of cafe.js: where, and which way they look */for(const[x,z,a,k]of[[-.86,.18,-10,.86],[.55,.74,125,.55],[.42,-.80,-128,.42]]){if(rnd(n*7+k*13)<.36)continue;const c=Math.cos(a*Math.PI/180),s=-Math.sin(a*Math.PI/180);inside(e,x-c*.02,0,z-s*.02);{const man=rnd(n*3+k)<.5;add(man?4:5,v.x,v.y,v.z,face(e.M,c,s),{sc:.96,job:man?10:0})}}continue}
  /* behind the counter, on the floor of the van */inside(e,-.02,.40,.16);add(n%2?2:0,v.x,v.y,v.z,face(e.M,-.12,1),{job:1,room:1,sc:.95})
  /* somebody who waits for a cup, now and then two */inside(e,-.50,y0,2.64);add(3,v.x,v.y,v.z,face(e.M,.16,-1),{job:0});if(n%2){inside(e,.42,y0,2.62);add(1,v.x,v.y,v.z,face(e.M,-.35,-1),{job:0})}}
 const R=K.guests&&K.guests.rail;if(R){const[q,d,L]=R;L.forEach((s,i)=>{const p=track.pos(s,q*d,0,{}),h=track.th_(s),a=Math.atan2(-Math.sin(h)*q,Math.cos(h)*q)+(rnd(i+40)-.5)*.7;add([0,2,1,3][i%4],p.x,ground(p.x,p.z),p.z,a,{job:0})})}
 /* who only comes on New Year's Eve (eve-crowd.js); until then nobody sees them */for(let i=0;i<(K.guests&&K.guests.eve||0);i++)add(0,-9000-6*i,-900,-9000,0,{eve:1});
 P.sort((a,b)=>a.kind-b.kind);const N=P.length,f=new Float32Array(N*8),b=new Uint8Array(N*16),r=NAME.map((_,k)=>{const a=P.findIndex(p=>p.kind===k);return a<0?[0,0]:[a,P.filter(p=>p.kind===k).length]})
 P.forEach((p,i)=>{f.set([p.x,p.y,p.z,p.yaw,0,0,rnd(i+5),(p.sc||.97)+.05*(rnd(i+9)-.5)],i*8);const A=WEAR[rnd(i+17)*WEAR.length|0],B=LOW[rnd(i+23)*LOW.length|0];/* the lamps of the van shine on whoever is in it, the sun does not */b.set([...A,(rnd(i+31)*4|0)+8*(p.job||0),...B,rnd(i+37)*4|0,...(p.room?[0,0,96,0,205,168,120,255]:[255,255,255,255,0,0,0,255])],i*16)})
 const D={f,b,p:new Int16Array([0,17000,0,0]),z:new Int8Array(4)},k=NAME.map((n,i)=>({n,near:NEAR[i],far:110,sh:i<6?[.2,.17,.75]:[0,0,0],l:[{sc:.0001,p:'p'},{sc:.0001,p:'p'}]}))
 return{h:{k,n:N,f:'f',d:'b',r,pl:[0,0]},get:a=>D[a],list:P}}
