// 行車路線用算的：每一條街、每一個路口、每一種轉彎，讓最寬的車（開得進去的話是公車）實際掃過一遍，車身碰不到任何東西，輪子不會上人行道
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {TRACKS} from '../js/tracks.js'
import {Ground,lie} from '../js/open.js'
import {Traffic,KIND} from '../js/traffic.js'
const ROOT=new URL('../',import.meta.url),ok=(c,m)=>{if(!c)throw Error(m)},out=[]
const pack=async f=>parsePack(await fetchBuf('data:image/png;base64,'+(await readFile(new URL(f,ROOT))).toString('base64')))
for(const id of['tp','nfa','kh','tnn','cyi','tpe','tch']){
 const K=TRACKS[id],t=trackFromPack(await pack(K.dir+'world.png'));t.dress(K,false);lie(t,new Ground(await pack(K.dir+'ground.png')))
 const T=new Traffic(t,{n:0,land:t.land}),N=T.net,bad=[],tight={}
 /* nothing grows in the roadway: the foot of every tree, shrub and tuft, in squares of four metres */
 const V=await pack(K.dir+'veg.png'),F=V.get(V.h.pos),cells=new Map(),grown=new Set();for(let i=0;i<V.h.count;i++){const q=(Math.floor(F[i*4]/4)+500)*4000+Math.floor(F[i*4+2]/4)+500;let L=cells.get(q);if(!L)cells.set(q,L=[]);L.push(i)}
 const weeds=(b,y)=>{const k=b.K,c=Math.cos(b.psi),s=Math.sin(b.psi),X=Math.floor(b.x/4)+500,Z=Math.floor(b.z/4)+500,r=Math.ceil(k.L/8)+1;for(let p=-r;p<=r;p++)for(let q=-r;q<=r;q++)for(const i of cells.get((X+p)*4000+Z+q)||[]){const dx=F[i*4]-b.x,dz=F[i*4+2]-b.z,dy=F[i*4+1]-y;if(Math.abs(dx*c+dz*s)<k.L/2&&Math.abs(-dx*s+dz*c)<k.W/2&&dy>-1.2&&dy<1.5)grown.add(i)}}
 /* up in the air, and on the last metres of its ramps, the road itself carries him and not the ground */
 const high=s=>{if(t.deck&&s<=t.L)for(let i=-20;i<=20;i+=5)if(t.deck[Math.max(0,s+i)|0])return true;return false}
 /** the body as it lies there: how much room its outline has, how high its wheels stand over the road */
 const look=(b,name,road)=>{const k=b.K,c=Math.cos(b.psi),s=Math.sin(b.psi);let m=9,lift=0
  for(const u of[-.5,-.25,0,.25,.5])for(const w of[-.5,.5]){const x=b.x+c*u*k.L-s*w*k.W,z=b.z+s*u*k.L+c*w*k.W;if(high(b.at))continue;m=Math.min(m,t.land.sd(x,z))}
  if(road)for(const u of[k.f,k.f-k.wb])for(const w of[-.42,.42]){const x=b.x+c*u-s*w*k.W,z=b.z+s*u+c*w*k.W;lift=Math.max(lift,t.land.y(x,z)-road)}
  if(!high(b.at))weeds(b,road||t.land.y(b.x,b.z));
  if(m<(tight[name]??9))tight[name]=m;if(m<.02)bad.push([name,b.x.toFixed(1),b.z.toFixed(1),'room '+m.toFixed(2)]);return lift}
 const drag=(b,o)=>{const k=b.K,dx=o.x-b.rx,dz=o.z-b.rz,l=Math.hypot(dx,dz)||1;b.rx=o.x-dx/l*k.wb;b.rz=o.z-dz/l*k.wb;b.psi=Math.atan2(dz,dx);b.x=o.x-dx/l*k.f;b.z=o.z-dz/l*k.f}
 let metres=0,turns=0
 // ---- along every street, both ways
 N.P.forEach((q,j)=>{for(const dir of[1,-1]){const k=KIND[q.hw>=4.3?'bus':q.thin?'sedan':'van'],off=s=>q.thin?.4:N.off(j,s,k)/* in an alley one drives in the middle */,b={K:k},a=dir>0?q.a+9:q.b-9,e=dir>0?q.b-9:q.a+9;if((e-a)*dir<4)return;const o=N.lane(j,a,dir,{},off(a));b.rx=o.x-Math.cos(o.psi)*k.wb;b.rz=o.z-Math.sin(o.psi)*k.wb
  for(let s=a;(e-s)*dir>0;s+=dir){if(j===0&&(s<112||s>t.finish-20))continue;b.at=s;drag(b,N.lane(j,s,dir,o,off(s)));if(Math.abs(s-a)<k.wb+2||j===0&&(s<126||s>t.finish-34))continue;look(b,'street '+j);metres++}}})
 // ---- round every corner that traffic may take, out of the side street and into it
 for(const m of t.P?N.M:[]){const q=N.P[m.of],big=q.hw>=4.3,k=KIND[big?'bus':q.thin?'scoot':'van']
  for(const way of['in','out'])for(const dir of[1,-1]){const b={K:k},own=way==='out',from=own?{own:1,j:m.of,s:m.p,dir:m.end?1:-1}:{j:m.on,s:m.s,dir,hw:m.h},to=own?{j:m.on,s:m.s,dir}:{own:1,j:m.of,s:m.p,dir:m.end?-1:1},c=T.curve(b,m,from,to),name=way+' '+(m.s|0)+(dir>0?'+':'-')
   const a=N.lane(from.j,c.s0,from.dir,{},N.off(from.j,c.s0,k)),r0=c.s0-from.dir*k.wb,a0=N.lane(from.j,r0,from.dir,{},N.off(from.j,r0,k));/* the back wheels stand where they came from, on the bend of the road and not on its tangent */b.rx=a0.x;b.rz=a0.z;b.at=c.s0;const road=t.land.y(a.x,a.z);let lift=0
   for(let u=0;u<=c.len;u+=.4){let i=1;while(i<c.n-1&&c.U[i]<u)i++;const f=(u-c.U[i-1])/(c.U[i]-c.U[i-1]);drag(b,{x:c.X[i-1]+(c.X[i]-c.X[i-1])*f,z:c.Z[i-1]+(c.Z[i]-c.Z[i-1])*f});lift=Math.max(lift,look(b,name,null))}turns++}}
 const w=Object.entries(tight).sort((a,b)=>a[1]-b[1]).slice(0,5).map(([n,v])=>n+' '+v.toFixed(2));out.push(`${id}: ${N.P.length} streets, ${metres} m swept, ${turns} turns, least room ${w.join(' · ')}`)
 if(process.env.SHOW)console.log(id,bad.length,JSON.stringify(bad.filter((_,i)=>i%6===0).slice(0,40)))
 ok(!grown.size,id+': '+grown.size+' plants grow in the roadway, the first at '+[...grown].slice(0,6).map(i=>F[i*4].toFixed(0)+','+F[i*4+2].toFixed(0)).join(' '))
 ok(!bad.length,id+': something stands in the way: '+JSON.stringify(bad.slice(0,6)))
}
console.log(out.join('\n'))
