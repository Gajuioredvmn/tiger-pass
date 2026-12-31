// The player's car, by the rules a mountain-battle cabinet plays by:
//  1. The wheel turns the nose, and nothing else does. Let go and the nose stays where it was put: no hidden hand turns it back.
//  2. The mass comes after. Gripping, it closes up with the nose at once. Sliding, it carries on and comes round late; that is the drift.
//  3. The brake is the switch for a slide, not an anchor. A dab with the wheel turned lets the tail go, and from then on the pedals hardly
//     matter: both feet off, the car glides round; throttle pulls it out the way the nose points.
// Help, where the driver asked for it, changes how much the wheel or the tyres give. It never turns the car by itself, least of all back.
// Pure logic, 240 steps a second. The engine and the wheels are shared with the rival (arc.js).
import {G,cl,sm,wrap,motor,roll} from './arc.js';import {gripAt} from './surface.js';import {ask,reach} from './steering.js';
const mix=(a,b,t)=>a+(b-a)*t;
export const DR={rMin:4.6,feel:.85,
 yl:18,yr:21,          // how fast the nose takes up the wheel, how fast it stops when the wheel is let go (1/s)
 ga:1.6,gp:2.4,sy:.20,sx:.5,// in a bend: how much harder than the bend a wheel turned all the way turns in, how early it gets there; extra bite while sliding
 b0:.055,b1:.62,gs:1.35,gh:1.18,// slip angle at which gripping and sliding tyres give everything (rad); sliding grip against gripping, slow and fast
 bM:.70,bX:.14,        // as far round as the car goes, and what an expert gets on top
 n0:.18,nT:1.0,nS:.85,nQ:.55,uT:2.1,n1:.26,n2:.10,// nS, nQ: the same, slow; uT: how much further the handbrake lets it spin in a street (rad)
 // how far the nose may point into the road: straight (never at an edge less than a second away), tight bend, sliding on a straight
 esc:.7,cb:1,          // steering off an edge bites harder, and so does steering back to the road
 tB:.05,tS:.50,v0:7,   // how much wheel lets the tail go: in a bend, on a straight; from what speed
 kick:3.4,kt:.12,      // the throw (rad/s) and how long it lasts (s)
 bi:.42,bt:.62,        // right after it the tyres hold this much: the car carries straight on, sideways, and takes this long to bite again (s)
 wf:.42,net:.9,        // what rubbing along a barrier costs; how much harder the tyres dig in when the car would leave the road (not for one that came in far too fast)
 br0:1.18,br1:1.62,brS:.22,brO:.60,brL:.62,brT:.50,ebrk:.62,// brakes at 60 and at 160 km/h (g), measured against the tuned road cars of the game he likes (they do 1.6 to 3); what is left of them sliding round a bend, coming in too fast, and sliding down a straight; engine braking
 bh:2.4,bf:1.3,bv:1.10,   // late on the brake it bites as hard as the bend ahead asks for: up to this (g), with so much in hand; how much faster than the bend that ends. It never lets go by itself: who stands on the brake wants to stop
 hx:1.1,hs:7,h0:1.02,h1:1.45,hb:.6,// too fast for the bend and sliding: how much harder the car comes round, what that costs (m/s2), from what speed on, fully at, and how much of it there is with the brake let go
 c0:.7,c1:1.8,c2:3,ck:1.5,cm:6.5,// what a slide costs (m/s2): any, wide, nearly sideways; for each m/s too fast for the bend, at most
 x1:1.8,x2:4,xt:1.5, // the push out of the bend after a slide, teal lamp and gold (m/s2), and how long the gold one lasts (s)
 sing:.15};
/** What makes one car feel unlike another. All of it is measured against the lightest one, 藍鵲: she has every value as it stands here, and drives exactly as
 *  the numbers above say. The other five write down in cars.js (hd) only what is different about them.
 *  nose: how fast the nose takes up the wheel · turn: how hard it turns in · grip: what the tyres hold in a bend · lag: how far the mass trails the nose
 *  kick: how hard the tail is thrown out · wide: how much further round the car goes (rad) · hold, holdT: how fast a slide dies away with the throttle shut
 *  and open · swing: the throw from one side to the other · cost: what sliding costs · power: how much an open throttle turns the car while it slides ·
 *  lift: how readily the tail goes when the throttle is shut in a bend · stop: brakes · out: the push out of a bend · pull: how much the wheels drag the car
 *  along where the nose points while it slides · bump: how much of the grip bad ground shakes off · low, high: the push out of slow bends, and
 *  on the straights */
