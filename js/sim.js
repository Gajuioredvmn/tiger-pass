// Vehicle dynamics: 4 tyres with combined slip and load sensitivity, sprung body, clutch, gearbox, LSD, turbo, open-gutter hooking. Pure logic.
import {suspension} from './suspension.js';
import {waterLevel,puddle,hydroplane,fitting,slippery} from './weather.js';
import {flood,weigh} from './climate.js';import {roam,meet,streetGround,projectHull} from './open.js';import {backs,backing} from './backing.js';import {curve,bodyBounds} from './cars.js';import {arc,arcReset} from './arc.js';import {drive} from './drive.js';import {rack,frontAngle} from './steering.js';import {feel,feelReset,rough as ground,patchAt,blow} from './surface.js';
const G=9.81,PI=Math.PI,cl=(v,a,b)=>v<a?a:v>b?b:v,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);};
const XF=[1,1,-1,-1],YR=[-1,1,-1,1];
const mix1=(a,b,t)=>a+(b-a)*t;
const grip=s=>s<1?s*(2-s):.845+.155*Math.exp(-(s-1)*.42);
export class Car{
 constructor(spec,track){this.sp=spec;this.tr=track;const p=spec;this.a=p.wb*(1-p.front);this.b=p.wb*p.front;this.Iz=p.m*this.a*this.b*1.02;this.Ip=p.m*1.55;this.Ir=p.m*.38;this.Iw=.95;
  this.w=[0,1,2,3].map(i=>({x:i<2?this.a:-this.b,y:YR[i]*(i<2?p.tf:p.tr)/2,om:0,c:0,cv:0,Fz:0,Fx:0,Fy:0,sl:0,kap:0,al:0,T:62,wear:0,gut:0,yr:0,sf:{y:0,mu:1,rough:0,gut:0,edge:0},spin:0,s:0,d:0,skid:0,hub:0}));
  const L0=.10;this.k0=[];const Ff=p.m*G*p.front/2,Fr=p.m*G*(1-p.front)/2;this.rest=[Ff/p.kf,Ff/p.kf,Fr/p.kr,Fr/p.kr];this.zcg=p.hcg;
  this.cf=2*.34*Math.sqrt(p.kf*p.m*p.front/2);this.crr=2*.34*Math.sqrt(p.kr*p.m*(1-p.front)/2);
  this.ev=[];this.asst={abs:1,steer:.85,spin:.85,line:.35,tc:.25,brk:0,auto:1};this.reset(track.start,0);}
 // Keep the strongest impact in body coordinates so the paint mark
 // stays on the panel as the car yaws and as the replay camera cuts.
 dent(x,z,strength){
  if(!Number.isFinite(x+z+strength)||strength<.12||strength<=(this.damage?.k||0))return;
  const dx=x-this.x,dz=z-this.z,s=Math.sin(this.psi),c=Math.cos(this.psi);
  this.damage={x:cl(dx*c+dz*s,-1.98,1.98),z:cl(-dx*s+dz*c,-.82,.82),k:Math.min(1,strength)};
 }
 reset(s,d,v0=0){this.swP=this.swPv=this.swR=this.swRv=0;this.gy=undefined;this.gV=this.unloaded=this.landingSpeed=0;this.lastSeam=null;this.streetDrive=this.passing=false;this.pullTime=this.lastPedal=this.upWait=0;this.free=this.offR=this.low=this.turnT=this.rev=this.rvT=0;this.powerSlide=false;this.reverseLoad=this.axleShift=this.pushWide=this.trailLoad=this.gravelWait=this.swingBack=this.slidePeak=this.catchWait=0;this.surfaceSlip=0;this.hydro=0;this.pullWater=0;this.damage=null;this.resetId=(this.resetId||0)+1;const o=this.tr.pos(s,d);this.x=o.x;this.z=o.z;this.psi=o.th;this.y=o.y+this.zcg;this.vx=Math.cos(o.th)*v0;this.vz=Math.sin(o.th)*v0;this.vy=v0*this.tr.at(this.tr.g,s);this.r=0;this.pit=Math.atan(this.tr.at(this.tr.g,s));this.rol=0;this.pv=this.rv=0;this.s=s;this.d=d;this.loc={s,d};this.gear=1;this.rpm=this.sp.eng.idle;this.we=this.rpm*PI/30;this.boost=0;this.shT=0;this.shTo=0;this.shLen=.2;this.clutch=1;this.cut=0;this.steerA=0;this.wheelA=0;this.wheelV=0;this.thr=0;this.brk=0;this.hb=0;this.beta=0;this.u=0;this.v=0;this.spd=0;this.ax=0;this.ay=0;this.drift=0;this.driftT=0;this.slip=0;this.wallT=0;this.hook=0;this.hookL=0;this.hookR=0;this.time=0;this.launch=1;this.hs=null;arcReset(this);this.wait=0;this.da=null;this.shH=0;this.folT=0;this.di=0;this.tcf=1;this.perfT=0;this.draft=0;this.w.forEach(w=>{w.om=v0/this.sp.Rw;w.lo=null;w.yr=undefined;w.fitting='';w.pool=w.floatK=0;w.T=v0>0||!this.asst.lim?62:44;w.Fx=w.Fy=0;w.sl=0;w.wear=0;});this.brkT=[180,180];this.fwd=0;this.latA=0;this.lastG=0;this.air=this.clearance=this.flightPeak=this.flight=0;this.bump=0;this.thR=0;this.wr=v0/this.sp.Rw;if(v0>2){let g=1;while(g<this.sp.gears.length&&this.rpmIn(g)>this.sp.eng.red*.9)g++;this.gear=g;this.we=this.wr*this.ratio();this.rpm=this.we*30/PI;this.launch=0;}feelReset(this);}
 ratio(g=this.gear){return g>0?this.sp.gears[g-1]*this.sp.fd:0;}
 // rpm the engine would have in gear g at the present road speed
 rpmIn(g){return this.wr*this.ratio(g)*30/PI;}
 // the same from the speed over the road: a locked rear axle must not fool the rev match
 rpmRoad(g){return Math.max(this.wr,.95*Math.abs(this.fwd||0)/this.sp.Rw)*this.ratio(g)*30/PI;}
 /** heel-and-toe with a double clutch: hold = clutch in, lever to neutral, blip; release = lower gear. The rev match decides how it lands. */
 heel(on,auto,to){const e=this.sp.eng;if(on){if(this.hs||this.shT>0||this.gear<2)return false;const g=Math.min(to||this.gear-1,this.gear-1);if(!auto&&this.rpmIn(g)>e.lim+250){this.ev.push({t:'deny'});return false;}this.hs={g,t:0,tb:0,go:1,auto:auto?1:0,up:1,n:0,from:this.gear,r0:this.rpm,pk:0};this.ev.push({t:'hold',from:this.gear,to:g,rpm:this.rpm,auto:auto?1:0});return true;}
  const h=this.hs;if(!h)return false;this.hs=null;// let go before the blip: an ordinary quick downshift
  if(!h.auto&&(!h.go||h.tb<.06))return this.shift(-1,true);const tg=Math.max(e.idle,this.rpmRoad(h.g)),er=(this.rpm-tg)/tg,a=Math.abs(er);const q=h.auto?1:a<.05?2:a<.115?1:0;this.shLen=[.17,.12,.085][q];this.shT=this.shLen;this.shFrom=this.gear;this.shTo=h.g;this.shDir=-1;this.shQ=q;this.shH=1;this.shM=h.auto?0:1;this.folT=q?.42:0;this.folQ=q;if(!q)this.shBad=.22;this.ev.push({t:'shift',resetId:this.resetId,dir:-1,q,manual:!h.auto,heel:1,auto:h.auto,err:er,held:h.t,from:this.gear,to:h.g,rpm:this.rpm});if(q===2)this.perfT=1;return true;}
 shift(dir,manual){if(this.hs)return false;this.shH=0;const g=(this.shT>0?this.shTo:this.gear)+dir;if(g<1||g>this.sp.gears.length)return false;const e=this.sp.eng;const r=this.rpmIn(g);
  if(dir<0&&r>e.lim+250){this.ev.push({t:'deny'});return false;}
  let q=0;if(dir>0){const pk=e.red;const x=this.rpm;q=x>pk-e.red*.055&&x<=e.lim-30&&this.cut<=0?2:x>pk-e.red*.15?1:0;}else q=1;
  this.shM=manual?1:0;this.shLen=dir>0?(manual?[.25,.20,.105][q]:.235):.215;if(this.asst.arc>0)this.shLen=dir>0?(manual?[.13,.10,.075][q]:.085):.10;this.shT=this.shLen;this.shFrom=this.gear;this.shTo=g;this.shDir=dir;this.shQ=q;this.ev.push({t:'shift',resetId:this.resetId,dir:Math.sign(dir),q,manual,from:this.gear,to:g,rpm:this.rpm});if(dir>0&&this.boost>.35)this.ev.push({t:'bov',k:this.boost*(q===2?.45:1)});if(manual&&q===2)this.perfT=1;return true;}
 step(dt,I){const p=this.sp,e=p.eng,t=this.tr,W=this.w;this.time+=dt;
  // --- driver inputs --------------------------------------------------------------------------
  const c=Math.cos(this.psi),sn=Math.sin(this.psi);let u=this.vx*c+this.vz*sn,v=-this.vx*sn+this.vz*c;const spd=Math.hypot(u,v);this.u=u;this.v=v;this.spd=spd;this.fwd=u;if(t.root)roam(this,dt,I);
  this.thr+=cl(I.thr-this.thr,-dt*9,dt*(this.asst.arc>0?15:7));this.brk+=cl(I.brk-this.brk,-dt*12,dt*7.5);this.hb=I.hb||0;
  this.beta=spd>2?Math.atan2(v,Math.abs(u)):0;const bf=spd>1?Math.atan2(v+this.r*this.a,Math.max(Math.abs(u),2)):0;
  const lk=p.lock*PI/180,A=this.asst;let st=cl(I.st,-1,1);
  const ig=cl(this.loc.s|0,0,t.n-2);
  // road-aware steering aid: input asks for a direction relative to the road; grip limits still decide what really happens
  if(A.line>0&&spd>5){const S=this.loc.s,k_=t.at(t.k,S+spd*.15);const he=wrap(Math.atan2(this.vz,this.vx)-t.th_(S+spd*.05));let ht=st*cl(6/spd,.10,.42);const d=this.loc.d,hw=(d<0?t.at(t.hl,S):t.at(t.hr,S))-p.W/2;const eg=cl((Math.abs(d)-(hw-.55))/.7,0,1);ht-=Math.sign(d)*eg*cl(2.4/spd,.05,.16);
   const al=spd*spd*k_+spd*(ht-he)/.40;const q=cl(al/(G*(p.muF||p.mu)*.97),-.99,.99);const sA=Math.sign(q)*.9*(1-Math.sqrt(1-Math.abs(q)));const bl=A.line*(1-.45*sm(.86,1,Math.abs(st)));st=cl(st*(1-bl)+sA*bl,-1,1);}
  const dmax=Math.min(lk,Math.atan(p.wb*11.5/Math.max(spd*spd,9))*1.15+.125);const aP=.142;const dir=st*dmax,ali=bf+st*aP;const k=A.steer*sm(4.5,9,spd);let del=dir*(1-k)+ali*k+.032*this.pullWater;del=cl(del,-lk,lk);
  // In drive() the player commands yaw directly. Its wheel must follow
  // that same command. Adding front slip here used to steer the rendered
  // wheel through zero even with the thumb held hard over.
  if(A.lim>0&&A.arc>0)del=cl(dir+.032*this.pullWater,-lk,lk);
  this.steerA+=cl(del-this.steerA,-dt*7.5,dt*7.5);
  rack(this,dt,I.hold?0:st,!I.hold&&(I.steeringHeld??!!I.touch?.on));
  // Use the resolved rack for front contact patches on the player car.
  // Keep the independent, unassisted axle solver for the other modes.
  const dl=A.lim>0&&A.arc>0?frontAngle(this):this.steerA,cd=Math.cos(dl),sd=Math.sin(dl);
  // --- wheels on the road: surface, suspension ------------------------------------------------------
  const tunnel=t.kit?.tun;
  const rainTime=this.rainTime;
  let floatSum=0,imbalance=0,slipSum=0;
  let Fzt=0;const cx=this.x,cz=this.z;let rough=0,hookL=0,hookR=0;const comp=[0,0,0,0];
  for(let i=0;i<4;i++){const w=W[i];const wx=cx+c*w.x-sn*w.y,wz=cz+sn*w.x+c*w.y;const lo=t.locate(wx,wz,this.loc.s+w.x,w.lo||(w.lo={}));w.s=lo.s;w.d=lo.d;if(t.root){w.sf.off=0;t.surf(lo.s,lo.d,w.sf,wx,wz,this.y-this.zcg);
    // A wheel overhanging a closed edge is still this side of the
    // retaining wall. The terrain behind it can be several metres
    // higher than the carriageway. It is never a step for that wheel.
    if(w.sf.off&&!this.offR&&!this.low&&!t.root.free(lo.s,lo.d>0)){
     w.sf.off=0;t.surf(lo.s,lo.d,w.sf);
    }
   }else t.surf(lo.s,lo.d,w.sf);let yr=w.sf.y;
   const wet=rainTime!=null&&!(tunnel&&w.s>=tunnel[0]&&w.s<=tunnel[1])&&w.sf.edge<.16;
   // gravel, concrete rings, steel plates and the ford have no manholes, no drains and no paint
   const patch=t.pa?patchAt(t,w.s,w.d):null,bare=!!patch&&!patch.q.skin;
   // The strip is drawn on the forward map. Drive back across the
   // same seam even when the road has been turned around in free roam.
   const reversed=t.up&&t.fwd,map=reversed||t
   const roadS=reversed?t.mir(w.s):w.s
   const part=bare?'':fitting(roadS,reversed?-w.d:w.d,w.sf.edge,map.bridges||[],w)
   if(i===0&&this.lastSeam!==null&&Math.abs(roadS-this.lastSeam)>p.wb+2)this.lastSeam=null
   const moisture=wet?waterLevel(w.s,rainTime)*(this.wl??1):0;
   w.pool=wet?puddle(w.s,w.d,moisture):0;
   if(this.sky){const f=flood(t,w.s,this.sky.q.g);if(f>w.pool)w.pool=f;}
   // Shallow depressions and the broken shoulder excite only the tyre
   // travelling over them, before spring compression is calculated.
   if(w.sf.edge>-.39){
    const ripple=Math.sin(w.s*4.9)+.48*Math.sin(w.s*9.4);
    yr+=.007*sm(-.39,-.05,w.sf.edge)*ripple;
   }else if(!part&&!bare&&w.s%83>40&&w.s%83<41.6){
    const side=Math.floor(w.s/83)%2?1:-1;
    const dz=(w.s%83-40.8)/.8,dx=(w.d-side*1.42)/.54;
    yr-=.019*Math.max(0,1-dz*dz-dx*dx)**2;
   }
   if(part==='joint'){
    yr-=w.dip
    // All four springs see the road. Only the first loaded tyre starts
    // the cabin cue, including at an oblique angle or in reverse.
    if(w.seam!==this.lastSeam&&spd>3&&w.Fz>150){
     this.lastSeam=w.seam
     this.ev.push({t:'surface',part,v:spd,pan:0})
    }
   }else if(part){
    yr+=part==='grate'?-.008:-.005;
    if(part!==w.fitting&&spd>3&&w.Fz>150&&!(i%2&&W[i-1].fitting===part))
     this.ev.push({t:'surface',part,v:spd,pan:Math.sign(w.y)*.42});
   }
   if(patch)yr+=ground(patch,w.s,w.d,spd);
   w.fitting=part;w.slipLoss=wet&&!bare?sm(0,.45,moisture)*slippery(w.s,w.d,w.sf.edge,part,t.kit?.dir):0;
   if(w.sf.rough>0&&spd>1)yr+=w.sf.rough*.016*Math.sin(lo.s*7.3+i*2)*Math.min(1,spd/12);
   // Long-wave pavement undulations shared by both axles at the same spot.
   // Distances are metres, so the ride frequency follows the car's speed.
   yr+=.0045*Math.sin(lo.s*1.08+lo.d*.26)+.002*Math.sin(lo.s*2.71-lo.d*.55);
   w.y0=yr;const yo=w.yr;w.yr=yo===undefined?yr:yo+(this.vy*dt)+(yr-yo-this.vy*dt)*(1-Math.exp(-dt*42));const cv0=yo===undefined?this.vy:(w.yr-yo)/dt;yr=w.yr;const yb=this.y-this.zcg+w.x*Math.sin(this.pit)+w.y*Math.sin(this.rol);let cmp=this.rest[i]+(yr-yb);comp[i]=cmp;w.cn=cmp;w.vb=cl(cv0,-26,26)-(this.vy+w.x*this.pv+w.y*this.rv);rough=Math.max(rough,w.sf.rough*(spd>3?1:0));}
  if(t.pa)feel(this,dt,spd);if(t.gale)blow(this,dt);if(this.sky)weigh(this,dt,spd);
  for(let i=0;i<4;i++){const w=W[i],fr=i<2,o=W[i^1];let F=0;if(w.cn>0){const kk=fr?p.kf:p.kr,cc=fr?this.cf:this.crr;F=kk*w.cn+(w.vb>0?cc*.79:cc*1.32)*w.vb+(fr?p.arbf:p.arbr)*(w.cn-Math.max(o.cn,0));/* the rubber at the end of the travel: hard on the way in, soft on the way out, or the car would bounce like a ball after the jump at 右昌 */const B=w.cn>.115?(w.cn-.115)*(w.vb>0?260000:30000):0;F=cl(F,0,p.m*G*1.05);F=Math.min(F+B,Math.max(p.m*G*1.05,Math.min(p.m*G*4,B)));}w.Fz=F;w.hub=w.cn-this.rest[i];}
  const dn=.5*1.2*spd*spd*p.cl*1.9;W[0].Fz+=dn*(1-(p.clR||.5))/2;W[1].Fz+=dn*(1-(p.clR||.5))/2;W[2].Fz+=dn*(p.clR||.5)/2;W[3].Fz+=dn*(p.clR||.5)/2;
  // --- tyre forces -------------------------------------------------------------------------------------
  let Fx=0,Fy=0,Mz=0,slm=0;const N0=p.m*G/4;const hot=x=>x<70?.965+.035*x/70:x<112?1:1-Math.min(.10,(x-112)*.0016)*(p.heatK||1);
  const adr=Math.abs(this.beta);
  if(I.hb>.3||(this.brk>.22&&Math.abs(I.st)>.5&&spd>8))this.di=Math.min(1,(this.di||0)+dt*9);else if(adr<.13||this.thr<.1)this.di=Math.max(0,(this.di||0)-dt*(adr<.13?1.6:.5));const di=this.di||0;
  for(let i=0;i<4;i++){const w=W[i],fr=i<2;const vx=u-this.r*w.y,vy=v+this.r*w.x;const C=fr?cd:1,Sn=fr?sd:0;const vl=vx*C+vy*Sn,vt=-vx*Sn+vy*C;w.vl=vl;const den=Math.max(Math.abs(vl),2.6);
   const kap=(w.om*p.Rw-vl)/den,ta=vt/Math.max(Math.abs(vl),1.6);const sx=kap/.105,sy=ta/.128;let s=Math.sqrt(sx*sx+sy*sy);w.kap=kap;w.sl=s;
   w.floatK=hydroplane(w.pool,spd,w.Fz);
   floatSum+=w.floatK;
   imbalance+=Math.sign(w.y)*w.floatK;
   const slipLoss=w.Fz>150?w.slipLoss:0;
   slipSum+=slipLoss;
   let mu=(1-slipLoss)*(1-.35*w.floatK)*this.sg*(this.gk??1)*(fr?p.muF||p.mu:p.muR||p.mu)*w.sf.mu*(1-.085*(w.Fz/N0-1))*hot(w.T);if(!fr&&p.drive==='RWD'&&adr>.2&&this.thr>.3)mu*=.965;
   const F=mu*w.Fz*grip(s);let fx=0,fy=0;if(s>1e-5){fx=F*sx/s;fy=-F*sy/s;}const ld=cl(spd/3,0,1);if(spd<3){fy=-vt*p.m/4*8*(1-ld)+fy*ld;fy=cl(fy,-mu*w.Fz,mu*w.Fz);}
   w.Fx=fx;w.Fy=fy;w.dk=s<1.2&&s>=0?mu*w.Fz*2/.105*p.Rw/den:mu*w.Fz*.25/den;
   const X=fx*C-fy*Sn,Y=fx*Sn+fy*C;Fx+=X;Fy+=Y;Mz+=w.x*Y-w.y*X;
   // sliding power heats the tyre
   const vs=Math.hypot(w.om*p.Rw-vl,vt);w.skid=w.Fz>200?cl((s-1.05)*.55,0,1)*cl(vs/4,0,1):0;w.T+=dt*((F*Math.min(vs,14)*.00034*(p.heatK||1))-(w.T-38)*(.022+spd*.0011));slm=Math.max(slm,w.skid);}
  // --- hooking the inside wheels into the open gutter ----------------------------------------------------
  this.hook=0;for(let sd2=0;sd2<2;sd2++){const f=W[sd2],r=W[sd2+2];const n=(f.sf.gut?1:0)+(r.sf.gut?1:0);if(!n)continue;const kc=t.at(t.k,this.loc.s)*(sd2?1:-1);if(kc<=.002)continue;
    // the drain's inner lip pushes the tyre toward the inside of the bend
    const cap=p.m*G*.42*n/2*cl(kc/.012,0,1);const la=this.gLat||0;const tth=t.th_(this.loc.s),lv=-this.vx*Math.sin(tth)+this.vz*Math.cos(tth);const sgn=sd2?1:-1;const out=-lv*sgn;this.hkq=Math.min(1,(this.hkq||0)+dt*5);const q=cl(cap*.5+out*p.m*2.6,0,cap)*this.hkq;const px=-Math.sin(tth)*sgn*q,pz=Math.cos(tth)*sgn*q;const fX=px*c+pz*sn,fY=-px*sn+pz*c;Fx+=fX;Fy+=fY;Mz+=(this.a*(f.sf.gut?.5:0)-this.b*(r.sf.gut?.5:0))*fY*.55;Mz+=-this.r*p.m*.35;this.hook=n/2;this.hookSide=sd2?1:-1;if(sd2)hookR=1;else hookL=1;}
  if(!(hookL||hookR))this.hkq=0;if((hookL||hookR)&&!this.hkd){this.hkd=1;this.ev.push({t:'gutin',v:spd});}else if(!(hookL||hookR)&&this.hkd){this.hkd=0;this.ev.push({t:'gutout',v:spd});}
  // --- drivetrain ------------------------------------------------------------------------------------------
  const awd=p.drive==='AWD',sf=awd?p.split:0;const oR=(W[2].om+W[3].om)/2,oF=(W[0].om+W[1].om)/2;const AC=A.arc>0;this.wr=AC?Math.max(0,u)/p.Rw:Math.max(0,(1-sf)*oR+sf*oF);
  if(this.shT>0){const pr=this.shT;this.shT-=dt;if(pr>this.shLen*.5&&this.shT<=this.shLen*.5){this.gear=this.shTo;this.ev.push({t:'engage',dir:this.shDir,q:this.shQ});}if(this.shT<=0){this.shT=0;this.reT=.10;}}
  if(this.wait>0)this.wait-=dt;if(this.hs){const h=this.hs;h.t+=dt;if(h.go){if(!h.tb)h.r1=this.rpm;h.tb+=dt;}const tg=this.rpmRoad(h.g);h.tg=tg;if(h.auto&&h.t>1.9)this.heel(false);else if(h.up&&h.tb>.05&&this.rpm>Math.min(e.lim-60,tg*1.075+130)){h.up=0;h.n++;h.pk=this.rpm;}else if(!h.up&&this.rpm<tg*.84)h.up=1;}
  if(this.folT>0&&this.shT<=0){if(I.thr>.3&&this.brk<.25){this.folT=0;this.ev.push({t:'follow',q:this.folQ});if(this.folQ===2)this.perfT=1.2;}else if(I.brk<.05)this.folT-=dt;}
  let Tb;const lo=this.loc,th=t.th_(lo.s),g_=t.at(t.g,lo.s),eb=t.at(t.e,lo.s);const ct=Math.cos(th),st_=Math.sin(th);const gx=-G*(g_*ct+eb*st_),gz=-G*(g_*st_-eb*ct);
  // The assisted models integrate their own steering. Soften their
  // grip limit too, with gradual recovery as the contact patch drains.
  this.surfaceSlip+=(slipSum*.25-this.surfaceSlip)*(1-Math.exp(-dt*31));
  this.hydro+=(floatSum*.25-this.hydro)*(1-Math.exp(-dt*(floatSum*.25>this.hydro?24:7)));
  this.pullWater+=(imbalance*.5-this.pullWater)*(1-Math.exp(-dt*15));
  this.gravelWait=Math.max(0,this.gravelWait-dt);
  if(rough>.14&&spd>7&&!this.gravelWait&&!I.hold){
   const w=W.reduce((a,b)=>a.sf.rough>b.sf.rough?a:b);
   this.ev.push({t:'gravel',pan:Math.sign(w.y)*.65,v:spd,k:w.sf.rough});
   this.gravelWait=.07+1.6/spd+.045*Math.abs(Math.sin(w.s*11));
  }
  if(AC){const q=backs(this,dt,I)?backing(this,dt,I,u,v,gx,gz):(A.lim>0?drive:arc)(this,dt,I,u,v,spd,gx,gz,rough);Fx=q.fx;Fy=q.fy;Tb=q.Tb;this.psi+=this.r*dt;}else{
  const R=this.ratio();let eng=this.shT>0||this.hs?0:1;if(this.reT>0){this.reT-=dt;eng=cl(1-this.reT/.10,.25,1);}
  const locked=I.launchHold;let thr=this.thr;if(this.da)thr*=mix1(1,this.da.tk,A.spin);if(this.stun>0){this.stun-=dt;thr=0;}if(this.hs)thr=this.hs.up&&this.hs.tb>.045?.92:0;else if(this.shT>0){if(this.shH){thr=0;if(this.shQ){const tg=this.rpmIn(this.shTo)*PI/30;this.we+=(tg-this.we)*Math.min(1,dt*(this.shQ===2?60:16));}}else thr=this.shDir<0?Math.max(thr,.72):thr*.06;}
  // throttle aid: holds the driven tyres near their best slip; once the car is deliberately sideways it lets them spin enough to keep the slide alive
  if(A.tc>0){const dr=awd?[W[0],W[1],W[2],W[3]]:[W[2],W[3]];let k=0;for(const w of dr)k=Math.max(k,w.kap);const dn_=sm(.13,.26,adr)*(1-A.spin*(1-di));const tg=.085+.36*dn_+(I.hb?.5:0);const f=cl(1-(k-tg)*(6.5-4*dn_),.06,1);this.tcf=this.tcf===undefined?1:this.tcf+(f-this.tcf)*Math.min(1,dt*(f<this.tcf?60:9));thr*=1-A.tc*(1-this.tcf);
   // and eases off when the tail is already working hard in a bend
   const lu=Math.max(W[2].sl,W[3].sl,awd?Math.max(W[0].sl,W[1].sl)*.97:0);if(adr<.2+.4*(1-di)&&spd>7)thr*=1-A.tc*.72*sm(.88,1.35,lu);}
  const rpm=this.we*30/PI;if(this.cut>0)this.cut-=dt;else if(rpm>e.lim){this.cut=.055;this.ev.push({t:'limit'});}
  if(e.turbo){const tgt=thr*sm(e.spool*.52,e.spool*1.12,rpm);const rate=tgt>this.boost?(sm(1500,e.spool*1.2,rpm)*1.9+.35)/e.lag:thr<.2?3.2:1.4;const b0=this.boost;this.boost+=cl(tgt-this.boost,-1,1)*(1-Math.exp(-dt*rate*(this.perfT>0?1.6:1)));if(this.thr>.45)this.bvL=0;if(b0>.45&&this.thr<.25&&this.thP>.4&&this.shT<=0&&!this.hs&&!this.bvL){this.bvL=1;this.ev.push({t:'bov',k:b0});}if(this.thr<.12&&this.thP>.55&&rpm>e.red*.62&&!this.lfL&&this.shT<=0){this.lfL=1;this.ev.push({t:'lift',rpm});}else if(this.thr>.5)this.lfL=0;}
  this.thP=this.thP===undefined?0:this.thP+(this.thr-this.thP)*Math.min(1,dt*9);if(this.perfT>0)this.perfT-=dt*1.3;
  let Te=this.cut>0?-(e.fric[0]+e.fric[1]*rpm)*.8:thr*curve(e,rpm)*(1+(e.turbo||0)*this.boost)-(1-thr)*(e.fric[0]+e.fric[1]*rpm);if(rpm<e.idle&&thr<.1)Te=Math.max(Te,(e.idle-rpm)*.25);if(I.dead)Te=-20;
  const Ie=e.inertia,Rw=p.Rw;const Ii=W.map(w=>this.Iw+dt*Rw*w.dk);
  // brakes
  const bt=this.brk*p.m*G*1.42*Rw*p.brk;const bf_=bt*p.bias/2,br_=bt*(1-p.bias)/2;Tb=[bf_,bf_,br_,br_];if(A.abs>0&&spd>3)for(let i=0;i<4;i++){const lim=i<2?-.105:-.092;if(W[i].kap<lim)Tb[i]*=cl(1-(lim-W[i].kap)*9*A.abs,.12,1);}
  if(this.hb){Tb[2]+=2600*this.hb;Tb[3]+=2600*this.hb;}if(I.hold){for(let i=0;i<4;i++)Tb[i]+=4000;}
  const T0=W.map(w=>-w.Fx*Rw);let Tc=0;
  if(R>0&&eng>0&&!locked&&!this.hb){const ain=R*((1-sf)*(T0[2]/Ii[2]+T0[3]/Ii[3])/2+sf*(T0[0]/Ii[0]+T0[1]/Ii[1])/2);const inv=R*R*((1-sf)*(1-sf)*(1/Ii[2]+1/Ii[3])/4+sf*sf*(1/Ii[0]+1/Ii[1])/4);const win=this.wr*R;Tc=(this.we-win+dt*(Te/Ie-ain))/(dt*(1/Ie+inv));let cap=Math.max(420,p.nm*2.3)*eng;if(this.we*30/PI<e.idle*1.15&&win<this.we)cap=Math.min(cap,Math.max(0,(rpm-e.idle*.62)*.9));if(this.launch>0&&spd<9)cap=Math.min(cap,p.nm*1.75);Tc=cl(Tc,-cap,cap);}
  const we0=this.we;this.we+=dt*(Te-Tc)/Ie;if(this.hs){const h=this.hs;if(h.up&&h.tb>.045&&this.cut<=0){h.rt=h.rt||Math.max(4600,(h.tg*1.085-this.rpm)/.27);this.we=we0+h.rt*sm(.03,.10,h.tb)*PI/30*dt;}else if(!h.up)this.we=Math.max(this.we,we0-3600*PI/30*dt);if(h.auto&&h.go&&h.tb>.045){// the gearbox's own blip climbs into the window and stays there while the road speed falls
   const T=h.tg*1.012*PI/30;h.ra=h.ra||Math.max(5200,(h.tg-h.r1)/.30);this.we=we0+cl(T-we0,-6000*PI/30*dt,h.ra*sm(.03,.10,h.tb)*PI/30*dt);h.up=1;}}if(this.we<e.idle*.55*PI/30)this.we=e.idle*.55*PI/30;this.rpm=this.we*30/PI;this.Tc=Tc;this.load=cl(Te/Math.max(60,curve(e,rpm)*(1+(e.turbo||0)*this.boost)),-1,1);
  const Td=Tc*R;const rT=Td*(1-sf),fT=Td*sf;const T=[fT/2,fT/2,rT/2,rT/2];
  const lsd=(a,b,tq,pre)=>{const k2=Math.min(Ii[a],Ii[b])/(2*dt)*.5;const cp=pre+Math.abs(tq)*(tq>=0?p.lsd:p.lsd*(p.lsdC??.55))*.5;const q=cl((W[a].om-W[b].om)*k2,-cp,cp);T[a]-=q;T[b]+=q;};lsd(2,3,rT,55);if(awd){lsd(0,1,fT*.35,8);const k3=.25*Ii[2]/dt;const cq=cl((oR-oF)*k3,-900,900)*.5;T[2]-=cq/2;T[3]-=cq/2;T[0]+=cq/2;T[1]+=cq/2;}
  for(let i=0;i<4;i++){const w=W[i];const o=w.om+dt*(T0[i]+T[i])/Ii[i];const b=dt*Tb[i]/Ii[i];w.om=Math.abs(o)<=b?0:o-Math.sign(o)*b;if(w.om<0&&u>1)w.om=0;w.spin+=w.om*dt;}
  if(this.spd>9)this.launch=0;
  // --- body: gravity on the slope, drag, integration ------------------------------------------------------------
  const dr=.5*1.2*p.cda*(1-.42*this.draft)*spd*spd+(spd>.3?.013*p.m*G:0);let fX=Fx-(spd>.1?dr*u/spd:0),fY=Fy-(spd>.1?dr*v/spd:0);
  if(rough>0)fX-=rough*p.m*.9*Math.sign(u);
  const ax=(fX*c-fY*sn)/p.m+gx,az=(fX*sn+fY*c)/p.m+gz;this.ax+=(fX/p.m-this.ax)*Math.min(1,dt*18);this.ay+=(fY/p.m-this.ay)*Math.min(1,dt*18);
  this.vx+=ax*dt;this.vz+=az*dt;if(I.hold&&spd<.6){this.vx*=.8;this.vz*=.8;}
  // yaw, with the optional stability aids
  let M=Mz;const slide=adr>.16&&spd>7;if(A.spin>0&&spd>5){const lim=.68+(.13+.42*di-.68)*A.spin;if(adr>lim){const s1=Math.sign(this.beta);M+=s1*A.spin*(adr-lim)*this.Iz*42;if(this.r*s1<0)M-=this.r*this.Iz*A.spin*6;}
   const rd=cl(spd*t.at(t.k,lo.s),-2.2,2.2);if(slide&&Math.abs(I.st)<.92)M-=(this.r-rd*1.05)*this.Iz*A.spin*1.15;else M-=(this.r-rd)*this.Iz*A.spin*.30;}
  // drift aid: a tap of the handbrake asks for a slide; the aid finds the angle and keeps it, the player keeps the line and the speed
  if(A.spin>.4){if(!this.da&&I.hb>.3&&spd>7.5){const k0=t.at(t.k,lo.s+spd*.5);const tu=Math.abs(I.st)>.2?Math.sign(I.st):Math.sign(k0);if(Math.abs(k0)>.008||Math.abs(I.st)>.35)this.da={sg:-tu,t:0,a:Math.abs(this.beta),tk:1};}
   const D=this.da;if(D){D.t+=dt;const q=x=>-D.sg*t.at(t.k,lo.s+x);const km=Math.max(q(spd*.15),q(spd*.45),q(spd*.8));const need=cl((km-.005)/.028,0,1),into=cl(-D.sg*I.st,-1,1);let tg=need>0?(.23+.17*need+.12*into)*Math.min(1,need*2.5):0;if(D.t<.45)tg=Math.max(tg,.34);tg*=cl((spd-4)/5,0,1);D.a+=(tg-D.a)*Math.min(1,dt*(tg>D.a?7:3.2));
    const chi=(this.vx*az-this.vz*ax)/Math.max(spd*spd,20);const rs=cl(chi-(D.sg*D.a-this.beta)*4.6,-3.2,3.2);const w=A.spin*Math.min(1,.25+D.t*4);M=M*(1-w)+this.Iz*13*(rs-this.r)*w;this.di=1;
    // and keep the slide on the road: compare the path's own turn rate with what the bend needs
    const hd=Math.atan2(this.vz,this.vx),er=wrap(hd-t.th_(lo.s)),hw=(D.sg<0?t.at(t.hr,lo.s+spd*.3):t.at(t.hl,lo.s+spd*.3))-p.W/2-.55;const dT=-D.sg*Math.min(hw,(need>0?.75:.2)+1.0*into);const an=spd*spd*t.at(t.k,lo.s+spd*.10)+2.3*cl(dT-lo.d,-2.2,2.2)-2.7*spd*Math.sin(er);const e=an-spd*chi;const lm=3.5+9*A.line;const gl=cl(e*1.25,-lm,lm)*Math.min(1,D.t*6);D.e=e;this.vx-=Math.sin(hd)*gl*dt;this.vz+=Math.cos(hd)*gl*dt;if(this.thr>.25&&need>0){const vt=Math.min(24,Math.sqrt(9.2/Math.max(Math.abs(km),.012)));const f=cl((vt-spd)*1.6,0,(3.8+2.2*A.line)*(awd?.45:1))*this.thr*w;this.vx+=Math.cos(hd)*f*dt;this.vz+=Math.sin(hd)*f*dt;}D.tk+=(cl(1.02-D.sg*e*.05,.72,1)-D.tk)*Math.min(1,dt*9);if((D.t>.55&&D.a<.09&&adr<.15)||spd<4.5||D.t>9)this.da=null;}}
  if(spd<2.5)M-=this.r*this.Iz*6*(1-spd/2.5);this.r+=dt*M/this.Iz;this.r=cl(this.r,-3.6,3.6);this.psi+=this.r*dt;
  }
  if(this.hydro>.0001){
   const drag=dt*this.hydro*2.8,turn=dt*this.pullWater*.48;
   this.vx-=drag*c;this.vz-=drag*sn;
   this.r+=turn;
   if(AC)this.psi+=turn*dt;
  }
  // Reconnect once as rear slip subsides, never from a collision,
  // airborne wheel or an ongoing handbrake slide.
  this.catchWait=Math.max(0,this.catchWait-dt);
  if(spd<8||this.wallT>0||this.scr>.1||W[2].Fz<150||W[3].Fz<150)this.slidePeak=0;
  else if(adr>.21&&!this.catchWait)this.slidePeak=Math.max(this.slidePeak,adr);
  else if(this.slidePeak&&adr<.085&&this.hb<.1){
   const force=sm(8,23,spd)*cl(this.slidePeak*2,.32,1);
   const side=Math.sign(this.ay)||Math.sign(this.r);
   // Rebound only if the driver is still holding opposite lock.
   if(AC&&A.lim>0&&side*I.st<-.38)
    this.swingBack=I.st*force*.25;
   this.rv-=side*.18*force;
   this.pv+=.043*force;
   this.ev.push({t:'grip',force,side});
   this.slidePeak=0;this.catchWait=.48;
  }
  // vertical, pitch, roll
  const S=suspension(this,dt,spd,dn,Fx,Fy);
  this.x+=this.vx*dt;this.z+=this.vz*dt;t.locate(this.x,this.z,lo.s,lo);this.s=lo.s;this.d=lo.d;this.slip=slm;
  // Keep unloaded tyres distinct from a scored jump. A long, gentle
  // crest should neither trigger the crash sound nor shake the camera.
  this.air=S<p.m*G*.12?this.air+dt:0;
  if(this.clearance>(this.flight?0:.008)){
   if(!this.flight){this.lx=this.x;this.lz=this.z;this.flightPeak=0;}
   this.flight+=dt;
   this.flightPeak=Math.max(this.flightPeak,this.clearance);
  }else if(this.flight){
   if(this.flight>.30&&this.flightPeak>.080){
    const e=Math.max(0,this.gV-this.vy,this.landingSpeed);
    this.ev.push({t:'leap',v:spd,air:this.flight,len:Math.hypot(this.x-this.lx,this.z-this.lz),k:cl(e/7,.09,1.2),s:this.s});
   }
   this.flight=0;
  }
  // drift state
  const dg=adr>.17&&spd>8;this.driftT=dg?this.driftT+dt:0;this.drift+=((dg?1:0)-this.drift)*Math.min(1,dt*7);
  this.walls(dt);if(t.root)meet(this,dt);
  // brake temperature for the glow
  for(let q=0;q<2;q++){const P=Tb[q*2]*2*Math.abs(W[q*2].om);this.brkT[q]+=dt*(P*.0011-(this.brkT[q]-90)*(.05+spd*.006));}}
 // how slow a barrier can make the player at most: a share of what this piece of road can be taken at. A crash costs time, it never parks the car
 floorV(){const t=this.tr,s=this.loc.s,v=Math.max(this.spd,12);let k=SL.kf;for(let i=0;i<6;i++)k=Math.max(k,Math.abs(t.at(t.k,s+v*.2*i)));return(this.asst.fl||.6)*Math.sqrt((this.aS||18)*.96/k);}
 /** what a knock takes does not go in one blow. The car is turned along the barrier (ux,uz) at once and gives the speed up over the next half second:
  *  it scrapes round, it does not stop dead. v0: speed before the knock; only a square hit really stops it */
 keep(v0,ux,uz){const a=this.vx*ux+this.vz*uz,nx=this.vx-a*ux,nz=this.vz-a*uz,bn=Math.hypot(nx,nz),v1=Math.hypot(a,bn);if(v0-v1<.15||a<=0||v0<4)return;
  const c=Math.max(0,this.ta0)/v0,V=mix1(Math.max(v1,this.ta0),v0,sm(.35,.80,c))*.99;if(V<=v1)return;const q=bn>SL.bn?SL.bn/bn:1,b=Math.sqrt(Math.max(a*a,V*V-bn*bn*q*q));this.vx=ux*b+nx*q;this.vz=uz*b+nz*q;this.ease(V,v1);}
 /** hold the car under a speed that sinks from v to t within half a second */
 ease(v,t){if(this.cv>this.ct)t=Math.min(t,this.ct);if(v-t<.3)return;this.cv=v;this.ct=t;this.cr=Math.max(SL.er,(v-t)/SL.et);}
 walls(dt){
  if(this.cv>this.ct){
   this.cv=Math.max(this.ct,this.cv-this.cr*dt);
   const V=Math.hypot(this.vx,this.vz);
   if(V>this.cv){
    const k=this.cv/V;
    // A glancing hit sheds forward speed over several ticks. Take
    // the same share of its uphill component. Keep the suspension's
    // own motion, and leave the descent and clean jumps alone.
    if(this.gV>0&&this.vy>0)this.vy-=Math.min(this.vy,this.gV,V*.26)*(1-k);
    this.vx*=k;this.vz*=k;
   }
  }
  if(this.crT>0)this.crT-=dt;
  // A spin or tight turn releases the steering assist, not the guardrail.
  // Until the centre actually leaves by an opening, resolve the rails in
  // road space. Free steering reports the velocity heading and no limits.
  const rail=this.free&&this.tr.root&&!this.offR&&!this.low?this.tr.root:null;
  const t=rail||this.tr,p=this.sp,hl=p.L/2*.94,hwid=p.W/2;const c=Math.cos(this.psi),sn=Math.sin(this.psi);this.scr=0;if(this.wallT>0)this.wallT-=dt;const u0=t.th_(this.loc.s),ux=Math.cos(u0),uz=Math.sin(u0),ta=this.ta0=this.vx*ux+this.vz*uz,v00=Math.hypot(this.vx,this.vz);let hit=0,hx=0;
  for(let i=0;i<4;i++){const fx=i<2?hl:-hl,ry=(i&1?1:-1)*hwid*.93;const x=this.x+c*fx-sn*ry,z=this.z+sn*fx+c*ry;const o=t.locate(x,z,this.loc.s+fx,this._o||(this._o={}));const right=o.d>0;const ty=t.typeAt(o.s,right),bank=ty==='bank';
   // Stop at the toe of the bank, before the tyre reaches the inclined terrain.
   if(rail&&rail.free(o.s,right))continue;
   const L=t.edge(o.s,right);
   const pen=Math.abs(o.d)-L;if(pen<=0)continue;hit=1;if((!bank||this.asst.lim>0)&&this.asst.arc>0&&i>1&&pen<.55){const back=bank?1:.55;/* a tail that brushes a slope is no other matter than a tail that brushes a barrier: struck like a nose, it never let the car turn in */const th=t.th_(o.s),nx=right?Math.sin(th):-Math.sin(th),nz=right?-Math.cos(th):Math.cos(th),vn=this.vx*nx+this.vz*nz,pl=this.asst.lim>0;if(!(pl&&vn<-SL.tail)){this.x+=nx*pen*back;this.z+=nz*pen*back;if(vn<0){this.vx-=nx*vn*.6;this.vz-=nz*vn*.6;/* a tap of the tail is nothing, leaning on the barrier through a whole bend is */const vq=Math.hypot(this.vx,this.vz),f=1-Math.min(.25,-vn*.6*SL.lean*(this.asst.wl||1)/Math.max(4,vq));this.vx*=f;this.vz*=f;}if(pl)this.psi+=(right?1:-1)*pen*.12/hl;/* the barrier pushes the tail back in: the car straightens a little */else{this.kd=Math.max(0,this.kd-dt*4);this.bT*=1-Math.min(1,dt*7);}this.vx*=1-dt*.05;this.vz*=1-dt*.05;this.scr=Math.max(this.scr,.5);this.scrP={x,z,right};this.dent(x,z,.54*this.scr);if(vn<-2.2&&this.wallT<=0){this.ev.push({t:'wall',v:Math.min(2.4,-vn*.6),x,z,right,ty:t.typeAt(o.s,right)});this.wallT=.3;this.wallV=Math.min(2.4,-vn*.6);}continue;}}
   const th=t.th_(o.s),nx=right?Math.sin(th):-Math.sin(th),nz=right?-Math.cos(th):Math.cos(th);const rx=x-this.x,rz=z-this.z;const vx=this.vx-this.r*rz,vz=this.vz+this.r*rx;const vn=vx*nx+vz*nz;
   /* nose in the barrier: with the engine pushing, the car slews round until it lies along the road again. It never stays stuck there */if(this.asst.arc>0&&i<2){const al=wrap(this.psi-th);if((right?al:-al)>.10){const a=Math.abs(al),q=Math.max(this.thr>.2?1:0,Math.min(1,this.spd/5));this.psi-=Math.sign(al)*Math.min(a,dt*SL.turn*(this.asst.lim>0?1.7:1)*q*(.25+.75*Math.min(1,a/.7)));}}
   if(ty==='curb'||ty==='plaza'){const k=ty==='plaza'?1:1;const q=Math.min(pen,SL.soft);const f=q*p.m*26*k+(vn<0?-vn*p.m*2.2:0);this.vx+=nx*f/p.m*dt;this.vz+=nz*f/p.m*dt;const dg=1-Math.min(.9,(.35+q*1.3)*dt);this.vx*=dg;this.vz*=dg;this.soft=1;if(pen<SL.soft)continue;}
   {const al=wrap(this.psi-th);if(Math.abs(al)<1.25){const inw=(right?al:-al)>0;const k=(inw?5.5:1.2)*(.35+.65*(this.asst.al||this.asst.line>0?1:.6)),r1=this.r+(-al*4.2-this.r)*Math.min(1,dt*k),off=this.asst.lim>0&&(right?this.r<0:this.r>0)/* he is already steering away from it: it may not hold on to him */;this.r=off?(right?Math.min(this.r,r1):Math.max(this.r,r1)):r1;}}
   const correction=bank?pen:pen*.9;this.x+=nx*correction;this.z+=nz*correction;const rn=rx*nz-rz*nx;const im=1/p.m+rn*rn/this.Iz;if(vn<0){const J=-vn*(bank?1:1.18)/im;const tx=-nz,tz=nx;const vt=vx*tx+vz*tz;const sh=(Math.abs(vt)>Math.abs(vn)*2.2?.16:.34)*(this.asst.arc>0?.4:1);const Jt=cl(-vt/(1/p.m+.0004),-J*sh,J*sh);const ix=nx*J+tx*Jt,iz=nz*J+tz*Jt;this.vx+=ix/p.m;this.vz+=iz/p.m;this.r+=(rx*iz-rz*ix)/this.Iz;this.r=cl(this.r,-2.6,2.6);
     if(-vn>1.6){const ez=this.asst.arc>0;const hv=-vn,wl=this.asst.wl||1,pl=this.asst.lim>0,hq=pl?Math.max(sm(SL.h0,SL.h1,hv),sm(SL.o0,SL.o1,ta*(this.asst.fl||.6)/this.floorV())*sm(6,11,hv))*(1-SL.bc*this.bc):0,ls=pl?1-Math.min(SL.max,(Math.max(0,hv-SL.t0)*SL.p0+Math.max(0,hv-8)*SL.p1)*wl+hq*SL.p2):ez?1-Math.min((this.asst.wc||.72)+Math.max(0,.76-(this.asst.wc||.72))*cl((hv-12)/7,0,1),(Math.max(0,hv-SL.t0)*SL.k0+Math.max(0,hv-6)*SL.k1)*wl):1-Math.min(.46,(-vn-1.6)*.05);if(pl){hx=Math.max(hx,hq);this.brn=Math.max(this.brn,hq*(this.asst.bt||1.3));}else if(-vn>(ez?8:4))this.stun=ez?Math.max(this.stun||0,Math.min(.9,.18+(hv-8)*SL.st)*Math.min(1,wl)):.22+Math.min(.4,(-vn-4)*.05);{let q=ls;if(this.asst.lim>0){/* one crash is paid for once, however many corners of the car touch */const k0=this.crT>0?this.crK:1;q=Math.min(1,ls/k0);this.crK=Math.min(k0,ls);this.crT=.6;}this.vx*=q;this.vz*=q;}}
     if(-vn>1.1&&(this.wallT<=0||-vn>(this.wallV||0)+2.5)){this.ev.push({t:'wall',v:-vn,x,z,right,ty});this.wallT=.22;this.wallV=-vn;}this.hitV=-vn;}
   /* a barrier turns the car until it lies along it, never on through to the other side */if(this.asst.lim>0){const al=wrap(this.psi-th),k=Math.abs(al)*SL.stop+.03;this.r=al>0?Math.max(this.r,-k):Math.min(this.r,k);}
   this.scr=Math.max(this.scr,cl(Math.hypot(this.vx,this.vz)/14,0,1));this.scrP={x,z,right};this.dent(x,z,Math.max(.42*this.scr,-vn*.07));const vq=Math.hypot(this.vx,this.vz);const f2=1-Math.min(.5,dt*(this.asst.arc>0?1.4+3.0*sm(12,34,vq)+.80*Math.min(22,vq*vq*Math.max(0,(right?-1:1)*t.at(t.k,o.s))):1.2+9.5*sm(10,27,vq))/Math.max(4,vq));this.vx*=f2;this.vz*=f2;}
  if(hit&&this.asst.lim>0&&ta>0){const F=Math.min(this.floorV()*(1-(1-SL.fh)*hx),ta),v1=Math.hypot(this.vx,this.vz);if(v1<F){const q=this.vx*ux+this.vz*uz,k=-q+Math.sqrt(Math.max(0,q*q-v1*v1+F*F));this.vx+=k*ux;this.vz+=k*uz;}}if(hit&&this.asst.lim>0)this.keep(v00,ux,uz);}
}
/* what a barrier takes. The player: from what knock on (m/s), two slopes, what a real crash (h0 to h1) adds, at most; kf: a straight counts as a bend this tight;
   fh: the floor after a real crash; bc: what is let off for a driver who was braking. soft: how deep an earth bank gives way (m). bn: how fast it comes off a barrier; et, er: how the speed is given up (s, at least m/s2). The rival: k0, k1, and how long the driver needs to find the pedals again */
