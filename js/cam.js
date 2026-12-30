// Cameras: driving views, cinematic shots, replay direction
import {wrap} from './sim.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);};
const nz=(t,s)=>Math.sin(t*12.9+s*3.1)*.5+Math.sin(t*23.7+s*7.7)*.3+Math.sin(t*41.3+s*1.7)*.2;
// Binocular centres measured on the six seated characters. Coordinates
// are in metres relative to the body, independently of the dashboard.
export const EYE={
 tsubame:[-.335,1.063],shihu:[-.134,1.123],kitsune:[-.258,1.049],
 mikado:[-.260,1.017],rusa:[-.239,1.194],okami:[-.253,1.142]
};
/* y: how far the view leans to the nose; w, ff: how fast it comes round; x, lw: how far the car moves across the picture; r: tilt; */export const SW={y:.32,w:5.2,ff:.50,x:.50,lw:3.4,r:.0024};
/* the driver's eyes. go: how far they turn from the nose to the way the car really moves; w: how quickly they come round; ff: how soon they turn along with a steady bend; st: how much of the dive they take out */
// The view pivots between the eyes. Acceleration moves the neck and
// shoulder assembly, not the focal length or the scale of the cabin.
/* The view from the driver's seat as the big open-world racers have it, and as our first mountain races did: a long lens (f0, opening to f1 with the speed) that leaves the road its size, eyes almost level, so that the windscreen takes the upper half of the picture. The head is far back against the rest: that, and the lower edge gathering in (eyelens.js), is how the whole wheel and the gear lever still fit. Never widen the lens to make room for them: V118 to V127 did, and the road shrank to a strip */
export const FP={x:-.34,y:.066,z:-.004,lp:-.12,yw:.045,f0:52,f1:62,go:.36,w:11,ff:7,st:.65};
// On a shorter display the car still has to fit between touch controls.
// Preserve the width of a 19.35:9 windscreen, with an 81° tablet limit.
export function cabinLens(fov,aspect){
 const scale=Math.min(1.23,Math.max(1,2.15/(aspect||2.15)))
 return scale===1?fov:Math.min(81,360/Math.PI*Math.atan(scale*Math.tan(fov*Math.PI/360)))
}
/** who already sits high keeps his eyes where they are: above him is the roof */
export const headUp=E=>FP.y*cl((1.212-E[1])/.06,.28,1);
/** where the head is in this car: nobody sits so close to his wheel, or so high above it, that he loses sight of its lower half */
const AT_=[0,0];export function seated(E,geo){const c=geo&&geo.cab,x=E[0]+FP.x,y=E[1]+headUp(E);AT_[0]=c?Math.min(x,c[0]-1.256):x;AT_[1]=c?Math.min(y,c[1]+.312):y;return AT_}
export const SEAT=-.360; // centre line of the steering column
// Extra peripheral motion, using the same filtered speed as the camera.
export function roadSpan(speed){
 return 1+.11*sm(8,28,speed)+.10*sm(22,52,speed);
}
export class Cams{
 /* What tells a car from a simulator: in a simulator the dashboard is glued to the picture and the world outside rocks. In a car the eyes hold the
  distance still, whatever the body does, and it is the wheel, the dash and the pillars that move in front of them. So the head hangs in the
  seat on a spring of its own (float), and the look goes by the road, not by the body (gaze). No shaking is ever added: everything that moves
  here is the suspension at work */
 /** y: how high the seat has just been carried. -> how far the head stays behind, metres. 3 Hz and well damped, as a belted driver */
 float(y,dt){const h=this.hd;if(!h||!(dt>0)||Math.abs(y-h.b)>.7+dt*22){this.hd={b:y,vb:h&&dt>0?0:0,y,v:null};return 0}
  const vb=(y-h.b)/dt;if(h.v===null)h.v=vb;h.b0=h.b;let t=0;const W=18.8,D=.7*W;for(let left=dt;left>1e-6;){const s=Math.min(left,1/240);t+=s;const b=h.b0+vb*t;h.v+=((b-h.y)*W*W+(vb-h.v)*2*D)*s;h.y+=h.v*s;left-=s}
  h.b=y;return .020*Math.tanh((h.y-y)/.020)}
 /** a level look along the road: it follows a climb or a dip like somebody who sees it coming, and takes no part in the pitching of the body */
 gaze(c,yaw,lp,dt){const T=this.t,g=c.free?c.fg||0:T.at(T.g,c.s+Math.min(9,2+(c.spd||0)*.28)),a=Math.atan(g);if(this.gz===undefined||this.gz===null){this.gz=a;this.gv=0}
  const w=4.2,x=this.gz-a,k=this.gv+w*x,e=Math.exp(-w*dt);this.gz=a+(x+k*dt)*e;this.gv=(this.gv-w*k*dt)*e;const p=this.gz+lp;return{x:Math.cos(yaw),y:Math.tan(p),z:Math.sin(yaw)}}
 /** when the feet have work to do he glances down at them, for as long as it lasts: a hard stop, a heel on the throttle, the gas before the start. The road stays in the picture */
 glance(c,dt){this.press=(this.press||0)+((c.brk||0)-(this.press||0))*(1-Math.exp(-dt*5));const b=c.brk||0,V=Math.abs(c.spd||0),hard=.030*sm(.6,.95,this.press)*sm(7,15,V),heel=c.hs?.075:0,wait=.115*(1-sm(.4,2.6,V))*sm(.08,.35,Math.max(b,c.thr||0));
  const x=(this.down||0)-Math.max(hard,heel,wait),k=(this.downV||0)+5*x,e=Math.exp(-5*dt),g=x-(this.down||0);this.down=(x+k*dt)*e-g;this.downV=((this.downV||0)-5*k*dt)*e;return this.down}
 constructor(track){this.FP=FP;this.t=track;this.mode='chase';this.p={x:0,y:0,z:0};this.q={x:0,y:0,z:0};this.fov=58;this.roll=0;this.yaw=null;this.ph=null;this.dist=4.6;this.kick=0;this.shake=0;this.time=0;this.dof=[0,10];this.ylag=null;this.look=0;this.body=null;this.gx=0;this.gy=0;this.sw=0;this.lx=0;this.dk=0;this.ka=0;this.kdS=0;this.vs=null;this.rl=0;}
 reset(){this.headMotion=null;this.recoil=0;this.yaw=null;this.ph=null;this.ylag=null;this.look=0;this.yv=this.wv=0;this.dv=0;this.down=this.downV=0;this.hd=null;this.gz=null;this.sw=this.lx=this.dk=this.ka=this.kdS=this.rl=0;this.vs=null;this.slipView=0;}
 /** the tail lets go: a jolt, and the lens is thrown along with the car */
 slide(k){this.dk=Math.max(this.dk,k);this.shake=Math.min(1.2,this.shake+.30*k);}
 hit(k){this.shake=Math.min(1.2,this.shake+k);}
 // keep the lens on the road side of walls and above the tarmac
 safe(p,hint,m=.30,min=.45){const C=this.car_,gr=this.t.land;if(gr&&C&&(C.offR||C.free||this.t.free(C.s,C.d>0))&&!(this.t.deck[C.s|0]&&!C.low)){/* open country: keep out of what stands there, and above the ground */const N=this._n||(this._n={x:0,z:0});for(let i=0;i<5;i++){const e=m+.12-gr.sd(p.x,p.z);if(e<=0)break;if(!gr.out(p.x,p.z,N))break;p.x+=N.x*Math.min(e,1.2);p.z+=N.z*Math.min(e,1.2);}const y=Math.max(gr.y(p.x,p.z)+min,gr.kind(p.x,p.z)===5?.95:-99);if(p.y<y)p.y=y;return p;}const o=this.t.locate(p.x,p.z,hint,this._o||(this._o={}));const R=o.d>0,ty=this.t.typeAt(o.s,R);let L=this.t.lim(o.s,R)-m;if(ty==='rail'||ty==='pipe')L+=p.y>this.t.pos(o.s,o.d,0,this._p||(this._p={})).y+1.05?.9:0;const d=cl(o.d,-this.t.lim(o.s,false)+(R?0:m-(ty==='rail'||ty==='pipe'?.9:0)),R?L:99);if(d!==o.d){const q=this.t.pos(o.s,d,0,{});p.x=q.x;p.z=q.z;o.d=d;}const y=this.t.pos(o.s,o.d,0,this._p||(this._p={})).y+min;if(p.y<y)p.y=y;return p;}
 /** normal driving views. c = sim car, cv = its model */
 /** in the driver's seat right now: not while backing up, then the eye is outside */
 get inside(){return this.mode==='cockpit'&&!this.out;}
 drive(c,cv,dt,o={}){this.car_=c.tr&&c.tr.root?c:null;this.time+=dt;const T=this.t,sp=c.spd;let m=this.mode;/* 倒車：退了一下子以後，鏡頭繞到車頭前面往後看；坐在車裡的也換到外面 */this.rvT=c.rev?(this.rvT||0)+dt:Math.max(0,Math.min(this.rvT||0,.6)-dt*2);const look=c.rev&&this.rvT>.35;if(m!=='chase'&&m!=='far'&&(look||this.bk>.05&&this.bk0)){if(!this.bk0){this.bk0=1;this.yaw=null;this.ylag=null;this.bk=Math.PI;}if(!look){this.bk0=0;this.bk=0;this.yaw=null;}else m='chase';}else if(m==='chase'||m==='far')this.bk0=0;this.bk=(this.bk||0)+((look?Math.PI:0)-(this.bk||0))*Math.min(1,dt*(look?5.5:8));if(!look&&this.bk<.004)this.bk=0;this.out=m!==this.mode;const cm=c.calm||0;/* in the street the lens is calmer; that it is going forward is still felt */this.kick*=Math.exp(-dt*(7+5*cm));this.shake*=Math.exp(-dt*(5+6*cm));this.gx+=(c.ax-this.gx)*Math.min(1,dt*4);this.gy+=(c.ay-this.gy)*Math.min(1,dt*5);const ex=o.ex||0;const X=c.x+c.vx*ex,Z=c.z+c.vz*ex,psi=c.psi+c.r*ex;
  this.recoil=(this.recoil||0)*Math.exp(-dt*8);
  const settle=this.recoil*Math.sin((this.time-(this.gripAt||0))*24);
  // Lateral speed drives the lens through the catch and recovery.
  const slip=sm(7,26,sp)*sm(1.2,10,sp*Math.abs(Math.sin(c.beta)));
  const prev=this.slipView||0;
  this.slipView=prev+(slip-prev)*(1-Math.exp(-dt*(slip>prev?10:5)));
  const vk=sm(2,9,sp);let ka=0;for(let i=1;i<=4;i++)ka+=T.at(T.k,c.s+sp*.22*i+3*i);ka/=4;this.dof=[0,10];
  if(m==='chase'||m==='far'){const far=m==='far';const by=c.rev||this.bk>.6?0:c.beta*vk;
   // The lens looks where the car is going and a third of the way to where it points, so in a slide you see its flank and the road you are sliding
   // towards. It always comes round in the direction the car turned: let the wheel go and the view swings on in behind the nose, never back
   const nose=-by,ty=psi+by*(1-SW.y+.12*this.slipView);this.dk*=Math.exp(-dt*3.4);if(this.yaw===null){this.yaw=ty;this.ph=ty;}const dy=cl(wrap(ty-this.ph),-.12,.12);this.ph=ty;this.yaw+=dy*SW.ff+wrap(ty-this.yaw-dy*SW.ff)*Math.min(1,dt*SW.w);
   // the road ahead draws the eye a little into the next bend; the car is carried to the outside of the picture while it slides
   this.ka+=(cl(ka*.9,-.032,.032)*vk-this.ka)*Math.min(1,dt*1.5);this.sw=this.ka;{const a=SW.x*Math.sign(nose)*sm(.10,.55,Math.abs(nose));this.lx+=(a-this.lx)*Math.min(1,dt*SW.lw);}this.kdS+=((c.kd||0)-this.kdS)*Math.min(1,dt*4);
   // speed is felt through the lens, so it lets go of it slowly: a touch of the brake is no wall
   if(this.vs===null)this.vs=sp;this.vs+=(sp-this.vs)*Math.min(1,dt*(sp<this.vs?1.7:5));const vf=this.vs,ax=this.gx<0?this.gx*.4:this.gx;
   const D=(far?6.5:4.25)+cl(ax*.060,-.30,.70)+vf*.017+this.kick*.16+this.dk*.30+this.kdS*.35;this.dist+=(D-this.dist)*Math.min(1,dt*4);const H=(far?2.10:1.40)-.18*sm(16,46,sp)-.085*this.slipView;const road=c.offR||c.free?c.y-c.zcg:T.pos(c.s,c.d,0,this._r||(this._r={})).y;const yy=mix(road,c.y-c.zcg,.35);if(this.ylag===null)this.ylag=yy;const g=c.free?this.gf=(this.gf||0)+((c.fg||0)-(this.gf||0))*Math.min(1,dt*5):T.at(T.g,c.s);this.ylag+=c.fwd*g*dt;this.ylag+=(yy-this.ylag)*Math.min(1,dt*9);
   const cy=Math.cos(this.yaw+this.sw+this.bk),sy=Math.sin(this.yaw+this.sw+this.bk);const p=this.p,ox=-sy*this.lx,oz=cy*this.lx;p.x=X-cy*this.dist+ox;p.z=Z-sy*this.dist+oz;p.y=this.ylag+H-g*this.dist*.86;this.safe(p,c.s-this.dist,.28,.62);const A=.012*Math.pow(cl(sp/52,0,1.15),2.2)+this.shake*.05+(c.scr>.1?.018:0)+(c.bz||0)*.015,ch=sm(.12,.45,Math.abs(nose))*sm(8,20,sp)*.0085;p.x+=nz(this.time,1)*A;p.y+=nz(this.time,2)*A+Math.sin(this.time*83)*ch;p.z+=nz(this.time,3)*A;
   const la=6.2;this.q.x=X+cy*la+ox;this.q.z=Z+sy*la+oz;this.q.y=this.ylag+.92+g*la*.92;this.fov=(far?57:60)+(24+13*cm)*Math.pow(cl(vf/50,0,1.08),1.15-.25*cm)+cl(this.gx*.42,-.8,4.5)+this.kick*1.3+this.dk*5+this.kdS*2.5+2.8*this.slipView-14*(this.tight||0);/* tight: hemmed in between two lorries the view closes, and flies open when you slip out */this.rl+=(cl(this.gy*SW.r,-.06,.06)-this.rl)*Math.min(1,dt*3);this.roll=this.rl+settle*.026+nz(this.time*.7,5)*A*.5;}
  else{const E=EYE[c.sp.id],b=cv.body,mw=b.matrixWorld;const hood=m==='hood',e=mw.elements,w=(x,y,z,k)=>({x:e[0]*x+e[4]*y+e[8]*z+e[12]*k,y:e[1]*x+e[5]*y+e[9]*z+e[13]*k,z:e[2]*x+e[6]*y+e[10]*z+e[14]*k});
   // the seat. A driver braces himself: his head gives a little to the pedals and the bends, it is not thrown about
   const lean=hood?0:sm(0,1,o.lean||0);const roadBuzz=sm(16,48,sp);
   // Two damped offsets relative to the seat. The belt catches the torso
   // as brake load comes off, while lateral momentum carries through S turns.
   const h=this.headMotion??={x:0,y:0,u:0,v:0,focus:0};
   const gap=o.other?o.other.s-c.s:200,side=o.other?o.other.d-c.d:0;
   const rel=o.other?sp-o.other.spd:0;
   const buffeting=sm(3,17,Math.abs(rel))*(1-sm(1,6,Math.abs(gap)))*(1-sm(2,5,Math.abs(side)));
   const step=Math.min(.033,dt);
   h.u+=(cl(-this.gx*.002,-.012,.022)-h.x)*220*step-h.u*15*step;
   h.v+=(cl(-this.gy*.002,-.021,.021)-side*.006*buffeting-h.y)*135*step-h.v*12*step;
   h.x+=step*h.u;h.y+=step*h.v;
   const threat=gap>0?(1-sm(5,21,gap))*sm(1,9,rel)*(1-sm(1,3,Math.abs(side))):0;
   h.focus+=(threat-h.focus)*(1-Math.exp(-dt*(threat>h.focus?12:4)));
   const rough=Math.max(...c.w.map(w=>w.sf.rough));
   const buzz=sm(4,24,sp)*Math.min(1,rough)*.0032*nz(this.time*(hood?14:7),7);
   // Share the load response with the shoulders. Keep the passing-car
   // disturbance separate so it never doubles the lateral acceleration.
   const torso=c.posture;
   // Ease toward the glass as peripheral vision opens up. This keeps
   // the upper edge of the windshield in view without adding camera shake.
   const focusLean=hood?0:.055*sm(12,50,this.vs??sp);
   const forward=focusLean+(torso?torso.eyeForward:h.x-cl(this.gx*.0048,-.056,.034));
   const lateral=torso?torso.eyeRight-side*.004*buffeting:h.y-cl(this.gy*.0012,-.018,.018);
   const bob=(hood?0:buzz)+nz(this.time*.8,9)*(.0016+.0026*roadBuzz)*Math.min(1,sp/25)+this.shake*.012*nz(this.time,4)+(c.bz||0)*(hood?.004:.0036)*nz(this.time*(hood?12:6),6);const p=w(hood?cv.geo.cab[0]+.16:seated(E,cv.geo)[0]+forward-this.kick*.012,(hood?cv.geo.cab[1]+.235:seated(E,cv.geo)[1])+bob-.010*lean-.012*sm(3,11,-this.gx),hood?0:SEAT+FP.z+lateral-.045*lean,1);
   if(!hood)p.y+=this.float(p.y,dt);
   // the eyes. They hold still in the world while the nose swings under them, and look between the way the car goes and the way it points: into the bend.
   // As long as the tail is out they only ever move on round the bend, never back to the outside of it
   this.dk*=Math.exp(-dt*3.4);this.kdS+=((c.kd||0)-this.kdS)*Math.min(1,dt*6);const nose=-c.beta*vk,ss=nose>.09?1:nose<-.09?-1:0;const lim=hood?.42:.50;
   // Look farther toward the exit during opposite lock, then settle.
   const counter=sm(.08,.38,Math.abs(nose))*sm(7,20,sp);
   const exit=cl(wrap(T.th_(c.s+cl(sp*.57,5,24))-T.th_(c.s)),-.34,.34);
   const apex=hood?0:exit*vk*.23*(1-counter)+(torso?.anticipate||0);
   if(hood){
    const lead=cl((c.rw??c.r)*.02,-.05,.05)*(1-this.kdS);
    const want=psi+cl(exit*counter*.24-nose*(FP.go+.115*counter)+lead+cl(ka,-.035,.035),-lim,lim);
    if(this.yaw===null){this.yaw=this.ph=want;this.yv=this.wv=0;}
    this.wv+=(cl(wrap(want-this.ph)/Math.max(dt,.004),-3,3)-this.wv)*Math.min(1,dt*FP.ff);
    this.ph=want;
    const om=mix(26,FP.w,this.kdS),er=wrap(want-this.yaw);
    this.yv+=(er*om*om-(this.yv-this.wv)*2*om)*Math.min(dt,.02);
    if(ss&&this.kdS>.25&&this.yv*ss<0&&wrap(psi-this.yaw)*ss>-.12)this.yv*=Math.max(0,1-dt*30);
    this.yaw=wrap(this.yaw+this.yv*Math.min(dt,.05));
   }else{
    // Follow the nose while manoeuvring, then look along the actual
    // path. Predicting from yaw rate here makes the driver look back
    // across the road a second time after each steering reversal.
    const wake=sm(5,16,sp);
    const flow=.58+.13*counter;
    const want=psi+cl(apex+exit*counter*.24-nose*flow+cl(ka,-.035,.035),-lim,lim);
    const arc=wrap(want-this.ph);
    if(this.yaw===null||this.ph===null||Math.abs(arc)>1.6){
     this.yaw=want;
     this.yv=0;
    }else if(dt>0){
     // Integrate a moving target over the entire render interval. A
     // dropped frame must not queue up a second turn after recentering.
     const follow=mix(.97,.66,wake),u=mix(17,6.6,wake)*dt;
     const next=wrap(want+wrap(this.yaw-this.ph)*Math.exp(-u)-arc*(1-follow)*(-Math.expm1(-u))/u);
     const cap=Math.max(1.2,Math.abs(c.r||0)*1.18+.2);
     const aim=cl(wrap(next-this.yaw)/dt,-cap,cap);
     const outside=ss&&this.kdS>.25&&ss*aim<0&&wrap(psi-this.yaw)*ss>-.12;
     const target=outside?aim*Math.max(0,1-dt*30):aim;
     const gain=1-Math.exp(-dt*mix(86,mix(32,22,this.kdS),wake));
     this.yv+=(target-this.yv)*gain;
     this.yaw=wrap(this.yaw+this.yv*dt);
    }
    this.ph=want;
   }
   this.look=cl(wrap(this.yaw-psi),-.62,.62);this.yaw=wrap(psi+this.look);const lk=this.look+(o.lookBack?Math.PI:0);
   // the dive under the brakes moves the dashboard, not the road
   const dy=Math.atan(c.free?c.fg||0:T.at(T.g,c.s))-c.pit;this.dv=(this.dv||0)+(cl(dy,-.09,.09)-(this.dv||0))*Math.min(1,dt*12);const lp=(hood?-.055:FP.lp-.016*sm(2,12,-this.gx)-this.glance(c,dt))+this.dv*FP.st;
   const f=hood?w(Math.cos(lk),lp,Math.sin(lk),0):this.gaze(c,psi+lk+FP.yw,FP.lp-this.down,dt);Object.assign(this.p,p);this.q.x=p.x+f.x*10;this.q.y=p.y+f.y*10;this.q.z=p.z+f.z*10;
   // the lens lets go of speed slowly, as it does behind the car: a touch of the brake is no wall
   if(this.vs===null)this.vs=sp;
   const rate=sp<this.vs?1.5:hood?5:7;
   this.vs+=(sp-this.vs)*(hood?Math.min(1,dt*rate):1-Math.exp(-dt*rate));
   this.fov=hood?62+20*Math.pow(cl(this.vs/50,0,1.05),1.15)+
    cl(this.gx*.25,-.4,2.5)+this.kick*.8+this.dk*2.5+2.1*this.slipView:mix(FP.f0,FP.f1,sm(13,44,this.vs));
   this.rl+=((hood?-c.rol*.40:-c.rol*.22)-cl(this.gy*.0012,-.02,.02)-this.rl)*(hood?Math.min(1,dt*6):1-Math.exp(-dt*3.5));this.roll=this.rl+.022*lean+settle*.021-(hood?0:.024*(torso?.bank||0));if(!hood)this.dof=[.003*h.focus,cl(gap,4,16)];}
  return this;}
 /** the driver turns his head: yaw to the right, pitch up */
 head(c,cv,yaw,pit,fov,dof){const E=EYE[c.sp.id],e=cv.body.matrixWorld.elements;const w=(x,y,z,k)=>({x:e[0]*x+e[4]*y+e[8]*z+e[12]*k,y:e[1]*x+e[5]*y+e[9]*z+e[13]*k,z:e[2]*x+e[6]*y+e[10]*z+e[14]*k});const n=nz(this.time*.22,3)*.004;const p=w(E[0]+.05*Math.max(0,-Math.sin(pit)),E[1]+n*.5-.03*Math.max(0,-Math.sin(pit)),SEAT+.05*Math.sin(yaw),1),k=Math.cos(pit),f=w(Math.cos(yaw+n)*k,Math.sin(pit+n),Math.sin(yaw+n)*k,0);Object.assign(this.p,p);this.q.x=p.x+f.x*10;this.q.y=p.y+f.y*10;this.q.z=p.z+f.z*10;this.fov=fov;this.roll=Math.sin(yaw)*.02;this.dof=dof||[0,6];return this;}
 /** a shot is {t:seconds, f(u,time,ctx)->{p,q,fov,roll,dof}} */
 shot(S,time,C){const r=S.f(cl(time/S.t,0,1),time,C);Object.assign(this.p,r.p);Object.assign(this.q,r.q);this.fov=r.fov||40;this.roll=r.roll||0;this.dof=r.dof||[0,10];return this;}
}
// ---- shot vocabulary ------------------------------------------------------------------------------------------------
const hand=(p,t,k)=>{p.x+=nz(t*.12,1)*k;p.y+=nz(t*.11,2)*k;p.z+=nz(t*.13,3)*k;return p;};
export const local=(c,x,y,z)=>{const a=Math.cos(c.psi),s=Math.sin(c.psi);return{x:c.x+a*x-s*z,y:c.y-c.zcg+y+(c.pit||0)*x,z:c.z+s*x+a*z};};
export const lerp3=(a,b,t)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t)});
const ease=t=>t*t*(3-2*t);
/** fixed lens beside the road, panning and zooming with the car */
export function trackside(track,s,d,h){const p=track.pos(s,d,h,{});return{f:(u,t,C)=>{const c=C.a;const o=C.b;const tgt=local(c,0,.55,0);const pair=o?ease(cl((16-Math.hypot(o.x-c.x,o.z-c.z))/9,0,1)):0;
 if(pair){const m=local(o,0,.55,0);tgt.x=mix(tgt.x,m.x,.4*pair);tgt.y=mix(tgt.y,m.y,.4*pair);tgt.z=mix(tgt.z,m.z,.4*pair);}const dd=Math.hypot(tgt.x-p.x,tgt.z-p.z);// Focus ahead of the nose on approach and pan with the pass.
 const lead=cl(dd/36,0,1)*Math.min(1.55,c.spd*.043);
 tgt.x+=Math.cos(c.vh??c.psi)*lead;tgt.z+=Math.sin(c.vh??c.psi)*lead;
 const q=hand(tgt,t*6,.012+dd*.00052);return{p:{...p},q,fov:cl(2*Math.atan((3.9-1.05*(1-pair)*cl((dd-18)/42,0,1))/Math.max(dd,2.6))*57.3,4.8,64),roll:nz(t*.3,4)*.012,dof:[.010*cl(dd/12,.4,1.2),dd]};}};}
