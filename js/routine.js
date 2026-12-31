import {shiftCalm} from './mood.js'
import {steeringAngle} from './steering.js';
// Simulation-clock gestures. Replay stores the action and its local
// time, including the interrupted part, so a camera cut cannot restart it.
export const activities=['','drink','pop','meal','beat','cuff','offer','retrieve','unwrap'];
// Shared by inventory, animated props, replay and driver audio.
export const DRAW={lips:.93,held:1.8,wait:2.85,taken:3.7,exhale:4.02,home:4.53,end:6.72};
export const BETEL={rolls:6,juice:.955,release:1.025,land:1.235,bite:1.62,chew:28};
const order={
 tsubame:['drink','cuff'],kitsune:['drink','pop','cuff'],
 shihu:['meal','drink','cuff'],mikado:['beat','drink','cuff'],
 rusa:['drink','cuff'],okami:['drink','cuff']
};
const duration={drink:2.65,pop:7.2,meal:2.6,beat:2.1,cuff:1.1};
// Both hands are back on the rim at lips. The right hand takes the
// object later. Only the middle "drink" phase moves the cup.
export const transferTimes={okami:{lips:1.12},kitsune:{lips:1.86}};
export const takeTime=1.14;
// A bend can hold the candy clock at 5.60 for several seconds. Keep
// both hands on the wheel through that point, including replay rounding.
export const popPickup=5.65;
// An exchange can wait at the lips for many turns. At that stop both
// hands are back on the wheel. Include the rounded replay timestamps.
export function handsAtRim(id,kind,t,road,tapping=false){
 if(road)return id==='okami'&&road>=DRAW.held-1e-6&&road<=DRAW.wait+1e-6;
 if(!kind)return true;
 if(kind==='pop')return t>=1.86&&t<(tapping?5.55:4.72);
 if((kind!=='offer'&&kind!=='retrieve')||!transferTimes[id])return false;
 const stop=kind==='offer'?transferTimes[id].lips:takeTime;
 return Math.abs(t-stop)<1e-6;
}
export function lightingBusy(c){
 const s=c?.relight;
 return !!s?.time&&!(s.rolling&&s.time===DRAW.held);
}
export function reservedForWindow(c,t){
 const s=c.response;
 return s&&(t-s.pressAt<.84||s.button>.01||t<s.switchUntil||
  c.windowChoice&&(c.windowChoice>0)!==!!s.open&&t>=s.sprayAt+2.8);
}
const exchanging=kind=>kind==='offer'||kind==='drink'||kind==='retrieve';
export function handoff(id,kind,t){
 const timing=transferTimes[id];
 if(!timing||!exchanging(kind))return null;
 const at=timing.lips,span=at+takeTime;
 const elapsed=kind==='drink'?span:kind==='offer'?t:span-t;
 const delta=Math.abs(elapsed-at)<1e-6?0:elapsed-at;
 return {left:Math.max(0,Math.min(1,1+delta/at)),right:Math.max(0,delta),returning:kind==='retrieve'};
}

// Look ahead in seconds, sampling the actual road on both sides of
// the car. Begin returning the drink before the approach to a hairpin.
export function bendTime(c,seconds){
 const tr=c.tr;
 if(!tr?.k||c.spd<6)return Infinity;
 const limit=Math.min(.032,Math.max(.012,5.8/(c.spd*c.spd)));
 const end=c.spd*seconds;
 // Include the far edge. At town speeds three metres can be a
 // quarter of a second of the driver's return to the wheel.
 for(let d=0;d<end;d+=3)
  if(Math.abs(tr.at(tr.k,c.s+d))>limit)return d/c.spd;
 return Math.abs(tr.at(tr.k,c.s+end))>limit?seconds:Infinity;
}

// In town there is time for a leisurely pickup. At speed shorten the
// reach but keep contact, the sip itself and setting the cup down at
// their original pace. Use the same clock for cabin, mirror and replay.
const pace=c=>Math.max(0,Math.min(1,(c.spd-11)/17));
const takeRate=c=>1+.87*pace(c);
const liftRate=(c,at,quick)=>1+(quick?.75:.27)*pace(c)*Math.max(0,Math.min(1,(1.18-at)*4));

