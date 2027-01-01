import {frameLog,recordTurn} from './frame-log.js';
import {wxOf,setWx} from './climate.js';import {toggleWindow,windowRequested} from './driver-response.js';
import {loadActor} from './driver-model.js';import {Closet} from './closet.js';import {setLook} from './wardrobe.js';import {EveUI} from './eve-ui.js';
import {project} from './space.js';
import {steeringPulse} from './steering.js';import {Notches,NOTCH} from './notch.js';
// Glue: boot, loop, menus, race presentation, saving
import {Game,DEF} from './game.js';import {UI,fmt} from './ui.js';import {Input,thumbOffset} from './input.js';import {Sound,Song} from './audio.js';import {Footsteps} from './footsteps.js';import {MODES} from './race.js';import {LEVELS} from './ai.js';import {RIVALS,TIPS,KEYTIPS,MODEN,VER} from './story.js';import {Box} from './box.js';import {TRACKS} from './tracks.js';import {note} from './gates.js';import {CARS,AR} from './cars.js';import {Select} from './select.js';import {Duel} from './duel.js';import {SITE,shut} from './radio.js';import {Garage} from './garage.js';import {Comic} from './comic.js';import {HuntUI} from './huntui.js';import {StreetSound} from './street-sound.js';import {Earshot} from './earshot.js';import {Siren} from './siren.js';import {RailSound} from './railway.js';import {JetSound} from './planes.js';import {CASES,WHO} from './cases.js';import {Saga} from './saga.js';import {Night} from './night.js';import {PEOPLE} from './people.js';
const KEY='ichizan-niko-1';const $=q=>document.querySelector(q);const cl=(v,a,b)=>v<a?a:v>b?b:v;const pick=a=>a[(Math.random()*a.length)|0];
const OPT={station:'auto',vmus:.55,vcar:1,steer:'slide',sens:1,drive:'flow',qual:'auto',rubber:1,mb:1,vib:1,comic:2,fps:0};
const copy=o=>JSON.parse(JSON.stringify(o));let S=copy(DEF);try{const j=JSON.parse(localStorage.getItem(KEY)||'null');if(j&&!(j.ver>=2)){j.mode='normal';j.asst=j.auto=null;}/* the first version drove itself in its default mode */if(j&&!(j.ver>=3)){j.cam='chase';j.seen=0;}/* new driving feel: start from behind the car, where the slide shows; the camera button goes back to the seat */if(j&&!(j.ver>=7))j.seen=0;/* the slide works differently now: show the hints again */if(j&&!(j.ver>=8)){const w=j.wins||[];j.wins=[w[0]||0,0,w[1]||0,0,0,w[2]||0];j.level=[0,2,5][j.level]??0;j.rival=RIVALS[j.level].car;}/* three rivals became six: the old ones keep their wins in their new places */if(j)S={...S,...j,look:{...S.look,...j.look},tune:{...j.tune}};}catch(e){}S.opt={...OPT,...(S.opt||{})};
if(!['flow','direct','ease'].includes(S.opt.drive))S.opt.drive=OPT.drive;
// Upgrade only the previous default. Keep explicit alternatives and engine-only mode.
if(!S.opt.sceneMusic&&(S.opt.station==='apex'||!S.opt.musicV10&&S.opt.station==='koguchi'))S.opt.station='auto';
S.opt.sceneMusic=true;
S.opt.musicV10=true;S.ver=8;if(!RIVALS[S.level])S.level=0;while(S.wins.length<RIVALS.length)S.wins.push(0);
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}};
const coarse=matchMedia('(pointer:coarse)').matches;const qs=new URLSearchParams(location.search);
const requestedFps=qs.get('fps');
const initialFps=requestedFps==='1'?2:requestedFps==='0'?0:S.opt.fps;
const Q=qs.get('q')||(S.opt.qual==='auto'?(coarse?'mid':'high'):S.opt.qual);
for(const id in S.look||{})setLook(id,S.look[id]);const SAGA_={s:null};const app=$('#app'),g=new Game($('#c'),{q:Q,keep:qs.has('dev'),save:S,mb:S.opt.mb,fast:qs.has('dev'),scale:S.size&&S.size.q===Q?S.size.k:1}),snd=new Sound(),steps=new Footsteps(snd),song=new Song(snd),inp=new Input(app,()=>g.state==='board'||!!g.foot),ui=new UI($('#ui'),g);let busy_=0,desk=!coarse,paused=false,running=false,sinceSay=0,rec0=null,musT=0,tips=[],slow=1,wake=null;
const eve=new EveUI({g,ui,snd,song,inp,buzz:p=>buzz(p),/* nobody touches the glass for six minutes: it has to stay lit */stay(on){lit_=on;if(stayOn){stayOn.release().catch(()=>{});stayOn=null}if(on)relight()}});let lit_=false,stayOn=null;function relight(){try{navigator.wakeLock&&navigator.wakeLock.request('screen').then(w=>{if(lit_)stayOn=w;else w.release()}).catch(()=>{})}catch(e){}}document.addEventListener('visibilitychange',()=>{if(!document.hidden&&lit_)relight()});S.rubber=S.opt.rubber;
function layout(){const w=innerWidth,h=innerHeight,rot=h>w&&coarse;app.classList.toggle('rot',rot);const W=rot?h:w,HH=rot?w:h;const u=cl(Math.min(W/844,HH/390)*(desk?.80:1),.62,2.3);app.style.setProperty('--u',u.toFixed(3));ui.u=u;ui.W=W;ui.H=HH;inp.steerLayout(rot,60*u);if(g.v.world)g.v.resize(W,HH,Math.min(3,devicePixelRatio||1));if(ui.car)ui.startHud(ui.car,desk);if(paused)ui.logbook.resize();if(typeof SAGA_==='object'&&SAGA_.s)SAGA_.s.fresh();if(g.book)book.fresh();}
addEventListener('resize',()=>{layout();setTimeout(layout,250);});addEventListener('orientationchange',()=>setTimeout(layout,300));
// ---- audio unlock on the first gesture ----
const unlock=async()=>{if(paused||document.hidden)return;if(snd.busy||snd.ok)return snd.ctx&&snd.ctx.resume();snd.busy=true;
 try{
  await snd.start();
  if(!snd.ctx)return;
  snd.level('music',S.opt.vmus);snd.level('car',S.opt.vcar);
  snd.bank(0,S.car);snd.bank(1,g.rv);
  snd.air();song.prep(S.opt.station).catch(()=>{});
 }finally{snd.busy=false;}
};
for(const e of['pointerup','keydown','touchend'])addEventListener(e,()=>unlock(),{passive:true});
// Relay clicks, a rubber stamp, a car door. Engines stay off until you set out.
const sfx={sign:()=>snd.tick(.86),stamp:()=>{snd.play('thud',{v:.30,r:.95});snd.play('wood',{v:.10,r:1.1});},tick:()=>snd.tick(),pen:()=>snd.play('tick',{v:.13,r:1.1}),spray:()=>snd.hiss(),door:()=>snd.play('door',{v:.22}),flash:()=>{},
 // the workshop: an air wrench, the straps on the rollers, the needle printer, a heavy stamp
 gun:()=>snd.wrench(),clunk:()=>{snd.play('metal',{v:.10,r:.72});snd.play('thud',{v:.22,r:.9,d:.05});snd.play('clink',{v:.07,r:.8,d:.22});},dot:()=>snd.printer(),ok:()=>snd.play('clink',{v:.09,r:1.25})};
/** the notches of the wheel: a click for every one the thumb slides over, and a short scale that lights up under it */
const notch=new Notches(),canBuzz=!!navigator.vibrate;let nt=null;
function feelWheel(){const T=inp.touch,on=inp.kind==='touch'&&g.state==='race'&&(T.on||T.dir),a=on?inp.st:0;if(!nt){nt=document.createElement('div');nt.id='notch';nt.innerHTML='<i></i>'.repeat(2*NOTCH.length+1);$('#steer').appendChild(nt)}
 if(!on){if(nt._on){nt._on=0;nt.classList.remove('on');notch.off();mark(0,0)}return}
 if(!nt._on){nt._on=1;nt.classList.add('on')}
 const sens=T.on?inp.o.sens||1:0;
 if(sens!==nt._sens){
  nt._sens=sens;
  for(let j=0;j<nt.children.length;j++){
   const d=j-NOTCH.length;
   const axis=d?Math.sign(d)*NOTCH[Math.abs(d)-1]:0;
   nt.children[j].style.setProperty('--a',sens?thumbOffset(axis,sens):axis*1.35);
  }
 }
 if(T.on){
  const R=inp.steerR||52,x=T.x0,y=T.y0;
  if(nt._x!==x||nt._y!==y){
   nt._x=x;nt._y=y;nt.style.left=x+'px';nt.style.top=y+'px';
  }
  if(nt._r!==R){nt._r=R;nt.style.setProperty('--r',R+'px')}
  const offset=Math.round(T.st*R*4)*.25;
  if(nt._offset!==offset){nt._offset=offset;nt.style.setProperty('--thumb',offset+'px')}
 }
 const e=notch.step(a);if(!e)return;mark(e.n,e.side);buzz(e.ms);if(!canBuzz||!S.opt.vib)snd.ctx&&snd.play('detent',{v:.10+.17*e.v,r:1.55-.45*e.v})}