export const SL={stop:7,tail:6,turn:1.9,lean:1.5,t0:2.6,p0:.022,p1:.012,p2:.6,max:.88,kf:.016,h0:11,h1:19,fh:1,o0:1.4,o1:2.1,bc:.3,soft:.22,bn:2.2,et:.5,er:22,k0:.07,k1:.04,st:.05};
export const wrap=a=>{while(a>PI)a-=2*PI;while(a<-PI)a+=2*PI;return a;};
function footprint(car){
 const {L,W,id}=car.sp;
 const [front,tail,w,mirror]=bodyBounds[id]||[L/2,L/2,W/2,W/2];
 const c=Math.cos(car.psi),s=Math.sin(car.psi);
 const points=[[-tail,-w],[.25,-mirror],[.75,-mirror],[front,-w],
               [front,w],[.75,mirror],[.25,mirror],[-tail,w]]
  .map(([x,z])=>[c*x-s*z,s*x+c*z]);
 return {c,s,l:L/2,w,points};
}
function support(points,x,z){
 let max=-Infinity;
 for(const p of points)max=Math.max(max,p[0]*x+p[1]*z);
 return max;
}
function contactHull(A,B){
 const dx=B.x-A.x,dz=B.z-A.z;
 const R=A.sp.L>6||B.sp.L>6?(A.sp.L+B.sp.L)*.5+.6:5.385;/* a lorry is felt from further away */
 if(dx*dx+dz*dz>R*R||Math.abs(A.y-B.y)>2.4)return null;
 const a=footprint(A),b=footprint(B);
 let best=Infinity,nx=0,nz=0;
 for(const {points} of [a,b])for(let i=0;i<points.length;i++){
  const u=points[i],v=points[(i+1)%points.length];
  const x=v[1]-u[1],z=u[0]-v[0],len=Math.hypot(x,z);
  if(len<1e-8)continue;
  const sign=points===a.points?1:-1;
  const X=sign*x/len,Z=sign*z/len;
  const depth=support(a.points,X,Z)+support(b.points,-X,-Z)-dx*X-dz*Z;
  if(depth<=0)return null;
  if(depth<best){best=depth;nx=X;nz=Z;}
 }
 return {a,b,nx,nz,best};
}
// Separate interpolated replay poses without changing recorded velocities.
export function separateCars(A,B,equal=false){
 const contact=contactHull(A,B);
 if(!contact)return null;
 const {a,b,nx,nz,best}=contact;
 const mA=1/A.sp.m,mB=1/B.sp.m,tot=mA+mB;
 // Transfer only the residual overlap equally in a multi-car jam.
 // A normal collision and replay still share travel by inverse mass.
 const push=(best+.0001)/tot;
 const da=equal?(best+.0001)*.5:push*mA,db=equal?da:push*mB;
 A.x-=nx*da;A.z-=nz*da;B.x+=nx*db;B.z+=nz*db;
 return {a,b,nx,nz,mA,mB,tot};
}
// Rendering can be almost one physics tick ahead of the last contact
// solve. Only shorten that remaining fraction when the predicted hull
// enters a solid object. The moving camera and car use the same time.
// No position, sound, steering or speed writes to either simulated car.
const preview={streetWall:{}};
function blocked(c,dt,g,near){
 const p=preview,sp=p.sp=c.sp;
 p.x=c.x+c.vx*dt;p.z=c.z+c.vz*dt;p.psi=c.psi+c.r*dt;
 if(g){
  const b=bodyBounds[sp.id],w=b?.[2]??sp.W/2;
  if(projectHull(g,p,b?.[0]??sp.L/2,b?.[1]??sp.L/2,w,b?.[3]??w,.03))return true;
 }
 if(near)for(const b of near){
  if(b.gone||!b.K||b.K.two)continue;
  p.y=c.y-c.zcg;
  if(contactHull(p,b))return true;
 }
 return false;
}
export function drawAhead(c,dt,near){
 if(!(dt>0)||!c.tr?.root)return dt;
 const g=streetGround(c);
 if(!blocked(c,dt,g,near))return dt;
 let lo=0,hi=dt;
 for(let i=0;i<5;i++){
  const mid=(lo+hi)*.5;
  if(blocked(c,mid,g,near))hi=mid;else lo=mid;
 }
 return lo;
}
export function collide(A,B){
 const contact=separateCars(A,B);
 if(!contact)return null;
 const {a,b,nx,nz,mA,mB,tot}=contact;
 // contact point: support corner average
 const sup=(C,k,sx,sz)=>{const f=(sx*k.c+sz*k.s),r=(-sx*k.s+sz*k.c);const lf=Math.abs(f)<.25?0:Math.sign(f)*k.l,rr=Math.abs(r)<.25?0:Math.sign(r)*k.w;return[C.x+k.c*lf-k.s*rr,C.z+k.s*lf+k.c*rr];};const pa=sup(A,a,nx,nz),pb=sup(B,b,-nx,-nz);const px=(pa[0]+pb[0])/2,pz=(pa[1]+pb[1])/2;
 const ax=px-A.x,az=pz-A.z,bx=px-B.x,bz=pz-B.z;const vx=(B.vx-B.r*bz)-(A.vx-A.r*az),vz=(B.vz+B.r*bx)-(A.vz+A.r*ax);const vn=vx*nx+vz*nz;if(vn>=0)return{v:0,x:px,z:pz,nx,nz};const ca=ax*nz-az*nx,cb=bx*nz-bz*nx;const J=-(1.12)*vn/(tot+ca*ca/A.Iz+cb*cb/B.Iz);const tx=-nz,tz=nx,vt=vx*tx+vz*tz;const Jt=Math.max(-J*.22,Math.min(J*.22,-vt/(tot*2)));const ix=nx*J+tx*Jt,iz=nz*J+tz*Jt;
 A.vx-=ix*mA;A.vz-=iz*mA;B.vx+=ix*mB;B.vz+=iz*mB;A.r-=(ax*iz-az*ix)/A.Iz*.55;B.r+=(bx*iz-bz*ix)/B.Iz*.55;return{v:-vn,x:px,z:pz,nx,nz};}