// The same estimate schedules a reach for a drink or the window.
// It never requests a gear change or changes a pedal.
export function upshiftWithin(c,seconds){
 if(!c.sp.eng||!(c.gear<c.sp.gears?.length))return false;
 const easy=(c.easeUp||.45)+.2*c.thr;
 const up=c.asst?.arc===0?.985*(c.thr>.8?1:.80+.12*c.thr):.975+(easy-.975)*shiftCalm(c,c.thr);
 const predicted=c.rpm*(1+seconds*Math.max(0,c.ax||0)/Math.max(c.spd,7));
 return predicted>up*c.sp.eng.red;
}

// Wait for the right hand to leave the shifter. Estimate the next
// upshift and the length of clear road needed while accelerating.
// Check pedals every step. Rate-limit retries on a blocked stretch.
function canLift(c,s,t,exchange,meal=false){
 const gear=c.response?.stickUntil;
 // The same right hand can follow through from the lever to the meal.
 // The left hand must wait for that wrist to secure the rim first.
 const free=c.response?.handFree??gear;
 if(exchange?t<gear-.095:t<gear||t<free-(meal?.18:0)||t<s.regrip||!exchange&&t<(s.shifted||0))return false;
 const v=Math.max(c.spd,7),a=Math.max(0,c.ax||0);
 // An overdue stop can use a shorter straight when already at
 // speed. Still reserve the whole trip to the lips and the swallow.
 const ready=pace(c),short=t-s.due>8&&ready>.72;
 const horizon=(exchange?1.45:short?(meal?1.02:1.15):1.22)+(1-ready)*(exchange?.77:.22);
 if(c.thr>.4&&upshiftWithin(c,horizon))return false;
 const tr=c.tr;
 if(!tr?.k)return true;
 if(t<(s.recheck||0))return false;
 const limit=Math.max(short?.0085:.007,7/(v*v));
 const span=horizon+(short?.12:exchange?.21:.28);
 const length=span*(v+.5*a*span);
 for(let d=0;d<=length;d+=4){
  if(Math.abs(tr.at(tr.k,c.s+d))>limit){s.recheck=t+.05;return false;}
 }
 return true;
}

function carry(c,s,t,h,steady,urgent){
 const id=c.sp.id,lips=transferTimes[id].lips,span=lips+takeTime;
 const at=c.actTime;
 const returnNow=urgent||s.bend;
 if(c.activity==='drink'){
  if(returnNow||c.actExit){
   c.actExit=Math.min(1,c.actExit+h/(urgent?.29:.48));
   if(c.actExit<1)return;
  }else if((c.actTime+=h*liftRate(c,at,true))<duration.drink)return;
  if(at>1.39)s.i++;
  c.activity='retrieve';c.actTime=c.actExit=0;
  return;
 }
 const out=c.activity==='offer',stop=out?lips:takeTime;
 // A fast approach during pickup cancels the reach. Retrace from the
 // current wrist position, never switch the object to the other hand.
 if(at>stop&&returnNow){
  if(!out)s.cornerOnly=true;
  c.activity=out?'retrieve':'offer';c.actTime=span-at;return;
 }
 const idle=at===stop;
 if(idle){
  if(reservedForWindow(c,t)){s.settle=0;return;}
  if(t<s.regrip){s.settle=0;return;}
  s.settle=steady&&!s.bend?(s.settle||0)+h:0;
  const list=order[id],pending=t>=s.due&&list[s.i%list.length]==='drink';
  if(s.settle<(pending?.11:.36))return;
  // At the stop the object is between the lips and both hands have
  // returned to the rim. A shift or a series of bends may have kept
  // the driver here for some time. Resume the pending drink from
  // this very contact, without another trip to the left hand.
  if(pending){
   if(!canLift(c,s,t,true))return;
   s.settle=0;s.cornerOnly=false;c.activity='offer';c.actTime=lips+h;return;
  }
  if(t<c.response?.handFree)return;
  s.settle=0;
  if(s.cornerOnly){c.activity='retrieve';c.actTime=takeTime+h;return;}
 }
 // Keep the empty hand moving at its natural pace until its fingers
 // curl back around the rim. A late burst as the right palm lands
 // used to skip the end of the wrist roll on a sudden countersteer.
 const returning=id==='okami'&&!out;
 const back=returning?1.28:urgent?1.86:2.04;
 const quick=at>stop-(returning?.038:.10);
 const speed=returnNow&&at<stop?(quick?3.8:back):out&&at>=stop?takeRate(c):1;
 const next=at+h*speed;
 c.actTime=at<stop?Math.min(stop,next):next;
 if(c.actTime<span)return;
 c.actTime=0;
 if(out){c.activity='drink';return;}
 c.activity='';
 s.quiet=0;s.settle=0;
 if(!s.cornerOnly)s.due=t+12;
 s.cornerOnly=false;
}

