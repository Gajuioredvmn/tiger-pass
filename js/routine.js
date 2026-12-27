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
export function reservedForWindow(c,t){
 const s=c.response;
 return s&&(t-s.pressAt<.84||s.button>.01||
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
function bendTime(c,seconds){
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

// Wait for the right hand to leave the shifter. Estimate the next
// upshift and the length of clear road needed while accelerating.
// Check pedals every step. Rate-limit retries on a blocked stretch.
function canLift(c,s,t,exchange){
 if(t<(c.response?.stickUntil||0)-.095)return false;
 const v=Math.max(c.spd,7),a=Math.max(0,c.ax||0);
 const horizon=(exchange?1.45:1.22)+(1-pace(c))*(exchange?.77:.22);
 if(c.sp.eng&&c.gear<c.sp.gears?.length&&c.thr>.4){
  const easy=(c.easeUp||.45)+.2*c.thr;
  const up=c.asst?.arc===0?.985*(c.thr>.8?1:.80+.12*c.thr):.975+(easy-.975)*(c.calm||0);
  if(c.rpm*(1+horizon*a/v)>up*c.sp.eng.red)return false;
 }
 const tr=c.tr;
 if(!tr?.k)return true;
 if(t<(s.recheck||0))return false;
 const limit=Math.max(.007,7/(v*v));
 const span=horizon+(exchange?.21:.28);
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
  s.settle=0;
  if(s.cornerOnly){c.activity='retrieve';c.actTime=takeTime+h;return;}
 }
 const speed=returnNow&&at<stop?(urgent?4:2.15):out&&at>=stop?takeRate(c):1;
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
 if(c.roadGesture||c.flick)return;
 // Wait for the wrist to leave the door before starting a new pickup.
 if(!c.activity&&c.response&&(t-c.response.pressAt<.84||c.response.button>.01))return;
 const active=c.activity,kind=active||list[s.i%list.length];
 const held=active==='pop'&&c.actTime>=1.1&&c.actTime<=5.65;
 const urgent=c.scr||c.hs||c.shT>0||c.brk>.22||Math.abs(c.beta)>.115||
  Math.abs(c.steerA)>.151||Math.abs(c.r||0)>.52;
 const steady=!urgent&&c.spd>7&&Math.abs(c.steerA)<.078&&c.brk<.10&&Math.abs(c.r||0)<.27;
 if(transferTimes[id]){
  if(t>=(s.lookAt||0)){
   s.lookAt=t+.055;
   // Once the right hand takes the stick, look ahead just far
   // enough to put the cup back. Keep the longer warning on entry.
   const extra=active==='offer'?c.actTime-transferTimes[id].lips:
    active==='retrieve'&&c.actTime===takeTime?0:-1;
   const remaining=active==='drink'?1.36:extra>=0?
    Math.max(1.36,1.60-extra/takeRate(c)):1.95;
   const until=bendTime(c,remaining);
   s.bend=until<=remaining;
   // A late handoff is worse than keeping the current grip.
   s.canOffer=until>.8+3/Math.max(c.spd,6);
  }
  if(exchanging(active)){
   carry(c,s,t,h,steady,urgent);return;
  }
  if(!active&&id==='okami'&&steady&&t>1&&(s.bend||t<s.deferred)){
   // A turn already under way has priority. Save a missed draw for
   // the first clear exit, and let it lapse in a chain of hairpins.
   if(!s.canOffer){s.deferred=t+1.25;return;}
   if(reservedForWindow(c,t))return;
   s.deferred=0;s.cornerOnly=true;c.activity='offer';c.actTime=0;return;
  }
 }
 // Finish the cup -> fresh roll sequence before an optional drink or cuff.
 if(!active&&id==='rusa'&&c.spits<BETEL.rolls){
  // Don't occupy the only available straight with a sleeve adjustment.
  if(c.spits>c.bites||(kind==='cuff'&&t>=c.handRoutine?.due))return;
 }
 // The first drink can wait for the short ventilation cycle after
 // lighting up. Offering the cigarette before a corner still wins.
 if(!active&&id==='okami'&&c.response&&!c.response.used&&t<c.response.due+3.2)return;
 if(t<s.due||!active&&reservedForWindow(c,t))return;
 if(!active){
  if(c.handRoutine?.ashDue&&t>=c.handRoutine.ashDue-(kind==='drink'?9:1)&&t<c.handRoutine.due-3)return;
  s.quiet=steady?s.quiet+h:0;
  if(s.quiet<.31)return;
  if(!transferTimes[id]&&(kind==='drink'||kind==='meal')){
   if(!canLift(c,s,t,false))return;
  }else{
   const tr=c.tr;
   if(tr?.k)for(let d=0;d<c.spd*1.21;d+=4)
    if(Math.abs(tr.at(tr.k,c.s+d))>Math.max(.009,6/(c.spd*c.spd))){s.quiet=.20;return;}
  }
  if(kind==='drink'&&transferTimes[id]){
   if(s.bend)return;
   c.activity='offer';c.actTime=0;return;
  }
  c.activity=kind;
 }
 // Leave a lollipop between the lips through the corner, both hands free.
 if(held&&c.actTime>=5.6&&(!steady||s.bend))return;
 if((urgent&&!held)||c.actExit){
  c.actExit=Math.min(1,c.actExit+h/.31);
  if(c.actExit<1)return;
  if(kind==='pop'&&c.actTime>5.6&&c.actTime<6.16){
   c.actTime=5.6;c.actExit=0;return;
  }
 }else{
  const lifting=kind==='drink'||kind==='meal';
  c.actTime+=h*(lifting?liftRate(c,c.actTime,false):1);
  if(c.actTime<duration[kind])return;
 }
 const done=c.actTime>=(kind==='pop'?6.16:kind==='beat'||kind==='cuff'?.5:1.39);
 if(done)s.i++;
 s.due=t+(done?(kind==='cuff'?17:12):2.6);
 s.quiet=0;c.activity='';c.actTime=c.actExit=0;
}
