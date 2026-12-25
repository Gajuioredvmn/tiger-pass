// Two phones, one race, over lines of every quality: the real race, session and ghost code on both ends, only the line between them is make-believe.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {Race,DT} from '../js/race.js'
import {Line,Driver,LEVELS} from '../js/ai.js'
import {separateCars,wrap} from '../js/sim.js'
import {Duel} from '../js/duel.js'
import {pack,unpack,SIZE} from '../js/ghost.js'

const file=n=>readFile(new URL('../'+n,import.meta.url))
const track=trackFromPack(parsePack(await fetchBuf('data:image/png;base64,'+(await file('data/world.png')).toString('base64'))))
const line=new Line(track,JSON.parse(await file('data/line.json')))
const rng=s=>()=>(s=s*16807%2147483647)/2147483647,pct=(a,q)=>a.length?[...a].sort((x,y)=>x-y)[Math.min(a.length-1,a.length*q|0)]:0

/** delay and jitter in seconds, loss as a share, skew: how far the guest's clock is out */
class Air{constructor(o,rnd){this.o=o;this.rnd=rnd;this.t=0;this.q=[];this.k=0}
 ends(){const air=this,mk=i=>class{constructor(o,on){this.on=on;this.rtt=air.o.delay*2;air['e'+i]=this}
   now(){return air.t+(i?air.o.skew||0:0)}
   put(kind,v,sure){if(air.dead||!sure&&air.rnd()<air.o.loss)return false;let at=air.t+air.o.delay+air.rnd()*air.o.jitter*(air.rnd()<.05?4:1);if(sure){if(air.rnd()<air.o.loss)at+=air.o.delay*2;at=Math.max(at,this.ls||0);this.ls=at}air.q.push([at,air.k++,1-i,kind,v]);return true}
   say(o){return this.put('msg',JSON.stringify(o),true)} wave(b){this.put('wave',b,false)} close(){}};return[mk(0),mk(1)]}
 run(t){this.t=t;this.q.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);while(this.q.length&&this.q[0][0]<=t){const[,,to,k,v]=this.q.shift(),e=this['e'+to];k==='msg'?e.on.msg(JSON.parse(v)):e.on.wave(new DataView(v))}}
 cut(){this.dead=true;this.q.length=0;this.e0.on.down();this.e1.on.down()}}