function mark(n,s){const L=nt.children,m=NOTCH.length;for(let i=0;i<L.length;i++){const k=i-m;L[i].className=n&&Math.sign(k)===s&&Math.abs(k)<=n?(Math.abs(k)===m?'hot end':'hot'):''}}
/** what the feet feel: the brake chatters when the tyres are about to lock, the gas hums when the wheels spin. A phone that cannot buzz shows it on the pedal */
let feetT=0;const feet=(p,dt)=>{const T=inp.touch,on=inp.kind==='touch'&&g.state==='race',lock=on&&T.brk>.90&&p.spd>6&&!(p.kd>.4),spin=on&&T.thr>.55&&(p.ws||0)>.22&&p.spd<24;const b=$('#pbrk'),t=$('#pthr');if(b&&b._a!==lock){b._a=lock;b.classList.toggle('abs',lock)}if(t&&t._a!==spin){t._a=spin;t.classList.toggle('abs',spin)}feetT-=dt;if((lock||spin)&&feetT<=0){feetT=lock?.10:.13;buzz(lock?9:6)}};
const buzz=v=>{if(S.opt.vib&&navigator.vibrate&&inp.kind==='touch')try{navigator.vibrate(v);}catch(e){}};
// the comic cuts ride on the music: seconds to the next beat, half-beat length
g.music=()=>song.title()
g.clock=()=>{if(song.station==='auto')return song.score.clock();if(!song.on||!song.cur||!Number.isFinite(song.cur.st)||!snd.ctx)return null;const h=song.station==="apex"?60/160/2:song.m.bar/8,B=h*2;const x=(snd.ctx.currentTime+.02-song.cur.st)%B;return{t:B-((x+B)%B),h};};
Object.assign(ui.cb,{sfx:k=>sfx[k]&&sfx[k](),
 home(){/* 隧道外面正在鋪路：等它鋪完 */if(g.pass.busy){g.pass.settled().then(()=>ui.cb.home());return;}save();if(g.duel){g.duel.stage==='done'&&(g.duel.stage='room');g.duel.set({at:'pick',ready:false});}g.title();night.back();},duel(){ui.from='';sel.open('road');g.v.rest(Object.keys(CARS));/* the bodies of the other cars, while you look at the roads */},garage(){song.leave();if(g.duel){g.duel.stage==='done'&&(g.duel.stage='room');g.duel.set({at:'tune',ready:false});ui.from='duel';}if(g.state!=='garage')g.setup(S.tod);g.garage();ui.show('garage');shop.open();},gardone(){save();if(g.duel){ui.from='';pal.mine('pick');g.title();sel.open('rival');}else if(ui.from==='duel'){ui.from='';g.title();sel.open('car');}else ui.cb.home();},how(){ui.show('how');},set(){ui.settings();ui.show('set');},pset(){ui.settings();ui.show('set');ui.fromP=true;},setdone(){save();if(ui.fromP){ui.fromP=false;ui.show('pause');ui.logbook.resize();}else ui.cb.home();},
 change(k,key){save();if(k==='mode'||k==='rubber'||k==='cam'){pal.mine();return;}const st=g.state;g.setup(k==='tod'?S.tod:null);if(k==='tod')g.v.rig.first=true;g.state=st;g.stT=99;pal.mine();snd.bank(0,S.car);snd.bank(1,g.rv);if(k==='tod')shop.relight();},
 /** another road: draw the curtain, fetch it, open on the same sheet */
 async road(id){if(busy_)return;busy_=1;running=false;ui.prog(0,TRACKS[id].n+'，路上');ui.l.classList.add('on');try{await g.road(id,p=>ui.prog(p));layout();shop.relight();for(let i=0;i<2;i++)tick(.016);save();}catch(e){console.error(e);ui.prog(0,'路不通：'+(e.message||e)+'。重新整理再試一次');busy_=0;return;}ui.l.classList.remove('on');busy_=0;last=performance.now();if(!running){running=true;}return true;},
 opt(k){const O=S.opt;if(k==='fps'){
   framesLog?.tag?.remove();
   ui.frameMode=O.fps;
   if(paused&&O.fps!==2&&ui.logbook.history)ui.notebook(box,ui.logbook.info);
   framesLog=frameLog(app,qs,O.fps);
   if(qs.has('dev'))window.FRAMES=framesLog;
  }else if(k==='vmus'){if(snd.ctx)snd.level('music',O.vmus);ui.musicLabel()}else if(k==='vcar')snd.ctx&&snd.level('car',O.vcar);else if(k==='station'){
   const id=O.station
   if(id===song.station)return
   if(mus_!==null){mus_=null;snd.level('music',O.vmus)}
   song.load(id).then(()=>song.prep(id)).then(()=>{
    if(song.station===id&&(g.state==='race'||g.state==='grid'))return song.play({from:'riff'})
   }).catch(()=>{})
   ui.musicLabel()
  }else if(k==='steer'){inp.o.steer=O.steer;$('#steer').classList.toggle('btn',O.steer==='btn');if(O.steer==='tilt')inp.askTilt().then(ok=>{if(!ok){O.steer='slide';inp.o.steer='slide';ui.settings();}});}else if(k==='drive'){inp.free();inp.o.drive=O.drive;}else if(k==='sens')inp.o.sens=O.sens;else if(k==='mb')g.o.mb=O.mb;else if(k==='comic')g.v.panels.on=O.comic;else if(k==='rubber'){S.rubber=O.rubber;if(g.race)g.race.o.rubber=O.rubber;}else if(k==='qual'&&O.qual!=='auto'&&g.v.setQuality)g.v.setQuality(O.qual);save();},
 sky(){pause(false);night.rise();},
 start(walk=false){pal.vs=null;save();unlock();S.seen++;
  let figure=null;
  const model=walk===true&&Promise.resolve(loadActor(S.car,true)).then(a=>{figure=a;});
  const w=[g.v.fit(),snd.pend(),model].filter(Boolean);if(!w.length)return g.intro();const f=Promise.race([Promise.all(w),new Promise(r=>setTimeout(r,8000))]);let ok=0;f.then(()=>{ok=1;ui.l.classList.remove('on');if(figure)g.boarding(figure);else g.intro();});setTimeout(()=>{if(!ok){ui.prog(.5,CARS[S.car].name.split(' ')[0]+'，整理車內');ui.l.classList.add('on');}},280);},skip(){if(g.state==='intro'){g.si=99;g.sT=99;}},
 vent(){if((g.state==='race'||g.state==='grid')&&!g.race.net){toggleWindow(g.race.p);if(paused)pause(false);}},
 resume(){pause(false);},retry(){pause(false);if(g.ro){g.race.respawn(0);return;}if(g.dr)g.retry();else if(g.hu)hunt.go(hunt.K);else begin();},quit(){pause(false);if(g.ro){ui.cb.sky();return;}if(g.dr){ui.cb.dquit();return;}if(g.hu){ui.cb.hquit();return;}song.leave();if(g.race.net||g.duel)pal.hang();ui.cb.home();},
 call:(h,c)=>pal.call(h,c),hang:()=>pal.hang(),share:()=>pal.share(),yes:v=>pal.set(v),laid:()=>pal.laid(),mine:()=>pal.mine(),
 again(){if(g.duel){pal.set(!g.duel.me.ready);return;}if(pal.gone){pal.gone=0;song.leave();g.title();sel.open('rival');return;}pal.vs=null;song.leave();begin();},watch(){if(g.book)book.close();g.replay();},book(){openBook();},rexit(){g.v.fx.clear();g.src=g.race.cars;g.ts=1;g.result();},rfocus(b){autoSeat=false;g.rf=g.rf?0:1;g.dir.sh=null;b.textContent=g.rf?'看自己':'看對手';},rcam(b){autoSeat=false;g.rin=!g.rin;b.textContent=g.rin?'車外':'車內';g.v.cut=true;},rslow(b){g.ts=g.ts<.9?1:.3;b.textContent=g.ts<.9?'正常速度':'慢動作';}});
