// Arcade drive, the way mountain-battle cabinets feel. This file: the engine both cars share, and the rival's hands-on-rails version of the drive.
// The player's own car is in drive.js.
// The rival's wheel asks for a path and the car takes it at once, tail out a little; the engine follows the road speed through the gears and
// never lets go of the push. Pure logic, 240 steps a second, same state as the full simulation.
import {curve} from './cars.js';
export const G=9.81,PI=Math.PI,cl=(v,a,b)=>v<a?a:v>b?b:v,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);};
export const wrap=a=>{while(a>PI)a-=2*PI;while(a<-PI)a+=2*PI;return a;};
export const ARC={path:12,glide:5.2,nose:21,ang:9.5,rMin:4.6,lean:.17,pull:.30,ebrk:.62,sw:1,w0:.02,burn:.88,bite:2.4};
export const OUT={fx:0,fy:0,Tb:[0,0,0,0]};
export function arcReset(C){Object.assign(C,{r:0,rw:0,rf:0,bT:0,bV:0,kd:0,kk:0,ks:1,k1:1,kT:9,fT:9,fd:0,ws:0,wd:0,hot:0,over:0,
 /* the player's: */crT:0,crK:1,yk:0,vb:99,bm:0,bs:0,sT:9,sS:1,bi:1,gu:0,gw:0,bkT:0,bkA:9,lfA:9,shA:9,pwT:0,sv:0,s1:0,lamp:0,lampT:0,exT:0,exK:0,gl:0,brn:0,bc:0,ov:0,nd:0,cv:0,ct:0,cr:0,ta0:0});}
/** engine, clutch, gears and what the driven wheels push with; the same for both cars.
 *  sing: how much higher a sliding tail lets the revs run; keep: the share of the push that reaches the road */
export function motor(C,dt,I,V,load,sing,keep){const p=C.sp,e=p.eng,awd=p.drive==='AWD',m=p.m;
 const R=C.ratio(),rIn=C.rpmIn(C.gear);let thr=C.thr;if(C.stun>0){C.stun-=dt;thr=0;}const free=I.launchHold||!!C.hs||C.shH&&C.shT>0;const rpm=C.we*30/PI;
 if(C.cut>0)C.cut-=dt;
 const lim=!free&&rIn>e.lim-40&&thr>.2;if((free&&rpm>e.lim||lim)&&C.cut<=0){C.cut=free?.055:.085;C.ev.push({t:'limit'});}
 if(e.turbo){const tq=(C.hs?0:thr)*sm(e.spool*.40,e.spool*.95,rpm);const rate=tq>C.boost?(sm(1300,e.spool,rpm)*2.6+.6)/e.lag:thr<.2?3.0:1.4;const b0=C.boost;C.boost+=cl(tq-C.boost,-1,1)*(1-Math.exp(-dt*rate*(C.perfT>0?1.6:1)));if(C.thr>.45)C.bvL=0;if(b0>.45&&C.thr<.25&&C.thP>.4&&C.shT<=0&&!C.hs&&!C.bvL){C.bvL=1;C.ev.push({t:'bov',k:b0});}}
 if(C.thr<.12&&C.thP>.55&&rpm>e.red*.62&&!C.lfL&&C.shT<=0){C.lfL=1;C.ev.push({t:'lift',rpm,red:e.red});}else if(C.thr>.5)C.lfL=0;
 C.thP=C.thP===undefined?0:C.thP+(C.thr-C.thP)*Math.min(1,dt*9);if(C.perfT>0)C.perfT-=dt*1.1;
 const lr=e.red*.64;// where the clutch bites when it pulls away
 if(free){const we0=C.we;const th=C.hs?(C.hs.up&&C.hs.tb>.045?.92:0):C.shT>0?0:thr;const Te=C.cut>0&&!C.hs?-(e.fric[0]+e.fric[1]*rpm)*.8:th*curve(e,rpm)/1.42*(1+(e.turbo||0)*C.boost)-(1-th)*(e.fric[0]+e.fric[1]*rpm);C.we+=dt*(rpm<e.idle&&th<.1?(e.idle-rpm)*.25:Te)/e.inertia;
  if(C.hs){const h=C.hs;if(h.up&&h.tb>.045&&C.cut<=0){h.rt=h.rt||Math.max(4600,(h.tg*1.085-C.rpm)/.27);C.we=we0+h.rt*sm(.03,.10,h.tb)*PI/30*dt;}else if(!h.up)C.we=Math.max(C.we,we0-3600*PI/30*dt);
   if(h.auto&&h.go&&h.tb>.045){const T=h.tg*1.012*PI/30;h.ra=h.ra||Math.max(5200,(h.tg-h.r1)/.30);C.we=we0+cl(T-we0,-6000*PI/30*dt,h.ra*sm(.03,.10,h.tb)*PI/30*dt);h.up=1;}}
  else if(C.shT>0&&C.shQ){const T=C.rpmIn(C.shTo)*PI/30;C.we+=(T-C.we)*Math.min(1,dt*(C.shQ===2?60:22));}}
 else{// in gear the rev counter is the road speed: it climbs when the car climbs, no hunting, no hanging. A sliding tail lets it sing a little higher
  let T=C.rpmIn(C.shT>0?C.shTo:C.gear)*(1+sing*thr+.30*C.ws);if(C.gear===1&&C.shT<=0)T=Math.max(T,e.idle+(lr-e.idle)*Math.min(1,thr*1.2)*(1-sm(5,13,V)*.6));T=Math.max(T,e.idle);if(T>e.lim)T=e.lim-(C.cut>.04?210:0);
  C.we+=(T*PI/30-C.we)*Math.min(1,dt*(C.shT>0?30:24));}
 if(C.we<e.idle*.55*PI/30)C.we=e.idle*.55*PI/30;C.rpm=C.we*30/PI;C.load=C.hs?(C.hs.up?.7:.05):thr>.05?thr:-.3;
 // ---- push: torque through the gear, held through the change, capped by what the driven tyres can put down ------------
 const rp=cl(C.gear===1?Math.max(rIn,lr*.92):rIn,e.idle,e.lim);let F=0;if(!C.hs&&!I.hold&&!(C.shH&&C.shT>0)){F=thr*curve(e,rp)*(1+(e.turbo||0)*Math.max(C.boost,.40*thr))*R*.93/p.Rw*cl((e.lim+30-rIn)/140,0,1);F=Math.min(F,(awd?.98:.80)*p.mu*G*m*Math.sqrt(1-(.50*load)**2));F*=keep;}
 if(C.launch>0){const q=C.launchQ??1;F*=[.80,1,1.16][q];C.ws=thr*(1-sm(3,10,V))*[.9,.55,.32][q]*(awd?.6:1);if(V>11)C.launch=0;}else C.ws=Math.max(0,C.ws-dt*3);
 if(C.brn>0){C.brn-=dt;F*=1-ARC.burn*cl(C.brn/ARC.bite,0,1);C.ws=Math.max(C.ws,thr*.75*cl(C.brn/1.3,0,1)*(awd?.6:1));}// getting going again after a real crash: the wheels spin, the engine howls, the car follows
 if(C.perfT>0)F*=1+.17*Math.min(1,C.perfT);C.fd+=(F-C.fd)*Math.min(1,dt*(F>C.fd?20:26));}
