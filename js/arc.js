// Arcade drive, the way mountain-battle cabinets feel. The wheel asks for a path and the car takes it at once, tail out a little;
// the engine follows the road speed through the gears and never lets go of the push.
// What separates good from bad: too much lock scrubs speed, the dab of the brake decides when the tail comes round, the right gear
// keeps the engine on the boil, and the line does the rest. Pure logic, 240 steps a second, same state as the full simulation.
import {curve} from './cars.js';
const G=9.81,PI=Math.PI,cl=(v,a,b)=>v<a?a:v>b?b:v,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);};
const wrap=a=>{while(a>PI)a-=2*PI;while(a<-PI)a+=2*PI;return a;};
export const ARC={path:12,nose:21,ang:6.2,rMin:4.6,lean:.155,slide:.40,over:4.6,ebrk:.62,tight:.12};
const OUT={fx:0,fy:0,Tb:[0,0,0,0]};
export function arcReset(C){C.rw=0;C.rf=0;C.bT=0;C.kd=0;C.kk=0;C.ks=1;C.fd=0;C.ws=0;C.kT=9;C.lastOv=0;C.surge=0;C.lmT=0;}
/** C car, I pedals; u,v speed in the car's own frame; gx,gz pull of the slope; returns the forces the body feels (for pitch and roll) */
export function arc(C,dt,I,u,v,spd,gx,gz,rough){
 const p=C.sp,e=p.eng,t=C.tr,W=C.w,A=C.asst,S=C.loc.s,awd=p.drive==='AWD',m=p.m,s0=cl(I.st,-1,1);
 const back=u<-.4&&spd>.4;let hv=spd>.25&&!back?Math.atan2(C.vz,C.vx):C.psi;const be=back?0:cl(wrap(hv-C.psi),-1.2,1.2);let V=back?0:spd;
 // ---- what the hands ask for -------------------------------------------------------------------------------------
 const tn=p.tune||{},su=tn.susp??1,df=tn.diff??1,hT=(W[0].T+W[1].T+W[2].T+W[3].T)/4;C.hot=cl((hT-(p.heatK>1.2?152:118))*.0011*(p.heatK||1),0,.055);
 const aM=(p.aM*G+1.14*p.cl/m*V*V*p.mu)*(1-C.hot)*(su===2?.985:1)*(df===2&&C.kd<.1?.985:1)*(1+.16*Math.min(1,C.hook))*(1+ARC.tight*C.kd*(1-sm(17,27,V)))*(rough>.5?.86:1);const cap=Math.min(aM/Math.max(V,3),V/ARC.rMin);let want=s0*cap;
 // help, never hands: only once the player steers into a bend does the car lean toward the bend's own arc
 if(A.mag>0&&V>7){const need=cl(V*t.at(t.k,S+V*.17),-cap,cap);if(need*s0>0)want+=(need-want)*A.mag*sm(.10,.40,Math.abs(s0))*sm(.08,.30,Math.abs(need)/cap);}
 // steering away from a barrier that is coming up counts double
 if(A.grd>0&&V>7&&Math.abs(s0)>.12){const d=C.loc.d,he=wrap(hv-t.th_(S)),vc=V*Math.sin(he);if(Math.abs(vc)>.6){const R=vc>0,room=t.lim(S+V*.12,R)-(R?d:-d)-p.W/2-.12;const q=1-room/(Math.abs(vc)*.55);if(q>0&&s0*vc<0)want+=(vc>0?-1:1)*Math.min(1,q)*A.grd*cap*.6;}}
 want=cl(want,-cap*1.12,cap*1.12);if(I.hold)want=0;
 const sr=su===0?.84:su===2?1.16:1;C.rw+=(want-C.rw)*Math.min(1,dt*ARC.path*sr);C.rf+=(want-C.rf)*Math.min(1,dt*ARC.nose*sr);
 const sg=C.rw<0?-1:1,load=cl(Math.abs(C.rw)*Math.max(V,3)/aM,0,1);C.arcL=load;
 // ---- the tail ------------------------------------------------------------------------------------------------------
 // a dab of the brake (or the handbrake) with the wheel turned throws it out; throttle and lock hold it there, straightening the wheel brings it back
 const on=V>8.5&&Math.abs(s0)>.28&&(I.hb>.3||I.brk>.22);if(on&&!C.kk){C.kk=1;C.ks=s0<0?-1:1;if(C.kd<.35){C.kT=0;C.ev.push({t:'kick',hb:I.hb>.3?1:0});}}else if(!on)C.kk=0;C.kT+=dt;
 const same=Math.abs(s0)>.20&&(s0<0?-1:1)===C.ks;C.kd=cl(C.kd+dt*(on&&same?6.5:same?(C.thr>.3?[-.32,-.26,-.19][df]:[-1.25,-.80,-.45][df]):-2.9),0,1);if(V<6)C.kd=Math.max(0,C.kd-dt*3);
 const lean=ARC.lean*sm(.42,1,load)*sm(12,23,V),slide=ARC.slide*[.86,1,1.15][tn.brake??1]*C.kd*sm(.10,.55,load)*sm(6.5,12,V);let tg=sg*(lean+slide)*(awd?.84:1)*(p.tune&&p.tune.tire===2?1.18:1);
 // the angle closes before the tail (outside) or the nose (inside) reaches a barrier
 if(V>6&&Math.abs(tg)>.03){const q=Math.sin(wrap(C.psi-t.th_(S)))*p.L*.47,a=t.lim(Math.max(0,S-p.L*.4),sg<0)+sg*(C.loc.d-q)-p.W*.47,b=t.lim(S+p.L*.4,sg>0)-sg*(C.loc.d+q)-p.W*.47;tg*=.25+.75*cl((Math.min(a,b)-.04)/.55,0,1);}C.bT+=(tg-C.bT)*Math.min(1,dt*(Math.abs(tg)>Math.abs(C.bT)?7.2:4.2));
 const lowK=sm(1.5,5.5,V);const rT=C.rf+ARC.ang*(be+C.bT)*lowK;
 if(back)C.r*=Math.max(0,1-dt*8);else C.r+=(cl(rT,-3.4,3.4)-C.r)*Math.min(1,dt*(V<5?14:19));
 // ---- engine -----------------------------------------------------------------------------------------------------------
 const R=C.ratio(),rIn=C.rpmIn(C.gear);let thr=C.thr;if(C.stun>0){C.stun-=dt;thr=0;}const free=I.launchHold||!!C.hs||C.shH&&C.shT>0;const rpm=C.we*30/PI;
 if(C.cut>0)C.cut-=dt;
 const lim=!free&&rIn>e.lim-40&&thr>.2;if((free&&rpm>e.lim||lim)&&C.cut<=0){C.cut=free?.055:.085;C.ev.push({t:'limit'});}
 if(e.turbo){const tq=(C.hs?0:thr)*sm(e.spool*.40,e.spool*.95,rpm);const rate=tq>C.boost?(sm(1300,e.spool,rpm)*2.6+.6)/e.lag:thr<.2?3.0:1.4;const b0=C.boost;C.boost+=cl(tq-C.boost,-1,1)*(1-Math.exp(-dt*rate*(C.perfT>0?1.6:1)));if(C.thr>.45)C.bvL=0;if(b0>.45&&C.thr<.25&&C.thP>.4&&C.shT<=0&&!C.hs&&!C.bvL){C.bvL=1;C.ev.push({t:'bov',k:b0});}}
 if(C.thr<.12&&C.thP>.55&&rpm>e.red*.62&&!C.lfL&&C.shT<=0){C.lfL=1;C.ev.push({t:'lift',rpm});}else if(C.thr>.5)C.lfL=0;
 C.thP=C.thP===undefined?0:C.thP+(C.thr-C.thP)*Math.min(1,dt*9);if(C.perfT>0)C.perfT-=dt*1.1;
 const lr=e.red*.64;// where the clutch bites when it pulls away
 if(free){const we0=C.we;const th=C.hs?(C.hs.up&&C.hs.tb>.045?.92:0):C.shT>0?0:thr;const Te=C.cut>0&&!C.hs?-(e.fric[0]+e.fric[1]*rpm)*.8:th*curve(e,rpm)/1.42*(1+(e.turbo||0)*C.boost)-(1-th)*(e.fric[0]+e.fric[1]*rpm);C.we+=dt*(rpm<e.idle&&th<.1?(e.idle-rpm)*.25:Te)/e.inertia;
  if(C.hs){const h=C.hs;if(h.up&&h.tb>.045&&C.cut<=0){h.rt=h.rt||Math.max(4600,(h.tg*1.085-C.rpm)/.27);C.we=we0+h.rt*sm(.03,.10,h.tb)*PI/30*dt;}else if(!h.up)C.we=Math.max(C.we,we0-3600*PI/30*dt);
   if(h.auto&&h.go&&h.tb>.045){const T=h.tg*1.012*PI/30;h.ra=h.ra||Math.max(5200,(h.tg-h.r1)/.30);C.we=we0+cl(T-we0,-6000*PI/30*dt,h.ra*sm(.03,.10,h.tb)*PI/30*dt);h.up=1;}}
  else if(C.shT>0&&C.shQ){const T=C.rpmIn(C.shTo)*PI/30;C.we+=(T-C.we)*Math.min(1,dt*(C.shQ===2?60:22));}}
 else{// in gear the rev counter is the road speed: it climbs when the car climbs, no hunting, no hanging. A sliding tail lets it sing a little higher
  let T=C.rpmIn(C.shT>0?C.shTo:C.gear)*(1+.075*C.kd*thr*sm(.12,.30,Math.abs(be))+.30*C.ws);if(C.gear===1&&C.shT<=0)T=Math.max(T,e.idle+(lr-e.idle)*Math.min(1,thr*1.2)*(1-sm(5,13,V)*.6));T=Math.max(T,e.idle);if(T>e.lim)T=e.lim-(C.cut>.04?210:0);
  C.we+=(T*PI/30-C.we)*Math.min(1,dt*(C.shT>0?30:24));}
 if(C.we<e.idle*.55*PI/30)C.we=e.idle*.55*PI/30;C.rpm=C.we*30/PI;C.load=C.hs?(C.hs.up?.7:.05):thr>.05?thr:-.3;
 // ---- push: torque through the gear, held through the change, capped by what the driven tyres can put down ------------
 const rp=cl(C.gear===1?Math.max(rIn,lr*.92):rIn,e.idle,e.lim);let F=0;if(!C.hs&&!I.hold&&!(C.shH&&C.shT>0)){F=thr*curve(e,rp)*(1+(e.turbo||0)*Math.max(C.boost,.40*thr))*R*.93/p.Rw*cl((e.lim+30-rIn)/140,0,1);F=Math.min(F,(awd?.98:.80)*p.mu*G*m*Math.sqrt(1-(.70*load)**2));}
 if(C.launch>0){const q=C.launchQ??1;F*=[.80,1,1.16][q];C.ws=thr*(1-sm(3,10,V))*[.9,.55,.32][q]*(awd?.6:1);if(V>11)C.launch=0;}else C.ws=Math.max(0,C.ws-dt*3);
 if(C.perfT>0)F*=1+.17*Math.min(1,C.perfT);C.fd+=(F-C.fd)*Math.min(1,dt*(F>C.fd?20:26));
 const drag=.5*1.2*p.cda*(1-.42*C.draft)*V*V+.013*m*G,eb=C.hs||I.hold?0:(1-Math.min(1,thr*3))*(e.fric[0]+e.fric[1]*C.rpm)*R/p.Rw*ARC.ebrk+(C.shBad>0?m*3:0);if(C.shBad>0)C.shBad-=dt;
 const ab=C.brk*p.mu*.985*G*Math.sqrt(1-(.50*load)**2)+(C.hb||0)*.34*G;
 // ---- the price of a bend ------------------------------------------------------------------------------------------------
 const ov=sm(.84,1,Math.abs(s0))*sm(14,27,V)*(1-.6*C.kd);C.over=ov;const ob=Math.abs(be);
 const scrub=V>3?ARC.over*(A.ov??1)*ov+.95*load*load*sm(12,30,V)+(thr>.25?.75+1.5*sm(18,32,V):2.7)*C.kd*sm(.10,.30,ob)+(rough>0?rough*2.4:0):0;
 const cx=Math.cos(hv),cz=Math.sin(hv),ag=I.hold?0:gx*cx+gz*cz;const aF=(C.fd-drag-eb)/m,aB=ab+scrub;
 if(back){const k=Math.max(0,1-dt*5);C.vx*=k;C.vz*=k;}
 else{let a=aF+ag;V+=a*dt;const br=aB*dt;V=V>br?V-br:0;if(V<0)V=0;if(I.hold)V*=.9;
  hv+=C.rw*dt*lowK+(1-lowK)*(C.r*dt-wrap(hv-C.psi)*Math.min(1,dt*9));C.vx=V*Math.cos(hv);C.vz=V*Math.sin(hv);}
 // ---- wheels: roll with the road, the driven pair spins up in a slide or off the line -----------------------------------------
 const Tb=OUT.Tb,bt=C.brk*m*G*1.42*p.Rw*p.brk;Tb[0]=Tb[1]=bt*p.bias/2;Tb[2]=Tb[3]=bt*(1-p.bias)/2;const sp_=.035*thr+.26*C.kd*thr*sm(.12,.30,ob)+.55*C.ws;
 for(let i=0;i<4;i++){const w=W[i],dr=i>1||awd;let o=(w.vl||0)/p.Rw;if(dr)o=(o+(C.ws>.05?C.ws*9:0))*(1+sp_*(i>1?1:.4));if(i<2&&C.brk>.3)o*=1-.075*C.brk;if(i>1&&C.hb>.3)o=0;w.om+=(o-w.om)*Math.min(1,dt*(i>1&&C.hb>.3?60:32));w.spin+=w.om*dt;}
 const ax=back?0:V<.05&&aB>Math.abs(aF)?0:aF-aB,ay=C.rw*V;C.ax+=(ax-C.ax)*Math.min(1,dt*16);C.ay+=(ay-C.ay)*Math.min(1,dt*16);C.Tc=C.fd*p.Rw/Math.max(1,R);
 OUT.fx=m*ax;OUT.fy=m*ay;return OUT;}