const look={paint:0,livery:0,wheel:0,rim:0}
function battle(o={}){const rnd=rng(o.seed||7),air=new Air({delay:.045,jitter:.02,loss:.02,skew:.004,...o.air},rnd),L=air.ends(),cars=o.cars||['tsubame','kitsune']
 const ph=[0,1].map(i=>{const P={i,acc:0,next:i*.004};P.d=new Duel({host:!i,Link:L[i],me:{car:cars[i],look,tune:{},mode:'normal',road:'tiger'},room:{road:'tiger',tod:'day',rain:false}},{change:k=>{if(k!=='start')return;P.R=new Race(track,line,{car:cars[i],rival:P.d.him.car,rtune:P.d.him.tune,level:2,mode:'normal',rubber:0,seed:5,net:P.d,side:i?-1:1});P.bot=new Driver(P.R.p,line,{...LEVELS[o.lv?.[i]??5],drift:.5},(o.seed||7)*13+i*77);P.film=air.t+1+i*.7}});return P})
 air.e0.on.ready('1234');air.e0.on.up();air.e1.on.up();air.run(.6);ph[0].d.ready();ph[1].d.ready()
 const S={side:[],along:[],jump:0,over:0,n:0,air,ph};let t=.6
 while(t<(o.max||240)){t+=DT;air.run(t)
  for(const P of ph){const{i,R,d:D}=P;if(!R||t<P.film)continue;if(!P.line){P.line=1;D.atLine()}if(t<P.next)continue
   const dt=1/(o.fps?.[i]||60)*(1+(rnd()-.5)*.3)+(rnd()<.01?.05:0);P.next=t+dt;if(o.sleep&&i===o.sleep[0]&&t>o.sleep[1]&&!P.slept){P.slept=1;P.next=t+o.sleep[2];continue}
   if(R.phase==='grid'){R.time=D.T();if(D.count()>=3){R.go();D.stage='race';R.time=D.T();P.go=t}}
   if(R.net&&D.watch()){R.release(true);P.alone=t}
   P.acc=Math.min(P.acc+(R.net&&R.phase!=='grid'?D.pace(Math.min(dt,.05),R.time,P.acc):dt),.2)
   while(P.acc>=DT){P.acc-=DT;const I=R.phase==='grid'?{st:0,thr:.5,brk:0,hb:0}:{...P.bot.step(DT,R.r)};if(o.act)o.act(P,R,I);R.step(DT,I)
    for(const e of R.ev){if(e.t==='finish')P.win=e;if(R.net)D.event(e,R.time);else if(e.t==='second'&&!e.w)D.second(e.time)}R.ev.length=0
    const g=R.r;if(R.net&&R.phase==='race'){const q=P.prev;if(q&&q.res===g.resetId)S.jump=Math.max(S.jump,Math.hypot(g.x-q.x-g.vx*DT,g.z-q.z-g.vz*DT));P.prev={x:g.x,z:g.z,res:g.resetId}
     assert(Number.isFinite(g.x+g.y+g.z+g.psi+g.rpm+R.p.x));if((R.p.x-g.x)**2+(R.p.z-g.z)**2<30){const a={...R.p},b={...g},u=[a.x,a.z,b.x,b.z];if(separateCars(a,b))S.over=Math.max(S.over,Math.hypot(a.x-u[0]-b.x+u[2],a.z-u[1]-b.z+u[3]))}}}
   if(R.net)D.send(dt,R)}
  if(o.each)o.each(S,t)
  if(++S.n%8===0&&ph[0].R&&ph[1].R)for(const i of[0,1]){const A=ph[i].R,B=ph[1-i].R;if(A.phase==='race'&&B.phase==='race'&&B.net&&Math.abs(A.time-B.time)<.03&&A.time>.5){const p=A.p,g=B.r,q=B.time-A.time,x=p.x+p.vx*q-g.x,z=p.z+p.vz*q-g.z,h=track.th_(p.s);S.along.push(Math.abs(x*Math.cos(h)+z*Math.sin(h)));S.side.push(Math.abs(-x*Math.sin(h)+z*Math.cos(h)))}}
  if(ph.every(P=>P.win&&(P.R.gapWin||P.R.fin[0]&&P.R.fin[1]))){S.end=(S.end||0)+DT;if(S.end>1)break}}
 S.t=t;return S}
/** both phones must tell the same story */
function agree(S,n){const[a,b]=S.ph;assert(a.win&&b.win,n+': somebody has no result');assert.equal(a.win.w,1-b.win.w,n+': two winners');if(!a.R.gapWin){const w=a.win.w?1:0,W=S.ph[w];assert(Math.abs(a.R.fin[w]-b.R.fin[1-w])<1e-4,n+': winning times differ');const own=S.ph[1-w].R.fin[0],told=W.d.late||W.d.his;/* he may have crossed the line before he could know that he was second */assert(Math.abs(own-told)<1e-4,n+': second times differ')}}

// 1. a report survives the trip, and rubbish does not get in
{const R=new Race(track,line,{car:'rusa',rival:'shihu',level:2,seed:3});R.go();const I={st:.2,thr:1,brk:0,hb:0};for(let i=0;i<1500;i++)R.step(DT,I);const c=R.p,b=pack(c,R.time,1.5,{race:3,seq:9,score:84.5});assert.equal(b.byteLength,SIZE);const v=unpack(new DataView(b));assert(Math.abs(v.x-c.x)<.001&&Math.abs(v.z-c.z)<.001&&Math.abs(wrap(v.psi-c.psi))<2e-4&&Math.abs(v.rpm-c.rpm)<1&&v.gear===c.gear&&v.score===84.5&&Math.abs(v.vx-c.vx)<.01)
 assert.equal(unpack(new DataView(new ArrayBuffer(12))),null);const bad=new DataView(b);bad.setFloat32(8,NaN,true);assert.equal(unpack(bad),null)
 const D=new Duel({host:false,code:'1111',Link:class{constructor(o,on){this.on=on}now(){return 0}say(){}wave(){}close(){}},me:{car:'rusa',look,tune:{},mode:'normal',road:'tiger'}});for(const m of[{k:'me'},{k:'me',car:'__proto__'},{k:'me',car:'rusa',look:{paint:'x',wheel:1e9},tune:{engine:-4}},{k:'room',road:'nowhere'},{k:'go',n:'1'},{k:'e',e:{t:'finish'},T:1},{k:'bump',d:[1,2]},{k:'fin',t:-1},{k:'count',at:1e9},{k:'zzz'}])D.msg(m);assert.equal(D.him.look.wheel,4);assert.equal(D.him.look.paint,0);assert.equal(D.him.tune.engine,0);assert.equal(D.room,null);assert.equal(D.goAt,0)}

