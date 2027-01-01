// 平交道：柵欄在車頭到之前就放到底、車尾過完才開；路上的車不會停在鐵軌上，也不會被火車撞到；硬闖會斷柵欄、被車頭推走
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {TRACKS} from '../js/tracks.js'
import {RING} from '../js/people.js'
import {Ground,lie} from '../js/open.js'
import {Railway,EVERY,WARN,FALL} from '../js/railway.js'
import {Traffic} from '../js/traffic.js'
const ROOT=new URL('../',import.meta.url),ok=(c,m)=>{if(!c)throw Error(m)}
const pack=async f=>parsePack(await fetchBuf('data:image/png;base64,'+(await readFile(new URL(f,ROOT))).toString('base64')))
const seeded=sd=>()=>{sd=(sd*16807)%2147483647;return sd/2147483647}
for(const[id]of RING){const K=TRACKS[id];if(!K.rail)continue
 const J=JSON.parse(await readFile(new URL(K.dir+'rail.json',ROOT))),R=new Railway(J,{}),t=trackFromPack(await pack(K.dir+'world.png'));t.dress(K,false);lie(t,new Ground(await pack(K.dir+'ground.png')))
 for(const A of J.cross.arms)ok(Math.abs(Math.hypot(A[3],A[4])-1)<.01&&A[5]>6&&A[5]<16&&A.length===12,'an arm points across the road')
 // ---- a whole round of trains, both kinds and both ways
 let shut=0,n=0,min=9,was=null,up=0;for(let x=0;x<EVERY*6;x+=.1){const[k,ring]=R.bars(x),h=R.here(x);n++;if(k>.05||ring>=0)shut++;ok(k>=0&&k<=1,'bars');if(h){min=Math.min(min,k);ok(ring>=0,'it rings while one is there');if(!was)up++}was=h}
 ok(min>.999,'down before the nose is there, and until the tail is through: '+min);ok(up>=5,'a train in every round '+up);console.log(id,'trains',up,'shut',(shut/n*100).toFixed(0)+'% of the time');ok(shut/n<.5,'open more often than shut')
 // it moves without jumps
 for(const[K2,d]of[[{n:4,v:16,stop:1},1],[{n:8,v:23},-1]]){let a=R.nose(K2,d,-40);for(let x=-40;x<60;x+=.05){const b=R.nose(K2,d,x);ok(b-a>-1e-6&&b-a<K2.v*.051,'it runs on evenly');a=b}}
 // ---- the cars of the street
 const S=t.far(J.cross.s),o=t.pos(S,2),hd=t.th_(S),me={x:o.x-30,y:o.y,z:o.z-40,psi:hd,vx:0,vz:0,spd:0,zcg:.5,r:0,Iz:1800,sp:{L:4.2,W:1.7,m:1100,id:'x'},dent(){},s0:S,dir:1}
 ok(Math.hypot(t.pos(S,0).x-J.cross.at[0],t.pos(S,0).z-J.cross.at[2])<4,'the crossing lies on its street')
 {const T=new Traffic(t,{n:26,rnd:seeded(7),land:t.land,mix:K.mix,areas:K.areas});T.rails(R);ok(T.gate,'the traffic knows of it');T.fill(me);let over=0,hit=0,on=0,stood=0,jam=0;const side=new Map();
  for(let i=0;i<60*EVERY*6;i++){T.step(1/60,me);const h=R.here(T.time,0);for(const b of T.L){if(!b.seg||b.seg.j!==T.gate.j)continue;const u=b.seg.dir*(b.seg.s-T.gate.s),half=b.K.L/2;const w=side.get(b);if(w!==undefined&&w<0&&u>=0)over++;side.set(b,u);if(Math.abs(u)<3.2+half){on++;if(b.v<.3)stood++;if(h&&Math.abs(u)<2.6+half)hit++}if(u<0&&u>-40&&b.v<.2)jam=Math.max(jam,b.wait||0)}}
  console.log(id,'cars over the crossing',over,'moments before a train',hit,'stood on the track',stood,'longest wait',jam.toFixed(0),'s');ok(over>=4,'they do cross');ok(hit===0,'nobody is on the track when it comes');ok(stood===0,'nobody stops on it');ok(jam<90,'and they go on')}
 // ---- through the bars, and before the nose
 {let x=0;while(!R.here(x))x+=.1;const c=Math.cos(hd),s=Math.sin(hd),p={x:J.cross.at[0]-c*22,z:J.cross.at[2]-s*22,psi:hd,vx:c*14,vz:s*14,r:0,sp:{L:4.2,W:1.7}};p.x+=-s*3;p.z+=c*3;let bar=0;for(let q=x-3;q<x-1;q+=1/60){const e=R.meet(p,q);if(e&&e.t==='bar')bar++;p.x+=p.vx/60;p.z+=p.vz/60}ok(bar>=1&&bar<=2,'a bar breaks once '+bar)}
 {let x=0;while(!R.here(x))x+=.02;const p={x:J.cross.at[0],z:J.cross.at[2],psi:hd,vx:0,vz:0,r:0,sp:{L:4.2,W:1.7}};let v=0,far=0;const h=R.here(x+.1),side=R.A.at(R.s0,[0,0,0]);p.x=J.cross.at[0];p.z=J.cross.at[2];for(let q=x-1;q<x+14;q+=1/60){const e=R.meet(p,q);if(e&&e.t==='train')v=Math.max(v,e.v);p.x+=p.vx/60;p.z+=p.vz/60;p.psi+=p.r/60;p.vx*=.985;p.vz*=.985;p.r*=.98}far=Math.hypot(p.x-J.cross.at[0],p.z-J.cross.at[2]);console.log(id,'hit by a train at',v.toFixed(1),'m/s, lies',far.toFixed(1),'m off');ok(v>5,'it hits');ok(far>4&&far<160,'and throws him');ok(!R.meet(p,x+40)||R.meet(p,x+40).t!=='train','and then lets him be')}
 // ---- somebody on foot in the middle of the boards
 {let x=0;while(!R.here(x))x+=.05;let X=J.cross.at[0],Z=J.cross.at[2],m=9;for(let q=x-4;q<x+13;q+=1/60){const g=R.foot(X,Z,q);if(g){X+=g[0];Z+=g[1]}const h=R.here(q,0);if(h){const t_=R.A.near(X,Z),a=R.A.at(Math.max(0,t_-1),[0,0,0]),b=R.A.at(t_+1,[0,0,0]),l=Math.hypot(b[0]-a[0],b[2]-a[2]),lat=(-(X-a[0])*(b[2]-a[2])+(Z-a[2])*(b[0]-a[0]))/l-J.off*h.d;m=Math.min(m,Math.abs(lat))}}ok(m>1.6,'he gets out of its way '+m.toFixed(2))}
}
console.log('railway ok')
