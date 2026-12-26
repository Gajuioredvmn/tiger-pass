// 六位對手的檢查：每條路都是一個比一個快、不撞牆；下雨天巡山的最快；每個人都有自己的車、臉、眼睛、台詞；被貼、關門、自己失手都照說明的來
import assert from 'node:assert/strict'
import {readFile,access} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {Race,DT} from '../js/race.js'
import {Line,LEVELS} from '../js/ai.js'
import {Cams} from '../js/cam.js'
import {CARS} from '../js/cars.js'
import {DEF} from '../js/game.js'
import {TRACKS} from '../js/tracks.js'
import {RIVALS} from '../js/story.js'
import {CAST} from '../js/cast.js'

const N=RIVALS.length,here=n=>new URL('../'+n,import.meta.url)
const lay=async dir=>{const kit=Object.values(TRACKS).find(t=>t.dir===dir),track=trackFromPack(parsePack(await fetchBuf('data:image/png;base64,'+(await readFile(here(dir+'world.png'))).toString('base64')))).dress(kit||{});return[track,new Line(track,JSON.parse(await readFile(here(dir+'line.json'))))]}

// ---- everybody is complete, and nobody shares a car ----
assert.equal(LEVELS.length,N);assert.equal(DEF.wins.length,N);assert.equal(new Set(RIVALS.map(r=>r.car)).size,Object.keys(CARS).length)
for(const[i,r]of RIVALS.entries()){assert.equal(LEVELS[i].id,i)
 for(const k of['who','how','start','lose','win'])assert(typeof r[k]==='string'&&r[k].length>3,r.n+' '+k)
 assert(/^[\u4e00-\u9fff]{3}$/.test(r.n)&&r.job.length===2&&CAST[r.id],r.n+': a name, a job and a face')
 for(const k of['press','crack','passed','pass','slip'])assert(Array.isArray(r[k])&&r[k].length>1,r.n+' '+k)
 assert(r.start.length<=14&&r.how.split('\n').length===2&&r.how.split('\n').every(t=>t.length<=19),r.n+': too long for the page')
 for(const f of[`data/sel/face_${r.car}.webp`,`data/sel/ink_${r.car}.webp`,`tex/eyes_${r.car}.webp`])await access(here(f))}
await access(here('data/sel/face_friend.webp'));await access(here('data/sel/faces.webp'))

// ---- alone on the road: each one quicker than the one before him, and nobody touches a barrier ----
const solo=(track,line,level,rain)=>{const race=new Race(track,line,{car:'tsubame',rival:RIVALS[level].car,level,seed:11,rain});race.go();const{r,p,ai}=race;p.reset(20,3,0);let walls=0
 while(r.s<track.finish&&race.time<260){race.time+=DT;if(rain)r.rainTime=race.time;Object.assign(ai,{press:0,gain:1,ease:0,offT:0,side:0,block:0});r.step(DT,ai.step(DT,p));for(const e of r.ev)if(e.t==='wall')walls++;r.ev.length=0}
 assert(r.s>=track.finish,RIVALS[level].n+' stopped at '+r.s);return[race.time,walls]}
for(const id in TRACKS){const[track,line]=await lay(TRACKS[id].dir),dry=[],wet=[]
 for(let i=0;i<N;i++){const[t,w]=solo(track,line,i,false);assert.equal(w,0,RIVALS[i].n+' on '+id+' touched the barrier');if(i)assert(t<dry[i-1]-.4,id+': '+RIVALS[i].n+' '+t.toFixed(2)+' is no quicker than '+dry[i-1].toFixed(2));dry.push(t)}
 for(const i of[2,4,5])wet[i]=solo(track,line,i,true)[0]
 assert(wet[4]<wet[5]&&wet[4]<wet[2],id+': the ranger is the one for the rain');assert(wet[5]>dry[5]+2)
 if(TRACKS[id].pace)TRACKS[id].pace.forEach((t,i)=>assert(Math.abs(t-dry[i])<.35,id+' the board in the workshop says '+t+' for '+RIVALS[i].n+', the road says '+dry[i].toFixed(1)))
 console.log(TRACKS[id].n.padEnd(8),dry.map((t,i)=>RIVALS[i].n.slice(-2)+' '+t.toFixed(1)).join('  '),'　雨 '+wet[4].toFixed(1)+' / '+wet[5].toFixed(1))}