ui.cb.save=save;
/* the race as a comic (comic.js): its own page, its own time */
const book=new Comic(g,ui.leaf,{page:(n,of,P)=>ui.page(n,of,P),turn:()=>snd.whoosh&&snd.whoosh(.05,.28),end:()=>ui.s.comic.classList.add('fin')});
async function openBook(){if(!g.rec.n||busy_)return;busy_=1;const F=document.fonts;if(F&&F.load)await Promise.race([Promise.all(['40px Brush','40px Dela','40px Num','40px Kai','800 40px Got'].map(f=>F.load(f,'山轟0')).concat(book.fetch())).catch(()=>{}),new Promise(r=>setTimeout(r,2500))]);busy_=0;if(g.state!=='result')return;const T=TRACKS[S.track],h=ui.tn(S.tod)[0]+(S.rain?T.tod&&T.tod[S.tod]&&T.tod[S.tod].snow?' 下雪':' 下雨':'');const no=S.ep||1,L=(Array.isArray(S.books)?S.books:[]).filter(x=>x[0]!==no);const B=book.open({no,show:AR.show,when:h,friend:!!g.pal||!!pal.vs,old:L.map(x=>x[1])});S.books=[[no,B.title],...L].slice(0,4);save();}
Object.assign(ui.cb,{btap(){book.tap();},bnext(){book.auto=true;if(!book.turn(1))ui.s.comic.classList.add('fin');},bprev(){book.auto=false;const n=book.n-1;if(n>=0){snd.whoosh&&snd.whoosh(.05,.28);book.go(n,true);}},bfilm(){song.leave();ui.cb.watch();},bexit(){book.close();song.leave();ui.cb.rexit();},
 async bkeep(b){const c=await book.print(),name=`一山二虎_第${book.book.no}話_${book.n+1}.png`,t=b.textContent;c.toBlob(async f=>{if(!f)return;const F=new File([f],name,{type:'image/png'});try{if(coarse&&navigator.canShare&&navigator.canShare({files:[F]})){await navigator.share({files:[F],title:'一山二虎'});return;}}catch(e){if(e&&e.name==='AbortError')return;}try{const u=URL.createObjectURL(f),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),9e3);b.textContent='存好了';setTimeout(()=>b.textContent=t,1600);}catch(e){}},'image/png');}});
/* 追緝：一件案子（cases.js），無線電、警笛、撞停之後的事 */
/** how far the window on one's own side is open */
const pane=()=>{const a=g.race&&g.race.p;return a?a.glassOpen??a.response?.vent??0:0;};
/** the place itself: water, stalls, the temple, birds that go up, people one passes at a walk */
let chat=0;const listen=(dt,paused)=>{const V=g.v,A=V.airL,on=!!A&&g.state==='race'&&!paused;ear.open(A?A[0]:null);const a=g.race&&g.race.p,o={inside:g.cam.inside,pane:pane(),mute:!on,tod:(V.kit&&V.kit.hear||{})[g.S.tod]||g.S.tod,wet:!!V.wet,calm:g.now&&g.now.g>.45?1:0,tun:0};ear.frame(dt,g.cam,a,o);rails.frame(dt,V.railway,g.cam.inside,!on);jets.frame(V.planes,g.cam.inside,!on);if(!on)return;if(V.air)for(const e of V.air.ev)ear.event(e,g.cam,o);const F=V.folk;if(F&&F.jumped){ear.event({t:'jump',...F.jumped},g.cam,o);F.jumped=null;}
 if((chat-=dt)<0){chat=.5;if(F&&F.beside&&a&&a.spd<4.5){const p=F.beside(g.cam.p,7);if(p)ear.event({t:'chat',...p},g.cam,o);}}};
const siren=new Siren(snd),rails=new RailSound(snd),jets=new JetSound(snd),road=new StreetSound(snd),ear=new Earshot(snd),hud=new HuntUI(ui,g,{tick:n=>siren.beat(n),squelch:n=>siren.squelch(n)});
const hunt={K:null,said:{},fails:0,
 /** 直接開追。K：哪一件 */
 go(K){hunt.K=K;hunt.said={};new Image().src='tex/cast/lamp.webp';save();unlock();S.seen++;ui.show();const w=[g.v.body(K.car),g.v.fit(),snd.load([K.car]).catch(()=>{}),snd.pend()].filter(Boolean);const run=()=>{ui.l.classList.remove('on');K.hunt.help=hunt.fails;g.chase(K);};if(!w.length)return run();let ok=0;const cover=setTimeout(()=>{if(!ok){ui.prog(.6,'發動，出去追');ui.l.classList.add('on');}},260);return Promise.race([Promise.all(w).catch(()=>{}),new Promise(r=>setTimeout(r,9000))]).then(()=>{ok=1;clearTimeout(cover);run();});},
 line(k){const L=hunt.K&&hunt.K.say&&hunt.K.say[k];if(!L)return;const t=Array.isArray(L)?pick(L):L;ui.say(t,1500+t.length*90);},
 radio(k){const L=hunt.K&&hunt.K.radio&&hunt.K.radio[k];if(!L||hunt.said[k])return;hunt.said[k]=1;for(const t of Array.isArray(L)?L:[L])Array.isArray(t)?hud.radio(WHO[t[0]],t[1]):hud.radio(WHO.xiu,t);},
 ev(e){const H=g.race.hunt;hud.ev(e);if(e.k==='spot'){hunt.radio(e.kind);snd.hiss(.5,.08);snd.play('thud',{v:.4,r:1.2});return;}if(e.k==='seen'){hud.flash('lamp');sfx.stamp();siren.ram(1.2);buzz([30,30,60]);hunt.radio('seen');hunt.line('seen');if(snd.ctx)song.jump('sabi');}
  else if(e.k==='ram'){if(e.wall)return;siren.ram(e.v);buzz(cl(e.v*12,14,110)|0);if(e.v>4.6)ui.pop(pick(['撞！','吃我這下！','轟！']),'big hot');if(!hunt.said.first&&e.d>0){hunt.said.first=1;hunt.radio('ram');}else if(Math.random()<.4)hunt.line('ram');if(H&&H.hp<.36)hunt.radio('low');}
  else if(e.k==='toss'){hunt.line('toss');hunt.radio('toss');for(let i=0;i<3;i++)setTimeout(()=>siren.roll(18),160*i);}
  else if(e.k==='bump'){if(e.what!=='rock'){siren.ram(2+e.v*.12);buzz(60);ui.pop('撞到桶子！','bad');}else if((hunt.r_=(hunt.r_||0)+1)<3)ui.pop('撞到石頭！','bad');}
  else if(e.k==='miss'){ui.pop('閃過！','hot');snd.whoosh&&snd.whoosh(.13,.32,e.side);}
  else if(e.k==='dash'){siren.dash();buzz([20,20,40]);}
  else if(e.k==='trap'){hunt.n_=hunt.r_=0;siren.air(.9,1.5);sfx.stamp();buzz([40,30,40,30,90]);ui.pop('被夾住了！','bad');hunt.radio('trap');hunt.line('trap');setTimeout(()=>hunt.K&&hunt.radio('edge'),5200);if(snd.ctx)song.jump('sabi');}
  else if(e.k==='horn'){siren.air(.85,1);buzz([20,20,20]);hunt.radio('horn');}
  else if(e.k==='dodge')ui.pop('他撲空了！','hot');
  else if(e.k==='brake'){siren.hiss();if((hunt.n_=(hunt.n_||0)+1)<4)ui.pop('他踩煞車！','bad');}
  else if(e.k==='dump'){siren.lift();hunt.radio('dump');hunt.line('dump');for(let i=0;i<9;i++)setTimeout(()=>siren.roll(16),900+190*i);}
  else if(e.k==='open'){hunt.radio('bend');buzz(18);snd.play('tick',{v:.30,r:1.5});}
  else if(e.k==='pin'){siren.scrape(.7);ui.pop('貼庫！','bad');hunt.line('pin');buzz([60,20,60]);}
  else if(e.k==='harm'){if(e.how==='ram'){siren.ram(4+e.v*.6);buzz([70,30,110]);ui.pop(pick(['砰！','後面！']),'bad');}else if(e.how==='tail'){siren.ram(2+e.v*.5);buzz(60);}else if(e.how==='rock'){snd.play('stone',{v:.7,r:.8});buzz(40);}else if(e.how==='pin'){siren.scrape(.3);buzz(30);}if(H&&H.hp<.36)hunt.radio('low');}
  else if(e.k==='past'){sfx.stamp();buzz([20,30,60]);ui.pop('鑽出去了！','big hot');setTimeout(()=>hunt.K&&hunt.radio('past'),900);if(snd.ctx)song.jump('sabi');}
  else if(e.k==='fade'){siren.hiss();hunt.radio('fade');}
  else if(e.k==='scream'){hunt.radio('scream');siren.air(1.6,1.1);}
  else if(e.k==='crack'){siren.ram(9);siren.scrape(1.5);for(let i=0;i<8;i++)setTimeout(()=>snd.play('stone',{v:.5,r:.5+.5*Math.random()}),90*i+200);}
  else if(e.k==='last'){ui.pop('最後一下！','big hot');siren.ram(1.4);buzz([30,40,30,40,30]);hunt.radio('last');}
  else if(e.k==='lean')hunt.line('lean');
  else if(e.k==='clang'){siren.clang(e.v);buzz([20,30,20]);ui.pop('鏗！撞到鐵架','bad');hunt.radio('clang');if(Math.random()<.6)hunt.line('clang');}
  else if(e.k==='slam'){siren.ram(3+e.v);buzz([50,30,90]);ui.pop(pick(['撞牆！','轟！','再來！']),'big hot');hunt.line('slam');hunt.radio('slam');}
  else if(e.k==='own'){ui.pop('他自己撞牆！','big hot');hunt.line('own');}
  else if(e.k==='fall'){siren.ram(9);siren.scrape(1.7);buzz([90,40,160]);}
  else if(e.k==='bust'){siren.ram(9);buzz([60,40,120]);song.jump('end');ui.show();}
  else if(e.k==='held')hunt.held();
  else if(e.k==='lost')hunt.lost(e.why);},
 held(){hunt.fails=0;if(hunt.K.after)hunt.K.after();},
 lost(why){hunt.fails++;song.leave();ui.show('lost');const L=ui.s.lost;L.querySelector('h2').textContent=why==='wreck'||why==='edge'?'被擠下來了':'讓他跑了';L.querySelector('p').textContent=why==='road'?'他開出山路，混進車流裡了。':why==='wreck'?'車子撐不住，停在路邊。\n他們把杯子拿走了。':why==='edge'?'再往前就沒有路了。\n你停在斷掉的地方，前輪差一公尺。':'追太久，油跟人都撐不住。';const nip=hunt.K.hunt.kind==='rail';L.querySelector('[data-a=hagain]').textContent=nip?'再闖一次':'再追一次';L.querySelector('[data-a=hquit]').textContent=nip?'先回去':'先不追了';L.querySelector('small').textContent=hunt.K.tip||'';L.querySelector('q').textContent=(nip?['彎還很多，等他擺出去。再一次。','喇叭一響就往前貼，他會撲空。','他比你長，你比他快。','先喝口水。車我幫你敲回來了。']:['他總要停下來加油。再去。','路就這麼一條，他跑不遠。','先喝口水。車我幫你熱著。','下一個彎，早一點放油門。'])[(hunt.fails-1)%4];}};
