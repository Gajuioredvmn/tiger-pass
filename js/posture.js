import {turnEffort,frontAngle} from './steering.js';

// Driver coordinates in metres: positive right and forward. Ax and ay
// are accelerations in the car's frame, irrespective of camera yaw.
const limit=(x,r)=>r*Math.tanh(x/r);

// Exact critically damped step for a constant target. Keep velocity on
// load reversal, including between braking and the first steering input.
function follow(state,key,target,hz,dt){
 const velocity=key+'V',delta=state[key]-target;
 const slope=(state[velocity]||0)+hz*delta, decay=Math.exp(-hz*dt);
 state[key]=target+(delta+slope*dt)*decay;
 state[velocity]=(slope-hz*slope*dt-hz*delta)*decay;
}

// Hold the release until the passing car has actually pulled clear.
// This timer is sampled alongside the two vehicles in the replay buffer.
export function passResponse(cars,events,dt){
 for(const c of cars){
  if(c.passAge!=null)c.passAge=c.passAge+dt<2.45?c.passAge+dt:null;
 }
 for(const e of events){
  if(e.t!=='pass'&&e.t!=='passed')continue;
  const winner=+(e.t==='passed');
  cars[winner].passAge=0;
  cars[1-winner].passAge=null;
 }
}
const ramp=(x,a,b)=>{
 const t=Math.min(1,Math.max(0,(x-a)/(b-a)));
 return t*t*(3-2*t);
};
export function seatMotion(car,clock,dt,shift=0,other,column){
 let p=car.posture;
 if(!p||p.reset!==car.resetId||clock<p.clock||clock-p.clock>.25){
  p=car.posture={reset:car.resetId,forward:0,right:0,reach:0,brace:0,bank:0,
   roll:0,pitch:0,shoulderTurn:0,eyeForward:0,eyeRight:0,sloshX:0,sloshZ:0,pearlX:0,pearlZ:0,strawX:0,strawZ:0,rag:0,
   belt:0,beltV:0,shock:0,breath:0,flinch:0,mirror:0,roadKick:0,hips:0,twist:0,anticipate:0,pressure:0,release:0,load:0};
 }
 p.clock=clock;
 const response=car.response||{};
 const id=car.sp?.id;
 const spray=response.spray||0,hold=response.hold||0,sigh=response.sigh||0;
 p.stopChew=id==='rusa'&&(hold>.16||spray>.2||(response.tension||0)>.8);
 p.shoulderLift=response.lift||0;
 p.wristL=response.left||0;p.wristR=response.right||0;
 const ax=car.ax||0,ay=car.ay||0;
 const brake=Math.max(0,-ax),slip=Math.min(1,Math.abs(car.beta||0)*3);
 const step=Math.max(0,Math.min(.1,dt));
 const wheels=car.w,spd=car.spd||0;
 const rough=i=>Number.isFinite(wheels?.[i]?.sf?.rough)?wheels[i].sf.rough:0;
 const l=rough(0),r=rough(1);
 const surface=ramp(spd,4,21)*(.0013+.018*Math.min(1,l+r)+.009*(car.hook||0));
 const ripple=surface*(Math.sin(clock*64)+.35*Math.sin(clock*93+1.5))+.009*(r-l);
 const scrape=Math.min(1,car.scr||0);
 const threat=ramp(Math.abs(car.beta||0),.235,.46)*ramp(spd,8,20);
 const closeCall=Math.max(threat,scrape,spray,.85*hold);
 const shiftCut=car.shT>0?1:0;
 if(p.shiftCut!=null&&shiftCut!==p.shiftCut)p.beltV+=shiftCut?.21:-.24;
 p.shiftCut=shiftCut;
 const crowd=Number.isFinite(other?.s-car.s)?other.s-car.s:Infinity;
 // Seat-belt rebound and column kick are integrated on short steps,
 // before the hand targets are solved. Keep the impulse out of physics.
 for(let t=step;t>1e-9;t-=1/120){
  const h=Math.min(t,1/120);
  const belt=Math.max(0,brake-6)*.0018;
  p.beltV+=((belt-p.belt)*670-24*p.beltV)*h;
  p.belt+=h*p.beltV;
  follow(p,'roadKick',ripple+(response.rack||0)+scrape*.018*Math.sin(clock*70),105,h);
  follow(p,'flinch',Math.max(scrape,spray),27,h);
  follow(p,'shock',closeCall,closeCall>p.shock?21:4,h);
 }
 const waiting=clock<0&&spd<1;
 p.breath=waiting?.0055*Math.sin(2.4*(clock+3.6)):
   (.0018*Math.sin(clock*2.75)+.003*p.shock*Math.sin(8.2*clock))*(1-hold)-.004*sigh;
 // Seat back arrests acceleration sooner than the belt arrests braking.
 const lean=id==='shihu'?.017*(response.tension||0):0;
 // A deep turn is an active movement into the bend, independent
 // of the outward inertial load. Keep the pelvis against the bolster,
 // then move the ribs, shoulders and eyes in that order. The signed
 // spring carries its velocity through a release or a rapid reversal.
 // At parking speed the driver leans into the work at the rim.
 // Do not stack three leisurely filters on a near-instant reversal.
 const parking=1-ramp(spd,1.5,9);
 follow(p,'bank',turnEffort(car,column),28+12*parking,step);
 const bank=p.bank,effort=Math.abs(bank);
 const edge=(response.passBehind||0)*(.008+(id==='tsubame'?.009:id==='kitsune'?.006:0))-
   (response.passAhead||0)*(id==='shihu'||id==='mikado'?.012:.005);
 // Back against the seat in the street, over the wheel when he means it.
 const ease=(car.calm||0)*(car.easeBack||0);
 const seat=lean+edge-ease-.018*(response.thrust||0)-.019*spray-.006*sigh+.014*effort;
 follow(p,'forward',limit(-ax*.0075,ax<0?.083:.034)+seat,16,step);
 // The hips stay supported by the seat bolsters. The chest follows
 // sooner, carrying some of the previous turn through a change of side.
 follow(p,'hips',limit(-ay*.0016,.015),8,step);
 const carried=limit(-ay*.0046,.048)+p.hips;
 follow(p,'right',carried*(1-.82*effort)+.071*bank,21+9*parking,step);
 follow(p,'twist',limit((car.r||0)*.074-ay*.006,.105),10,step);
 // Belt and bolsters carry the trunk first. The shoulder line rolls
 // a little later. Return through level with the velocity from entry.
 const give=id==='kitsune'?1.13:id==='rusa'?.81:id==='okami'?.9:1;
 const passive=limit((p.right-p.hips)*1.62+.002*p.rightV,.081);
 follow(p,'roll',give*passive*(1-.83*effort)+.137*bank,20+8*parking,step);
 follow(p,'pitch',limit(1.46*p.forward+.019*p.forwardV+.84*p.belt,.106),18,step);
 follow(p,'shoulderTurn',limit(frontAngle(car)*.34-.002*ay,.078)+.071*bank,18+10*parking,step);
 // A little head lead in a slide, using the road ahead, even when
 // the front wheels are already pointing the other way.
 const tr=car.tr;
 let gaze=0;
 if(slip>.018&&spd>7&&tr?.th_&&Number.isFinite(car.s)){
  const arc=tr.th_(car.s+Math.min(35,spd*.86))-tr.th_(car.s);
  gaze=limit(Math.atan2(Math.sin(arc),Math.cos(arc))*.29,.097)*slip;
 }
 follow(p,'anticipate',gaze,18,step);
 const gap=crowd;
 const close=1-ramp(Math.abs(gap),2,19);
 const pressure=close*ramp(spd,6,20)*(.68+.32*ramp(gap,-2,2));
 follow(p,'pressure',pressure,9,step);
 const age=car.passAge??-1;
 const clear=ramp(-gap,1.5,5)*ramp(age,.2,.66)*(1-ramp(age,1.1,2.33));
 follow(p,'release',Math.max(.84*sigh,clear*(1-ramp(brake+Math.abs(ay),2,8))),11,step);
 const glance=clear*ramp(age,.65,.89)*(1-ramp(age,1.01,1.38));
 follow(p,'mirror',Math.max(response.glance||0,glance*(1-ramp(brake+Math.abs(ay),1,4))),24,step);
 follow(p,'reach',shift,24,step);
 // The belt takes the first load. The elbows brace as the shoulders move forward.
 follow(p,'load',ramp(p.forward,.004,.061),19,step);
 follow(p,'brace',limit((response.recoil||0)*.6+spray*.83+p.shock*1.3+p.load*.98+Math.abs(ay)*.035+slip*.26,1),22,step);
 // The neck compensates for lateral load so the horizon remains stable.
 follow(p,'eyeForward',p.forward*.77+.083*p.pitch+.013*p.reach-.009*p.release+.71*p.belt+.014*p.pressure-.008*p.flinch,24,step);
 follow(p,'eyeRight',p.right*(.62-.21*slip)+.078*p.roll+.009*p.reach+.008*bank,25+7*parking,step);
 // Free surface slope. Liquid rises opposite the acceleration.
 follow(p,'sloshX',limit(-ay/9.81,.39),14,step);
 follow(p,'sloshZ',limit(ax/9.81,.39),14,step);
 // Heavy pearls lag behind the liquid. The thin straw has a separate
 // lightly damped mode and rings briefly as the cup rights itself.
 follow(p,'pearlX',p.sloshX,10,step);
 follow(p,'pearlZ',p.sloshZ,10,step);
 follow(p,'rag',limit(-ay*.014+ax*.007,.12),17,step);
 for(let t=step;t>1e-9;t-=1/120){
  const h=Math.min(t,1/120);
  const x=limit(-ay*.034,.42),z=limit(ax*.034+(response.left||0)*.16,.45);
  p.strawXV=(p.strawXV||0)+((x-p.strawX)*624-12*(p.strawXV||0))*h;
  p.strawZV=(p.strawZV||0)+((z-p.strawZ)*624-12*(p.strawZV||0))*h;
  p.strawX+=h*p.strawXV;p.strawZ+=h*p.strawZV;
 }
 return p;
}

// Both first-person sleeves and the outside driver's arms use the
// dimensions of their own mesh. Shoulder glide absorbs excess reach.
export function solveArm(wrist,shoulder,pole,fore,upper,elbow=wrist.clone(),axis=shoulder.clone()){
 axis.copy(shoulder).sub(wrist);
 const span=axis.length();
 if(span<1e-7)axis.set(0,0,1);else axis.normalize();
 // Let the shoulder blade glide forward on a sudden full-lock input.
 // Ease into full extension so the elbow cannot snap straight or stretch.
 const limit=fore+upper-.085;
 const distance=span>limit?limit+.048*Math.tanh((span-limit)/.048):Math.max(span,Math.abs(fore-upper)+.001);
 shoulder.addScaledVector(axis,distance-span);
 const along=(distance*distance+fore*fore-upper*upper)/(2*distance);
 pole.addScaledVector(axis,-pole.dot(axis));
 if(pole.lengthSq()<1e-9)pole.set(Math.abs(axis.x)<.9?1:0,0,Math.abs(axis.x)<.9?0:1).cross(axis);
 pole.normalize();
 return elbow.copy(wrist).addScaledVector(axis,along)
   .addScaledVector(pole,Math.sqrt(Math.max(0,fore*fore-along*along)));
}
