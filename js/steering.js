// The rack is authoritative. Only the driver's column, grip and wrist
// loads are filtered. Angles are signed radians at the steering wheel.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=(a,b,v)=>{
 const t=clamp((v-a)/(b-a),0,1);
 return t*t*(3-2*t);
};
// Round both ends of a wrist stop. The angle actually displayed by
// the palm is also the basis for the next contact after a half-turn.
export function softLimit(x,lo,hi,width){
 const left=Math.max(width-Math.abs(x-lo),0),right=Math.max(width-Math.abs(x-hi),0);
 return clamp(x,lo,hi)+(left*left-right*right)/(4*width);
}
const tick=1/120;
const mix=(a,b,u)=>a+(b-a)*u;
// A critically damped release retains tendon velocity between samples.
// The same motor works on forward and reverse loads without a cut on
// sign changes. A speed limit only constrains the visual steering shaft.
function damp(p,name,target,w,h){
 const velocity=name+'V',x=p[name]-target,k=p[velocity]+w*x,e=Math.exp(-w*h);
 p[name]=target+(x+k*h)*e;
 p[velocity]=(p[velocity]-w*k*h)*e;
}
function advance(p,goal,slip,canFeed,h){
 const sign=Math.sign(p.angle),turn=Math.abs(p.angle);
 // Store corner load through the instant the rear tyres straighten.
 // A dead band avoids opening again as the rack settles on centre.
 p.memory=Math.max(slip,p.memory*Math.exp(-h*5.4));
 const left=(p.angle-goal)*sign;
 /* far round, a few degrees back are still the same grip */const unloading=canFeed&&p.memory>.14&&turn>.135&&left>(goal*sign>1.15&&sign*p.speed>-1.1?.30:.026)&&sign*p.speed<.62;
 if(unloading){
  if(!p.guide||p.glide<.08)p.guide=sign;
  p.open=Math.max(.46,p.memory,p.glide*.98);
  p.hold=.024;
 }else p.hold=Math.max(0,p.hold-h);
 const loose=canFeed&&p.hold>0?p.open:0;
 // The guiding palm follows the free one by about 30 ms. Only catch
 // when the feed ends, never in response to noise in the slip angle.
 damp(p,'glide',loose,loose>p.glide?66:32,h);
 damp(p,'sweep',p.glide,56,h);
 if(loose){
  p.charge=Math.max(p.charge,p.glide);
  p.catchAge=0;
 }else p.catchAge+=h;
 const age=p.catchAge;
 const pressure=p.charge*smooth(.005,.083,age)*(1-smooth(.085,.275,age));
 if(age>.28)p.charge=0;
 damp(p,'grab',pressure,57,h);
 const omega=54-22*p.glide,delta=p.angle-goal,k=p.speed+omega*delta;
 const decay=Math.exp(-omega*h);
 const angle=goal+(delta+k*h)*decay;
 p.speed=clamp((p.speed-omega*k*h)*decay,-20,20);
 p.angle+=clamp(angle-p.angle,-20*h,20*h);
}

// Carry a fixed-step history per driver. Interpolate the scalar joint
// controls between samples, then run IK once at the displayed pose.
// Blending elbow coordinates would shorten bones between samples.
export function wheelMotion(cab,o,dt,canFeed){
 const car=o.car,body=o.posture;
 const target=o.steer+(body?.roadKick||0);
 const slip=smooth(.056,.205,Math.abs(car?.beta||0))*smooth(5,15,car?.spd||0);
 if(!cab.column||cab.cutHands||dt===0){
  const pose={angle:cab.st,speed:0,glide:0,sweep:0,hold:0,memory:0,guide:0,grab:0,open:0,sweepV:0,glideV:0,grabV:0,charge:0,catchAge:0};
  cab.column={pose,before:{...pose},acc:0,goal:target};
  cab.spreadGrip=cab.feedAge=cab.travelSpeed=cab.feedVelocity=cab.phaseSpeed=0;
  cab.slidingTurn=cab.finishCross=cab.feeding=false;
  cab.rebase=null;cab.commitTime=0;cab.turns=0;
 }
 const state=cab.column,{pose,before}=state;
 const span=Math.min(dt,.1);
 state.acc+=span;
 while(state.acc>=tick-1e-10){
  state.acc=Math.max(0,state.acc-tick);

  const goal=mix(target,state.goal,state.acc/span);
  advance(pose,goal,slip,canFeed,tick);
 }
 state.goal=target;
 const u=state.acc/tick;
 Object.assign(before,pose);
 if(u>0)advance(before,target,slip,canFeed,tick);
 cab.st=mix(pose.angle,before.angle,u);
 cab.stVelocity=mix(pose.speed,before.speed,u);
 cab.glide=mix(pose.glide,before.glide,u);
 cab.grab=mix(pose.grab,before.grab,u);
 cab.guide=cab.spreadGrip>0&&cab.rebase?cab.rebase.side:pose.guide;
 cab.sweep=mix(pose.sweep,before.sweep,u);
}

