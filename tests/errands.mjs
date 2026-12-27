// 路人上下車：四種車的門切得開、關得回去；下車、等車、停車去買東西再開走，全都從頭走到尾；沒有人瞬間移動、穿牆、穿過門板；車被撞了駕駛會回來；開車衝過去他會閃；停著的車不會讓後面塞死
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {TRACKS} from '../js/tracks.js'
import {Ground,lie} from '../js/open.js'
import {join} from '../js/traffic-view.js'
import {Traffic} from '../js/traffic.js'
import {Errands,sit,hips} from '../js/errands.js'
import {DOOR,cut} from '../js/street-door.js'
const ROOT=new URL('../',import.meta.url),ok=(c,m)=>{if(!c)throw Error(m)}
const pack=async f=>parsePack(await fetchBuf('data:image/png;base64,'+(await readFile(new URL(f,ROOT))).toString('base64')))
const seeded=sd=>()=>{sd=(sd*16807)%2147483647;return sd/2147483647}
// ---- the doors
{const pk=join(await pack('data/cars/street.png'),await pack('data/cars/street2.png')),h=pk.h;for(const k in DOOR){const D=DOOR[k],c=h.cars[k],p=c.pk||pk,l=c.parts.body[0],q=cut(p,l,D,h.mats),n=p.get(l.i).length/3;ok(q.leaf.i.length/3>300&&q.shell.i.length/3>n*.7,'a door cut out of the '+k)
 let x0=9,x1=-9,z=9;for(let i=0;i<q.leaf.p.length;i+=4){x0=Math.min(x0,q.leaf.p[i]);x1=Math.max(x1,q.leaf.p[i]);z=Math.min(z,q.leaf.p[i+2]*D.side)}ok(x1<=D.hinge+.03&&x1-x0>.6&&x1-x0<1.2&&z>.40,'the '+k+' door is one door wide and takes no seat with it: '+[x0,x1,z].map(v=>v.toFixed(2)))
 for(const v of[q.leaf,q.shell])for(let i=0;i<v.p.length;i++)ok(v.p[i]===v.p[i],'no holes in the numbers')
 /* getting in and out: no step backwards, feet on the ground at the end, shins clear of the open door */
 let a=null;for(let u=0;u<=1.0001;u+=.02){const o=sit(u,k,{});ok(o.y>-.4&&Math.abs(o.z)<1.6&&o.turn>=-1e-6&&o.turn<=1.0001,'a pose');if(a){ok(Math.hypot(o.x-a.x,o.z-a.z)<.10&&Math.abs(o.c-a.c)<.12&&o.turn>=a.turn-1e-6,'smoothly '+k+' '+u)}a=o
  const t=o.turn*Math.PI/2,th=1.45*o.c,r=.387*Math.sin(th)+.43*Math.sin(o.lift)+.13,A=1.26,dx=D.hinge-(o.x+Math.cos(t)*r),dz=o.z+Math.sin(t)*r-c.W/2+.03/* the toes; the leaf runs from the hinge outwards and a little forward */,off=dx*Math.sin(A)-dz*Math.cos(A);if(dz>0)ok(off>.05,'the feet stay on his side of the door: '+k+' '+u.toFixed(2)+' '+off.toFixed(2));if(Math.abs(dz)<.12)ok(.865+o.y-.387*Math.cos(th)-.478*Math.cos(o.lift)>.235,'and go over the sill '+k+' '+u.toFixed(2))}
 const e=sit(1,k,{});ok(Math.abs(e.y)<.01&&e.c<.01&&e.z>W0(c)+.35,'and then he stands beside it')}
function W0(c){return c.W/2}}
ok(Math.abs(hips(0)-.865)<.001,'upright')
const K=TRACKS.nfa,t=trackFromPack(await pack(K.dir+'world.png'));t.dress(K,false);lie(t,new Ground(await pack(K.dir+'ground.png')))
const me=(s,d,v=0)=>{const o=t.pos(s,d),h=t.th_(s);return{x:o.x,y:o.y+.5,z:o.z,psi:h,vx:Math.cos(h)*v,vz:Math.sin(h)*v,spd:v,zcg:.5,r:0,Iz:1800,sp:{L:4.2,W:1.7,m:1100,id:'x'},dent(){},s0:s,dir:1}}
// ---- four minutes at four places
const all={drop:0,pick:0,stop:0};let longest=0
for(const[at,sd]of[[820,21],[1100,3],[3100,12],[400,5]]){const T=new Traffic(t,{n:16,rnd:seeded(sd),land:t.land,mix:{taxi:6,sedan:4,suv:3,hatch:3}}),p=me(at,-9);T.fill(p);const Er=T.err=new Errands(T,{rnd:seeded(sd+1),first:1}),E={x:p.x,z:p.z,fx:Math.cos(p.psi),fz:Math.sin(p.psi)},last=new Map(),shut=new Map()
 for(let i=0;i<60*240;i++){T.step(1/60,p,p);Er.step(1/60,T.meB,E);if(i%1440===0){E.fx=-E.fx;E.fz=-E.fz}Er.ev.length=0
  for(const q of Er.P){const l=last.get(q);if(l)ok(Math.hypot(q.x-l[0],q.z-l[1])<.09&&Math.abs(q.y-l[2])<.06,'nobody jumps: '+[at,(i/60).toFixed(1),q.id,Math.hypot(q.x-l[0],q.z-l[1]).toFixed(2),(q.y-l[2]).toFixed(2),Er.J.map(j=>j.kind+':'+j.st+j.t.toFixed(1)+(j.p===q?'*':''))]);last.set(q,[q.x,q.z,q.y]);if(!q.seat)ok(t.land.sd(q.x,q.z)>.12,'nobody walks through a wall');ok(q.x===q.x&&q.yaw===q.yaw,'a place')}
  for(const b of T.L){if(b.door>0&&b.v>.05&&b.mode==='road')throw Error('drives with the door open '+b.kind);if(b.empty&&b.v>.05&&b.mode==='road')throw Error('drives with nobody in it');if(b.wait>longest)longest=b.wait}
  for(const j of Er.J)ok(j.t<62,'nobody is stuck: '+j.kind+' '+j.st)}
 for(const k in all)all[k]+=Er.done[k]}
