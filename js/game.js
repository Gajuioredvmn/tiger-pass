import {roofAt} from './arcade.js'
import {sundial,daylight} from './daylight.js'
import {circuit} from './loop.js';import {doorOccupied} from './foot-traffic.js'
import {cameraLane,roadRecovery} from './recovery.js'
import {doorCamera} from './door-camera.js'
import {Traffic} from './traffic.js';import {Errands} from './errands.js';import {Mood,streetly} from './mood.js';import {StreetSense} from './street-sense.js';import {Boarding} from './boarding.js';import {OnFoot,placeOf} from './onfoot.js';import {Evening,PLACE,yearOf} from './newyear.js';import {Fest} from './fest.js';import {Lots,LOTS} from './lots.js';import {loadActor} from './driver-model.js';
import {driversStep} from './driver-response.js';
import {steeringAngle} from './steering.js';
import {LIGHT_EXHALE,FADE,exchangeAtLips,emptyGrip,parkedLight,slowCruise} from './smoke.js';
import {BETEL,handoff,routine,reservedForWindow,lightingBusy} from './routine.js';
import {driverCues} from './foley.js';
import {seatMotion,passResponse} from './posture.js';
import {loadGrips,DRAW,pickupLean} from "./cabin.js";
import {actor,mood,RivalCut} from './rival-cut.js';
import {shower,waterLevel,Splash,crosswind} from './weather.js';
import {Climate,wxOf} from './climate.js';
import {lie,hand,depth} from './open.js';
import {Windshield,tyreWake,tunnelCover,boreAt} from './fx.js';
// Game flow: title -> garage -> intro film -> battle -> finish -> result -> replay
import {Passage,joined} from './passage.js';import {View,poseOf} from './view.js';import {Race,MODES,DT} from './race.js';import {Line,LEVELS} from './ai.js';import {Cams,cabinLens,seated,roadSpan,Director,SHOTS,trackside,local,lerp3,FP,SEAT,EYE} from './cam.js';import {CARS,PAINTS,WHEELS,TUNE,TUNE_DEF,buildSpec,stats,AR} from './cars.js';import {Car,wrap} from './sim.js';import {Recorder,Player} from './replay.js';import {HuntView} from './huntview.js';import {TRACKS} from './tracks.js';import {Trial} from './gates.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);};const ease=t=>t*t*(3-2*t);
export const DEF={car:'tsubame',rival:'kitsune',level:0,mode:'normal',rain:false,wx:'auto',tod:'dusk',track:'tiger',cam:'chase',tune:{},look:{tsubame:{paint:0,livery:1,wheel:0,rim:0},kitsune:{paint:2,livery:0,wheel:2,rim:0},okami:{paint:5,livery:0,wheel:1,rim:2},shihu:{paint:3,livery:0,wheel:4,rim:3},mikado:{paint:8,livery:0,wheel:2,rim:0},rusa:{paint:9,livery:0,wheel:3,rim:2}},rubber:1,best:{},wins:[0,0,0,0,0,0],seen:0};
const RLOOK={tsubame:{paint:3,livery:3,wheel:1,rim:1},kitsune:{paint:5,livery:0,wheel:0,rim:2},okami:{paint:1,livery:2,wheel:2,rim:2},shihu:{paint:2,livery:3,wheel:0,rim:3},mikado:{paint:7,livery:2,wheel:1,rim:0},rusa:{paint:6,livery:3,wheel:3,rim:2}};
/** how hard the car jolts when it runs onto another kind of ground (surface.js: k) */
const JOLT={3:.22,4:.17,5:.34,6:.17,7:.10,9:.12,10:.26,12:.20,13:.13,15:.11,17:.13,21:.12};
// Road gestures run on the simulation clock, even with the chase camera.
// A negative time is the cup pass. Only a completed pass unlocks a bite.
export function roadHands(c,now,dt,dry=true){
 const id=c.sp.id;
 if(id==='rusa')c.chewTime=c.chewTime>0&&c.chewTime<7.5?c.chewTime+dt:0;
 if(id==='okami'&&c.relight){
  routine(c,now,dt);
  parkedLight(c,now,dt);
  return;
 }
 routine(c,now,dt);
 if(id!=='okami'&&id!=='rusa')return;
 if(!c.handRoutine||now<c.handRoutine.last||c.handRoutine.reset!==c.resetId){
  if(!c.handRoutine||now<c.handRoutine.last)c.bites=c.spits=c.burn=c.ashLength=0;
  if(c.handRoutine)c.exhaleTime=0;
  c.flick=c.lipDraw=0;
  c.handRoutine={last:now,reset:c.resetId,due:now+8,check:0,quiet:0,ready:id==='rusa'&&c.spits>c.bites};
  c.roadGesture=c.roadExit=0;
 }
 const h=c.handRoutine;
 h.last=now;
 // A crossing hand needs the full sweep to return to its side.
 // Use the simulated steering column so both seats and replays agree.
 if(id==='rusa'&&Math.abs(steeringAngle(c))>.97)h.crossUntil=Math.max(now+.22,c.routine?.catching||0);
 const active=!!c.roadGesture,smoke=id==='okami';
 if(smoke){
  // The normal draw, a corner and a drink can all take the filter
  // off the lips. An aborted reach that never got there has no puff.
  const contact=exchangeAtLips(handoff(id,c.activity,c.actTime));
  const released=h.contact&&!contact;
  h.contact=contact;
  if(c.roadGesture<DRAW.taken)h.exhaled=false;
  const draw=!h.exhaled&&c.roadGesture>=DRAW.exhale;
  // A string of hairpins can keep both hands on the wheel for tens
  // of seconds. While the filter stays put, draw and vent to one side.
  const held=contact||c.roadGesture>=DRAW.lips&&c.roadGesture<DRAW.taken;
  h.held=held?(h.held||0)+dt:0;
  const next=h.held>=4.25?(h.held-4.25)%10.8:-1;
  const again=next>=1.34&&next-dt<1.34;
  c.lipDraw=sm(0,.48,next)*(1-sm(1,1.34,next));
  if(draw||released||again){
   if(draw)h.exhaled=true;
   // A handoff just after a side puff must not erase the visible plume.
   if(!(c.exhaleTime>0&&c.exhaleTime<1.75))c.exhaleTime=dt;
  }else if(c.exhaleTime>0){
   c.exhaleTime=c.exhaleTime+dt<FADE?c.exhaleTime+dt:0;
  }
  // The filter never moves in the pinch. Paper is consumed faster on
  // an inhale. A portion of the burned length stays attached as ash.
  const rate=.000115+.00185*Math.max(c.lipDraw,sm(1.09,1.72,c.roadGesture)*(1-sm(2.4,DRAW.wait,c.roadGesture)));
  const spent=Math.min(.047-c.burn,rate*dt);
  c.burn+=spent;
  c.ashLength=Math.min(.011,c.ashLength+spent*.81);
 }
 // Keep a previous exchange plume independent of the next draw.
 if(c.activity||smoke&&!active&&c.exhaleTime>0)return;
 if(!active&&!c.flick&&reservedForWindow(c,now))return;
 if(now<h.due&&!(smoke&&h.ashDue&&now>=h.ashDue))return;
 // Countdown puts the first of six rolls in the mouth. A reset on
 // the road must preserve an empty mouth and the number left in the box.
 if(!smoke&&!active){
  if(c.spits>=BETEL.rolls)return;
  h.ready=c.spits>c.bites;
 }
 // A light correction in a broad bend is safe with the other hand
 // still on the rim. Do not restart a reach for each tiny steering input.
 const cup=!smoke&&(active?c.roadGesture<0:!h.ready);
 // Reserve just the approach to the cup or packet. Recheck the road
 // during the reach, rather than needing a long straight after every bend.
 const committed=!smoke&&active&&!c.roadExit;
 const lifting=committed&&c.roadGesture>=.44&&c.roadGesture<BETEL.bite;
 const parked=smoke&&c.spd<.32&&!(c.thr>.03);
 const speedOK=smoke?(!c.rev&&!(c.fwd<-.1)&&(parked||c.spd>8||slowCruise(c))):c.spd>(cup?5:8);
 const calm=!c.air&&!c.passing&&speedOK&&!c.scr&&(!c.shT||lifting)&&!c.hs&&
  (parked||c.brk<(smoke?.14:committed?.55:.26))&&Math.abs(c.beta)<(smoke?.085:committed?.155:.13)&&
  Math.abs(c.r||0)<(smoke?.32:committed?.68:.58)&&Math.abs(c.steerA)<(smoke?.09:committed?.169:.152);
 if(calm&&now>=h.check){
  h.check=now+.075;
  const horizon=smoke?1.6:active?.14:.38;
  const tr=c.tr,dist=c.spd*horizon;
  const limit=smoke?Math.max(.008,6/(c.spd*c.spd)):
   Math.min(.032,Math.max(active?.024:.017,8/(c.spd*c.spd)));
  h.bend=false;
  if(!parked&&tr?.k)for(let d=0;d<=dist;d+=4){
   if(Math.abs(tr.at(tr.k,c.s+d))>limit){h.bend=true;break;}
  }
 }
 // Lower the window and rest the forearm before tapping off ash.
 // A shift or a bend always takes precedence, including on the return.
 if(smoke&&h.ashDue&&now>=h.ashDue){
  const lowered=!Number.isFinite(c.response?.vent)||c.response.vent>.8&&!c.response.seal;
  const clear=dry&&lowered&&!(c.windowChoice<0)&&calm&&!h.bend&&Math.abs(c.steerA)<.058&&Math.abs(c.beta)<.055&&
    Math.abs(c.r||0)<.20&&c.brk<.075;
  if(clear&&now<h.due-3){
   const prev=c.flick;
   c.flick+=dt;
   if(prev<1.88&&c.flick>=1.88)c.ashLength=0;
   if(c.flick>=2.55){c.flick=0;h.ashDue=0;c.routine.due=Math.max(c.routine.due,now+1.85);}
  }else{
   if(c.flick>=1.88||now>=h.due-3)h.ashDue=0;
   c.flick=0;
  }
  if(now<h.due)return;
 }
 // Once delivered, the cigarette stays at the lips through a bend.
 // Finish releasing it, then wait for a clear stretch to take it back.
 const t=c.roadGesture;
 if(smoke&&active&&t<DRAW.lips&&h.bend&&calm&&!c.roadExit){
  c.roadGesture=Math.min(DRAW.lips,t+dt*2.15);
  return;
 }
 if(smoke&&t>=DRAW.lips&&t<=DRAW.wait){
  if(t>=DRAW.held&&reservedForWindow(c,now)){h.quiet=0;return;}
  h.quiet=calm&&!h.bend?h.quiet+dt:0;
  if(t<DRAW.wait||h.quiet<.42||now<c.response?.handFree){
   // A sudden reversal needs both grips within a quarter second.
   const hurry=(!calm||h.bend)&&t<DRAW.held;
   c.roadGesture=hurry?Math.min(DRAW.held,t+dt*3.5):Math.min(DRAW.wait,t+dt);
   return;
  }
 }
 // Finish closing the lips on a roll that is already at the mouth.
 // A pending gear change waits for the fingers to come home.
 if(lifting&&t>=1.04&&(!calm||h.bend||c.shT)){
  c.roadGesture=Math.min(BETEL.bite,t+dt*2.45);
  if(c.roadGesture===BETEL.bite&&c.spits>c.bites){
   c.bites++;c.chewTime=dt;h.ready=false;
  }
  return;
 }
 if((!calm||h.bend||c.roadExit)&&!(smoke&&t>=DRAW.home)){
  h.quiet=0;
  if(!active)return;
  c.roadExit=Math.min(1,c.roadExit+dt/(cup?.28:.24));
  if(c.roadExit<1)return;
  if(smoke&&t>DRAW.wait){
   c.roadGesture=t<DRAW.taken?DRAW.wait:DRAW.home;
   c.roadExit=0;
   return;
  }
  // Once the wad has left the mouth, the next action must be a bite.
  // A completed bite needs the same chewing time even if braking
  // shortens the return of the hand to the wheel.
  h.due=now+(smoke?2:t>=BETEL.bite?BETEL.chew:h.ready?.28:.55);
  c.roadGesture=c.roadExit=0;
  return;
 }
 // After the catch, the hand is home but exhalation can still occupy
 // two seconds. Let the next corner claim that hand immediately.
 const finishDraw=smoke&&t>=DRAW.home&&calm&&h.bend;
 h.quiet+=dt;
 if(!finishDraw&&h.quiet<(smoke?.42:h.ready?.12:.48))return;
 // The right hand may leave the lever for the cup after the detent.
 // For a left-handed pickup it must be back on the rim first.
 const readyAt=cup?c.response?.stickUntil:c.response?.handFree??c.response?.stickUntil;
 if(!active&&(now<readyAt||!smoke&&now<h.crossUntil))return;
 // Let the player see the liquid and fibres land before lowering the cup.
 if(!smoke){
  // Keep the unhurried reach on a clear stretch. If a bend delayed
  // the start, take up the slack on the approach, never at contact.
  if(!active)h.hurry=sm(.63,1.62,now-h.due)*sm(11,29,c.spd);
  const pace=h.hurry||0;
  if(cup){
   const pass=t<-.92&&t> -1.32;
   c.roadGesture-=dt*(pass?.82:1.27+(t>-.92?.18*pace:0));
  }else c.roadGesture+=dt*(t<1.17?1+.31*pace:1.45);
 }else if(!finishDraw)c.roadGesture+=dt;
 // Commit only at contact. Aborted reaches are retried without
 // consuming a second roll or adding another wad to the cup.
 if(!smoke){
  if(t> -BETEL.release&&c.roadGesture<=-BETEL.release&&c.spits===c.bites){
   c.spits++;c.chewTime=0;h.ready=true;h.emptySince=now;
  }
  if(t<BETEL.bite&&c.roadGesture>=BETEL.bite&&c.spits>c.bites){
   c.bites++;c.chewTime=dt;h.ready=false;
  }
 }
 if(!finishDraw&&Math.abs(c.roadGesture)<(cup?2.24:smoke?DRAW.end:3.32))return;
 c.roadGesture=0;
 if(smoke&&dry)h.ashDue=now+3;
 h.quiet=0;
 h.due=now+(cup?.1:smoke?21:BETEL.chew);
}
export class Game{
 constructor(cv,o={}){this.o=o;this.S=o.save||JSON.parse(JSON.stringify(DEF));this.v=new View(cv,o);this.state='load';this.ts=1;this.acc=0;this.time=0;this.rec=new Recorder();this.lev=[{a:0,b:0,h:0},{a:0,b:0,h:0}];this.I={st:0,thr:0,brk:0,hb:0};this.hooks={};this.pass=new Passage(this);this.post={lb:0,fade:0,flash:0,zone:0,rad:0,ca:0};this.pev=[];}
 async load(prog){const grips=loadGrips();if(!TRACKS[this.S.track])this.S.track='tiger';this.v.first=this.S.car;this.v.second=this.S.rival;await this.v.load(prog,this.S.track);await grips;await this.settle();prog&&prog(.99);this.setup(this.S.tod);prog&&prog(1);}
 /** hand the loaded road to the physics, the rival's line, the cameras */
 async settle(){const K=this.v.kit;this.t=this.v.track;const L=await(await fetch(K.dir+'line.json')).json();this.line=this.t.line=new Line(this.t,L);if(K.loop){const T=this.t.ringed=circuit(this.t,await(await fetch(K.loop)).json(),K);T.line=new Line(T,T.line_);this.t=T;this.line=T.line;}this.chequer();const m=this.cam&&this.cam.mode;this.cam=new Cams(this.t);if(m)this.cam.mode=m;this.dir=new Director(this.t,this.v.world);}
 /** change to another road */
 async road(id,prog){this.S.track=id;await this.v.road(id,prog);await this.settle();this.setup(this.S.tod);}
 emit(k,...a){const h=this.hooks[k];return h&&h(...a);}
 cfg(id,tune,look){return{...(look||this.S.look[id]),tune:{...TUNE_DEF,...(tune||{})}};}
 /** the friend on the other phone, if there is one (duel.js) */
 get pal(){const D=this.duel;return D&&D.on&&D.him?D:null;}
 /** 現在是什麼天氣。自由開的時候天氣一直往下走，換一條路也接著；比賽挑一段正要變的，跟朋友比的時候兩支手機算出同一段 */
 weather(D,K0){const S=this.S,m=K0?S.rain?'rain':'dry':wxOf(S);let seed=0;if(D){const k=[S.track,S.tod,...[S.car,D.him.car].sort()].join();for(const c of k)seed=(seed*31+c.charCodeAt(0))%99991;}else seed=(Math.random()*99991|0)+1;
  if(m==='auto'&&!D){const A=this.air||(this.air={c:new Climate('auto',seed),t:0,s:0});if(!A.t){const f=A.c.turns.find(q=>q[1]==='drizzle'||q[1]==='pour');A.t=Math.max(0,(f?f[0]:70)-62);}return{mode:m,c:A.c,o:this.toRoam?A.t:A.c.soon(seed),seed};}
  const c=new Climate(m,seed||1);return{mode:m,c,o:m==='gale'?this.toRoam&&this.blown?this.blown:6+30*(D?.5:Math.random()):m==='auto'?c.soon(seed||1):0,seed};}
 /** (re)build both cars and the race object for the current choices */
 setup(tod){if(!this.toRoam)this.lookout(false);{/* under snow the springs that run over the road are ice */const K=this.t.kit,h=K.tod&&K.tod[this.S.tod],cold=!!(h&&h.snow),fr=!!(this.hu&&(this.hu.frost||this.hu.hunt&&this.hu.hunt.frost));if(this.t.cold!==cold||!!this.t.frosty!==fr)this.t.pave(K.surf,cold,fr);this.v.sh.uFrost.value=fr?1:0;}const S=this.S,K0=this.hu,D=K0?null:this.pal,net=D&&D.stage==='film'?D:null;const tune=S.tune[S.car]||{};const wx=this.weather(D,K0);this.now=wx.c.at(wx.o);if(tod)this.v.tod(tod,this.now.k);this.v.setCar(0,S.car,this.cfg(S.car,tune));const rv=this.rv=D?D.him.car:K0?K0.car:S.rival;this.v.faceOf(D||K0?null:rv);(this.rivalCut??=new RivalCut()).load(D||K0?null:rv);let rl=D?{...D.him.look}:K0?{...RLOOK[rv],...K0.look}:{...RLOOK[rv]};if(!D&&!K0&&rv===S.car&&rl.paint===S.look[S.car].paint)rl.paint=(rl.paint+2)%PAINTS.length;const rt=D?D.him.tune:K0?K0.tune||{}:LEVELS[S.level].tune;this.v.setCar(1,rv,this.cfg(rv,rt,rl));this.v.extra(K0&&K0.hunt&&K0.hunt.second||null,K0&&this.cfg(K0.hunt&&K0.hunt.second||rv,{},rl));this.race=new Race(this.t,this.line,{car:S.car,rival:rv,rain:!!S.rain,wx,tune,mode:S.mode,level:D?2:S.level,rtune:D||K0?rt:undefined,hunt:K0?K0.hunt:null,net,side:net&&!D.host?-1:1,rubber:D?0:S.rubber,asst:S.asst,auto:S.auto,seed:(Date.now()%99991)+7});for(let i=0;i<240;i++)this.race.step(DT,this.I0||(this.I0={st:0,thr:0,brk:0,hb:0}));this.race.ev.length=0;this.race.time=0;this.v.fx.clear();this.src=this.race.cars;this.cam.reset();this.v.cut=true;}
 go(state,o={}){
  if(state!=='board'&&this.board){this.board.dispose();this.board=null;}
  this.offFoot();this.endFest();
  if(this.v.panels&&state!=='finish'&&state!=='coast')this.v.panels.clear();this.prev=this.state;this.state=state;this.stT=0;this.rivalCut?.hide();this.sc=o;this.emit('state',state,this.prev);this.v.cut=true;}
 title(){this.quiet();this.go('title');}
 /** the line where it starts, painted across the street */
 chequer(){const u=this.v.sh.uTs.value,t=this.v.track,T=t.ringed;if(T)u.x=u.y=t.raw(T.src[T.start]);}
 /** 路上沒有人在跑：車子擺好，回到原來的方向 */
 quiet(){this.dr=this.hu=this.ro=null;this.hv?.clear();this.pass.reset();this.way(false);this.setup(this.S.tod);}
 /** 這條路上只有你一個人（單練、自由開） */
 get only(){return !!(this.dr||this.ro);}
 /** 這條路往哪個方向開。up：從山下往山上。同一塊地、同一道護欄，只是里程反過來算（track.js 的 flip） */
 way(up){const B=this.base||this.v.track;if(!B)return;const T=up?B.flip():B.ringed||B;if(B.land&&!T.loop)lie(T,B.land);if(this.t===T)return;if(!T.line)T.line=new Line(T,{h:1,d:Array.from(B.turn(B.line.d,-1))});this.t=T;this.line=T.line;this.cam.t=T;this.dir.t=T;}
 /** 自由開。o.s 從哪裡（照開的方向算）、o.v 多快、o.up 往山上 */
 roam(o={}){this.dr=this.hu=null;this.hv?.clear();this.pass.reset();this.way(false);this.toRoam=true;this.setup(this.S.tod);this.toRoam=false;this.ro={fly:o.fly===0?0:1,lift:0,end:0,t:0,back:0,holes:o.holes||[0,0],fog:this.v.sh.uFog.value.x};this.cam.mode=o.fly===0?this.S.cam||'chase':'chase';const R=this.race,p=R.p;R.solo=true;R.phase='race';R.time=14;R.r.reset(26,-2,0);if(o.up)this.about(false);const T=this.t;if(T.land)p.tr=hand(T,p)
  R.findRoad=(s,d)=>this.recoverRoad(s,d)
  const s=cl(o.s<0?T.L+o.s:o.s??60,34,T.L-70)
  // Keep explicit parking spaces and entrances. A through car starts
  // in the traffic lane, with room for its whole body on divided roads.
  const startLane=T.land&&o.d==null&&roadRecovery(T,p.sp,s,1.7)
  if(startLane?.flip)this.about()
  p.reset(startLane?.s??s,startLane?.d??o.d??Math.max(0,Math.min(1.7,T.at(T.hr,s)-1.15)),o.v??15);
  // The car starts in motion at second 14. Neither clock should skip
  // those fourteen seconds on a fresh start or a covered road change.
  if(R.wx){R.wx.o-=R.time;R.wx.n=0;R.air()}
  const start=sundial(this.S,o.sunTime)
  if(start!=null){this.ro.sunTime=start;this.ro.sunOrigin=start-R.time}
  if(o.v===0)emptyGrip(p);
  p.ev.length=R.ev.length=0;p.cruise=false;this.rec.clear();this.rec.on=false;this.v.fx.clear();this.cam.reset();this.v.cut=true;this.fadeK=1;this.post.fade=1;this.acc=0;this.ts=1;this.go('race');this.streets();}
 /** 路上有別人的車（traffic.js）。車的模型第一次用到才去拿，拿到之前路上先空著 */
 /** 觀景台停的車：有人在那裡逛的時候換成仔細的 */
 lookout(on){const v=this.v,id=v.track&&v.track.kit&&v.track.kit.id;if(!on||!LOTS[id]){v.lots&&v.lots.show(false);return}const O=this.ro;v.street().then(q=>{if(!q||this.ro!==O||v.track.kit.id!==id||!v.props)return;(v.lots||(v.lots=new Lots(id,v.props.group,v.track))).show(true)})}
 streets(){this.tf=null;this.lookout(!!this.ro);const O=this.ro,v=this.v;const w=(v.track.kit||{}).crowd??(v.track.kit&&(v.track.kit.open?1:v.track.kit.city?.9:0));/* 山路上的車等兩邊接起來再放 */if(!O||this.noTraffic||!w)return;v.street().then(q=>{if(!q||this.ro!==O||this.tf)return;const B=v.track,K=B.kit||{},n=w,T=this.tf=new Traffic(B,{n:Math.round({high:9,mid:8,low:6}[v.qn]*n)||0,hide:v.hide,land:B.land,mix:K.mix,areas:K.areas});T.rails(v.railway);const me=this.me_();T.fill(me,this.streetEye(me));if(B.land&&v.folk&&v.folk.C)T.err=new Errands(T,{folk:v.folk});});}
 me_(){const p=this.race.p,t=this.t,m=this.tm||(this.tm={});for(const k of['x','y','z','psi','vx','vz','spd','zcg','sp'])m[k]=p[k];const on=p.s<=t.L+1;m.s0=on?(t.up?t.L-p.s:p.s):undefined;if(this.pass.on)m.s0=this.pass.there(m.s0);m.dir=t.up?-1:1;return m;}
 // After a road change, the renderer still holds the last picture until
 // the first draw. Don't populate or cull a corridor around the old car.
 // On foot the driver may really have walked far from the parked car.
 streetEye(me){
  const eye=this.cam.p
  return this.foot||Math.hypot(eye.x-me.x,eye.z-me.z)<50?eye:me
 }
 /** 物理步進和畫面更新各自都可能先碰到對方。每次接觸只播一次。 */
 flow(d){
  const T=this.tf,E=T.ev
  const events=()=>{
   for(const e of E)if(e.t==='crash'&&e.me)
    this.pev.push({t:'hit',v:e.v,x:e.x,z:e.z,m:e.m,kind:e.kind})
   if(E.length){this.emit('street',E);E.length=0}
  }
  events()
  const me=this.me_()
  T.step(d,me,this.streetEye(me))
  if(T.err){
   const E=this.eye_||(this.eye_={}),e=this.v.cam.matrixWorld.elements,l=Math.hypot(e[8],e[10])||1
   E.x=this.cam.p.x;E.z=this.cam.p.z;E.fx=-e[8]/l;E.fz=-e[10]/l
   T.err.step(d,T.meB,E)
   if(T.err.ev.length){T.ev.push(...T.err.ev);T.err.ev.length=0}
  }
  // Traffic on a planned path moves once per displayed frame, after
  // the player's 240 Hz tyre loop. Catch an oncoming bumper now, before
  // this movement is drawn, without advancing time or the tyres again.
  if(!this.foot&&T.near.length)T.touch(this.race.p,0)
  events()
 }
 /** 掉頭：車子不動，路換一個方向算 */
 about(keep=true){const R=this.race,p=R.p,M=this.t;this.way(!this.t.up);const T=this.t;R.t=T;R.line=this.line;R.vSafe=this.line.profile(p.sp,.96,null,!!R.o.rain);R.ai.t=T;R.ai.line=this.line;if(R.two)R.pairs();if(R.surge)R.surge.to(T);for(const c of R.cars){c.tr=c===p&&T.land&&this.ro?hand(T,c):T;c.loc.s=M.mir(c.loc.s);c.loc.d=-c.loc.d;c.s=c.loc.s;c.d=c.loc.d;for(const w of c.w){if(w.s!==undefined)w.s=M.mir(w.s);if(w.d!==undefined)w.d=-w.d;}c.stk=0;}R.trial=[new Trial(T.kit?.gates),new Trial(T.kit?.gates)];if(keep){this.cam.yaw=null;this.emit('about',T.up);}}
 /** the same place on another track: a road, or the tunnel that lies over its end (through.js). f: from the metres of the one to those of the other, both counted forwards */
 rebase(B,f){const R=this.race,p=R.p,M=this.t,up=!!M.up;this.base=B===this.v.track?null:B;if(up){if(B.land)lie(B,B.land);this.t=null;this.way(true);}else{this.t=null;this.way(false);}const T=this.t,g=s=>{const q=up?T.mir(f(M.mir(s))):f(s);return q<1?1:q>T.L-1.5?T.L-1.5:q;};R.t=T;R.line=this.line;R.vSafe=this.line.profile(p.sp,.96,null,!!R.o.rain);R.ai.t=T;R.ai.line=this.line;
  for(const c of R.cars){const l=g(c.loc.s);c.tr=c===p&&T.land?hand(T,c):T;for(const w of c.w)if(w.s!==undefined)w.s=g(w.s);c.loc.s=c.s=l;}R.trial=[new Trial(T.kit?.gates),new Trial(T.kit?.gates)];const O=this.ro;if(O){O.near=1;O.back=0;O.dry=null;}}
 /** the road that has just been laid gets its line, and the director his places */
 async track(id){const v=this.v,L=await(await fetch(v.kit.dir+'line.json')).json();v.track.line=new Line(v.track,L);this.dir=new Director(this.t,v.world);}
 /** cars and camera, all by the same distance */
 carry(d){for(const c of this.race.cars){c.x+=d.x;c.y+=d.y;c.z+=d.z;}const C=this.cam;for(const q of[C.p,C.q]){q.x+=d.x;q.y+=d.y;q.z+=d.z;}if(C.ylag!==null)C.ylag+=d.y;this.v.carry(d);}
 /** 離開路面，往天上去 */
 lift(){if(!this.ro)return;this.ro.roadView=null;this.ro.lift=1e-3;if(this.cam.mode!=='chase'){this.cam.mode='chase';this.cam.reset();this.v.cut=true;}}
 /** drive both cars to the viewpoint once after every rebuild */
 stage(){const K=this.t.kit&&this.t.kit.title,R=this.race;if(!K||R.ttl)return;R.ttl=1;R.cars.forEach((c,i)=>{c.reset(K.s-(i?1.2:0),(i?1.9:-1.9)*(K.fl||1),0);c.psi+=Math.PI;c.pit=-c.pit;});for(let i=0;i<240;i++)R.step(DT,this.I0);R.ev.length=0;R.time=0;for(const c of R.cars)c.vh=c.psi;this.v.cut=true;}
 garage(){this.go('garage');}
 /** 追緝：K 是 cases.js 裡的一件案子。從臨檢站直接衝出去，不倒數 */
 chase(K){this.dr=null;this.hu=K;this.setup(this.S.tod);const H=this.race.hunt;this.hv??=new HuntView(this.v);if(this.hv.v.scene!==this.hv.g.parent)this.v.scene.add(this.hv.g);this.hv.clear();if(K.hunt.second)this.hv.gravel();this.hv.hue=K.hue;if(K.lamp)this.hv.beacon.set(1);this.rec.clear();this.rec.start=0;H.begin();this.race.ev.length=0;this.cam.reset();this.ts=1;this.acc=0;this.fadeK=1;this.post.fade=0;this.go('race');}
 /** 撞停了：鏡頭離開駕駛座 */
 bust(e){this.go('bust');this.fT=0;this.busted=0;const r=this.race.r,T=this.t,s=r.s;if(r.heavy){/* 從山壁這一邊，看他衝出去 */const g=e.s+10.5,L=T.lim(g,false),a=T.pos(g,-Math.min(3.4,L-1),1.25,{}),w=T.pos(e.s-1,T.lim(e.s,true)-1.6,1.45,{});this.bs=[{f:u=>{const k=u*u*(3-2*u),q=local(r,1.5,1.5,0);return{p:{x:a.x+(w.x-a.x)*.10*k,y:a.y+.25*k,z:a.z+(w.z-a.z)*.10*k},q:{x:w.x+(q.x-w.x)*.75,y:w.y+(q.y-w.y)*.6,z:w.z+(q.z-w.z)*.75},fov:56-8*k,roll:-.03+.02*k,dof:[.0004,12]};}},null];this.edge=e;this.bside=1;return;}const right=r.d<0;/* 從他滑過去的對面看 */const s1=Math.min(T.finish-4,s+(this.race.hunt?.play.tip?cl(r.spd*1.05,11,24):cl(r.spd*.62,8,17))),sd=(right?1:-1)*(T.lim(s1,right)-.5);this.bs=[trackside(T,s1,sd,.62),null];this.bside=right?1:-1;}
 /** 掛在懸崖上的砂石車：鏡頭在海的上面往回看 */
 hung(t){const h=this.src[1].heavy,f=h.off,cs=Math.cos(h.psi),sn=Math.sin(h.psi),w=f.w||[f.x,f.y,f.z],u=t||0,R=13.5-.5*Math.min(4,u),an=-.92+.05*Math.sin(u*.2),ax=cs*Math.cos(an)-sn*Math.sin(an),az=sn*Math.cos(an)+cs*Math.sin(an);return{p:{x:w[0]+ax*R,y:w[1]+2.3+.15*Math.sin(u*.3),z:w[2]+az*R},q:{x:w[0]-cs*.8,y:w[1]+.9,z:w[2]-sn*.8},fov:44,roll:.03,dof:[.0004,14],free:1};}
 /** 兩台車停好之後的畫面，讓人說話：慢慢繞著走 */
 parked(t){const C=this.src,a=C[0],b=C[1],T=this.t;if(b.heavy&&b.heavy.off)return this.hung(t);const m={x:a.x*.40+b.x*.60,y:(a.y+b.y)/2,z:a.z*.40+b.z*.60},ax=Math.atan2(b.z-a.z,b.x-a.x),f=b.s>=a.s?1:-1;
  /* 路哪一邊比較空就站哪一邊，視線斜斜穿過兩台車中間 */const s=b.s+f*5.2,L=T.lim(s,false),R_=T.lim(s,true),k=(L+b.d)>(R_-b.d)?-1:1,sw=k*(.60+.05*Math.sin(t*.13))*f,R=9.6-.7*sm(0,8,t),an=ax+sw;const p={x:m.x+Math.cos(an)*R,y:m.y+.62+.12*Math.sin(t*.21),z:m.z+Math.sin(an)*R};return{p,q:{x:m.x,y:m.y+.12,z:m.z},fov:38,roll:k*.016,dof:[.0010,R*.8]};}
 /** 單練：one bend, alone, again and again. n: how often so far */
 drill(i){const n=this.t.kit.gates.length;this.setup(this.S.tod);this.dr={i:((i%n)+n)%n,n:0,wait:0,at:0};this.rec.clear();this.rec.on=false;this.race.time=14;this.go('race');this.retry();}
 /** back to where the run-up begins */
 retry(){const D=this.dr;D.n++;D.wait=0;this.race.drill(D.i);this.v.fx.clear();this.cam.reset();this.v.cut=true;this.post.fade=0;this.fadeK=1;this.acc=0;this.emit('drill',D);}
 /** the other bend, before or after this one */
 turn(d){const D=this.dr,n=this.t.kit.gates.length;D.i=(D.i+d+n)%n;D.n=0;this.retry();}
 /** 自己下車走一走：車停好、左邊開得了門、這條路是開放的，才下得了車 */
 get canAlight(){const p=this.race&&this.race.p,O=this.ro;return!!(O&&this.state==='race'&&!this.foot&&!this.alighting&&(p.tr.root||!(this.t.kit||{}).city)&&!this.t.deck?.[p.s|0]&&p.spd<.6&&!O.sunk&&!O.lift&&!(O.fly>0)&&this.v.cpk.has(p.sp.id))}
 // On Suhua the free-roam cars live in Lots even during the fireworks.
 // The static road pack no longer contains their bodies once Lots loads.
 footTraffic(){return this.tf||(this.v.lots?.on?this.v.lots.tf:null)}
 async alight(){if(!this.canAlight)return false;const p=this.race.p,g=placeOf(this.v.track);g.look&&g.look(this.v.props&&this.v.props.group,p.x,p.z);const c=Math.cos(p.psi),s=Math.sin(p.psi),w=p.sp.W/2;for(const[x,z]of[[-.35,.85],[.5,.95],[-.35,1.25],[-.9,.6]])if(g.sd(p.x+c*x+s*(w+z),p.z+s*x-c*(w+z))<.22){this.emit('note','左邊太貼了，車門開不了，往右停一點');return false}
  this.alighting=true;let a=null;try{a=await loadActor(p.sp.id)}catch(e){console.warn('actor',e)}this.alighting=false;if(!a||!this.canAlight)return false;
  if(doorOccupied(p,this.v.folk?.street,this.footTraffic())){
   this.emit('note','車門旁邊有人，等他走過再開門')
   return false
  }
  {/* no clock runs while he stretches his legs */const q=this.race.trial&&this.race.trial[0];if(q&&q.in){q.in=null;q.i++}}
  if(!this.cam.inside||!this.v.cabin?.kit)this.v.cut=true
  this.seatView=this.cam.mode;this.cam.mode='chase'
  this.v.cars[0].pose(poseOf(p,0,this.lamps(0,p)),0)
  this.v.cars[0].g.updateMatrixWorld(true)
  {const say=this.emit.bind(this,'foot'),o={car:p,traffic:()=>this.footTraffic(),folk:this.v.folk}
   /* 煙火還在放：下了車一樣可以擺姿勢；車沒動過就還能靠回去 */this.foot=this.fest?new Evening(this.v,a,say,{...o,fest:this.fest,seated:true,bay:this.inBay(p)}):new OnFoot(this.v,a,say,o)}
  // Clear the previous draw at the start of the door shot, including
  // a cloud or a handoff interrupted by the get-out button.
  emptyGrip(p)
  this.emit('foot','go')
  return true
 }
 /** 從天上落下來的時候，他就站在自己停好的車旁邊 */
 stand(a){const O=this.ro,p=this.race&&this.race.p;if(!O||!a||this.state!=='race'||!this.v.cpk.has(p.sp.id)||!(p.tr.root||!(this.t.kit||{}).city))return false;p.vx=p.vz=p.r=p.spd=0;this.seatView=this.S.cam||'chase';const g=placeOf(this.v.track);g.look&&g.look(this.v.props&&this.v.props.group,p.x,p.z);this.v.cars[0].pose(poseOf(p,0,this.lamps(0,p)),0);this.v.cars[0].g.updateMatrixWorld(true);this.foot=new OnFoot(this.v,a,this.emit.bind(this,'foot'),{car:p,traffic:()=>this.footTraffic(),folk:this.v.folk,stand:[-2.35,-1.75,.35]});
  if(this.foot.noSpace){
   this.foot.dispose();this.foot=null;this.cam.mode=this.seatView
   this.emit('note','這裡太擠了，換個空位再下車')
   return false
  }
  emptyGrip(p)
  this.foot.home=true;this.v.cut=true;this.emit('foot','stand');return true}
 /** 跨年夜：車停在觀景台，他斜靠在車上看煙火（newyear.js）。at: 零點之後幾秒開始，還沒到就是負的 */
 eve(a,o={}){const O=this.ro,p=this.race&&this.race.p;if(!O||!a||this.state!=='race'||this.t.kit.id!=='suhua'||!this.v.cpk.has(p.sp.id))return false;if(this.foot)this.offFoot();O.sunOrigin=O.sunTime=null;O.fly=0;p.reset(PLACE.s,PLACE.d,0);/* he has been standing there for a while: the springs have come to rest */for(let i=0;i<360;i++){p.step(1/240,{st:0,thr:0,brk:1,hb:1});p.vx=p.vz=p.r=0}p.ev.length=0;p.spd=0;/* 上車看煙火，是從車裡往外看 */this.seatView='cockpit';const g=placeOf(this.v.track);g.look&&g.look(this.v.props&&this.v.props.group,p.x,p.z);{const C=this.v.cars[0],q=poseOf(p,0,this.lamps(0,p,false));/* the lamps have long gone out, and their lids are down */for(let i=0;i<90;i++)C.pose(q,.05);C.g.updateMatrixWorld(true);}emptyGrip(p);{const say=this.emit.bind(this,'foot'),W=this.v.cars[0].body.matrixWorld.elements;this.endFest();this.fest=new Fest(this.v,[W[12]+W[8],W[14]+W[10]],say,{at:o.at??-20,year:o.year||yearOf()});this.foot=new Evening(this.v,a,say,{car:p,traffic:()=>this.footTraffic(),folk:this.v.folk,fest:this.fest});}this.v.cut=true;this.emit('foot','eve');return true}
 /** 停在路邊看煙火：他自己轉頭看窗外，跟著炸開的那一朵；手指在畫面上滑可以自己看；踩油門、抓方向盤就看回前面 */
 peek(cam,a,dt){const P=this.pk_||(this.pk_={k:0,t:0,y:0,p:0,vy:0,vp:0,dy:0,dp:0,hand:0}),I=this.I||{},F=this.fest,still=!!F&&this.state==='race'&&a.spd<.35&&!(I.thr>.05)&&!I.steeringHeld&&!a.rev
  P.t=still?P.t+dt:0;P.k=cl(P.k+dt*(P.t>.9?.85:-2.4),0,1);if(!P.k){P.dy=P.dp=P.hand=0;P.y=P.p=P.vy=P.vp=0;return}
  const m=this.v.cars[0].body.matrixWorld.elements,l=(x,y,z)=>[m[0]*x+m[1]*y+m[2]*z,m[4]*x+m[5]*y+m[6]*z,m[8]*x+m[9]*y+m[10]*z],e=cam.p,o=F?F.aim(e,P.o||(P.o={})):P.o,[x,y,z]=l(o.x-e.x,o.y-e.y,o.z-e.z)
  let gy=cl(Math.atan2(z,x),-.62,1.24),gp=cl(Math.atan2(y,Math.hypot(x,z)),-.10,Math.abs(gy)>.8?.36:.19);if(P.hand>0){P.hand-=dt;gy=P.dy;gp=P.dp}else{P.dy=P.y;P.dp=P.p}
  /* a spring that settles without swinging over, however few pictures a second there are */const w=P.hand>0?11:3.1,E=Math.exp(-w*dt),ease=(a,v,g)=>{const d=a-g,q=(v+w*d)*dt;return[g+(d+q)*E,(v-w*q)*E]};[P.y,P.vy]=ease(P.y,P.vy,gy);[P.p,P.vp]=ease(P.p,P.vp,gp)
  const D=Math.hypot(cam.q.x-e.x,cam.q.y-e.y,cam.q.z-e.z)||1,[bx,by,bz]=l((cam.q.x-e.x)/D,(cam.q.y-e.y)/D,(cam.q.z-e.z)/D),k=P.k*P.k*(3-2*P.k),yaw=mix(Math.atan2(bz,bx),P.y,k),up=mix(Math.asin(cl(by,-1,1)),P.p,k),c=Math.cos(up),dx=c*Math.cos(yaw),dy=Math.sin(up),dz=c*Math.sin(yaw)
  /* the shells open high: he bends over to the other window, as everybody does, to see up past the edge of the roof */const s=k*sm(.42,1.02,P.y),ax=.05*k+.13*s,ay=-.10*s-.03*k*Math.max(0,P.p*3),az=.05*k+.40*s;cam.fov*=1-.13*k
  e.x+=m[0]*ax+m[4]*ay+m[8]*az;e.y+=m[1]*ax+m[5]*ay+m[9]*az;e.z+=m[2]*ax+m[6]*ay+m[10]*az
  cam.q.x=e.x+(m[0]*dx+m[4]*dy+m[8]*dz)*D;cam.q.y=e.y+(m[1]*dx+m[5]*dy+m[9]*dz)*D;cam.q.z=e.z+(m[2]*dx+m[6]*dy+m[10]*dz)*D}
 /** 坐在停好的車裡，手指在畫面上滑 */
 peekBy(dy,dp){const P=this.pk_;if(!P||P.k<.2)return false;if(!(P.hand>0)){P.dy=P.y;P.dp=P.p}P.dy=cl(P.dy+dy,-1.75,1.55);P.dp=cl(P.dp+dp,-.55,.42);P.hand=7;return true}
 /** 車還在觀景台原來那一格 */
 inBay(p){return !this.t.up&&Math.abs(p.s-PLACE.s)<.35&&Math.abs(p.d-PLACE.d)<.30&&Math.abs(wrap(p.psi-this.t.th_(p.s)))<.05}
 /** 煙火收場：離開這條路、換場、換人看 */
 endFest(){if(!this.fest)return;this.fest.stop();this.fest=null;this.emit('foot','fest')}
 /** 直接回到車上（走太遠、離開這個地方） */
 offFoot(back=false){
  const w=this.foot
  if(!w)return
  if(back)emptyGrip(this.race?.p)
  w.dispose(back)
  this.foot=null
  if(this.tf)this.tf.foot=null
  this.cam.mode=this.seatView||this.S.cam||'chase'
  if(!back||w.seatMix!==1||!this.cam.inside){this.cam.reset();this.v.cut=true}
  this.sit=!!(back&&this.fest)
  if(back)this.emit('foot','seated')
 }
 boarding(actor){
  if(!actor||this.pal||actor.id!==this.S.car||!this.v.cpk.has(actor.id))return this.intro();
  this.setup(this.S.tod);
  this.board=new Boarding(this.v,actor,this.emit.bind(this,'boarding'));
  this.board.street(this.now,this.now.r,this.now.w,this.v.P?.snow,
   this.v.sh.uNight.value,this.v.sh.uSunDir.value.y);
  this.go('board');
 }
 intro(){if(this.state!=='board')this.setup(this.S.tod);this.go('intro');this.rec.clear();this.rec.on=false;this.shots=this.introShots();this.si=0;this.sT=0;/* both cars stand cold: you turn the key, he answers, and his lamps come up as his engine catches */this.ig={t:0,at:[.35,3.4+.35-.71],k:[-1,-1],ca:[.73,.73]};}
 /** lamps, a rocking body and a cough from the pipe go with the engine catching */
 ignition(dt){const G=this.ig;G.t+=dt;for(let i=0;i<2;i++){if(G.k[i]<0){if(G.t>=G.at[i]){G.k[i]=0;G.ca[i]=this.emit('ign',i)||.73;}continue;}const o=G.k[i],ca=G.ca[i],n=G.k[i]=o+dt,c=this.race.cars[i],cv=this.v.cars[i];if(o<ca&&n>=ca)c.rv+=.34;if(cv&&n>ca&&n<ca+.55){const g=cv.geo.ex,cs=Math.cos(c.psi),sn=Math.sin(c.psi);G.sm=(G.sm||0)+dt*(n<ca+.2?46:20);while(G.sm>1){G.sm-=1;const p=local(c,g[0],g[1],g[2]);this.v.fx.puff(p.x,p.y,p.z,-cs*(1.3+Math.random()*.9),.10+.15*Math.random(),-sn*(1.3+Math.random()*.9),.10+.06*Math.random(),1.7,.7+.5*Math.random(),p.y-.25,[.80,.81,.83],.20);}}}}
 grid(){this.dr=null;this.v.panels.clear();this.go('grid');this.race.cnt=0;this.cam.reset();this.cnt=-1;this.rec.clear();const N=this.race.net;if(N){this.race.time=N.T();N.atLine();}}
 /** the friend is gone for good: the computer takes his wheel, and if the start was waiting for him it waits no longer */
 alone(why){const R=this.race;if(!R||!R.net)return false;R.release(true);this.emit('alone',why);if(this.state==='grid'&&this.cnt<0){this.stT=0;R.time=0;}else if(this.state==='grid')this.stT=this.cnt+.6+.01;return true;}
 replay(){
  const featured=id=>id==='okami'||id==='rusa';
  this.seatIntro=!this.pal&&!this.race.net?(featured(this.rv)?1:featured(this.S.car)?0:null):null;
  this.preRoll=this.seatIntro===null?2.8:3.55;
  this.go('replay');this.pl=new Player(this.rec,this.race.cars);this.pl.seek(Math.max(0,this.rec.start-this.preRoll));this.dir.sh=null;this.src=this.pl.c;this.v.fx.clear();}
 result(){this.go('result');}
 introShots(){const[a,b]=this.race.cars,T=this.t;const mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2};const P=(c,x,y,z)=>local(c,x,y,z);const R={flash:0};this.fl=0;const sg=Math.sign(b.d-a.d);
  return[{t:3.4,f:(u,t)=>{const s=T.start+34-u*6;const p=T.pos(s,-1.6+u*1.0,2.9-ease(u)*1.7,{});return{p,q:{x:mid.x,y:mid.y+.35,z:mid.z},fov:34-u*4,roll:.02,dof:[.002,20]};}},
   {t:2.3,f:(u,t)=>{this.fl=(t>.35&&t<.60)||(t>.85&&t<1.15)?1:0;const p=P(b,3.6-u*.4,.55,sg*(1.5-u*.35));return{p,q:P(b,1.4,.62,-sg*.1),fov:36,roll:-sg*.035,dof:[.007,3.3]};}},
   // through his own eyes: a look across at the other car, down to the lever as it drops into first, up to the road
   {t:3.7,on:()=>{this.fl=0;this.ng=0;this.kl=0;},cab:(t,dt,cv)=>{const y0=sg*1.12,k1=sm(.95,1.38,t),k2=sm(2.02,2.42,t);const yaw=mix(mix(y0,.62,k1),0,k2)+(1-k1)*sg*.10*sm(0,.9,t),pit=mix(mix(-.02,-.86,k1),-.075,k2);this.cam.head(a,cv,yaw,pit,mix(mix(52,44,k1),54,k2),[0,6]);this.ng=t>1.72?1:0;if(this.ng&&!this.kl){this.kl=1;this.emit('ev',{t:'cut',k:'gear'});}if(t>2.45&&this.kl===1){this.kl=2;this.blip=.30;}if(t>2.98&&this.kl===2){this.kl=3;this.blip=.42;}
     return{car:a,steer:0,a:-sm(1.60,1.74,t),b:-sm(1.44,1.58,t),reach:t>.86&&t<2.10?1:0,ax:0,ay:0};}},
   {t:2.0,f:(u,t)=>{const p=P(a,-1.95-u*.5,.36,-sg*(1.55+.12*u));return{p,q:P(a,-1.2,.33,-sg*.75),fov:40,roll:sg*.06,dof:[.010,1.25]};}},
   {t:1.75,on:()=>this.v.panels.vs(this),f:(u,t)=>{const m0=T.pos(T.start-16,0,1.0,{});return{p:m0,q:T.pos(T.start+30,0,.6,{}),fov:46,dof:[0,20]};}},
   {t:2.6,f:(u,t)=>{const p={x:0,y:0,z:0};const m0=T.pos(T.start-15.5+ease(u)*5.5,0,1.0+ease(u)*.55,{});return{p:m0,q:T.pos(T.start+30,0,.6,{}),fov:46+6*u,dof:[0,20]};}}];}
 finishShots(){const T=this.t,F=this.race.gapWin?this.race.cars[this.race.winner].s:T.finish;const right=Math.sin(F)>0;return trackside(T,F+7.5,(right?1:-1)*(T.lim(F+7,right)-.35),.75);}
 /** the lever and the hand that works it; while a comic downshift runs, the real hand in the car does the same thing at the same time */
 shiftLever(i,c,dt){
  const L=this.lev[i],gear=c.gear||1;
  L.gate=0;
  if(this.state==='grid'||this.state==='replay'&&this.pl.t<this.rec.start){
   Object.assign(L,{request:null,move:null,h:0,active:false,gear,car:c,resetId:c.resetId,s:c.s,a:gear%2?-1:1,b:Math.floor((gear-1)/2)-1});
   return L;
  }
  const row=g=>g%2?-1:1,col=g=>g<=2?-1:g<=4?0:1;
  const H=this.v.panels?.heel,own=H&&H.c===c&&H.ph<2&&H.hand;
  const inside=this.state==='replay'?this.rin&&i===(this.rf||0):this.cam.mode==='cockpit'&&i===0;
  const kit=this.v.seats?.[i];
  // A pending download or an unrelated seat cannot hold the lever.
  const seat=this.v.seats?(kit?.kit?.id===c.sp?.id?kit:null):(inside?this.v.cabin:null);
  // A rescue keeps the car object and usually moves it back only 2 m.
  // Discard the old movement even if the new gear happens to be the same.
  if(L.car!==c||L.resetId!==c.resetId||Math.abs(c.s-L.s)>10){
   Object.assign(L,{car:c,resetId:c.resetId,gear,a:row(gear),b:col(gear),h:0,move:null,active:false});
  }
  L.s=c.s;
  // A short shift can start and finish between renders. Keep its destination
  // and time the lettering to the actual grip, even across rapid shifts.
  const pending=L.request;
  const request=pending?.car===c&&pending.resetId===c.resetId?pending.event:null;
  L.request=null;
  const shifting=c.shT>0;
  if(request){
   L.move={time:0,a:L.a,b:L.b,to:request.to,event:request};
   L.gear=gear;
  }
  if((shifting&&!L.active)||gear!==L.gear){
   if(!L.move||L.move.to!==gear&&gear!==L.gear){
    L.move={time:0,a:L.a,b:L.b,to:shifting&&c.shTo||gear};
   }
   L.gear=gear;
  }
  L.active=shifting;
  const m=L.move;
  // Pulling away can interrupt the lighter at the same time as the
  // gearbox requests a shift. Keep its destination until the catch.
  // Only the lever animation waits, never steering or transmission.
  if(lightingBusy(c)){
   L.h=0;
   if(m)m.delayed=true;
   return L;
  }
  if(m){
   // Let the left hand regrip first. While the palm is closing around
   // the knob, keep the selector in its old gate.
   L.h=1;
   if(seat&&seat.reach<.96&&m.time===0){
    if(seat.phase)m.delayed=true;
    return L;
   }
   if(m.event&&inside&&this.state==='race'){
    this.v.panels?.gripShift(this,m.event);
    m.event=null;
   }
   const prev=m.time,t=m.time+=dt;
   // Pressure builds at the synchronizer before the fork seats.
   L.gate=sm(.097,.156,t)*(1-sm(.162,.221,t));
   const push=.67*sm(.105,.146,t)+.33*sm(.155,.183,t);
   L.a=m.a*(1-sm(.012,.078,t))+row(m.to)*(push+.105*sm(.155,.18,t)*(1-sm(.18,.227,t)));
   L.b=mix(m.b,col(m.to),sm(.062,.124,t));
   if(prev<.162&&t>=.162&&(this.state==='race'||this.state==='replay'))
    this.emit('ev',{t:'detent',w:i,dir:row(m.to)});
   // When a crossover delayed contact, release just after the
   // detent instead of resting on the knob for another tenth.
   if(t>=(m.delayed?.23:seat?.34:.255))L.move=null;
  }else{
   L.h=c.hs||own?1:0;
   if(seat&&c.hs&&seat.reach<.96)return L;
   L.a=mix(L.a,c.hs?0:row(gear),Math.min(1,dt*18));
   L.b=col(gear);
  }
  return L;
 }
 cabI(c,i){
  const L=this.lev[i],who=i&&!this.hu?actor(this):null;
  const state=who?mood(this):null;
  const cruise=who?!this.damp&&state.free&&(who.id==='tsubame'||who.id==='okami'):i===0&&!!c.cruise;
  const time=this.state==='grid'?this.stT:this.state==='replay'?this.pl.t-this.rec.start+3.6:99;
  // on a case it is you in the seat, not the one this car belongs to
  const habit=this.hu?'me':who?.id||c.sp?.id;
  const ready=time<3.45&&time>=0&&c.spd<1&&Math.abs(c.steerA)<.1&&!this.race.net;
  const underway=this.state==='race'||this.state==='finish'||this.state==='coast'||this.state==='replay';
  const road=underway&&!this.race.net&&habit===c.sp?.id?c.roadGesture||0:0;
  const light=underway&&habit==='okami'&&!this.foot&&c.relight?.time;
  const gesture=light|| (road>0?road:ready&&(habit==='okami'||habit==='rusa')?time:null);
  const previous=this.handHistory?.[i];
  const jumped=this.state==='replay'&&previous&&Math.abs(time-previous.time)>.25;
  const rescued=previous?.c===c&&previous.resetId!==c.resetId;
  const resetHands=rescued||jumped||time<3.45&&(!previous||previous.c!==c||time<previous.time);
  (this.handHistory??=[])[i]={c,time,resetId:c.resetId};
  const driveTime=this.state==='replay'?this.pl.t-this.rec.start:this.state==='grid'?this.stT-3.6:
   underway?this.race.time:this.state==='result'?this.race.time+this.stT:this.stT;
  const activity=!this.race.net&&(this.state==='grid'||underway)?c.activity:'';
  return{car:c,beforeStart:this.state==='board'||this.state==='intro',tod:this.ro?this.v?.todN:this.S?.tod,eye:this.v?.cam,activity,actTime:c.actTime||0,actExit:c.actExit||0,rain:!!this.damp,posture:c.posture,handDt:this.handDt,actor:who,habit,gesture,road,exit:c.roadExit||0,resetHands,driveTime,gate:L.gate,row:L.move?.to%2?-1:L.move?1:0,column:L.move?Math.floor((L.move.to-1)/2)-1:null,...state,clock:this.pl?.t||0,roam:!!this.ro&&!i,cruise:!activity&&!road&&(cruise||!!c.flick),steer:steeringAngle(c),a:L.a,b:L.b,reach:L.h,ax:c.ax,ay:c.ay};}
 lamps(i,c,on){/* a scene by the road: parked cars are dark unless the scene says so */if(this.hu&&this.hu.set&&on===undefined){const q=this.hu.lit&&this.hu.lit[i]||0;if(q>0&&q<1){const o=this.lamps(i,c,true);return{...o,head:q,tail:o.tail||.5};}on=!!q;}const n=this.v.sh.uNight.value;/* 坐在車裡看煙火：大燈還沒開，踩油門要走了才亮 */if(this.sit&&!i&&on===undefined){const o=this.lamps(i,c,false);return{...o,pos:0,tail:0,brake:0};}/* nobody at the wheel: the engine off, both indicators blinking, small lamps in the dark */if(this.foot&&!i&&on===undefined){const o=this.lamps(i,c,false),k=n>.2&&!this.foot.dark?1:0,f=(this.time*1.45)%1<.52?1:0,out=!this.foot.home&&(!this.foot.leaving||this.foot.left<3.6);return{...o,pos:k,tail:k,brake:0,rev:0,turnL:out?f:0,turnR:out?f:0};}const tn=this.t.kit&&this.t.kit.tun,tun=tn&&c.s>tn[0]+10&&c.s<tn[1]-9;const h=on??(n>.2||tun||this.damp||this.v.cast>.72||this.v.belt.murk>.3);const it=this.state==='intro'&&this.ig;const fl=i===1&&it?this.fl:0;if(it&&it.k[i]<it.ca[i]){/* key not turned yet, or the starter drags the lamps down */const q=h?(it.k[i]<0?.8:.45):0;const L=this.lev[i];return{headOn:false,head:0,pos:q,tail:q*.6,brake:0,turnL:0,turnR:0,rev:0,fog:0,glow:0,shiftA:L.a,shiftB:L.b,hand:L.h};}const L=this.lev[i];const hz=c.hz?((this.time*1.45)%1<.52?1:0):0;return{headOn:h||fl||(it&&i===1&&this.si===1),head:Math.max(h?(it?.35+.65*sm(0,.30,it.k[i]-it.ca[i]):this.state==='title'&&this.t.kit&&this.t.kit.title?.34:1):0,fl*1.6),pos:h||fl?1:0,tail:h?1:0,brake:(c.rev?c.thr>.08:c.brk>.05)||this.state==='grid'||this.state==='title'&&0?1:0,turnL:hz,turnR:hz,rev:c.rev?1:0,fog:h?1:0,glow:sm(330,760,c.brkT?c.brkT[0]:0),shiftA:L.a,shiftB:L.b,hand:L.h};}
 /** seconds since the start, negative before it: the forest train keeps to this clock */
 sinceGo(){const st=this.state,R=this.race;if(st==='intro'&&this.shots){let r=this.sT;for(let i=this.si;i<this.shots.length;i++)r-=this.shots[i].t;return r-3.6;}if(st==='grid')return(R.net?R.net.count():this.stT-.6)-3;return st==='replay'?this.pl.t-(this.rec.start||0):R.time;}
 /** advance the simulation by real time dt; I = player input */
 step(dt,I){if(this.book&&this.state==='replay'){this.book.step(dt);return;}/* the comic keeps its own time (comic.js) */const st=this.state,R=this.race;this.stT+=dt;
  if(st==='board'){
   this.board.step(dt);
   if(this.board.done)this.intro();
   return;
  }
  if(st==='intro'&&this.ig)this.ignition(dt);const N=R.net,live=N&&(st==='grid'||st==='race');/* two phones, one clock: nothing here may stretch time */const pn=this.v.panels,tk=pn&&!live?pn.time(this):1;this.bt=this.bt===undefined?1:this.bt+(tk-this.bt)*Math.min(1,dt*(tk<this.bt?26:8));if(pn&&(st==='race'||st==='finish'||st==='replay'||st==='intro'))pn.step(dt,this);if(live){this.ts=this.bt=1;if(N.watch())this.alone();}const d=live&&R.net&&st==='race'?N.pace(dt,R.time,this.acc):dt*this.ts*this.bt;this.time+=d;
  if(st==='grid'||st==='race'||st==='finish'||st==='coast'||st==='bust'||st==='lost'){if(live&&R.net&&st==='grid')R.time=N.T();this.acc=Math.min(this.acc+d,live?.2:.10+DT);this.manners(d);while(this.acc>=DT){this.acc-=DT;R.step(DT,this.sensed(this.ro&&st==='race'?this.steady(I):I,st));if(this.tf&&st==='race')this.tf.touch(R.p,DT);
   if(!N)for(const car of R.cars){
    if(this.foot&&car===R.p)continue;
    if((st==='race'||st==='finish'||st==='coast')&&!this.hu)roadHands(car,R.time,DT,!this.damp);
    else {
     car.roadGesture=car.roadExit=car.flick=car.lipDraw=0;
     car.exhaleTime=st==='grid'&&car.sp.id==='okami'?Math.max(0,this.stT-LIGHT_EXHALE):0;
     if(st==='grid'){
      car.routine=car.relight=null;car.activity=car.sp.id==='kitsune'?'unwrap':'';
      car.actTime=car.activity?this.stT:0;car.actExit=0;
      car.chewTime=car.sp.id==='rusa'?Math.max(0,this.stT-BETEL.bite):0;
      car.passAge=null;car.handRoutine=null;car.bites=car.spits=car.burn=car.ashLength=0;}
    }
   }
   if(st!=='grid')driversStep(R.cars,R.ev,R.time,DT,!!this.damp,R.autoGear);
   else for(const c of R.cars)c.response=null;
   if(st==='race'&&!this.only&&!this.hu)passResponse(R.cars,R.ev,DT);
   if(this.only){this.pev.push(...R.ev);R.ev.length=0;}else this.rec.step(DT,R.cars);if(R.ev.length){for(const e of R.ev){this.rec.event(e);this.pev.push(e);if(R.net)N.event(e,R.time);else if(e.t==='second'&&!e.w&&this.pal)this.pal.second(e.time);}R.ev.length=0;}}if(live&&R.net)N.send(dt,R);this.src=R.cars;this.ex=this.acc;
   for(const c of R.cars)c.vh=c.spd>1?Math.atan2(c.vz,c.vx):c.psi;}
  else if(st==='replay'){const end=this.pl.step(d,this.pev);this.ex=0;if(end||this.pl.t>this.rec.end)this.pl.seek(Math.max(0,this.rec.start-this.preRoll)),this.v.fx.clear(),this.dir.sh=null;}
  else{this.ex=0;const n=st==='title'||st==='garage'||st==='intro'?1:0;if(n){this.acc=Math.min(this.acc+d,.06);while(this.acc>=DT){this.acc-=DT;R.step(DT,this.idleI(st));this.pev.push(...R.ev);R.ev.length=0;}for(const c of R.cars)c.vh=c.psi;}}
  if(st==='grid'){const t=R.net?N.count():this.stT-.6;const c=t<0?-1:Math.floor(t/1.0);R.cnt=t>-.3?1:0;if(c!==this.cnt&&c>=0){this.cnt=c;if(c<3)this.emit('count',3-c);else{R.go();if(R.net){N.stage='race';R.time=cl(N.T(),0,.2);}this.rec.start=this.rec.len;this.go('race');this.emit('count',0);}}}
  if(this.sit&&(!this.fest||st!=='race'||R.p.spd>.6||(I&&I.thr>.05)))this.sit=false;
  if(this.fest&&st==='race'){const w=this.foot,q=w?.pos&&w.up>.5?w.world(w.pos.x,w.pos.z,this.who_||(this.who_={})):R.p;this.fest.step(d,q);/* 放完了，人也走遠了 */if(this.fest.over&&!w&&Math.hypot(R.p.x-this.fest.show.eye[0],R.p.z-this.fest.show.eye[1])>700)this.endFest();}
  if(this.foot&&st==='race'){const p=R.p;if(p.spd<.4)p.vx=p.vz=p.r=0;if(this.tf)this.tf.foot=this.foot.enter?null:this.foot.body;this.foot.step(d);if(this.foot.done)this.offFoot(true);}
  if(this.tf){if(st==='race'&&this.ro)this.flow(d);else if(st!=='race')this.tf=null;}
  for(const e of this.pev)this.onEvent(e);this.emit('events',this.pev);this.pev.length=0;
  if(this.ro&&st==='race'){this.wander(dt);if(!this.ro.lift&&!this.ro.fly)this.pass.step(dt);}
  if(this.dr&&st==='race'){const D=this.dr,g=this.t.kit.gates[D.i];if(D.wait>0){D.wait-=dt;if(D.wait<.16)this.fadeK=Math.max(0,D.wait/.16);if(D.wait<=0)this.retry();}else if(R.p.s>g.b+70||R.p.s<g.a-190)this.retry();}
  if(st==='bust'){this.fT+=dt;this.ts=this.fT<1.25?mix(.16,.30,this.fT/1.25):Math.min(1,this.ts+dt*1.5);}
  if(st==='finish'){this.fT+=dt;if(this.fT<1.5)this.ts=mix(.20,.34,this.fT/1.5);else if(this.ts<1)this.ts=Math.min(1,this.ts+dt*1.6);if(this.fT>4.6&&this.state==='finish'){this.go('coast');this.shots=null;this.ts=1;}}
  if(st==='coast'&&this.stT>3.2&&(R.fin[0]&&R.fin[1]||this.stT>7)){this.rec.end=this.rec.len;this.rec.on=false;this.result();}}
 recoverRoad(s,d){
  const q=roadRecovery(this.t,this.race.p.sp,s,d,this.footTraffic(),this.v.folk?.street)
  if(!q){
   if(!this.ro.sunk)this.emit('note','附近沒有空位，請稍後再試')
   return null
  }
  if(q.flip)this.about()
  const O=this.ro
  O.sunk=O.back=O.nose=0
  O.dry={s:q.s,d:q.d,up:this.t.up}
  this.cam.reset()
  this.v.cut=true
  this.fadeK=1
  return q
 }
 /** 自由開的每一步：剛落地的時候車子自己順著路走，掉頭了就把路反過來算，開到盡頭就說一聲 */
 wander(dt){const O=this.ro,p=this.race.p,T=this.t;O.t+=dt;if(O.fly>0){O.fly=Math.max(0,O.fly-dt/2.3);if(!O.fly){this.emit('landed');if((this.S.cam||'chase')!=='chase'){this.cam.mode=this.S.cam;this.cam.reset();this.v.cut=true;}}}if(O.lift>0)O.lift=Math.min(1,O.lift+dt/1.15);
  /* 掉進水裡：先濺起來、沉下去，再放回剛剛離開馬路的地方 */if(p.tr.root){if(O.sunk){O.sunk+=dt;const k=Math.max(0,1-dt*2.6);p.vx*=k;p.vz*=k;p.vy=Math.max(p.vy,-2.2);this.fadeK=1-sm(.75,1.15,O.sunk);if(O.sunk>1.3){
    const q=O.dry||{s:60,d:1.5,up:T.up},m=q.up!==T.up
    const safe=this.recoverRoad(m?T.mir(q.s):q.s,m?-q.d:q.d)
    if(safe){
     p.reset(safe.s,safe.d,0);p.ev.length=0;p.cruise=false
     this.post.fade=0;this.emit('dunk',1)
    }else O.sunk=1.16
   }}else if(depth(p)>.45){O.sunk=1e-3;this.v.fx.plunge(0,p,this.v.cars[0],5,Math.max(12,p.spd),90);this.cam.hit(.5);this.emit('dunk',0);}else if(!p.offR&&!p.free&&p.spd>3){O.dry||(O.dry={});O.nose=0;O.dry.s=p.s;O.dry.up=T.up;O.dry.d=p.d;}}
  /* 車頭頂著牆：告訴他怎麼倒車，會了就不再說 */if(p.tr.root&&!O.sunk){if(p.rev)this.S.backs=1;O.nose=p.spd<.9&&p.thr>.3&&T.land.sd(p.x+Math.cos(p.psi)*2.9,p.z+Math.sin(p.psi)*2.9)<.5?(O.nose||0)+dt:0;if(O.nose>.7&&!this.S.backs&&!O.told){O.told=1;this.emit('note','放開油門，踩住煞車，就會倒車');}}
  const he=Math.abs(wrap(p.psi-T.th_(p.s)));O.back=he>1.95&&!p.offR?O.back+dt:0;p.stk=he>1.3&&!p.free?0:p.stk;if(O.back>.22&&!O.lift){O.back=0;this.about();}
  /* 快到盡頭：有山洞的一直開進去；沒有的，前後兩頭都泡在雲霧裡，越靠近越濃 */const e0=T.up?1:0,e1=1-e0,L=T.L,main=p.s<L+1&&!this.pass.on,id=T.kit.id,j0=joined(id,e0),j1=joined(id,e1);if(main&&p.s>L-1500&&!O.near){O.near=1;this.emit('ahead',e1);}
  /* 起點是觀景台，有人站在那裡看風景：霧只留在最後那幾十公尺，掉頭往回開才慢慢濃起來 */const f1=!main?0:Math.max(O.holes[e1]||j1?0:sm(L-270,L-88,p.s),O.holes[e0]||j0?0:sm(88,46,p.s)),fg=O.fg=O.fg===undefined?f1:O.fg+(f1-O.fg)*Math.min(1,dt*1.1),F=this.v.sh.uFog.value;F.x=this.v.P.fog[0]+fg*fg*.042;this.mist=fg;
  if(main&&!j1&&!O.end&&!O.lift&&O.t>2.5&&p.s>L-(O.holes[e1]?64:78)){O.end=1;this.emit('edge',e1);}}
 /** 市區一種開法、山路一種開法，他自己看著辦（mood.js） */
 manners(d){
  const p=this.race.p,T=this.t
  p.passing=false
  if(!this.ro||this.state!=='race'){
   if(p.calm)p.calm=0
   this.mood=null
   return
  }
  let M=this.mood
  if(!M||M.c!==p){M=this.mood=new Mood(p.sp.id);M.c=p}
  const k=M.step(d,p,streetly(T.kit,T.up?T.mir(p.s):p.s))
  if(k)this.emit('mood',k,p.sp.id)
  // Keep the driver's hands available whilst closing on or alongside
  // another vehicle. This only controls gestures, never the pedals.
  if(!this.foot&&p.spd>8&&T.kit?.city){
   const c=Math.cos(p.psi),s=Math.sin(p.psi)
   p.passing=p.thr>.89&&p.spd>15
   if(!p.passing&&this.tf?.L)for(const other of this.tf.L){
    if(other.gone||Math.abs(other.y-p.y)>2.6)continue
    const dx=other.x-p.x,dz=other.z-p.z
    const forward=dx*c+dz*s,side=dz*c-dx*s
    if(forward< -5||forward>55||Math.abs(side)>4.6)continue
    const speed=c*other.vx+s*other.vz
    if(speed< -1&&Math.abs(side)>2.3)continue
    if(forward<8+Math.max(0,p.spd-speed)*1.55){
     p.passing=true
     break
    }
   }
  }
 }
 // During a free drive only the optional slow cruise considers traffic.
 // The landing/departure autopilot and the player's pedals never mix.
 sensed(I,st){
  const p=this.race.p,T=this.t
  p.streetDrive=false
  if(st!=='race'||this.foot||this.book||I===this.sI)return I
  const q=streetly(T.kit,T.up?T.mir(p.s):p.s)
  if(!q){this.sn=null;return I}
  const selected=this.S?.opt?.drive
  const mode=!this.ro||this.S?.mode==='expert'?'direct':
   selected==='ease'||selected==='direct'?selected:'flow'
  p.streetDrive=!!this.ro&&mode!=='ease'
  let n=this.sn
  if(!n||n.c!==p||n.mode!==mode||n.resetId!==p.resetId){
   n=this.sn=new StreetSense(p.sp.id,mode)
   n.c=p;n.resetId=p.resetId;n.va=p.spd
  }
  return n.step(DT,I,p,q,this.race,this.tf,!!this.ro)
 }
 /** 剛落地、要離開的那幾秒，方向和油門由車子自己來 */
 steady(I){
  if(this.foot)return this.sH||(this.sH={st:0,thr:0,brk:0,hb:1})
  const O=this.ro
  if(!(O.fly>.22||O.lift>0))return I
  const p=this.race.p,T=this.t,v=Math.max(p.spd,4)
  const want=Math.min(T.at(this.race.vSafe,p.s+v*.6)*.8,O.end?19:16)
  const J=this.sI||(this.sI={st:0,thr:0,brk:0,hb:0})
  if(p.tr.root){
   J.st=cameraLane(T,p,this.tf,O.roadView??={})
  }else{
   const s=p.s+v*.3,cap=Math.min(p.sp.aM*9.81/v,v/4.6)
   const lane=Math.max(0,Math.min(1.7,T.at(T.hr,s)-1.15))
   J.st=cl((v*T.at(T.k,s)-wrap(p.psi-T.th_(s))*2.4-cl(p.d-lane,-2,2)*.25)/cap,-.7,.7)
  }
  J.thr=cl((want-v)*.35+.12,0,.75);J.brk=cl((v-want-1.5)*.12,0,.5);J.hb=0
  return J
 }
 bore(s){const t=this.t,k=t.kit,L=t.L;if(s>L+1)return;const f=t.up?L-s:s,q=k.tuns.reduce((a,b)=>Math.abs((a[0]+a[1])/2-f)<=Math.abs((b[0]+b[1])/2-f)?a:b);if(k.bored===q)return;k.bored=q;k.tun=t.up?[L-q[1],L-q[0]]:q;this.v.sh.uTk.value.x=q[0];this.v.sh.uTk.value.y=q[1];}
 idleI(st){const a=this.ia||(this.ia={st:0,thr:0,brk:0,hb:0});const e=this.race.p;let thr=0;if(this.blip>0){this.blip-=DT;thr=.8;}a.thr=thr;return a;}
 onEvent(e){
  if(this.dr&&e.t==='gate'&&e.st==='out'&&!e.w)this.dr.wait=2.1;
  const v=this.v,c=this.src[e.w??0];
  if(e.t==='shift'&&e.to&&(this.state==='race'||this.state==='replay')){
   // A shift, a rescue and a new shift can all arrive between draws.
   if(e.resetId!=null&&e.resetId!==c.resetId)return;
   this.lev[e.w||0].request={car:c,resetId:c.resetId,event:e};
  }
  if(e.t==='kick'&&!e.w)this.cam.slide(e.sw?.75:e.k||1);if(e.t==='out'&&!e.w)this.cam.kick=e.g?1.25:.45;if(e.t==='shift'&&!e.w)this.cam.kick=e.dir>0?(e.manual?e.q===2?1.3:.8:.35):.15;if(e.t==='go'&&this.race.launchQ===2)this.cam.kick=1.4;
  if(!e.w&&e.t==='grip'){
   this.cam.recoil=e.side*e.force;this.cam.gripAt=this.cam.time;
   this.cam.hit(.095*e.force);
  }
  // The springs already carry bridge movement to the body and eyes.
  if(!e.w&&e.t==='surface'&&e.part!=='joint')this.cam.hit((e.part==='grate'?.14:.065)*cl(e.v/26,.35,1));
  if(!e.w&&e.t==='gutin')this.cam.hit(.13);
  if(!e.w&&e.t==='plate')this.cam.hit(e.k===7?.12*cl(e.v/20,.3,1.1):e.k===4?.050:.018);
  if(e.t==='onto'&&c){if(!e.w)this.cam.hit((JOLT[e.k]??(e.from===4?.17:.04))*cl(e.v/22,.3,1.1));if(e.k)v.fx.plunge(e.w||0,c,v.cars[e.w??0],e.k,e.v);if(e.k===5&&e.v>=4)c.douse={at:this.sinceGo(),reset:c.resetId,power:.33+.64*sm(4,26,e.v),pan:0,sea:false};}
  if(e.t==='pool'&&c){/* into the flooded street */if(!e.w)this.cam.hit(.12*cl(e.v/22,.3,1.1));v.fx.plunge(e.w||0,c,v.cars[e.w??0],5,e.v);if(e.v>13)c.douse={at:this.sinceGo(),reset:c.resetId,power:.25+.5*sm(12,28,e.v),pan:0,sea:false};}
  if(e.t==='surf'&&c){/* the sea comes over the bonnet */if(!e.w)this.cam.hit(.46*e.v);v.fx.plunge(e.w||0,c,v.cars[e.w??0],5,18,64);c.douse={at:this.sinceGo(),reset:c.resetId,power:cl(.98*e.v,.52,1),pan:.72*(e.sd||1),sea:true};if(e.big&&!e.w)this.cam.kick=1.1;}
  if(e.t==='leap'&&c){/* down again: the floor kisses the road, dust from all four wheels */if(!e.w)this.cam.hit(cl(.25+.6*e.k,.2,.95));const y0=c.y-c.zcg,C=Math.cos(c.psi),D=Math.sin(c.psi);if(e.k>.45)v.fx.sparks(c.x-C*.6,y0+.04,c.z-D*.6,c.vx*.7,.7,c.vz*.7,Math.min(26,8+e.k*16|0),y0);for(const a of[1.25,-1.25])for(const b of[-.75,.75])v.fx.puff(c.x+C*a-D*b,y0+.12,c.z+D*a+C*b,c.vx*.45,.35,c.vz*.45,.28,2.6,.6,y0,[.56,.54,.51],.30+.35*e.k);}
  if(e.t==='wall'&&!e.w)this.cam.hit(cl(e.v*.13,.1,1));if(e.t==='wall'&&c){v.fx.sparks(e.x,c.y+.05,e.z,c.vx*.7,.8,c.vz*.7,Math.min(26,6+e.v*3|0),c.y-c.zcg);}
  if(e.t==='hit'){this.cam.hit(cl(e.v*.10,.1,.8));v.fx.sparks(e.x,this.src[0].y,e.z,this.src[0].vx*.8,.5,this.src[0].vz*.8,Math.min(16,4+e.v*2|0),this.src[0].y-this.src[0].zcg);}
  // what burns behind the car: the works silencer hardly ever, the big can now and then, the straight pipe on every lift
  {const pp=c?.sp?.tune?.pipe||0,up=e.t==='shift'&&e.dir>0&&e.rpm>5200,dn=e.t==='shift'&&e.dir<0&&c?.rpm>4700,lift=e.t==='lift'&&pp>0;if(c&&(up||dn||e.t==='bov'||lift)&&Math.random()<[.34,.70,1][pp]){const cv=v.cars[e.w??0];if(cv&&cv.g.visible){const g=cv.geo.ex,p=local(c,g[0]-.03,g[1],g[2]),cs=Math.cos(c.psi),sn=Math.sin(c.psi);for(let q=0;q<2+(pp>1?1:0);q++)v.fx.fire(p.x,p.y,p.z,-cs,.05,-sn,.26+.12*pp+.32*Math.random(),c.vx,c.vz);this.popL=.09;}}}
  if(e.t==='hunt'){if(e.k==='bust'){this.cam.hit(1);this.bust(e);}else if(e.k==='lost'){this.go('lost');}else if(e.k==='ram'){this.cam.hit(cl(.12+e.v*.11,.15,1.1));if(e.v>3.4)this.post.flash=Math.min(.34,.05*e.v);if(Number.isFinite(e.x+e.z)){const y0=this.src[1].y-this.src[1].zcg;v.fx.sparks(e.x,y0+.5,e.z,this.src[0].vx*.8,1.2,this.src[0].vz*.8,Math.min(34,8+e.v*5|0),y0,3.4);if(e.v>3)for(let i=0;i<5;i++)v.fx.puff(e.x,y0+.5,e.z,this.src[1].vx*.5+(Math.random()-.5)*2,.8,this.src[1].vz*.5+(Math.random()-.5)*2,.25,3.6,.7,y0,[.5,.49,.47],1.34);}}else if(e.k==='bump'){this.cam.hit(.5);}else if(e.k==='clang'){this.cam.hit(cl(.2+e.v*.10,.2,.9));if(Number.isFinite(e.x+e.z)){const y0=this.src[1].y-this.src[1].zcg;v.fx.sparks(e.x,y0+.7,e.z,this.src[0].vx*.7,1.6,this.src[0].vz*.7,Math.min(30,10+e.v*4|0),y0,3.2);}}else if(e.k==='slam'||e.k==='fall')this.hv?.slam(e,this.src[1]);else if(e.k==='crack'){this.cam.hit(1);this.post.flash=.16;this.hv?.gravel().crack(e,this.t,this.race.r.psi);}else if(e.k==='harm'){this.cam.hit(e.how==='ram'?.95:e.how==='tail'?.7:e.how==='pin'?.30:e.how==='rock'?.42:.4);if(Number.isFinite(e.x+e.z)&&e.how!=='rock'){const y0=this.src[0].y-this.src[0].zcg;v.fx.sparks(e.x,y0+.5,e.z,this.src[0].vx*.85,1.0,this.src[0].vz*.85,e.how==='pin'?10:Math.min(30,8+(e.v||2)*4|0),y0,3.0);if(e.how==='ram')this.post.flash=.18;}}else if(e.k==='dash'){this.cam.kick=1.7;}else if(e.k==='seen')this.hv?.beacon.set(1);else if(e.k==='spot'&&e.kind==='paper'){const T=this.t,right=e.side>0,p=T.pos(e.s,(right?1:-1)*(T.lim(e.s,right)-1.1),.2,{}),th=T.th_(e.s);this.hv?.paper(p,Math.cos(th)*7+(right?1:-1)*Math.sin(th)*3.4,Math.sin(th)*7-(right?1:-1)*Math.cos(th)*3.4,300,p.y-.2);}}
  if(e.t==='finish'){this.state==='race'&&(this.go('finish'),v.panels.finish(this));this.fT=0;this.fshot=this.finishShots();this.rec.end=this.rec.len+4;}
  v.panels&&v.panels.ev(e,this);this.emit('ev',e);}
 /** choosing a car, seen from its own seat: the hands are off the wheel and a finger turns the head; left alone, the eyes wander */
 sit(c,cv,dt){const L=this.gaze||(this.gaze={y:.10,p:-.20,ty:.10,tp:-.20,n:0});L.n=this.held?0:L.n+dt;const k=sm(2.4,5,L.n),t=this.time;L.ty=cl(L.ty,-1.0,1.35);L.tp=cl(L.tp,-.62,.20);
  const y=mix(L.ty,.24+.52*Math.sin(t*.21),k*.8),p=mix(L.tp,-.22+.06*Math.sin(t*.33+1),k*.8),q=Math.min(1,dt*(this.held?16:3.2));L.y+=(y-L.y)*q;L.p+=(p-L.p)*q;
  const e=cv.body.matrixWorld.elements,Es=seated(EYE[cv.id],cv.geo),lx=Es[0]+.02-.05*(1-Math.cos(L.y)),ly=Es[1]-.004+.02*L.p,lz=SEAT+FP.z+.055*Math.sin(L.y),w=(x,y_,z,o)=>({x:e[0]*x+e[4]*y_+e[8]*z+o*e[12],y:e[1]*x+e[5]*y_+e[9]*z+o*e[13],z:e[2]*x+e[6]*y_+e[10]*z+o*e[14]});
  const cam=this.cam,P=cam.p=w(lx,ly,lz,1),f=w(Math.cos(L.p)*Math.cos(L.y),Math.sin(L.p),Math.cos(L.p)*Math.sin(L.y),0);cam.q={x:P.x+f.x*10,y:P.y+f.y*10,z:P.z+f.z*10};cam.fov=58;cam.roll=0;cam.dof=[0,10];return{car:c,cruise:false,steer:0,a:0,b:0,reach:0,ax:0,ay:0};}
 /** choose the camera and draw */
 draw(dt){const book=this.state==='replay'?this.book:null;if(book){if(!book.live()&&!this.v.quiet){book.still(dt);return;}dt=book.dt||1e-4;}
  if(this.state==='title')this.stage();const v=this.v,st=this.state,C=this.src,a=C[0],b=C[1];const cam=this.cam;let mb=.34,cut=v.cut,eye=0,dof=null,focus=0,hideDrv=false,lb=0,cab=null;const P=this.post;const d=dt*this.ts;
  // Same simulation seconds for the lever, shoulders, eye and fingers
  // when either the replay controls or a comic inset slows the race.
  const handDt=this.handDt=st==='replay'||st==='race'?d*(this.bt??1):d;
  const poses=C.map((c,i)=>{const L=this.shiftLever(i,c,handDt);const pose=poseOf(c,this.ex||0,this.lamps(i,c),i===0?this.tf?.near:null);pose.steerIn=steeringAngle(c);return pose;});if(this.only)poses[1]={...poses[1],vis:false};/* 往回開的時候，畫面還是用原來那個方向的里程 */if(this.t.up)for(const q of poses){q.s=this.t.mir(q.s);q.d=-q.d;q.th-=Math.PI;}if(this.t.loop){/* what is drawn lies along the streets of the town */const B=v.track;for(const q of poses){this.t.home(q.s,q.d,q);q.lth=B.th_(q.s);q.ls=B.raw(q.s);}}else if(this.t.land){const B=v.track;for(const q of poses){q.lth=B.th_(q.s);q.ls=B.raw(q.s);}}else if(this.pass.on){const B=this.base;for(const q of poses){q.lth=B.th_(q.s);q.ls=this.pass.metre(q.s);}}if(this.hu&&this.race.hunt){const H=this.race.hunt;if(H.sway)poses[1].rol+=H.sway;if(H.lay)poses[1].flip=H.lay;}const third=this.hu&&!this.dr&&v.cars[2]&&this.race.extra[0];if(v.cars[2])poses[2]=third&&!(third.heavy&&third.heavy.gone)?{...poseOf(third,this.ex||0),headOn:true,head:0,pos:1,tail:.5,brake:third.brk?1:0,turnL:0,turnR:0,rev:0,fog:0,glow:0,shiftB:0,hand:0}:{...poses[1],vis:false};
  if(st==='race'||st==='grid'||st==='replay'||st==='finish'||st==='coast'){
   const clock=st==='replay'?this.pl.t-this.rec.start:st==='grid'?this.stT-3.6:this.race.time;
   C.forEach((c,i)=>seatMotion(c,clock,handDt,this.lev[i].h||0,C[1-i]));
  }
  const seatIndex=st==='replay'&&this.rin?this.rf||0:0;
  if(v.seats&&v.worn!==seatIndex)v.wear(seatIndex);
  // pose first: driving views read the body matrix
  const drive=st==='grid'||st==='race'||(st==='coast'&&0);if(drive&&(cam.mode==='hood'||cam.mode==='cockpit')&&v.cars[0])v.cars[0].pose(poses[0],0);
  // choosing a car: walk round it. A stroke of the finger turns, a new car swings in
  const sc=st==='title'&&this.sel==='car',si=st==='title'&&this.sel==='in'&&!!v.cabin&&!!v.cars[0];if(sc||si)poses[1]={...poses[1],vis:false};
  const tk=st==='title'&&this.t.kit&&this.t.kit.title;if(si){v.cars[0].pose(poses[0],0);cab=this.sit(a,v.cars[0],dt);eye=2;mb=0;}
  else if(sc){const k=tk,t=this.time*.22;this.spin=(this.spin||0)*(this.held?1:Math.exp(-2.6*dt));this.dolly=(this.dolly||0)*Math.exp(-3.6*dt);const az=(k?k.az-.06:a.psi+.60)+Math.sin(t)*.15+this.spin,R=6.5+this.dolly,y0=a.y-a.zcg,fx=.50;cam.p={x:a.x+Math.cos(az)*R,y:y0+1.02+Math.sin(t*1.3)*.09,z:a.z+Math.sin(az)*R};cam.q={x:a.x-Math.sin(az)*fx,y:y0+.90,z:a.z+Math.cos(az)*fx};cam.fov=36;cam.roll=0;cam.dof=[.0022,R];if(!k)cam.safe(cam.p,a.s,.4,.35);
   const N=v.post.U.ttl;if(N&&N.value.y>0){this.nameT=Math.min(1,(this.nameT||0)+dt*2.4);const e=1-Math.pow(1-this.nameT,3);N.value.x=R+.5;N.value.y=Math.max(.01,e);N.value.z=(1-e)*-.24;}}
  else if(tk){const t=this.time*.055,R=tk.R+Math.sin(t*2.1)*.5,az=tk.az+Math.sin(t)*tk.sw,m={x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2};cam.p={x:m.x+Math.cos(az)*R,y:m.y+tk.h+Math.sin(t*1.3)*.25,z:m.z+Math.sin(az)*R};cam.q={x:m.x-Math.sin(az)*tk.tx,y:m.y+tk.ay,z:m.z+Math.cos(az)*tk.tx};cam.fov=tk.fov;cam.roll=0;cam.dof=[.0003,R];}
  else if(st==='title'){const t=this.time*.055;const R=7.55+Math.sin(t*2.1)*.55;const m={x:(a.x+b.x)/2,y:a.y,z:(a.z+b.z)/2};const an=a.psi+.58+Math.sin(t)*.38;cam.p={x:m.x+Math.cos(an)*R,y:m.y+.55+Math.sin(t*1.3)*.35+.2,z:m.z+Math.sin(an)*R};cam.q={x:m.x+Math.cos(a.psi)*.2-Math.sin(an)*.95,y:m.y+.59,z:m.z+Math.sin(a.psi)*.2+Math.cos(an)*.95};cam.fov=36;cam.roll=0;cam.dof=[.001,R];cam.safe(cam.p,a.s,.4,.35);}
  else if(st==='board'){
   v.cars[0].pose(poses[0],0);
   this.board.draw(cam,dt);
   hideDrv=true;mb=this.board.portrait>0?0:.08;
  }
  else if(st==='intro'){this.sT+=dt;let S=this.shots[this.si];if(!S||this.sT>S.t){this.si++;this.sT=0;cut=true;S=this.shots[this.si];if(!S){this.grid();return this.draw(dt);}S.on&&S.on();}cam.time+=dt;if(S.cab){v.cars[0].pose(poses[0],0);cab=S.cab(this.sT,dt,v.cars[0]);eye=2;mb=0;}else{cam.shot(S,this.sT,{a,b});eye=S.eye;mb=.2;}lb=.10;}
  else if(st==='finish'){const w=this.race.winner;focus=w;if(this.fT<2.6){cam.time+=d;cam.shot(this.fshot,this.fT,{a:C[w],b:C[1-w]});lb=.10;mb=.35;}else{if(!this.fc2){this.fc2=1;cut=true;}cam.time+=d;cam.shot({t:3,f:SHOTS.nose().f},this.fT-2.6,{a:C[w]});cam.safe(cam.p,C[w].s,.4,.25);lb=.10;}}
  else if(st==='bust'){cam.time+=d;focus=1;if(this.fT<1.9){cam.shot({t:1.9,f:this.bs[0].f},this.fT,{a:C[1],b:null});}else{if(!this.busted){this.busted=1;cut=true;}const S=this.bcam?this.bcam(Math.max(0,this.fT-(this.bT||0))):this.parked(this.fT-1.9);cam.shot({t:1,f:()=>S},0,{});if(!S.free)cam.safe(cam.p,S.s??C[1].s,.45,.35);}lb=.10;mb=.3;}
  else if(st==='lost'){focus=1;cam.time+=d;cam.drive(a,v.cars[0],dt,{other:C[1],ex:poses[0].ex,lean:0});lb=.10;mb=.4;}
  else if(st==='coast'||st==='result'){this.fc2=0;const w=this.race.winner??0;focus=w;const c=C[w];const t=this.stT;cam.time+=d;const an=this.t.th_(c.s)+.60+.12*Math.sin(t*.28);const R=6.3;cam.p={x:c.x+Math.cos(an)*R,y:c.y+.82,z:c.z+Math.sin(an)*R};cam.q=local(c,0,.62,0);cam.fov=38;cam.roll=0;cam.dof=[.004,R];cam.safe(cam.p,c.s,.4,.35);
   // Leave the right side of the frame clear for the result slip.
   if(st==='result'){
    const x=cam.p.x-c.x,z=cam.p.z-c.z;
    cam.q.x+=z*.24;cam.q.z-=x*.24;
   }
   lb=.10*(st==='coast'?1:0);mb=.35;}
  else if(st==='replay'){focus=this.rf||0;if(this.rin){cam.mode='cockpit';v.cars[focus].pose(poses[focus],0);cam.drive(C[focus],v.cars[focus],handDt,{other:C[1-focus],lean:focus?0:v.cabin.lean});eye=2;if(book)book.aim(cam,v.cars[focus],C[focus]);}else if(book)book.film(cam);else{const c2=this.dir.step({a:C[focus],b:C[1-focus]},d,cam);cut=cut||c2;}lb=.105;mb=.6;}
  else if(this.foot&&st==='race'){
   const w=this.foot
   v.cars[0].pose(poses[0],0)
   w.draw(cam,dt);hideDrv=true;mb=.05;
   if(doorCamera(w,cam,a,dt,v.cam.aspect,this.seatView)&&w.inSeat){
    eye=2
    cab={...this.cabI(a,0),dt:d,boarding:w}
   }
  }
  else if(drive){cam.drive(a,v.cars[0],cam.mode==='cockpit'?handDt:dt,{other:C[1],ex:poses[0].ex,lookBack:this.lookBack,lean:v.cabin.lean});eye=cam.inside?2:0;if(eye&&(this.fest||this.pk_?.k>0))this.peek(cam,a,d);if(eye)mb=.23+.56*sm(6,34,a.spd)+.09*sm(34,53,a.spd);hideDrv=cam.mode==='hood'&&!cam.out;}
  if(this.ro&&drive){const O=this.ro,f=O.lift>0?O.lift*O.lift*(2-O.lift)*.9:O.fly*O.fly*O.fly;if(f>0){const s=a.s,th=this.t.th_(s),c=Math.cos(th),n=Math.sin(th),h=168*f,b=78*Math.pow(f,.8),y=a.y-a.zcg;if(eye){eye=0;cab=null;}cam.p={x:mix(cam.p.x,a.x-c*b,Math.min(1,f*6)),y:mix(cam.p.y,y+1.4,Math.min(1,f*6))+h,z:mix(cam.p.z,a.z-n*b,Math.min(1,f*6))};cam.q={x:mix(cam.q.x,a.x+c*10*f,Math.min(1,f*6)),y:mix(cam.q.y,y+.4,Math.min(1,f*6)),z:mix(cam.q.z,a.z+n*10*f,Math.min(1,f*6))};cam.fov=mix(cam.fov,54,Math.min(1,f*3));cam.roll*=1-Math.min(1,f*4);cam.dof=[0,30];mb=.5;}}
  // he has dropped in behind you: the lens rises over his roof instead of standing in his engine
  if(st!=='race')v.mirR=null;{const H=this.hu&&this.race.hunt,q=H&&H.q,w=st==='race'&&q&&H.phase==='fight'&&!q.out?1:0;cam.tight=(cam.tight||0)+(w-(cam.tight||0))*Math.min(1,d*(w?1.1:5));}
  if(this.hu&&(drive||st==='lost')&&!eye)for(const[i,c]of[[1,b],[2,third]])if(c&&c.heavy&&poses[i]&&poses[i].vis!==false){const e=Math.cos(c.psi),n=Math.sin(c.psi),dx=cam.p.x-c.x,dz=cam.p.z-c.z,lx=dx*e+dz*n,lz=-dx*n+dz*e,behind=(a.x-c.x)*e+(a.z-c.z)*n>4.2;if(lx<4.35&&lx>-5&&Math.abs(lz)<(behind?2.6:1.5)&&cam.p.y<c.y-c.zcg+3.3)poses[i].ghost=true;}
  if(drive&&this.hu&&!eye&&!hideDrv&&!b.heavy){const e=Math.cos(b.psi),n=Math.sin(b.psi),dx=cam.p.x-b.x,dz=cam.p.z-b.z,lx=dx*e+dz*n,lz=-dx*n+dz*e,k=(1-sm(2.3,4.4,Math.abs(lx)))*(1-sm(.95,1.9,Math.abs(lz)));this.lift=(this.lift||0)+(k-(this.lift||0))*Math.min(1,dt*(k>(this.lift||0)?9:3));if(this.lift>.01){const y=b.y-b.zcg+1.95;if(cam.p.y<y)cam.p.y+=(y-cam.p.y)*this.lift;}}
  v.cars.forEach((cv,i)=>{if(!cv)return;const on=eye&&i===(st==='replay'?focus:0);cv.u.uEye.value=on?(eye===2?-.20:-.35):-99;cv.parts.driver.visible=!(hideDrv&&i===0);});
  // Jaw motion is felt at the eyes, with the sound locked to each bite.
  const moving=(st==='race'||st==='replay')&&C[focus].roadGesture;
  const relight=st==='race'&&!this.foot&&C[focus].relight?.time;
  const staged=relight&&C[focus].relight.rolling;
  const jawTime=staged?Math.max(0,relight-DRAW.held):relight||(moving>0?moving:st==='grid'?this.stT:st==='replay'?this.pl.t-this.rec.start+3.6:99);
  const habit=eye===2&&!this.race.net&&!this.hu&&C[focus].sp.id;
  const handsFree=habit&&C[focus].spd<1&&Math.abs(C[focus].steerA)<.1;
  if(!staged&&(handsFree||relight)&&habit==='okami'&&jawTime<3.1){
   // A short downward glance keeps the near hand and flame in view.
   const glance=sm(.48,.95,jawTime)*(1-sm(1.93,2.30,jawTime));/* eyes back on the road while the hand puts the lighter away */
   cam.q.y-=1.38*glance;
   // He holds his head back from the flame. That also keeps his hands from filling the picture.
   {const f=v.cars[focus].body.matrixWorld.elements,b=.055*glance;cam.p.x-=f[0]*b;cam.p.y-=f[1]*b;cam.p.z-=f[2]*b}
  }
  if(!moving&&habit==='okami'&&jawTime>=1.21&&jawTime<1.5&&this.previousJaw<1.21)
   this.emit('ev',{t:'lighter',w:focus});
  this.previousJaw=jawTime;
  if(habit==='rusa'&&(handsFree||moving>0)&&jawTime<1.18){
   // Translate the eyes with the torso in car space. A smaller glance
   // in live play preserves the view of the road.
   const lean=pickupLean(jawTime,C[focus].roadExit);
   const eyes=sm(.005,.33,jawTime)*(1-sm(.63,1.06,jawTime))*(1-sm(0,1,C[focus].roadExit||0));
   const glance=eyes*(moving>0?(st==='replay'?.94:.18):1);
   const body=v.cars[focus].body.matrixWorld.elements;
   for(const [i,key] of ['x','y','z'].entries()){
    const offset=(body[i]*.051-body[i+4]*.044+body[i+8]*.102)*lean;
    cam.p[key]+=offset;
    cam.q[key]+=offset+(body[i+8]*4.75-body[i+4]*8.6)*glance;
   }
  }
  // What he does with his hands is his affair: while somebody is driving, the road hardly moves for it.
  if(habit){
   const p=C[focus].posture,body=v.cars[focus].body.matrixWorld.elements;
   const mirror=p?.mirror||0;
   cam.p.y+=(p?.breath||0)*.47;
   cam.q.y+=.31*mirror;
   cam.q.x+=body[8]*.67*mirror;
   cam.q.z+=body[10]*.67*mirror;
  }
  if(habit&&C[focus].response?.button){
   const e=v.cars[focus].body.matrixWorld.elements;
   const glance=C[focus].response.button*(st==='replay'?1.66:.16);
   cam.q.x-=e[8]*glance;cam.q.z-=e[10]*glance;cam.q.y-=glance*.5;
  }
  if(habit==='okami'&&C[focus].flick){
   const f=C[focus].flick;
   // Follow the reach briefly. Once the hand is below the sill,
   // return to the road instead of holding on an empty window.
   const look=sm(.68,1.14,f)*(1-sm(1.20,1.95,f))*(st==='replay'?3.6:.15);
   const e=v.cars[focus].body.matrixWorld.elements;
   cam.q.x-=e[8]*look;cam.q.z-=e[10]*look;cam.q.y-=look*.49;
  }
  const action=C[focus],at=action.actTime||0,back=1-sm(0,.67,action.actExit||0);
  if(habit&&action.activity==='drink'){
   const look=sm(0,.33,at)*(1-sm(.61,1.1,at))*back;
   const e=v.cars[focus].body.matrixWorld.elements;
   const turn=st==='replay'?2.05:.14;
   cam.q.x-=e[8]*look*turn;cam.q.z-=e[10]*look*turn;cam.q.y-=look*turn*.65;
  }
  if(habit==='shihu'&&action.activity==='meal'){
   const pick=sm(.02,.43,at)*(1-sm(.69,1.06,at))*back;
   cam.q.y-=pick*(st==='replay'?4.6:.25);
  }
  if(habit==='rusa'&&moving<0){
   // A slight downwards glance during the lift keeps the rim above
   // the pedals on wide phones. Leave the vanishing point clear.
   cam.q.y-=sm(.19,.82,-moving)*(1-sm(1.46,1.98,-moving))*(1-sm(0,.67,action.roadExit||0))*(st==='replay'?.60:.18);
  }
  const chew=habit==='rusa'?action.chewTime||0:
    habit==='shihu'&&action.activity==='meal'?Math.max(0,at-1.35):0;
  if(chew>0&&!(habit==='rusa'&&action.posture?.stopChew)){
   const bite=chew*2.15+.052*Math.sin(chew*7),cycle=Math.floor(bite);
   const pulse=Math.sin((bite-cycle)*Math.PI)**4;
   cam.p.y+=.00165*pulse;cam.q.y+=.010*pulse;
   cam.roll+=.0009*pulse*(cycle%2?1:-1);
   if(this.bite!==cycle&&cycle<16&&cycle%6!==5&&
      (this.lastBiter!==action||Math.abs(chew-this.lastChew)<.16||chew<.15))
    this.emit('ev',{t:'chew',w:focus,cycle,meal:habit==='shihu'});
   this.bite=cycle;
  }else this.bite=-1;
  this.lastBiter=action;this.lastChew=chew;
  const seated=eye===2&&(drive||st==='replay'&&this.rin);
  // A single projection for the road, trim and glass. At speed, give only
  // the nearby roadside more motion blur, leaving the driver's view intact.
  const lens=seated&&!book&&!this.foot?cabinLens(cam.fov,v.cam.aspect):cam.fov;
  v.look(cam.p,cam.q,v.bow(!!((seated||this.foot?.bow)&&!book),lens),cam.roll,1,book&&!this.rin?book.up:null);
  v.post.U.peripheral.value=seated&&!book?roadSpan(cam.vs??0)-1:0;
  {const film=(st==='replay'&&!this.rin)||st==='finish'||st==='coast'||st==='result';const c=C[focus]||a;v.veg.sight(film?cam.p:null,film?{x:c.x,y:c.y+.25,z:c.z}:null);}v.fx.U.uSmokeK.value=drive?.42:1;// while driving, his smoke must not hide the road
  const U=v.post.U;
  const clock=st==='replay'?this.pl.t-(this.rec.start||0):this.race.time;
  v.clock=st==='race'||st==='finish'||st==='coast'||st==='result'||st==='replay'?Math.max(0,clock):null;// waves and wind keep the time of the race
  // Seed storms from race time so a replay gets the same squalls.
  const storm=(Math.max(clock,0)+3)%37;
  // what the weather table says about this moment (climate.js)
  const still=this.still??={rain:{c:new Climate('rain'),o:0},dry:{c:new Climate('dry'),o:0}},wx=this.race.wx||still[this.race.o.rain?'rain':'dry'];
  const now=this.now=wx.c.at(this.nowT=Math.max(0,clock)+wx.o),free=wx.mode==='auto'||wx.mode==='gale',damp=now.w>.03;
  if(this.ro&&st==='race'){if(wx.mode==='auto'&&this.air)this.air.t=this.nowT;if(wx.mode==='gale')this.blown=this.nowT;}
  this.damp=now.r>.12||now.w>.45
  let sun=null
  if(this.ro?.sunOrigin!=null&&st==='race'&&!v.fw){
   this.ro.sunTime=this.ro.sunOrigin+clock
   sun=daylight(this.t.kit,this.ro.sunTime)
  }
  if(!v.laying)v.mood(now.k,sun)
  const squall=.32+.48*sm(0,6,storm)*(1-sm(22,34,storm))
    +.20*sm(6,10,storm)*(1-sm(16,21,storm))+.62*sm(30,32,storm)*(1-sm(33,37,storm)),wet=!free?now.r*squall:wx.mode==='gale'?now.r*(.80+.20*squall):now.r*(.30+.70*squall);
  const snows=!!(wet&&v.P?.snow);// up on the pass it does not rain, it snows
  const lead=C[1-focus],driver=C[focus]||a;
  // A walker may be at a different portal from the parked car. Pick the
  // lighting bore before sampling the weather, even on the first frame.
  const pedestrian=st==='board'?this.board:st==='race'?this.foot:null
  const walking=!!(pedestrian?.body&&pedestrian.up>.5&&Number.isFinite(pedestrian.roadS))
  const here=walking?pedestrian.roadS:driver.s
  if(this.t.kit?.tuns)this.bore(here)
  const tunnel=this.t.kit?.tun
  const cover=walking&&Math.abs(pedestrian.stand?.value.y)>10?0:tunnelCover(tunnel,here)
  const arcade=walking?roofAt(pedestrian,d,cut):0
  U.roofAt.value.z=0
  U.roofMap.value=null
  U.underRoof=arcade
  if(wet){
   const roof=walking?pedestrian.people?.street?.arcade:v.folk?.street?.arcade
   // At a light, a person under the shops across the road still has
   // cover. No extra grid work on a fast drive through town.
   if(roof&&(walking||driver.spd<12)){
    if(!walking)roof.refresh(driver.x,driver.y-(driver.zcg||0),driver.z)
    roof.bind(U)
   }
  }
  const carTunnel=walking?boreAt(this.t,driver.s,this.parkPortal??=[0,0]):tunnel
  const carCover=walking?tunnelCover(carTunnel,driver.s):cover
  const seconds=Math.max(0,clock);
  v.sh.uWeather.value.set(damp?now.w:0,seconds);
  // Two short histories in road coordinates follow curves and lane changes.
  const tracks=v.sh.uTracks.value;
  for(let i=0;i<2;i++){
   const c=C[i],base=i*6,last=tracks[base+1];
   if(!damp||!c||(!drive&&st!=='replay')||seconds<tracks[base].z||
      Math.abs(tracks[base].x-c.s)>16||seconds-tracks[base].z>.32){
    for(let j=0;j<6;j++)tracks[base+j].z=-10;
    tracks[base].w=0;
   }
   if(!damp||!c||(!drive&&st!=='replay'))continue;
   if(seconds-last.z>.145){
    for(let j=5;j>0;j--)tracks[base+j].copy(tracks[base+j-1]);
   }
   const contact=c.w.some(w=>w.Fz>150)&&c.spd>4&&v.cars[i]?.g.visible;
   // w = contact flag + retained tread water, decaying after a puddle.
   const carry=Math.max((tracks[base].w-1)*Math.exp(-d*1.7),v.cars[i]?.water||0,...c.w.map(w=>w.pool||0));
   tracks[base].set(c.s-1.22,c.d-1.22*Math.sin(c.beta||0),seconds,contact?1+cl(carry,0,1):0);
  }
  v.sh.uRain.value=wet*Math.max(wx.mode==='gale'?.62:.20,shower(here,seconds));// between the showers it still drizzles
  U.rainAhead.value=wet*shower(here+140,seconds)*(1-cover);
  U.roadWet.value=damp?now.w*waterLevel(here,seconds)*(1-cover):0;
  // Accumulate travel, not elapsed time times current speed. Braking late
  // in a race must not teleport the beads up the windshield.
  const speed=C[focus]?.spd||0;
  const braking=cl(Math.max(driver.brk||0,-(driver.ax||0)/11),0,1);
  // Mist hits the windshield only when following in the other car's wake.
  const rain=v.sh.uRain.value*(1-cover)
  // The lens can be across the street or on the other side of an
  // underpass. Only the car's own roof may stop fresh glass drops.
  const onGlass=wet&&v.roof?.dry(driver.x,driver.y-(driver.zcg||0)+1.42,driver.z)?0:
   walking?wet*Math.max(wx.mode==='gale'?.62:.20,shower(driver.s,seconds))*(1-carCover):rain
  const rival=v.cars[1-focus];
  const carWet=walking?(damp?now.w*waterLevel(driver.s,seconds)*(1-carCover):0):U.roadWet.value
  const plume=carWet&&rival?.g.visible?tyreWake(driver,lead,carTunnel,rival.water,crosswind(lead?.s??driver.s,seconds)):0;
  U.plume.value+=(plume-U.plume.value)*(cut||!carWet?1:1-Math.exp(-d*(plume>U.plume.value?14:8)));
  U.weather.value.set(rain,v.time,speed,v.sh.uNight.value);
  // Track the struck car, even when both axles enter the ford on
  // the same frame or the replay camera switches to the other car.
  const panes=this.panes??=[];
  const glass=this.glass=panes[focus]??=new Windshield();
  if(glass.owner!==driver||glass.resetId!==driver.resetId||seconds<glass.clock){
   glass.reset();
   glass.owner=driver;glass.resetId=driver.resetId;
  }
  glass.clock=seconds;
  const q=driver.douse;
  let wash=null;
  if(q){
   q.age=seconds-q.at;
   if(q.reset!==driver.resetId||q.age<0||q.age>3.2||st!=='race'&&st!=='replay')driver.douse=null;
   else wash=q;
  }
  U.runoff.value=wet||damp||wash?U.runoff.value+d*(.28-1.25*cl(speed/36,0,1)+1.65*braking):0;
  if(wet||damp||wash||glass.stopAt){
   if(wash&&glass.impact!==wash)glass.drench(wash);
   const yaw=driver.r||0;
   const exit=carTunnel?driver.s-carTunnel[1]:-1;
   const gust=sm(0,3,exit)*(1-sm(4,28,exit))*sm(9,30,speed);
   glass.update(d,wet||damp?snows?onGlass*.28:onGlass:0,speed,U.plume.value,-((driver.ay||yaw*speed)/11+(driver.beta||0)*1.3),braking,eye===2,lead?cl((lead.d-driver.d)*.66,-1,1):0,carWet,gust);
  }else if(glass.rate||glass.load[255]||glass.impact)glass.reset();
  const splash=this.splash??=new Splash();
  splash.step(d,seconds,driver,lead,damp&&carCover<.01&&rival?.g.visible&&(drive||st==='replay'),carTunnel);
  // The side window is outside the wiper arc. Track the sea impact
  // separately so a fresh tyre plume cannot restart or erase it.
  U.brine.value.set(wash?.age??0,wash?.sea?wash.power:0);
  const flood=wash&&wash.age<1.04?wash:splash.hit;
  U.surge.value.set(flood?.pan||0,flood?.power||0,flood?.age??2,flood&&flood===wash?(wash.sea?1:-1):0);
  if(flood&&flood!==wash&&flood.age===0){
   glass.dryTime=0;
   glass.rate||=.74;
   glass.load[255]=Math.max(glass.load[255],flood.power);
  }
  const hit=glass.beads.hit;
  U.sprayHit.value.set(hit?.pan||0,hit?.power||0,hit?.age??1);
  U.exposure.value=glass.exposure;
  U.waterMap.value=glass.map;
  U.beadMap.value=glass.beads.map;
  // Positive local Z is toward the rear of the car.
  U.sideFlow.value=wet||damp?U.sideFlow.value+d*cl(speed/36,0,1)*.22:0;
  U.motor.value.set(glass.cycle,glass.rate,glass.flow,wet||wash?Math.min(1,glass.load[255]+onGlass):0);
  const strike=storm-12;
  const stormId=Math.floor((seconds+3)/37);
  if(!wet||this.flashId!==stormId||strike<0)this.flashId=null;
  if(!snows&&rain>.31&&strike>=0&&strike<.22)this.flashId=stormId;
  const delay=1.35+1.62*(.5+.5*Math.sin(stormId*13+1));
  U.lightning.value=this.flashId===stormId?(Math.exp(-strike*12)+(strike>.17?.55*Math.exp(-14*(strike-.17)):0))*(1-cover):0;
  U.thunder=this.flashId===stormId&&strike>=delay&&strike<delay+.5?stormId:-1;
  U.printPass.value=cl((v.panels?.passInk||0)*3,0,1);
  P.lb+=(lb-P.lb)*Math.min(1,dt*7);if(cut&&lb&&P.lb<.01)P.lb=lb;U.lb.value=P.lb;U.dof.value.set(cam.dof[0],cam.dof[1],0,1);const spk=cl((a.spd-18)/32,0,1);const dr=drive?1:0;
  U.ink.value=st==='race'&&v.panels?.on>0?sm(0,.285,v.panels.burst||0):0;
  U.ca.value=.0015+P.ca+dr*spk*.0012;P.flash*=Math.exp(-dt*9);U.flash.value=P.flash;U.zone.value=P.zone;P.fade=Math.min(1,P.fade+dt*1.8);U.fade.value=P.fade*(this.fadeK??1);
  // eyes adapt inside the tunnel
  const cs=this.t?cam.p:0,tn=tunnel,tin=tn&&cover>0?sm(tn[0],tn[0]+14,here)*(1-sm(tn[1]-10,tn[1]+2,here)):0;this.ad=(this.ad||0)+((st==='race'||st==='replay'?tin:0)-(this.ad||0))*(1-Math.exp(-dt*(tin>this.ad?1.8:4.9)));// Adapt slowly to grouped patches of sun and shade along the route.
  const shade=sm(.28,1.24,Math.sin(here*.08)+.52*Math.sin(here*.173))*(1-tin)*(1-v.sh.uNight.value)*(1-rain);
  this.shadeEye=cut?shade:(this.shadeEye||0)+(shade-(this.shadeEye||0))*(1-Math.exp(-dt*3));
  this.eyeK=1+((this.eyeK||1)-1)*Math.exp(-dt*.9);U.expo.value=v.tl.expo*this.eyeK*v.belt.ex*(1+.105*this.shadeEye)*(1-.18*v.sh.uRain.value)*(1-.13*now.g*(v.sh.uNight.value<.5?1:.3))*(1+this.ad*(v.todN==='day'?1.1:v.todN==='dusk'?.45:.0));v.sh.uEmis.value=Math.max(v.P.emis,this.ad*.95);
  if(d>0&&st!=='title')C.forEach((c,i)=>{if(v.cars[i]&&v.cars[i].g.visible)v.fx.car(i,c,v.cars[i],d,{seat:eye>0&&i===focus,trail:!wet&&!damp&&v.sh.uNight.value>.2?(c.spd>9?sm(9,24,c.spd):0)*(v.todN==='night'?.75:.2)*(drive&&i===0?0:1):0});});
  if((wet||damp)&&d>0)C.forEach((car,i)=>{
   const flow=U.runoffCars.value,j=2*i;
   const air=cl(car.spd/36,0,1);
   flow.setComponent(j,flow.getComponent(j)-d*(.42*air*air+.014*(car.ax||0)));
   flow.setComponent(j+1,flow.getComponent(j+1)+d*.07*v.fx.side[i]);
  });
  if(v.gauge&&(cam.mode==='cockpit'||eye))v.gauge.draw(a.rpm,a.spd*3.6*AR.show,a.sp.eng.red,cab&&!this.ng?0:a.rev?-1:a.gear,a.boost||0,drive?a.lamp:0,(a.lampT||0)/.95);
  // Evaluate both actors once. An outside shot may switch directly
  // to either seat midway through a catch, a shift or a sip.
  const occupied=drive||st==='replay'||st==='intro'||st==='board'||st==='finish'||st==='coast'||st==='result';
  const drivers=occupied?C.map((car,i)=>
   car&&(!this.only||!i)&&(i||st!=='board'&&!this.foot)?{...this.cabI(car,i),dt:d}:null):null;
  if(st==='intro'&&cab)cab={...drivers[0],...cab};
  const inside=(drive?cam.inside:cam.mode==='cockpit')&&(drive||st==='replay'&&this.rin);
  if(v.train){const c=C[focus]||a;v.train.step(d,{st,t:this.sinceGo(),s:this.t.up?this.t.L-c.s:c.s,v:c.spd||0});}
  if(pedestrian){
   // Crosswinds still reach part way into an open arcade. Rain beads
   // and shoe sounds follow the actual height and cover of the walk.
   const exposure=1-sm(.24,.83,arcade)
   pedestrian.conditions.underRoof=arcade>.62
   pedestrian.street(now,rain*exposure,U.roadWet.value*exposure,v.P?.snow,v.sh.uNight.value,
    v.sh.uSunDir.value.y,U.thunder>=0,!!v.train?.blow?.length,Math.max(cover,.78*arcade),this.nowT)
  }
  if(this.hv)this.hv.update(st==='title'||st==='garage'?0:d,this.hu?this.race.hunt:null,C,{seat:eye===2&&drive});
  v.frame(book?book.hide(poses):poses,Math.max(d,1e-4),{ink:book,hands:!si&&!(this.pk_?.k>.35&&this.pk_.y>.5&&drive)/* he looks out of the other window: what his hands do on the wheel is behind him */,hideDrv,cut,mb:this.o.mb===0?0:mb,focus,lod:st==='title'||st==='board'||this.foot?0:undefined,shLod:st==='board'||this.foot?0:undefined,fullReflect:cut&&!this.o.fast,cabin:cab||(inside?drivers[seatIndex]:null),drivers,game:!book&&!(this.hu&&st!=='race')&&(st==='race'||st==='finish'||st==='coast'||st==='replay'||st==='intro')?this:null});
  if(book){if(!v.quiet&&!book.probing)book.show();return;}
  if(!this.only&&!this.hu)this.rivalCut?.frame(this);
  if(eye===2&&(drive||st==='replay')&&v.cabin){
   const time=st==='grid'?this.stT-3.6:st==='replay'?this.pl.t-this.rec.start:this.race.time;
   const gesture=staged?jawTime:relight||moving||((handsFree&&jawTime<3.45)?jawTime:0);
   this.lastCue=driverCues(this.lastCue,v.cabin,C[focus],time,gesture,e=>this.emit('ev',{...e,w:focus}));
  }else this.lastCue=null;
 }

}
