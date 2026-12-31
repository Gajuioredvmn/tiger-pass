import {Notebook} from './turn-log.js';
import {duels} from './places.js';import {Chart} from './chart.js';import {windowRequested,windowWaiting} from './driver-response.js';
// Interface: road-sign title, paper work orders, instrument HUD, touch controls, result slip
import {CARS,AR} from './cars.js';import {LEVELS} from './ai.js';import {RIVALS,TODN,MODEN,HOW,advice,VER} from './story.js';import {STATIONS} from './audio.js';import {TRACKS} from './tracks.js';import {Plate,seal} from './roadbook.js';
const H=(s)=>{const t=document.createElement('template');t.innerHTML=s.trim();return t.content.firstElementChild;};const cl=(v,a,b)=>v<a?a:v>b?b:v;
const circ=(k)=>{const r=(n)=>((Math.sin(k*91.7+n*37.1)*4e3)%1+1)%1;const a=r(1)*4,b=r(2)*4;return`<svg viewBox="0 0 100 40" preserveAspectRatio="none"><path vector-effect="non-scaling-stroke" d="M${22+a} ${5+b*.6}C${52+a} ${-1+b*.4} ${92-b} ${3+a*.5} ${95-a*.3} ${19+b*.4}C${98-b*.3} ${34+a*.4} ${66+b} ${39-a*.2} ${44+a} ${38-b*.2}C${16-b*.6} ${37.5} ${1+a*.4} ${30+b*.4} ${4+b*.3} ${18-a*.5}C${7+a*.3} ${6+b*.3} ${28} ${2+a*.4} ${50+b} ${3.6}"/></svg>`;};
const fmt=t=>{if(!t)return'--';const m=Math.floor(t/60),s=t-m*60;return m+"'"+(s<10?'0':'')+s.toFixed(2).replace('.','"');};
export {fmt};
/** what every bend was worth; on a circuit the best of all laps */
const stamps=T=>{const o=[];T.L.forEach((g,i)=>{const j=g.i??i;o[j]=Math.max(o[j]||0,T.got[i]?T.got[i].q:0)});return o};
const holes=(w,h,c,r)=>{let s='';for(let y=0;y<r;y++)for(let x=0;x<c;x++)s+=`<circle cx="${(x+.5)*w/c}" cy="${(y+.5)*h/r}" r="4.6" fill="#1b1d24"/>`;return s;};
const ARR=k=>`<svg class="ar ${k}" viewBox="0 0 100 100"><path d="${k==='la'?'M70 10L24 50 70 90':'M30 10L76 50 30 90'}" fill="none" stroke="#15171d" stroke-width="34"/><path d="${k==='la'?'M70 10L24 50 70 90':'M30 10L76 50 30 90'}" fill="none" stroke="#ffc61a" stroke-width="21"/></svg>`;
const PED=(w,h,c,r,t)=>`<svg viewBox="0 0 ${w} ${h}"><defs><linearGradient id="pg${w}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eef1f2"/><stop offset=".5" stop-color="#a9b0b4"/><stop offset="1" stop-color="#6d7478"/></linearGradient></defs><rect x="2" y="2" width="${w-4}" height="${h-4}" rx="13" fill="url(#pg${w})" stroke="#23262d" stroke-width="4"/><g transform="translate(10 12)">${holes(w-20,h-46,c,r)}</g><text x="${w/2}" y="${h-12}" text-anchor="middle" font-family="Dela,GB" font-size="21" fill="#1b1d24">${t}</text></svg>`;
export class UI{
 constructor(root,g){this.g=g;this.r=root;this.s={};this.cb={};const A=(id,h)=>{const e=H(`<div class="scr" id="${id}">${h}</div>`);root.append(e);this.s[id]=e;return e;};
  this.l=A('load',`<div class="in"><div class="series"><i></i>TIGER PASS</div><div class="pc">0</div><div class="bar"><i></i></div><div class="ln">鑰匙轉到 ON，等油泵的聲音</div></div>`);this.l.classList.add('on');
  const S=A('title',`
   <header><div class="series"><i></i>TIGER PASS</div>
    <h1>一山二虎</h1><div class="route"></div>
   </header>
   <nav aria-label="主選單">
    <button data-a="saga" class="launch">故事 <svg viewBox="0 0 40 20" aria-hidden="true"><path d="M1 10h35M26 1l10 9-10 9"/></svg></button>
    <button data-a="duel" class="race">對決</button>
    <button data-a="garage">車庫</button><button data-a="how">玩法</button><button data-a="set">設定</button>
   </nav>
   <small>VER. ${VER}</small>`);
  S.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{
    this.cb.sfx?.('tick');
    this.cb[b.dataset.a]();
  }));
  // --- duel sheet ---
  const D=A('duel',`<div class="paper"><div class="hd"><h2>山道對決</h2><span class="no">No. <i></i></span></div><div class="rows"></div><p class="note"></p><button class="stampbtn">上路</button></div>`);D.querySelector('.stampbtn').addEventListener('click',()=>{this.cb.sfx('tick');this.cb.start();});D.querySelector('.hd').append(this.back(()=>this.cb.home()));
  // --- garage ---
  A('garage','');/* builds itself: garage.js */
  A('how',`<div class="paper"><div class="hd"><h2>山道走法</h2></div><div class="body">${HOW.map(([a,b])=>`<div class="tip"><b>${a}</b><p>${b}</p></div>`).join('')}<div class="keys"><b>鍵盤</b>　<kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd> 或 <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 開車　<kbd>空白鍵</kbd> 手煞　<kbd>E</kbd> 升檔　按住 <kbd>Q</kbd> 補油、放開降檔　<kbd>C</kbd> 視角　<kbd>R</kbd> 拉回路上　<kbd>Esc</kbd> 暫停<br><b>手把</b>　RT 油門、LT 煞車、A 手煞、RB 升檔、按住 LB 補油降檔、Y 視角<br><small class="cred">北宜公路的道路形狀參考 © OpenStreetMap 貢獻者。素材：樹木、岩石、地面、天空取自 Poly Haven 與 ambientCG（CC0）。分鏡裡的運動鞋改自 Shopify 的模型（CC BY 4.0），手部模型來自 WebXR Input Profiles（MIT）。引擎聲、輪胎聲與〈虎口 156〉為本作自製；蟲鳴、鳥聲、按鍵、關門與撞擊錄音取自 OpenGameArt（CC0）。</small></div></div></div>`).querySelector('.hd').append(this.back(()=>this.cb.home()));
  A('set',`<div class="paper"><div class="hd"><h2>設定</h2><output class="tune" aria-live="polite"></output></div><div class="body rows"></div></div>`).querySelector('.hd').append(this.back(()=>this.cb.setdone()));
  A('pause',`<div class="paper"><div class="hd"><h2>暫停</h2><div class="turn-step" hidden><button type="button">上一幀</button><output aria-label="畫格"></output><button type="button">下一幀</button></div><div class="turn-tabs" hidden><button type="button">行車紀錄</button><button type="button">轉向詳情</button></div></div><div class="lst"><button data-a="resume">繼續開</button><button data-a="vent">開側窗</button><button data-a="retry">重來一次</button><button data-a="pset">設定</button><button data-a="quit">回山頂</button></div><p class="pn">兩個人的比賽停不下來。<br>放開手，車子就自己滑，回來再踩油門。<br>按「回山頂」會離開頻道，電腦會接手你的車陪朋友跑完。</p><div class="box"><h3></h3><canvas></canvas><p></p></div></div>`).querySelectorAll('.lst button').forEach(b=>b.addEventListener('click',()=>{this.cb.sfx('tick');this.cb[b.dataset.a]();}));this.s.pause.classList.add('sheet');this.logbook=new Notebook(this.s.pause);this.s.how.classList.add('sheet');this.s.set.classList.add('sheet');
  // --- hud ---
  const U=A('hud',`<canvas id="map" width="220" height="220"></canvas><div class="gap"><div class="w"></div><div class="v"></div></div><div class="lap" hidden><b></b><span></span><em></em></div><div class="nerve"><span>動搖</span><i></i></div><canvas id="tach" width="380" height="380"></canvas><div class="spd"><b>0</b><i>km/h</i></div><div class="say"><span></span></div><div class="dr"></div><div class="bend"></div><div class="dl"><button data-a="dprev" aria-label="上一個彎"><b>◀</b></button><span></span><button data-a="dnext" aria-label="下一個彎"><b>▶</b></button><button data-a="dquit"><b>回路書</b></button></div><div class="tipbar"></div><div class="pop"></div><div class="count"></div>
   <div id="touch"><div id="steer">${ARR('la')}${ARR('ra')}</div><div class="pedal" id="pbrk">${PED(102,114,4,3,'煞車')}<i class="dep"></i></div><div class="pedal" id="pthr">${PED(86,170,3,6,'油門')}<i class="dep"></i></div><div class="rb" id="hbr"><span>手煞</span></div><div class="rb" id="sup"><span>＋檔</span></div><div class="rb" id="sdn"><span>－檔</span></div></div>
   <div class="vr">第 ${VER} 版</div><button class="ibtn" id="bvent" type="button" aria-label="開側窗" hidden>
    <svg viewBox="0 0 26 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true">
     <path d="M2 20V13L9 5Q10 4 12 4H24V20Z"/>
     <path class="pane" stroke="none" fill="currentColor" fill-opacity=".32" d="M4 18V14L11 6H22V18Z"/>
     <path class="arrow" stroke-width="2.1" stroke-linecap="round" d="M15 8V16M11.8 13L15 16.2 18.2 13"/>
    </svg>
   </button><button id="bout" type="button" hidden><b>下車</b></button><button class="ibtn" id="bcam" aria-label="切換視角"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2"><path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.6"/></svg></button><button class="ibtn" id="bpause" aria-label="暫停"><svg viewBox="0 0 24 24" fill="#fff"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg></button>`);
  this.q={};for(const k of['.spd','.spd b','.gap','.gap .w','.gap .v','.nerve','.nerve i','.dr','.pop','.count','.tipbar','.say','.lap','.lap b','.lap span','.lap em'])this.q[k]=U.querySelector(k);this.tc=U.querySelector('#tach');this.tx=this.tc.getContext('2d');this.mc=U.querySelector('#map');this.mx=this.mc.getContext('2d');
  this.vent=U.querySelector('#bvent');this.ventPane=this.vent.querySelector('.pane');
  this.plate=new Plate(U.querySelector('.bend'));U.querySelectorAll('.dl button').forEach(b=>b.addEventListener('click',()=>{this.cb.sfx('tick');this.cb[b.dataset.a]();}));
  A('result',`<div class="paper"><div class="hd"><h2>成績單</h2><span class="no"></span></div><div class="big"><b></b><span></span></div><table class="tb"></table><p class="quote"></p><div class="stamp"></div></div><div class="btns"><button class="okb" data-a="again">再戰</button><button class="ln hot" data-a="book">看漫畫</button><button class="ln" data-a="watch">看重播</button><button class="ln" data-a="garage">改車</button><button class="ln" data-a="home">回山頂</button></div>`).querySelectorAll('.btns button').forEach(b=>b.addEventListener('click',()=>{this.cb.sfx('tick');this.cb[b.dataset.a]();}));
  A('replay',`<div class="rec">重播</div><div class="rb2"><button data-a="rfocus">看對手</button><button data-a="rcam">車內</button><button data-a="rslow">慢動作</button><button data-a="rexit">離開</button></div>`).querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>this.cb[b.dataset.a](b)));
  {const c=A('comic',`<div class="leaf"></div><div class="tray"><button data-a="bprev">上一頁</button><span class="pg"></span><button data-a="bnext">下一頁</button><i></i><button data-a="bkeep">存這一頁</button><button data-a="bfilm">看重播</button><button data-a="bexit">離開</button></div>`);c.querySelectorAll('button').forEach(b=>b.addEventListener('click',e=>{e.stopPropagation();this.cb.sfx('tick');this.cb[b.dataset.a](b);}));this.leaf=c.querySelector('.leaf');this.leaf.addEventListener('pointerup',()=>this.cb.btap());this.pg=c.querySelector('.pg');}
  A('lost',`<i class="me"></i><div class="paper"><h2>讓他跑了</h2><p></p><small></small></div><q></q><div class="btns"><button class="okb" data-a="hagain">再追一次</button><button class="ln" data-a="hquit">先不追了</button></div>`).querySelectorAll('.btns button').forEach(b=>b.addEventListener('click',()=>{this.cb.sfx('tick');this.cb[b.dataset.a]();}));

  A('board',`<div class="hint"><b>走到駕駛座</b><small>WASD　移動　／　E　上車</small></div>
   <div class="walkStick" aria-label="移動"><i></i></div>
   <button class="boardAct" data-a="walk"><span>自動上車</span></button>
   <button class="boardView" data-a="viewBoard" aria-pressed="false">看角色</button>
   <button class="boardSkip" data-a="skipBoard">略過</button>`);
  A('foot',`<div class="fpad fl" aria-label="走路"><i></i></div><div class="fpad fr" aria-label="轉頭看"></div><div class="fcar"><span></span><i></i></div><button class="fmail" hidden><b>放到副駕</b></button><button class="fwear" hidden><svg viewBox="0 0 40 30" aria-hidden="true"><path d="M20 12V9.5c4-1 4-7 0-7-2.6 0-3.6 1.8-3.6 3.4M20 12 4 23.5c-1.6 1.2-.8 3.5 1.2 3.5h29.6c2 0 2.8-2.3 1.2-3.5z"/></svg><b>換衣服</b></button><button class="fin" data-a="foot"><b>上車</b></button>`);
  A('film',`<button id="skip">略過</button>`).querySelector('button').addEventListener('click',()=>this.cb.skip());
  this.face={};this.last={};}
 /** on foot: how far the car is and which way, and the button that brings him back into it */
 footHint(w,input='touch'){
  const f=this.s.foot,far=w.far;
  const st=w.leaving||w.enter||w.mail?.playing?'busy':w.auto?'auto':far<5.5?'near':far<30?'mid':'far';
  const bag=f.querySelector('.fmail'),hide=!w.mail?.available;
  if(bag.hidden!==hide)bag.hidden=hide;
  if(!hide){
   const b=bag.firstElementChild,s=(input==='key'||input==='pad'?'B　':'')+(w.mail.stowed?'取回報袋':'放到副駕');
   if(b.textContent!==s)b.textContent=s;
  }
  {const b=f.querySelector('.fwear'),h=!w.canFit||!!w.fit_;if(b.hidden!==h)b.hidden=h}
  if(f.dataset.input!==input)f.dataset.input=input;
  if(f.dataset.st!==st){
   f.dataset.st=st;
   f.querySelector('.fin b').textContent=st==='far'?'直接回車上':st==='mid'?'跑回車邊':st==='busy'?'跳過':st==='auto'?'停下':'上車'
  }
  f.classList.toggle('by',far<5.5);
  if(far<5.5||st==='busy')return;
  const m=Math.round(far);
  if(this.fm!==m){
   this.fm=m;
   f.querySelector('.fcar span').textContent='車子 '+m+' 公尺'
  }
  const a=w.world(w.start.x,w.start.z,{}),b=w.world(w.pos.x,w.pos.z,{});
  f.querySelector('.fcar i').style.transform='rotate('+((Math.atan2(a.z-b.z,a.x-b.x)-w.cy)*57.3|0)+'deg)'
 }
 walkHint(w,kind){
  const b=this.s.board,phase=w.enter?'sit':w.auto?'auto':w.inspecting?'portrait':w.near?'near':'far';
  if(b.dataset.phase===phase&&b.dataset.input===kind&&b.dataset.car===w.car.id)return;
  b.dataset.car=w.car.id;
  b.dataset.phase=phase;b.dataset.input=kind;
  const see=b.querySelector('.boardView');
  see.textContent=w.inspecting?'回到背後':'看角色';
  see.setAttribute('aria-pressed',String(w.inspecting));
  if(w.inspecting){
   b.querySelector('b').textContent=RIVALS.find(r=>r.car===w.car.id)?.n||'駕駛';
   b.querySelector('small').textContent=kind==='key'?'A D　轉動　／　W S　遠近　／　C　返回':
    (kind==='pad'?'左搖桿':'搖桿')+'左右轉動，上下拉近或拉遠';
   b.querySelector('.boardAct span').textContent='自動上車';
   return;
  }
  b.querySelector('b').textContent=w.near?'坐進駕駛座':'走到駕駛座';
  b.querySelector('small').textContent=kind==='pad'?'RT 狂奔　加按 L3 超狂奔　Y 看角色　A 上車':
    kind==='key'?'Z 慢跑　Shift 快跑　空白鍵狂奔　Shift＋空白鍵超狂奔':'輕推走路、慢跑，到圈邊快跑，推過圈狂奔，再往外超狂奔';
  b.querySelector('.boardAct span').textContent=w.near?'上車':'自動上車';
 }
 back(f){const b=H('<button class="back">返回</button>');b.style.position='static';b.style.order=9;b.addEventListener('click',()=>{this.cb.sfx('tick');f();});return b;}
 /** the hours go by other names on some roads */tn(t){const k=TRACKS[this.g.S.track];return k&&k.todn&&k.todn[t]||TODN[t];}
 route(){const k=TRACKS[this.g.S.track]||TRACKS.tiger;this.s.title.querySelector('.route').innerHTML=`${k.route} <b>${k.km} KM</b> <span>落差 ${k.drop} M</span>`;}
 show(...ids){if(ids.includes('title'))this.route();for(const k in this.s)this.s[k].classList.toggle('on',ids.includes(k));}
 prog(p,t){const pct=cl(p,0,1)*100;this.l.querySelector('.pc').textContent=Math.round(pct);this.l.querySelector('.bar i').style.left=pct+'%';if(t)this.l.querySelector('.ln').textContent=t;}
 row(label,opts,cur,fn,k=0){const r=H(`<div class="row"><label>${label}</label><div class="ops"></div></div>`),o=r.lastChild;opts.forEach((t,i)=>{const b=H(`<button class="op${i===cur?' on':''}">${t}${circ(k*7+i*3+1)}</button>`);b.addEventListener('click',()=>{if(b.classList.contains('on')){fn(i,1);return;}o.querySelectorAll('.op').forEach(q=>q.classList.toggle('on',q===b));this.cb.sfx('tick');fn(i);});o.append(b);});return r;}
 duel(){const S=this.g.S,D=this.s.duel,R=D.querySelector('.rows'),N=D.querySelector('.note');D.querySelector('.no i').textContent=String(120+S.wins.reduce((a,b)=>a+b,0)*3+S.level).padStart(4,'0');R.innerHTML='';const T=['day','dusk','night'],K=duels(TRACKS,!!this.g.duel),M=['easy','normal','expert'],C=Object.keys(CARS);const sync=()=>{};
  const say=t=>{N.textContent=t;};R.append(this.row('賽道',K.map(k=>TRACKS[k].n),K.indexOf(S.track),i=>{if(S.track!==K[i])this.cb.road(K[i]);else say(TRACKS[K[i]].say);},7),this.row('時段',T.map(t=>this.tn(t)[0]),T.indexOf(S.tod),i=>{S.tod=T[i];say(this.tn(S.tod)[1]+'。');this.cb.change('tod');},1),this.row('對手',RIVALS.map(r=>r.n),S.level,i=>{S.level=i;S.rival=RIVALS[i].car;say(RIVALS[i].who+(S.wins[i]?`　你贏過他 ${S.wins[i]} 次。`:''));this.cb.change('rival');},2),this.row('我的車',C.map(c=>CARS[c].name.split(' ')[0]),C.indexOf(S.car),i=>{S.car=C[i];say(CARS[S.car].blurb);this.cb.change('car');},4),this.row('開法',M.map(m=>MODEN[m][0]),M.indexOf(S.mode),i=>{S.mode=M[i];S.asst=null;S.auto=null;say(MODEN[S.mode][1]);this.cb.change('mode');},5),this.row('視角',['第一人稱','車後','遠一點','引擎蓋'],['cockpit','chase','far','hood'].indexOf(S.cam),i=>{S.cam=['cockpit','chase','far','hood'][i];say(['坐進駕駛座：手、儀表、後照鏡都是活的。','貼在車後，路看得最清楚。','拉遠一點，看得到整台車甩出去。','貼著引擎蓋，速度感最重。'][i]);this.cb.change('cam');},6));say(MODEN[S.mode][1]);}
 rowCar(C,S,say){return this.row('他的車',C.map(c=>CARS[c].name.split(' ')[0]),C.indexOf(S.rival),i=>{S.rival=C[i];say(CARS[S.rival].cls+'。'+(i===0?'輕，彎裡很黏。':i===1?'出彎後直線會衝出去。':'出彎牽引力最好。'));this.cb.change('rival');},3);}
 musicLabel(){
  const o=this.g.S.opt,out=this.s.set.querySelector('.tune')
  const title=o.vmus&&o.station==='auto'?this.g.music?.():''
  const line=o.station==='off'||!o.vmus?'音樂已關閉':o.station!=='auto'?'固定曲目':
   title?'♫　'+title:'依場景與天氣切換'
  if(out.textContent!==line)out.textContent=line
 }
 settings(){this.musicLabel();const O=this.g.S.opt,B=this.s.set.querySelector('.body');B.innerHTML='';const ch=k=>()=>this.cb.opt(k);const pick=(l,k,vals,names,i0)=>B.append(this.row(l,names,Math.max(0,vals.indexOf(O[k])),i=>{O[k]=vals[i];this.cb.opt(k);},i0));
  pick('音樂','station',STATIONS.map(s=>s.id),STATIONS.map(s=>s.n.replace(/^(Speedier Than |Pure )/,'')),40)
  const row=B.lastElementChild
  row.classList.add('music')
  const buttons=row.querySelectorAll('.op')
  const mark=()=>buttons.forEach((b,i)=>{
   b.setAttribute('aria-label',STATIONS[i].n)
   b.setAttribute('aria-pressed',O.station===STATIONS[i].id)
  })
  row.addEventListener('click',mark)
  mark()
  const vol=(l,k)=>{const r=H(`<div class="row"><label>${l}</label><div class="rng"><input type="range" min="0" max="100" value="${Math.round(O[k]*100)}" aria-label="${l}"><span>${Math.round(O[k]*100)}</span></div></div>`);const i=r.querySelector('input');i.addEventListener('input',()=>{O[k]=i.value/100;r.querySelector('span').textContent=i.value;this.cb.opt(k);});B.append(r);};vol('音樂音量','vmus');vol('車聲音量','vcar');
  pick('方向操作','steer',['slide','btn','tilt'],['拇指滑動','左右大箭頭','傾斜手機'],41);pick('靈敏度','sens',[.75,1,1.3],['鈍','中','利'],42);
  pick('市區操駕','drive',['flow','direct','ease'],['自然','直接','緩行'],49);
  pick('畫質','qual',['auto','high','mid','low'],['自動','高','中','省電'],43);pick('對手保險','rubber',[1,0],['會等你也會追你','全憑實力'],44);pick('漫畫效果','comic',[2,1,0,-1],['全部','甩尾超車','起跑終點','全關'],47);pick('動態模糊','mb',[1,0],['開','關'],45);pick('震動','vib',[1,0],['開','關'],46);
  const meter=this.row('顯示幀率',['關','FPS','FPS ＋ P95'],this.frameMode??O.fps??0,
   i=>{O.fps=i;this.cb.opt('fps');},48);
  meter.querySelector('.op:last-child').title='顯示最近兩秒的平均幀率，以及其中 95% 的畫面在多少毫秒內更新。開啟 FPS ＋ P95 後，在暫停頁可逐格查看車內、車外與車頭視角的轉向紀錄。';
  B.append(meter);
 }
 // ---------- hud ----------
 startHud(car,desk){const w=Math.min(2.5,(devicePixelRatio||1)*(this.scaleK||1));const s=Math.round((desk?190:156)*(this.u||1)*w);this.tc.width=this.tc.height=Math.min(560,s);this.car=car;this.mkFace(car);this.mkMap();this.s.hud.classList.toggle('desk',desk);this.last={};this.q['.nerve'].style.opacity=0;this.sayT=0;this.q['.say'].classList.remove('on');this.q['.tipbar'].classList.remove('on');this.q['.dr'].style.opacity=0;this.plate.clear();}
 mkFace(car){const n=this.tc.width,c=document.createElement('canvas');c.width=c.height=n;const x=c.getContext('2d');const R=n/2;x.translate(R,R);const e=car.sp.eng,mx=Math.ceil((e.lim+400)/1000);this.rmax=mx*1000;const A=r=>2.40+4.05*r/this.rmax;this.A=A;const g=x.createRadialGradient(0,-R*.3,R*.1,0,0,R);g.addColorStop(0,'rgba(30,32,40,.93)');g.addColorStop(1,'rgba(11,12,16,.93)');x.fillStyle=g;x.beginPath();x.arc(0,0,R*.97,0,7);x.fill();x.lineWidth=R*.045;x.strokeStyle='#c8c2b0';x.beginPath();x.arc(0,0,R*.95,0,7);x.stroke();x.lineWidth=R*.012;x.strokeStyle='#15171d';x.beginPath();x.arc(0,0,R*.92,0,7);x.stroke();
  // red zone, sweet spot
  x.lineWidth=R*.085;x.strokeStyle='#d7261e';x.beginPath();x.arc(0,0,R*.82,A(e.red),A(this.rmax));x.stroke();x.strokeStyle='#ffb42a';x.beginPath();x.arc(0,0,R*.82,A(e.red*.945),A(e.red)-.012);x.stroke();
  x.strokeStyle='#f3ead3';for(let i=0;i<=mx*5;i++){const a=A(i*200),b=i%5===0;x.lineWidth=R*(b?.028:.012);x.beginPath();x.moveTo(Math.cos(a)*R*.86,Math.sin(a)*R*.86);x.lineTo(Math.cos(a)*R*(b?.72:.79),Math.sin(a)*R*(b?.72:.79));x.stroke();}
  x.fillStyle='#f3ead3';x.textAlign='center';x.textBaseline='middle';x.font=`${R*.21}px Num`;for(let i=0;i<=mx;i++){const a=A(i*1000);x.fillStyle=i*1000>=e.red-200?'#ff5a48':'#f3ead3';x.fillText(i,Math.cos(a)*R*.575,Math.sin(a)*R*.575);}
  // launch window
  const best=e.red*(car.sp.drive==='AWD'?.72:.60);this.la=[A(best-e.red*.055),A(best+e.red*.055)];this.face=c;}
 tach(c,o){const x=this.tx,n=this.tc.width,R=n/2,e=c.sp.eng;x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,n,n);x.drawImage(this.face,0,0);x.translate(R,R);
  // the slide lamp: the rim fills while the car is sideways, blinking; full, it burns gold, and a gold one throws you out of the bend
  if(c.lamp){const g=c.lamp>1,q=g?1:cl((c.lampT||0)/.95,.08,1);x.lineCap='round';x.lineWidth=R*.10;x.strokeStyle='rgba(12,13,17,.8)';x.beginPath();x.arc(0,0,R*.93,1.571,1.571+6.283);x.stroke();x.lineWidth=R*(g?.10:.085);x.strokeStyle=g?(o.t*9%1<.5?'#ffd54a':'#ffb000'):o.t*8%1<.62?'#39d3e6':'#1a7f8e';if(g){x.shadowColor='#ffb42a';x.shadowBlur=R*.16;}x.beginPath();x.arc(0,0,R*.93,1.571,1.571+6.283*q);x.stroke();x.shadowBlur=0;x.lineCap='butt';}else if(c.exT>0){x.lineWidth=R*.06;x.strokeStyle=c.exK>1?'#ffc61a':'#39d3e6';x.globalAlpha=Math.min(1,c.exT*1.6);x.beginPath();x.arc(0,0,R*.94,0,7);x.stroke();x.globalAlpha=1;}if(o.grid){x.lineWidth=R*.085;x.strokeStyle='#ff8a2b';x.beginPath();x.arc(0,0,R*.82,this.la[0],this.la[1]);x.stroke();}
  const hot=c.rpm>e.red*.945;x.textAlign='center';x.textBaseline='middle';x.fillStyle=hot&&(o.t*14%1<.5)?'#ff4a35':c.shT>0?'#8f8a7b':'#fff';x.font=`${R*.62}px Num`;x.fillText(c.rev?'R':o.grid||c.hs?'N':c.gear,0,-R*.10);if(c.hs&&c.hs.tg){const A=this.A,t=c.hs.tg;x.save();x.lineWidth=R*.12;x.strokeStyle='#fff';x.beginPath();x.arc(0,0,R*.84,A(t*.95),A(t*1.05));x.stroke();x.restore();}x.fillStyle='#ffb42a';x.font=`${R*.34}px Num`;x.fillText(Math.round(c.spd*3.6*AR.show),0,R*.42);x.fillStyle='#a9a390';x.font=`${R*.12}px Got`;x.fillText('km/h',0,R*.63);
  if(e.turbo){const b=cl(c.boost,0,1.1);x.lineWidth=R*.07;x.strokeStyle='rgba(243,234,211,.22)';x.beginPath();x.arc(0,0,R*.80,.62,2.12);x.stroke();x.strokeStyle=b>.93?'#ff5a48':'#7fd0e8';x.beginPath();x.arc(0,0,R*.80,2.12-1.5*b/1.1,2.12);x.stroke();}
  const a=this.A(cl(c.rpm,0,this.rmax));x.save();x.rotate(a);x.fillStyle='#f2681c';x.shadowColor='rgba(0,0,0,.6)';x.shadowBlur=R*.05;x.beginPath();x.moveTo(R*.86,0);x.lineTo(R*.44,-R*.030);x.lineTo(R*.44,R*.030);x.fill();x.restore();}
 mkMap(){const t=this.g.t,n=this.mc.width;let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;const a=-.0;const P=[];for(let s=t.loop?t.start:60;s<=(t.loop?t.start+t.loop.len+6:t.finish+10);s+=t.loop?6:14){const x=t.at(t.x,s),z=t.at(t.z,s);P.push([x,z]);x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);}const k=(n-26)/Math.max(x1-x0,z1-z0);this.mp=(x,z)=>[(x-x0)*k+13,(z-z0)*k+13];const c=document.createElement('canvas');c.width=c.height=n;const q=c.getContext('2d');q.lineJoin=q.lineCap='round';for(const[w,col]of[[11,'rgba(12,13,17,.72)'],[5,'#f3ead3']]){q.lineWidth=w;q.strokeStyle=col;q.beginPath();P.forEach((p,i)=>{const m=this.mp(...p);i?q.lineTo(...m):q.moveTo(...m);});q.stroke();}const f=this.mp(...P[P.length-1]);q.fillStyle='#15171d';q.fillRect(f[0]-6,f[1]-6,12,12);q.fillStyle='#fff';q.fillRect(f[0]-6,f[1]-6,6,6);q.fillRect(f[0],f[1],6,6);this.mf=c;this.mt=0;}
 map(a,b,dt){const G=this.g,B=G.t&&(G.t.fwd||G.t);if(G.ro&&B&&B.land){/* 開放的地方：跟著車子轉的地圖 */if(!this.ch||this.ch.g!==B.land)this.ch=new Chart(B);this.mt-=dt;this.mw=(this.mw||0)+dt;if(this.mt>0)return;this.mt=.033;this.ch.draw(this.mx,this.mc.width,a,this.mw);this.mw=0;return;}if(this.g.only)b=a;this.mt-=dt;if(this.mt>0)return;this.mt=.1;const x=this.mx,n=this.mc.width;x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,n,n);x.drawImage(this.mf,0,0);for(const[c,col,r]of[[b,'#15171d',9],[b,'#f2681c',6.5],[a,'#15171d',10],[a,'#ffe14a',7.5]]){const m=this.mp(c.x,c.z);x.fillStyle=col;x.beginPath();x.arc(m[0],m[1],r,0,7);x.fill();}}
 /** which lap, and how long it has taken so far */
 laps(R,dt){const T=R.t.loop,Q=this.q,on=!!T&&!this.g.only;if(this.set('lpon',on))Q['.lap'].hidden=!on;if(!on)return;const c=R.laps.c[0],n=Math.min(T.n,c.lap);if(this.set('lpn',n))Q['.lap b'].innerHTML=`${n}<small>／${T.n}圈</small>`;this.lpt=(this.lpt||0)-dt;if(this.lpt<=0){this.lpt=.09;Q['.lap span'].textContent=fmt(R.fin[0]?c.T[c.T.length-1]:Math.max(0,R.time-c.t0)).slice(0,-1);}const e=c.best<1e8?'最快 '+fmt(c.best):'';if(this.set('lpb',e))Q['.lap em'].textContent=e;}
 set(k,v){if(this.last[k]===v)return false;this.last[k]=v;return true;}
 windowControl(R){
  const key=this.vent;
  if(this.set('ventHidden',!!R.net))key.hidden=!!R.net;
  if(R.net)return;
  const p=R.p,asked=windowRequested(p);
  const opening=cl(p.glassOpen??p.response?.vent??0,0,1);
  const drop=Math.round(opening*24);
  if(this.set('ventOpen',asked)){
   const label=asked?'關側窗':'開側窗';
   key.setAttribute('aria-label',label);
   key.title=label+'（G）';
   key.classList.toggle('open',asked);
  }
  const pending=windowWaiting(p);
  if(this.set('ventWait',pending))key.classList.toggle('queued',pending);
  if(this.set('ventDrop',drop)){
   this.ventPane.style.clipPath='inset('+(drop*100/24)+'% 0 0)';
   key.classList.toggle('lowered',drop>0);
  }
 }
 hud(R,dt,o){const p=R.p,r=R.r;this.windowControl(R);this.laps(R,o.grid?0:dt);if(!o.grid)this.plate.step(dt,R.trial[0],p,R.time,!!R.rainy);const fp=this.g.cam.mode==='cockpit',cm=!!(this.g.v.panels&&this.g.v.panels.top),cu=!!(p.hs&&p.hs.go),cl_=fp&&!!(this.g.v.panels&&this.g.v.panels.left);const kc=(fp?1:0)+(cm?2:0)+(cu?4:0)+(cl_?8:0);if(kc!==this.kc){this.kc=kc;const L=this.s.hud.classList;L.toggle('fp',fp);L.toggle('comic',cm);L.toggle('left',cl_);L.toggle('cue',cu);}if(!fp)this.tach(p,o);else{const v=Math.round(p.spd*3.6*AR.show);if(this.set('spd',v))this.q['.spd b'].textContent=v;/* from the seat the slide lamp is a bar under the speed */const E=this.q['.spd'],l=p.lamp||0,q=l>1?1:Math.min(1,(p.lampT||0)/.95);if(this.set('lp',l)){E.classList.toggle('lit',l===1);E.classList.toggle('gold',l>1);}if(l&&this.set('lq',(q*20)|0))E.style.setProperty('--q',q.toFixed(2));}this.map(p,r,dt);const Q=this.q;if(o.grid){if(this.set('g','grid')){Q['.gap .w'].textContent='';Q['.gap .v'].textContent='';}}
  else{const g=R.gap,ld=g>0;const d=Math.abs(g);this.gt=(this.gt||0)-dt;if(this.gt<=0){this.gt=.12;const sec=Math.abs(R.gapT);if(this.set('ld',ld)){Q['.gap'].classList.toggle('lead',ld);Q['.gap .w'].textContent=ld?'領先':'落後';}const t=d<4?'並排':d<100?`${Math.round(d)}<small>公尺</small>`:`${sec.toFixed(1)}<small>秒</small>`;if(this.set('gv',t)){Q['.gap .v'].innerHTML=t;Q['.gap .w'].style.visibility=d<4?'hidden':'';}const pr=cl(R.ai.press/(.62+.3*R.ai.lv.nerve),0,1);const vis=!ld&&pr>.05?1:0;if(this.set('nv',vis))Q['.nerve'].style.opacity=vis;if(vis)Q['.nerve i'].style.width=(pr*100).toFixed(0)+'%';}}
  const dn=R.stat.driftNow;const dv=dn>60?Math.round(dn/10)*10:0;if(this.set('dv',dv)){Q['.dr'].style.opacity=dv?1:0;if(dv)Q['.dr'].textContent=dv.toLocaleString('en-US');}}
 /** the last seconds on the pause sheet; info = what the car, the view and the controls were set to */
 notebook(b,info,log){this.logbook.show(b,info,log);}
 pop(t,c=''){const e=this.q['.pop'];e.className='pop';e.textContent=t;void e.offsetWidth;e.className='pop go '+c;}
 count(n){const e=this.q['.count'];e.className='count';e.textContent=n||'GO';void e.offsetWidth;e.className='count go';}
 tip(t,ms=4200){const e=this.q['.tipbar'];clearTimeout(this.tt);if(!t){e.classList.remove('on');return;}e.textContent=t;e.classList.add('on');this.tt=setTimeout(()=>e.classList.remove('on'),ms);}
 /** the first button of the result slip */
 again(t){const b=this.s.result.querySelector('[data-a=again]');if(b.textContent!==t)b.textContent=t;}
 /** the friend's own time for his way down has come in */
 late(t){const e=this.s.result,a=this.fin0;const c=e.querySelector('.tb td:nth-child(2)');if(c)c.textContent=fmt(t);if(a&&t>a)e.querySelector('.big span').textContent=`快 ${(t-a).toFixed(2)} 秒`;}
 say(t,ms=2100){
  if(this.g.cam.mode==='hood'&&!this.sayAt)return;
  this.q['.say'].firstElementChild.textContent=t;
  this.sayT=ms/1000;
  this.tickSpeech(0);
 }
 tickSpeech(dt){
  if(!(this.sayT>0))return;
  const e=this.q['.say'],mode=this.g.cam.mode;
  this.sayT=mode==='hood'&&!this.sayAt?0:Math.max(0,this.sayT-dt);
  if(!this.sayT){e.classList.remove('on','roof');return;}
  const chase=mode==='chase'||mode==='far'||!!this.sayAt;/* sayAt: which car the words come from */
  e.classList.toggle('roof',chase);
  if(chase){
   // Use the rendered roof, including suspension and banking. During a
   // slide the player's car need not be centred in the chase camera.
   const {v,race}=this.g,cam=v.cam;
   const k=this.sayAt||0,c=race.cars[k];
   const p=v.sv.set(-.34,c.sp.H+.035,0,1).applyMatrix4(v.cars[k].body.matrixWorld)
    .applyMatrix4(cam.matrixWorldInverse).applyMatrix4(cam.projectionMatrix);
   if(p.w<=0){e.classList.remove('on');return;}
   let x=this.W*cl(.5+.5*p.x/p.w,.2,.8);const y=this.H*cl(.5-.5*p.y/p.w,.3,.82),q=this.clearL;
   // the strip of the radio is on the left: words from the car stand beside it, not behind it
   if(q&&y>q.y0&&y<q.y1)x=Math.min(this.W*.86,Math.max(x,q.x+10+e.offsetWidth/2));
   e.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px) translate(-50%,calc(-100% - .8em))';
  }else if(e.style.transform)e.style.transform='';
  e.classList.add('on');
 }
 /** the comic: which page is open */
 page(n,of,P){this.pg.textContent=(n+1)+'／'+of;this.s.comic.classList.toggle('bleed',!!P.splash);this.s.comic.classList.remove('fin');}
 result(R,rec,vs){const S=R.stat,won=R.winner===0,L=vs?vs.alone?{n:'電腦',lose:'朋友中途斷線，這趟不算。',win:'朋友中途斷線，這趟不算。'}:{n:'朋友',lose:'這條路，今天是你的。',win:'差一點。下一趟追回來。'}:RIVALS[R.o.level];this.fin0=R.fin[0];const E=this.s.result;const a=R.fin[0],b=R.fin[1];E.querySelector('.no').textContent=TRACKS[this.g.S.track].n+'\n'+this.tn(this.g.S.tod)[0]+'　'+MODEN[R.o.mode][0];E.querySelector('.big b').textContent=a?fmt(a):'未完賽';E.querySelector('.big span').innerHTML=R.gapWin?(won?'甩開對手，提前分勝負':'被拉開太遠'):a&&b?(won?`快 ${(b-a).toFixed(2)} 秒`:`慢 ${(a-b).toFixed(2)} 秒`):(won?'對手沒跟上':'');const pf=S.shifts?Math.round(S.perfect/S.shifts*100)+'%':'自排';E.querySelector('.tb').innerHTML=[[L.n+'的時間',b?fmt(b):'--'],vs&&!vs.alone?['今天戰績',`你 ${vs.wins[0]}：${vs.wins[1]} 朋友`]:['最佳紀錄',rec?fmt(rec):'--'],['完美換檔',pf],['最高時速／甩尾',Math.round(S.top*3.6*AR.show)+'／'+(S.driftBest?S.driftBest.toLocaleString('en-US'):'0')],['擦牆／超車',S.walls+'／'+S.pass],R.laps&&R.laps.c[0].T.length?['最快一圈',fmt(R.laps.c[0].best)]:null,R.trial[0].L.length?['關卡彎',`<span class="gs${stamps(R.trial[0]).length>6?' many':''}">${stamps(R.trial[0]).map((q,i)=>seal(q,i+1)).join('')}</span>`]:null].filter(Boolean).map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('');E.querySelector('.quote').innerHTML=`${vs?'':'「'}${won?L.lose:L.win}${vs?'':'」'}<br><i>${advice(S,R,won)}</i>`;const s=E.querySelector('.stamp');s.className='stamp'+(won?'':' lose');s.textContent=won?'勝':'敗';void s.offsetWidth;s.classList.add('go');}
}