ok(all.drop>=8&&all.pick>=3&&all.stop>=6,'all three happen: '+JSON.stringify(all))
// ---- somebody runs into his car while he is in the shop; and somebody drives at him
{const T=new Traffic(t,{n:0,rnd:seeded(4),land:t.land}),p=me(780,-9);const Er=T.err=new Errands(T,{rnd:seeded(5),first:1e9}),b=T.add('sedan',0,815,1,6),E={x:p.x,z:p.z,fx:Math.cos(p.psi),fz:Math.sin(p.psi)};b.fade=1;const w=Er.shop(832,1);ok(w,'a shop to go to');Er.halt(b,832);Er.J.push({kind:'stop',b,st:'come',t:0,w,who:'clerk',seed:3});let i=0;const run=(f,n=60*90)=>{for(let k=0;k<n;k++){T.step(1/60,p,p);T.touch(p,1/60);Er.step(1/60,T.meB,E);i++;if(f())return true}return false}
 ok(run(()=>Er.J[0].st==='shop'),'he gets there');const x0=b.x,z0=b.z,c=Math.cos(b.psi),s=Math.sin(b.psi);Object.assign(p,{x:b.x-c*8,z:b.z-s*8,psi:b.psi,vx:c*11,vz:s*11,spd:11,y:b.y+.5});let hit=0;run(()=>{p.x+=p.vx/60;p.z+=p.vz/60;p.spd=Math.hypot(p.vx,p.vz);if(b.mode==='free')hit=1;return hit&&p.spd<8},240);ok(hit&&Math.hypot(b.x-x0,b.z-z0)<20,'the empty car is knocked away');Object.assign(p,me(780,-9));ok(b.empty,'with nobody in it');ok(run(()=>!Er.J.length,60*120),'and that is the end of it');ok(!b.door,'the door is shut again');ok(!b.empty||b.lost,'he drove off in it, or left it: '+b.empty)
 /* straight at somebody on foot */Er.clear();const g=t.pos(820,8.2),q=Er.make('lady',3,1,g.x,Er.floor(g.x,g.z,g.y),g.z,0);q.way={x:g.x,z:g.z,s:820,dir:1,side:1,n:0};const h=t.th_(820);let near=9;Object.assign(p,{x:g.x-Math.cos(h)*22,z:g.z-Math.sin(h)*22,psi:h,vx:Math.cos(h)*15,vz:Math.sin(h)*15,spd:15,y:g.y+.5});for(let k=0;k<180;k++){p.x+=p.vx/60;p.z+=p.vz/60;T.step(1/60,p,p);Er.step(1/60,T.meB,E);const dx=q.x-p.x,dz=q.z-p.z,u=dx*Math.cos(h)+dz*Math.sin(h),y=-dx*Math.sin(h)+dz*Math.cos(h);if(Math.abs(u)<2.1)near=Math.min(near,Math.abs(y)-.85)}ok(near>.15,'she leaps aside: '+near.toFixed(2))}
console.log('errands',JSON.stringify(all),'longest wait behind',longest.toFixed(0)+' s')
