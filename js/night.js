// 台灣就是選單：天上看著整座島，挑一個人、挑一條路，鏡頭穿過雲落到那台正在開的車後面。開到路的盡頭，有山洞的鑽山洞，沒有的開進雲霧裡，出來就是下一條
// 天上（island.js）和路上（game.js 的 roam）中間隔著一層雲或一段山洞。那一層是 CSS 自己在跑的，換路的時候程式再忙，畫面也不會停
import {ORDER,wxOf,setWx,wxName} from './climate.js';import {wxIcon} from './wxicon.js';import {Island,ROADS} from './island.js';import {PEOPLE,RING,HOLE,next} from './people.js';import {TRACKS} from './tracks.js';import {CARS} from './cars.js';import {loadActor} from './driver-model.js';import {PLACE,season,untilMidnight,yearOf} from './newyear.js';
import {isDawn} from './daylight.js'
const cl=(v,a,b)=>v<a?a:v>b?b:v,sl=ms=>new Promise(r=>setTimeout(r,ms)),H=s=>{const t=document.createElement('template');t.innerHTML=s.trim();return t.content.firstElementChild;};
const shield=k=>`<i class="sh ${k.sh[0]}">${k.sh[1]}</i>`,HOURS={day:12.4,dusk:17.55,eve:18.4,night:21.5,snow:9.6,fog:7.4,snight:1.5},TODN={day:'白天',dusk:'黃昏',eve:'傍晚',night:'夜晚',snow:'雪天',fog:'大霧'};
/* 地圖資料裡沒有畫線的地方，走過哪裡先記在這 */const EXTRA={tch:[[.2750,.3850],[.2830,.3690],[.2890,.3570],[.2985,.3520],[.3090,.3460],[.3180,.3350]],tp:[[.6144,.1099],[.6298,.1141],[.6358,.1173],[.6480,.1207]],tpe:[[.6492,.1200],[.6530,.1150],[.6620,.1162],[.6650,.1215],[.6601,.1246],[.6723,.1279]],nfa:[[.7735,.2372],[.7766,.2390],[.7792,.2408],[.7801,.2426],[.7784,.2442]],kh:[[.1706,.7213],[.1516,.7259],[.1374,.7329],[.1265,.7446],[.1314,.7532],[.1443,.7579],[.1565,.7485]],tnn:[[.1290,.6790],[.1190,.6640],[.1095,.6480],[.1100,.6330],[.1215,.6310],[.1255,.6450],[.1400,.6470],[.1560,.6450]],cyi:[[.1965,.5520],[.1990,.5410],[.1900,.5345],[.1905,.5245],[.2015,.5210],[.2060,.5290],[.2140,.5320],[.2280,.5330]]};
const PL=RING.map(r=>r[0]);
export class Night{
 /** o: g ui S save snd sfx buzz unlock road(id) back() */
 constructor(o){Object.assign(this,o);this.I=new Island(this.g.v);this.air=false;this.mode='';this.t=0;this.busy=0;const st=this.S.night||(this.S.night={});this.st=st;this.i=cl(st.i|0,0,5);this.k=TRACKS[st.k]?st.k:'tp';this.up=st.up?1:0;this.spots=PL.map(()=>({on:false}));
  const e=this.e=H(`<section class="scr" id="night"><div class="sky"></div><div class="ty" aria-hidden="true"><i></i></div>
   <header><div class="series"><i></i>TIGER PASS</div><h1>一山二虎</h1><p>開車繞台灣一圈</p></header>
   <div class="pins">${PL.map(k=>`<button class="pin" data-k="${k}" style="--c:${TRACKS[k].ac||'#f2681c'}"><u></u><b>${shield(TRACKS[k])}<span>${TRACKS[k].n}</span>${PEOPLE.filter(p=>p.home.k===k).map(p=>`<img alt="${p.n}" src="tex/cast/${p.id}_i.webp" style="--h:${p.c}">`).join('')}</b></button>`).join('')}</div>
   <div class="logo">一山二虎</div>
   <div class="ring">${PL.map(k=>`<button data-k="${k}" style="--c:${TRACKS[k].ac||'#f2681c'}" aria-label="${TRACKS[k].n}">${shield(TRACKS[k])}</button>`).join('')}</div>
   <div class="crew">${PEOPLE.map((p,i)=>`<button data-i="${i}" style="--c:${p.c}" aria-label="${p.n}"><img alt="" src="tex/cast/${p.id}_i.webp"></button>`).join('')}</div>
   <img class="fig" alt="">
   <div class="me"><h3></h3><p></p></div>
   <div class="who"><div class="rd"></div><h2></h2><p></p><div class="fact"></div><div class="tod"></div><div class="way"></div><button class="go"><b>出發</b><i></i></button></div>
   ${season()?'<button class="nye" aria-label="看南方澳跨年煙火"><b>跨年夜　南方澳放煙火</b><b>觀景台有位子　<em>點這裡</em></b></button>':''}
   <button class="start"><b>開車</b><i></i></button>
   <nav><button data-a="duel">對決</button><button data-a="garage">車庫</button><button data-a="how">玩法</button><button data-a="set">設定</button></nav></section>`);this.ui.r.append(e);this.ui.s.night=e;
  this.veil=H('<div class="veil" aria-hidden="true"><i></i><i></i><i></i><i></i><div class="bore"><s></s><s></s><s></s><s></s><s></s><s></s></div><p></p></div>');this.ui.r.append(this.veil);
  this.card=H('<div class="place" aria-live="polite"><div><h3></h3><p></p></div></div>');this.ui.r.append(this.card);
  const q=s=>e.querySelector(s);this.q={fig:q('.fig'),n:q('.me h3'),j:q('.me p'),rd:q('.who .rd'),h:q('.who h2'),p:q('.who p'),f:q('.fact'),tod:q('.tod'),way:q('.way'),pins:[...e.querySelectorAll('.pin')],ring:[...e.querySelectorAll('.ring button')],crew:[...e.querySelectorAll('.crew button')]};
  e.addEventListener('click',v=>{const b=v.target.closest('button');if(!b||this.busy)return;const D=b.dataset;this.unlock();if(D.k){if(this.mode==='home')this.open();this.place(D.k);}else if(D.i!==undefined){this.pick(+D.i);/* 每個人住在不同的縣市：點誰，就飛到誰那裡 */this.place(PEOPLE[+D.i].home.k,true);}else if(D.cycle){this.S.dayCycle=this.S.dayCycle===false;this.sfx('tick');this.facts();}else if(D.t){this.S.tod=D.t;this.S.dayCycle=false;this.sfx('tick');this.facts();}else if(D.w){setWx(this.S,D.w);this.sfx(D.w==='gale'?'stamp':'tick');this.facts();}else if(D.u!==undefined){this.up=+D.u;this.sfx('tick');this.facts();}else if(b.classList.contains('go'))this.dive();else if(b.classList.contains('nye')||b.classList.contains('see'))this.eve();else if(b.classList.contains('start')){this.sfx('stamp');this.open();}else if(D.a)this.openMenu(D.a);});
  /* 手指在天空滑動：轉鏡頭；兩指或滾輪：遠近 */let D=null;const U=()=>this.ui.u||1,P=new Map();
  const pt=v=>{const r=this.rot&&this.rot();return r?[v.clientY,-v.clientX]:[v.clientX,v.clientY];},gap=()=>{const[a,b]=[...P.values()];return Math.hypot(a[0]-b[0],a[1]-b[1]);};
  e.addEventListener('pointerdown',v=>{if(v.target.closest('button')||this.mode!=='pick')return;P.set(v.pointerId,pt(v));const[x,y]=pt(v),W=this.I.want;D={x,y,az:W.az,el:W.el,d:W.d,g:P.size>1?gap():0};});
  addEventListener('pointermove',v=>{if(!D||!P.has(v.pointerId))return;P.set(v.pointerId,pt(v));const W=this.I.want;this.I.k=9;this.idle=0;if(P.size>1&&D.g){W.d=cl(D.d*D.g/Math.max(20,gap()),30,330);return;}const[x,y]=pt(v);W.az=D.az-(x-D.x)/U()*.0052;W.el=cl(D.el+(y-D.y)/U()*.0040,.30,1.35);});
  for(const n of['pointerup','pointercancel'])addEventListener(n,v=>{P.delete(v.pointerId);if(!P.size)D=null;else D=null;});
  e.addEventListener('wheel',v=>{if(this.mode==='pick'){this.I.want.d=cl(this.I.want.d*(1+v.deltaY*.001),30,330);this.I.k=6;this.idle=0;}},{passive:true});}
 async load(){await this.I.load();Object.assign(this.I.road,EXTRA);}
 // ---- 天上 ----
 /** 標題：站在南邊往北看，整座島在右邊，太陽落在左邊的海上 */
 home(){this.up_();this.mode='home';this.e.className='scr home';this.ui.show('night');this.I.run=.10;this.I.hour=16.9;this.I.sel=0;this.I.look({x:-58,z:-4,d:300,az:.22,el:.62,f:36},1.4,true);this.idle=0;}
 up_(){this.air=true;this.I.enter();}
 // Settings and help are sheets over the island. Leaving it would build
 // the whole road scene on the first tap, before sound or UI can update.
 openMenu(action){
  this.sfx('tick');
  if(this.air&&(action==='set'||action==='how'))this.was=this.mode;
  else this.leave();
  this.menu(action);
 }
 /** 從別頁回來：剛剛在地圖上就回地圖 */
 back(){if(this.was==='pick'){this.mode='home';this.up_();this.open();}else this.home();}
 leave(){if(this.air)this.was=this.mode;this.air=false;this.I.leave();}
 open(){this.mode='pick';this.e.className='scr pick on';this.ui.show('night');this.I.run=0;this.pick(this.i,true);this.place(this.k,true);}
 /** 換人 */
 pick(i,quiet){const p=PEOPLE[i],Q=this.q;this.i=this.st.i=i;if(!quiet)this.sfx('tick');this.idle=0;const w=this.e;w.style.setProperty('--m',p.c);Q.n.textContent=p.n;Q.j.textContent=`${p.home.c}　${p.job}　${CARS[p.car].name.split(' ')[0]}`;
  const f=Q.fig,u=`tex/cast/${p.id}.webp`;f.classList.remove('in');f.onload=()=>{void f.offsetWidth;f.classList.add('in');};f.src=u;f.classList.toggle('flip',p.id==='ming'||p.id==='xue');if(f.complete&&f.naturalWidth)f.onload();Q.crew.forEach((b,j)=>b.classList.toggle('sel',j===i));this.g.v.body(p.car);}
 /** 換路 */
 place(k,quiet){if(!quiet)this.sfx('tick');const K=TRACKS[k],Q=this.q;if(k!==this.k)this.up=RING.find(r=>r[0]===k)[1]<0?1:0;this.k=this.st.k=k;this.idle=0;this.e.style.setProperty('--c',K.ac||'#f2681c');if(!K.tod[this.S.tod])this.S.tod='day';Q.rd.innerHTML=`${shield(K)}<span>${K.route||''}</span>`;Q.h.textContent=K.n;Q.p.textContent=K.tag||'';Q.p.classList.toggle('long',Q.p.textContent.length>18);for(const b of[...Q.pins,...Q.ring])b.classList.toggle('sel',b.dataset.k===k);{const b=Q.ring.find(b=>b.dataset.k===k),r=b&&b.parentNode;r&&r.scrollTo&&r.scrollTo({left:b.offsetLeft-(r.clientWidth-b.offsetWidth)/2,behavior:quiet?'auto':'smooth'})}for(const s of this.spots||[])s.half=0;
  const w=this.e.querySelector('.who');w.classList.remove('in');void w.offsetWidth;w.classList.add('in');this.facts();const a=this.I.at(k,.5,{}),az=this.I.want.az,cs=Math.cos(az),sn=Math.sin(az),o=2;this.I.sel=ROADS.indexOf(k)+1;this.I.hot=1;this.I.look({x:a.x+cs*o,z:a.z-sn*o,d:104,el:.84,f:36},2.0);}
 facts(){const K=TRACKS[this.k],Q=this.q,S=this.S,L=Object.keys(K.tod).filter(t=>t!=='snight');Q.f.innerHTML=`<span><b>${(+K.km).toFixed(1)}</b>公里</span>${K.drop?`<span><b>${K.drop}</b>公尺落差</span>`:''}<span><b>${K.turns}</b>個彎</span>`;if(!['snow','fog','snight'].includes(S.tod)){
   const flow=S.dayCycle!==false
   Q.f.insertAdjacentHTML('beforeend',`<button data-cycle="1" type="button" aria-pressed="${flow}" aria-label="日夜流轉">${flow?'日夜流轉':'固定時段'}</button>`)
  }
  Q.tod.innerHTML=L.map(t=>`<button data-t="${t}" class="${t===S.tod?'on':''}">${K.todn&&K.todn[t]?K.todn[t][0]:TODN[t]||t}</button>`).join('')+`<span class="wx">${ORDER.map(w=>`<button data-w="${w}" class="r ${w} ${w===wxOf(S)?'on':''}" aria-label="${wxName(w,S.tod==='snow')}">${wxIcon(w)}<span>${wxName(w,S.tod==='snow')}</span></button>`).join('')}</span>`;this.e.classList.toggle('gale',wxOf(S)==='gale');
  Q.way.innerHTML=[0,1].map(u=>`<button data-u="${u}" class="${u===this.up?'on':''}"><i></i>往 ${TRACKS[next(this.k,u?0:1).n].n}</button>`).join('');this.hour=isDawn(this.k,S.tod)?5.87:HOURS[S.tod]??12;this.st.up=this.up;
  let see=Q.way.parentNode.querySelector('.see');if(this.k==='suhua'&&season()){if(!see){see=H('<button class="see">觀景台看跨年煙火</button>');Q.way.after(see)}}else if(see)see.remove();}
 // ---- 從天上到路上 ----
 cloud(on,t='',hole=false){const c=this.veil.classList;c.toggle('hole',!!hole);this.shade();c.toggle('on',!!on);if(on){this.lbl=t;this.veil.querySelector('p').textContent=t;}}
 /** 雲的顏色跟著天色 */
 shade(){const c=this.veil.classList;c.toggle('dark',/night/.test(this.S.tod));c.toggle('dusk',this.S.tod==='dusk');}
 tell(t){this.veil.querySelector('p').textContent=t||this.lbl||'';this.veil.classList.toggle('tell',!!t);}
 say(K,ms=3200){const c=this.card;c.style.setProperty('--c',K.ac||'#f2681c');c.querySelector('h3').textContent=K.n;c.querySelector('p').textContent=K.route&&K.route!==K.n?K.route:K.tag||'';c.classList.remove('on');void c.offsetWidth;c.classList.add('on');clearTimeout(this.ct);this.ct=setTimeout(()=>c.classList.remove('on'),ms);}
 /** 抓一條路的檔案。抓太久就說一聲 */
 async get(id,t0=1500){const v=this.g.v,K=TRACKS[id];if(this.S.track===id)return;let done=0;const T0=performance.now(),iv=setInterval(()=>{if(performance.now()-T0>t0&&done<1)this.tell(`${K.n}　${Math.round(done*100)}%`);},200);try{await v.fetchAll(v.roadFiles(K),q=>{done=q;});}finally{clearInterval(iv);this.tell('');}}
 /** 落到一條路上 */
 async dive(){if(this.busy)return;this.busy=1;const p=PEOPLE[this.i],g=this.g,S=this.S,v=g.v,id=this.k,K=TRACKS[id],I=this.I,up=this.up;this.sfx('door');this.buzz(20);this.e.className='scr fly on';I.run=0;const home=p.home.k===id?p.home:null;let man=null;const s0=/* 從路中間落下去，兩頭都還長 */Math.round((K.fxL||4600)*.10)+120,a=I.at(id,home?home.s/4700:up?.85:.15,{});I.look({x:a.x,z:a.z,d:46,el:.98,f:40},1.5);
  try{await Promise.all([this.get(id),v.body(p.car),home&&Promise.resolve(loadActor(p.car)).then(q=>{man=q;}).catch(e=>console.warn('actor',e)),sl(900)]);}catch(e){console.warn(e);this.tell('這條路現在連不上，等一下再試');this.busy=0;setTimeout(()=>this.tell(''),2600);this.open();return;}
  I.look({d:11,el:1.12},3.4);await sl(330);this.cloud(true);await sl(430);S.car=p.car;if(!await this.land(id,home?{s:up?-home.s:home.s,d:up?home.u??-home.d:home.d,up,v:0,fly:1,man}:{s:s0,up,fly:1})){this.cloud(false);this.busy=0;return this.home();}
  await sl(200);this.cloud(false);this.say(K);this.busy=0;this.save();return true;}
 /** 跨年夜：到舊蘇花的觀景台，車停好，人靠在車上。換人看也走這裡，t：看到第幾秒了 */
 async eve(i=this.i,t=null){if(this.busy)return;this.busy=1;const p=PEOPLE[i],g=this.g,S=this.S,v=g.v,I=this.I,air=this.air;let man=null;this.i=this.st.i=i;this.sfx('door');this.buzz(20);S.tod='night';setWx(S,'dry');if(air){this.e.className='scr fly on';I.run=0;const a=I.at('suhua',.05,{});I.look({x:a.x,z:a.z,d:46,el:.98,f:40},1.5)}
  try{const L=Promise.all([this.get('suhua'),v.body(p.car),Promise.resolve(loadActor(p.car)).then(q=>{man=q}),this.show.fs.load()]);await sl(air?1100:60);this.cloud(true,'南方澳　跨年夜');await L;await sl(430)}catch(e){console.warn(e);this.tell('觀景台現在上不去，等一下再試');await sl(2200);this.tell('');this.cloud(false);this.busy=0;return air?this.home():null}
  S.car=p.car;this.k=this.st.k='suhua';this.up=0;const left=untilMidnight();if(!await this.land('suhua',{s:PLACE.s-2,d:PLACE.d-3,up:false,v:0,fly:0})||!g.eve(man,{at:t??(left===null?-20.3:-left),year:yearOf()})){this.cloud(false);this.busy=0;return this.home()}
  await sl(260);this.cloud(false);this.busy=0;this.save();return true;}
 /** 換好路、把車放上去 */
 async land(id,o){const g=this.g,S=this.S;const ok=S.track===id||await this.road(id);if(!ok)return false;this.leave();this.at={i:this.i,road:id,up:!!o.up};this.mode='road';g.roam({s:o.s,d:o.d,up:!!o.up,v:o.v??15,fly:o.fly,sunTime:o.sunTime,holes:HOLE[id]});if(o.man)g.stand(o.man);await g.v.fit();await sl(60);return true;}
 /** 隧道外面換成另一條路了 */
 joint(id){if(!id||!this.at)return;this.at.road=id;this.at.up=!!this.g.t.up;this.k=this.st.k=id;this.up=this.at.up?1:0;this.pre=null;this.st.n=(this.st.n|0)+1;this.shade();this.save();}
 /** 快開出去了，外面還沒鋪好：停一下 */
 async wait(on,id){if(on){this.cloud(true,id?`往 ${TRACKS[id].n}`:'',true);await sl(520);if(this.g.pass.hold)this.hold(true);}else{this.hold(false);this.cloud(false,'',true);}}
 /** 從路上拉回天上 */
 async rise(){if(this.busy)return;this.busy=1;await this.g.pass.settled();const g=this.g,A=this.at,I=this.I;g.lift();this.sfx('door');await sl(620);this.cloud(true);await sl(460);const a=I.at(A.road,cl((A.up?g.t.L-g.race.p.s:g.race.p.s)/g.t.L,0,1),{});this.i=A.i;this.k=A.road;this.up=A.up?1:0;this.up_();I.look({x:a.x,z:a.z,d:15,el:1.1,f:40},1.5,true);this.busy=0;g.quiet();this.open();await sl(90);this.cloud(false);}
 /** 快到盡頭了：先把下一條路的檔案抓下來 */
 ahead(end){const N=next(this.at.road,end);if(!N||this.pre===N.n)return;this.pre=N.n;const v=this.g.v;v.fetchAll(v.roadFiles(TRACKS[N.n])).catch(()=>{this.pre=null;});}
 /** 開到路的盡頭：鑽進山洞或雲霧裡，出來就是下一條。天色和天氣有時候會跟著變 */
 async over(end){const A=this.at,g=this.g,S=this.S,sunTime=g.ro?.sunTime;if(this.busy||!A)return;const N=next(A.road,end);if(!N)return;this.busy=1;const K=TRACKS[N.n],hole=!!(HOLE[A.road]&&HOLE[A.road][end]),v=cl(g.race.p.spd,12,26);this.cloud(true,`往 ${K.n}`,hole);this.buzz(12);await sl(hole?620:480);const T0=performance.now();/* 看不到路了，車子先停住，等下一條鋪好 */this.hold(true);
  try{await this.get(N.n,2600);}catch(e){console.warn(e);this.hold(false);this.tell('前面的路還沒通，先掉頭');this.busy=0;this.cloud(false);setTimeout(()=>this.tell(''),2600);g.roam({s:120,sunTime,up:A.up?0:1,v,holes:HOLE[A.road]});this.at.up=!A.up;return;}
  this.st.n=(this.st.n|0)+1;if(!K.tod[S.tod])S.tod='day';this.shade();this.k=this.st.k=N.n;this.up=N.up;
  if(!await this.land(N.n,{sunTime,s:HOLE[N.n]?48:44,up:N.up,v,fly:0})){this.busy=0;this.cloud(false);return this.home();}
  await sl(Math.max(120,(hole?1500:1100)-(performance.now()-T0)));this.pre=null;this.cloud(false,'',hole);this.say(K);this.busy=0;this.save();}
 // ---- 每一格 ----
 draw(dt){const I=this.I,Q=this.q;this.t+=dt;this.idle=(this.idle||0)+dt;if(this.mode==='home'){I.want.az=.22+.10*Math.sin(this.t*.05);if(I.hour>18.05)I.run=0;}else if(this.hour!==undefined){const d=((this.hour-I.hour)%24+36)%24-12;I.hour=(I.hour+d*Math.min(1,dt*2.6)+24)%24;if(this.mode==='pick'&&this.idle>5)I.want.az+=dt*.006;}
  I.draw(dt);const W=this.ui.W,HH=this.ui.H,u=this.ui.u||1,/* 牌子不要跟左右兩邊的字疊在一起 */U0=W*.02+u*240,U1=W-u*335,o=this.o_||(this.o_={}),a=this.a_||(this.a_={});PL.forEach((k,i)=>{const s=this.spots[i],b=Q.pins[i];I.at(k,.5,a);const q=I.spot(a,.4,o),half=s.half||(s.half=(b.querySelector('b').offsetWidth||0)/2*(k===this.k?1.28:1)),on=!!q&&q.x*W>U0&&q.x*W<Math.min(U1,W-u*302-half)&&q.y>.24&&q.y<.98&&this.mode==='pick';if(on!==s.on){s.on=on;b.classList.toggle('on',on);}if(on){b.style.transform=`translate(${(q.x*W).toFixed(1)}px,${(q.y*HH).toFixed(1)}px)`;const z=k===this.k?20000:10000-Math.round(q.w*10);if(s.z!==z){s.z=z;b.style.zIndex=z;}}});}
}
