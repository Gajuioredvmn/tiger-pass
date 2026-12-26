// The rack is authoritative. Only the driver's column, grip and wrist
// loads are filtered. Angles are signed radians at the steering wheel.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=(a,b,v)=>{
 const t=clamp((v-a)/(b-a),0,1);
 return t*t*(3-2*t);
};
const tick=1/120;
const mix=(a,b,u)=>a+(b-a)*u;
function advance(p,goal,slip,canFeed,h){
 // Retain lateral load briefly as the tyres hook up. At the apex the
 // hands are still pulling. Only an unwinding column can start a feed.
 p.memory=Math.max(slip,p.memory*Math.exp(-h*5.4));
 const sign=Math.sign(p.angle);
 const unloading=canFeed&&p.memory>.14&&Math.abs(p.angle)>.16&&
  (p.angle-goal)*sign>.028&&sign*p.speed<.65;
 if(unloading){
  p.open=Math.max(.45,p.memory);
  p.hold=.032;
 }else p.hold=Math.max(0,p.hold-h);
 const loose=canFeed&&p.hold>0?p.open:0;
 const old=p.glide;
 p.glide=mix(old,loose,1-Math.exp(-h*(loose>old?36:18)));
 // A light guide at the rim even with the pads open. As column speed
 // falls the opposite palm takes the load and the fingers wrap again.
 const omega=54-22*p.glide,delta=p.angle-goal,k=p.speed+omega*delta;
 const decay=Math.exp(-omega*h);
 const angle=goal+(delta+k*h)*decay;
 p.speed=clamp((p.speed-omega*k*h)*decay,-17,17);
 p.angle+=clamp(angle-p.angle,-17*h,17*h);
 // Do not swap guiding hands halfway through an S bend.
 if(unloading&&(!p.guide||old<.16))p.guide=sign;
 const caught=Math.max(0,old-p.glide);
 p.grab=Math.min(1,p.grab*Math.exp(-h*12)+caught*1.94);
 p.sweep=mix(p.sweep,p.glide,1-Math.exp(-h*29));
}

// Carry a fixed-step history per driver. Interpolate the scalar joint
// controls between samples, then run IK once at the displayed pose.
// Blending elbow coordinates would shorten bones between samples.
export function wheelMotion(cab,o,dt,canFeed){
 const car=o.car,body=o.posture;
 const target=o.steer+(body?.roadKick||0);
 const slip=smooth(.056,.205,Math.abs(car?.beta||0))*smooth(5,15,car?.spd||0);
 if(!cab.column||cab.cutHands||dt===0){
  const pose={angle:cab.st,speed:0,glide:0,sweep:0,hold:0,memory:0,guide:0,grab:0,open:0};
  cab.column={pose,before:{...pose},acc:0,goal:target};
  cab.spreadGrip=0;cab.feedAge=0;cab.travelSpeed=0;cab.feeding=false;cab.rebase=null;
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
 cab.guide=pose.guide;
 cab.sweep=mix(pose.sweep,before.sweep,u);
}

export function transfer(cab,s,dt,counter,shifting,catching,actor){
 const forward=Math.sign(s),last=cab.target*forward;
 // A shallow correction still fits the starting grip. Don't ask for a
 // crossover just as the same hand needs to release the wheel.
 const demand=Math.abs(s)+counter*.50*smooth(1,1.6,Math.abs(s));
 const first=last>=1?1.02:1.30,second=last===2?2.06:2.36;
 const blocked=shifting||catching||cab.reach>.03;
 // After two exchanges the wrists are back on their own sides. On
 // release unwrap the half turn in grip space, leaving both hands
 // exactly where they were. Never cross back over a free-spinning rim.
 if(Math.abs(cab.phase)===2&&cab.glide>.14&&cab.phase*cab.guide>0){
  cab.travel-=cab.guide*Math.PI;
  cab.phase=cab.target=0;
  cab.rebase={angle:cab.guide*Math.max(.1,Math.abs(s)),travel:cab.travel};
  cab.spreadGrip=1;
  cab.feedAge=0;
  cab.travelSpeed=0;
 }
 const feeding=cab.glide>.13||cab.spreadGrip>.26;
 // Once the column starts sliding, follow a fraction of the remaining
 // rotation, never the old closed-hand angle one half-turn away.
 if(feeding&&Math.abs(cab.phase)<=1)cab.feeding=true;
 if(blocked)cab.feeding=false;
 cab.target=blocked?0:feeding?Math.abs(cab.phase)>1?Math.sign(cab.phase)*2:0:
  forward*(demand>second?2:demand>first?1:0);
 // Give the free hand time to sweep over the other forearm. A
 // countersteer can still bring it back sooner without slowing the rack.
 const tempo=shifting?4.8:cab.phase*s<0?4.59:clamp((3.52+counter*1.23)*(actor?.tempo||1),3.52,4.75);
 // Always display the double-support frame before the other hand leaves.
 const stop=cab.target>cab.phase?Math.floor(cab.phase)+1:
            cab.target<cab.phase?Math.ceil(cab.phase)-1:cab.phase;
 for(let t=Math.min(.1,dt);t>1e-9;t-=tick){
  const h=Math.min(t,tick);
  const release=cab.target===0&&!blocked?cab.glide:0;
  const speed=(tempo+2.04*Math.cos(Math.PI*cab.phase)**4)*(1-.50*release);
  cab.phase+=clamp(stop-cab.phase,-h*speed,h*speed);
  const stage=Math.abs(cab.phase),dir=Math.sign(cab.phase)||forward||1;
  const min=1.14*smooth(0,.78,stage)+.48*smooth(1,2,stage);
  const max=1.36+1.10*smooth(0,1,stage)+1.62*smooth(1,2,stage);
  const wanted=dir*clamp(dir*s,min,max);
  if(cab.feeding&&stage<=1){
   // The wrist coasts towards the catch rather than locking to the
   // wheel in a single frame. Integrate the damped solution exactly.
   // During a half-turn rebase, stay near the new material point until
   // the wheel winds back under the palms.
   const free=Math.max(cab.glide,cab.sweep);
   const base=cab.rebase;
   const coast=base?base.travel*clamp(s/base.angle,0,1):wanted;
   const target=base?mix(wanted,coast,Math.max(cab.spreadGrip,free)):wanted;
   const omega=32-17*free;
   const delta=cab.travel-target, k=cab.travelSpeed+omega*delta;
   const decay=Math.exp(-omega*h);
   const displacement=target+(delta+k*h)*decay-cab.travel;
   const speed=(cab.travelSpeed-k*omega*h)*decay;
   const cap=10-5*free;
   cab.travel+=clamp(displacement,-cap*h,cap*h);
   cab.travelSpeed=clamp(speed,-cap,cap);
   if(!feeding&&Math.abs(cab.travel-wanted)<.004&&Math.abs(speed)<.13)cab.feeding=false;
  }else{
   cab.feeding=false;cab.rebase=null;
   cab.travel+=clamp(wanted-cab.travel,-11*h,11*h);
  }
  if(cab.spreadGrip){
   cab.feedAge+=h;
   cab.spreadGrip=1-smooth(0,.40,cab.feedAge);
  }
 }
 if(Math.abs(cab.phase)<1e-6)cab.phase=0;
}

// The front wheel limit falls with speed. Keep enough steering-column
// travel for the driver to feed the rim and make small corrections.
export function steeringAngle(car){
 const gain=5.2+7.55*smooth(7,23,car.spd||0);
 return clamp(car.steerA*gain,-3.8,3.8);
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
