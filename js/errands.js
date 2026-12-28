// 街上的人有自己的事：計程車靠邊放客人下車、有人在路邊等到車坐進去、有人把車靠邊停，下車去店裡，辦完事再走回來開走。車門會開，人是真的坐進去、站出來
// What people do with cars. A taxi pulls over and somebody gets out; somebody who waited by the road gets into one; somebody stops at the kerb, gets out, goes to a shop, comes back and drives off. Pure logic: who stands where, how far the door is open, how deep somebody sits. Drawn by crowd.js and traffic-view.js
import {DOOR} from './street-door.js'
import {stepSize} from './street-motion.js'
const PI=Math.PI,cl=(v,a,b)=>v<a?a:v>b?b:v,wrap=a=>{while(a>PI)a-=2*PI;while(a<-PI)a+=2*PI;return a},ease=x=>{x=cl(x,0,1);return x*x*(3-2*x)}
/** how high the hips are when the knees give way that far (0 upright, 1 seated) and the soles stay on the ground */
export const hips=c=>.478+.387*Math.cos(1.45*c)
//        when  x: seat..beside  z: out     turned  knees  back   shins forward
/* the feet come over the sill between the pillar and the open door, well tucked up; only then does he slide out after them */
const RR=[[.00,-.98,.32,.00,1.04,.26,1.00],[.12,-.99,.20,.24,1.20,.28,.72],[.26,-.99,.26,.66,1.25,.34,.72],[.40,-.88,.46,.95,1.10,.42,.36],[.52,-.80,.70,1.,.90,.48,.08],[.74,-.80,1.08,1.,.58,.56,0],[.90,-.92,1.38,1.,.12,.16,0],[1,-1.0,1.43,1.,0,0,0]]
const FL=[[.00,-.05,.38,.00,1.00,.20,1.10],[.18,-.12,.31,.48,1.18,.24,.86],[.34,-.02,.44,.74,1.17,.34,.74],[.50,.05,.66,1.,.92,.46,.10],[.74,.02,1.08,1.,.58,.56,0],[.90,-.10,1.38,1.,.12,.16,0],[1,-.16,1.46,1.,0,0,0]]
/** u 0: in the seat, 1: on his feet beside the car. In the car's own frame: x forward, z to the side of the door */
export function sit(u,kind,o={}){const K=DOOR[kind].side>0?RR:FL;let i=0;while(i<K.length-2&&u>K[i+1][0])i++;const a=K[i],b=K[i+1],t=cl((u-a[0])/(b[0]-a[0]),0,1),e=k=>{/* Hermite, so that nobody stops at a key */const p=K[Math.max(0,i-1)],n=K[Math.min(K.length-1,i+2)],h=b[0]-a[0],ma=i?(b[k]-p[k])/(b[0]-p[0])*h:0,mb=i<K.length-2?(n[k]-a[k])/(n[0]-a[0])*h:0,t2=t*t,t3=t2*t,lo=Math.min(a[k],b[k]),hi=Math.max(a[k],b[k]);return cl((2*t3-3*t2+1)*a[k]+(t3-2*t2+t)*ma+(3*t2-2*t3)*b[k]+(t3-t2)*mb,lo,hi)}
 o.x=e(1);o.z=e(2);o.turn=e(3);o.c=e(4);o.lean=e(5);o.lift=e(6);o.y=Math.max(.541,hips(o.c))-.865;return o}
