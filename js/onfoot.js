// 自己下車走一走：把車停好，按「下車」，人開門、把腳跨出來、站直；一根拇指走路，鏡頭跟在背後；回到車邊再坐進去
// The town, collision surface and follow camera for the player on foot.
import * as T from '../lib/three.module.min.js'
import {Boarding,exitClock,exitCues,leaveDuration,finish} from './boarding.js'
import {onDoor} from './car-door.js'
import {Solids} from './solid.js'
const PI=Math.PI,cl=(v,a,b)=>v<a?a:v>b?b:v,wrap=a=>{while(a>PI)a-=2*PI;while(a<-PI)a+=2*PI;return a},sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)}
const V=(...a)=>new T.Vector3(...a),M=()=>new T.Matrix4(),Q=()=>new T.Quaternion(),ONE=V(1,1,1),UP=V(0,1,0)
const A={},B={},N={x:0,z:0}
/** a mountain road: he can walk as far as the rail, the ditch or the rock */
const LOW={rail:1,pipe:1,curb:1,bridge:1,stone:1,plaza:1}
class Verge{constructor(t){this.t=t;this.o={};this.p={}}
 /** what stands beside the road, as he goes along */
 look(props,x,z){if(!props)return;if(this.g!==props){this.g=props;this.S=new Solids(props.children,(a,b)=>this.y(a,b))}this.S.near(x,z)}
 /** between the parked cars as well, on foot */
 lim(s,r){const t=this.t,e=t.edge(s,r),B=t.bays;return B&&t.typeAt(s,r)==='plaza'?Math.max(e,t.at(r?t.hr:t.hl,s)+t.at(B[r?1:0],s)-.1):e}
 at(x,z){return this.t.locateFull(x,z,this.o)}
 /** a terrace behind the kerb of a lookout, up to its railing: how far inside it he is */
 deck(o){const D=this.t.kit&&this.t.kit.deck;return D&&o.d>0?Math.min(D.e-o.d,o.s-D.s[0],D.s[1]-o.s):-1e3}
 /** at the railing with something to look at beyond it: 0..1. c, s: which way the lens looks */
 over(x,z,c,s){const o=this.at(x,z),D=this.t.kit&&this.t.kit.deck;if(!D||this.deck(o)<0)return 0;const h=this.t.th_(o.s);return sm(4.6,1.4,D.e-o.d)*sm(.1,.7,Math.cos(h)*s-Math.sin(h)*c)}
 y(x,z){const o=this.at(x,z),e=this.lim(o.s,o.d>0),y=this.t.pos(o.s,cl(o.d,-e,e),0,this.p).y,D=this.t.kit&&this.t.kit.deck;if(!D||o.d<D.kerb[0]-.25||this.deck(o)<-.5)return y;
  const c=this.t.pos(o.s,0,0,this.p).y,k=D.kerb,l=c+D.lawn+(D.h-D.lawn)*sm(D.d-.12,D.d+.02,o.d),q=y+(l-y)*sm(k[0]-.05,k[1]+.05,o.d);return o.s>D.gap[0]&&o.s<D.gap[1]?q:Math.max(q,y+(c+k[2]-y)*sm(k[0]-.25,k[0]+.02,o.d)*(1-sm(k[1]-.02,k[1]+.25,o.d)))}
 edge(x,z){const o=this.at(x,z);return Math.max(this.deck(o),Math.min(this.lim(o.s,o.d>0)-Math.abs(o.d),o.s-6,this.t.L-6-o.s))}
 sd(x,z){const e=this.edge(x,z);return this.S?Math.min(e,this.S.sd(x,z)):e}
 out(x,z,n){if(this.S&&this.S.sd(x,z)<this.edge(x,z)&&this.S.out(x,z,n))return true;const o=this.at(x,z),h=this.t.th_(o.s),k=o.d>0?1:-1,D=this.t.kit&&this.t.kit.deck,w=this.deck(o);if(w>this.lim(o.s,o.d>0)-Math.abs(o.d)&&w<D.e-o.d){const q=o.s-D.s[0]<D.s[1]-o.s?1:-1;n.x=Math.cos(h)*q;n.z=Math.sin(h)*q}else if(Math.min(o.s-6,this.t.L-6-o.s)<this.lim(o.s,o.d>0)-Math.abs(o.d)){const q=o.s<50?1:-1;n.x=Math.cos(h)*q;n.z=Math.sin(h)*q}else{n.x=k*Math.sin(h);n.z=-k*Math.cos(h)}return true}
 kind(){return 1}
 /** the lens may hang over a rail, not in a wall */
 blind(x,z){const o=this.at(x,z),r=o.d>0;return this.S&&this.S.sd(x,z)<.05||Math.max(this.deck(o),this.lim(o.s,r)-Math.abs(o.d))<(LOW[this.t.typeAt(o.s,r)]?-2.4:.25)}}
