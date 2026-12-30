// One-on-one mountain battle: start, positions, gap, overtakes, pressure, contact, finish. Pure logic, runs headless too.
import {Car,collide,wrap} from './sim.js';import {Driver,Auto,LEVELS} from './ai.js';import {buildSpec} from './cars.js';import {Penalty,PULL,blame,push} from './penalty.js';import {Trial,mark,PRICE} from './gates.js';import {Hunt,THUG} from './hunt.js';import {Climate,Surge,coast} from './climate.js';import {Laps} from './loop.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v;export const DT=1/240;const STILL={st:0,thr:0,brk:1,hb:0,hold:true};
export const MODES={ // nobody drives for you: these only keep the tyres and the tail in check. Steering, throttle and brake are always the player's own
 easy:{n:'新手',asst:{loose:.55,line:0,steer:.95,spin:.9,tc:0,abs:1,brk:0,al:1,arc:1,mag:.85,lim:1,ga:1.65,nm:.14,wl:.75,fl:.68,bt:2.4,bh:1.1,kn:.80},auto:true,autoThr:false,cue:1},
 normal:{n:'標準',asst:{line:0,steer:.95,spin:.9,tc:0,abs:1,brk:0,al:1,arc:1,mag:.72,lim:.95,ga:1.85,nm:.20,wl:1,fl:.60,bt:3,bh:1,kn:.35},auto:true,autoThr:false,cue:1},
 expert:{n:'高手',asst:{line:0,steer:.95,spin:.9,tc:0,abs:1,brk:0,al:0,arc:1,mag:0,lim:.5,nm:.30,gx:1.06,/* nobody holds your hand, and the car gives everything it has */wl:1.3,fl:.48,bt:3.2,bh:.62},auto:false,autoThr:false,cue:0},
};
// Wet friction is applied to fresh specs before computing the AI speed profile.
function raceSpec(id,tune,rain,keep=1){
 const sp=buildSpec(id,tune);
 if(rain)for(const key of ['mu','muF','muR','aM'])if(Number.isFinite(sp[key]))sp[key]*=Math.min(1,.86*keep);
 return sp;
}
export class Race{
 constructor(track,line,o){this.t=track;this.line=line;this.o=o;const sp=raceSpec(o.car,o.tune,o.rain);sp.brkA=.50;/* a thumb's brake is gentler than the rival's foot: the braking marks lie further out */this.p=new Car(sp,track);Object.assign(this.p.asst,o.asst||MODES[o.mode||'normal'].asst);this.auto=new Auto(.14);this.autoGear=o.auto??MODES[o.mode||'normal'].auto;
  const LV=o.hunt?{...THUG,...o.hunt.lv}:LEVELS[o.level??1];this.r=new Car(raceSpec(o.rival,o.rtune||LV.tune,o.rain,o.rtune?1:LV.wet),track);this.p.rain=this.r.rain=!!o.rain;this.ai=new Driver(this.r,line,LV,o.seed??11);this.cars=[this.p,this.r];this.vSafe=line.profile(sp,.96,null,!!o.rain);
  this.time=0;this.phase='grid';this.cnt=0;this.ev=[];this.grid(o.side??1);this.lead=0;this.leadT=0;this.gap=0;this.gapT=0;this.fin=[0,0];this.over=false;this.stat={drift:0,driftBest:0,driftNow:0,perfect:0,shifts:0,walls:0,hook:0,pass:0,passed:0,top:0,near:0,clean:0,hits:0,maxG:0,over:0};this.sec=[];this.heat=0;this.stuck=0;this.away=0;this.lastPass=-9;
  /* the hidden ledger: what either driver has done wrong. Never shown; it only makes the other car run better (penalty.js) */this.pen=[new Penalty(),new Penalty()];this.pen[0].hand=!this.autoGear;this.aM=this.r.sp.aM;
  /* the bends that have to be conquered: a clock for each car (gates.js) */const G=track.kit?.gates;this.trial=[new Trial(G),new Trial(G)];
  /* against a friend: his car comes over the line (duel.js, ghost.js), no computer drives it */this.net=o.net||null;if(this.net)this.net.bind(this);
  /* somebody to be caught instead of a race (hunt.js). second: another lorry of his, further cars that belong to nobody's race */this.laps=track.loop?new Laps(track):null;this.extra=o.hunt&&o.hunt.second?[new Car(raceSpec(o.hunt.second,null,o.rain),track)]:[];this.hunt=o.hunt?new Hunt(this,o.hunt):null;
  /* 天氣：o.wx {mode 哪一種, seed, o 時鐘差幾秒, c 現成的一張天氣表}。會變的時候路慢慢濕、慢慢乾；颱風有風、有積水，海邊有浪 */const X=o.wx;this.wx=X&&(X.mode==='auto'||X.mode==='gale')?{mode:X.mode,c:X.c||new Climate(X.mode,X.seed),o:X.o||0,n:0,q:null,t:0}:null;
  this.surge=this.wx&&X.mode==='gale'&&!o.hunt?new Surge(track):null;this.r.steady=.6;this.p.steady={easy:.72,normal:.88}[o.mode||'normal']??1;if(this.wx&&X.mode==='auto')this.pairs();}
 /** does the road count as wet? */
 get rainy(){const W=this.wx;return W&&W.mode==='auto'?!!W.q&&W.q.w>.25:!!this.o?.rain;}
 /** the weather at this moment, or null when it never changes */
 air(){const W=this.wx;if(!W)return null;const t=W.t=Math.max(0,this.time)+W.o;if(--W.n<0||!W.q){W.n=7;W.q=W.c.at(t);if(W.mode==='auto')this.soak(W.q.w);}return W;}
 /** a road that gets wet by and by: how fast one can go on it dry and wet is worked out once, what lies between is mixed */
 pairs(){const A=this.ai,k0=['mu','muF','muR','aM'],P=this.p.sp,Q=this.r.sp,LV=this.o.hunt?1:this.o.rtune?1:(LEVELS[this.o.level??1].wet??1);
  this.dry=this.dry||[P,Q].map(sp=>Object.fromEntries(k0.filter(k=>Number.isFinite(sp[k])).map(k=>[k,sp[k]])));this.wetK=[.86,Math.min(1,.86*LV)];
  const look=rain=>[this.line.profile(P,.96,null,rain),A.line.profile(Q,1,null,rain),A.B?A.B.profile(Q,1,null,rain):null];this.tyres(0);const a=look(false);this.tyres(1);const b=look(true);this.two=[a,b];this.kw=-1;this.soak(this.wx.q?this.wx.q.w:0);}
 tyres(k){[this.p.sp,this.r.sp].forEach((sp,i)=>{for(const q in this.dry[i])sp[q]=this.dry[i][q]*(1-(1-this.wetK[i])*k);});this.aM=this.r.sp.aM;}
 soak(w){const k=Math.min(1,w*1.5);if(!this.two||Math.abs(k-this.kw)<.02&&(k>0&&k<1||k===this.kw))return;this.kw=k;this.tyres(k);const[a,b]=this.two,A=this.ai,mix=(i,o)=>{const x=a[i],y=b[i];if(!x)return o;if(!o||o===x||o===y||o.length!==x.length)o=new Float32Array(x.length);for(let j=0;j<x.length;j++)o[j]=x[j]+(y[j]-x[j])*k;return o;};
  this.vSafe=mix(0,this.vSafe);A.V=mix(1,A.V);if(a[2])A.VB=mix(2,A.VB);this.p.rain=this.r.rain=k>.4;}
 grid(side){// the player on the right-hand lane when side=1
  const s=this.t.start-2.6;this.p.reset(s,side*1.95);this.r.reset(s,-side*1.95);for(const c of this.cars){c.launch=1;}this.I={st:0,thr:0,brk:0,hb:0,hold:true};}
 emit(t,o){this.ev.push(Object.assign({t},o));}
 go(){this.mistake=false;this.p.cruise=false;this.phase='race';this.time=0;const r=this.p.rpm,e=this.p.sp.eng;// launch quality from the rev counter
  const best=e.red*(this.p.sp.drive==='AWD'?.72:.60);const q=Math.abs(r-best)/e.red;this.launchQ=q<.055?2:q<.14?1:0;this.emit('go',{q:this.launchQ,rpm:r});this.p.launchQ=this.launchQ;if(!this.launchQ)this.pen[0].take('launch');}
 /** I = player's pedals; returns nothing, fills this.ev */
 step(dt,I){const p=this.p,r=this.r,racing=this.phase==='race'||this.phase==='after';
  const W=this.air(),q=W&&W.q;for(const car of this.cars){car.rainTime=(q?q.w>.015:this.o.rain)?Math.max(0,this.time):null;car.wl=q?q.w:1;car.sky=q&&q.g>.01?W:null;if(!car.sky&&car.wind&&!this.t.gale)car.wind=0;car.clock=Math.max(0,this.time);}
  if(this.surge&&racing)this.surge.step(dt,this.time,this.cars,q.g,this.ev);
  // ---- player -----
  const Q=this.I;Q.st=I.st;Q.steeringHeld=I.steeringHeld??!!I.touch?.on;Q.thr=I.thr;Q.brk=I.brk;Q.own=I.brk;/* his own foot: only that puts it in reverse */Q.hb=I.hb;Q.hold=!racing;Q.launchHold=!racing;
  if(!racing){// hold the car, let the engine sing; a soft limiter for launch
   p.step(dt,Q);const e=r.sp.eng;const want=this.cnt>0?.62+.05*Math.sin(this.time*9):.12;if(this.net&&this.net.ghost.step(this.time,dt)){this.net.due(this.time);return this.flush();}this.gI=this.gI||{};Object.assign(this.gI,{st:0,thr:r.rpm<e.red*want?.55:0,brk:0,hb:0,hold:true,launchHold:true});r.step(dt,this.gI);if(!this.net)this.time+=dt;return this.flush();}
  this.time+=dt;const A=p.asst;
  if(A.brk>0&&this.phase==='race'){const v=p.spd,vs=this.t.at(this.vSafe,p.s+v*.32);const over=v-vs*1.02;if(over>0)Q.brk=Math.max(Q.brk,cl(over*.16*A.brk,0,.75));if(Q.brk>.1&&I.brk<.05)Q.thr=0;}
  if(this.time<1.6&&this.launchQ===2)Q.thr=Math.min(Q.thr,1);
  if(this.phase==='race'&&I.thr<.05&&p.spd<2.4)Q.brk=Math.max(Q.brk,.4);// no gas, no go: it stands where you leave it
  if(this.hunt)this.hunt.feet(dt,Q);else if(this.phase==='after'){if(this.fin[0]){Q.thr=0;Q.brk=p.s>this.t.L-70?1:.28;}else{/* the other one is home already: roll down after him */const v=p.spd,w=this.t.at(this.vSafe,p.s+v*.9)*.72;Q.thr=cl((w-v)*.25,0,.6);Q.brk=cl((v-w*1.06)*.12,0,.5);}Q.hb=0;p.asst.line=1;/* the race is over and the film runs: now, and only now, the car keeps to the road by itself */{const v=Math.max(p.spd,4),cap=Math.min(p.sp.aM*9.81/v,v/4.6),s=p.s+v*.3;Q.st=cl((v*this.t.at(this.t.k,s)-wrap(p.psi-this.t.th_(s))*2.4-cl(p.d,-2,2)*.25)/cap,-.7,.7);}if(p.spd<1)Q.hold=true;}
  if((this.autoGear||this.phase==='after')&&!(p.wait>0)&&!p.hs&&!p.rev){const g=this.auto.step(dt,p,Q.thr,Q.brk);if(g)p.shift(g,false);}
  const ps=p.s;p.step(dt,Q);
  // ---- rival -----
  let J;if(this.solo){/* one bend, over and over: nobody else is on the road */this.gaps();r.step(dt,STILL);r.ev.length=0;}else if(this.net){this.gaps();this.net.ghost.step(this.time,dt);this.net.due(this.time);}else if(this.hunt&&this.hunt.play.drive){this.gaps();this.hunt.play.drive(this.hunt,dt);}else if(this.hunt){const H=this.hunt;H.think(dt);J=this.ai.step(dt,p);if(H.phase==='stop'||H.phase==='held'){r.step(dt,H.wreck(dt,J));H.slide(dt);}else r.step(dt,J);}else{this.strategy(dt);if(this.phase==='after'&&this.fin[1]){J=this.endI||(this.endI={st:0,thr:0,brk:.28,hb:0});r.asst.line=1;J.brk=r.s>this.t.L-90?1:.28;const g=this.ai.auto.step(dt,r,0,J.brk);if(g)r.shift(g,false);if(r.spd<1)J.hold=true;}else J=this.ai.step(dt,p);r.step(dt,J);}
  // ---- contact -----
  const who=Math.abs(p.s-r.s)<7?blame(p,r,this.t):-1,v0=Math.hypot(p.vx,p.vz),b0=this.net&&[r.vx,r.vz,r.r,r.x,r.z],h=collide(p,r);if(h&&h.v>.5&&who>=0&&this.phase==='race'&&!(who&&this.net)){this.pen[who].knock('ram',h.v);if(h.v>1.2)this.trial[who].spoil(2);}
  if(h&&b0){const d=[r.vx-b0[0],r.vz-b0[1],r.r-b0[2]];this.net.ghost.knock(this.time,d[0],d[1],d[2],r.x-b0[3],r.z-b0[4]);this.net.touch(this.time,h,who,d);}
  for(const q of this.extra){const h2=q.heavy&&q.heavy.gone?null:collide(p,q);if(h2)this.hunt.play.touch(this.hunt,q,h2);}
  if(h&&h.v>1.4)for(const c of this.cars)c.dent(h.x,h.z,h.v*.085);
  // the player is nudged, not stopped: half of what the knock took comes off, and over half a second
  if(h&&h.v>.3&&p.asst.lim>0){const v1=Math.hypot(p.vx,p.vz),l=v0-v1;if(l>.15&&v1>1){const k=v0*.995/v1;p.vx*=k;p.vz*=k;p.ease(v0*.995,v0-Math.min(7,l*.5));}}
this.hT=(this.hT||0)-dt;if(h&&h.v>.30&&(this.hT<=0||h.v>1.5+(this.hV||0))){this.stat.hits++;this.emit('hit',h);this.hT=.28;this.hV=h.v;}
  if(this.net){const b=this.net.bump(this.time);if(b){/* he felt a knock that this phone did not see */p.vx+=b.d[0];p.vz+=b.d[1];p.r=cl(p.r+b.d[2],-2.6,2.6);const v1=Math.hypot(p.vx,p.vz);if(v0-v1>.3)p.ease(v0*.995,v0-Math.min(7,(v0-v1)*.5));if(b.who===0&&this.phase==='race')this.pen[0].knock('ram',b.v);this.stat.hits++;this.emit('hit',{v:b.v,x:b.x,z:b.z});this.hT=.28;this.hV=b.v;}}
  // ---- slipstream -----
  for(const[a,b]of[[p,r],[r,p]]){const ds=b.s-a.s,dd=Math.abs(b.d-a.d);const q=ds>3&&ds<34&&dd<1.5&&a.spd>16?(1-(ds-3)/31)*(1-dd/1.5):0;a.draft+=(Math.min(1,q*1.5)-a.draft)*Math.min(1,dt*2.5);}
  if(this.solo){this.gates();this.rescue(dt,I);this.flush();p.cruise=false;return;}
  if(this.hunt){this.flush();this.hunt.step(dt,h);this.stat.top=Math.max(this.stat.top,p.spd);if(this.hunt.on)this.rescue(dt,I);p.cruise=false;return;}
  this.owe(dt);this.score(dt,I,ps);if(this.phase==='race'||this.phase==='after')this.gates();
  if(this.phase==='after'){
   for(let i=0;i<2;i++)if(this.fin[i])this.runout(this.cars[i],i);
  }
  this.rescue(dt,I);this.flush();this.posture();}
 /** the line is gone or the race is run: the other car is driven on this phone from here on */
 release(ai){if(!this.net)return;this.net.ghost.wake();this.net=null;if(ai){this.pen[1]=new Penalty();this.ai.t=0;}}
 // The timed race ends at the nose crossing. The film continues on a
 // short stretch of real road. Limit v² by the remaining stopping distance
 // after contact response, leaving room for the other car and cameras.
 runout(c,i){
  const remaining=this.t.L-(i===this.winner?32:42)-c.s;
  const speed=Math.hypot(c.vx,c.vz);
  const stops=this.stops??=[];
  const decel=stops[i]??=Math.max(6,speed*speed/(2*Math.max(1,remaining)));
  const cap=Math.sqrt(2*decel*Math.max(0,remaining));
  if(speed>cap){
   const scale=cap/speed;
   c.vx*=scale;c.vz*=scale;c.spd=cap;
   for(const wheel of c.w)wheel.om*=scale;
  }
 }
 // The whole car must clear the rival. A small deadband prevents flicker
 // when the gap fluctuates. A clean drift is not a driving error.
 posture(){
  const p=this.p,r=this.r;
  if(p.scr>0||this.stat.walls||this.stat.hits||Math.abs(wrap(p.psi-this.t.th_(p.s)))>1.65)
   this.mistake=true;
  const clear=(p.sp.L+r.sp.L)*.5+(p.cruise?.25:1);
  p.cruise=!this.rainy&&this.phase==='race'&&!this.mistake&&p.s-r.s>clear;
 }
 flush(){for(const[c,w]of[[this.p,0],[this.r,1]]){for(const e of c.ev){e.w=w;this.ev.push(e);if(this.phase==='race'&&!(w&&this.net))this.pen[w].event(e,c);if(e.t==='wall'&&e.v>1.2)this.trial[w].spoil(1);if(!w){if(e.t==='wall')this.stat.walls++;if(e.t==='shift'&&e.manual){if(e.q===0)this.mistake=true;this.stat.shifts++;if(e.q===2)this.stat.perfect++;}}}c.ev.length=0;}}
 /** through the bends that have to be conquered. The one who takes them well gets on the other's nerves */
 gates(){for(let w=0;w<2;w++){const T=this.trial[w];if(this.pen[w].spun){this.pen[w].spun=0;T.spoil(8);}const e=T.step(this.cars[w],this.time);this.pen[w].k=T.in?PRICE:1;if(!e)continue;e.q=e.st==='out'?mark(e.g,e,this.rainy):0;if(e.st==='out')T.got[e.i].q=e.q;
   if(e.st==='out'&&!w&&!this.net&&e.q>1)this.ai.press=Math.min(1.4,this.ai.press+.26);this.emit('gate',{w,st:e.st,i:e.i,g:e.g,q:e.q,sec:e.t,clean:e.clean,lo:e.lo,ang:e.ang});
   if(e.st==='out'){const o=this.trial[1-w].got[e.i];if(o)this.emit('gatevs',{i:e.i,g:e.g,d:this.trial[1].got[e.i].t-this.trial[0].got[e.i].t});}}}
 /** take one bend out of the road (單練): the car comes rolling towards it, everything else stays as it is, the clock too */
 drill(i){const g=this.t.kit.gates[i],p=this.p,s=Math.max(this.t.start+6,g.a-135),v=Math.min(this.t.at(this.vSafe,s),this.t.at(this.vSafe,s+30),24)*.86;this.solo=true;this.phase='race';this.r.reset(26,-2,0);p.reset(s,this.t.at(this.t.hr,s)>3?1.7:0,v);p.ev.length=this.ev.length=0;p.cruise=false;const T=this.trial[0]=new Trial(this.t.kit.gates);T.i=i;this.pen[0]=new Penalty();this.pen[0].hand=!this.autoGear;}
 /** mistakes are paid for in distance: the account of the one is the other one's pace */
 owe(dt){const[P,Q]=this.pen,r=this.r;if(this.net){/* his phone does the same with mine */if(this.phase==='race'){P.step(dt,this.p,this.t);Q.score=this.net.ghost.score;Q.ease(dt);push(this.p,PULL.friend*Q.edge,dt);}return;}if(this.phase!=='race'){r.sp.aM=this.aM;this.pull=0;return;}P.step(dt,this.p,this.t);Q.step(dt,r,this.t);
  const far=PULL.far[this.ai.lv.id],e=this.pull=P.edge*PULL.level[this.ai.lv.id]*cl((far+this.gapT)/3,0,1);r.sp.aM=this.aM*(1+PULL.grip*e);push(r,PULL.push*e,dt);
  if(P.new){const n=P.new;P.new=null;if(n.kind!=='lean'&&n.pts>=3)this.emit('slip',{kind:n.kind});}}
 // the rival's racecraft: where to put the car, when to attack, when to crack
 gaps(){const p=this.p,r=this.r;this.gap=p.s-r.s;this.gapT=this.gap/Math.max(8,(p.spd+r.spd)/2);}
 strategy(dt){this.gaps();const p=this.p,r=this.r,D=this.ai,L=this.line,t=this.t;const ds=p.s-r.s,g=Math.abs(ds);
  const lv=D.lv;// commitment follows the fight: a rival left behind digs deeper, one far ahead relaxes
  // The strongest driver stays on pace even with a clear lead.
  const f=this.o.rubber??1;
  const chase=f*cl((this.gapT-.4)/2.6,0,1);
  const owed=this.pull||0,lead=f*cl((-this.gapT-lv.wait)/lv.span,0,1)*(1-cl(owed*2.2,0,1));/* he does not wait for one who keeps hitting things */
  const gain=1+lv.dig*chase-lv.slow*lead;
  const ease=lv.rest*lead;
  D.gain+=(gain*(1+PULL.grip*owed)-D.gain)*Math.min(1,dt*.8);
  D.ease=(D.ease||0)+(ease-(D.ease||0))*Math.min(1,dt*.8);
  // pressure
  const close=ds<0&&g<11;if(close&&r.spd>10&&lv.nerve<1)D.press=Math.min(1.4,D.press+dt*(.115+.10*(1-g/11))*(1.35-lv.nerve)*(p.head?1:1));else D.press=Math.max(0,D.press-dt*.05);
  D.cool-=dt;const own=lv.slip&&ds<3&&g<45&&D.rnd()<lv.slip*dt/60;/* one who overdoes it needs nobody on his tail to get it wrong */
  if(D.cool<=0&&!D.mist&&r.spd>14&&(own||D.press>.62+.3*lv.nerve)){const k=own?.2:D.rnd();D.mist=k<.45?'late':k<.8?'wide':'wobble';D.mistT=1.6+D.rnd()*.8;D.press*=.35;this.emit('crack',{kind:D.mist});}
  // lateral plan
  let off=0,shut=false;const s=r.s;const hw=(d,q)=>d<0?t.at(t.hl,q):t.at(t.hr,q);const wd=c=>Math.abs(Math.sin(c.beta))*c.sp.L*.42;/* a car lying across the road takes more of it: he leaves room for that */const W=(r.sp.W+p.sp.W)/2+wd(p)+wd(r)*.6;let tight=0;
  // next significant bend
  let kc=0,dist=999;for(let q=4;q<150;q+=4){const k=t.at(t.k,s+q);if(Math.abs(k)>.009){kc=k;dist=q;break;}}
  const inner=Math.sign(kc);
  const closing=Math.max(0,r.spd-p.spd);
  const pullOut=Math.min(30,14+1.45*closing+lv.late*5);
  if(ds < -5 || ds>pullOut+3 || this.phase!=='race')D.passSide=0;
  // Only risk a later braking point while being chased, before turn-in.
  D.brakeRisk=close&&g>4.8&&dist>12&&dist<62&&r.spd>13?
   cl((D.press-.16)*1.5,0,1)*(1-.56*lv.nerve)*(this.rainy?.48:1):0;
  if(ds<-2&&ds>-26&&p.spd>r.spd-1.5&&this.phase==='race'){// defending: cover the inside before the braking point, but keep a sane line in the bend itself
    shut=true;
    // never swerve into a car that is already alongside
    if(ds>-5.2&&Math.sign(p.d-r.d)===Math.sign(off)&&Math.abs(p.d-r.d)<W+.9)off=0;D.state='defend';}
  else if(ds>=-2&&ds<30&&this.phase==='race'){D.state='attack';// chasing: sit in the tow, then pull to the free side
    if(ds>1.5&&ds<pullOut){
     // Check both lanes through the catch point. Prefer the inside only
     // when the entire car will fit, and commit instead of zigzagging.
     const next=s+cl(ds+r.spd*.48,9,48),need=W+.40+(this.rainy?.18:0);
     const ld=D.lat(s+6);
     let best=-Infinity,side=0;
     for(const dir of [-1,1]){
      const lane=p.d+dir*need;
      // Require room through the exit too. An outside pass can carry
      // more speed if the inside closes before the two cars clear.
      let limit=Infinity;
      const end=next+cl(r.spd*.32,4,13);
      for(let q=s+4;q<end;q+=3)limit=Math.min(limit,hw(dir,q));
      limit=Math.min(limit,hw(dir,end))-r.sp.W/2-.32-wd(r)*.35;
      const space=limit-dir*lane;
      if(space<0)continue;
      const score=Math.min(1,space)-.5*Math.abs(lane-r.d)
       +(dir===inner&&dist<70?lv.late:dir===-inner&&dist<42&&closing>1?.32:0)+(D.passSide===dir?2:0);
      if(score>best){side=dir;best=score;}
     }
     if(side&&(closing>.4||ds<7||D.passSide||(dist<70&&side===inner&&lv.late>.3))){
      D.passSide=side;
      off=cl(p.d+side*need-ld,-5,5);
     }else off=cl((p.d-ld)*.35,-1,1);
    }}
  else D.state='line';
  D.door(shut,dist,dt);
  // side by side: keep a car's width
  if(g<5.0&&this.phase==='race'){const sg=Math.sign(r.d-p.d)||D.passSide||1;const need=W+.32+(this.rainy?.13:0)+cl(Math.abs(kc)*5,0,.20);const want=p.d+sg*need;const ld=D.lat(s+5);const lim=Math.min(hw(sg,s+4),hw(sg,s+cl(r.spd*.43,5,16)))-r.sp.W/2-.22;const tgt=cl(want,-lim,lim);tight=Math.max(0,Math.abs(want)-lim);const cur=ld+D.off;if((sg>0&&cur<tgt)||(sg<0&&cur>tgt))off=cl(tgt-ld,-5,5);D.side=sg;}else D.side=0;
  D.offT=off;
  // lift slightly instead of ramming the car ahead
  D.block=0;if(ds>0&&closing>0&&Math.abs(p.d-r.d)<W+.1){
   const room=ds-(p.sp.L+r.sp.L)/2;
   const stopping=closing*.28+closing*closing/20+.7;
   if(room<stopping)D.block=cl(.14+(stopping-room)*.4,0,1);
  }
  // no room beside a car that is sideways: he backs out of it rather than leaning on it
  if(tight>.15&&ds>-1.8&&ds<6&&this.phase==='race')D.block=Math.max(D.block,cl(tight*.55,.12,.5));}
 score(dt,I,ps){const p=this.p,r=this.r,S=this.stat,t=this.t;S.top=Math.max(S.top,p.spd);const G=Math.hypot(p.ax,p.ay)/9.81;S.maxG=Math.max(S.maxG,G);
  // style: angle x speed x time, more when close to the wall or the rival
  const ang=Math.abs(p.beta);if(ang>.17&&p.spd>8&&p.wallT<=0){const lim=t.lim(p.s,p.d>0)-Math.abs(p.d)-p.sp.W/2;const nr=lim<.7?1.6:1;const pr=Math.abs(this.gap)<9?1.35:1;S.driftNow+=dt*p.spd*Math.min(1,ang/.6)*10*nr*pr;S.driftT=.7;}else if(S.driftNow>0){S.driftT-=dt;if(p.wallT>0)S.driftT=0,S.driftNow*=.3;if(S.driftT<=0){const v=Math.round(S.driftNow);if(v>60){S.drift+=v;S.driftBest=Math.max(S.driftBest,v);this.emit('drift',{v});}S.driftNow=0;}}
  if(p.hook>0)S.hook+=dt;if(p.over>.3)S.over+=dt;if(this.gap<0&&this.gap>-14)S.near+=dt;
  // lead changes
  const L=p.s>r.s+.6?0:r.s>p.s+.6?1:this.lead;if(this.phase==='race'&&this.time>2){if(L!==this.lead){this.leadT+=dt;if(this.leadT>.18){this.lead=L;this.leadT=0;if(this.time-this.lastPass>1.2){if(L===0)S.pass++;else S.passed++;this.lastPass=this.time;this.emit(L===0?'pass':'passed',{s:p.s});}}}else this.leadT=0;}else if(this.time<=2)this.lead=p.s>=r.s?0:1;
  // round and round
  if(this.laps)for(let i=0;i<2;i++){const e=this.laps.step(i,this.cars[i].s+this.cars[i].sp.L/2,this.time);if(e)this.emit('lap',e);}
  // sector splits
  const sp=t.kit?.sec||[1000,1800,2700,3480];const n=this.sec.length;if(n<sp.length&&p.s>=sp[n]&&ps<sp[n]){this.sec.push(this.time);this.emit('split',{i:n,gap:this.gapT});}
  // finish
  if(this.net){this.settle(t.finish);return;}
  if(this.phase==='race'||this.phase==='after'){const F=t.finish;[p,r].forEach((c,i)=>{const nose=c.s+c.sp.L/2;if(!this.fin[i]&&nose>=F){this.fin[i]=this.time-(nose-F)/Math.max(1,c.spd);if(this.phase==='race'){this.phase='after';this.winner=i;this.emit('finish',{w:i,time:this.fin[i]});}else this.emit('second',{w:i,time:this.fin[i],diff:this.fin[i]-this.fin[1-i]});}});
   if(this.phase==='race'){this.away=(Math.abs(this.gapT)>15&&Math.abs(this.gap)>240)?this.away+dt:0;if(this.away>1.5){this.phase='after';this.winner=this.gap>0?0:1;this.gapWin=true;this.fin[this.winner]=this.time;this.emit('finish',{w:this.winner,time:this.time,far:true});}}}}
 /** two phones, one winner: my own time is mine to take, his comes from him, and nobody has won before the other one can be shown not to have */
 settle(F){const p=this.p,N=this.net;if(this.phase!=='race')return;const nose=p.s+p.sp.L/2;if(!this.fin[0]&&nose>=F){this.fin[0]=this.time-(nose-F)/Math.max(1,p.spd);N.mine(this.fin[0]);}
  if(!this.fin[1]&&N.his)this.fin[1]=N.his;const a=this.fin[0],b=this.fin[1];let w=-1,far=false;if(a&&b)w=a<b||a===b&&N.host?0:1;else if(b)w=1;else if(a&&(N.heard()>=a||this.time>a+.9))w=0;
  else if(!a&&N.far!==null){w=N.far;far=true;}
  else if(N.host&&!a){this.away=Math.abs(this.gapT)>15&&Math.abs(this.gap)>240?this.away+1:0;if(this.away>360){w=this.gap>0?0:1;far=true;N.tooFar(w);}}
  if(w<0)return;this.phase='after';this.winner=w;this.gapWin=far;if(far)this.fin[w]=this.time;this.emit('finish',{w,time:this.fin[w],far});N.done(w);this.release();}
 rescue(dt,I){// put a hopelessly parked car back on the road
  for(const[c,i]of this.net||this.solo?[[this.p,0]]:[[this.p,0],[this.r,1]]){const he=Math.abs(wrap(c.psi-this.t.th_(c.s)));const bad=c.free||c.offR?c.spd<.5&&I.thr>.4:(c.spd<1.6&&(i||I.thr>.3))||(he>1.75&&c.spd<9);c.stk=bad&&this.phase==='race'&&this.time>4?(c.stk||0)+dt:0;if(c.stk>(i?1.5:c.free||c.offR?5:2.0)){c.stk=0;this.respawn(i);}}}
 respawn(i){
  const c=this.cars[i],o=this.cars[1-i]
  let s=Math.max(this.t.start,c.s-2),d=0
  if(!i&&c.tr?.root&&this.findRoad){
   const q=this.findRoad(c.s-2,c.d)
   if(!q)return
   s=q.s;d=q.d
  }else if(Math.abs(o.s-s)<9)d=o.d>0?-1.7:1.7
  this.trial[i].spoil(4)
  if(this.phase==='race')this.pen[i].take('reset')
  if(i===0){this.mistake=true;this.p.cruise=false}
  c.stk=0;c.reset(s,d,7);this.emit('reset',{w:i})
 }
}
