// Vertical motion uses the same wheel samples for both driving views.
const G=9.81,cl=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,f)=>a+(b-a)*f;
function smooth(a,b,x){
 const t=cl((x-a)/(b-a),0,1);
 return t*t*(3-2*t);
}

// Each wheel already has a projected location. Do not feed the tyre
// tread ripple into the sprung mass as the velocity of an entire hill.
function supportHeight(w,t){
 if(!t.y||!t.e||w.sf.off||w.sf.gut)return w.sf.y;
 if(w.sf.edge>0){
  if(w.sf.edge>1.08)return w.sf.y;
  const d=w.d-Math.sign(w.d)*Math.max(0,w.sf.edge-.3);
  return Math.max(w.sf.y,t.at(t.y,w.s)-t.at(t.e,w.s)*d);
 }
 return t.at(t.y,w.s)-t.at(t.e,w.s)*w.d;
}

export function suspension(c,dt,spd,dn,Fx,Fy){
 const p=c.sp,W=c.w,mg=p.m*G;
 let total=0,Mp=0,Mr=0;
 for(let i=0;i<4;i++){
  const w=W[i];
  total+=w.Fz;Mp+=w.Fz*w.x;Mr+=w.Fz*w.y;
 }
 // The grip model adds an aero allowance even with the wheels unloaded.
 // It is neither a contact force nor a lever for rotating the chassis.
 const support=Math.max(0,total-dn),load=support/mg;
 // When a car is free to turn across the street the driving assist
 // projects the road slope along its heading. That is NOT the road
 // bank in map coordinates. Use the same frame as the wheel sampler.
 const tr=c.tr.root||c.tr;
 const fl=supportHeight(W[0],tr),fr=supportHeight(W[1],tr);
 const rl=supportHeight(W[2],tr),rr=supportHeight(W[3],tr);
 const front=(fl+fr)*.5,back=(rl+rr)*.5,gy=mix(back,front,p.front);
 const grade=(front-back)/p.wb,crown=(fr-fl+rr-rl)/(p.tf+p.tr);
 const raw=c.gy===undefined?c.vy:cl((gy-c.gy)/dt,-30,30);
 c.gy=gy;c.gV+=(raw-c.gV)*Math.min(1,dt*45);
 const gap=c.y-c.zcg-gy,closing=c.gV-c.vy;
 c.landingSpeed=c.air?Math.max(0,closing):0;
 const q=c.asst.arc>0;
 const contact=smooth(.08,.94,load);
 Mp+=(q?mg*.95*Math.tanh(Fx/(mg*1.05)):Fx)*p.hcg*(q?1.06:.82)*contact;
 Mr+=(q?mg*.98*Math.tanh(Fy/(mg*1.15)):Fy)*p.hcg*(q?1.01:.8)*contact;
 // Follow the grade during takeoff and touch-down. Blend out the ground
 // couple as the tyres lose purchase. Let the springs take over gradually
 // after impact instead of bouncing off one corner on the next tick.
 const risk=Math.max(1-contact,smooth(1.65,2.8,load),smooth(.026,.093,gap),smooth(.034,.079,-gap));
 c.unloaded=Math.max(risk, c.unloaded-dt*3.8);
 const f=c.unloaded;
 let pitch=Mp/c.Ip-1.2*c.pv,roll=Mr/c.Ir-1.2*c.rv;
 if(f>0){
  const slope=Math.atan(grade),bank=Math.atan(crown);
  const float=smooth(.06,.46+Math.max(0,closing)*.24,gap);
  const heading=(c.vx*Math.cos(c.psi)+c.vz*Math.sin(c.psi))/Math.max(1,spd);
  const arc=Math.atan2(c.vy*heading,Math.max(12,spd));
  const nose=mix(slope,arc,float*.67),side=bank*(1-float*.83);
  const k=21-14*float;
  pitch=mix(pitch,k*(k*(nose-c.pit)-2*c.pv),f);
  roll=mix(roll,k*(k*(side-c.rol)-2*c.rv),f);
 }
 // Modest arcade air control at high speed. Ease down as the body lifts
 // off a crest; keep the original weight and travel over ordinary roads.
 // At the top end the tighter road radii demand more than a
 // constant correction. Fade in the extra load only above the normal
 // travel of a hanging tyre. It does not alter throttle or steering.
 const lift=smooth(.012,.21,gap);
 const high=smooth(52,74,spd)*smooth(.11,.31,gap);
 // On a long convex grade, the far side can be descending as fast
 // as the car. Match it progressively once fully extended. Ease off
 // before touchdown, when the body is already closing on the road.
 const crest=smooth(.22,.71,gap)*smooth(-2.6,.18,-closing)*smooth(29,51,spd);
 const down=G*(1.24*smooth(28,56,spd)*lift+1.04*high+.85*crest);
 c.vy+=dt*(support/p.m-G-down);
 c.pv+=pitch*dt;c.rv+=roll*dt;
 c.pit+=c.pv*dt;c.rol+=c.rv*dt;
 if(Math.abs(c.pit)>.4){c.pit=cl(c.pit,-.4,.4);c.pv=0;}
 if(Math.abs(c.rol)>.3){c.rol=cl(c.rol,-.3,.3);c.rv=0;}
 c.y+=c.vy*dt;
 sway(c,dt,load);
 // Use the actual axle plane (the mass centre is offset towards the
 // engine), rather than the lagged spring length. Resolve a compressed
 // corner in the vertical suspension travel. Wheel travel is measured from
 // the lowered body, including the owner's suspension setting.
 const tip=Math.sin(c.pit),bank=Math.cos(c.pit)*Math.sin(c.rol);
 const dx=Math.abs(tip-grade),dz=Math.abs(bank-crown);
 // A narrow kerb can reach the rear axle in just one substep. Its
 // extra height is handled by that corner, not a launch velocity.
 const gradeRate=cl(grade*(c.vx*Math.cos(c.psi)+c.vz*Math.sin(c.psi))+
  crown*(c.vz*Math.cos(c.psi)-c.vx*Math.sin(c.psi)),-30,30);
 const trackRate=cl(raw,gradeRate-1.5,gradeRate+1.5);
 const floor=gy+c.zcg+trackRate*dt-(p.drop||0);
 const wheel=p.wb*.5*dx+Math.max(p.tf,p.tr)*.5*dz-.035;
 // Mudflaps sit considerably lower than the front and rear valances.
 const flap=(p.id==='okami'||p.id==='rusa')?.080:p.id==='mikado'?.101:.113;
 const sill=1.80*dx+.91*dz-flap+.028;
 const edge=2.44*dx+.91*dz-.108;
 const depth=floor+Math.max(wheel,sill,edge)-c.y;
 if(depth>0){
  c.y+=depth;
  // Clear the closing velocity on touchdown, without kicking the
  // springs up again on a short bump at a single tyre.
  c.vy=Math.max(c.vy,Math.min(c.gV,trackRate));
 }
 // The lean that is only shown needs its own room above the road.
 c.swUp=Math.max(0,1.80*Math.abs(c.swP||0)+.91*Math.abs(c.swR||0)-(c.y-floor-Math.max(sill,edge)));
 // A light spring can still carry the tread on the asphalt. Check all
 // four corners against the same droop travel as the rendered wheels
 // before starting a jump or playing a landing impact.
 if(load<.12){
  const y=c.y-c.zcg+(p.drop||0)-.085;
  const fy=y+W[0].x*tip,by=y+W[2].x*tip;
  c.clearance=Math.min(fy+W[0].y*bank-fl,fy+W[1].y*bank-fr,
                       by+W[2].y*bank-rl,by+W[3].y*bank-rr);
 }else c.clearance=0;
 return support;
}