export const SHOTS={
 skim:(side=1)=>({f:(u,t,C)=>{
   const c=C.a,p=local(c,-5.6+u*1.4,.32+.17*u,side*(1.1+u*.55));
   return {p,q:local(c,.65,.61,0),fov:44+5*u,roll:side*.019,dof:[.006,5.4-u]};
 }}),
 wheel:(side=1)=>({f:(u,t,C)=>{const c=C.a;const p=local(c,-.35,.42,side*(1.55+.1*Math.sin(t)));const q=local(c,2.2,.40,side*.35);return{p:hand(p,t*5,.006+c.spd*.0002),q,fov:52,roll:side*.05,dof:[.006,2]};}}),
 nose:(b=0)=>({f:(u,t,C)=>{const c=C.a;const p=local(c,4.6-u*.6,.52,-1.15+u*.5);const q=local(c,0,.62,0);return{p:hand(p,t*5,.008),q,fov:40,roll:-.03,dof:[.006,4.4]};}}),
 tail:()=>({f:(u,t,C)=>{const c=C.a;const p=local(c,-5.2,.62,1.3-u*2.2);const q=local(c,1,.62,0);return{p:hand(p,t*5,.008),q,fov:44,dof:[.004,5]};}}),
 heli:(side=1)=>({f:(u,t,C)=>{const c=C.a;const v=c.vh??c.psi;const a=v+side*(.9-.5*u);const p={x:c.x-Math.cos(a)*15,y:c.y+8.5-u*2,z:c.z-Math.sin(a)*15};const q=local(c,3,.4,0);return{p:hand(p,t*4,.05),q,fov:36,roll:side*.03,dof:[0,16]};}}),
 pair:(side=1)=>({f:(u,t,C)=>{const a=C.a,b=C.b||a;const m={x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2};const v=a.vh??a.psi;const D=Math.max(6.2,Math.hypot(a.x-b.x,a.z-b.z)*.9+3.6);const an=v+Math.PI-side*(.42+.5*u);const p={x:m.x-Math.cos(an)*D,y:m.y+.30,z:m.z-Math.sin(an)*D};return{p:hand(p,t*5,.015),q:{x:m.x,y:m.y+.05,z:m.z},fov:44,roll:side*.035,dof:[.003,D]};}}),
 roof:()=>({f:(u,t,C)=>{const c=C.a;const p=local(c,-2.7,1.75,.0),q=local(c,8,.2,0);return{p:hand(p,t*5,.012),q,fov:62,dof:[0,9]};}}),
};
/** replay: choose the next shot from where the cars are */
export class Director{
 constructor(track,world){this.t=track;this.world=world;this.sh=null;this.time=0;this.n=0;this.sd=5;}
 rnd(){this.sd=(this.sd*16807)%2147483647;return this.sd/2147483647;}
 // how much of the way from s0 to s1 a lens really sees: rays to the car's flank against the real ground and walls
 clear(p,s0,s1){const T=this.t,c={};let ok=0;const n=9;for(let i=0;i<n;i++){const s=s0+(s1-s0)*(i+.5)/n;if(s<4||s>T.E-4||T.P&&T.piece(s)!==T.piece(s0)){ok++;continue;}T.pos(s,0,.42,c);if(Math.hypot(c.x-p.x,c.z-p.z)<3||!this.world.blocked(p,c))ok++;}return ok/n;}
 next(C){const T=this.t,a=C.a;const k=this.rnd();const v=Math.max(a.spd,6);let S;const ahead=a.s+v*(2.2+this.rnd()*1.4);const kv=T.at(T.k,ahead);const hair=Math.abs(kv)>1/40;const near=C.b&&Math.abs(C.b.s-a.s)<14;
  let set=null;if((k<.56||hair)&&ahead<T.finish+40&&a.spd>7){// try a few spots and keep the one with the best sight line
   let bv=.80;const end=ahead+v*.55+5;for(let q=0;q<10&&bv<.985;q++){if(hair&&(q&1))continue;// hairpins: only from the outside, where the whole slide comes at you
    const right=(q&1)===(kv<0?0:1);const s2=ahead+(q>>1)*8;const ty=T.typeAt(s2,right);const edge=T.lim(s2,right);let d=edge-.30,h=.55+this.rnd()*.8;if(ty==='rail'||ty==='pipe'){d=edge+.55;h=1.15+this.rnd()*.8;}else if(ty==='bridge'){d=edge-.35;h=1.0;}else if(ty==='wall'||ty==='rock'||ty==='tunnel'||ty==='block')d=edge-.35;if(hair&&ty!=='wall'&&ty!=='rock')h=Math.max(h,1.75+this.rnd()*.9);d*=right?1:-1;
    for(const up of ty==='tunnel'?[0]:[0,1.1,2.4]){const p=T.pos(s2,d,h+up,{});const v2=this.clear(p,a.s+3,end)-(q>>1)*.03-up*.02;if(v2>bv){bv=v2;set=[s2,d,h+up];}if(v2>.9)break;}}}
  if(set){const ahead=set[0];S=trackside(T,set[0],set[1],set[2]);S.until=c=>c.s>ahead+v*.55+5;S.max=6.5;}
  else if(near&&k<.78){S=SHOTS.pair(this.rnd()<.5?1:-1);S.max=3.4;}
  else{const L=[SHOTS.skim(a.d>0?-1:1),SHOTS.wheel(1),SHOTS.wheel(-1),SHOTS.nose(),SHOTS.heli(this.rnd()<.5?1:-1),SHOTS.tail(),SHOTS.roof()];S=L[(this.rnd()*L.length)|0];S.max=2.6+this.rnd()*1.6;}
  S.t=S.max;this.sh=S;this.time=0;this.n++;return S;}
 step(C,dt,cam){let cut=false;if(!this.sh||this.time>this.sh.max||(this.sh.until&&this.sh.until(C.a))){this.next(C);cut=true;}this.time+=dt;cam.time+=dt;cam.shot(this.sh,this.time,C);if(!this.sh.until)cam.safe(cam.p,C.a.s,.35,.25);return cut;}
}