Object.assign(ui.cb,{hunt:K=>hunt.go(K),hagain(){hunt.go(hunt.K);},hquit(){hud.stop();siren.off();song.leave();hunt.K=null;hunt.fails=0;if(saga.on)saga.quit();else ui.cb.home();},saga(){song.leave();if(busy_)return;busy_=1;const c=setTimeout(()=>{ui.prog(.5,'下樓，開燈');ui.l.classList.add('on');},200);saga.open().catch(e=>{console.error(e);ui.cb.home();}).then(()=>{busy_=0;clearTimeout(c);ui.l.classList.remove('on');});}});
/* 故事模式：撞球桌、劇情，跟上面的追緝接在一起（saga.js） */
const saga=new Saga({g,ui,S,save,snd,siren,buzz,sfx:k=>sfx[k]&&sfx[k](),play:K=>hunt.go(K),home:()=>ui.cb.home(),road:id=>ui.cb.road(id)});SAGA_.s=saga;
/* 天上和路上（night.js）：台灣就是選單 */
const night=new Night({g,ui,S,save,snd,buzz,unlock:()=>unlock(),sfx:k=>sfx[k]&&sfx[k](),rot:()=>app.classList.contains('rot'),road:async id=>{busy_=1;running=false;try{await g.road(id);layout();shop.relight();save();return true;}catch(e){console.error(e);return false;}finally{busy_=0;last=performance.now();running=true;}},menu:k=>ui.cb[k]&&ui.cb[k](),hold:b=>{running=!b;last=performance.now();}});eve.night=night;night.show=eve;
ui.s.hud.append((()=>{const e=document.createElement('div');e.className='ru';e.innerHTML='<img alt=""><div><b></b><span></span></div><button data-a="sky"><i></i>地圖</button>';e.querySelector('button').addEventListener('click',()=>ui.cb.sky());return e;})());
/* one bend over and over (單練): in from the road book, out to the road book */
Object.assign(ui.cb,{drill(i){save();unlock();S.seen++;const w=[g.v.fit(),snd.pend()].filter(Boolean);const go=()=>{ui.l.classList.remove('on');g.drill(i);};if(!w.length)return go();ui.prog(.5,'把車開到彎前面');ui.l.classList.add('on');Promise.race([Promise.all(w),new Promise(r=>setTimeout(r,8000))]).then(go);},
 dprev(){g.dr&&g.turn(-1);},dnext(){g.dr&&g.turn(1);},dquit(){const D=g.dr;if(!D)return;song.leave();g.title();sel.open('road');sel.book.open(S.track,D.i);}});
inp.bindWalking($('#board .walkStick'));inp.bindStroll($('#foot .fl'),$('#foot .fr'));
/** 下車、上車：同一顆按鈕 */
const step_=()=>{
 const w=g.foot;
 if(!w){g.alight();return;}
 if(w.leaving||w.enter||w.mail?.playing){w.skip();return;}
 sfx.tick();
 if(w.auto){w.mail?.cancel();w.auto=false;return;}
 if(w.far>=30)g.offFoot(true);
 else w.use(inp.walking()[2]>.5);
};
$('#bout').addEventListener('click',e=>{e.stopPropagation();step_();});$('#foot .fin').addEventListener('click',step_);
/** 換衣服：車邊的衣桿（closet.js） */
const closet=new Closet({g,ui,S,save,snd,rot:()=>app.classList.contains('rot')});$('#foot .fwear').addEventListener('click',e=>{e.stopPropagation();if(!paused)closet.open()});
const mail=()=>{if(!paused&&g.state==='race'&&g.foot?.mail?.request())sfx.tick();};
$('#foot .fmail').addEventListener('click',e=>{e.stopPropagation();mail();});
addEventListener('keydown',e=>{if(e.code==='KeyB'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey)mail();});
$('#board .boardAct').addEventListener('click',()=>g.board?.use(inp.walking()[2]>.5));
$('#board .boardView').addEventListener('click',()=>g.board?.inspect());
$('#board .boardSkip').addEventListener('click',()=>g.board?.skip());
const sel=new Select($('#ui'),g,ui,ui.cb,{coarse,rot:()=>app.classList.contains('rot'),play:(k,o)=>snd.play(k,o),swish:()=>snd.whoosh&&snd.whoosh(.045,.26),gear:d=>{snd.play('detent',{v:.55,r:d>0?.94:1.05});setTimeout(()=>snd.play('gate',{v:.36,r:d>0?1:.92}),150);buzz(9);}});
// ---- the workshop: its page, its camera and its sounds (garage.js) ----
const shop=new Garage(g,ui,{sfx:k=>sfx[k]&&sfx[k](),snd,inp,buzz,change:(k,key)=>ui.cb.change(k,key),leave:()=>ui.cb.gardone()});
function begin(){g.setup();g.grid();}
// ---- a friend on another phone: the channel lives here, the pages only show it (radio.js), what is said on it is duel.js ----
const pal={gone:0,key:'',vs:null,
 me:()=>({car:S.car,look:S.look[S.car],tune:S.tune[S.car]||{},mode:S.mode,road:S.track}),
 call(host,code){pal.hang(1);unlock();pal.gone=0;pal.key='';const D=g.duel=new Duel({host,code,me:pal.me(),room:{road:S.track,tod:S.tod,rain:!!S.rain,wx:wxOf(S)}},{change:(k,...a)=>{if(g.duel===D)pal.news(k,D,...a);}});pal.stay();clearInterval(pal.tm);pal.tm=setInterval(()=>{if(g.duel===D&&['title','result'].includes(g.state))sel.air();},700);sel.air();},
 hang(quiet){const D=g.duel;if(!D)return;g.duel=null;clearInterval(pal.tm);D.close();if(g.race&&g.race.net)g.race.release(true);if(!quiet){sel.air();if(sel.on)g.setup();}pal.free();},
 /** keep the screen awake while somebody may be on his way in */
 stay(){try{navigator.wakeLock&&navigator.wakeLock.request('screen').then(w=>{if(g.duel)wake=w;else w.release();}).catch(()=>{});}catch(e){}},
 free(){wake&&wake.release&&wake.release().catch(()=>{});wake=null;},
 link:()=>(/^https?:$/.test(location.protocol)?location.origin+location.pathname:SITE)+'?room='+(g.duel?g.duel.code:''),
 async share(){const D=g.duel;if(!D||!D.code)return;const url=pal.link(),text=`來跑山！一山二虎，頻道 ${D.code}`;try{if(navigator.share){await navigator.share({title:'一山二虎',text,url});sel.hint('傳好了，留在這個畫面等朋友');return;}}catch(e){if(e&&e.name==='AbortError')return;}
  try{await navigator.clipboard.writeText(text+' '+url);sel.hint('連結複製好了，貼給朋友');}catch(e){sel.hint('把這個號碼告訴朋友：'+D.code);}},
 /** my car, my colours, my tuning, for the other side */
 mine(at){const D=g.duel;if(D){D.set({...pal.me(),...(at?{at}:{}),ready:false});sel.air();}},
 laid(){const D=g.duel;if(D&&D.host){D.setRoom({road:S.track,tod:S.tod,rain:!!S.rain,wx:wxOf(S)});pal.mine();}},
 set(v){const D=g.duel;if(!D)return;if(!D.both){sel.hint(D.live?'等朋友進來再出發':'斷線了，正在重新接');return;}D.ready(v);sel.air();pal.slip();},
 /** the result slip shows who wants another go */
 slip(){const D=g.duel;if(g.state==='result')ui.again(D?!D.both?'重新接線中':D.me.ready?'等朋友…':D.him.ready?'朋友要再戰！':'再戰':pal.gone?'找對手':'再戰');},
 async news(k,D,...a){
  if(k==='him'){g.v.body(D.him.car)?.catch(()=>{});snd.load([D.him.car]).catch(()=>{});if(g.state==='title'&&!g.sel)g.setup();}
  else if(k==='room')pal.follow(D);
  else if(k==='start')pal.start(D);
  else if(k==='late'){if(g.state==='result'&&g.race.winner===0)ui.late(D.late);else if(g.race&&!g.race.net&&g.race.winner===0)g.race.fin[1]=D.late;}
  else if(k==='bye'){const run=g.race&&g.race.net;g.duel=null;clearInterval(pal.tm);D.on=false;D.link.close();pal.gone=1;if(run)g.alone('bye');if(['race','grid','intro','finish','coast'].includes(g.state)){if(!run)ui.tip('朋友離開頻道了');}else{sel.on&&sel.hint('朋友離開頻道了');pal.free();}}
  else if(k==='up'&&g.state!=='race')snd.ctx&&snd.play('clink',{v:.16,r:1.3});
  sel.air();pal.slip();},
 /** the guest drives where the host wants to drive */
 async follow(D){const R=D.room;if(!R)return;const go=async()=>{while(g.duel===D&&D.room===R&&(busy_||!['title','garage','result','replay'].includes(g.state)))await new Promise(r=>setTimeout(r,200));if(g.duel!==D||D.room!==R)return;const same=S.track===R.road,wx=R.wx||(R.rain?'rain':'dry'),tod=S.tod!==R.tod||wxOf(S)!==wx;S.tod=R.tod;setWx(S,wx);D.set({at:'load'});if(!same){if(!await ui.cb.road(R.road))return;}else if(tod)ui.cb.change('tod');if(g.duel!==D||D.room!==R)return;sel.pick=S.track;save();pal.mine('pick');if(['result','replay'].includes(g.state)){song.leave();g.title();sel.open('rival');}else if(sel.on)sel.fill();sel.on&&sel.hint('朋友選了'+TRACKS[S.track].n);};
  await go();},
 /** both have said yes. The first time, and whenever road or cars have changed, the film; after that straight to the line */
 async start(D){const key=[D.room.road,D.room.tod,D.room.wx||D.room.rain,...[S.car,D.him.car].sort()].join(),film=key!==pal.key;pal.key=key;save();unlock();S.seen++;if(sel.on)sel.leave();song.leave();
  const need=[g.v.body(D.him.car),g.v.fit(),snd.load([D.him.car]).catch(()=>{}),snd.pend()].filter(Boolean);let ok=0;const cover=setTimeout(()=>{if(!ok){ui.prog(.6,'等朋友的車開上來');ui.l.classList.add('on');}},250);await Promise.race([Promise.all(need).catch(()=>{}),new Promise(r=>setTimeout(r,9000))]);ok=1;clearTimeout(cover);ui.l.classList.remove('on');
  if(g.duel!==D||D.stage!=='film')return;pal.vs={wins:D.wins,alone:false};pal.wait=0;if(film)g.intro();else begin();}};