// 2. whole races
const LINES={'same Wi-Fi':[{delay:.012,jitter:.008,loss:.005},.05,.06],'4G':[{delay:.045,jitter:.02,loss:.02},.10,.10],'through a relay':[{delay:.11,jitter:.04,loss:.04},.35,.25],'a bad day':[{delay:.175,jitter:.08,loss:.12,skew:.02},.60,.45]}
for(const n in LINES)for(const[seed,cars]of[[3,['tsubame','okami']],[8,['kitsune','kitsune']]]){const[air,side,along]=LINES[n],S=battle({seed,air,cars});agree(S,n);const a=pct(S.side,.95),b=pct(S.along,.95);console.log(n.padEnd(16),cars.join(' - ').padEnd(18),'95% of the time within',a.toFixed(2)+' m across,',b.toFixed(2)+' m along; largest step',S.jump.toFixed(2)+' m, overlap',S.over.toFixed(2)+' m; won by',S.ph[0].win.w?'guest':'host')
 assert(a<side&&b<along,n+' '+a+' '+b);assert(S.jump<.45,n+' jump '+S.jump);assert(S.over<.30,n+' overlap '+S.over)}
// 3. one phone draws 22 frames a second, the other one sleeps for three seconds in the middle
{const S=battle({seed:5,fps:[22,60],sleep:[1,40,3]});agree(S,'slow and sleepy')}
// 4. put back on the road: a cut on the other phone, no flight through the hedge
{let k=0;const S=battle({seed:4,max:40,act:(P,R)=>{if(!P.i&&R.time>25&&!k){k=1;R.respawn(0);S0=P}}});var S0;assert(k&&S.ph[1].d.ghost.cut>=2);assert(S.jump<.45)}
// 5. too far apart: the host says so, both believe it
{const S=battle({seed:6,act:(P,R,I)=>{if(P.i&&R.time>12){I.thr=0;I.brk=1}}});agree(S,'left behind');assert(S.ph[0].R.gapWin&&S.ph[1].R.gapWin&&S.ph[0].win.w===0)}
// 6. the line breaks for good: after a few seconds the computer drives the friend's car, on either phone, and the race goes on to the end
{let c=0;const S=battle({seed:9,each:(S,t)=>{if(t>45&&!c){c=1;S.air.cut()}}});for(const P of S.ph){assert(P.alone>49&&P.alone<53,'taken over at '+P.alone);assert(P.win&&P.R.fin[0]>90)}}
// 7. a knock only one phone saw reaches the other one; one that both saw is not paid for twice
{const S=battle({seed:3,max:20}),P=S.ph[1],R=P.R,v=R.p.vx;P.d.felt=-9;P.d.msg({k:'bump',n:P.d.n,T:R.time,d:[2,0,0],v:3,x:R.p.x,z:R.p.z,who:1});const s=R.pen[0].score;R.r.x+=40;R.step(DT,{st:0,thr:0,brk:0,hb:0});assert(R.p.vx-v>1.2,'not felt');assert(R.pen[0].score<s,'the one at fault pays');P.d.msg({k:'bump',n:P.d.n,T:R.time,d:[9,0,0],v:3,x:0,z:0,who:0});const w=R.p.vx;R.step(DT,{st:0,thr:0,brk:0,hb:0});assert(Math.abs(R.p.vx-w)<.6,'felt twice')}
// 8. the hidden ledger works across the line: his mistakes make my car pull a little harder, and nothing else
{const at=bad=>{let k=0;const S=battle({seed:3,max:36,act:(P,R)=>{if(bad&&P.i&&R.time>8+k*4&&k<5){k++;R.pen[0].take('wall',14)}}});return S.ph[0].R.p.s};const a=at(false),b=at(true);console.log('friend made five mistakes: ahead by',(b-a).toFixed(1),'m more');assert(b-a>6)}
console.log('Two-phone battle passed')
