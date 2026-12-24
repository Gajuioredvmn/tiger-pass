// Glue: boot, loop, menus, race presentation, saving
import {Game,DEF} from './game.js';import {UI,fmt} from './ui.js';import {Input} from './input.js';import {Sound,Song} from './audio.js';import {MODES} from './race.js';import {LEVELS} from './ai.js';import {RIVALS,TIPS,KEYTIPS,MODEN,VER} from './story.js';import {Box} from './box.js';import {TRACKS} from './tracks.js';import {CARS,AR} from './cars.js';import {Select} from './select.js';
const KEY='ichizan-niko-1';const $=q=>document.querySelector(q);const cl=(v,a,b)=>v<a?a:v>b?b:v;const pick=a=>a[(Math.random()*a.length)|0];
const OPT={station:'apex',vmus:.55,vcar:1,steer:'slide',sens:1,qual:'auto',rubber:1,mb:1,vib:1,comic:2};
const copy=o=>JSON.parse(JSON.stringify(o));let S=copy(DEF);try{const j=JSON.parse(localStorage.getItem(KEY)||'null');if(j&&!(j.ver>=2)){j.mode='normal';j.asst=j.auto=null;}/* the first version drove itself in its default mode */if(j&&!(j.ver>=3)){j.cam='chase';j.seen=0;}/* new driving feel: start from behind the car, where the slide shows; the camera button goes back to the seat */if(j&&!(j.ver>=7))j.seen=0;/* the slide works differently now: show the hints again */if(j)S={...S,...j,look:{...S.look,...j.look},tune:{...j.tune}};}catch(e){}S.opt={...OPT,...(S.opt||{})};// Upgrade only the previous default. Keep explicit alternatives and engine-only mode.
if(!S.opt.musicV10 && S.opt.station==='koguchi')S.opt.station='apex';
S.opt.musicV10=true;S.ver=7;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}};
const coarse=matchMedia('(pointer:coarse)').matches;const qs=new URLSearchParams(location.search);const Q=qs.get('q')||(S.opt.qual==='auto'?(coarse?'mid':'high'):S.opt.qual);
const app=$('#app'),g=new Game($('#c'),{q:Q,keep:qs.has('dev'),save:S,mb:S.opt.mb,fast:qs.has('dev')}),snd=new Sound(),song=new Song(snd),inp=new Input(app),ui=new UI($('#ui'),g);let busy_=0,desk=!coarse,paused=false,running=false,sinceSay=0,rec0=null,musT=0,tips=[],slow=1,wake=null;
S.rubber=S.opt.rubber;
function layout(){const w=innerWidth,h=innerHeight,rot=h>w&&coarse;app.classList.toggle('rot',rot);inp.o.rot=rot;const W=rot?h:w,HH=rot?w:h;const u=cl(Math.min(W/844,HH/390)*(desk?.80:1),.62,2.3);app.style.setProperty('--u',u.toFixed(3));ui.u=u;ui.W=W;ui.H=HH;inp.steerR=60*u;if(g.v.world)g.v.resize(W,HH,Math.min(3,devicePixelRatio||1));if(ui.car)ui.startHud(ui.car,desk);}
addEventListener('resize',()=>{layout();setTimeout(layout,250);});addEventListener('orientationchange',()=>setTimeout(layout,300));
// ---- audio unlock on the first gesture ----
const unlock=async()=>{if(snd.busy||snd.ok)return snd.ctx&&snd.ctx.resume();snd.busy=true;await snd.start();snd.level('music',S.opt.vmus);snd.level('car',S.opt.vcar);snd.bank(0,S.car);snd.bank(1,S.rival);snd.busy=false;snd.air();song.prep(S.opt.station).catch(()=>{});};
for(const e of['pointerup','keydown','touchend'])addEventListener(e,()=>unlock(),{passive:true});
// menus stay quiet: relay clicks, a rubber stamp, a car door. The engines are off until you set out
const sfx={sign:()=>snd.tick(.86),stamp:()=>{snd.play('thud',{v:.30,r:.95});snd.play('wood',{v:.10,r:1.1});},tick:()=>snd.tick(),pen:()=>snd.play('tick',{v:.13,r:1.1}),spray:()=>snd.hiss(),door:()=>snd.play('door',{v:.22}),flash:()=>{}};
const buzz=v=>{if(S.opt.vib&&navigator.vibrate&&inp.kind==='touch')try{navigator.vibrate(v);}catch(e){}};
// the comic cuts ride on the music: seconds to the next beat, half-beat length
g.clock=()=>{if(!song.on||!song.cur||!Number.isFinite(song.cur.st)||!snd.ctx)return null;const h=song.station==="apex"?60/160/2:song.m.bar/8,B=h*2;const x=(snd.ctx.currentTime+.02-song.cur.st)%B;return{t:B-((x+B)%B),h};};
Object.assign(ui.cb,{sfx:k=>sfx[k]&&sfx[k](),
 home(){save();g.title();ui.show('title');},duel(){ui.from='';sel.open('road');},garage(){song.stop();if(g.state!=='garage'){g.setup(S.tod);}g.garage();g.v.cars[1].g.visible=false;ui.show('garage');ui.garage();const G=g.gv;if(G){G.toff=-1.15;G.ty=.55;}},gardone(){save();if(ui.from==='duel'){ui.from='';g.title();sel.open('car');}else ui.cb.home();},how(){ui.show('how');},set(){ui.settings();ui.show('set');},pset(){ui.settings();ui.show('set');ui.fromP=true;},setdone(){save();if(ui.fromP){ui.fromP=false;ui.show('pause');}else ui.cb.home();},
 change(k,key){save();if(k==='mode'||k==='rubber'||k==='cam')return;const st=g.state;g.setup(k==='tod'?S.tod:null);if(k==='tod')g.v.rig.first=true;g.state=st;g.stT=99;snd.bank(0,S.car);snd.bank(1,S.rival);if(st==='garage'){g.v.cars[1].g.visible=false;const G=g.gv;if(k==='tune'&&G){const V={aero:[2.55,1.35,5.0],weight:[.75,1.7,4.6],brake:[.95,.45,3.4],tire:[1.35,.45,3.2],susp:[1.3,.6,4.2],engine:[.55,1.35,4.2],final:[2.7,.6,4.4],diff:[2.8,.5,4.0]}[key];if(V){G.tan=V[0];G.th=V[1];G.tr=V[2];}}else if(G&&k==='car'){G.tan=.75;G.th=.95;G.tr=5.6;}}},
 /** another road: draw the curtain, fetch it, open on the same sheet */
 async road(id){if(busy_)return;busy_=1;running=false;ui.prog(0,TRACKS[id].n+'，路上');ui.l.classList.add('on');try{await g.road(id,p=>ui.prog(p));layout();for(let i=0;i<2;i++)tick(.016);save();}catch(e){console.error(e);ui.prog(0,'路不通：'+(e.message||e)+'。重新整理再試一次');busy_=0;return;}ui.l.classList.remove('on');busy_=0;last=performance.now();if(!running){running=true;}return true;},
 opt(k){const O=S.opt;if(k==='vmus')snd.ctx&&snd.level('music',O.vmus);else if(k==='vcar')snd.ctx&&snd.level('car',O.vcar);else if(k==='station'){song.stop();song.load(O.station).then(()=>song.prep(O.station)).then(()=>{if(g.state==='race'&&!paused)song.play({from:'riff'});}).catch(()=>{});}else if(k==='steer'){inp.o.steer=O.steer;$('#steer').classList.toggle('btn',O.steer==='btn');if(O.steer==='tilt')inp.askTilt().then(ok=>{if(!ok){O.steer='slide';inp.o.steer='slide';ui.settings();}});}else if(k==='sens')inp.o.sens=O.sens;else if(k==='mb')g.o.mb=O.mb;else if(k==='comic')g.v.panels.on=O.comic;else if(k==='rubber'){S.rubber=O.rubber;if(g.race)g.race.o.rubber=O.rubber;}else if(k==='qual'&&O.qual!=='auto'&&g.v.setQuality)g.v.setQuality(O.qual);save();},
 start(){save();unlock();S.seen++;g.intro();},skip(){if(g.state==='intro'){g.si=99;g.sT=99;}},
 resume(){pause(false);},retry(){pause(false);begin();},quit(){pause(false);song.stop();ui.cb.home();},
 again(){song.stop();begin();},watch(){g.replay();},rexit(){g.v.fx.clear();g.src=g.race.cars;g.ts=1;g.result();},rfocus(b){g.rf=g.rf?0:1;g.dir.sh=null;b.textContent=g.rf?'看自己':'看對手';},rcam(b){g.rin=!g.rin;b.textContent=g.rin?'車外':'車內';g.v.cut=true;},rslow(b){g.ts=g.ts<.9?1:.3;b.textContent=g.ts<.9?'正常速度':'慢動作';}});