let menu_=false;
function pause(p){// two phones: the race goes on for the other one, so the sheet lies over a car that rolls
 if(g.race&&g.race.net||menu_){if(p&&!(g.state==='race'||g.state==='grid'))return;menu_=p;ui.s.pause.classList.toggle('pal',p);ui.s.pause.querySelector('h2').textContent=p?'朋友還在跑':'暫停';if(p)ui.show('hud','pause');else if(g.state==='race'||g.state==='grid')ui.show('hud');return;}
 if(p===paused)return;if(p&&!(g.state==='race'||g.state==='grid'))return;paused=p;
 if(p)ui.s.pause.querySelector('[data-a=vent]').textContent=
  (windowRequested(g.race.p)?'關側窗':'開側窗')+(desk?'  G':'');
 ui.s.pause.classList.toggle('free',!!g.ro);ui.s.pause.querySelector('[data-a=retry]').textContent=g.ro?'車子擺正':'重來一次';ui.s.pause.querySelector('[data-a=quit]').textContent=g.ro?'看地圖':g.dr?'回路書':g.hu?'回桌邊':'回地圖';snd.pause(p);if(p){ui.show('hud','pause');ui.notebook(box,`第 ${VER} 版｜${MODEN[S.mode][0]}｜${CARS[S.car].name.split(' ')[0]}｜${{cockpit:'第一人稱',chase:'車後',far:'遠一點',hood:'引擎蓋'}[g.cam.mode]}｜${inp.kind==='key'?'鍵盤':inp.kind==='pad'?'手把':{slide:'滑動',btn:'左右鍵',tilt:'傾斜'}[S.opt.steer]}`,ui.frameMode===2&&!g.foot&&!g.board?framesLog:null);}else{ui.logbook.history=null;ui.logbook.showing=false;ui.show('hud');last=performance.now();}}
document.addEventListener('visibilitychange',()=>{framesLog?.reset();if(document.hidden){if((g.state==='race'||g.state==='grid')&&!g.race.net)pause(true);else snd.pause(true);}else if(!paused)snd.pause(false);});
function modeSetup(){const m=S.mode,M=MODES[m];const auto=S.auto??M.auto;inp.o.autoThr=M.autoThr;inp.o.full=m!=='expert';inp.o.drive=S.opt.drive;$('#steer').classList.toggle('btn',S.opt.steer==='btn');ui.s.hud.classList.remove('m-easy','m-normal','m-expert');ui.s.hud.classList.add('m-'+(M.autoThr?'easy':auto?'normal':'expert'));const t=$('#touch');t.classList.toggle('on',coarse||inp.kind==='touch');t.classList.toggle('at',M.autoThr);t.classList.toggle('auto',auto&&!M.autoThr);inp.o.sens=S.opt.sens;inp.o.steer=S.opt.steer;if(S.opt.steer==='tilt'){inp.tilt.z=inp.tilt.raw||0;}
 // where a small panel may sit without covering a control: between the steering thumb and the pedals
 const on=t.classList.contains('on');g.v.panels.room=on?[.245,M.autoThr?.822:.742]:[.03,.97];}
