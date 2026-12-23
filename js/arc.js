// Arcade drive, the way mountain-battle cabinets feel. The wheel asks for a path and the car takes it at once, tail out a little;
// the engine follows the road speed through the gears and never lets go of the push.
// A thumb on glass is all or nothing: brake down, wheel over, both held. That has to be the slide itself, so with the wheel turned into a bend
// the brake throws the tail out and then only trims the speed to what the bend can take; the car lies across the road and glides round it until
// the wheel comes back. Turned too far it runs along the inside of the bend instead of into the barrier. Turned the wrong way, or not at all,
// nobody helps. What separates good from bad: when the tail is let go, the gear, the throttle on the way out, and the line.
// Pure logic, 240 steps a second, same state as the full simulation.
import {curve} from './cars.js';
const G=9.81,PI=Math.PI,cl=(v,a,b)=>v<a?a:v>b?b:v,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);};
const wrap=a=>{while(a>PI)a-=2*PI;while(a<-PI)a+=2*PI;return a;};
export const ARC={w0:.02,sw:1,off:.60,str:.60,sa:.80,sb:5,flr:5,path:12,glide:5.2,nose:21,ang:9.5,rMin:4.6,lean:.17,slide:.60,pull:.30,ebrk:.62,tight:.30,h0:.19,in:5};
const OUT={fx:0,fy:0,Tb:[0,0,0,0]};
export function arcReset(C){C.rw=0;C.rf=0;C.bT=0;C.bV=0;C.kd=0;C.kk=0;C.ks=1;C.fd=0;C.ws=0;C.kT=9;C.lastOv=0;C.surge=0;C.lmT=0;C.bm=0;C.bs=0;C.vb=99;C.tg0=0;C.fT=9;C.k1=1;}
/** C car, I pedals; u,v speed in the car's own frame; gx,gz pull of the slope; returns the forces the body feels (for pitch and roll) */
export function arc(C,dt,I,u,v,spd,gx,gz,rough){
 const p=C.sp,e=p.eng,t=C.tr,W=C.w,A=C.asst,S=C.loc.s,awd=p.drive==='AWD',m=p.m,s0=cl(I.st,-1,1);
 const back=u<-.4&&spd>.4;let hv=spd>.25&&!back?Math.atan2(C.vz,C.vx):C.psi;const be=back?0:cl(wrap(hv-C.psi),-1.2,1.2);let V=back?0:spd;
 // ---- what the hands ask for -------------------------------------------------------------------------------------
 const tn=p.tune||{},su=tn.susp??1,df=tn.diff??1,hT=(W[0].T+W[1].T+W[2].T+W[3].T)/4;C.hot=cl((hT-(p.heatK>1.2?152:118))*.0011*(p.heatK||1),0,.055);
 const aM=(p.aM*G+1.14*p.cl/m*V*V*p.mu)*(1-C.hot)*(su===2?.985:1)*(df===2&&C.kd<.1?.985:1)*(1+.16*Math.min(1,C.hook))*(1+(A.lim>0?ARC.tight:A.tw||.22)*C.kd*(1-(A.tw?.35:.75)*sm(18,32,V)))*(rough>.5?.86:1);const cap=Math.min(aM/Math.max(V,3),V/ARC.rMin);let want=s0*cap;
 // the bend the hands point into: how tight it gets within the next second, how fast it can be taken, and a short memory of it for the way out
 const as=Math.abs(s0),ss=s0<0?-1:1;let kb=0;if(V>3&&as>.12)for(let i=0;i<5;i++){const q=t.at(t.k,S+V*(.04+.20*i)+i)*ss;if(q>kb)kb=q;}
 const inB=sm(.003,.010,kb);if(C.bs!==ss){C.bs=ss;C.bm=0;}C.bm=as>.12?Math.max(inB,(C.bm||0)-dt*1.15):Math.max(0,(C.bm||0)-dt*5);const vb=kb>.002?Math.sqrt(aM*.93/kb):99;C.vb=vb;
 // help, never hands: only once the player steers into a bend does the car lean toward the bend's own arc
 if(A.mag>0&&V>7){const need=cl(V*t.at(t.k,S+V*.17),-cap,cap);if(need*s0>0)want+=(need-want)*A.mag*sm(.10,.40,Math.abs(s0))*sm(.08,.30,Math.abs(need)/cap);}
 // steering away from a barrier that is coming up counts double, and then the path answers at once, slide or no slide
 let esc=0;
 if(A.grd>0&&V>7&&Math.abs(s0)>.12){const d=C.loc.d,he=wrap(hv-t.th_(S)),vc=V*Math.sin(he);if(Math.abs(vc)>.6){const R=vc>0,room=t.lim(S+V*.12,R)-(R?d:-d)-p.W/2-.12;const q=1-room/(Math.abs(vc)*.55);if(q>0&&s0*vc<0){esc=Math.min(1,q*1.5);want+=(vc>0?-1:1)*Math.min(1,q)*A.grd*cap*.6;}}}
 // the barrier behind the car's back: with the tail against it the nose cannot come round, so the wheel alone has to bring the car off it, at once
 let off=0;if(A.lim>0&&V>4&&as>.2){const ro=t.lim(S,ss<0)-(ss<0?C.loc.d:-C.loc.d)-p.W/2;off=(1-sm(.15,.95,ro))*sm(.2,.6,as)*(1-sm(.06,.20,wrap(hv-t.th_(S))*ss));}
 // sliding: the car also goes where its nose points
 if(C.kd>.02)want+=(cap*cl(-be/.50,-1,1)-want)*ARC.pull*C.kd*(1-off);
 // once it slides the wheel sets how far the tail hangs out, and the car keeps to the bend as long as the wheel points into it
 if(A.lim>0&&C.kd>.1&&C.ks===ss&&C.bm>0){const nd=Math.min(cap,V*t.at(t.k,S+V*.15)*ss);if(nd>want*ss)want+=(nd-want*ss)*ss*A.lim*C.bm*sm(.1,.6,C.kd)*sm(.22,.48,as);}
 // turned further than the bend needs: the car leans in to the inside of the bend and runs along it, with room left for a nose that points inward.
 // On a straight it only keeps the car from being thrown across the road; where the road goes the other way there is no help at all
 let lm=0;if(A.lim>0&&V>4&&as>.2){const kN=t.at(t.k,S+V*.17),aw=sm(-.010,-.003,kN*ss),he=wrap(hv-t.th_(S)),q=ss>0,dd=(q?C.loc.d:-C.loc.d)+Math.max(0,V*Math.sin(he)*ss)*.10,ba=Math.max(C.ks===ss?C.tg0:0,Math.abs(C.bT)*.6),X=p.L*.47*Math.sin(ba)+p.W*.5*Math.cos(ba)+.24;
  const room=Math.min(t.lim(S,q),t.lim(S+V*.15,q),t.lim(S+V*.35,q))-dd-X,h0=ARC.h0*(1-ARC.str*C.kd*(1-C.bm))+.55*(1-sm(5,12,V))+(1-A.lim)*.25;const v0=V*Math.sin(h0),v1=Math.min(v0,room>0?Math.sqrt(2*ARC.in*room):Math.max(-1.4,room*2.2));
  const vl=v0+(v1-v0)*C.bm,wl=V*kN*ss+(Math.asin(cl(vl/V,-.3,.95))-he*ss)*7,x=want*ss-wl;if(x>0){lm=A.lim*aw;want-=ss*x*lm;}}
 // nobody turns round on a mountain road: once the car points well across it, turning on in the same direction only keeps that angle
 if(as>.12&&V<22){const hz=wrap(hv-t.th_(S)),z=hz*ss;if(z>.45){const kN=V*t.at(t.k,S+V*.10)*ss;if(want*ss>kN)want+=(kN-want*ss)*ss*sm(.45,.80,z);}}
 want=cl(want,-cap*1.12,cap*1.12);if(off>0)want+=ss*Math.min(cap,.9)*ARC.off*off;if(I.hold)want=0;
 const sr=su===0?.84:su===2?1.16:1;C.fT+=dt;C.rw+=(want-C.rw)*Math.min(1,dt*(ARC.path+(ARC.glide-ARC.path)*sm(.2,.95,C.kd)*(1-Math.max(esc,lm,ARC.sw*(1-sm(.30,.75,C.fT)))))*sr);C.rf+=(want-C.rf)*Math.min(1,dt*ARC.nose*sr);
 const sg=C.rw<0?-1:1,load=cl(Math.abs(C.rw)*Math.max(V,3)/aM,0,1);C.arcL=load;
 // ---- the tail ------------------------------------------------------------------------------------------------------
 // a dab of the brake (or the handbrake) with the wheel turned throws it out, and so does holding full lock at speed. Throttle keeps it out;
 // flick the wheel across and it swings to the other side without catching; let the wheel come back and it settles with one small counter-swing
 const on=V>(A.lim>0?5.5:7)&&as>.18&&(I.hb>.3||I.brk>.15);if(on&&!C.kk){C.kk=1;C.ks=ss;if(C.kd<.35){C.kT=0;C.ev.push({t:'kick',hb:I.hb>.3?1:0});}}else if(!on)C.kk=0;C.kT+=dt;
 const kA=t.at(t.k,S+V*.30)*ss,bend=sm(.002,.012,kA);// is there a bend that way? on a straight the tail calms down by itself
 const hp=A.lim>0;/* the rival steers with a steady hand and keeps his own, smaller slide */const fl=on?0:hp?sm(.72,.95,as)*sm(8,13,V)*Math.max(sm(.45,.85,load)*(.30+.70*bend),sm(.34,.66,kb*V/cap)):sm(.80,.97,as)*sm(9,14,V)*sm(.45,.85,load)*(.30+.70*bend);if(fl>.05&&(C.kd<.2||C.ks===ss)){if(C.kd<.2)C.ks=ss;const k0=C.kd;C.kd=Math.max(C.kd,Math.min(.9,C.kd+dt*(hp?ARC.flr:2.5)*fl));if(k0<.45&&C.kd>=.45&&C.kT>.8){C.kT=0;C.ev.push({t:'kick',hb:0});}}
 const same=as>.14&&ss===C.ks,flip=as>.34&&ss!==C.ks&&C.kd>.30&&(hp?inB>.5:bend>.4);if(flip&&(hp||C.bT*ss>=0)){C.ks=ss;C.kd=Math.max(C.kd,.88);C.kT=0;C.ev.push({t:'kick',hb:0});}
 C.kd=cl(C.kd+dt*(on&&same?7.5:same?((C.thr>.3?[-.17,-.12,-.07][df]:(hp?[-.60,-.42,-.26]:[-.95,-.62,-.36])[df])-1.1*(1-(hp?Math.max(bend,C.bm):bend))):flip?-.45:-1.55),0,1);if(V<6)C.kd=Math.max(0,C.kd-dt*3);
 if(C.ks!==C.k1){C.k1=C.ks;if(C.kd>.3)C.fT=0;}
 const lean=ARC.lean*sm(.36,1,load)*sm(11,22,V),slide=C.kd*(I.hb>.3?.10:0)*(hp?1:sm(.05,.36,load))+C.kd*[.88,1,1.12][tn.brake??1]*(hp?ARC.slide*(.25+.75*sm(.12,.80,as))*(ARC.sa+(1-ARC.sa)*Math.max(bend,C.bm))*sm(4.5,9,V)*(.93+.12*C.thr):.52*sm(.05,.36,load)*sm(6,11,V));let tg=(sg*lean+(hp?C.ks:sg)*slide)*(awd?.90:1)*(p.tune&&p.tune.tire===2?1.12:1);C.tg0=Math.min(.95,Math.abs(tg));
 // the angle closes before the tail or the nose reaches a barrier: whatever room there is on both sides sets how far round the car may lie
 let bl=-1.2,bh=1.2;if(V>6){const h=p.L*.47,d=C.loc.d,k=t.at(t.k,S),cu=.5*k*h*h,he=wrap(hv-t.th_(S)),vl=V*Math.sin(he)*.17,a=S+V*.22,n=S+h,z=Math.max(0,S-h),w=p.W*.5+.12,
   // room left for the nose and for the tail, right and left; in a bend the road curls round the nose and away from the tail
   Rn=Math.min(t.lim(S,true),t.lim(n,true),t.lim(a,true)+.25)-d-Math.max(0,vl)-w+cu,Rt=Math.min(t.lim(S,true),t.lim(z,true))-d-Math.max(0,vl)-w+cu,Ln=Math.min(t.lim(S,false),t.lim(n,false),t.lim(a,false)+.25)+d+Math.min(0,vl)-w-cu,Lt=Math.min(t.lim(S,false),t.lim(z,false))+d+Math.min(0,vl)-w-cu;
  const mR=Math.asin(cl(Math.min(Rn,Lt)/h,.03,.98)),mL=Math.asin(cl(Math.min(Ln,Rt)/h,.03,.98));bl=Math.min(-mL-he,-.03);bh=Math.max(mR-he,.03);
  // a car lying across the road needs the room: heading for the inside barrier with its nose it drifts out a little rather than folding up
  const g=sg>0?tg-bh:bl-tg,ins=sg>0?Rn<Lt:Ln<Rt;C.wd=C.wd||0;C.wd+=((g>.02&&ins?Math.min(1,g*2.4)*C.kd*sm(ARC.w0,ARC.w0+.07,he*sg):0)-C.wd)*Math.min(1,dt*6);C.rw-=sg*C.wd*cap*.55*dt*ARC.path;tg=cl(tg,bl,bh);}
 {const out=Math.abs(tg)>Math.abs(C.bT)||tg*C.bT<0,wn=out?8.6:5.4;C.bV+=((tg-C.bT)*wn*wn-2*(out?.68:.60)*wn*C.bV)*dt;C.bT=cl(C.bT+C.bV*dt,-1,1);if(C.bT>bh){C.bT+=(bh-C.bT)*Math.min(1,dt*22);C.bV=Math.min(C.bV,0);}else if(C.bT<bl){C.bT+=(bl-C.bT)*Math.min(1,dt*22);C.bV=Math.max(C.bV,0);}}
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
 const rp=cl(C.gear===1?Math.max(rIn,lr*.92):rIn,e.idle,e.lim);let F=0;if(!C.hs&&!I.hold&&!(C.shH&&C.shT>0)){F=thr*curve(e,rp)*(1+(e.turbo||0)*Math.max(C.boost,.40*thr))*R*.93/p.Rw*cl((e.lim+30-rIn)/140,0,1);F=Math.min(F,(awd?.98:.80)*p.mu*G*m*Math.sqrt(1-(.50*load)**2));/* a sliding tail spends itself on smoke once the car is as fast as the bend allows */if(A.lim>0&&kb>.004)F*=1-.92*A.lim*Math.max(C.kd,.35*as)*sm(-1.2,1.4,V-vb);}
 if(C.launch>0){const q=C.launchQ??1;F*=[.80,1,1.16][q];C.ws=thr*(1-sm(3,10,V))*[.9,.55,.32][q]*(awd?.6:1);if(V>11)C.launch=0;}else C.ws=Math.max(0,C.ws-dt*3);
 if(C.perfT>0)F*=1+.17*Math.min(1,C.perfT);C.fd+=(F-C.fd)*Math.min(1,dt*(F>C.fd?20:26));
 const drag=.5*1.2*p.cda*(1-.42*C.draft)*V*V+.013*m*G,eb=C.hs||I.hold?0:(1-Math.min(1,thr*3))*(e.fric[0]+e.fric[1]*C.rpm)*R/p.Rw*ARC.ebrk+(C.shBad>0?m*3:0);if(C.shBad>0)C.shBad-=dt;
 let ab=C.brk*p.mu*.985*G*Math.sqrt(1-(.50*load)**2)+(C.hb||0)*.34*G;
 // brake and wheel together in a bend: the harder the bend is overrun the more it brakes, down to the speed the bend wants; from there on it only holds the slide
 const gl=C.kd*sm(.15,.40,as)*C.bm*(A.lim>0?1:0);if(gl>0&&ab>0)ab+=(Math.min(ab,Math.max(0,.35+(V-vb)*2.8))-ab)*gl;
 // on a straight locked wheels only rub: the slide goes on for a long way before the car stands
 const gs=A.lim>0?C.kd*sm(.25,.60,as)*(1-C.bm):0;if(gs>0&&ab>ARC.sb)ab+=(ARC.sb-ab)*gs;
 // ---- the price of a bend ------------------------------------------------------------------------------------------------
 // turning the wheel is free, all the way to the stop. A bend costs what tyres cost anyway, a slide on the throttle next to nothing; only a car
 // that is nearly sideways, or one that slides with the throttle shut, really loses speed
 const ob=Math.abs(be);C.over=0;
 const scrub=V>3?.28*load*load*sm(12,30,V)+((thr>.25?.12+.28*sm(18,34,V):1.5-1.42*gl)*sm(.10,.30,ob)+2.6*sm(.86,1.0,ob))*C.kd+/* sideways and still too fast for the bend: the tyres themselves take the surplus off */(A.lim||0)*C.kd*C.bm*Math.min(6,Math.max(0,V-vb-.4)*1.6)+(rough>0?rough*2.4:0):0;
 const cx=Math.cos(hv),cz=Math.sin(hv),ag=I.hold?0:gx*cx+gz*cz;const aF=(C.fd-drag-eb*(1-.92*gl))/m,aB=ab+scrub;
 if(back){const k=Math.max(0,1-dt*5);C.vx*=k;C.vz*=k;}
 else{let a=aF+ag;V+=a*dt;const br=aB*dt;V=V>br?V-br:0;if(V<0)V=0;if(I.hold)V*=.9;
  hv+=C.rw*dt*lowK+(1-lowK)*(C.r*dt-wrap(hv-C.psi)*Math.min(1,dt*9));C.vx=V*Math.cos(hv);C.vz=V*Math.sin(hv);}
 // ---- wheels: roll with the road, the driven pair spins up in a slide or off the line -----------------------------------------
 const Tb=OUT.Tb,bt=C.brk*m*G*1.42*p.Rw*p.brk;Tb[0]=Tb[1]=bt*p.bias/2;Tb[2]=Tb[3]=bt*(1-p.bias)/2;const sp_=.035*thr+.26*C.kd*thr*sm(.12,.30,ob)+.55*C.ws;
 for(let i=0;i<4;i++){const w=W[i],dr=i>1||awd;let o=(w.vl||0)/p.Rw;if(dr)o=(o+(C.ws>.05?C.ws*9:0))*(1+sp_*(i>1?1:.4));if(i<2&&C.brk>.3)o*=1-.075*C.brk;if(i>1&&C.hb>.3)o=0;w.om+=(o-w.om)*Math.min(1,dt*(i>1&&C.hb>.3?60:32));w.spin+=w.om*dt;}
 const ax=back?0:V<.05&&aB>Math.abs(aF)?0:aF-aB,ay=C.rw*V;C.ax+=(ax-C.ax)*Math.min(1,dt*16);C.ay+=(ay-C.ay)*Math.min(1,dt*16);C.Tc=C.fd*p.Rw/Math.max(1,R);
 OUT.fx=m*ax;OUT.fy=m*ay;return OUT;}