/** C car, I pedals; u,v speed in the car's own frame; gx,gz pull of the slope; returns the forces the body feels (for pitch and roll) */
export function arc(C,dt,I,u,v,spd,gx,gz,rough){
 const p=C.sp,e=p.eng,t=C.tr,W=C.w,A=C.asst,S=C.loc.s,awd=p.drive==='AWD',m=p.m,s0=cl(I.st,-1,1);
 const back=u<-.4&&spd>.4;let hv=spd>.25&&!back?Math.atan2(C.vz,C.vx):C.psi;const be=back?0:cl(wrap(hv-C.psi),-1.2,1.2);let V=back?0:spd;
 // ---- what the hands ask for -------------------------------------------------------------------------------------
 const tn=p.tune||{},su=tn.susp??1,df=tn.diff??1,hT=(W[0].T+W[1].T+W[2].T+W[3].T)/4;C.hot=cl((hT-(p.heatK>1.2?152:118))*.0011*(p.heatK||1),0,.055);
 const aM=C.sg*(C.gk??1)*(1-.28*(C.hydro||0)-(C.surfaceSlip||0))*(p.aM*G+1.14*p.cl/m*V*V*p.mu)*(1-C.hot)*(su===2?.985:1)*(df===2&&C.kd<.1?.985:1)*(1+.16*Math.min(1,C.hook))*(1+(A.tw||.22)*C.kd*(1-(A.tw?.35:.75)*sm(18,32,V)))*(rough>.5?.86:1);const cap=Math.min(aM/Math.max(V,3),V/ARC.rMin);let want=s0*cap;
 const as=Math.abs(s0),ss=s0<0?-1:1;
 // sliding: the car also goes where its nose points
 if(C.kd>.02)want+=(cap*cl(-be/.50,-1,1)-want)*ARC.pull*C.kd;
 // nobody turns round on a mountain road: once the car points well across it, turning on in the same direction only keeps that angle
 if(as>.12&&V<22){const hz=wrap(hv-t.th_(S)),z=hz*ss;if(z>.45){const kN=V*t.at(t.k,S+V*.10)*ss;if(want*ss>kN)want+=(kN-want*ss)*ss*sm(.45,.80,z);}}
 want=cl(want,-cap*1.12,cap*1.12);if(I.hold)want=0;
 const sr=su===0?.84:su===2?1.16:1;C.fT+=dt;C.rw+=(want-C.rw)*Math.min(1,dt*(ARC.path+(ARC.glide-ARC.path)*sm(.2,.95,C.kd)*(1-ARC.sw*(1-sm(.30,.75,C.fT))))*sr);C.rf+=(want-C.rf)*Math.min(1,dt*ARC.nose*sr);
 const sg=C.rw<0?-1:1,load=cl(Math.abs(C.rw)*Math.max(V,3)/aM,0,1);
 // ---- the tail ------------------------------------------------------------------------------------------------------
 // a dab of the brake (or the handbrake) with the wheel turned throws it out, and so does holding full lock at speed. Throttle keeps it out;
 // flick the wheel across and it swings to the other side without catching; let the wheel come back and it settles with one small counter-swing
 const on=V>7&&as>.18&&(I.hb>.3||I.brk>.12);C.kT+=dt;if(on&&!C.kk){C.kk=1;if(C.kd<.35){C.kT=0;C.ev.push({t:'kick',hb:I.hb>.3?1:0});}C.ks=ss;}else if(!on)C.kk=0;
 const kA=t.at(t.k,S+V*.30)*ss,bend=sm(.002,.012,kA);// is there a bend that way? on a straight the tail calms down by itself
 const fl=on?0:sm(.80,.97,as)*sm(9,14,V)*sm(.45,.85,load)*(.30+.70*bend);if(fl>.05&&(C.kd<.2||C.ks===ss)){if(C.kd<.2)C.ks=ss;const k0=C.kd;C.kd=Math.max(C.kd,Math.min(.9,C.kd+dt*2.5*fl));if(k0<.45&&C.kd>=.45&&C.kT>.8){C.kT=0;C.ev.push({t:'kick',hb:0});}}
 const same=as>.14&&ss===C.ks,flip=as>.34&&ss!==C.ks&&C.kd>.30&&bend>.4;if(flip&&C.bT*ss>=0){C.ks=ss;C.kd=Math.max(C.kd,.92);C.kT=0;C.ev.push({t:'kick',hb:0,sw:1});}
 C.kd=cl(C.kd+dt*(on&&same?7.5:same?((C.thr>.3?[-.17,-.12,-.07][df]:[-.95,-.62,-.36][df])-1.1*(1-bend)):flip?-.45:-1.55),0,1);if(V<6)C.kd=Math.max(0,C.kd-dt*3);
 if(C.ks!==C.k1){C.k1=C.ks;if(C.kd>.3)C.fT=0;}
 const lean=ARC.lean*sm(.36,1,load)*sm(11,22,V),slide=C.kd*(I.hb>.3?.10:0)*sm(.05,.36,load)+C.kd*[.88,1,1.12][tn.brake??1]*(.52*sm(.05,.36,load)*sm(6,11,V));let tg=(sg*lean*(A.sl<1?.5+.5*A.sl:1)+sg*slide*(A.sl||1))*(awd?.90:1)*(p.tune&&p.tune.tire===2?1.12:1);
 // the angle closes before the tail or the nose reaches a barrier: whatever room there is on both sides sets how far round the car may lie
 let bl=-1.2,bh=1.2;if(V>6){const h=p.L*.47,d=C.loc.d,k=t.at(t.k,S),cu=.5*k*h*h,he=wrap(hv-t.th_(S)),vl=V*Math.sin(he)*.17,a=S+V*.22,n=S+h,z=Math.max(0,S-h),w=p.W*.5+.12,
   // room left for the nose and for the tail, right and left; in a bend the road curls round the nose and away from the tail
   Rn=Math.min(t.edge(S,true),t.edge(n,true),t.edge(a,true)+.25)-d-Math.max(0,vl)-w+cu,Rt=Math.min(t.edge(S,true),t.edge(z,true))-d-Math.max(0,vl)-w+cu,Ln=Math.min(t.edge(S,false),t.edge(n,false),t.edge(a,false)+.25)+d+Math.min(0,vl)-w-cu,Lt=Math.min(t.edge(S,false),t.edge(z,false))+d+Math.min(0,vl)-w-cu;
  const mR=Math.asin(cl(Math.min(Rn,Lt)/h,.03,.98)),mL=Math.asin(cl(Math.min(Ln,Rt)/h,.03,.98));bl=Math.min(-mL-he,-.03);bh=Math.max(mR-he,.03);
  // a car lying across the road needs the room: heading for the inside barrier with its nose it drifts out a little rather than folding up
  const g=sg>0?tg-bh:bl-tg,ins=sg>0?Rn<Lt:Ln<Rt;C.wd=C.wd||0;C.wd+=((g>.02&&ins?Math.min(1,g*2.4)*C.kd*sm(ARC.w0,ARC.w0+.07,he*sg):0)-C.wd)*Math.min(1,dt*6);C.rw-=sg*C.wd*cap*.55*dt*ARC.path;tg=cl(tg,bl,bh);}
 {const out=Math.abs(tg)>Math.abs(C.bT)||tg*C.bT<0,wn=out?8.6:5.4;C.bV+=((tg-C.bT)*wn*wn-2*(out?.68:.60)*wn*C.bV)*dt;C.bT=cl(C.bT+C.bV*dt,-1,1);if(C.bT>bh){C.bT+=(bh-C.bT)*Math.min(1,dt*22);C.bV=Math.min(C.bV,0);}else if(C.bT<bl){C.bT+=(bl-C.bT)*Math.min(1,dt*22);C.bV=Math.max(C.bV,0);}}
 const lowK=sm(1.5,5.5,V);const rT=C.rf+ARC.ang*(be+C.bT)*lowK;
 if(back)C.r*=Math.max(0,1-dt*8);else C.r+=(cl(rT,-3.4,3.4)-C.r)*Math.min(1,dt*(V<5?14:19));
 // ---- push, brakes and the price of a bend: turning the wheel is free, a slide on the throttle costs next to nothing; only a car that is
 // nearly sideways, or one that slides with the throttle shut, really loses speed -----------------------------------------------------------
 const ob=Math.abs(be);motor(C,dt,I,V,load,.075*C.kd*sm(.12,.30,ob),1);const R=C.ratio(),thr=C.stun>0?0:C.thr;
 const drag=.5*1.2*p.cda*(1-.42*C.draft)*V*V+.013*m*G,eb=C.hs||I.hold?0:(1-Math.min(1,thr*3))*(e.fric[0]+e.fric[1]*C.rpm)*R/p.Rw*ARC.ebrk+(C.shBad>0?m*3:0);if(C.shBad>0)C.shBad-=dt;
 const ab=C.sb*C.brk*p.mu*.985*G*Math.sqrt(1-(.50*load)**2)+(C.hb||0)*.34*G;
 const scrub=V>3?.28*load*load*sm(12,30,V)+((thr>.25?.12+.28*sm(18,34,V):1.5)*sm(.10,.30,ob)+2.6*sm(.86,1.0,ob))*C.kd+(rough>0?rough*2.4:0)+(C.sd||0):0;
 return roll(C,dt,I,{V,hv,back,ob,thr,aF:(C.fd-drag-eb)/m,aB:ab+scrub,ag:gx*Math.cos(hv)+gz*Math.sin(hv),lowK,sp:.26*C.kd*thr*sm(.12,.30,ob)});}
