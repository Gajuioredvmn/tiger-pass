// 關卡彎的檢查：每條路的數量就是難度、每一種路面都真的不一樣、懂得過法的人過得去也比較快、海浪和側風兩支手機看到的一樣、章蓋得對
import assert from 'node:assert/strict'
import {load,best,through} from './steady.js'
import {GATES,TIMES,HARD,faults,Trial,mark,note,tally} from '../js/gates.js'
import {SURFACE,SEA,patchAt,gripAt,swell,tideAt,gust,blow,follow,trail} from '../js/surface.js'
import {TRACKS} from '../js/tracks.js'
import {MAPS} from '../js/maps.js'
import {KICK} from '../js/kick.js'
import {CARS} from '../js/cars.js'

// ---- the list ----
const hard=Object.keys(TRACKS).map(HARD).sort((a,b)=>a-b);assert.deepEqual(hard,[1,2,3,4,5,6,10],'每條路的關卡彎數量要拉得開');assert.equal(HARD('beiheng'),10)
assert.equal(new Set(Object.keys(TRACKS).flatMap(k=>GATES[k]).map(g=>g.n)).size,hard.reduce((a,b)=>a+b),'兩個彎叫同一個名字')
const ks=Object.values(SURFACE).map(q=>q.k);assert.equal(new Set(ks).size,ks.length);for(const k in KICK)assert(ks.includes(+k))
const roads={};for(const id in TRACKS){const R=roads[id]=await load(id),{t,K}=R;assert.deepEqual(faults(id,t.L),[],id);assert.equal(MAPS[id].g.length,K.gates.length,id+' 的路書少畫了彎')
 for(const g of K.gates){assert(g.how.length<=44,g.n+' 的過法太長，路書放不下');assert(g.tip.startsWith(g.n)&&g.tip.length<=26,g.n+' 的提醒太長，牌子放不下');assert(g.b<t.finish-30&&g.a>t.start+60,g.n)
  // something is different here, for the tyres, for the width of the road or for the wind; or the rock hangs over it
  let low=1;for(let s=g.a;s<g.b;s+=2)for(const d of[-2.4,2.4])low=Math.min(low,gripAt(t,s,false,d));assert(low<.93||g.surf.some(q=>['red','ring','wave'].includes(q[2]))||g.tight||g.gale||g.n==='半隧道連彎',g.n+' 跟普通的路一樣')
  // and a car still fits through
  for(let s=g.a;s<g.b;s+=1)assert(t.lim(s,true)+t.lim(s,false)>4.6,g.n+' '+s+' 太窄，車子過不去')}}

// ---- somebody who has learnt a bend gets through it in time; somebody who has not is slower or hits something ----
let better=0,n=0;const line=[];for(const id in TRACKS){const R=roads[id],o=[];for(const[i,g]of R.K.gates.entries()){const car=Object.keys(CARS)[i%2?3:0],B=Math.min(best(R,'tsubame',g),i%2?best(R,car,g):99);assert(B<g.t[0]*.97,`${g.n}：${B.toFixed(2)} 秒，攻克要 ${g.t[0]}`);const w=best(R,'tsubame',g,true);assert(w<g.t[1]*.99,`${g.n} 下雨：${w.toFixed(2)} 秒，攻克要 ${g.t[1]}`)
  const x=through(R,'tsubame',g,{know:false,c:1.04});n++;if(!x.clean||x.t>B+.06)better++;o.push(g.n+' '+B.toFixed(2)+(x.clean?'／'+x.t.toFixed(2):'／撞'))}line.push(R.K.n+'　'+o.join('　'))}
console.log('懂的人／照平常開\n'+line.join('\n'));assert(better>=n-3,`${n} 個彎裡只有 ${better} 個需要學`)

// ---- the sea and the wind are the same on every phone, and the film shows them again ----
const a=swell(37.4,{}),b=swell(37.4,{});assert.deepEqual(a,b);assert(swell(1,{}).size===0);let wet=0,dry=0;for(let t=0;t<60;t+=.1){const w=tideAt(t);assert(w>=0&&w<=1);if(w>.6)wet++;if(w<.25)dry++}assert(wet>40&&dry>60,'浪和浪之間要有空檔');assert(SEA.land>1,'水柱升起來之後，要有時間反應')
{const t=roads.hehuan.t,c={tr:t,s:4240,spd:20,vx:0,vz:0,clock:5};const w=blow(c,.01);assert(w<-1.2&&w>-6);assert(Math.sign(-Math.sin(t.th_(4240))*c.vx+Math.cos(t.th_(4240))*c.vz)===-1);c.s=3000;assert.equal(blow(c,.01),0);for(let q=0;q<30;q+=.3)assert(gust(q)>.1&&gust(q)<1.3)}

// ---- whoever goes through the dust first sees the road ----
{const t=roads.moon.t,M=[];let late=0,first=0;for(let q=0;q<9;q+=.05){const o={s:3760+q*20,d:0,spd:20},c={s:3744+q*20,d:0,spd:20};late=Math.max(late,follow(t,c,o,M,q));first=Math.max(first,follow(t,o,c,[],q))}assert(late>.45);assert.equal(first,0)}

// ---- under snow the spring is ice ----
{const g=GATES.hehuan[1],s=(g.surf[0][0]+g.surf[0][1])/2,{t}=await load('hehuan',true);assert.equal(patchAt(t,s,0).name,'ice');assert.equal(patchAt(roads.hehuan.t,s,0).name,'seep');assert(gripAt(t,s,false,0)<.5)}

// ---- the clock, the marks and what is written down ----
{const g=GATES.tiger[0],T=new Trial([g]);let ev=[];for(let s=g.a-20,q=0;s<g.b+20;s+=.2,q+=.01){const e=T.step({s,spd:20,beta:.1},q);if(e)ev.push(e)}assert.equal(ev.length,2);assert(Math.abs(ev[1].t-(g.b-g.a)/20)<.02);assert(ev[1].clean)
 const m=t=>mark(g,{t,clean:true},false);assert.equal(m(g.top[0]),3);assert.equal(m(g.t[0]),2);assert.equal(m(g.t[0]+.01),1);assert.equal(mark(g,{t:1,clean:false},false),0);assert.equal(mark(g,{t:g.t[1],clean:true},true),2)
 const S={};assert(note(S,'tiger',0,1,6.2,false));assert(!note(S,'tiger',0,1,6.1,false));assert.equal(S.gate.tiger[0].t[0],6.1);assert.deepEqual(tally(S,'tiger'),[0,1]);assert(note(S,'tiger',0,2,5.8,false));assert(!note(S,'tiger',0,0,3,false));assert.equal(S.gate.tiger[0].t[0],5.8);note(S,'tiger',0,1,7.5,true);assert.deepEqual(S.gate.tiger[0],{q:2,t:[5.8,7.5]});assert.deepEqual(tally(S,'tiger'),[1,1])}
{const{t}=roads.beiheng,g=GATES.beiheng[9],p=t.pcs.find(q=>q.off);for(let s=g.surf[0][0]+4;s<g.surf[0][1]-4;s+=5){const d=trail(p.off,s);assert(gripAt(t,s,false,d)>.93,'掃乾淨的線要真的乾淨');assert(gripAt(t,s,false,d+(d>0?-3.2:3.2))<.7)}}
console.log('Gates passed: '+Object.entries(TIMES).map(([k,v])=>TRACKS[k].n+' '+v.length).join('、'))