ui.cb.save=save;
const sel=new Select($('#ui'),g,ui,ui.cb,{coarse,rot:()=>app.classList.contains('rot'),play:(k,o)=>snd.play(k,o),swish:()=>snd.whoosh&&snd.whoosh(.045,.26),gear:d=>{snd.play('detent',{v:.55,r:d>0?.94:1.05});setTimeout(()=>snd.play('gate',{v:.36,r:d>0?1:.92}),150);buzz(9);}});
function begin(){g.setup();g.grid();}
function pause(p){if(p===paused)return;if(p&&!(g.state==='race'||g.state==='grid'))return;paused=p;snd.pause(p);if(p){ui.show('hud','pause');ui.notebook(box,`第 ${VER} 版｜${MODEN[S.mode][0]}｜${CARS[S.car].name.split(' ')[0]}｜${{cockpit:'第一人稱',chase:'車後',far:'遠一點',hood:'引擎蓋'}[g.cam.mode]}｜${inp.kind==='key'?'鍵盤':inp.kind==='pad'?'手把':{slide:'滑動',btn:'左右鍵',tilt:'傾斜'}[S.opt.steer]}`);}else{ui.show('hud');last=performance.now();}}
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(g.state==='race'||g.state==='grid')pause(true);else snd.pause(true);}else if(!paused)snd.pause(false);});
function modeSetup(){const m=S.mode,M=MODES[m];const auto=S.auto??M.auto;inp.o.autoThr=M.autoThr;inp.o.full=m!=='expert';$('#steer').classList.toggle('btn',S.opt.steer==='btn');ui.s.hud.classList.remove('m-easy','m-normal','m-expert');ui.s.hud.classList.add('m-'+(M.autoThr?'easy':auto?'normal':'expert'));const t=$('#touch');t.classList.toggle('on',coarse||inp.kind==='touch');t.classList.toggle('at',M.autoThr);t.classList.toggle('auto',auto&&!M.autoThr);inp.o.sens=S.opt.sens;inp.o.steer=S.opt.steer;if(S.opt.steer==='tilt'){inp.tilt.z=inp.tilt.raw||0;}
 // where a small panel may sit without covering a control: between the steering thumb and the pedals
 const on=t.classList.contains('on');g.v.panels.room=on?[.245,M.autoThr?.822:.742]:[.03,.97];}