// 超過半圈：兩隻手各換過一次，又回到原來的兩邊，從那裡接著打。turns：已經打過幾個半圈
/** where the rim is for the hands: after every half turn they are back on their own sides and begin again */
export const handTurn=cab=>cab.st-(cab.turns||0)*Math.PI;
/** the unwinding rim runs through both palms: they stay near their own places however far it still has to go */
const loosely=s=>.68*Math.sin(2*s);

export function transfer(cab,s,dt,counter,shifting,catching,actor){
 const forward=Math.sign(s),last=cab.target*forward;
 // A shallow correction still fits the starting grip. Don't ask for a
 // crossover just as the same hand needs to release the wheel.
 const demand=Math.abs(s)+counter*.50*smooth(1,1.6,Math.abs(s));
 // Nobody holds a long bend with his arms crossed: when the rim has come to rest after the first pass, the other hand follows and takes hold on its own side.
 cab.crossed=last===1&&cab.phase===forward&&Math.abs(cab.stVelocity||0)<1.6?(cab.crossed||0)+Math.min(dt,.1):last===2?cab.crossed||0:0;
 const rested=cab.crossed>.20;
 /* half a turn round already: he lets the rim come further before he crosses again */const first=cab.turns?last>=1?1.34:1.64:last>=1?1.02:1.30,second=last===2?(rested?1.36:2.06):rested?1.46:2.36;
 const blocked=shifting||catching||cab.reach>.03;
 const goal=cab.column.goal-(cab.turns||0)*Math.PI,far=Math.sign(cab.phase);
 // Past the reach of the second grip he begins again from the new sides. Coming home over a full turn he does so as the rim gets there.
 const home=cab.turns&&Math.abs(cab.column.goal)<1.2;
 if(Math.abs(cab.phase)===2&&!blocked&&far*s>(home?2.1:3.85)&&far*goal>(home?1.9:3.85)){
  const actual=softLimit(far*cab.travel,1.62,4.08,.16);
  if(Math.abs(actual-far*cab.travel)>.04)cab.feedVelocity=0;
  cab.guide=far;cab.finishCross=false;cab.commitTime=0;
  cab.travel=far*(actual-Math.PI);
  cab.phase=cab.target=cab.phaseSpeed=0;
  cab.turns=(cab.turns||0)+far;
  s-=far*Math.PI;
  cab.rebase={side:far,angle:far*Math.max(.1,Math.abs(s)),travel:cab.travel};
  cab.spreadGrip=1;cab.feedAge=0;
  cab.travelSpeed=cab.feedVelocity;
  return transfer(cab,s,dt,counter,shifting,catching,actor);
 }
 // A gear change or a slide in the middle of a held bend: both hands are on their own sides already, so that is where they go on from. To forget
 // the half turn here would make him cross his arms all over again, bend after bend.
 if(Math.abs(cab.phase)===2&&far*goal>1.52&&far*s>1.52&&(blocked||cab.finishCross||cab.glide>.14&&far*cab.guide>0)){
  const actual=softLimit(far*cab.travel,1.62,4.08,.16),next=s-far*Math.PI;
  cab.guide=far;cab.finishCross=false;cab.commitTime=0;cab.travel=far*(actual-Math.PI);cab.phase=cab.target=cab.phaseSpeed=0;cab.turns=(cab.turns||0)+far;cab.crossed=0;
  cab.rebase={side:far,angle:(next<0?-1:1)*Math.max(.1,Math.abs(next)),travel:cab.travel};cab.spreadGrip=1;cab.feedAge=0;cab.travelSpeed=cab.feedVelocity;
  return transfer(cab,next,dt,counter,shifting,catching,actor);
 }
 if(cab.turns&&!cab.phase&&cab.feeding&&Math.abs(s)>Math.PI/2){
  const back=Math.sign(s);
  cab.turns+=back;
  return transfer(cab,s-back*Math.PI,dt,counter,shifting,catching,actor);
 }
 // Keep the thumb on the leather through a short correction. Confirm
 // the hand-over only if the load persists, or the next grip is already
 // needed. On a slide there is no delay in releasing the wheel.
 const same=Math.sign(cab.commitTime)===forward;
 cab.commitTime=blocked||demand<(cab.turns?1.60:1.27)?0:
  forward*((same?Math.abs(cab.commitTime):0)+Math.min(dt,.1));
 const commit=last>=1||Math.abs(cab.commitTime)>.078||demand>1.70||counter>.2;
 // After two exchanges the wrists are back on their own sides. On
 // release unwrap the half turn in grip space, leaving both hands
 // exactly where they were. Never cross back over a free-spinning rim.
 const unloading=cab.phase*goal<.8;
 if(Math.abs(cab.phase)===2&&(blocked||unloading||cab.finishCross||cab.glide>.14&&cab.phase*cab.guide>0)){
  cab.guide=Math.sign(cab.phase);cab.finishCross=false;
  // During a quick countersteer the column can outrun the last hand.
  // Rebase the contact, not the hidden travel beyond the wrist stop.
  const actual=softLimit(cab.guide*cab.travel,1.62,4.08,.16);
  if(Math.abs(actual-cab.guide*cab.travel)>.04)cab.feedVelocity=0;
  cab.travel=cab.guide*(actual-Math.PI);
  cab.phase=cab.target=cab.phaseSpeed=0;
  cab.rebase={side:cab.guide,angle:cab.guide*Math.max(.1,Math.abs(s)),travel:cab.travel};
  cab.spreadGrip=1;
  cab.feedAge=0;
  cab.travelSpeed=cab.feedVelocity;
 }
 // A return after the second hand has left the wheel must finish that
 // crossing, even when tyre grip returns before the hand lands.
 cab.finishCross=Math.abs(cab.phase)>1&&!blocked&&(cab.finishCross||cab.glide>.13);
 const feeding=cab.glide>.13||cab.spreadGrip>.26||cab.finishCross;
 // Once the column starts sliding, follow a fraction of the remaining
 // rotation, never the old closed-hand angle one half-turn away.
 if(feeding&&!cab.feeding){
  cab.feeding=true;
  // Unwrapping changes the offset, never the speed of the hand.
  cab.travelSpeed=clamp(cab.feedVelocity,-4.8,4.8);
 }
 if(blocked)cab.feeding=false;
 // A shift can arrive while the second wrist is already travelling.
 // Finish that pass and unwrap instead of crossing back twice.
 const landing=Math.abs(cab.phase)>1.22;
 cab.target=blocked?(landing?Math.sign(cab.phase)*2:0):
  feeding?Math.abs(cab.phase)>1?Math.sign(cab.phase)*2:0:
  forward*(demand>second?2:commit&&demand>first?1:0);
 // Give the free hand time to sweep over the other forearm. A
 // countersteer can still bring it back sooner without slowing the rack.
 const tempo=shifting?3.34:cab.phase*s<0?3.62:clamp((3.19+counter*.87)*(actor?.tempo||1),3.19,4.12);
 // Always display the double-support frame before the other hand leaves.
 // Once a palm leaves the rim it is committed to that landing.
 // A correction changes the following grip, never the airborne arc.
 const coastToPad=!Number.isInteger(cab.phase);
 const from=cab.phase;
 let stop=coastToPad?(cab.phaseSpeed<0?Math.floor(cab.phase):Math.ceil(cab.phase)):
            cab.target>cab.phase?Math.floor(cab.phase)+1:
            cab.target<cab.phase?Math.ceil(cab.phase)-1:cab.phase;
 // A reversal can send the same palm straight back up. Give the
 // fingers time to close around the moving rim. A different hand
 // can release immediately. The column never waits for the wrists.
 cab.padAge=cab.cutHands?1:(cab.padAge??1)+dt;
 if(!coastToPad&&cab.padAge<.065&&(stop-from)*cab.lastPass<0)stop=from;
 // Do not switch back to dry steering speed midway through a catch.
 if(cab.column.pose.memory>.06||cab.glide>.13)cab.slidingTurn=true;
 else if(cab.phase===cab.target)cab.slidingTurn=false;
 const drift=cab.slidingTurn&&!blocked;
 for(let t=Math.min(.1,dt);t>1e-9;t-=tick){
  const h=Math.min(t,tick),prior=cab.travel;
  const distance=stop-cab.phase;
  if(distance){
   const endEase=Math.cos(Math.PI*cab.phase)**4;
   const rate=cab.feeding&&stop===0?1.72:cab.finishCross?2.24:
    drift?2.31+.59*endEase:tempo+.68*endEase;
   const step=rate*Math.sign(distance);
   // The grip arc is flat at integer phases. Between them the hand is
   // airborne: brake before reversing and never coast past the next pad.
   if(Number.isInteger(cab.phase))cab.phaseSpeed=step;
   const effort=(shifting?55:28)*h;
   cab.phaseSpeed+=clamp(step-cab.phaseSpeed,-effort,effort);
   const next=cab.phase+h*cab.phaseSpeed;
   cab.phase=cab.phaseSpeed>=0?Math.min(Math.floor(cab.phase)+1,next):
                                Math.max(Math.ceil(cab.phase)-1,next);
  }else cab.phaseSpeed=0;
  const stage=Math.abs(cab.phase),dir=Math.sign(cab.phase)||forward||1;
  const min=1.14*smooth(0,.92,stage)+.48*smooth(1,2,stage);
  const max=1.36+1.10*smooth(0,1,stage)+1.62*smooth(1,2,stage);
  const wanted=cab.turns&&cab.feeding&&!cab.phase?loosely(s):dir*clamp(dir*s,min,max);
  if(cab.feeding){
   // The wrist coasts towards the catch rather than locking to the
   // wheel in a single frame. Integrate the damped solution exactly.
   // During a half-turn rebase, stay near the new material point until
   // the wheel winds back under the palms.
   const free=Math.max(cab.glide,cab.sweep);
   const base=cab.rebase;
   const coast=base?base.travel*clamp(s/base.angle,0,1):wanted;
   const target=base?mix(wanted,coast,Math.max(cab.spreadGrip,free)):
    cab.finishCross?dir*clamp(dir*cab.travel,1.99,3.92):wanted;
   // Limit spring acceleration when a reversal changes the target by
   // a large angle. Small corrections retain their original response.
   const delta=cab.travel-target;
   const omega=Math.min(31-17*free,Math.sqrt(68/Math.max(1e-4,Math.abs(delta))));
   const k=cab.travelSpeed+omega*delta;
   const decay=Math.exp(-omega*h);
   const displacement=target+(delta+k*h)*decay-cab.travel;
   const speed=(cab.travelSpeed-k*omega*h)*decay;
   const cap=10-5*free;
   cab.travel+=clamp(displacement,-cap*h,cap*h);
   cab.travelSpeed=clamp(speed,-cap,cap);
   if(!feeding&&Math.abs(cab.travel-wanted)<.00035&&Math.abs(speed)<.012)cab.feeding=false;
  }else{
   cab.feeding=false;if(!cab.spreadGrip)cab.rebase=null;/* the palms keep the spacing they came with until it has worn off */
   // Let the free palm move independently of the rack during a
   // return. Otherwise the wheel and the wrist can cover a third
   // of the visible arc together just before the palm lands.
   const follow=stage>0&&stage<2?8.5:11;
   cab.travel+=clamp(wanted-cab.travel,-follow*h,follow*h);
  }
  cab.feedVelocity=(cab.travel-prior)/h;
  if(cab.spreadGrip){
   cab.feedAge+=h;
   cab.spreadGrip=1-smooth(0,.40,cab.feedAge);
  }
 }
 if(Math.abs(cab.phase)<1e-6)cab.phase=0;
 if(coastToPad&&Number.isInteger(cab.phase)){
  cab.lastPass=Math.sign(cab.phase-from);
  cab.padAge=0;
 }
}