// Let the recorded driver finish the pre-start gesture before the
// trackside cameras take over. Either camera button cancels the cut.
let autoSeat=false
function replaySeat(i,inside){
 g.rf=i;g.rin=inside;g.dir.sh=null;g.v.cut=true
 $('#replay [data-a="rfocus"]').textContent=i?'看自己':'看對手'
 $('#replay [data-a="rcam"]').textContent=inside?'車外':'車內'
}
g.hooks={state(s,p){if(menu_&&s!=='race'&&s!=='grid'){menu_=false;ui.s.pause.classList.remove('pal');}
  if(mus_!==null&&s!=='race'){mus_=null;snd.level('music',S.opt.vmus)}
  // the key is out in the menus and when the film opens; it is in and turned everywhere else
  {const v=s==='title'||s==='garage'||s==='intro'||s==='board'||s==='saga'?0:1;snd.engine(0,v);snd.engine(1,v);}
  if(s!=='race'&&s!=='bust')hud.stop();if(!(s==='race'&&g.ro))ui.s.hud.classList.remove('roam');ui.s.hud.classList.remove('afoot');
  if(s==='grid'||s==='race'&&(g.dr||g.hu||g.ro)){
   box.clear();
   // A retry or a direct start can skip the intro that normally selects both motors.
   if(snd.want?.[0]!==S.car)snd.bank(0,S.car);
   if(g.rv&&snd.want?.[1]!==g.rv)snd.bank(1,g.rv);
  }
  if(night.air&&['board','intro','grid','race','result'].includes(s))night.leave();
  if(s==='board'){steps.prime();steps.primeAir();ui.show('board');song.leave();ui.walkHint(g.board,inp.kind==='touch'&&desk?'key':inp.kind);}
  else if(s==='intro'){ui.show('film');song.leave();snd.bank(0,S.car);snd.bank(1,g.rv);}
  else if(s==='race'&&g.hu){ui.s.hud.classList.remove('drill');ui.show('hud');ui.startHud(g.race.p,desk);modeSetup();hud.start(g.hu);tips=[];sinceSay=0;g.cam.mode=S.cam||'chase';g.v.panels.on=Math.min(0,S.opt.comic??2);/* 這時候畫面上已經有無線電、喊話、鈑金，狀聲詞先收起來 */if(snd.ctx)song.play({from:'riff',lead:.1}).catch(()=>{});hunt.radio('go');try{navigator.wakeLock&&navigator.wakeLock.request('screen').then(w=>wake=w).catch(()=>{});}catch(e){}}
  else if(s==='race'&&g.ro){const p=PEOPLE[night.at.i],e=ui.s.hud.querySelector('.ru');ui.s.hud.classList.remove('drill');ui.s.hud.classList.add('roam');ui.s.hud.classList.toggle('open',!!g.t.land);ui.show('hud');ui.startHud(g.race.p,desk);modeSetup();tips=[];sinceSay=0;g.v.panels.on=Math.min(1,S.opt.comic??2);e.style.setProperty('--c',p.c);e.querySelector('img').src='tex/cast/'+p.id+'_i.webp';e.querySelector('b').textContent=TRACKS[S.track].n;e.querySelector('span').textContent=p.n;if(snd.ctx)song.play({from:'intro',lead:1.2}).catch(()=>{});try{navigator.wakeLock&&navigator.wakeLock.request('screen').then(w=>wake=w).catch(()=>{});}catch(e){}}
  else if(s==='bust'||s==='lost'){}
  else if(s==='grid'||s==='race'&&g.dr){ui.s.hud.classList.toggle('drill',!!g.dr);ui.show('hud');ui.startHud(g.race.p,desk);modeSetup();{const kt=inp.kind==='key'||desk&&!coarse,all=(kt?KEYTIPS:TIPS)[S.mode],k=g.t.kit,own=k&&(kt?k.keytips:k.tips);tips=own?[all[0],...own[S.mode]]:all.slice();}if(S.seen>3||g.dr)tips=[];sinceSay=0;g.cam.mode=S.cam||'chase';g.v.panels.on=S.opt.comic??2;if(snd.ctx)song.play({from:g.dr?'sabi':'intro',lead:g.dr?.2:3.6}).catch(()=>{});try{navigator.wakeLock&&navigator.wakeLock.request('screen').then(w=>wake=w).catch(()=>{});}catch(e){}}
  else if(s==='finish'){ui.show();song.jump('end');buzz([30,60,90]);}
  else if(s==='result'){if(g.duel&&g.duel.stage!=='room')g.duel.stage='done';const R=g.race,won=R.winner===0;const k=S.track==='tiger'?S.mode:S.track+'.'+S.mode;let nb=false;if(R.fin[0]&&!R.gapWin&&(!S.best[k]||R.fin[0]<S.best[k])){S.best[k]=+R.fin[0].toFixed(3);nb=true;}if(won&&p!=='replay'&&!pal.vs)S.wins[R.o.level]++;if(p!=='replay')S.ep=(S.ep||0)+1;save();ui.result(R,S.best[k],pal.vs);ui.show('result');pal.slip();setTimeout(()=>sfx.stamp(),650);if(!g.duel)pal.free();}
  else if(s==='replay'&&g.book){ui.show('comic');song.play({from:'sabi'}).catch(()=>{});}
  else if(s==='replay'){ui.show('replay');song.play({from:'sabi'}).catch(()=>{});
   autoSeat=g.seatIntro!=null
   replaySeat(g.seatIntro??0,autoSeat)
  }},
 /** 自由開：開到盡頭、掉頭、落地 */
 edge(end){night.over(end);},/* 開進隧道、開出隧道：小地圖和路名跟著換 */joint(id){night.joint(id);ui.s.hud.classList.toggle('open',!!g.t.land);ui.mkMap();if(id)ui.s.hud.querySelector('.ru b').textContent=TRACKS[id].n;},wait(on,side){night.wait(on,g.v.bore&&g.v.bore[side]);},out(id){night.say(TRACKS[id]);},ahead(end){night.ahead(end);},about(up){night.at&&(night.at.up=!!up);if(!g.t.land){ui.tip('掉頭',1500);buzz(18);}},
 note(t){ui.tip(t,3600);},
 /** 主角自己換了開法 */
 mood(k,id){const e=ui.s.hud.querySelector('.ru');if(!e)return;e.classList.toggle('hot',k>0);e.querySelector('span').textContent=PEOPLE.find(p=>p.car===id)?.n+(k>0?'　認真了':'');if(k>0){buzz([18,30,34]);snd.play('gate',{v:.3,r:.8});}},dunk(k){if(!k){snd.play('splash',{v:1.5});snd.play('wave',{v:1.2});buzz([50,40,140]);}else ui.tip('掉進港裡，拖上來了',2200);},landed(){buzz(26);},
 count(n){ui.count(n);snd.blip(n?620:1240,n?.14:.42,.20,'triangle');if(n===3)say('start');if(!n){const q=g.race.launchQ;setTimeout(()=>ui.pop(['起跑慢了','起跑','起跑漂亮！'][q],q===2?'hot':q?'':'bad'),520);buzz(40);}},
 sfx(k){sfx[k]&&sfx[k]();},
 drill(D){ui.plate.clear();const G=g.t.kit.gates;ui.s.hud.querySelector('.dl span').textContent=`${G[D.i].n}　第 ${D.n} 趟`;},
 alone(why){if(pal.vs)pal.vs.alone=true;ui.tip(why==='bye'?'朋友離開了，電腦接手他的車':'朋友斷線了，電腦接手他的車',5200);},
 /** 自己下車走路：車熄火、按鈕換一組；上車再發動 */
 foot(name,p,shoe){const H=ui.s.hud;if(name==='eve'){/* 跟平常下車走路同一套：搖桿、轉頭、上車 */steps.prime();steps.primeAir();H.classList.add('afoot');ui.plate.clear();ui.s.foot.dataset.st='';}if(eve.knows(name)){eve.on(name,p,shoe);return;}if(p){g.hooks.boarding(name,p,shoe);return;}
  if(name==='go'||name==='stand'){steps.prime();steps.primeAir();}
  if(name==='go'){H.classList.add('afoot');ui.show('hud','foot');ui.s.foot.dataset.st='';ui.plate.clear();snd.engine(0,0);snd.play('detent',{v:.2,r:1.2});}
  else if(name==='stand'){H.classList.add('afoot');ui.show('hud','foot');ui.s.foot.dataset.st='';snd.engine(0,0);}
  else if(name==='out')buzz(14);
  else if(name==='mailBlocked')ui.tip('副駕旁邊空間不夠，換個地方停',2400);
  else if(name==='mailIn')ui.tip('報袋已放在副駕座',1600);
  else if(name==='mailOut')ui.tip('背好報袋了',1400);
  else if(name==='occupied')ui.tip('前面有人，等路空了再上車',2400);
  else if(name==='seated'){H.classList.remove('afoot');ui.show('hud');const t=snd.ignite(0,S.car);setTimeout(()=>{if(g.state==='race'&&!g.foot)snd.engine(0,1);},Math.max(200,(t||.7)*1000));}
 },
 boarding(name,p,shoe){
  const at=project(g.cam,p.x,p.y,p.z);
  if(name==='breath')return steps.breathe(shoe,at);
  if(name==='parcel')return steps.fabric('rise',at);
  const hit=(sample,v,r,d=0)=>snd.play(sample,{v,r,d,at});
  if(name==='latch'){hit('detent',.32,.94);hit('gate',.17,.85,.05);}
  if(shoe)steps.play(shoe,at);
  if(name==='seat'||name==='rise')steps.fabric(name,at);
  if(name==='seat')hit('thud',.033,.87,.036);
  if(name==='close'){hit('door',.46,1);buzz(12);}
 },
 street(L){for(const e of L){road.event(e,g.cam,g.cam.inside);if(e.t==='jump')ear.event(e,g.cam,{inside:g.cam.inside,pane:pane()});}},
 ign(i){return snd.ignite(i,i?g.rv:S.car);},
 ev(e){const st=g.state;const view=st==='race'||st==='grid'?g.cam.mode:st==='replay'&&g.rin?'cockpit':'cine';if(st!=='title')snd.event(e,g.src,g.cam,view);if(e.t==='hunt'){hunt.ev(e);return;}if(st!=='race')return;const R=g.race;
  // the bends that have to be conquered: written down, stamped on the plate, felt in the hand
  if(e.t==='gate'&&!e.w&&e.st==='out'){const up=note(S,S.track,e.g.i??e.i,e.q,e.sec,R.o.rain);save();ui.plate.done(e,up);if(e.q>1){sfx.stamp();if(e.q>2)setTimeout(()=>snd.play('clink',{v:.2,r:1.5}),120);buzz(e.q>2?[24,40,60]:34);}else snd.play('tok',{v:.16,r:e.q?1:.7});return;}
  if(e.t==='leap'&&!e.w&&e.air>.5){/* 右昌大怒神：飛了多遠，記下來 */const n=g.t.kit.leap?.find(q=>e.s>=q[0]&&e.s<q[1])?.[2],k=n||'一路',L=S.leap||(S.leap={}),old=L[k]||0,len=Math.round(e.len*10)/10;if(len>old){L[k]=len;save();}ui.tip(`${n||'飛起來了'}　騰空 ${e.air.toFixed(1)} 秒，飛了 ${len.toFixed(1)} 公尺`+(old?len>old?'　新紀錄！':`　最遠 ${old.toFixed(1)} 公尺`:''),4200);if(len>old&&old)sfx.stamp();buzz([36,30,60]);return;}
  if(e.t==='rogue'){/* 海先退下去，低低地響 */ui.tip('瘋狗浪來了！快靠內側',3400);buzz([30,60,30]);snd.play('wave',{v:.42,r:.45,pan:.6*e.sd});return;}
  if(e.t==='surf'&&!e.w&&e.v>.35){buzz(e.big?[70,30,50]:30);if(e.big)ui.pop('被浪掃到！','bad');}
  if(e.t==='gatevs'){ui.plate.versus(e);return;}
  if(!e.w){if(e.t==='shift'&&e.manual){if(e.dir>0&&e.q===2)ui.pop('完美換檔','hot');buzz(e.q===2?18:10);}else if(e.t==='wall'){buzz(cl(e.v*14,15,120)|0);if(e.v>3.4)ui.pop(pick(['撞上去了','貼太近！']),'bad');}else if(e.t==='gutin'&&g.v.panels.on<1)ui.pop('溝跑！','hot');}
  if(e.t==='kick'&&!e.w){buzz(e.sw?22:30);rum_=.12;}else if(e.t==='out'&&!e.w){if(e.g){buzz(26);snd.whoosh&&snd.whoosh(.24);}}else if(e.t==='hit'){buzz(e.kind?cl(e.v*11,25,130)|0:35);if(e.kind&&e.v>4.5&&performance.now()-hitAt>2600){hitAt=performance.now();ui.pop('撞到'+({taxi:'計程車',truck:'小發財',bus:'公車',garbage:'垃圾車',dumper:'砂石車',van:'廂型車'}[e.kind]||'人家的車')+'了','bad');}}else if(e.t==='drift'&&e.v>420)ui.pop('甩尾 '+e.v.toLocaleString('en-US'),'hot');
  else if(e.t==='lap'){if(!e.w){const b=e.best?'　最快':'';if(e.left===1)ui.pop('最後一圈','hot');ui.tip(`第 ${e.lap} 圈 ${fmt(e.time)}${b}`);if(e.left>0)climax(e.left===1?2:1);}}
  else if(e.t==='pass'){if(g.v.panels.on<1)ui.pop('超車！','big hot');say('passed');climax(1);}else if(e.t==='passed'){ui.pop('被超了','bad');say('pass');}
  else if(e.t==='crack'){say('crack');}else if(e.t==='slip'&&sinceSay>5&&Math.abs(R.gap)<60)say('slip');else if(e.t==='reset'&&!e.w)ui.tip('已經幫你拉回路上');}
};
let hitAt=-9e3,lastJump=-99;function climax(k){const R=g.race;if(!song.on||S.opt.station!=='koguchi')return;const n=song.cur&&song.cur.n;if(n==='sabi'||n==='sabi2')return;if(R.time-lastJump<18&&R.time>lastJump)return;lastJump=R.time;song.jump(R.p.s>(g.t.kit?.rise||2700)?'sabi2':'sabi');}
function say(k){if(g.pal||g.hu||g.ro)return;/* a friend says what he has to say himself *//* in a town nobody talks of rockfall and deer */const town=!!g.t.loop,L=RIVALS[S.level],w=town&&k==='start'?L.town:town&&k==='crack'?['人孔蓋，沒事。','斑馬線滑了一下。']:L[k],t=Array.isArray(w)?pick(w):w;ui.say(t);sinceSay=0;}
// ---- per-frame race presentation ----
let still_=0,mus_=null;/** 在街上音樂小聲一點，像車上開著的收音機；他認真起來就全開，漫畫格也才出來 */
function ease(p){
 const calm=g.ro?p.calm||0:0
 const trim=song.station==='auto'||song.station==='off'?0:calm
 const w=S.opt.vmus*(1-.42*trim)
 if(mus_===null?trim>0:!trim||Math.abs(w-mus_)>.008){
  mus_=trim?w:null
  if(snd.ctx)snd.level('music',w)
 }
 if(g.ro)g.v.panels.on=calm>.35?0:Math.min(1,S.opt.comic??2)
}
function present(dt){const R=g.race,p=R.p;ease(p);{const b=$('#bout'),on=g.canAlight&&(still_+=dt)>.45;if(!g.canAlight)still_=0;if(b.hidden===!!on)b.hidden=!on;if(g.foot)ui.footHint(g.foot,inp.kind==='touch'&&desk?'key':inp.kind);}ui.hud(R,dt,{grid:g.state==='grid',t:g.time});if(R.hunt)hud.frame(dt,R);sinceSay+=dt;
 closet.frame();
 if(g.foot)steps.follow(g.foot,g.cam);
 else if(steps.voice)steps.stopAir();
 {const D=R.net;if(D){if(g.state==='grid'&&!D.goAt){if(!pal.wait&&g.stT>.9){pal.wait=1;ui.tip('等朋友到起跑線',6e5);}}else if(pal.wait===1){pal.wait=2;ui.tip('');}if(g.state==='race'&&D.ghost.late>.7&&!(pal.weak>R.time)){pal.weak=R.time+9;ui.tip('朋友的訊號不穩');}}}
 if(g.state==='race'){if(tips.length&&(typeof tips[0][0]==='string'?p.s>+tips[0][0].slice(1):R.time>tips[0][0])){ui.tip(tips.shift()[1]);}/* a hint comes by the clock, or where the road asks for it ('s520') */if(!g.only&&!g.hu&&R.ai.press>.42&&sinceSay>11&&R.gap<0)say('press');if(!g.only&&!g.hu&&p.s>(g.t.kit?.climax||3930)&&p.s<(g.t.kit?.climax||3930)+60)climax(2);
  // a lamp on the brake pedal, never a foot on it: it lights when the bend ahead is coming too fast
  {const v=p.spd,on=(MODES[S.mode].cue||S.seen<=2)&&v>10&&!(p.kd>.3)&&v>R.t.at(R.vSafe,p.s+v*.85)*1.05;if(on!==need_){need_=on;$('#pbrk').classList.toggle('need',on);}}
  // rubber letting go and catching again, through the glass (phones that can)
  rum_-=dt;
  const resistance=steeringPulse(p,inp.st);
  if(rum_<=0&&resistance&&(p.pushWide>.35||p.hydro>.2)){rum_=.215-.005*resistance;buzz(resistance);}
  else if(rum_<=0&&p.kd>.4&&p.spd>8&&Math.abs(p.beta)>.24&&p.wallT<=0){rum_=.085;buzz(9);}
  if(inp.k.KeyV)g.lookBack=true;else g.lookBack=false;}
 // the slide lamp turns gold
 if(p.lamp>1&&lamp_<2){snd.play('clink',{v:.13,r:1.55});buzz(12);}lamp_=p.lamp;
 // the needle is in the window: a small ring and a pulse in the hand
 {const h=p.hs,w=!!(h&&h.go&&!h.auto&&h.tg&&Math.abs(p.rpm/h.tg-1)<.05);if(w&&!hot_){snd.play('clink',{v:.09,r:2.1});buzz(14);}hot_=w;}
 ui.tickSpeech(dt);
}
const box=new Box();
ui.frameMode=initialFps;
let framesLog=frameLog(app,qs,ui.frameMode);
window.G_BUSY=()=>!!g.duel||['board','grid','race','finish','coast','bust','lost'].includes(g.state);let last=0,odd=0,errs=0,hot_=false,need_=false,rum_=0,lamp_=0;const cvx={x:0,z:0,px:0,pz:0};
function frame(t){requestAnimationFrame(frame);if(!running)return;const ms=t-last;last=t;if(paused||document.hidden){if(framesLog?.car)framesLog.reset();if(!document.hidden&&g.v.empty)g.draw(.001);return;}if(sel.cover){if(framesLog?.car)framesLog.reset();inp.poll(.03,0);inp.take();return;}const st=g.state;const calm=st==='title'&&!sel.on&&!(night.air&&night.mode!=='home')||st==='garage'&&!shop.busy||st==='result';if(calm&&coarse){odd^=1;if(odd&&!g.v.empty)return void(last=t-ms);}
 // The race already substeps at 240 Hz. Dropping elapsed time after
 // 50 ms turned e.g. a 15 Hz wet race into 75% speed on a slow phone.
 const timed=st==='race'||st==='grid'||st==='replay';
 const dt=cl(ms/1000,.001,timed?.10:.05);try{tick(dt);}catch(e){if(errs++<3)console.error(e);}if(st==='race')box.push(dt,g.race.p,inp,ms,AR.show);
 if(framesLog){
  if(st==='race'&&g.state==='race'){
   recordTurn(framesLog,g,ms,inp);
  }else if(framesLog.car)framesLog.reset();
 }
 if(!calm&&st!=='garage'&&!g.book){const p=g.race.p;const Z=g.v.sized;if(g.v.adapt(ms,ms<34&&(p.kd>.2||p.brk>.05||p.wallT>0))){S.size={q:Q,k:+Z.next.toFixed(3)};save();}}}