g.hooks={state(s,p){
  // the key is out in the menus and when the film opens; it is in and turned everywhere else
  {const v=s==='title'||s==='garage'||s==='intro'?0:1;snd.engine(0,v);snd.engine(1,v);}
  if(s==='grid')box.clear();if(s==='intro'){ui.show('film');song.stop();snd.bank(0,S.car);snd.bank(1,S.rival);}
  else if(s==='grid'){ui.show('hud');ui.startHud(g.race.p,desk);modeSetup();{const kt=inp.kind==='key'||desk&&!coarse,all=(kt?KEYTIPS:TIPS)[S.mode],k=g.t.kit,own=k&&(kt?k.keytips:k.tips);tips=own?[all[0],...own[S.mode]]:all.slice();}if(S.seen>3)tips=[];sinceSay=0;g.cam.mode=S.cam||'chase';g.v.panels.on=S.opt.comic??2;if(snd.ctx)song.play({from:'intro',lead:3.6}).catch(()=>{});try{navigator.wakeLock&&navigator.wakeLock.request('screen').then(w=>wake=w).catch(()=>{});}catch(e){}}
  else if(s==='finish'){ui.show();song.jump('end');buzz([30,60,90]);}
  else if(s==='result'){const R=g.race,won=R.winner===0;const k=S.track==='tiger'?S.mode:S.track+'.'+S.mode;let nb=false;if(R.fin[0]&&!R.gapWin&&(!S.best[k]||R.fin[0]<S.best[k])){S.best[k]=+R.fin[0].toFixed(3);nb=true;}if(won&&p!=='replay')S.wins[R.o.level]++;save();ui.result(R,S.best[k]);ui.show('result');setTimeout(()=>sfx.stamp(),650);wake&&wake.release&&wake.release().catch(()=>{});wake=null;}
  else if(s==='replay'){ui.show('replay');song.play({from:'sabi'}).catch(()=>{});g.rf=0;g.rin=false;}},
 count(n){ui.count(n);snd.blip(n?620:1240,n?.14:.42,.20,'triangle');if(n===3)say('start');if(!n){const q=g.race.launchQ;setTimeout(()=>ui.pop(['起跑慢了','起跑','起跑漂亮！'][q],q===2?'hot':q?'':'bad'),520);buzz(40);}},
 sfx(k){sfx[k]&&sfx[k]();},
 ign(i){return snd.ignite(i,i?S.rival:S.car);},
 ev(e){const st=g.state;const view=st==='race'||st==='grid'?g.cam.mode:'cine';if(st!=='title')snd.event(e,g.src,g.cam,view);if(st!=='race')return;const R=g.race;
  if(!e.w){if(e.t==='shift'&&e.manual){if(e.dir>0&&e.q===2)ui.pop('完美換檔','hot');buzz(e.q===2?18:10);}else if(e.t==='wall'){buzz(cl(e.v*14,15,120)|0);if(e.v>3.4)ui.pop(pick(['撞上去了','貼太近！']),'bad');}else if(e.t==='gutin'&&g.v.panels.on<1)ui.pop('溝跑！','hot');}
  if(e.t==='kick'&&!e.w){buzz(e.sw?22:30);rum_=.12;}else if(e.t==='out'&&!e.w){if(e.g){buzz(26);snd.whoosh&&snd.whoosh(.24);}}else if(e.t==='hit'){buzz(35);}else if(e.t==='drift'&&e.v>420)ui.pop('甩尾 '+e.v.toLocaleString('en-US'),'hot');
  else if(e.t==='pass'){if(g.v.panels.on<1)ui.pop('超車！','big hot');say('passed');climax(1);}else if(e.t==='passed'){ui.pop('被超了','bad');say('pass');}
  else if(e.t==='crack'){say('crack');}else if(e.t==='reset'&&!e.w)ui.tip('已經幫你拉回路上');}
};
let lastJump=-99;function climax(k){const R=g.race;if(!song.on||S.opt.station!=='koguchi')return;const n=song.cur&&song.cur.n;if(n==='sabi'||n==='sabi2')return;if(R.time-lastJump<18&&R.time>lastJump)return;lastJump=R.time;song.jump(R.p.s>(g.t.kit?.rise||2700)?'sabi2':'sabi');}
function say(k){const L=RIVALS[S.level],t=Array.isArray(L[k])?pick(L[k]):L[k];ui.say(t);sinceSay=0;}
// ---- per-frame race presentation ----
function present(dt){const R=g.race,p=R.p;ui.hud(R,dt,{grid:g.state==='grid',t:g.time});sinceSay+=dt;
 if(g.state==='race'){if(tips.length&&(typeof tips[0][0]==='string'?p.s>+tips[0][0].slice(1):R.time>tips[0][0])){ui.tip(tips.shift()[1]);}/* a hint comes by the clock, or where the road asks for it ('s520') */if(R.ai.press>.42&&sinceSay>11&&R.gap<0)say('press');if(p.s>(g.t.kit?.climax||3930)&&p.s<(g.t.kit?.climax||3930)+60)climax(2);
  // a lamp on the brake pedal, never a foot on it: it lights when the bend ahead is coming too fast
  {const v=p.spd,on=(MODES[S.mode].cue||S.seen<=2)&&v>10&&!(p.kd>.3)&&v>R.t.at(R.vSafe,p.s+v*.85)*1.05;if(on!==need_){need_=on;$('#pbrk').classList.toggle('need',on);}}
  // rubber letting go and catching again, through the glass (phones that can)
  rum_-=dt;if(rum_<=0&&p.kd>.4&&p.spd>8&&Math.abs(p.beta)>.24&&p.wallT<=0){rum_=.085;buzz(9);}
  if(inp.k.KeyV)g.lookBack=true;else g.lookBack=false;}
 // the slide lamp turns gold
 if(p.lamp>1&&lamp_<2){snd.play('clink',{v:.13,r:1.55});buzz(12);}lamp_=p.lamp;
 // the needle is in the window: a small ring and a pulse in the hand
 {const h=p.hs,w=!!(h&&h.go&&!h.auto&&h.tg&&Math.abs(p.rpm/h.tg-1)<.05);if(w&&!hot_){snd.play('clink',{v:.09,r:2.1});buzz(14);}hot_=w;}
 const c=g.v.cam,r=R.r;const v=g.v.sv.set(r.x,r.y+1.05,r.z,1).applyMatrix4(c.matrixWorldInverse).applyMatrix4(c.projectionMatrix);let x=ui.W*.5,y=ui.H*.40;if(v.w>0&&Math.abs(v.x/v.w)<.95){x=(v.x/v.w*.5+.5)*ui.W;y=(.5-v.y/v.w*.5)*ui.H;}ui.sayAt(dt,x,y,ui.W,ui.H);}
