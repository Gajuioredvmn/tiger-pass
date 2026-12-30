// 市區一般操駕只看手指和車速。前車、紅燈和導航的建議速度
// 只供玩家主動選用的緩行模式判斷，不能扣住正常超車的油門。
// The hydraulic rack already limits slew. Never queue up a second
// delayed turn, or change the driver's steering ratio with traffic.
import{lightAt,stopAt}from'./traffic.js'
const cl=(v,a,b)=>v<a?a:v>b?b:v,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)},mix=(a,b,t)=>a+(b-a)*t,wrap=a=>{a=(a+Math.PI)%(2*Math.PI);return a<0?a+Math.PI:a-Math.PI}
/** foot 腳多急　wrist 直線上手多穩（越大越不敏感）　gap 跟車留幾秒　bend 進彎前留幾成 */
export const TOUCH={
 tsubame:{foot:1.00,wrist:.95,gap:.55,bend:.86},
 shihu:  {foot:1.12,wrist:.80,gap:.40,bend:.90},
 kitsune:{foot:.92, wrist:1.05,gap:.75,bend:.84},
 mikado: {foot:.98, wrist:1.00,gap:.65,bend:.85},
 rusa:   {foot:.92, wrist:1.05,gap:.70,bend:.82},
 okami:  {foot:.90, wrist:1.10,gap:.75,bend:.83},
}
/** how fast the speed may climb while the foot stays down: [m/s, m/s2] */
const CLIMB=[[0,4.3],[8,4.0],[12,2.9],[17,1.95],[22,1.35],[28,1.0],[36,.8],[50,.7]]
export const climb=v=>{let i=1;while(i<CLIMB.length-1&&v>CLIMB[i][0])i++;const a=CLIMB[i-1],b=CLIMB[i];return mix(a[1],b[1],cl((v-a[0])/(b[0]-a[0]),0,1))}
/** how fast he still rolls when he gets to a red light with the foot down, m/s */const RED=7.6,CAR={two:0}
export class StreetSense{
 constructor(id,mode='flow'){this.mode=mode;this.k=TOUCH[id]||TOUCH.tsubame;this.J={st:0,thr:0,brk:0,hb:0};this.va=0;this.thr=0;this.st=0;this.full=0;this.look=0;this.cap=99;this.near=0;this.turn=0;this.exit=0;this.was=0;this.red=this.skip=null}
 /** what lies ahead, thirty times a second: how fast that lets him go, and how much the road turns */
 see(p,R,tf){const t=R.t,v=p.spd,s=p.s,k=this.k;let cap=99,turn=0,near=0
  const along=t&&!p.offR&&Math.abs(wrap(p.psi-t.th_(s)))<.75
  if(along){const far=Math.min(70,10+v*2.8);for(let d=3;d<far;d+=4){const q=t.at(R.vSafe,s+d)*k.bend,w=Math.sqrt(q*q+2*2.4*Math.max(0,d-4));if(w<cap)cap=w;if(d<9+v*1.3)turn=Math.max(turn,Math.abs(t.at(t.k,s+d)))}}
  /* a red light: the foot comes up in good time, so that a touch of the brake is enough. It never stops for him; and who takes his foot off and puts it down again means it */
  this.red=null;if(tf&&tf.net&&t&&!p.offR){const S=s|0,j=t.pi?t.pi[S]:0,P=tf.net.P[j],h=Math.cos(p.psi-t.th_(s)),dir=h>0?1:-1;if(P&&Math.abs(h)>.8)for(const m of P.out){const l=m.light;if(!l||m.own&&(m.end?1:-1)!==dir)continue;const d=dir*((m.own?m.p:m.s)-s)-stopAt(m,dir,CAR)-p.sp.L/2;if(d<0||d>24+v*5.2)continue;const[c]=lightAt(tf.time,l.off,m.own);if(c===0||c===1&&d<v*v/6.4)continue;this.red=l;if(this.skip===l)continue;const w=Math.sqrt(RED*RED+1.75*d);if(w<cap)cap=w}if(!this.red)this.skip=null}
  if(tf){const c=Math.cos(p.psi),n=Math.sin(p.psi),bend=cl((p.r||0)/Math.max(v,4),-.08,.08),reach=14+v*2.8
   for(const b of tf.L){if(b.gone||Math.abs(b.y-p.y)>2.6)continue;const dx=b.x-p.x,dz=b.z-p.z,x=dx*c+dz*n;if(x<1||x>reach)continue;const z=-dx*n+dz*c-.5*bend*x*x,L=(b.K&&b.K.L||4.4)/2+p.sp.L/2,W=(b.K&&b.K.W||1.8)/2+p.sp.W/2
    const u=b.vx*c+b.vz*n,g=x-L;if(Math.abs(z)<W+1.1&&g<16)near=Math.max(near,1-sm(5,16,g));if(Math.abs(z)>W+.25||u<-3)continue;const q=Math.max(0,u),w=Math.sqrt(q*q+2*2.6*Math.max(0,g-2.2-k.gap*q));if(w<cap)cap=w}}
  this.cap=cap;this.near=near;this.turn=turn}
 /** I: what the player does; place: how much of a street this is (mood.js streetly); feet: false in a race, where only the wrist helps */
 step(dt,I,p,place,R,tf,feet=true){const J=this.J,k=this.k;J.steeringHeld=I.steeringHeld??!!I.touch?.on;J.brk=I.brk;J.hb=I.hb;if(!(place>0)){J.st=this.st=I.st;J.thr=this.thr=I.thr;this.va=p.spd;this.full=0;return J}
  // A light thumb correction on a fast straight has a little more
  // travel. The end stops and centre stay put. Lifting and reversing
  // are seen on this physics tick. Full manual travel stays linear.
  if(this.mode!=='ease'){
   const fine=this.mode==='direct'?0:place*.28*k.wrist*sm(5,24,p.spd)*(1-sm(.1,.45,p.kd||0))
   J.st=this.st=I.st*(1-fine*(1-I.st*I.st))
   J.thr=this.thr=I.thr
   return J
  }
  // Opt-in slow cruising. Never write the brake or turn the car.
  const v=p.spd,slide=sm(.12,.4,p.kd||0);if((this.look-=dt)<=0){this.look=1/30;this.see(p,R,tf)}
  // ---- the wrist
  const a=Math.abs(I.st),sg=I.st<0?-1:1;this.full=a>.86?this.full+dt:Math.max(0,this.full-dt*3)
  const need=Math.max(sm(.008,.040,this.turn),1-sm(6,11.5,v),sm(.10,.45,this.full),slide,.75*this.near),calm=place*(1-need)*(feet?1:.6)
  const want=sg*Math.pow(a,1+(k.wrist+.30*sm(18,32,v))*calm)*(1-.14*calm),out=want*this.st>=0&&Math.abs(want)>Math.abs(this.st),rate=out?mix(14,3.4,calm):16;this.st+=cl(want-this.st,-dt*rate,dt*rate);J.st=this.st
  // ---- the foot
  if(!feet){J.thr=this.thr=I.thr;return J}
  const on=I.thr>.04;if(!on){this.va=v;this.was=0;this.thr=0;J.thr=0;return J}
  if(!this.was){this.was=1;if(this.red&&v>5)this.skip=this.red;this.va=Math.max(v,1.5);this.thr=Math.min(I.thr,.16+.006*v)}
  this.exit=this.turn>.02?1:Math.max(0,this.exit-dt/1.6)
  const cap=this.cap;let r=climb(v)*k.foot*(1+2.4*(1-place))*(1+.30*this.exit*(this.turn<.012?1:0))*(1-.45*sm(.45,.95,Math.abs(this.st))*sm(8,14,v))*Math.min(1,I.thr/.9)
  if(cap<this.va)this.va=Math.max(cap,this.va-dt*7);else this.va=Math.min(this.va+r*dt,cap)
  // Do not bank an ever larger speed deficit behind a queue. Once
  // the obstacle is gone the car can start pulling again at once.
  if(cap>=v&&this.va<v)this.va=v
  this.va=Math.min(this.va,v+1.7);const to=cl((.10+.0042*v+(this.va-v)*.46)*1,0,I.thr);this.thr+=cl(to-this.thr,-dt*7,dt*2.6)
  /* sliding on purpose he needs all of it */const full=Math.max(this.thr,I.thr*slide*.8);J.thr=mix(I.thr,full,sm(0,.45,place));return J}
}
