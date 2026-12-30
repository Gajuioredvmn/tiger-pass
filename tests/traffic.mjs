// 路上的車：號誌不會兩邊同時綠、照燈停、不會互相穿過去；撞到的車照重量被推開、會凹、過一陣子自己開走；機車一定閃得開
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {TRACKS} from '../js/tracks.js'
import {Ground,lie} from '../js/open.js'
import {Race,DT} from '../js/race.js'
import {Line} from '../js/ai.js'
import {join} from '../js/traffic-view.js'
import {Traffic,KIND,lightAt,CYCLE,FLAG,stopAt} from '../js/traffic.js'
const ROOT=new URL('../',import.meta.url),ok=(c,m)=>{if(!c)throw Error(m)}
const pack=async f=>parsePack(await fetchBuf('data:image/png;base64,'+(await readFile(new URL(f,ROOT))).toString('base64')))
const seeded=sd=>()=>{sd=(sd*16807)%2147483647;return sd/2147483647}
// ---- the lights
for(let x=0;x<CYCLE*2;x+=.1){const[a,l]=lightAt(x,7,0),[b,r]=lightAt(x,7,1);ok(a===2||b===2,'never two directions at once '+x);ok(l>0&&r>0&&l<=CYCLE&&r<=CYCLE,'seconds left')}
const K=TRACKS.nfa,t=trackFromPack(await pack(K.dir+'world.png'));t.dress(K,false);lie(t,new Ground(await pack(K.dir+'ground.png')))
ok(t.info.lights.length>=5&&t.info.sig.length>=t.info.lights.length*2,'lights hang there');ok(t.info.sig.every(h=>t.info.lights[h[0]]&&h.length>=13),'and belong to a junction')
// ---- what is drawn is what they drive
{const h=join(await pack('data/cars/street.png'),await pack('data/cars/street2.png')).h;for(const k in KIND){const c=h.cars[k];ok(c,'a mesh for '+k);const w=c.ax.map(a=>a[0]),f=Math.max(...w)-c.x0;ok(Math.abs(c.L-KIND[k].L)<.12&&Math.abs(c.W-KIND[k].W)<.14&&Math.abs(c.x0-KIND[k].x0)<.05,'measures of '+k);ok(Math.abs(f-KIND[k].f)<.05,'front axle of '+k+' '+f.toFixed(3));ok(c.parts.body.length===2&&c.parts.far.length===1,'sizes of '+k)}}
const box=b=>({x:b.x,z:b.z,c:Math.cos(b.psi),s:Math.sin(b.psi),l:b.sp.L/2,w:b.sp.W/2}),deep=(a,b)=>{const dx=b.x-a.x,dz=b.z-a.z;let m=9;for(const[A,B]of[[a,b],[b,a]])for(const[x,z,h]of[[A.c,A.s,A.l],[-A.s,A.c,A.w]])m=Math.min(m,h+Math.abs(B.c*x+B.s*z)*B.l+Math.abs(-B.s*x+B.c*z)*B.w-Math.abs(dx*x+dz*z));return m}
const me=(s,d,v)=>{const o=t.pos(s,d),h=t.th_(s);return{x:o.x,y:o.y+.5,z:o.z,psi:h,vx:Math.cos(h)*v,vz:Math.sin(h)*v,spd:v,zcg:.5,r:0,Iz:1800,sp:{L:4.2,W:1.7,m:1100,id:'x'},dent(){},s0:s,dir:1}}
// ---- four minutes of an ordinary day at two places: they get on, stop for red, and keep out of each other
for(const[at,sd]of[[1100,21],[3000,12]]){const T=new Traffic(t,{n:24,rnd:seeded(sd),land:t.land}),p=me(at,9,0);T.fill(p);let hit=0,red=0,wait=0,turns=0,worst='';for(let i=0;i<60*240;i++){const was=T.L.map(b=>[b,b.seg&&b.seg.j===0&&!b.turn?b.seg.s:null,b.seg&&b.seg.dir]);T.step(1/60,p,p);T.touch(p,1/60)
  for(const[b,s,dir]of was){if(s===null||b.gone||!b.seg||b.seg.j||b.turn)continue;for(const l of T.net.S){if(!l.m||l.m.on)continue;const e=l.m.s-dir*stopAt(l.m,dir,b.K)-dir*(b.K.L/2-b.K.f);if((e-s)*dir>0&&(e-b.seg.s)*dir<=0&&lightAt(T.time,l.off,0)[0]===2&&lightAt(T.time-.4,l.off,0)[0]===2)red++}}
  if(i%10===0){const B=T.L.map(box);for(let a=0;a<B.length;a++)for(let b=a+1;b<B.length;b++)if(Math.hypot(B[a].x-B[b].x,B[a].z-B[b].z)<12){const m=deep(B[a],B[b]);if(m>.25){hit++;worst=T.L[a].kind+'/'+T.L[b].kind+' '+m.toFixed(2)}}}
  for(const b of T.L){if(b.turn&&!b.t_)turns++;b.t_=!!b.turn;wait=Math.max(wait,b.wait)}}
 console.log('at',at,'cars',T.L.length,'turns',turns,'through red',red,'overlaps',hit,worst,'longest jam',wait.toFixed(0),'s');ok(T.L.length>=20,'they keep coming');ok(turns>12,'they turn off');ok(red===0,'nobody drives through red');ok(hit===0,'they do not drive through each other');ok(wait<60,'no jam');ok(T.L.every(b=>Number.isFinite(b.x+b.z+b.psi+b.y)),'numbers')}