// 方向盤跟著前輪走，跟速度無關：中間那一點點很輕，越打越深，真的轉彎就跟真車一樣十四比一；髮夾彎要打半圈以上，兩隻手交替著打
// One gear between the front wheels and the steering wheel, at every speed. Round the middle it is light, so that a touch on the motorway is
// a few degrees of rim; from a real bend on it is the 14:1 of a road car, and a hairpin is more than half a turn, hand over hand.
export const RATIO=14,LOCK=6.2;
export const frontAngle=car=>car.wheelA??car.steerA??0;
export const gear=a=>{const b=Math.abs(a),over=b-.2;return Math.sign(a)*(RATIO*b*(1-.55*Math.exp(-b*b/.0049))-/* far round, in a slide, the rack slows down: there is still some rim left to give */3.6*(over+Math.sqrt(over*over+.004)-.0098));};
export function steeringAngle(car){
 return softLimit(gear(frontAngle(car)),-LOCK,LOCK,.8);
}
// How far the front wheels are turned, for everybody who looks: the rim in his hands, the hands on it, the tyres from outside. Nothing here
// reaches the physics. His thumb is what turns them, at once and always to the same side: held over they stay over, however the car lies.
// A slide used to take them back to the middle under a thumb that was still all the way round, and on the pass a car slides most of the time:
// the wheel seemed to work in one bend and not in the next. Only when he lets go of it while the tail is out does it run after the car by
// itself, and against the bend it goes to opposite lock.
const LEAN=.0034;
/** the most the front wheels are turned at this speed: the bend the tyres can hold, and some more where that would hardly show */
export function reach(car){
 const v=car.spd||0,grip=car.aS||16;
 return Math.min((car.sp?.lock||40)*Math.PI/180,
  Math.atan((car.sp?.wb||2.52)*grip/Math.max(9,v*v))+LEAN*grip+.07*smooth(14,30,v));
}
/** half over is a good deal less than half: round the middle the rim answers softly */
const ask=st=>st*(.62+.38*Math.pow(Math.abs(st),1.5));
export function rack(car,dt,st=0){
 const A=car.asst||{},V=car.fwd<-.4?0:car.spd||0;
 let goal=car.steerA||0;
 if(A.lim>0&&A.arc>0&&V>2){
  const yaw=clamp(car.r||0,-2,2),slide=car.beta||0,into=-st*Math.sign(slide);
  const loose=(car.kd||0)*smooth(.06,.22,Math.abs(slide)),held=smooth(.05,.30,into);
  // gripping, a part of it is the bend the car is really in, so that the rim comes back with the car and not before it
  const own=1-.28*(1-loose);
  const path=own*ask(st)*reach(car)*(1+.22*loose*held)+(1-own)*(Math.atan(car.sp.wb*yaw/Math.max(V,3))+LEAN*V*yaw);
  const chase=.20*slide*(1-held)*(1+smooth(0,.6,-into));
  goal+=(path+loose*chase-goal)*smooth(2,6,V);
 }
 // An arm turns it, not a switch: critically damped, exact for any step. A small correction is unhurried, a long way round is quick.
 const x=(car.wheelA||0)-goal,w=15+15*smooth(.03,.16,Math.abs(x)),k=(car.wheelV||0)+w*x,e=Math.exp(-w*dt);
 const next=goal+(x+k*dt)*e;
 car.wheelV=((car.wheelV||0)-w*k*dt)*e;
 car.wheelA=(car.wheelA||0)+clamp(next-(car.wheelA||0),-1.5*dt,1.5*dt);
}

// Voluntary weight shift follows the actual direction of the rack,
// including a countersteer. The same pose is not attainable at
// motorway speed. Normalise by the most the tyres would allow at this
// speed and ignore small corrections entirely.
export function turnEffort(car,column=steeringAngle(car)){
 const travel=Math.min(LOCK,gear(reach(car)));
 return Math.sign(column)*smooth(.48,.96,Math.abs(column)/travel);
}

// Resistance is a short tactile cue. Do not slow the input or inject a
// steering oscillation. Let grip return and impact cues take priority.
export function steeringPulse(car,axis){
 const turn=smooth(.65,.99,Math.abs(axis));
 if(!turn||car.spd<6||car.wallT>0||car.scr)return 0;
 const limit=Math.max(.1,(car.aS||18)/1.24);
 const effort=Math.max(Math.abs(car.ay||0)/limit,car.pushWide||0,
  smooth(.035,.22,Math.abs(car.beta||0)),car.hydro||0);
 const level=smooth(.35,1,effort)*turn;
 return level>.08?Math.round(5+11*level):0;
}
