// The optional 緩行 policy. The standard driving policy is tested in city-drive.mjs.
// 市區的分寸：踩住油門速度一段一段往上、不會突然暴衝；慢車和急彎前自己不再加；直線上方向穩、該轉的時候給足；山路上完全不變
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {TRACKS} from '../js/tracks.js'
import {Ground,lie,hand} from '../js/open.js'
import {Race,DT} from '../js/race.js'
import {Line} from '../js/ai.js'
import {Streets,lightAt,stopAt} from '../js/traffic.js'
import {StreetSense,TOUCH,climb} from '../js/street-sense.js'
const ROOT=new URL('../',import.meta.url),ok=(c,m)=>{if(!c)throw Error(m)}
const pack=async f=>parsePack(await fetchBuf('data:image/png;base64,'+(await readFile(new URL(f,ROOT))).toString('base64')))
const K=TRACKS.tp,t=trackFromPack(await pack(K.dir+'world.png'));t.dress(K,false);lie(t,new Ground(await pack(K.dir+'ground.png')))
const line=new Line(t,JSON.parse(await readFile(new URL(K.dir+'line.json',ROOT))))
/* the first light of the boulevard, and a moment at which it is green, and red, for the main road */
const lights=new Streets(t);{const l=lights.S[0];l.t0={};for(let q=0;q<200;q+=.5){const[c,left]=lightAt(q,l.off,0);if(left>14&&!(c in l.t0))l.t0[c]=q}/* the red is shorter than the way there: it stays red */l.t0[2]??=0}
/* a square without walls and without bends, so that only the foot is measured */
const flat=()=>{const q=Object.create(t),Y=t.at(t.y,3000);q.land={...t.land,sd:()=>9,kind:()=>0,y:()=>Y};q.free=()=>true;return q}
const start=(car,v,s,T=t)=>{const R=new Race(T,line,{car,rival:'okami',rain:false,mode:'normal',level:1,seed:5});R.solo=true;R.phase='race';R.time=14;const p=R.p;p.tr=hand(T,p);p.reset(s,1.5,v);R.r.reset(26,-2,0);return R}
/* the boulevard is straight here: a hundred metres back, and nothing else changes */
const back=p=>{if(p.s<3080)return;const a=t.pos(3080,0),b=t.pos(2980,0);p.x+=b.x-a.x;p.z+=b.z-a.z;p.s-=100;for(const w of p.w)if(w.x!==undefined){w.x+=b.x-a.x;w.z+=b.z-a.z}}
const out=[]
for(const car of Object.keys(TOUCH)){
 // ---- the foot stays down
 const R=start(car,.5,2960),N=new StreetSense(car,'ease'),I={st:0,thr:1,brk:0,hb:0},at={};N.see=function(){this.cap=99;this.turn=0;this.near=0};let top=0,jump=0,last=.5,peak=0
 const m=[40,60,80,100];R.p.calm=.95
 for(let i=0;i<24/DT;i++){back(R.p);const J=N.step(DT,I,R.p,1,R,null);R.step(DT,J);R.ev.length=0;const k=R.p.spd*3.6;for(const v of m)if(!at[v]&&k>=v)at[v]=i*DT;if(i%60===0&&i){const a=(R.p.spd-last)/(60*DT);if(i>240)peak=Math.max(peak,a);last=R.p.spd}top=k}
 ok(at[40]>1.9&&at[40]<4.2,car+': forty comes soon, not at once: '+at[40]);ok(at[60]>3.7&&at[60]<7.2,car+' sixty '+at[60]);ok(at[80]-at[60]>at[60]-at[40],car+': the faster, the slower it climbs');ok(at[80]>6.8&&at[80]<13,car+' eighty '+at[80]);ok(top<150&&top>95,car+' top '+top);ok(peak<5.7,car+': never a leap '+peak)
 // ---- off and on again: it goes on from where he is
 const v0=R.p.spd;for(let i=0;i<1.5/DT;i++){back(R.p);R.step(DT,N.step(DT,{st:0,thr:0,brk:0,hb:0},R.p,1,R,null))}const v1=R.p.spd;ok(v1<v0,'coasting');for(let i=0;i<1/DT;i++){back(R.p);R.step(DT,N.step(DT,I,R.p,1,R,null))}ok(R.p.spd-v1<2.6,car+': no leap when the foot comes back '+(R.p.spd-v1))
 out.push(car.padEnd(8)+' 40 '+at[40].toFixed(1)+' s  60 '+at[60].toFixed(1)+'  80 '+at[80].toFixed(1)+'  100 '+(at[100]||0).toFixed(1)+'  after 24 s '+top.toFixed(0)+' km/h')
 // ---- a slow car ahead: he does not run into it before the player has had time to think
 {const R=start(car,11,2960),N=new StreetSense(car,'ease'),b={x:0,z:0,y:0,vx:0,vz:0,K:{L:4.4,W:1.8}},o=t.pos(3010,1.5);b.x=o.x;b.z=o.z;b.y=o.y+.5;const th=t.th_(3010);b.vx=6*Math.cos(th);b.vz=6*Math.sin(th);let g=99,v=0;for(let i=0;i<7/DT&&g>.2;i++){b.x+=b.vx*DT;b.z+=b.vz*DT;R.step(DT,N.step(DT,I,R.p,1,R,{L:[b]}));R.ev.length=0;g=Math.min(g,Math.hypot(b.x-R.p.x,b.z-R.p.z)-4.4);v=R.p.spd}
  ok(g>.8,car+': the foot waits behind a slow car, gap '+g.toFixed(1));ok(v<10.4,car+': and comes down to its pace '+v.toFixed(1))}
 // ---- a right angle ahead with the foot flat on the floor
 {const R=start(car,14,3110),N=new StreetSense(car,'ease');let v=0;while(R.p.s<3190&&R.time<60){R.step(DT,N.step(DT,I,R.p,1,R,null));R.ev.length=0;v=R.p.spd}const w=t.at(R.vSafe,3200);ok(v<w*1.12,car+': he is not too fast for the corner '+v.toFixed(1)+' against '+w.toFixed(1))}
 // ---- a red light: he comes to it slowly by himself, never stops by himself, and goes faster again if one insists
 {const T=lights,l=T.S[0],M=l.s-stopAt(l.m,1,{}),run=(col,again)=>{const time=l.t0[col],R=start(car,14,l.s-116),N=new StreetSense(car,'ease'),tf={L:[],net:T,time};N.was=1;N.va=14;N.thr=.3;let v=0,i=0;while(R.p.s<M-R.p.sp.L/2&&R.time<60){const J=N.step(DT,again&&i>300&&i<330?{st:0,thr:0,brk:0,hb:0}:I,R.p,1,R,tf);R.step(DT,J);R.ev.length=0;v=R.p.spd;i++}return v};const r=run(2),g=run(0),k=run(2,1);ok(r<10.4&&r>5,car+': he rolls up to the red light '+r.toFixed(1));ok(g>13,car+': green, nothing holds him '+g.toFixed(1));ok(k>r+1,car+': he insists '+k.toFixed(1))}
 // ---- the wrist
 {const p={spd:15,s:3000,psi:t.th_(3000),x:0,z:0,y:0,kd:0,r:0,sp:{L:4,W:1.7},offR:false},N=new StreetSense(car,'ease'),R={t:flat(),vSafe:new Float32Array(t.n).fill(40)},hold=(st,T,v=15)=>{p.spd=v;let J;N.st=0;N.full=0;for(let i=0;i<T/DT;i++)J=N.step(DT,{st,thr:0,brk:0,hb:0},p,1,R,null);return J.st}
  const q=hold(.2,.6),h=hold(.5,.6),f=hold(1,1);ok(q<.09&&q>.01,car+': a small move is a small move '+q);ok(h<.40&&h>.2,car+' half '+h);ok(f>.97,car+': all of it is all of it '+f);ok(hold(.5,.6,4)>.44,car+': walking pace, full use of the wheel');const e=hold(-.5,.6);ok(Math.abs(e+h)<1e-6,'both hands alike')}
 // ---- on the pass nothing of this exists
 {const N=new StreetSense(car,'ease'),I={st:.3,thr:1,brk:0,hb:0},J=N.step(DT,I,{spd:20,s:500},0,{},null);ok(J.st===.3&&J.thr===1,'untouched on the pass')}
}
ok(climb(5)>climb(15)&&climb(15)>climb(25)&&climb(25)>climb(40),'the climb gets gentler');console.log(out.join('\n'))