// ---- a real car into the back of each of them
const line=new Line(t,JSON.parse(await readFile(new URL(K.dir+'line.json',ROOT)))),far={}
for(const kind of['hatch','taxi','truck','bus','dumper']){const R=new Race(t,line,{car:'tsubame',rival:'kitsune',rain:false,level:1,mode:'normal',seed:3});R.solo=true;R.phase='race';const p=R.p,T=new Traffic(t,{n:0,rnd:seeded(5),land:t.land});R.r.reset(26,-2,0);const b=T.add(kind,0,1130,1,0);b.temper=1e-4;p.reset(1130-b.K.L/2-9,T.net.off(0,1130,b.K),16);const x0=b.x,z0=b.z,v0=16;let v1=null,crash=0,lost=0;
 const eye=()=>({x:p.x,y:p.y,z:p.z,psi:p.psi,vx:p.vx,vz:p.vz,spd:p.spd,sp:p.sp,zcg:p.zcg,s0:p.s,dir:1});for(let i=0;i<120*4;i++){R.step(DT,{st:0,thr:0,brk:i>120?1:0,hb:0});T.touch(p,DT);if(i%2===0){for(const e of T.ev)if(e.t==='crash'&&e.me)crash=Math.max(crash,e.v);T.step(DT*2,eye(),p)}if(crash&&v1===null)v1=Math.hypot(p.vx,p.vz)}
 far[kind]=Math.hypot(b.x-x0,b.z-z0);ok(crash>6,kind+' was hit '+crash);ok(b.dents.length&&b.hurt>.05,'and has a dent');ok(v1<v0-(b.K.m>5000?8:3),'it costs speed '+v1);ok(deep(box(b),box({x:p.x,z:p.z,psi:p.psi,sp:p.sp}))<.1,'the two do not stand in each other');
 // he gets over it: warning lights first, then on he goes
 if(kind==='taxi'){ok((b.flags&(FLAG.left|FLAG.right))===(FLAG.left|FLAG.right),'warning lights');const o=t.pos(1130,12);b.temper=1;b.hurt=Math.min(b.hurt,.5);const q=me(1100,12,0),x1=b.x,z1=b.z;for(let i=0;i<60*25;i++){T.touch(q,1/60);T.step(1/60,q,q)}ok(b.mode==='road'&&Math.hypot(b.x-x1,b.z-z1)>30,'he drives on '+b.mode+' '+Math.hypot(b.x-x1,b.z-z1).toFixed(1))}}
console.log('pushed',Object.entries(far).map(([k,v])=>k+' '+v.toFixed(1)+' m').join(', '));ok(far.hatch>far.taxi*.9&&far.taxi>far.bus*2&&far.bus>=far.dumper*.8,'the lighter it is the further it goes')
// ---- nobody on two wheels is ever hit, however one drives
{let n=0,worst=-9;for(const[v,d,sd]of[[12,3.9,3],[28,3.8,5],[36,3.4,9],[24,-3.0,11],[33,-1.9,13]]){const T=new Traffic(t,{n:26,rnd:seeded(sd),land:t.land,mix:{moto:6,scoot:6}});let S=1000;const p=me(S,d,v);T.fill(p);for(let i=0;i<120*70;i++){S+=v*DT;if(S>4700)S=300;Object.assign(p,me(S,d,v));T.touch(p,DT);if(i%2===0)T.step(DT*2,p,p);for(const b of T.L)if(b.K.two){if(b.mode==='dodge'&&!b.k_){b.k_=1;n++}if(b.mode!=='dodge')b.k_=0;if(Math.hypot(b.x-p.x,b.z-p.z)<6)worst=Math.max(worst,deep(box(b),box(p)))}}}
 console.log('scooters that had to jump aside',n,'closest',(-worst).toFixed(2),'m');ok(n>12,'they do have to '+n);ok(worst<.06,'and all of them make it '+worst)}
console.log('ok')