// What the eye reads as weight. The springs above are those of a stiff car, so that it answers at once; a road car leans three or four degrees,
// dives under the brakes and sits down on its tail, and rocks once before it is still. That much more is given to the picture alone: body and
// cabin lean, the tyres and the driving stay as they are (view.js poseOf, cam.js).
const LEAN={tsubame:1.08,shihu:1.05,kitsune:1.12,mikado:.98,rusa:.86,okami:.94};
export function sway(c,dt,load=1){
 const k=(LEAN[c.sp.id]??1)*(1-.16*(c.sp.tune?.susp||0)),on=(1-c.unloaded)*(1-smooth(1.08,1.42,load))/* pressed into a dip there is no travel left to lean with */,town=1+.25*(c.calm||0);
 const nose=cl((c.ax||0)/G,-1.25,.95)*(c.ax<0?.0165:.0135)*k*on*town,side=cl((c.ay||0)/G,-1.7,1.7)*.0205*k*on*town;
 const w=10.5,z=.52;
 c.swPv=(c.swPv||0)+(w*w*(nose-(c.swP||0))-2*z*w*(c.swPv||0))*dt;c.swRv=(c.swRv||0)+(w*w*(side-(c.swR||0))-2*z*w*(c.swRv||0))*dt;
 c.swP=cl((c.swP||0)+c.swPv*dt,-.045,.04);c.swR=cl((c.swR||0)+c.swRv*dt,-.06,.06);
}
