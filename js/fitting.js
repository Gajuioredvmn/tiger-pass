// 試衣服的鏡頭：站到他面前，人在左邊，右邊留給衣桿；換鞋子就低下去看鞋子
// The lens while he tries something on: in front of him, he to the left of the picture, the rails to the right.
import * as T from '../lib/three.module.min.js'
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),cl=(v,a,b)=>v<a?a:v>b?b:v,V=(x,y,z)=>new T.Vector3(x,y,z)
/** what is being looked at: height of the middle (of his own height), how much of him is in the picture */
const SHOTS=[[.77,.62],[.29,.80],[.045,.52],[.505,1.17]]
export class Fitting{
 constructor(w){this.w=w;this.k=0;this.out=false;this.t=9;this.s=SHOTS[3].slice();this.at=3;const F=w.psi-w.yaw;let best=F+.4,m=-9
  // the way he faces, as long as nothing stands there: neither his car nor a wall
  for(let i=0;i<24;i++){const a=F+(i%2?1:-1)*((i+1)>>1)*.262,r=this.room(a);const v=r-1.05*Math.abs(wrap(a-F-.35));if(v>m){m=v;best=a}}
  this.a=this.to=best;this.d=2.4}
 /** how far one can step back from him in that direction */
 room(a){const w=this.w,p=w.world(w.pos.x,w.pos.z,{}),h=w.hull,c=Math.cos(a),s=Math.sin(a);for(let r=.6;r<3.5;r+=.2){const x=p.x+c*r,z=p.z+s*r,q=w.local(x,z);if(q.x>h.x0-.12&&q.x<h.x1+.12&&Math.abs(q.z)<h.w+.12||w.land.sd(x,z)<.16||Math.abs(w.high(x,z)-w.high(p.x,p.z))>.5)return r-.2}return 3.4}
 turn(v){this.to-=v;this.t=0}
 look(k){this.at=k<0?3:k;this.t=0}
 /** true once the picture belongs to the walk again */
 camera(cam,dt){const w=this.w,g=1-Math.exp(-5.2*dt);this.k=cl(this.k+dt*(this.out?-2.1:1.5),0,1);if(this.out&&!this.k)return true
  this.t+=dt;if(this.t>3.4)this.at=3;const S=SHOTS[this.at];for(const i of[0,1])this.s[i]+=(S[i]-this.s[i])*g*.8;this.a+=wrap(this.to-this.a)*g
  const u=this.k*this.k*(3-2*this.k),p=w.world(w.pos.x,w.pos.z,{}),y=w.ey??w.high(p.x,p.z),H=w.figure.actor.h.height||1.55,fov=33,full=H*this.s[1],c=Math.cos(this.a),s=Math.sin(this.a)
  const want=full/(2*Math.tan(fov*Math.PI/360)),D=Math.min(want,Math.max(1.15,this.room(this.a)));this.d+=(D-this.d)*g
  const F=2*Math.atan(full/(2*this.d))*180/Math.PI,wide=full*(w.view.cam?.aspect||2.1)*.235,m=y+H*this.s[0],e=V(p.x+c*this.d,m+.10+.35*(1-this.s[0])*(this.at===2?1.2:.3),p.z+s*this.d),q=V(p.x-s*-wide,m,p.z+c*-wide)
  cam.p=V(cam.p.x,cam.p.y,cam.p.z).lerp(e,u);cam.q=V(cam.q.x,cam.q.y,cam.q.z).lerp(q,u);cam.fov+=(F-cam.fov)*u;cam.roll=0;cam.dof=[.0016*u,this.d];return false}
}
