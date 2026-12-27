// Simulation-clock gestures. Replay stores the action and its local
// time, including the interrupted part, so a camera cut cannot restart it.
export const activities=['','drink','pop','meal','beat','cuff','offer','retrieve','unwrap'];
// Shared by inventory, animated props, replay and driver audio.
export const DRAW={lips:.93,held:1.8,wait:2.85,taken:3.7,exhale:4.02,home:4.53,end:6.72};
export const BETEL={rolls:6,juice:.955,release:1.025,land:1.235,bite:1.62};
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
function sharpTurn(c,seconds){
 const tr=c.tr;
 if(!tr?.k||c.spd<6)return false;
 const limit=Math.max(.012,5.8/(c.spd*c.spd));
 for(let d=0;d<=c.spd*seconds;d+=3)
  if(Math.abs(tr.at(tr.k,c.s+d))>limit)return true;
 return false;
}

function carry(c,s,t,h,steady,urgent){
 const id=c.sp.id,lips=transferTimes[id].lips,span=lips+takeTime;
 const at=c.actTime;
 const returnNow=urgent||s.bend;
 if(c.activity==='drink'){
  if(returnNow||c.actExit){
   c.actExit=Math.min(1,c.actExit+h/(urgent?.29:.48));
   if(c.actExit<1)return;
  }else if((c.actTime+=h)<duration.drink)return;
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
  if(s.settle<.36)return;
  s.settle=0;
  if(s.cornerOnly){c.activity='retrieve';c.actTime=takeTime+h;return;}
 }
 const speed=returnNow&&at<stop?(urgent?4:2.15):1;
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
   s.bend=sharpTurn(c,1.95);
  }
  if(exchanging(active)){
   carry(c,s,t,h,steady,urgent);return;
  }
  if(!active&&id==='okami'&&s.bend&&steady&&t>1){
   s.cornerOnly=true;c.activity='offer';c.actTime=0;return;
  }
 }
 // Finish the cup -> fresh roll sequence before an optional drink or cuff.
 if(!active&&id==='rusa'&&c.spits>c.bites&&c.spits<BETEL.rolls)return;
 // The first drink can wait for the short ventilation cycle after
 // lighting up. Offering the cigarette before a corner still wins.
 if(!active&&id==='okami'&&c.response&&!c.response.used&&t<c.response.due+3.2)return;
 if(t<s.due||!active&&reservedForWindow(c,t))return;
 if(!active){
  if(c.handRoutine?.ashDue&&t>=c.handRoutine.ashDue-(kind==='drink'?9:1)&&t<c.handRoutine.due-3)return;
  s.quiet=steady?s.quiet+h:0;
  if(s.quiet<.31)return;
  const tr=c.tr;
  if(tr?.k)for(let d=0;d<c.spd*1.21;d+=4)
   if(Math.abs(tr.at(tr.k,c.s+d))>Math.max(.009,6/(c.spd*c.spd))){s.quiet=.20;return;}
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
  c.actTime+=h;
  if(c.actTime<duration[kind])return;
 }
 const done=c.actTime>=(kind==='pop'?6.16:kind==='beat'||kind==='cuff'?.5:1.39);
 if(done)s.i++;
 s.due=t+(done?(kind==='cuff'?17:12):2.6);
 s.quiet=0;c.activity='';c.actTime=c.actExit=0;
}