function tick(dt){const st=g.state,a=g.src[0];
 const city=g.ro&&g.t?.kit
 inp.o.street=!!(city&&(city.city||city.open||city.town)&&st==='race'&&!g.foot)
 inp.poll(dt,a.spd||0);for(const c of inp.take())act(c);const I=g.I;I.st=inp.st;I.steeringHeld=inp.steeringHeld;I.thr=inp.thr;I.brk=inp.brk;I.hb=inp.hb;if(g.race&&g.race.p){feet(g.race.p,dt);feelWheel();}
 if(g.foot&&!paused){const l=inp.looking(dt);if(l[0]||l[1])g.foot.look(l[0],l[1]);g.foot.move(...inp.walking());}
 if(g.board){g.board.move(...inp.walking());ui.walkHint(g.board,inp.kind==='touch'&&desk?'key':inp.kind);}
 g.step(dt,I);
 const instruments=g.v.cabin?.live;
 if(instruments?.meter){
  const read=g.cam.mode==='cockpit'&&instruments.h?.id==='mikado'&&instruments.m.visible;
  instruments.meter.read(read?snd.master:null,dt);
 }
 if(autoSeat&&g.state==='replay'&&g.pl.t>=g.rec.start){autoSeat=false;replaySeat(0,false)}
 saga.frame(dt);if(g.state==='garage')shop.draw(dt);else if(saga.tab)saga.tb.draw(dt);else if(night.air)night.draw(dt);else g.draw(dt);snd.controls(g,I,dt);road.frame(g.tf&&g.state==='race'?g.tf.L:null,g.cam,g.cam.inside,paused);listen(dt,paused);eve.frame(dt);const s2=g.state,hall=s2==='garage'&&shop.on;if(s2==='grid'||s2==='race')present(dt);if(!(g.fest&&eve.playing))song.tick(g);if(ui.s.set.classList.contains('on'))ui.musicLabel();{const B=g.hv&&g.hv.beacon,a=g.src[0],on=!!(g.hu&&B&&B.on&&['race','bust','lost'].includes(g.state)&&!hunt.hush);if(on||siren.g){const c=g.cam.p;siren.frame(on,g.state==='race'&&g.cam.mode==='cockpit',Math.hypot(a.x-c.x,a.y-c.y,a.z-c.z),paused);}}{/* the lorry on your tail */const H=g.hu&&g.race.hunt,q=H&&H.q;if(q||siren.R_){const L=q&&(q.out?H.A:H.B),on=q&&L&&!L.gone&&!L.off&&g.state==='race'&&H.phase==='fight'&&!paused,d=on?g.race.p.s-2.2-L.nose:99;siren.lorry(on?cl(1-Math.max(0,d)/30,0,1)*(q.out||d>-9?1:.4):0,on?L.v:0,on&&(q.push>0||q.out&&d<4));}}{const H=g.v.panels&&g.v.panels.heel;snd.focus(H&&H.ph<3&&(H.hold||H.rep)&&(s2==='race'||s2==='replay'));}const c=hall?shop.cam:g.cam;cvx.x=(c.p.x-cvx.px)/dt;cvx.z=(c.p.z-cvx.pz)/dt;cvx.px=c.p.x;cvx.pz=c.p.z;const far=Math.hypot(cvx.x,cvx.z)>120;const drv=s2==='race'||s2==='grid';const cab=s2==='intro'&&g.shots&&g.shots[g.si]&&g.shots[g.si].cab;snd.frame(hall?[shop.ear||g.src[0],null]:s2==='title'||s2==='garage'?[g.src[0],null]:g.src,c,drv?c.mode:cab||g.rin&&s2==='replay'?'cockpit':'cine',dt,{focus:s2==='replay'&&g.rin?g.rf||0:0,near:s2==='intro'&&!cab?g.si===0?[.95,.5]:[.45,.45]:null,cvx:far?0:cvx.x,cvz:far?0:cvx.z,mute:s2==='result'||saga.tab||!!g.book&&!g.book.loud(),by:drv?passing(g.src[0]):null,tod:S.tod,tun:g.t.kit&&g.t.kit.tun,place:g.t.kit&&g.t.kit.amb,hush:g.v.belt.murk,wet:g.damp,storm:g.v.storm&&g.v.storm.g.visible?g.v.storm:null,gale:g.v.storm&&g.v.storm.g.visible?g.v.storm.gusty*(1-.62*(g.v.post.U.underRoof||0)):0,sk:!!(g.t&&g.t.pa),ear:g.v.gorge?g.v.gorge.ear:g.v.bends?g.v.bends.ear:null,bends:g.v.bends||null,ride:!['title','garage','result','load'].includes(s2),train:g.v.train&&!['title','garage','result','load'].includes(s2)?g.v.train:null,horn:g.v.train?g.v.train.horn():null,hall:hall?.40:null,air:hall?.07:saga.tab?.05:s2==='title'||s2==='garage'?.30:s2==='intro'?.13:s2==='result'?.12:Math.max(.065+.055*cl(1-(g.src[0].spd||0)/28,0,1),.62*(g.v.bends?g.v.bends.gusty:0))});}