// ---- in company ----
const[track,line]=await lay('data/')
{// the last one: never waits, picks a side and stays on it, lifts before he rams
 const race=new Race(track,line,{car:'tsubame',rival:'okami',level:N-1,seed:11});race.go();const{r,p,ai}=race
 for(let i=0;i<20*240;i++){race.time+=DT;race.strategy(DT);r.step(DT,ai.step(DT,p));r.ev.length=0}
 assert.equal(ai.ease,0);assert.equal(ai.gain,1)
 r.reset(200,0,35);p.reset(220,.25,25);r.spd=35;p.spd=25
 race.strategy(DT);assert.equal(ai.passSide,-1);p.d=-.05;race.strategy(DT);assert.equal(ai.passSide,-1);p.s=r.s+7;race.strategy(DT);assert(ai.block>0)
 const cam=new Cams(track);cam.reset();r.beta=.4;for(let i=0;i<20;i++)cam.drive(r,null,1/60);assert(cam.slipView>.9);r.beta=0;for(let i=0;i<60;i++)cam.drive(r,null,1/60);assert(cam.slipView<.01);cam.reset();assert.equal(cam.slipView,0)}
// a car that sits on his tail all the way down: the radio host loses his nerve most often, the ranger never does; the stall keeper needs no help
const tail=(level,gap)=>{let n=0;for(const seed of[3,14,159]){const race=new Race(track,line,{car:'tsubame',rival:RIVALS[level].car,level,seed});race.go();const{r,p,ai}=race;r.reset(120,0,20);
 while(r.s<track.finish-200&&race.time<200){race.time+=DT;p.s=r.s-gap;p.d=r.d;p.spd=r.spd;p.x=1e5;race.strategy(DT);r.step(DT,ai.step(DT,p));r.ev.length=0;for(const e of race.ev)if(e.t==='crack')n++;race.ev.length=0}}return n/3}
const close=RIVALS.map((_,i)=>tail(i,7)),far=RIVALS.map((_,i)=>tail(i,30));console.log('貼 7 公尺時動搖',close.map((v,i)=>RIVALS[i].n.slice(-2)+' '+v.toFixed(1)).join('  '),'｜離 30 公尺',far.map(v=>v.toFixed(1)).join(' '))
assert(close[3]>=Math.max(...close.filter((_,i)=>i!==3)));assert.equal(close[4],0);assert(far[1]>.5);for(const i of[0,2,3,4,5])assert.equal(far[i],0)
// who closes the door: how much further in he goes into the bends with somebody behind him than alone, on every road, and never into the barrier
const bends=t=>{const o=[];let a=-1;for(let s=150;s<t.finish-150;s++){const h=Math.abs(t.k[s])>.014;if(h&&a<0)a=s;else if(!h&&a>=0){if(s-a>25)o.push([a,Math.sign(t.k[(a+s)>>1])]);a=-1}}return o}
const run=(track,line,level,followed)=>{const race=new Race(track,line,{car:'tsubame',rival:RIVALS[level].car,level,seed:5});race.go();const{r,p,ai}=race,B=bends(track);let i=0,n=0,m=0,walls=0;r.reset(120,0,20)
 while(r.s<track.finish-100&&race.time<260){race.time+=DT;p.s=r.s-(followed?8:400);p.d=r.d;p.spd=r.spd;p.x=1e5;race.strategy(DT);Object.assign(ai,{press:0,cool:9,gain:1,ease:0});const s0=r.s;r.step(DT,ai.step(DT,p));for(const e of r.ev)if(e.t==='wall')walls++;r.ev.length=0;race.ev.length=0
  while(i<B.length&&B[i][0]<r.s){if(B[i][0]>=s0-1){n++;m+=B[i][1]*r.d}i++}}return[m/n,walls,race.time]}
const D=RIVALS.map(()=>0);for(const id in TRACKS){const[t,l]=await lay(TRACKS[id].dir);for(let i=0;i<N;i++){const a=run(t,l,i,false),b=run(t,l,i,true);assert.equal(b[1],0,RIVALS[i].n+' hits the barrier on '+id+' while he closes the door');D[i]+=(b[0]-a[0])/5}}
console.log('有人跟在後面時，進彎往內側多靠（公尺）',D.map((v,i)=>RIVALS[i].n.slice(-2)+' '+v.toFixed(2)).join('  '))
assert(D[1]===Math.max(...D)&&D[1]>1.2);assert(Math.abs(D[0])<.05&&Math.abs(D[3])<.05);assert(D[2]>.3&&D[5]>.3&&D[4]<D[5])
console.log('Six rivals passed')
