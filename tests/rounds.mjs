// 圓環：車子繞同一個方向、不會互相穿過去、不會塞死；一個城市可以有好幾個圓環
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {TRACKS} from '../js/tracks.js'
import {RING} from '../js/people.js'
import {Ground,lie} from '../js/open.js'
import {Traffic} from '../js/traffic.js'
import {Railway} from '../js/railway.js'
const ROOT=new URL('../',import.meta.url),ok=(c,m)=>{if(!c)throw Error(m)}
const pack=async f=>parsePack(await fetchBuf('data:image/png;base64,'+(await readFile(new URL(f,ROOT))).toString('base64')))
const seeded=sd=>()=>{sd=(sd*16807)%2147483647;return sd/2147483647}
const box=b=>({x:b.x,z:b.z,c:Math.cos(b.psi),s:Math.sin(b.psi),l:b.sp.L/2,w:b.sp.W/2}),deep=(a,b)=>{const dx=b.x-a.x,dz=b.z-a.z;let m=9;for(const[A,B]of[[a,b],[b,a]])for(const[x,z,h]of[[A.c,A.s,A.l],[-A.s,A.c,A.w]])m=Math.min(m,h+Math.abs(B.c*x+B.s*z)*B.l+Math.abs(-B.s*x+B.c*z)*B.w-Math.abs(dx*x+dz*z));return m}
for(const[id]of RING){const K=TRACKS[id];if(!K.ring)continue
 const t=trackFromPack(await pack(K.dir+'world.png'));t.dress(K,false);lie(t,new Ground(await pack(K.dir+'ground.png')));const R=K.rail?new Railway(JSON.parse(await readFile(new URL(K.dir+'rail.json',ROOT))),{}):null,rings=[].concat(K.ring)
 rings.forEach((r,n)=>{const S=(r.a+r.b)/2,o=t.pos(S,0),h=t.th_(S);/* its middle: a quarter turn to the left or right of the road that runs round it, where the other half of it comes back to */const P=t.P[r.j],far=t.pos((P[0]+P[1])/2,0),cx=(o.x+far.x)/2,cz=(o.z+far.z)/2,rad=Math.hypot(o.x-far.x,o.z-far.z)/2
  const me={x:cx,y:o.y+.5,z:cz,psi:h,vx:0,vz:0,spd:0,zcg:.5,r:0,Iz:1800,sp:{L:4.2,W:1.7,m:1100,id:'x'},dent(){},s0:S,dir:1},T=new Traffic(t,{n:26,rnd:seeded(11+n),land:t.land,mix:K.mix,areas:K.areas});T.rails(R);T.fill(me);let hit=0,worst='',jam=0,turn=0,wrong=0,N=0
  for(let i=0;i<60*200;i++){T.step(1/60,me);for(const b of T.L)jam=Math.max(jam,b.wait||0);if(i%10)continue;const B=T.L.map(box);for(let a=0;a<B.length;a++)for(let b=a+1;b<B.length;b++)if(Math.hypot(B[a].x-B[b].x,B[a].z-B[b].z)<12){const m=deep(B[a],B[b]);if(m>.25){hit++;worst=T.L[a].kind+'/'+T.L[b].kind+' '+m.toFixed(2)}}
   for(const b of T.L){const dx=b.x-cx,dz=b.z-cz,d=Math.hypot(dx,dz);if(d>rad+3||d<rad-4||b.v<2||b.turn)continue;N++;const w=(dx*Math.sin(b.psi)-dz*Math.cos(b.psi))/d;if(w>.5)wrong++;turn+=w<-.5?1:0}}
  console.log(`${id} ring ${n}: radius ${rad.toFixed(0)}, ${T.L.length} cars, seen going round ${turn} of ${N}, the wrong way ${wrong}, overlaps ${hit} ${worst}, longest wait ${jam.toFixed(0)} s`);ok(T.L.length>=12,'they keep coming');ok(turn>40,'they use it');ok(wrong===0,'one way round');ok(hit<=6/* a brush now and then where two come together, out of 1200 looks */,'they do not drive through each other '+worst);ok(jam<80,'no jam '+jam)})
}
console.log('rounds ok')