export function routine(c,t,h){
 const id=c.sp.id,list=order[id];
 if(!list)return;
 let s=c.routine;
 if(!s||s.reset!==c.resetId||t<s.last){
  s=c.routine={reset:c.resetId,due:id==='rusa'?15:id==='okami'?0:5,quiet:0,i:0};
  // Continue the countdown pose without spawning a second lollipop.
  if(id==='kitsune'&&c.activity==='unwrap'&&c.actTime>=3.44){
   s.due=0;s.i=-1;c.activity='pop';c.actTime=1.86;c.actExit=0;
  }else{c.activity='';c.actTime=c.actExit=0;}
 }
 s.last=t;
 // Reversing a hand-over-hand lock can outlast the first few frames
 // of straight steering. Let the wrist settle before a new reach.
 const angle=steeringAngle(c);
 // After a brief crossover the first hand still has to travel back.
 // At a sustained full lock both exchanges have already finished.
 if(Math.abs(angle)>2.36&&!c.shT&&!c.hs){
  if(!s.lock||angle*s.lock<0)s.lock=t*Math.sign(angle);
 }else s.lock=0;
 if(Math.abs(angle)>1.21){
  if(s.lock&&t-Math.abs(s.lock)>.78)s.caught=Math.sign(angle);
  if(s.caught*angle<=0)s.caught=0;
  s.catching=t+(s.caught?.23:.72);
  // On the slide back through centre the inside wrist may still be
  // crossing. A window press can wait, including after a long lock.
  s.switchReady=t+(s.caught?.64:1.02);
 }else s.caught=0;
 // The hand that changed gear is back on the rim before the other one leaves it.
 if(c.shT>0)s.shifted=t+.92;
 if(Math.abs(c.steerA)>.09||Math.abs(c.beta)>.115)s.regrip=Math.max(t+.49,s.catching||0);
 if(c.roadGesture||c.flick||c.relight)return;
 // Wait for the wrist to leave the door before starting a new pickup.
 if(!c.activity&&c.response&&(t-c.response.pressAt<.84||c.response.button>.01))return;
 const active=c.activity,kind=active||list[s.i%list.length];
 const held=active==='pop'&&c.actTime>=1.1&&c.actTime<=popPickup;
 const urgent=c.passing||c.scr||c.hs||c.shT>0||c.brk>.22||Math.abs(c.beta)>.115||
  Math.abs(c.steerA)>.151||Math.abs(c.r||0)>.52;
 const steady=!urgent&&c.spd>7&&Math.abs(c.steerA)<.078&&c.brk<.10&&Math.abs(c.r||0)<.27;
 const exchange=transferTimes[id]&&!c.relight;
 if(exchange){
  if(t>=(s.lookAt||0)){
   s.lookAt=t+.055;
   // Once the right hand takes the stick, look ahead just far
   // enough to put the cup back. Keep the longer warning on entry.
   const extra=active==='offer'?c.actTime-transferTimes[id].lips:
    active==='retrieve'&&c.actTime===takeTime?0:-1;
   const cupReturn=id==='okami'?1.65:1.36;
   const remaining=active==='drink'?cupReturn:extra>=0?
    Math.max(cupReturn,1.60-extra/takeRate(c)):1.95;
   const until=bendTime(c,remaining);
   s.bend=until<=remaining;
   // A late handoff is worse than keeping the current grip.
   s.canOffer=until>(id==='kitsune'?1.12:.8)+3/Math.max(c.spd,6);
  }
  if(exchanging(active)){
   carry(c,s,t,h,steady,urgent);return;
  }
  if(!active&&id==='okami'&&steady&&t>1&&(s.bend||t<s.deferred)){
   // A turn already under way has priority. Save a missed draw for
   // the first clear exit, and let it lapse in a chain of hairpins.
   if(t<(c.response?.handFree??c.response?.stickUntil)||t<s.catching)return;
   if(!s.canOffer){s.deferred=t+1.25;return;}
   if(reservedForWindow(c,t))return;
   s.deferred=0;s.cornerOnly=true;c.activity='offer';c.actTime=0;return;
  }
 }
 // Prefer a fresh roll after spitting. On a long chain of bends let
 // an overdue drink use a clear stretch while the mouth is empty.
 // The next betel action is still a bite, never another spit.
 if(!active&&id==='rusa'&&c.spits<BETEL.rolls){
  const waiting=c.spits>c.bites;
  if(waiting&&t-(c.handRoutine?.emptySince??t)<BETEL.chew*.5||
     kind==='cuff'&&(waiting||t>=c.handRoutine?.due))return;
 }
 // The first drink can wait for the short ventilation cycle after
 // lighting up. Offering the cigarette before a corner still wins.
 if(!active&&id==='okami'&&c.response&&!c.response.used&&t<c.response.due+3.2)return;
 if(t<s.due||!active&&reservedForWindow(c,t))return;
 if(!active){
  if(c.handRoutine?.ashDue&&t>=c.handRoutine.ashDue-(kind==='drink'?9:1)&&t<c.handRoutine.due-3)return;
  s.quiet=steady?s.quiet+h:0;
  const overdue=t>s.due+8;
  if(s.quiet<(overdue?.22:.31))return;
  if(!exchange&&(kind==='drink'||kind==='meal')){
   if(!canLift(c,s,t,false,kind==='meal'))return;
  }else if(!(id==='kitsune'&&kind==='drink'&&s.canOffer)){
   const tr=c.tr;
   if(tr?.k)for(let d=0;d<c.spd*1.21;d+=4)
    if(Math.abs(tr.at(tr.k,c.s+d))>Math.max(.009,6/(c.spd*c.spd))){s.quiet=.20;return;}
  }
  if(kind==='pop'&&(t<c.response?.handFree||t<s.catching))return;
  if(kind==='drink'&&exchange){
   if(t<c.response?.handFree-.075||t<s.catching||id==='kitsune'&&t<s.regrip)return;
   if(s.bend&&(id!=='kitsune'||!s.canOffer))return;
   c.activity='offer';c.actTime=0;return;
  }
  c.activity=kind;
 }
 // Leave a lollipop between the lips through the corner, both hands free.
 if(held&&c.actTime>=5.6&&(!steady||s.bend||t<s.catching||t<c.response?.handFree))return;
 if((urgent&&!held)||c.actExit){
  c.actExit=Math.min(1,c.actExit+h/.31);
  if(c.actExit<1)return;
  if(kind==='pop'&&c.actTime>5.6&&c.actTime<6.16){
   c.actTime=5.6;c.actExit=0;return;
  }
 }else{
  const lifting=kind==='drink'||kind==='meal';
  const quick=(kind==='meal'||kind==='drink'&&id==='rusa')&&t>s.due+8;
  c.actTime+=h*(lifting?liftRate(c,c.actTime,quick):1);
  if(c.actTime<duration[kind])return;
 }
 const done=c.actTime>=(kind==='pop'?6.16:kind==='beat'||kind==='cuff'?.5:kind==='meal'?1.32:1.39);
 if(done)s.i++;
 s.due=t+(done?(kind==='cuff'?17:12):2.6);
 s.quiet=0;c.activity='';c.actTime=c.actExit=0;
}