// how close the roadside is on either hand and how far apart its posts, trunks or joints stand: the ear reads speed from it
const BY={n:[0,0],p:[4,4]},GAPS={rail:2,pipe:2.5,bridge:2.4,tunnel:9,wall:5,rock:3.4,block:3,bank:4.2,curb:4,house:3.6};
function passing(c){const t=g.t;if(!t||!c||!(c.spd>8))return null;for(let q=0;q<2;q++){const R=q===1,ty=t.typeAt(c.s,R),d=t.lim(c.s,R)-(R?c.d:-c.d)-c.sp.W/2;BY.n[q]=Math.exp(-Math.max(0,d)/1.7)*(ty==='tunnel'?1.15:ty==='bank'||ty==='curb'?.75:1);BY.p[q]=GAPS[ty]||4;}return BY;}
function act(a){const st=g.state;
 if(st==='board'){
  if(a==='ok'||a==='up'||a==='nos')g.board.use(inp.walking()[2]>.5);
  if(a==='cam')g.board.inspect();
  if(a==='pause')g.board.skip();
  return;
 }
 if(a==='foot'){if(st==='race'&&g.ro){step_();return;}a='nos';}
 if(g.foot&&['cam','up','down','heel1','heel0','reset','nos','vent','ok'].includes(a)){
  if(a==='ok'||a==='up')step_();
  else if(a==='nos'&&inp.kind==='pad')mail();
  return;
 }
 if(a==='vent'){ui.cb.vent();return;}
 if(st==='garage'){if(a==='pause')shop.esc();return;}if(st==='intro'&&(a==='ok'||a==='pause')){ui.cb.skip();return;}if(a==='pause'){pause(!(paused||menu_));return;}if(a==='cam'&&(st==='race'||st==='grid')){const M=['cockpit','chase','far','hood'];g.cam.mode=S.cam=M[(M.indexOf(g.cam.mode)+1)%4];g.cam.reset();g.v.cut=true;save();return;}if(st==='race'){if(a==='up')g.race.p.shift(1,true);else if(a==='down')g.race.p.shift(-1,true);else if(a==='heel1')g.race.p.heel(true);else if(a==='heel0')g.race.p.heel(false);else if(a==='reset')g.race.respawn(0);else if(a==='nos'&&g.race.hunt)g.race.hunt.dash();}if(st==='result'&&a==='ok')ui.cb.again();}
// A paused race stops polling Input. Handle its shortcuts before they
// enter that queue, or the next frame immediately reverses the command.
addEventListener('keydown',e=>{
 if(!paused||!['Escape','KeyP','KeyG'].includes(e.code))return;
 e.preventDefault();e.stopImmediatePropagation();
 if(e.repeat)return;
 if(e.code==='KeyG')ui.cb.vent();
 else pause(false);
},true);
// a phone laid aside: the channel is given up when the page goes for good
addEventListener('pagehide',()=>{if(g.duel)g.duel.say({k:'bye'});});
// the phone can take the picture away (memory, another app): say so and start again on a tap
$('#c').addEventListener('webglcontextlost',e=>{e.preventDefault();running=false;try{snd.pause(true);save();}catch(_){}ui.prog(1,'手機把畫面收走了，點一下重新開');ui.l.querySelector('.pc').textContent='';ui.l.classList.add('on');ui.l.onclick=()=>location.reload();});
const T=id=>document.getElementById(id);inp.bindSteer(T('steer'));inp.bindPedals(T('pbrk'),T('pthr'));inp.bindHold(T('hbr'),'hb');inp.bindTap(T('sup'),'up');inp.bindPress(T('sdn'),'heel1','heel0');inp.bindTap(T('nos'),'nos');inp.bindTap(T('bvent'),'vent');inp.bindTap(T('bcam'),'cam');inp.bindTap(T('bpause'),'pause');
const LN=[TRACKS[S.track]?.ln||'先別發動，老街的人還在睡','機油壓力正常，水溫還低','確認對向沒有來車','胎壓冷胎 1.9，剛好','落葉有點多，內側小心'];
(async()=>{layout();/* 上次在哪裡，打開就先鋪哪裡；第一次是台北 */S.track=S.night&&TRACKS[S.night.k]?S.night.k:'tp';if(!TRACKS[S.track].tod[S.tod])S.tod='day';try{let k=0;await g.load(p=>{ui.prog(p,LN[Math.min(4,(p*5.2)|0)]);});layout();await snd.load([S.car,S.rival]);song.load(S.opt.station).catch(()=>{});g.title();await night.load();night.home();for(let i=0;i<2;i++)tick(.016);ui.l.classList.remove('on');running=true;last=performance.now();requestAnimationFrame(frame);window.READY=1;
 // a friend's link: straight to the cars, the line is dialled meanwhile
 const rm=qs.get('room');if(/^\d{4}$/.test(rm||'')&&!shut()){sel.open('car');sel.pal=true;pal.call(false,rm);}}catch(e){
  console.error(e);
  if(!window.READY)document.getElementById('startup')?.dispatchEvent(new Event('assets-failed'));
  ui.prog(0,'發不動：'+(e.message||e)+'。重新整理再試一次');
 }})();
Object.assign(window,qs.has('dev')?{G:g,UI_:ui,SEL:sel,SND:snd,SONG:song,INP:inp,TICK:tick,STOP:()=>{running=false;},GO:()=>{running=true;last=performance.now();},S_:S,PAUSE:pause,BOX:box,FRAMES:framesLog,PAL:pal,SHOP:shop,HUNT:hunt,HUD:hud,SIREN:siren,SAGA:saga,NIGHT:night}:{});
