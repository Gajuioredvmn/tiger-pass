// 主角自己判斷開法：市區油門照樣衝、但輕踩打滿方向不會橫掉；刻意甩尾只滑出小角度、很快咬回來；一直踩到底或拉手煞他會認真起來，慢下來又放鬆；山路完全不受影響
import {readFile} from 'node:fs/promises'
import {fetchBuf,parsePack} from '../js/pack.js'
import {trackFromPack} from '../js/track.js'
import {TRACKS} from '../js/tracks.js'
import {Ground,lie,hand} from '../js/open.js'
import {Race,DT} from '../js/race.js'
import {Line} from '../js/ai.js'
import {Mood,MANNER,streetly} from '../js/mood.js'
const ROOT=new URL('../',import.meta.url),ok=(c,m)=>{if(!c)throw Error(m)}
const pack=async f=>parsePack(await fetchBuf('data:image/png;base64,'+(await readFile(new URL(f,ROOT))).toString('base64')))
const K=TRACKS.nfa,t=trackFromPack(await pack(K.dir+'world.png'));t.dress(K,false);lie(t,new Ground(await pack(K.dir+'ground.png')))
/* a square without walls, so that only the car is measured */const Y0=t.at(t.y,720);t.land.sd=()=>9;t.land.kind=()=>0;t.land.y=()=>Y0;t.free=()=>true
const line=new Line(t,JSON.parse(await readFile(new URL(K.dir+'line.json',ROOT)))),deg=180/Math.PI
const start=(car,v,s=700)=>{const R=new Race(t,line,{car,rival:'okami',rain:false,mode:'normal',level:1,seed:5});R.solo=true;R.phase='race';R.time=14;const p=R.p;p.tr=hand(t,p);p.reset(s,1.5,v);R.r.reset(26,-2,0);return R}
const run=(R,T,I,each)=>{let b=0,kd=0,red=0;for(let i=0;i<T/DT;i++){const x=i*DT;R.step(DT,I(x));R.ev.length=0;const p=R.p;if(each)each(x,p);b=Math.max(b,Math.abs(p.beta||0));kd=Math.max(kd,p.kd);if(p.shT<=0)red=Math.max(red,p.rpm/p.sp.eng.red)}return{b:b*deg,kd,red,v:R.p.spd*3.6}}
const turn=(st,thr,brk)=>x=>({st:x>.5?st*Math.min(1,(x-.5)/.14):0,thr:brk&&x>.45?0:thr,brk:brk&&x>.7&&x<.95?brk:0,hb:0})
const out=[]
for(const car of Object.keys(MANNER)){const calm=MANNER[car].ease,set=(R,c)=>{R.p.calm=c;R.p.easeUp=MANNER[car].up};let w=0,k=0,k1=0,back=0,ba1=0
 for(const v of[9,12,15,17]){let R=start(car,v);set(R,calm);w=Math.max(w,run(R,2,turn(1,.4,0)).b);R=start(car,v);set(R,calm);let last=0;const q=run(R,3.2,turn(.8,.4,.7),(x,p)=>{if(Math.abs(p.beta)*deg>9)last=x});k=Math.max(k,q.b);ok(q.kd>.8,car+': the tail still comes when he asks for it');back=Math.max(back,last);R=start(car,v);let l1=0;k1=Math.max(k1,run(R,3.2,turn(.8,.4,.7),(x,p)=>{if(Math.abs(p.beta)*deg>9)l1=x}).b);ba1=Math.max(ba1,l1)}
 ok(w<9.5,car+': a light foot and full lock is a turn, not a slide: '+w.toFixed(1));ok(k>6&&k<19&&k<=k1+1,car+': a small slide '+k.toFixed(1)+' against '+k1.toFixed(1)+' when he means it')
 /* flat out from standing: it goes, a little less than on the pass, and he changes up earlier */
 const go=c=>{const R=start(car,1);let t60=0,red=0;for(let i=0;i<9/DT&&!t60;i++){set(R,c);R.step(DT,{st:0,thr:1,brk:0,hb:0});R.ev.length=0;if(R.p.shT<=0)red=Math.max(red,R.p.rpm/R.p.sp.eng.red);if(R.p.spd*3.6>60)t60=i*DT}return[t60,red]},A=go(calm),B=go(0);ok(A[0]&&A[0]<B[0]*2&&A[0]<5.2&&A[0]>B[0],car+': the gas still pushes: 60 km/h in '+A[0].toFixed(1)+' s, on the pass '+B[0].toFixed(1));ok(A[1]<.80&&B[1]>A[1]+.08,car+': revs '+A[1].toFixed(2)+' and '+B[1].toFixed(2));out.push(`${car} full lock ${w.toFixed(0)}° slide ${k.toFixed(0)}°/${k1.toFixed(0)}° until ${back.toFixed(1)}/${ba1.toFixed(1)} s 0-60 ${A[0].toFixed(1)}/${B[0].toFixed(1)} s`)
 // ---- he changes his mind by himself
 const R=start(car,8),M=new Mood(car),said=[];const drive=(T,I)=>{for(let i=0;i<T*60;i++){const k=M.step(1/60,R.p,1,I);if(k)said.push(k);for(let j=0;j<4;j++)R.step(DT,I)}R.ev.length=0};const F={st:0,thr:1,brk:0,hb:0},N={st:0,thr:0,brk:0,hb:0},H={st:.5,thr:0,brk:0,hb:1},Bk={st:0,thr:0,brk:.6,hb:0}
 drive(1.2,F);ok(R.p.calm>.8&&!said.length,car+': a short push changes nothing');drive(7,F);ok(said[0]===1&&R.p.calm===0,car+': he gets serious when the foot stays down');for(let i=0;i<60&&R.p.spd>6;i++)drive(.25,Bk);drive(5,N);ok(said[1]===-1&&R.p.calm>.7,car+': and lets it go again '+said);R.p.reset(900,1.5,14);drive(.6,H);ok(said[2]===1,car+': the handbrake is meant')}
// ---- on the pass nothing of this counts, and in the street it is there from the first moment
ok(streetly(TRACKS.tiger,500)===0&&streetly(TRACKS.nfa,500)===1&&streetly(TRACKS.tp,2000)<.7&&streetly(TRACKS.tp,3700)===1,'where a street is a street');{const M=new Mood('tsubame'),c={spd:20,thr:1};M.step(.1,c,0,{thr:1,hb:0});ok(c.calm===0,'fierce on the pass');for(let i=0;i<120;i++)M.step(1/60,c,1,{thr:.2,hb:0});ok(c.calm>.85,'and settled two seconds after the first houses')}
console.log(out.join('\n'))