/** move the car on and turn its wheels; the forces go back to the springs */
export function roll(C,dt,I,q){const p=C.sp,m=p.m,W=C.w,awd=p.drive==='AWD';let V=q.V,hv=q.hv;
 if(q.back){const k=Math.max(0,1-dt*5);C.vx*=k;C.vz*=k;}
 else{V+=(q.aF+(I.hold?0:q.ag))*dt;const br=q.aB*dt;V=V>br?V-br:0;if(I.hold)V*=.9;
  hv+=C.rw*dt*q.lowK+(1-q.lowK)*(C.r*dt-wrap(hv-C.psi)*Math.min(1,dt*9));C.vx=V*Math.cos(hv);C.vz=V*Math.sin(hv);}
 // wheels roll with the road, the driven pair spins up in a slide or off the line
 const Tb=OUT.Tb,bt=C.brk*m*G*1.42*p.Rw*p.brk;Tb[0]=Tb[1]=bt*p.bias/2;Tb[2]=Tb[3]=bt*(1-p.bias)/2;const sp_=.035*q.thr+q.sp+.55*C.ws;
 const fwd=p.drive==='FWD';for(let i=0;i<4;i++){const w=W[i],dr=fwd?i<2:i>1||awd;let o=(w.vl||0)/p.Rw;if(dr)o=(o+(C.ws>.05?C.ws*9:0))*(1+sp_*(i>1||fwd?1:.4));if(i<2&&C.brk>.3)o*=1-.075*C.brk;if(i>1&&C.hb>.3)o=0;w.om+=(o-w.om)*Math.min(1,dt*(i>1&&C.hb>.3?60:32));w.spin+=w.om*dt;}
 const ax=q.back?0:V<.05&&q.aB>Math.abs(q.aF)?0:q.aF-q.aB,ay=C.rw*V;C.ax+=(ax-C.ax)*Math.min(1,dt*16);C.ay+=(ay-C.ay)*Math.min(1,dt*16);C.Tc=C.fd*p.Rw/Math.max(1,C.ratio());
 OUT.fx=m*ax;OUT.fy=m*ay;return OUT;}