const box=new Box();window.G_BUSY=()=>['grid','race','finish','coast'].includes(g.state);let last=0,odd=0,errs=0,hot_=false,need_=false,rum_=0,lamp_=0;const cvx={x:0,z:0,px:0,pz:0};
function frame(t){requestAnimationFrame(frame);if(!running)return;const ms=t-last;last=t;if(paused||document.hidden)return;if(sel.cover){inp.poll(.03,0);inp.take();return;}const st=g.state;const calm=st==='title'&&!sel.on||st==='garage'||st==='result';if(calm&&coarse){odd^=1;if(odd)return void(last=t-ms);}
 const dt=cl(ms/1000,.001,.05);try{tick(dt);}catch(e){if(errs++<3)console.error(e);}if(st==='race')box.push(dt,g.race.p,inp,ms,AR.show);if(!calm){const p=g.race.p;g.v.adapt(ms,p.kd>.2||p.brk>.05||p.wallT>0);}}
function tick(dt){const st=g.state,a=g.src[0];inp.poll(dt,a.spd||0);for(const c of inp.take())act(c);const I=g.I;I.st=inp.st;I.thr=inp.thr;I.brk=inp.brk;I.hb=inp.hb;g.step(dt,I);g.draw(dt);snd.controls(g,I,dt);const s2=g.state;if(s2==='grid'||s2==='race')present(dt);song.tick();{const H=g.v.panels&&g.v.panels.heel;snd.focus(H&&H.ph<3&&(H.hold||H.rep)&&(s2==='race'||s2==='replay'));}const c=g.cam;cvx.x=(c.p.x-cvx.px)/dt;cvx.z=(c.p.z-cvx.pz)/dt;cvx.px=c.p.x;cvx.pz=c.p.z;const far=Math.hypot(cvx.x,cvx.z)>120;const drv=s2==='race'||s2==='grid';const cab=s2==='intro'&&g.shots&&g.shots[g.si]&&g.shots[g.si].cab;snd.frame(s2==='title'||s2==='garage'?[g.src[0],null]:g.src,c,drv?c.mode:cab||g.rin&&s2==='replay'?'cockpit':'cine',dt,{near:s2==='intro'&&!cab?g.si===0?[.95,.5]:[.45,.45]:null,cvx:far?0:cvx.x,cvz:far?0:cvx.z,mute:s2==='result',by:drv?passing(g.src[0]):null,tod:S.tod,tun:g.t.kit&&g.t.kit.tun,place:g.t.kit&&g.t.kit.amb,air:s2==='title'||s2==='garage'?.30:s2==='intro'?.13:s2==='result'?.12:.12*cl(1-(g.src[0].spd||0)/14,0,1)});}
// how close the roadside is on either hand and how far apart its posts, trunks or joints stand: the ear reads speed from it
const BY={n:[0,0],p:[4,4]},GAPS={rail:2,pipe:2.5,bridge:2.4,tunnel:9,wall:5,rock:3.4,block:3,bank:4.2,curb:4,house:3.6};
function passing(c){const t=g.t;if(!t||!c||!(c.spd>8))return null;for(let q=0;q<2;q++){const R=q===1,ty=t.typeAt(c.s,R),d=t.lim(c.s,R)-(R?c.d:-c.d)-c.sp.W/2;BY.n[q]=Math.exp(-Math.max(0,d)/1.7)*(ty==='tunnel'?1.15:ty==='bank'||ty==='curb'?.75:1);BY.p[q]=GAPS[ty]||4;}return BY;}
function act(a){const st=g.state;if(st==='intro'&&(a==='ok'||a==='pause')){ui.cb.skip();return;}if(a==='pause'){pause(!paused);return;}if(a==='cam'&&(st==='race'||st==='grid')){const M=['cockpit','chase','far','hood'];g.cam.mode=S.cam=M[(M.indexOf(g.cam.mode)+1)%4];g.cam.reset();g.v.cut=true;save();return;}if(st==='race'){if(a==='up')g.race.p.shift(1,true);else if(a==='down')g.race.p.shift(-1,true);else if(a==='heel1')g.race.p.heel(true);else if(a==='heel0')g.race.p.heel(false);else if(a==='reset')g.race.respawn(0);}if(st==='result'&&a==='ok')ui.cb.again();}
addEventListener('keydown',e=>{if(e.code==='Escape'&&paused){pause(false);}});
// the phone can take the picture away (memory, another app): say so and start again on a tap
$('#c').addEventListener('webglcontextlost',e=>{e.preventDefault();running=false;try{snd.pause(true);save();}catch(_){}ui.prog(1,'手機把畫面收走了，點一下重新開');ui.l.querySelector('.pc').textContent='';ui.l.classList.add('on');ui.l.onclick=()=>location.reload();});
const T=id=>document.getElementById(id);inp.bindSteer(T('steer'));inp.bindPedals(T('pbrk'),T('pthr'));inp.bindHold(T('hbr'),'hb');inp.bindTap(T('sup'),'up');inp.bindPress(T('sdn'),'heel1','heel0');inp.bindTap(T('bcam'),'cam');inp.bindTap(T('bpause'),'pause');
const LN=[TRACKS[S.track]?.ln||'先別發動，老街的人還在睡','機油壓力正常，水溫還低','確認對向沒有來車','胎壓冷胎 1.9，剛好','落葉有點多，內側小心'];
(async()=>{layout();try{let k=0;await g.load(p=>{ui.prog(p,LN[Math.min(4,(p*5.2)|0)]);});layout();await snd.load();song.load(S.opt.station).catch(()=>{});g.title();for(let i=0;i<2;i++)tick(.016);ui.show('title');ui.l.classList.remove('on');running=true;last=performance.now();requestAnimationFrame(frame);window.READY=1;}catch(e){console.error(e);ui.prog(0,'發不動：'+(e.message||e)+'。重新整理再試一次');}})();
Object.assign(window,qs.has('dev')?{G:g,UI_:ui,SEL:sel,SND:snd,SONG:song,INP:inp,TICK:tick,STOP:()=>{running=false;},S_:S,PAUSE:pause,BOX:box}:{});
