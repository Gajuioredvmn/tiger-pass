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
const tick=1/120, jointStep=1/240;
// A slow display can span both a pull and a reversal. Keep the last
// physics steps per live rack. Each camera has its own read cursor.
// Nothing is recorded until a driver rig has actually used the car.
const racks=new WeakMap(), historySize=32;
function sampleRack(car,state,span,goal,cut){
 let path=racks.get(car);
 if(!path){
  path={arc:new Float64Array(historySize),from:new Float64Array(historySize),end:0};
  racks.set(car,path);
 }
 const first=state.lastStep,end=path.end;
 state.lastStep=end;
 state.steps=0;
 if(!span||cut||first==null||path!==state.path||state.reset!==car.resetId){
  state.path=path;state.reset=car.resetId;
  return;
 }
 const count=end-first;
 // Seek, replay, a paused simulation, or a different source of
 // steering: there is no continuous history for this interval.
 if(count<=0||count>=historySize||Math.abs(count*jointStep-span)>jointStep*1.05||
    Math.abs(path.arc[(end-1)%historySize]-goal)>1e-8||
    Math.abs(path.from[first%historySize]-state.goal)>1e-8)return;
 state.steps=count;state.start=first;
}
const mix=(a,b,u)=>a+(b-a)*u;
export function arcSample(column,i){
 return column.path.arc[(column.start+i)%historySize];
}
// A critically damped release retains tendon velocity between samples.
// The same motor works on forward and reverse loads without a cut on
// sign changes. The rack speed limit applies to the whole column.
function damp(p,name,target,w,h){
 const velocity=name+'V',x=p[name]-target,k=p[velocity]+w*x,e=Math.exp(-w*h);
 p[name]=target+(x+k*h)*e;
 p[velocity]=(p[velocity]-w*k*h)*e;
}
// During a genuine breakaway let the leather slide through the hands.
// Save the contact when the load first comes off. Both palms relax
// towards their own side of the rim while it unwinds. The steering
// angle and the wheel geometry are never delayed by this response.
function freeGrip(p,goal,h,loose,parking){
 if(!p.sliding&&!loose)return;
 if(loose&&!p.loose){
  if(!p.sliding){
   p.left=parkingGrip(p.angle,-1,!parking).offset;
   p.right=parkingGrip(p.angle,1,!parking).offset;
  }
  p.sliding=p.loose=true;
  p.leftV=p.rightV=0;
 }
 // Close on *this* piece of leather, not the one the driver held at
 // the beginning of the turn. A short squeeze must not send either
 // hand backwards along a rim which has already stopped turning.
 const latch=p.loose&&!loose&&p.catchAge>=.046;
 if(latch)p.loose=false;
 let settled=true;
 for(const side of [-1,1]){
  const key=side<0?'left':'right',v=key+'V',bias=key+'Bias',unhook=key+'Feed';
  if(p.loose){
   const aim=side*(side===p.guide?.08:.14);
   const speed=Math.min(25,Math.sqrt(128/Math.max(.001,Math.abs(aim-p[key]))));
   const prior=p[key];
   damp(p,key,aim,speed,h);
   p[key]=clamp(p[key],prior-5*h,prior+5*h);
   p[v]=clamp(p[v],-5,5);
   p[unhook]=0;
   continue;
  }
  const last=parkingGrip(p.angle,side,!parking).offset;
  const now=parkingGrip(goal,side,!parking);
  if(latch)p[bias]=p[key]-last;
  // Work off the new grip offset while *that* palm is feeding, never
  // during a hold. The other hand still moves with its rim marker.
  const shift=Math.abs(now.offset+goal-last-p.angle);
  const retreat=goal-p.angle;
  const near=Math.abs(goal)<.24&&Math.abs(p.speed)<.5&&p.grab<.025;
  const rest=near&&(side===p.guide||Math.abs(p[side<0?'rightBias':'leftBias'])<.002);
  // Do not add the entire make-up stroke to the motion of the wrist.
  // Carry any excess over to the next feed on that same side.
  const travel=Math.abs(retreat);
  const step=Math.min(Math.abs(p[bias]),shift*.50+(rest?h*.78:0));
  p[bias]-=Math.sign(p[bias])*step;
  const limit=travel*1.265+(rest?h*.78:0);
  const natural=softLimit(now.offset+p[bias],-1.04,1.04,.065);
  const edge=now.offset;
  const stop=clamp(natural,Math.min(-.99,edge),Math.max(.99,edge));
  const desired=stop+(edge-stop)*(1-smooth(0,.06,Math.abs(p[bias])));
  const offset=clamp(desired,p[key]-limit,p[key]+limit);
  p[bias]=offset-now.offset;
  p[unhook]=Math.max(now.release*smooth(.08,1.8,Math.abs(retreat)/h),
   smooth(.06,1.15,Math.abs(offset-p[key]+retreat)/h));
  p[key]=offset;
  if(Math.abs(p[bias])>.00001||Math.abs(offset-now.offset)>.0001)settled=false;
 }
 if(!p.loose&&settled)p.sliding=false;
}
function advance(p,goal,slip,canFeed,h,direct,parking,loadSide=0){
 const sign=Math.sign(p.angle),turn=Math.abs(p.angle);
 // Store corner load through the instant the rear tyres straighten.
 // A dead band avoids opening again as the rack settles on centre.
 p.memory=Math.max(slip,p.memory*Math.exp(-h*5.4));
 const left=(p.angle-goal)*sign;
 const feedSpeed=left/h;
 // Distinguish one continuous return from the little rebound as the
 // tyres reattach. A fresh, opposite slide or a settled grip re-arms it.
 if(direct&&p.unwind){
  if(p.hold>0||p.catchAge<.19){
   if(slip>.65&&sign!==p.unwind&&turn>.42&&p.catchAge>.13)p.unwind=0;
  }else if(turn<.13||slip>.38||p.memory<.095||p.catchAge>.30)p.unwind=0;
 }
 const backing=direct?feedSpeed>(p.hold>0?1.20:2.48)&&
  (p.hold>0||!p.unwind)&&sign*p.speed<.62:
  left>(goal*sign>1.15&&sign*p.speed>-1.1?.30:.026)&&sign*p.speed<.62;
 const unloading=canFeed&&p.memory>.14&&turn>.135&&backing;
 if(unloading){
  if(!p.guide||p.glide<.08)p.guide=sign;
  p.open=Math.max(.46,p.memory,p.glide*.98);
  if(direct){p.unwind=sign;p.loadedSide=loadSide;}
  p.hold=direct?.039:.024;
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
 // A second tyre breakaway can arrive with the thumb holding centre.
 // Brace once against that lateral load without inventing a second
 // wheel movement or opening the guiding hand.
 if(direct&&p.loadedSide){
  if(age>.57||!canFeed)p.loadedSide=0;
  else if(age>.285&&loadSide*p.loadedSide<0&&slip>.68&&Math.abs(goal)<.14){
   p.brace=.73*slip;
   p.loadedSide=0;
  }
 }
 if(p.brace)p.brace*=Math.exp(-h*12);
 const pressure=Math.max(p.brace||0,p.charge*smooth(.005,.083,age)*(1-smooth(.085,.275,age)));
 if(age>.28)p.charge=0;
 damp(p,'grab',pressure,57,h);
 // With a live or recorded rack we already have the joint position.
 // Still integrate slip, pressure and the speed of the leather. Only
 // staged shots without a rack need an independent spring.
 if(direct){
  freeGrip(p,goal,h,loose,parking);
  p.speed=clamp((goal-p.angle)/h,-20,20);
  p.angle=goal;
 }else{
  const omega=54-22*p.glide,delta=p.angle-goal,k=p.speed+omega*delta;
  const decay=Math.exp(-omega*h);
  const angle=goal+(delta+k*h)*decay;
  p.speed=clamp((p.speed-omega*k*h)*decay,-20,20);
  p.angle+=clamp(angle-p.angle,-20*h,20*h);
 }
}

// Reproduce the steps of the live rack before solving the arms once
// per displayed frame. Interpolating elbows would shorten the bones.
export function wheelMotion(cab,o,dt,canFeed){
 // Road shocks flex the wrist and the shoulders. Rotating the column
 // again here would move the hands even at a fixed front wheel angle.
 const car=o.car,target=o.steer;
 const slip=smooth(.056,.205,Math.abs(car?.beta||0))*smooth(5,15,car?.spd||0);
 if(!cab.column||cab.cutHands||(!dt&&Math.abs(target-cab.column.goal)>.0001)){
  const pose={angle:cab.st,speed:0,unwind:0,glide:0,sweep:0,hold:0,memory:0,guide:0,sliding:false,left:0,right:0,leftV:0,rightV:0,leftFeed:0,rightFeed:0,loose:false,leftBias:0,rightBias:0,grab:0,open:0,sweepV:0,glideV:0,grabV:0,charge:0,catchAge:0};
  cab.column={pose,before:{...pose},acc:0,goal:target};
  cab.spreadGrip=cab.feedAge=cab.travelSpeed=cab.feedVelocity=cab.phaseSpeed=0;
  cab.slidingTurn=cab.finishCross=cab.feeding=false;
  cab.rebase=null;cab.commitTime=0;cab.turns=0;cab.shuffling=false;
 }
 const state=cab.column,{pose,before}=state;
 // Enter and leave a parking grip near straight ahead. A car passing
 // the speed threshold in mid-turn finishes its current stroke.
 const live=Number.isFinite(car?.wheelA)&&Number.isFinite(car.spd);
 const v=car?.spd||0;
 cab.onRack=live;
 if(!live||cab.cutHands)cab.shuffling=false;
 // A frame at 20 Hz can straddle the entire central grip. Include the
 // swept interval rather than waiting for a sample right on centre.
 const straight=Math.abs(cab.st)<.22||Math.abs(target)<.22||target*cab.st<=0;
 if(live&&!cab.phase&&!cab.turns&&!cab.feeding&&(cab.cutHands||straight)){
  if(v<5&&slip<.04)cab.shuffling=true;
  else if((v>7||slip>.1)&&cab.shuffling){
   cab.shuffling=false;
   cab.travel=clamp(cab.st,-.22,.22);
  }
 }
 const span=Math.min(dt,.1);
 // The input has a newer sample at every presentation. Consume its
 // entire interval, including a fractional final step at e.g. 90 Hz.
 // No speculative contact change can be repeated on the next picture.
 let u=0;
 if(live){
  sampleRack(car,state,span,target,cab.cutHands);
  const steps=state.steps||Math.ceil(span/jointStep);
  const h=state.steps?jointStep:span/(steps||1);
  for(let j=0;j<steps;j++){
   const at=state.steps?arcSample(state,j):mix(state.goal,target,(j+1)/steps);
   advance(pose,at,slip,canFeed,h,true,cab.shuffling,Math.sign(car.beta||0));
  }
  state.acc=0;
  cab.st=target;
 }else{
  state.acc+=span;
  while(state.acc>=tick-1e-10){
   state.acc=Math.max(0,state.acc-tick);
   advance(pose,mix(target,state.goal,state.acc/span),slip,canFeed,tick,false,false);
  }
  u=state.acc/tick;
  Object.assign(before,pose);
  if(u>0)advance(before,target,slip,canFeed,tick,false,false);
  cab.st=mix(pose.angle,before.angle,u);
 }
 state.goal=target;
 cab.slipContact=live&&pose.sliding;
 if(cab.slipContact){
  cab.leftOffset=pose.left;
  cab.rightOffset=pose.right;
  cab.leftFeed=pose.leftFeed;
  cab.rightFeed=pose.rightFeed;
 }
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

// Continuous push/pull. The loaded palm follows one point on the
// leather. The other loosely feeds the rim back. Near a change of
// hands the contact rolls between the pads of the palm, with the
// middle fingers still hooked. The whole motion is a function of this frame's
// shaft angle, including when reversing part way into a stroke.
// Rows are [start, end, leather passed], all in radians, and how soon
// the palm begins and ends to roll. Both hands stay on their own piece
// of leather for the first thirty degrees: every small correction of
// the thumb is one of the hands as well. One of them always holds.
// The last feed runs past full lock so a reversal starts in a grip.
// At a crawl the column travels further. Pass a little more rim through
// the leading palm first, so the thumbs stay clear at the next reversal.
// Keep the same contact windows and the original strokes at road speed.
const parkLead=[[1.28,2.88,3.44],[4.58,6.55,3.45]];
const leadStrokes=[[1.32,2.88,3.32],[4.58,6.55,3.57]];
const followStrokes=[[.64,1.28,1.57,.18,.28],[2.88,4.58,3.44]];
const driveFollow=[[.66,1.32,1.62,.18,.28],[2.88,4.58,3.65]];
// Integral of smoothstep on [-w,w]. The wrist has continuous
// velocity and acceleration as the next hand receives the load.
function corner(x,w){
 if(x<=-w)return 0;
 if(x>=w)return x;
 const t=(x+w)/(2*w);
 return w*t*t*t*(2-t);
}
export function parkingGrip(angle,side,driving=false){
 const x=Math.abs(angle),sign=Math.sign(angle);
 const lead=side*sign<0;
 const strokes=lead?(driving?leadStrokes:parkLead):driving?driveFollow:followStrokes;
 let offset=-x,release=0,roll=0;
 for(const [from,to,arc,w=.36,h=.36] of strokes){
  if(x<=from-w)break;
  if(x>=to+h)offset+=arc;
  else{
   const k=arc/(to-from);
   const feed=k*(corner(x-from,w)-corner(x-to,h));
   // Release only the returning palm. The other keeps control while
   // its contact moves from the heel of the hand towards the fingers.
   const load=smooth(from,from+.26,x)*(1-smooth(to-.26,to,x));
   release=Math.max(release,load);
   roll=feed-k*clamp(x-from,0,to-from);
   offset+=feed;
  }
 }
 return {offset:sign*offset,release,roll:sign*roll};
}

export function transfer(cab,s,dt,counter,shifting,catching,actor){
 if(cab.onRack){
  cab.travel=clamp(cab.st,-1.12,1.12);
  cab.feeding=cab.glide>.13;
  cab.turns=cab.phase=0;
  cab.target=cab.crossed=cab.commitTime=cab.phaseSpeed=0;
  return;
 }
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

// 方向盤跟著前輪走，跟速度無關：從正中間開始就是真車的十四比一，手指輕輕修一點，方向盤和手就跟著動一點；髮夾彎要打半圈以上，兩隻手交替著打
// One gear between the front wheels and the steering wheel, at every speed: the 14:1 of a road car from dead centre on. It used to be lighter
// round the middle (6:1), and there the hands hardly moved while the player was making his finest corrections. Only towards full lock it eases.
export const RATIO=14,LOCK=6.2;
export const frontAngle=car=>car.wheelA??car.steerA??0;
// Subtract the exact offset. A rounded offset gives gear(0+) a
// negative sign and flicks the rim across centre on tiny corrections.
const neutral=Math.sqrt(.2*.2+.004)-.2;
function ratioAt(a){
 const q=Math.abs(a)-.2;
 return RATIO-3.6*(1+q/Math.sqrt(q*q+.004));
}
export function gear(a){
 const b=Math.abs(a),over=b-.2;
 return Math.sign(a)*(RATIO*b-3.6*(over+Math.sqrt(over*over+.004)-neutral));
}
export function steeringAngle(car){
 return softLimit(gear(frontAngle(car)),-LOCK,LOCK,.8);
}
// One front angle for tyre contact, the visible wheels and both driver rigs.
// A held input remains authoritative even when the tail swings out.
// A slide used to take them back to the middle under a thumb that was still all the way round, and on the pass a car slides most of the time:
// the wheel seemed to work in one bend and not in the next. Only when he lets go of it while the tail is out does it run after the car by
// itself, and against the bend it goes to opposite lock.
const LEAN=.0034;
/** the most the front wheels are turned at this speed: the bend the tyres can hold, and some more where that would hardly show */
export function reach(car){
 const v=car.spd||0,grip=car.aS||16;
 return Math.min((car.sp?.lock||40)*Math.PI/180,
  // Through a mountain bend there is some lock in hand beyond what the
  // tyres take. At motorway speed there is none: a quarter turn of the
  // rim there and a car that goes straight on do not belong together.
  Math.atan((car.sp?.wb||2.52)*grip/Math.max(9,v*v))+LEAN*grip+(car.streetDrive?.035:.07)*smooth(14,30,v)*(1-.72*smooth(32,50,v)));
}
/** half over is a good deal less than half: round the middle the rim answers softly */
export const ask=st=>st*(.62+.38*Math.pow(Math.abs(st),1.5));
// A settled thumb defines the marker, regardless of the direction of
// travel of the rear axle. Only a released wheel can go to opposite
// lock by itself. Drivers still use the assisted tyre model in sim.js.
export function rack(car,dt,st=0,steeringHeld=false){
 const A=car.asst||{},V=car.fwd<-.4?0:car.spd||0;
 let goal=car.steerA||0;
 const drive=smooth(5,10,V);
 if(A.lim>0&&A.arc>0&&V>2){
  const yaw=clamp(car.r||0,-2,2),slide=car.beta||0,into=-st*Math.sign(slide);
  const loose=(car.kd||0)*smooth(.06,.22,Math.abs(slide)),held=smooth(.05,.30,into);
  // gripping, a part of it is the bend the car is really in, so that the rim comes back with the car and not before it
  const own=1-.28*(1-loose);
  const path=own*ask(st)*reach(car)*(1+.22*loose*held)+(1-own)*(Math.atan(car.sp.wb*yaw/Math.max(V,3))+LEAN*V*yaw);
  const chase=.20*slide*(1-held)*(1+smooth(0,.6,-into));
  const grip=smooth(.002,.095,Math.abs(st));
  // Keep the short, gentle corrections in the middle. Under a firm
  // command neither yaw nor a late countersteer may oppose the driver.
  // At road speed the tyre envelope is already narrow. Give a
  // sustained deep turn its full travel, including when grip returns.
  // Gentle corrections and the maximum countersteer stay unchanged.
  const full=smooth(.52,.98,Math.abs(st))*smooth(29,35,V);
  const response=ask(st)*reach(car)*mix(.86+.14*full,1.22,loose);
  // Bring the parking rack into the driving range continuously. Even
  // at the intermediate speeds a thumb at zero must not inherit yaw.
  const commanded=steeringHeld?mix(goal,response,drive):mix(path+loose*chase,response,drive*grip);
  goal+=(commanded-goal)*smooth(2,6,V);
 }
 // Limit speed at the *rim* in parking manoeuvres. The variable ratio
 // gives a much slower wheel at the ends of the rack with a fixed tyre
 // velocity cap. Bound both the step and the stored spring velocity.
 const a=car.wheelA||0,x=a-goal,parking=1-smooth(1.5,8,car.spd||0);
 const w=mix(15+15*smooth(.03,.16,Math.abs(x)),64,Math.max(parking,drive));
 const k=(car.wheelV||0)+w*x,e=Math.exp(-w*dt);
 const next=goal+(x+k*dt)*e;
 // At centre the ratio changes rapidly. A cap computed at the
 // beginning of a step allows the column to overspeed on its way
 // out. Limit the actual arc, with the same gearing used for drawing.
 // Give a returning rim more travel per second than the pull into
 // a corner. Blend across centre so a correction never changes gear.
 const unwind=smooth(0,.018,-Math.sign(a)*(goal-a))*smooth(0,.021,Math.abs(a));
 const rimSpeed=mix(13.9+3.7*unwind,18.8,parking),limit=rimSpeed*dt;
 let cap=mix(1.5,3.8,Math.max(parking,drive));
 cap=Math.min(cap,rimSpeed/ratioAt(a));
 let step=clamp(next-a,-cap*dt,cap*dt);
 if(Math.abs(step)*18>limit){
  const ref=gear(a),arc=Math.abs(gear(a+step)-ref);
  if(arc>limit){
   step*=limit/arc;
   const spill=Math.abs(gear(a+step)-ref)-limit;
   // Around the peak of the ratio a secant can still overshoot.
   // The ratio is always above six. Stay on the safe side.
   if(spill>0)step-=Math.sign(step)*spill/6;
   cap=Math.abs(step)/dt;
  }
 }
 const velocity=((car.wheelV||0)-w*k*dt)*e;
 car.wheelV=clamp(velocity,-cap,cap);
 car.wheelA=a+step;
 const path=racks.get(car);
 if(path){
  const i=path.end++%historySize;
  path.from[i]=Math.abs(dt-jointStep)<1e-8?softLimit(gear(a),-LOCK,LOCK,.8):Infinity;
  path.arc[i]=steeringAngle(car);
 }
}

// Voluntary weight shift follows the actual direction of the rack,
// including a countersteer. The same pose is not attainable at
// motorway speed. Normalise by the most the tyres would allow at this
// speed and ignore small corrections entirely.
export function turnEffort(car,column=steeringAngle(car)){
 const assisted=car.asst?.lim>0&&car.asst.arc>0&&car.fwd>=-.4;
 // At speed the assisted rack shares its travel with the yaw of the car.
 // Normalise effort to the lock the player can actually reach.
 const own=assisted?1-.28*smooth(2,6,car.spd||0):1;
 const travel=Math.min(LOCK,gear(own*reach(car)));
 const start=.30+.18*smooth(1.5,9,car.spd||0);
 return Math.sign(column)*smooth(start,.96,Math.abs(column)/travel);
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