/** 路面鬆的時候（碎石、鋼板、水裡）：車頭要多歪才咬得住、放油門後滑多久、花多少速度、方向打多少尾巴就自己出去 */
export const LOOSE={lean:1.5,hold:.62,cost:.62,go:.34,slide:.16};
/** 路面滑的時候（青苔、冰、油、落葉……），橫著滑多抓的那一份（gs）和幫忙收車的力道剩幾成。鬆的路（碎石、砂、粉）照樣可以甩。hx 滑著進彎太快時車子自己收回來，net 快衝出路面時多抓的那一把。from、to 是抓地剩幾成時開始算、幾成時恢復正常 */
export const SLICK={gs:.10,hx:.08,net:.18,from:.55,to:.97};
export const HD={nose:1,turn:1,grip:1,lag:1,kick:1,wide:0,hold:1,holdT:1,swing:1,cost:1,power:0,lift:0,stop:1,out:1,pull:1,bump:1,low:1,high:1};
const MIX=new WeakMap();/** a car's own list, filled up with the common values */
export const hand=p=>{let h=MIX.get(p);if(!h){h={...HD,...p.hd};MIX.set(p,h);}return h;};
export function drive(C,dt,I,u,v,spd,gx,gz,rough){
 const p=C.sp,e=p.eng,t=C.tr,W=C.w,A=C.asst,S=C.loc.s,awd=p.drive==='AWD',m=p.m,s0=cl(I.st,-1,1),as=Math.abs(s0);
 const back=u<-.4&&spd>.4,hv=spd>.25&&!back?Math.atan2(C.vz,C.vx):C.psi,V=back?0:spd,sl=back?0:cl(wrap(C.psi-hv),-1.3,1.3),b=Math.abs(sl);// sl: how far the nose points to the right of the way the car moves
 const tn=p.tune||{},su=tn.susp??1,df=tn.diff??1,H=hand(p);
 // ---- tyres ---------------------------------------------------------------------------------------------------------
 const hT=(W[0].T+W[1].T+W[2].T+W[3].T)/4;C.hot=cl((hT-(p.heatK>1.2?152:118))*.0011*(p.heatK||1),0,.055);
 // A short, light brake transfers load onto the steering axle. Heavy
 // braking consumes the spare grip instead of increasing it further.
 const front=W[0].Fz+W[1].Fz,total=front+W[2].Fz+W[3].Fz;
 const instant=total>1?cl(front/total-p.front,-.16,.16):0;
 C.axleShift+=(instant-C.axleShift)*(1-Math.exp(-dt*14));
 const transfer=Math.max(0,C.axleShift);
 const trail=transfer*sm(.025,.16,C.brk)*(1-sm(.32,.62,C.brk))*sm(5,15,V);
 const cold=1-sm(36,58,hT);
 const LS=C.ls||0,ST=sm(SLICK.from,SLICK.to,C.sg);// how loose the ground is, how firm it is
 const aG=C.sg*(C.gk??1)*(1-.065*cold)*(1-.28*(C.hydro||0)-(C.surfaceSlip||0))*(A.gx||1)*(p.aM*G+1.14*p.cl/m*V*V*p.mu)*(1-C.hot)*(su===2?.985:1)*(df===2&&C.kd<.1?.985:1)*(1+.16*Math.min(1,C.hook))*(rough>.5?H.bump===1?.86:1-.14*H.bump:1)*H.grip,aS=C.aS=aG*(1+(DR.gs-1-(DR.gs-DR.gh)*sm(18,34,V))*mix(SLICK.gs,1,Math.max(ST,sm(.4,.85,LS))))*(1+LOOSE.slide*LS);
 // ---- the wheel turns the nose --------------------------------------------------------------------------------------
 // one car, one feel, everywhere: how much of the wheel is his alone goes by the speed. In town and round a hairpin he may point it wherever he likes;
 // the road lends a hand only when it gets fast. FREE: from, to (m/s) where streets open to all sides, and where a road has edges
 // Once the tail is out nothing of this counts: a slide is a slide, on the pass as in the street. Only the handbrake in a street may spin the car right round
 // calm: in the street he drives like somebody who lives there (mood.js). The gas still pushes and the tail still comes, but he keeps both in hand
 const cm=C.calm||0;
 const open=!!t.root,own0=(A.loose??1)*(1-sm(open?16:8,open?29:16.5,V))*(open?1:1-C.bm*sm(8,14,V))/* in a bend that is taken at speed the road's hand was light already */,own=Math.max(own0*(1-sm(0,.5,C.kd)),open&&I.hb>.3?1-sm(10,18,V):0);
 // A live thumb already moves the rack through the first few percent
 // of travel. Keep the same sign at the tyres, with a soft take-up
 // around centre. Other controls keep their original dead zone.
 const held=I.steeringHeld??!!I.touch?.on;
 const steering=held?as>0:as>.03;
 if(steering)C.sS=Math.sign(s0);
 C.sT=as>.06?0:C.sT+dt;const ss=C.sS,fresh=C.sT<.28;C.sv+=((as-C.s1)/dt-C.sv)*Math.min(1,dt*12);C.s1=as;
 // the bend on the side the wheel is turned to: how tight it gets within the next second, how fast that can be taken
 let kb=0;if(V>3&&(as>.04||fresh))for(let i=0;i<5;i++){const q=t.at(t.k,S+V*(.04+.20*i)+i)*ss;if(q>kb)kb=q;}
 const inB=sm(.003,.010,kb);if(C.bs!==ss){C.bs=ss;C.bm=0;}C.bm=as>.04||fresh?Math.max(inB,C.bm-dt*1.2):Math.max(0,C.bm-dt*1.2);const vb=C.vb=kb>.002?Math.sqrt(aS*.96/kb):99;
 const K0=sm(0,.5,C.kd),cap=Math.min(aG/Math.max(V,3),V/DR.rMin),kN=V*t.at(t.k,S+V*.20)*ss;// what the tyres can turn; what the road turns, that way
 // In a town the car takes the bend that the rim shows: the same soft
 // start round the middle, all of the grip at the end of the travel.
 const town=A.mag>0?(open&&C.streetDrive?1:DR.feel)*(1-K0):0;
 let w=mix(as,ask(as),town)*cap*(1+DR.sx*(1-(A.mag||0))*C.kd)*H.turn;
 // Fade out only the part of bend assistance that suppresses a deliberate
 // full turn. Keep the extra yaw it provides in tight hairpins.
 const lock=sm(.62,1,as);
 // Saturated fronts push wide at speed. Coasting frees that capacity.
 const overload=sm(1.06,1.52,V/vb)*sm(18,32,V)*sm(.35,.95,C.thr)*(1-C.kd);
 C.pushWide=overload;
 C.trailLoad=trail;
 // in a bend the wheel is scaled to the bend: half over is about right for any of them, further over turns in hard
 if(A.mag>0&&V>6&&kN>0){const g=(A.ga||DR.ga)*(1-Math.pow(1-as,DR.gp));const guided=g*kN*H.turn;
  w=mix(w,guided,A.mag*(open?1-.75*own:1)*sm(.06,.22,kN/cap)*(guided<w?1-lock:1));}
 // Use the last part of the steering travel for a deliberate turn-in.
 // The force still comes from the loaded, wet contact patches.
 const bite=lock*sm(9,19,V)*(1-.8*sm(.10,.45,C.hydro||0));
 w*=(1+DR.sy*C.kd)*(1+.72*trail-.13*overload+.095*bite*(A.mag||0)*(1-C.kd));
 // Lift on a loaded corner unloads the rear. Blend out on countersteer.
 const lift=sm(.46,.79,C.thP||0)*(1-sm(.08,.30,C.thr))*sm(16,27,V)
    *sm(5,11,Math.abs(C.ay))*sm(.22,.65,as)*(1-sm(.05,.24,C.brk));
 if(lift>0&&sl*ss>0&&C.kd<.2)w+=lift*(.36+.22*H.lift);
 if(sl*ss<0)w*=1+(H.swing-1)*.35*sm(0,1,C.kd);// across to the other side
 // A rapid lane change should unwind right away, but not double the
 // yaw rate simply because the car is still facing the previous way.
 // Keep the faster recovery on loose rear tyres and near a barrier.
 const stable=held&&A.mag>0?sm(6,15,V)*(1-sm(.025,.3,C.kd))*(1-sm(.12,.28,b))*(1-sm(.10,.35,I.hb||0)):0;
 // Remember the previously loaded axle for a fraction of a second.
 // Do not filter the first turn-in, a small correction or a slide.
 const loaded=sm(.16,.52,Math.abs(C.wheelA)/Math.max(.03,(p.lock||40)*Math.PI/180));
 const flip=stable*sm(.16,.66,as)*Math.max(loaded,sm(.04,.24,Math.abs(C.r)))*(ss*C.wheelA<0?1:0);
 C.reverseLoad=Math.max(flip,Math.max(0,(C.reverseLoad||0)-dt*3.4));
 const across=stable*sm(0,.56,C.reverseLoad)*sm(.14,.63,as);
 // On a straight, a deliberate S-curve can still have grip in reserve.
 // The second half needs more lock as the car accelerates. Use measured
 // acceleration, independent of pedal position and nearby traffic.
 const flex=sm(1,1.25,H.lag);
 const cityLoad=C.streetDrive?stable:0;
 const straight=open&&cityLoad>0?1-sm(.002,.009,Math.abs(t.at(t.k,S+V*.15))):0;
 const gain=sm(1.6,5.8,C.ax||0);
 const pull=gain*(.34*(1-sm(21,32,V))+.13+.4*flex);
 const settle=cityLoad*straight*(.84+.16*sm(17,29,V))*(1-pull);
 const angleBack=-wrap(C.psi-t.th_(S+V*.1))*ss;
 // Under acceleration the same small correction happens at a higher
 // road speed. Let it bite earlier without boosting large reversals.
 const speedUp=cityLoad*straight*gain*(1-sm(21,35,V))*(1-sm(.24,.6,as));
 w*=1+DR.cb*(1-.55*across)*(1-settle)*sm(.03-.025*speedUp,.17-.07*speedUp,angleBack);
 // room between the car and the edge on the side it is steered to, and on the other; steering off an edge that is coming up bites harder
 const d1=ss>0?C.loc.d:-C.loc.d,ra=t.lim(S+V*.3,ss>0)-d1-p.W/2,rb=t.lim(S+V*.3,ss<0)+d1-p.W/2,out=-V*Math.sin(wrap(hv-t.th_(S)))*ss;
 if(A.lim>0&&out>.4)w*=1+DR.esc*A.lim*(1-sm(.45,1.1,rb/out));
 // pointed far enough into the road: more wheel only keeps pace with it. The nose is never turned back. Gripping, that is measured against the road
 // half a second ahead; sliding, against what this bend needs at this speed: a gentle one gets a small slide, a hairpin the whole car across the road
 const K=sm(0,1,C.kd);
 if(A.lim>0&&as>.04&&V>3){const r=Math.max(0,kN);if(w>r){const a=S+V*.45+2,lo=.32*(1-sm(4,13,V)),ka=Math.max(0,(t.at(t.k,a)+t.at(t.k,a+V*.25))*.5*ss),al=Math.min(mix(DR.n0,DR.nS,own0),Math.max(0,ra)/Math.max(V,6)/mix(DR.nT,DR.nQ,own0)+.03+.25*own0)+lo+DR.n1*sm(0,.055,ka)+(1-A.lim)*.25;
  const ke=Math.max(0,t.at(t.k,S+V*.35)*ss,t.at(t.k,S+V*.6)*ss*.95),n=Math.min(1,V*V*ke/aS),a2=DR.b1*n*(.69+.31*n*n)+(A.nm||.2)+DR.n2*(1-inB)+lo+H.wide*.8;
  // At high input give the driver room to change lanes. Restore the
  // full heading guard smoothly as the inside barrier approaches.
  const relief=lock*(A.mag||0)*sm(.5,2.6,ra)*(1-K);
  // Where there is room beside the car in a town nothing holds the nose
  // back. The road lends a hand again when a wall is a second away.
  const roomy=town*sm(.5,1.5,(ra-V*Math.max(0,Math.sin(wrap(C.psi-t.th_(S))*ss))*.75)/2);
  w=mix(w,r,A.lim*(open?1-own:1-.45*own)*(1-relief)*(1-roomy)*mix(sm(al-.13,al+.01,wrap(C.psi-t.th_(a))*ss),sm(a2-.18,a2+.02,wrap(C.psi-t.th_(S+V*.1))*ss),ss===C.ks||inB>.4?K:0));}}
 // an open throttle works on a car that slides: driven rear wheels push the tail further round, driven front wheels pull the car straight
 // They take some of it, never all: with the wheel held over the nose still comes round, only slower than the car itself, and that is what closes the slide
 if(H.power&&K>.2&&V>6&&C.thr>.3){const q=H.power*K*sm(.3,.8,C.thr)*sm(.10,.30,b)*(sl*ss>0?1:0)*(H.power<0?(1-.85*C.gu)*Math.max(sm(.40,.66,b),sm(3.2,1.4,ra))/* they straighten what goes beyond their own angle, on any road, and what would run into the inside: the slide itself is his */:1);w=q<0?Math.max(w+q,Math.min(w,.56*Math.max(0,C.rw*ss))*sm(.35,.8,as)):w+q;}if(w<0)w=0;
 // In the street the nose does not run away from the car unless he meant it to: full lock on a light foot is a turn, not a slide
 if(cm>0&&V>2&&K<1){const q=Math.max(0,C.rw*ss)*(1-.55*sm(.06,.15,sl*ss))/* and the tail comes back in */;if(w>q)w=mix(w,q,cm*(1-K)*sm(.040,.085,sl*ss));}
 // nobody spins: near the end of the slide's reach the nose turns only as fast as the car comes round
 {const M=(DR.bM+DR.bX*(1-A.lim)*2.5+(I.hb>.3?.08+(open?DR.uT*(1-sm(10,18,V)):0):0)+(tn.tire===2?.05:0)+H.wide)*(1-.72*cm),r=Math.max(0,C.rw*ss);if(w>r)w=mix(w,r,sm(M-.24+.10*cm,M,sl*ss));}
 // lying against a barrier with the wheel turned into it: nothing to gain there
 if(as>.04&&V>1){const rm=t.lim(S,ss>0)-(ss>0?C.loc.d:-C.loc.d)-p.W/2,hi=wrap(C.psi-t.th_(S))*ss,r=Math.max(0,kN);if(rm<.45&&hi>-.03&&w>r)w=mix(w,r,1-sm(.10,.45,rm));}
 // A dry U-turn cannot start turning the opposite way while the front
 // axle is still pointing into the old turn. During an actual rear
 // breakaway the yaw moment also comes from the sliding rear tyres.
 // Keep this independent from the driver's hand animation and camera.
 const rolling=cl(ss*C.wheelA/Math.max(.0002,Math.min(.012,as*.055)),0,1);
 const sliding=sm(.055,.155,b)*sm(.06,.48,C.kd);
 const loading=(1-(1-sliding)*(1-rolling)*(1-rolling))*(held?.33+.67*sm(0,.030,as):1);
 // The hands move first, then the rim, then the car. A little of the turn
 // comes at once; the rest only as far as the front wheels have come round.
 const ratio=held&&A.lim>0&&V>4&&steering?cl(ss*(C.wheelA||0)/Math.max(.006,.86*ask(as)*reach(C)),0,1):1;
 const follow=1-town*(1-ratio)*.42*(1-sm(.10,.35,I.hb||0));
 let r=steering?ss*w*loading*follow:0;C.yk*=Math.exp(-dt/DR.kt);r+=C.yk;
 if(C.swingBack){
  r+=C.swingBack*(1-sm(.12,.32,b));
  C.swingBack*=Math.exp(-dt*10);
  if(Math.abs(C.swingBack)<.001)C.swingBack=0;
 }
 if(I.hold)r=0;
 const sr=su===0?.84:su===2?1.16:1;
 if(back)C.r*=Math.max(0,1-dt*8);
 else{
  const rate=Math.abs(r)<Math.abs(C.r)&&r*C.r>=0?DR.yr:DR.yl;
  const takeUp=.24*cityLoad*sm(9,22,V)*flex;
  const response=rate*sr*(H.nose+takeUp+.33*bite*(A.mag||0)*(1-H.nose));
  const delta=(cl(r,-4.4,4.4)-C.r)*Math.min(1,dt*response);
  // Limit the angular acceleration, not travel. The limit fades
  // completely once the tyres slide or the driver uses the handbrake.
  const change=dt*(1.2+cap*(18.8-3.3*sm(20,40,V)))*sr*H.nose;
  C.r+=mix(delta,cl(delta,-change,change),across);
 }
 // ---- the mass follows ------------------------------------------------------------------------------------------------
 // At road speed the mass can lag a light change of direction well
 // after the wheel has unwound. Load the tread earlier at small slip
 // angles. Peak grip, water, the loose surface and a slide are unchanged.
 const stableGrip=C.streetDrive&&A.mag>0?(1-sm(.015,.16,C.kd))*
  (1-sm(.02,.28,LS))*(1-sm(.06,.52,C.hydro||0)):0;
 // At high road speeds shorten the recovery of cars with softer
 // steering. Keep their weight on turn-in and preserve peak grip.
 const tread=stableGrip*(.27*sm(8,38,V)+.26*flex*sm(16,34,V));
 const sg=sl<0?-1:1,x=b/DR.b1;let aL=mix(aG*Math.min(1,b/(DR.b0*H.lag*(1+LOOSE.lean*LS)*(1-tread))),aS*(x<1?x*(1.45-.45*x*x):1)*(1-(1-DR.bi)*(1-sm(.08,DR.bt,C.kT))*C.bi),K)+K*.6*H.pull*Math.max(0,C.fd/m)*Math.sin(b);
 // An assisted turn can start running wide before the power slide starts.
 // Use the same steering demand on both sides of that transition. The
 // path may only tighten when the driver is steering into the slip.
 const assist=A.mag&&ss===sg?sm(.16,.60,as):0;
 const hard=lock*lock,wide=out/Math.max(1,V);
 if(C.powerSlide&&sl*ss>0){
  // Keep the loaded front tyre pulling as the rear breaks loose. Both
  // budgets already include standing water and surface contamination.
  const reserve=.28+.2*assist*sm(.04,.18,wide);
  const frontBite=mix(aG,aS,reserve)*sm(.012,.082,b)*lock;
  aL+=K*Math.max(0,frontBite-aL);
 }
 // Share one cornering and speed-scrub budget with the drift. Do not
 // add two independent boosts when the rear starts to slide.
 const push=assist?Math.min(1,A.mag*(.80*assist+.60*hard))*sm(.008,.09,b)*sm(0,.094,wide):0;
 // Held all the way over and still not coming in: the car is a touch too fast for the bend and lies against the outside, and the gas keeps it exactly there.
 // He asked for all of it, so the car helps: the engine holds back until it is slow enough to come away, and on a slippery bend the tyres dig in as well (gu)
 {const q=A.mag>0&&kN>0&&V>4?A.lim*sm(.6,.95,as)*sm(-1.3,-.3,out)*sm(3.6,1.1,rb):0;C.gw=q>.3?Math.min(1,C.gw+dt):Math.max(0,C.gw-dt*3);const h=q*sm(.04,.26,C.gw)/* passing along the edge is not hanging there */;C.gu+=(h-C.gu)*Math.min(1,dt*(h>C.gu?9:3.2));}
 const ov=C.ov=A.lim*Math.max(K*sm(.08,.30,b),push)*C.bm*sm(DR.h0,DR.h1,V/vb)*(sl*ss>0?1:0)*mix(DR.hb,1,sm(.1,.7,C.brk));
 aL*=1+DR.hx*ov*mix(SLICK.hx,1,Math.max(ST,.6*C.gu));aL*=1+.20*C.gu;
 if(A.lim>0&&V>5&&(K>.05||assist>0)){
  const he=wrap(hv-t.th_(S))*sg,d=sg*C.loc.d,side=V*Math.sin(he);
  const T=.5,q=S+V*.30,ri=t.lim(q,sg>0)-d-p.W/2-.25;
  const ro=t.lim(q,sg<0)+d-p.W/2-.30-p.L*.30*Math.sin(b);
  const x1=side*T+.5*(aL-V*V*t.at(t.k,S+V*T*.5)*sg)*T*T;
  C.bi+=(1-sm(.2,1.4,-x1-ro+.7)-C.bi)*Math.min(1,dt*12);
  // A deliberate tight line can use more of the inside lane. Restore
  // the full lookahead if the car is pointing across the lane.
  const h=T-.14*lock*assist*(1-sm(.38,.57,he));
  const inward=h===T?x1:side*h+.5*(aL-V*V*t.at(t.k,S+V*h*.5)*sg)*h*h;
  if(inward>ri){
   aL*=1-A.lim*Math.max(K,assist)*.9*sm(0,1,inward-ri);
  }else{
   // Predict outside clearance before the extra grip is applied so
   // the correction does not switch itself off on the following tick.
   const sweep=p.L*.5*(.36+.64*hard+(C.powerSlide?.8*K*lock:0))*sm(.015,.13,-he);
   const risk=-x1-ro+assist*(.5*T*T*Math.max(0,aL-aG)+sweep);
   const catchUp=assist*(.8+.2*hard)*sm(.005,.14,-he)*(1-.7*sm(.04,.45,C.hydro||0));
   const extra=Math.max(K*(1-sm(1.04,1.22,V/vb)),catchUp);
   aL*=1+A.lim*DR.net*mix(SLICK.net,1,Math.max(ST,.6*C.gu))*extra*sm(0,1.2+.4*assist,risk);
  }
 }
 // up against a barrier: it carries the car along, the tyres do not push on into it
 {const th=t.th_(S),rc=t.lim(S,sg>0)-(sg>0?C.loc.d:-C.loc.d)-p.W*.465-p.L*.47*Math.abs(Math.sin(C.psi-th));C.gl=0;if(rc<.30&&wrap(hv-th)*sg>-.06){const q=1-sm(0,.30,rc);C.gl=aL*q;aL-=C.gl;}}/* gl: what the barrier takes, and what rubbing along it costs */
 aL*=1+.39*trail-.10*overload;
 C.rw=sg*aL/Math.max(V,3);const load=cl(aL/aG,0,1);
 // ---- letting the tail go: brake, handbrake, a lower gear, a lift with a quick hand, or simply too much of everything ----------------
 C.bc=cl(C.bc+dt*(I.brk>.3&&V>8?4:-.33),0,1);C.kT+=dt;C.bkA=I.brk>.12?0:C.bkA+dt;C.lfA=C.thr<.2&&C.thP>.45?0:C.lfA+dt;C.shA=C.shT>0&&C.shDir<0&&C.shM?0:C.shA+dt;C.pwT=as>.9&&b>DR.b0*.9&&V>13&&C.thr>.4&&inB>.3?C.pwT+dt:0;
 let k=0;if(V>DR.v0&&(as>(inB>.25?DR.tB:DR.tS)||fresh&&inB>.25&&!C.kk))k=I.hb>.3?1.25:C.bkA<.30?1:C.shA<.30&&as>.2?.85:cm<.5&&C.lfA<.35&&(as>.4&&C.sv>1.2&&V>15||H.lift>0&&as>.22&&inB>.4&&V>12)?.62+.4*H.lift:cm<.5&&C.pwT>.40?.5:LS>.4&&as>LOOSE.go&&inB>.25&&V>10?.55*LS:0;
 if(!C.kd||I.hb>.3||C.bkA<.30||C.shA<.30||sl*ss<0)C.powerSlide=false;
 if(k&&!C.kk){
  C.powerSlide=k===.5&&C.kd<.35;C.kk=1;const more=C.kd>.35&&C.ks===ss;C.yk=ss*k*[.85,1,1.18][tn.brake??1]*(awd?.9:1)*(more?.45:1)*(1-.38*cm)*DR.kick*H.kick*(.55+.45*sm(.05,.5,as))*(.5+.5*sm(.006,.035,kb))*sm(DR.v0-2,12,V);if(!more){C.kT=0;C.ks=ss;C.ev.push({t:'kick',hb:I.hb>.3?1:0,k});}}else if(!k)C.kk=0;
 // across to the other side while it still slides: the tail swings over without catching
 if(C.kd>.30&&ss!==C.ks&&as>.30&&sl*C.ks<.06&&(inB>.4||as>.6)){C.ks=ss;C.kd=Math.max(C.kd,.9);C.kT=0;C.yk=ss*DR.kick*.5*H.swing;C.ev.push({t:'kick',hb:0,sw:1,k:.7});}
 {const same=as>.05&&ss===C.ks,opp=as>.10&&ss!==C.ks;const q=C.kT<.16?14:same?(k?6:(C.thr>.3?[-.20,-.14,-.08]:[-.34,-.10,-.05])[df]*(C.thr>.3?H.holdT:H.hold)*(1-LOOSE.hold*LS)*(1+3*cm)-(C.kT>.45?.7*cm:0)-(b<.10&&C.kT>.5?1.6*(1-.5*LS):0)):opp?(b>.16?-1.3:-7):b>.12?-1:-4.5;C.kd=cl(C.kd+dt*(q-(V<6?3:0)),0,1);}
 // ---- the lamp: lit while it slides, gold once it has been held at a good angle; a good slide shoots out of the bend ------------------
 if(C.kd>.4&&b>.13&&V>7){C.lampT+=dt*(b>.24&&b<.78?1:.35);C.lamp=C.lampT>.95?2:1;if(C.wallT>0)C.lampT=0;}else if(C.lamp&&C.kd<.35){if(C.lampT>.45){C.exK=C.lamp;C.exT=C.lamp>1?DR.xt:.6;C.ev.push({t:'out',g:C.lamp>1?1:0});}C.lamp=0;C.lampT=0;}else if(!C.lamp)C.lampT=0;
 C.exT=C.thr>.5?Math.max(0,C.exT-dt):Math.max(0,C.exT-dt*2);
 // ---- push, brakes, and what a slide costs --------------------------------------------------------------------------------------------
 motor(C,dt,I,V,load,DR.sing*(1+.35*Math.sin(C.kT*17)*Math.exp(-C.kT*1.2))*C.kd*sm(.12,.30,b),1-.92*A.lim*Math.max(C.kd,.35*as,C.gu)*C.bm*sm(-1,1.8,V-vb*(1-(A.mag>0?.07*A.lim*sm(.6,.95,as):0)-.09*C.gu)));
 const R=C.ratio(),thr=C.stun>0?0:C.thr,drag=.5*1.2*p.cda*(1-.42*C.draft)*V*V+.013*m*G,eb=C.hs||I.hold?0:(1-Math.min(1,thr*3))*(e.fric[0]+e.fric[1]*C.rpm)*R/p.Rw*DR.ebrk*(1-.9*C.kd)+(C.shBad>0?m*3:0);if(C.shBad>0)C.shBad-=dt;
 C.bkT=C.brk>.05?C.bkT+dt:0;let bg=DR.br0+(DR.br1-DR.br0)*sm(17,44,V);
 // the brake knows the bends ahead, but not what they are paved with (A.kn: how much of that it knows): pressed late it bites as hard as they ask for
 if(C.brk>.05&&A.bh>0&&V>6){let nd=-9;for(let z=4;z<112;z+=4){const k=Math.abs(t.at(t.k,S+z));if(k<.007)continue;const aZ=t.pa?aG*mix(1,gripAt(t,S+z,C.rainTime!=null,C.loc.d),A.kn||0)/Math.max(.3,C.sg):aG,q=aZ*(DR.gs-(DR.gs-DR.gh)*sm(18,34,Math.sqrt(aZ*1.25/k)))*.96/k*DR.bv*DR.bv,a=(V*V-q)/(2*Math.max(z-V*.10,3));if(a>nd)nd=a;}
  C.nd=nd;if(nd>0)bg=Math.max(bg,Math.min(A.bh*DR.bh,nd/G*DR.bf));}
 // Project normal load onto the incline. Gravity along it is applied by roll().
 const grade=t.at(t.g,S),normal=1/Math.hypot(1,grade);
 // A relaxed driver's posture must not take away wheel torque or
 // delay a requested stop. Keep the softer pedals for 緩行 only.
 const foot=C.streetDrive?0:cm
 // a tyre that has to steer hard has less left to stop with: brake and wheel together throw the car into the bend instead of parking it
 const share=1-DR.brT*sm(.30,.85,as)*sm(9,15,V);
 const ab=normal*H.stop*C.sb*(share*C.brk*bg*(.52-.14*foot+(.48+.14*foot)*sm(0,.17+.16*foot,C.bkT))+(C.hb||0)*.22)*G*Math.sqrt(1-(.50*load)**2)*(1-(1-mix(DR.brL,mix(DR.brS,DR.brO,sm(1.04,1.22,V/vb)),C.bm))*sm(.15,.6,C.kd));
 const scrub=V>3?.28*load*load*sm(12,30,V)*(1-K)+(C.sd||0)+3.2*C.gu*sm(-.5,2.5,V-vb*.86)+C.kd*H.cost*(1-LOOSE.cost*LS)*(DR.c0*sm(.06,.20,b)+DR.c1*sm(.30,.80,b)+DR.c2*sm(.72,.95,b)+C.bm*sm(.08,.30,b)*Math.min(DR.cm,Math.max(0,V-vb)*DR.ck))+DR.hs*ov+(rough>0?rough*2.4*H.bump:0)+(C.gl>0?DR.wf*C.gl*sm(5,13,V)*(A.wl||1)*sm(0,5,V-C.floorV()):0):0;
 const lowK=sm(1.5,5.5,V);C.over=0;
 return roll(C,dt,I,{V,hv,back,ob:b,thr,aF:(C.fd*(1-.20*foot)*(H.low+(H.high-H.low)*sm(18,42,V))*Math.cos(b)-drag-eb)/m+(C.exT>0&&thr>.5?[0,DR.x1,DR.x2][C.exK]*H.out*Math.min(1,C.exT*3):0),aB:ab+scrub,ag:gx*Math.cos(hv)+gz*Math.sin(hv),lowK,sp:.26*C.kd*thr*sm(.12,.30,b)});}