const Q={},Z={},Q2={},Q3={}
const WHO=['clerk','lady','auntie','tourist','grandpa','uncle','courier'],DRV=['clerk','lady','uncle','auntie','tourist']
const OUT={x:0,z:0}
export class Errands{
 /** T: the traffic; folk: who stands about (folk.js), may be missing */
 constructor(T,o={}){this.T=T;this.t=T.t;this.land=T.land;this.folk=o.folk||null;this.rnd=o.rnd||Math.random;this.J=[];this.P=[];this.ev=[];this.cool=o.first??4;this.done={drop:0,pick:0,stop:0};this.id=0}
 clear(){for(const j of this.J)this.end(j,1);this.J.length=0;this.P.length=0}
 // ---- small things ------------------------------------------------------------------------------------------------------------------------
 /** a point in the frame of a car -> the world. side: where its door is */
 at(b,x,z,o={}){const c=Math.cos(b.psi),s=Math.sin(b.psi),X=x-b.K.x0;o.x=b.x+c*X-s*z;o.z=b.z+s*X+c*z;return o}
 floor(x,z,y,h){const t=this.t,o=t.locateFull(x,z,Q,h),e=o.d>0?t.at(t.hr,o.s):t.at(t.hl,o.s);if(Math.abs(o.d)<=e&&!(this.land&&o.s<0))return t.pos(o.s,o.d,0,Z).y;return this.land?this.land.y(x,z):y}
 say(k,b,v=1){this.ev.push({t:'door',k,x:b.x,y:b.y+1,z:b.z,v})}
 make(id,seed,k,x,y,z,yaw){const p={id,seed,k_:k,x,y,z,yaw,k:0,u:0,c:0,lean:0,lift:0,v:1.15+.35*this.rnd(),vx:0,vz:0,spd:0,man:1,sp:{L:.5,W:.5},psi:0,stuck:0,n:this.id++};this.P.push(p);return p}
 /** on foot towards a place; true when he is there. He keeps clear of what stands about, and of moving cars */
 walk(p,x,z,dt,cars,near=.16,own=null){const dx=x-p.x,dz=z-p.z,l=Math.hypot(dx,dz);if(l<near){p.k+=(0-p.k)*Math.min(1,dt*9);p.vx=p.vz=p.spd=0;return true}
  let h=Math.atan2(dz,dx),v=p.v*Math.min(1,.35+l*1.2);if(this.land&&!(own&&Math.hypot(p.x-own.x,p.z-own.z)<own.K.L/2+1.6)){let best=1e9,bh=h;for(const a of[0,.35,-.35,.75,-.75,1.2,-1.2,1.75,-1.75]){let m=9;for(const r of[.45,.95])if(r<l+.3)m=Math.min(m,this.land.sd(p.x+Math.cos(h+a)*r,p.z+Math.sin(h+a)*r));const c=Math.abs(a)+(m<.30?3+(.3-m)*9:m<.5?(.5-m)*1.6:0)+(p.turn_!==undefined?Math.abs(wrap(h+a-p.turn_))*.12:0);if(c<best){best=c;bh=h+a}}p.stuck=best>2.8?p.stuck+dt:Math.max(0,p.stuck-dt);if(best>2.8)v=0;h=bh;p.turn_=h}
  for(const b of cars){if(b===own)continue;const c=Math.cos(b.psi),s=Math.sin(b.psi),X=p.x+Math.cos(h)*.7-b.x,Z_=p.z+Math.sin(h)*.7-b.z,u=X*c+Z_*s,w=-X*s+Z_*c,vb=b.spd||0;if(u<b.sp.L/2+.5+vb*1.5&&u>-b.sp.L/2-.4&&Math.abs(w)<b.sp.W/2+.45){v=0;break}}
  const w=PI/2-h,q=wrap(w-p.yaw);p.yaw+=cl(q,-6*dt,6*dt);if(Math.abs(q)>1.1)v*=.25;p.vx=Math.cos(h)*v;p.vz=Math.sin(h)*v;p.spd=v;p.x+=p.vx*dt;p.z+=p.vz*dt;/* his shoulder does not brush the wall */if(this.land&&!(own&&Math.hypot(p.x-own.x,p.z-own.z)<own.K.L/2+1.6)){const e=.24-this.land.sd(p.x,p.z);if(e>0&&this.land.out(p.x,p.z,OUT)){const m=Math.min(e,1.6*dt);p.x+=OUT.x*m;p.z+=OUT.z*m}}const y=this.floor(p.x,p.z,p.y);p.y+=(y-p.y)*Math.min(1,dt*11);p.u+=v*dt*Math.PI/stepSize(p.id,p.k_);p.k+=((v>.05?Math.min(1,v/.9):0)-p.k)*Math.min(1,dt*8);return false}
 /** getting in or out: u as in sit() */
 pose(p,b,u){const D=DOOR[b.kind],o=sit(u,b.kind,this.o_||(this.o_={}));this.at(b,o.x,o.z*D.side,p);const K=D.side>0?RR:FL,e=K[K.length-1],q=this.at(b,e[1],e[2]*D.side,Q3),g=this.floor(q.x,q.z,b.y),r=ease((Math.abs(o.z)-1.0)/.3);p.y=b.y+(g-b.y)*r+o.y*p.k_;p.yaw=PI/2-b.psi-D.side*o.turn*PI/2;p.c=o.c;p.lean=o.lean;p.lift=o.lift;p.k=0;p.vx=p.vz=p.spd=0}
 // ---- what may happen where ----------------------------------------------------------------------------------------------------------------
 /** is there a pavement to step on, at s on the side one drives on? */
 kerb(s,dir){const t=this.t,right=dir>0;if(s<12||s>t.L-12||!this.land)return false;for(const e of[-6,0,6])if(t.deck&&t.deck[(s+e)|0]||!t.free(s+e,right))return false;for(const m of this.T.net.M)if(m.on===(t.pi?t.pi[s|0]:0)&&Math.abs(m.s-s)<m.h+9)return false;for(const l of this.T.net.S)if(Math.abs(l.s-s)<22)return false;const hw=right?t.at(t.hr,s):t.at(t.hl,s);let n=0;for(const e of[-2.6,-1.4,-.2])for(const d of[.75,1.5]){const o=t.pos(s-dir*(1.2-e),(right?1:-1)*(hw+d),0,Z);if(this.land.sd(o.x,o.z)>.38)n++}return n>=5}
 /** a car on the road that could pull over somewhere ahead of the eye */
 some(kinds,E){let best=null,bd=1e9;for(const b of this.T.L){if(!kinds.includes(b.kind)||b.mode!=='road'||b.turn||b.plan||b.over||b.halt||b.gone||b.job||b.v<2||b.fade<.9)continue;const d=Math.hypot(b.x-E.x,b.z-E.z);if(d>120||d<14)continue;const f=(b.x-E.x)*E.fx+(b.z-E.z)*E.fz;if(f<8)continue;const g=b.seg;if(g.j||this.tailed(b))continue;/* the first place where he can */let s=NaN;for(let e=0;e<=40;e+=5){const q=g.s+g.dir*(b.v*b.v/3.1+9+e);if(this.kerb(q,g.dir)&&this.room(q,g.dir)){s=q;break}}if(s!==s)continue;if(d<bd){bd=d;best=[b,s]}}return best}
 /** somebody drives close behind: he could not get round him any more */
 tailed(b){const c=Math.cos(b.psi),s=Math.sin(b.psi);for(const q of this.T.L){if(q===b||q.gone)continue;const dx=q.x-b.x,dz=q.z-b.z,u=dx*c+dz*s;if(u<0&&u>-(q.K.big?34:22)&&Math.abs(dz*c-dx*s)<2.3)return true}return false}
 /** nobody stands at that kerb yet, nor opposite: the road must stay open */
 room(s,dir){for(const b of this.T.L)if(b.halt&&b.seg&&Math.abs(b.halt.s-s)<(b.seg.dir===dir?14:40))return false;return true}
 halt(b,s){const g=b.seg,t=this.t,hw=g.dir>0?t.at(t.hr,s):t.at(t.hl,s);b.halt={s,k:hw-b.K.W/2-.30-this.T.net.off(g.j,s,b.K)};b.job=1}
 start(kind,me,E){
  if(kind==='drop'){const q=this.some(['taxi'],E);if(!q)return false;this.halt(q[0],q[1]);this.J.push({kind,b:q[0],st:'come',t:0,who:WHO[this.rnd()*WHO.length|0],seed:this.rnd()*999|0});return true}
  if(kind==='pick'){const q=this.some(['taxi'],E);if(!q)return false;const[b]=q,g=b.seg,t=this.t,F=this.folk;
   for(let e=0;e<100;e+=5){const s=q[1]+g.dir*e;if(!this.kerb(s,g.dir)||!this.room(s,g.dir))continue;const hw=g.dir>0?t.at(t.hr,s):t.at(t.hl,s),o=t.pos(s,g.dir*(hw+1.8),0,Z),i=F&&F.idle?F.idle(o.x,o.z,5.5):-1;
    if(i>=0){this.halt(b,s);F.street?.life?.taxi(i,b);this.J.push({kind,b,st:'come',t:0,i});return true}
    /* or somebody has just come to the kerb, too far off for anybody to have seen where from */const u=t.pos(s-g.dir*1.2,g.dir*(hw+.95),0,Z),d=Math.hypot(u.x-E.x,u.z-E.z);if(d<78||d>135||this.land&&this.land.sd(u.x,u.z)<.3)continue;const w=WHO[this.rnd()*WHO.length|0],p=this.make(w,this.rnd()*999|0,w==='grandpa'?.96:1,u.x,this.floor(u.x,u.z,u.y),u.z,PI/2-t.th_(s)+g.dir*PI/2+(this.rnd()-.5)*.7);this.halt(b,s);this.J.push({kind,b,st:'come',t:0,p});return true}return false}
  if(kind==='stop'){const q=this.some(['sedan','suv','hatch'],E);if(!q)return false;const[b,s]=q,w=this.shop(s,b.seg.dir);if(!w)return false;this.halt(b,s);this.J.push({kind,b,st:'come',t:0,w,who:DRV[this.rnd()*DRV.length|0],seed:this.rnd()*999|0});return true}return false}
 /** something by the road to walk up to: a stall, a shop front. {x,z,yaw} */
 shop(s,dir){const t=this.t,g=this.land,hw=dir>0?t.at(t.hr,s):t.at(t.hl,s);let best=null,m=1e9;for(let e=-9;e<=4;e+=1)for(let d=1.2;d<6.5;d+=.45){const o=t.pos(s+dir*e,dir*(hw+d),0,Z),q=g.sd(o.x,o.z);if(q<.42||q>.75)continue;let c=Math.abs(e+3)*.12+Math.abs(d-2.6)*.35;/* the way there is open */const a=t.pos(s-dir*2.6,dir*(hw+.9),0,Q2);for(let k=1;k<6;k++)if(g.sd(a.x+(o.x-a.x)*k/6,a.z+(o.z-a.z)*k/6)<.34)c=1e9;if(c<m){const x=o.x,z=o.z,h=.25,gx=g.sd(x+h,z)-g.sd(x-h,z),gz=g.sd(x,z+h)-g.sd(x,z-h);if(Math.hypot(gx,gz)<.1)continue;m=c;best={x,z,yaw:Math.atan2(-gx,-gz)}}}return best}
 /** round the back of the car to its driver's door */
 route(b,p){const c=Math.cos(b.psi),s=Math.sin(b.psi),lz=-(p.x-b.x)*s+(p.z-b.z)*c,lx=(p.x-b.x)*c+(p.z-b.z)*s,L=b.K.L/2,R=[];const A=(x,z)=>R.push(this.at(b,x,z));if(lz>-.9){if(lx>-L-.4)A(-L-.75,Math.max(1.25,Math.min(lz,1.6)));A(-L-.80,-.2);A(-L-.55,-1.62)}A(-.62,-1.52)
  let q=p;for(const w of R){const l=Math.hypot(w.x-q.x,w.z-q.z);for(let k=1;k<=4;k++){const u=k/4;if(this.land.sd(q.x+(w.x-q.x)*u,q.z+(w.z-q.z)*u)<.26&&l>.6)return null}q=w}return R}
 // ---- every picture ------------------------------------------------------------------------------------------------------------------------
 /** me: the player's car; E: the eye {x,z,fx,fz}; L: the other cars */
 step(dt,me,E){if(!(dt>0))return;const T=this.T,L=T.L,cars=this.C||(this.C=[]);cars.length=0;for(const b of L)if(Math.abs(b.x-E.x)<130&&Math.abs(b.z-E.z)<130)cars.push(b);if(me)cars.push(me)
  this.cool-=dt;if(this.cool<0&&this.J.length<3){this.cool=1.1;const K=['stop','drop','pick'],k=K[(this.turn=(this.turn??-1)+1)%3];if(!this.J.some(j=>j.kind===k)&&this.start(k,me,E))this.cool=5+this.rnd()*7}
  for(let i=this.J.length-1;i>=0;i--){const j=this.J[i];if(this[j.kind](j,dt,cars,E)){this.end(j,0);this.J.splice(i,1)}
   // Body language follows the actual job. At a halt the passenger
   // watches for a cab. After the stop they look for their own car.
   else if(j.p)j.p.business=j.st==='shop'?'shop':j.st==='look'||j.st==='back'?'back':
    j.kind==='pick'?(j.st==='come'?'pick':'check'):j.kind==='drop'?'drop':'stop'
  }
  for(let i=this.P.length-1;i>=0;i--){const p=this.P[i];if(p.way)this.stroll(p,dt,cars,E);if(me&&!p.seat)this.flee(p,me,dt);if(p.hop>0){p.hop=Math.max(0,p.hop-dt);const u=p.hop/.34;p.y+=0;p.up=.30*4*u*(1-u)}else p.up=0;if(p.gone)this.P.splice(i,1)}}
 end(j,cut){if(j.kind==='pick'&&j.i!=null)this.folk?.street?.life?.taxi(j.i,null);const b=j.b;if(!cut)this.done[j.kind]+=j.ok?1:0;if(!j.keep){b.job=0;b.door=0;b.halt=null;b.empty=0}if(j.p&&!j.free)j.p.gone=true;if(cut&&j.p){const k=this.P.indexOf(j.p);if(k>=0)this.P.splice(k,1)}}
 leaf(b,on,dt,j){const v=b.door||0,q=cl(v+(on?dt/.75:-dt/.42),0,1);if(on&&!v&&q)this.say('open',b);if(!on&&v&&!q)this.say('shut',b);b.door=q;return on?q>=1:q<=0}
 lost(j,E){const b=j.b;return b.gone||j.st==='come'&&b.mode!=='road'||Math.hypot(b.x-E.x,b.z-E.z)>150}
 /** out of the way of the player's car, in one leap if need be */
 flee(p,b,dt){const v=b.spd||0;if(v<1.2)return;const h=Math.atan2(b.vz||0,b.vx||0),c=Math.cos(h),s=Math.sin(h),dx=p.x-b.x,dz=p.z-b.z,a=dx*c+dz*s,w=-dx*s+dz*c,L=b.sp.L/2,room=b.sp.W/2+.75;if(a<-L-.4||a>L+.5+v*1.05||Math.abs(w)>=room)return;let e=w<0?-1:1;if(this.land){const r=k=>this.land.sd(b.x+a*c-s*k*(room+.1),b.z+a*s+c*k*(room+.1));if(r(e)<.28&&r(-e)>.4&&Math.abs(w)<.7)e=-e}const need=room-e*w,T=Math.max(.08,(a-L)/v),m=Math.min(need,cl(need/(T*.8),2,9)*dt);p.x-=s*e*m;p.z+=c*e*m;if(m/dt>2.6&&!(p.hop>0))p.hop=.34}
 arrive(j,dt){const b=j.b;if(!b.halt){j.t=99;return false}const g=b.seg,d=g.dir*(b.halt.s-g.s);j.t+=dt;return b.v<.06&&d<3.2}
 drop(j,dt,cars,E){const b=j.b;if(this.lost(j,E))return true
  if(j.st==='come'){if(this.arrive(j,dt)){j.st='open';j.t=0}else if(j.t>16||b.turn)return true;return false}
  j.t+=dt
  if(j.st==='open'){if(j.t>.7&&this.leaf(b,1,dt,j)){j.st='out';j.t=0;j.p=this.make(j.who,j.seed,j.who==='grandpa'?.96:1,b.x,b.y,b.z,0);j.p.seat=1;this.pose(j.p,b,0)}return false}
  if(j.st==='out'){const u=j.t/3.3;this.pose(j.p,b,Math.min(1,u));if(u>=1){j.st='shut';j.t=0;j.p.c=0;j.p.lean=0;j.p.seat=0;/* off along the pavement, whichever way there is more room */const g=b.seg,t=this.t,s=g.s-g.dir*2.2,hw=g.dir>0?t.at(t.hr,s):t.at(t.hl,s),o=t.pos(s-g.dir*1.6,g.dir*(hw+1.35),0,{});j.p.way={x:o.x,z:o.z,s:s-g.dir*1.6,dir:-g.dir,side:g.dir,n:0};j.free=1}return false}
  if(j.st==='shut'){if(j.t>.75&&this.leaf(b,0,dt,j)){j.st='wait';j.t=0}return false}
  if(j.t>1.3){j.ok=1;return true}return false}
 /** he walks on along the pavement until nobody looks */
 stroll(p,dt,cars,E){const w=p.way,far=Math.hypot(p.x-E.x,p.z-E.z),seen=(p.x-E.x)*E.fx+(p.z-E.z)*E.fz>-3;p.age=(p.age||0)+dt;if(far>95||!seen&&far>26&&p.age>6||p.age>150){p.gone=true;return}
  if(this.walk(p,w.x,w.z,dt,cars,.35)||p.stuck>1.6){const t=this.t;if(p.stuck>1.6){w.n++;p.stuck=0;w.dir=-w.dir}let s=w.s+w.dir*4.5;if(s<14||s>t.L-14||w.n>5){p.k+=(0-p.k)*Math.min(1,dt*9);p.spd=0;return}w.s=s;const hw=w.side>0?t.at(t.hr,s):t.at(t.hl,s);let b=-9,bd=1.4;for(const d of[1.3,1.7,.95,2.1,2.6]){const o=t.pos(s,w.side*(hw+d),0,Z),q=Math.min(.6,this.land.sd(o.x,o.z))-Math.abs(d-1.5)*.05;if(q>b){b=q;bd=d}}const o=t.pos(s,w.side*(hw+bd),0,Z);w.x=o.x;w.z=o.z}}
 pick(j,dt,cars,E){const b=j.b;if(this.lost(j,E))return true
  if(j.st==='come'){if(this.arrive(j,dt)){if(!j.p){const o=this.folk.take(j.i);if(!o)return true;j.p=this.make(o.id,o.seed,o.k,o.x,o.y,o.z,o.yaw)}j.st='to';j.t=0}else if(j.t>26||b.turn){if(j.p)this.off(j);return true}return false}
  j.t+=dt
  if(j.st==='to'){const q=this.at(b,-1.32,1.62,this.w_||(this.w_={}));if(this.walk(j.p,q.x,q.z,dt,cars,.22)){j.st='open';j.t=0;j.p.seat=1}else if(j.t>18||j.p.stuck>2.5){this.off(j);return true}return false}
  if(j.st==='open'){const w=PI/2-b.psi+PI/2*1.0;j.p.yaw+=cl(wrap(w-j.p.yaw),-4*dt,4*dt);if(j.t>.25&&this.leaf(b,1,dt,j)){j.st='turn';j.t=0;j.f={x:j.p.x,y:j.p.y,z:j.p.z,yaw:j.p.yaw}}return false}
  if(j.st==='turn'){return this.board(j,dt)}
  if(j.st==='in'){const u=1-j.t/3.0;this.pose(j.p,b,Math.max(0,u));if(u<=0){j.st='shut';j.t=0}return false}
  if(j.st==='shut'){this.pose(j.p,b,0);if(this.leaf(b,0,dt,j)){j.st='wait';j.t=0;j.p.gone=true}return false}
  if(j.t>1.1){j.ok=1;return true}return false}
 /** one step sideways to where getting in begins, turning his back to the seat */
 board(j,dt){const p=j.p,b=j.b,f=j.f,u=ease(j.t/.85);this.pose(p,b,1);const X=p.x,Y=p.y,Zz=p.z,W=p.yaw;p.x=f.x+(X-f.x)*u;p.y=f.y+(Y-f.y)*u;p.z=f.z+(Zz-f.z)*u;p.yaw=f.yaw+wrap(W-f.yaw)*u;p.c=0;p.lean=0;p.lift=0;p.k=Math.sin(PI*Math.min(1,j.t/.85))*.55;p.u+=dt*3.2;if(u>=1){j.st='in';j.t=0;p.k=0}return false}
 /** he gives up and wanders off */
 off(j){const p=j.p,o=this.t.locateFull(p.x,p.z,{});p.way={x:p.x,z:p.z,s:o.s,dir:1,side:o.d>0?1:-1,n:0};p.seat=0;j.free=1}
 stop(j,dt,cars,E){const b=j.b;let p=j.p;if(this.lost(j,E))return true
  if(j.st==='come'){if(this.arrive(j,dt)){/* may he get there and back? */if(!this.route(b,j.w))return true;j.st='open';j.t=0}else if(j.t>16||b.turn)return true;return false}
  j.t+=dt
  if(j.st==='open'){/* not into somebody who drives by */if(!(b.door>0)&&(j.t<.6||!this.quiet(b,cars,3.6)))return j.t>40;if(!p){p=j.p=this.make(j.who,j.seed,1,b.x,b.y,b.z,0);p.seat=1;b.empty=1}this.pose(p,b,0);if(this.leaf(b,1,dt,j)){j.st='out';j.t=0}return false}
  if(j.st==='out'){const u=j.t/3.3;this.pose(p,b,Math.min(1,u));if(u>=1){j.st='shut';j.t=0;p.c=p.lean=0}return false}
  if(j.st==='shut'){if(j.t>.35&&this.leaf(b,0,dt,j)){j.r=(this.route(b,j.w)||[0]).reverse().slice(1).concat(j.w);p.seat=0;j.st='away';j.t=0}return false}
  /* somebody has run into his car: he turns round and goes to see to it */
  const hit=b.mode==='free'
  if(j.st==='away'){if(hit&&!j.hit){j.hit=1;j.st='look';j.t=0;return false}if(this.go(p,j.r,dt,cars,b)){j.st='shop';j.t=0;j.n=7+this.rnd()*7}else if(p.stuck>3||j.t>30){j.st='shop';j.t=0;j.n=2}return false}
  if(j.st==='shop'){p.k+=(0-p.k)*Math.min(1,dt*9);p.yaw+=cl(wrap(j.w.yaw-p.yaw),-4*dt,4*dt);if(hit&&!j.hit){j.hit=1;j.n=0}if(j.t>j.n){j.st='look';j.t=0}return false}
  if(j.st==='look'){/* where the car is now */p.k+=(0-p.k)*Math.min(1,dt*9);if(j.t<.5||hit&&!(b.rest>.8))return false;j.r=this.route(b,p);j.t=0;if(!j.r)return(j.tries=(j.tries||0)+1)>5&&this.leaveIt(j);j.st='back';return false}
  if(j.st==='back'){if(hit&&!j.hit){j.hit=1;j.st='look';j.t=0;return false}/* a look down the road before he steps out into it */if(j.r.length<3&&!j.ok_){p.k+=(0-p.k)*Math.min(1,dt*9);const w=PI/2-b.psi+PI;p.yaw+=cl(wrap(w-p.yaw),-4*dt,4*dt);if(!this.quiet(b,cars,5.5))return false;j.ok_=1}if(this.go(p,j.r,dt,cars,b)){j.st='in0';j.t=0;p.seat=1}else if(p.stuck>4||j.t>60){j.st='look';j.t=0;p.stuck=0;if((j.tries=(j.tries||0)+1)>3)return this.leaveIt(j)}return false}
  if(j.st==='in0'){p.k+=(0-p.k)*Math.min(1,dt*9);const w=PI/2-b.psi-PI/2*.55;p.yaw+=cl(wrap(w-p.yaw),-4*dt,4*dt);if(!(b.door>0)&&!this.quiet(b,cars,3.2)){/* they wait for one another: he goes back behind his car and lets them by */if(j.t>4){p.seat=0;j.ok_=0;j.st='back';j.t=0;const L=b.K.L/2;j.r=[this.at(b,-L-.55,-1.62),this.at(b,-L-.80,.2),this.at(b,-L-.75,-.2),this.at(b,-L-.55,-1.62),this.at(b,-.62,-1.52)]}return false}if(j.t>.3&&this.leaf(b,1,dt,j)){j.st='turn';j.t=0;j.f={x:p.x,y:p.y,z:p.z,yaw:p.yaw}}return false}
  if(j.st==='turn')return this.board(j,dt)
  if(j.st==='in'){const u=1-j.t/3.0;this.pose(p,b,Math.max(0,u));if(u<=0){j.st='pull';j.t=0}return false}
  if(j.st==='pull'){this.pose(p,b,0);if(this.leaf(b,0,dt,j)){j.st='key';j.t=0;p.gone=true;b.empty=0;this.ev.push({t:'door',k:'key',x:b.x,y:b.y+.6,z:b.z,v:1})}return false}
  if(j.t>1.5&&this.quiet(b,cars,3.4)||j.t>25){j.ok=1;return true}return false}
 /** the car stays where it is until nobody looks */
 leaveIt(j){if(!j.free)this.off(j);j.b.lost=1;j.keep=1;return true}
 go(p,r,dt,cars,b){const w=r[0];if(this.walk(p,w.x,w.z,dt,cars,r.length>1?.30:.18,b)){r.shift();return!r.length}return false}
 /** nobody comes along the lane beside this car within so many seconds */
 quiet(b,cars,sec){const c=Math.cos(b.psi),s=Math.sin(b.psi);for(const q of cars){if(q===b||q.parked)continue;const dx=q.x-b.x,dz=q.z-b.z,u=dx*c+dz*s,w=-dx*s+dz*c;if(w>1||w<-3.9||u>9)continue;const v=(q.vx||0)*c+(q.vz||0)*s;/* one who stands and waits is no danger, unless he stands where the door opens */if(Math.abs(v)<.35){if(u>-3&&u<3.4&&w>-2.7)return false;continue}if(u>-6||v>.6&&-u/v<sec)return false}return true}
}