/** what he walks on: measured for a body where a town has been (feet.js), the car's ground elsewhere, a mountain road at worst */
export const placeOf=t=>t.land?t.land.feet||t.land:t.verge_||(t.verge_=new Verge(t))
export class OnFoot extends Boarding{
 /** o: car (sim.js), traffic(): the other cars, folk */
 constructor(view,actor,event,o){super(view,actor,event);this.o=o;this.land=placeOf(view.track);this.enter=true;this.leaving=true;this.elapsed=finish;this.left=leaveDuration(this.car.id)
  const p=o.car.sp;this.hull={x0:-p.L/2,x1:p.L/2,w:this.door.spec.width+.01}
  this.M=M();this.up=0;this.q0=Q();this.q1=Q();this.at_=V();this.follow=0;this.cy=0;this.cp=-.10;this.quiet=9;this.pan_=0;this.cd=2.9;this.ey=null
  this.body={man:1,x:o.car.x,y:o.car.y-(o.car.zcg||.5),z:o.car.z,psi:0,vx:0,vz:0,spd:0,sp:{L:.6,W:.6,m:80,id:'*'}};this.settle();this.frame();if(o.stand)this.stood(o.stand)}
 /** he is not in the car at all: he stands beside it, and the sky lets you down to him */
 stood([x,z,a]){this.leaving=this.enter=false;this.elapsed=0;this.up=1;this.follow=1;this.frame();this.pos.set(x,0,z);this.yaw=a;for(const s of this.steps){s.p.copy(s.rest).applyAxisAngle(UP,a).add(this.pos);s.yaw=a}this.cy=this.psi-a;this.track(0)}
 /** the light of the street, where he stands */
 light(sh){this.stand={value:new T.Vector4(0,0,0,0)};return{...sh,uStand:this.stand}}
 settle(){this.pos.copy(this.start);this.velocity.set(0,0,0);this.yaw=0;for(const s of this.steps){s.p.copy(s.rest).add(this.start);s.yaw=0;s.roll=0;s.push=0}this.swing=this.landing=null;this.stride=this.run=this.jog=this.phase=0;this.next=1
  // Skipping can miss the last frame where the seated pose releases.
  const u=this.figure.U
  u.carpal.value.set(0,0);u.settling.value.set(0,0);u.shelter.value=0
  if(u.satchel)u.satchel.value=0
  if(u.sitCloth)u.sitCloth.value=0
 }
 /** the frame he lives in: the car's while he holds on to it, an upright one when he walks */
 get space(){return this.M||this.car.body.matrixWorld}
 frame(){const m=this.car.body.matrixWorld,k=this.up*this.up*(3-2*this.up);m.decompose(this.at_,this.q0,ONE.set(1,1,1));ONE.set(1,1,1);const e=m.elements;this.psi=Math.atan2(e[2],e[0]);if(k>0){this.q1.setFromAxisAngle(UP,-this.psi);this.q0.slerp(this.q1,k)}this.M.compose(this.at_,this.q0,ONE)}
 world(x,z,o=A){const e=this.M.elements;o.x=e[0]*x+e[8]*z+e[12];o.z=e[2]*x+e[10]*z+e[14];o.y=e[1]*x+e[9]*z+e[13];return o}
 local(x,z,o=B){const c=Math.cos(this.psi),s=Math.sin(this.psi),e=this.M.elements,X=x-e[12],Z=z-e[14];o.x=c*X+s*Z;o.z=-s*X+c*Z;return o}
 /** how high the pavement is there */
 high(x,z){const t=this.view.track,o=t.locateFull(x,z,this.lo||(this.lo={})),e=o.d>0?t.at(t.hr,o.s):t.at(t.hl,o.s),on=Math.abs(o.d)<=e+.02,y=on?t.pos(o.s,o.d,0,this.po||(this.po={})).y:0;const g=this.land.y(x,z);/* on the bridge or under it: the one nearer to his feet */const h=this.body.y;return on&&(Math.abs(y-g)<.6||Math.abs(y-h)<Math.abs(g-h))?y:g}
 floor(x,z){const e=this.M.elements,p=this.world(x,z,{});/* a kerb is a ramp a hand wide, whichever way he comes */let y=0;for(let i=0;i<8;i++){const r=.21*Math.sqrt((i+.5)/8),a=i*2.4+.3;y+=this.high(p.x+Math.cos(a)*r,p.z+Math.sin(a)*r)}return(y*.125-p.y)/e[5]}
 get far(){return Math.hypot(this.pos.x-this.start.x,this.pos.z-this.start.z)}
 get near(){return this.far<5.5}
 move(f,s,run=0){if(this.enter)return;const l=Math.min(1,Math.hypot(f,s));this.push=l>.12?s/Math.max(l,.001)*l:0;if(l<=.12){this.input.set(0,0,0);this.waitReleased=false}else{const h=Math.atan2(s,f)+this.cy-this.psi;this.input.set(Math.cos(h)*l,0,Math.sin(h)*l);if(!this.waitReleased)this.auto=false}this.jog=cl(+run||0,0,1)}
 /** a finger on the other half of the screen turns his head for him */
 look(dx,dy){this.cy=wrap(this.cy+dx);this.cp=cl(this.cp+dy,-.75,.42);this.quiet=0}
 inspect(){}
 /** seen that often enough */
 skip(){
  // Debounce the touch that opened the door. Once the skip prompt
  // appears it must work for every driver, whatever their exit duration.
  if(this.enter&&(!this.leaving||this.age>=.45))this.hurry=1
 }
 // ---- hooks of boarding.js -------------------------------------------------------------------------------------------------------------
 /** where to go next on the way to the door, round the car if need be */
 goal(){const p=this.pos,h=this.hull,s=this.start,w=h.w+.16,hit=(a,b)=>{for(let k=1;k<16;k++){const u=k/16,x=a.x+(b.x-a.x)*u,z=a.z+(b.z-a.z)*u;if(x>h.x0-.16&&x<h.x1+.16&&Math.abs(z)<w)return true}return false};if(!hit(p,s))return s
  const C=[[h.x0-.55,-w-.42],[h.x1+.55,-w-.42],[h.x0-.55,w+.42],[h.x1+.55,w+.42]].map(c=>V(c[0],0,c[1]));let best=null,m=1e9;for(const[i,j]of[[0,-1],[1,-1],[2,0],[3,1]]){const c=C[i];if(hit(p,c))continue;const q=this.world(c.x,c.z,{}),l=p.distanceTo(c)+(j<0?c.distanceTo(s):c.distanceTo(C[j])+C[j].distanceTo(s))+(this.land&&this.land.sd(q.x,q.z)<.3?30:0);if(l<m&&p.distanceTo(c)>.12){m=l;best=c}}return best||s}
 clearance(){return 9}
 keep(at){const h=this.hull;if(at.x>h.x0-.05&&at.x<h.x1+.05&&Math.abs(at.z)<h.w+.10)at.z=(at.z<0?-1:1)*(h.w+.10)}
 /** out of whatever is solid: walls, cars, his own car, people, the edge of the quay */
 confine(p,x,z){const h=this.hull,r=.27;if(p.x>h.x0-r&&p.x<h.x1+r&&Math.abs(p.z)<h.w+r){const a=p.x-(h.x0-r),b=h.x1+r-p.x,c=h.w+r-Math.abs(p.z);if(c<=Math.min(a,b))p.z=(p.z<0?-1:1)*(h.w+r);else p.x=a<b?h.x0-r:h.x1+r}
  if(!this.land)return;const w=this.world(p.x,p.z),o={x:w.x,z:w.z},was=this.world(x,z,{});let X=o.x,Z=o.z
  const T_=this.o.traffic&&this.o.traffic();if(T_)for(const b of T_.L){const dx=X-b.x,dz=Z-b.z;if(b.gone||dx*dx+dz*dz>64)continue;const c=Math.cos(b.psi),s=Math.sin(b.psi),u=dx*c+dz*s,v=-dx*s+dz*c,hl=b.sp.L/2+.26,hw=b.sp.W/2+.24,v0=Math.max(0,b.spd||0);if(Math.abs(u)>hl||Math.abs(v)>hw)continue;const a=hw-Math.abs(v),q=u+hl;if(q<a&&v0<1){X-=c*q;Z-=s*q}else if(v0<1&&hl-u<a){X+=c*(hl-u);Z+=s*(hl-u)}else{const k=(v<0?-1:1)*a;X-=s*k;Z+=c*k}}
  /* he does not step out in front of a car that cannot stop any more */if(T_)for(const b of T_.L){const v0=b.spd||0;if(b.gone||v0<1.2)continue;const c=Math.cos(b.psi),s=Math.sin(b.psi),hl=b.sp.L/2,hw=b.sp.W/2+.42,far=hl+.6+v0*.22+v0*v0/22,inn=(x,z)=>{const u=(x-b.x)*c+(z-b.z)*s;return u>-hl-.3&&u<far&&Math.abs((z-b.z)*c-(x-b.x)*s)<hw};if(!inn(X,Z))continue;if(!inn(was.x,was.z)){const l=(X-was.x)*c+(Z-was.z)*s;X=was.x+c*l;Z=was.z+s*l;if(inn(X,Z)){X=was.x;Z=was.z}}else{const v=(was.z-b.z)*c-(was.x-b.x)*s,k=v<0?-1:1;X-=s*k*.022;Z+=c*k*.022}}
  if(T_&&T_.err)for(const q of T_.err.P){const dx=X-q.x,dz=Z-q.z,l=Math.hypot(dx,dz);if(l<.46&&l>.001){X+=dx/l*(.46-l);Z+=dz/l*(.46-l)}}
  if(this.o.folk&&this.o.folk.close){const q=this.o.folk.close(X,Z,.44,N);if(q){X+=N.x;Z+=N.z}}
  for(let k=0;k<3;k++){const e=.27-this.land.sd(X,Z);if(e<=0)break;if(!this.land.out(X,Z,N))break;X+=N.x*Math.min(e,.12);Z+=N.z*Math.min(e,.12)}
  /* a drop, the harbour, or in the end still inside something: he stays where he was */
  const y0=this.high(was.x,was.z),bad=(a,b)=>this.land.sd(a,b)<.06||this.land.kind(a,b)===5&&!this.onDeck(a,b)||Math.abs(this.high(a,b)-y0)>.34;if(bad(X,Z)){if(!bad(X,was.z))Z=was.z;else if(!bad(was.x,Z))X=was.x;else if(!bad(was.x,was.z)){X=was.x;Z=was.z}}
  /* pushed aside no faster than his legs carry him */{const a=X-was.x,b=Z-was.z,l=Math.hypot(a,b),m=Math.max(.026,Math.hypot(o.x-was.x,o.z-was.z));if(l>m){X=was.x+a*m/l;Z=was.z+b*m/l}}
  if(X!==o.x||Z!==o.z){const l=this.local(X,Z);p.x=l.x;p.z=l.z}}
 onDeck(x,z){const t=this.view.track,o=t.locateFull(x,z,this.lo||(this.lo={}));return Math.abs(o.d)<=(o.d>0?t.at(t.hr,o.s):t.at(t.hl,o.s))}
 // ---- time -----------------------------------------------------------------------------------------------------------------------------
 advance(dt){this.frame();if(this.land.look)this.land.look(this.view.props&&this.view.props.group,this.body.x,this.body.z);this.up=cl(this.up+dt*(this.leaving||this.enter?-1.6:1.25),0,1)
  if(this.hurry&&!this.leaving){this.done=true;return}
  if(this.leaving){
   this.age+=dt
   const last=this.elapsed
   this.left=this.hurry?0:Math.max(0,this.left-dt)
   const t=this.elapsed=exitClock(leaveDuration(this.car.id)-this.left,this.car.id)
   if(!this.hurry)for(const [time,cue,side] of exitCues){
    if(last<=time||t>time)continue
    const point=side?this.ground[+(side>0)].position:
     cue==='rise'?this.end.clone().add(V(0,-.57,0)):onDoor(this.door.spec,this.door.spec.handle,this.angle)
    this.sound(cue,point,side,cue==='step'&&time>1?.87:.51)
   }
   if(!this.left){
    this.hurry=0;this.elapsed=0;this.door.set(0);this.angle=0
    this.leaving=this.enter=false;this.settle();this.cy=this.psi;this.event('out')
   }
   this.track();return
  }
  super.advance(dt);if(this.enter&&!this.told){this.told=1;this.entryTime=0;this.event('in')}this.quiet+=dt;this.track(dt)}
 track(dt){const b=this.body,w=this.world(this.pos.x,this.pos.z);if(dt>0&&!this.enter){const v=this.velocity,c=Math.cos(this.psi),s=Math.sin(this.psi);b.vx=c*v.x-s*v.z;b.vz=s*v.x+c*v.z}else b.vx=b.vz=0;b.x=w.x;b.z=w.z;b.y=b.yb=this.high(w.x,w.z);b.spd=Math.hypot(b.vx,b.vz);b.psi=this.psi-this.yaw;const t=this.view.track,o=t.locateFull(w.x,w.z,this.lo||(this.lo={}));this.stand.value.set(t.raw?t.raw(o.s):o.s,o.d,this.up,0)}
 // ---- the lens -------------------------------------------------------------------------------------------------------------------------
 // Both lenses orbit the same person. Sliding between their positions
 // instead would push the lens through the driver on a head-on return.
 swingToDoor(eye,aim,p,q,w,u){
  let angle=wrap(Math.atan2(p.z-w.z,p.x-w.x)-Math.atan2(eye.z-w.z,eye.x-w.x))
  if(this.doorArc!=null)angle=this.doorArc+wrap(angle-this.doorArc)
  else if(angle<-2.8)angle+=2*PI // prefer the open side of the car
  this.doorArc=angle
  const around=(v,c,s)=>{
   const x=v.x-w.x,z=v.z-w.z
   v.x=w.x+x*c-z*s
   v.z=w.z+x*s+z*c
  }
  const turn=(a,b,t)=>{
   const c=Math.cos(t),s=Math.sin(t)
   around(a,c,s)
   around(b,c,s)
  }
  turn(eye,aim,angle*u)
  turn(p,q,angle*(u-1))
 }
 // The car is parked. Probe the shoulder once, leaving railings open
 // to the view. A ray from the free camera alone misses walls on the
 // outside of the arc.
 doorClearance(){
  const land=this.land,pt={}
  let room=4.3
  for(const dx of [-1.9,-.9,0,.9,1.9]){
   for(let d=.2;d<room+.19;d+=.2){
    this.world(this.start.x+dx,this.start.z-d,pt)
    if(land.blind?land.blind(pt.x,pt.z):land.sd(pt.x,pt.z)<.15){
     room=Math.min(room,d-.22)
     break
    }
   }
  }
  return room<4.3?this.start.z-Math.max(.24,room):-Infinity
 }
 clearDoor(cam,w,u){
  const p=cam.p,q=cam.q,l=this.local(p.x,p.z,{}),g=this.hull
  const edge=Math.max(l.x-g.x1,g.x0-l.x,Math.abs(l.z)-g.w)
  const roof=sm(1,.74,u)*sm(.85,-.06,edge)*(this.at_.y+2.1-p.y)
  const gap=(this.doorLimit??=this.doorClearance())-l.z
  // Round off the last few centimetres to avoid a sudden camera
  // stop. Trade horizontal reach for height and keep the torso centred.
  const push=sm(1,.965,u)*(gap<-.24?0:gap>.24?gap:(gap+.24)**2/.96)
  if(roof>0||push>0){
   const sitting=sm(1.1,3.45,this.elapsed)
   const lift=Math.max(0,roof,push*.97*(1-sitting))
   const aim=sm(.1,1.2,lift)*(1-sitting)
   // During the wide shot the target may be several metres beyond
   // the driver. Shift focus to the same ray at torso depth first.
   const d=Math.hypot(p.x-w.x,p.z-w.z)/Math.max(.1,Math.hypot(p.x-q.x,p.z-q.z))
   q.lerpVectors(p,q,d+(1-d)*sitting)
   q.x+=(w.x-q.x)*aim
   q.y+=(w.y+.84-q.y)*aim
   q.z+=(w.z-q.z)*aim
   p.x-=Math.sin(this.psi)*push
   p.z+=Math.cos(this.psi)*push
   p.y+=lift
   // Preserve the seated profile under the roof by widening the
   // close-up instead of lifting the lens above the window.
   cam.fov+=Math.min(17,push*19)*sm(.55,2.55,this.elapsed)
  }
  p.y=Math.max(p.y,this.high(p.x,p.z)+.35)
 }
 draw(cam,dt=.016){
  this.frame()
  super.draw(cam)
  const p0=cam.p,q0=cam.q,f0=cam.fov,walk=!this.enter
  // Let the follow shot settle on the door while both feet still move.
  // From the passenger side, first get around the parked car.
  const far=this.far
  const approach=this.auto&&(far<1.3||
   far<2.75&&this.pos.z<-this.hull.w&&Math.abs(this.pos.z-this.start.z)<1.32)
  const closing=approach||(this.enter&&!this.leaving)
  if(closing&&this.follow>0&&this.doorRate==null){
   this.doorRate=-1/(.88+.74*sm(.65,2.55,Math.abs(wrap(this.cy-this.psi))))
   this.panSpeed=this.doorRate
  }
  // A stop or a thumb taking over can reverse an unfinished return.
  // Keep the same side of the orbit and ease the lens to a halt first.
  const target=walk&&!approach ? .85 : (this.doorRate??-1.1)
  if(this.doorRate!=null)this.panSpeed+=(target-this.panSpeed)*(1-Math.exp(-13*dt))
  this.follow=cl(this.follow+dt*(this.panSpeed??target),0,1)
  if((!this.follow&&this.enter)||(this.follow===1&&!closing)){
   this.doorRate=this.panSpeed=this.doorArc=null
  }
  // The upper body pivots towards the door near the end of the run.
  // Leave the lens on its own arc rather than chasing that last turn.
  if(walk&&!approach&&this.quiet>.9){
   this.cy=wrap(this.cy+(this.push||0)*Math.abs(this.push||0)*dt*(1.15+.5*this.run))
   if(this.auto)this.cy=wrap(this.cy+wrap(this.psi-this.yaw-this.cy)*Math.min(1,dt*1.6))
  }
  const w=this.world(this.pos.x,this.pos.z,{}),y=this.high(w.x,w.z);this.ey=this.ey===null||this.follow<.02?y:this.ey+(y-this.ey)*Math.min(1,dt*7);const h=this.figure.actor.centre.y,c=Math.cos(this.cy),s=Math.sin(this.cy),k=Math.cos(this.cp),H=V(w.x-s*.34,this.ey+h-.16,w.z+c*.34)
  /* nothing may stand between him and the lens */const want=3.05+.35*this.run,Tr=this.o.traffic&&this.o.traffic(),shut=l=>{const x=H.x-c*k*l,z=H.z-s*k*l;if(this.land.blind?this.land.blind(x,z):this.land.sd(x,z)<.15)return true;if(Tr)for(const b of Tr.L){const X=x-b.x,Z=z-b.z;if(X*X+Z*Z>49)continue;const C=Math.cos(b.psi),S=Math.sin(b.psi);if(Math.abs(X*C+Z*S)<b.sp.L/2+.25&&Math.abs(-X*S+Z*C)<b.sp.W/2+.25&&H.y-Math.sin(this.cp)*l-b.y<(b.K?b.K.H:1.5)+.25)return true}return false};let d=want;for(let i=1;i<=14;i++){const l=want*i/14;if(shut(l)){d=Math.max(.62,l-.16);break}}
  /* he comes round a pillar: a quick glide; only out of a wall it jumps */this.cd+=(d-this.cd)*Math.min(1,dt*(d<this.cd?15:2.6));if(d<this.cd&&shut(this.cd)){this.cd=d;this.snaps=(this.snaps||0)+1}d=this.cd;const p=V(H.x-c*k*d,H.y+.10-Math.sin(this.cp)*d,H.z-s*k*d),u=this.follow*this.follow*(3-2*this.follow);if(d<1.5)p.y+=(1.5-d)*.30;p.y=Math.max(p.y,this.high(p.x,p.z)+.35);const q=V(H.x+c*k*3,H.y+.04+Math.sin(this.cp)*3,H.z+s*k*3)
  /* at the railing the lens goes up over his shoulder: the view, not the rail */{const o=this.land.over&&walk?this.land.over(w.x,w.z,c,s):0;this.rise=(this.rise||0)+(o-(this.rise||0))*Math.min(1,dt*1.5);p.y+=1.05*this.rise;q.y-=.35*this.rise}
  /* own car */{const l=this.local(p.x,p.z,{}),g=this.hull;if(l.x>g.x0-.25&&l.x<g.x1+.25&&Math.abs(l.z)<g.w+.25){const top=this.at_.y+1.75;if(p.y<top)p.y+=(top-p.y)*.9}}
  // Keep the toe of the trailing shoe in shot when coming to a stop.
  // Preserve the lookout and a player's deliberate tilt of the lens.
  q.y-=.465*sm(7.5,2.8,far)*sm(.44,.04,Math.abs(this.cp+.1))*(1-this.rise)
  const swing=this.doorRate!=null&&u>0&&u<1
  if(swing)this.swingToDoor(p0,q0,p,q,w,u)
  cam.p=p0.lerp(p,u)
  cam.q=q0.lerp(q,u)
  cam.fov=f0+(56+4*this.run-f0)*u
  if(u<1)this.clearDoor(cam,w,u)
  cam.roll=0
  cam.dof=[0,3]
 }
 dispose(){super.dispose()}
}
