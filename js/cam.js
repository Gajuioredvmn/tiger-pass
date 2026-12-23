// Cameras: driving views, cinematic shots, replay direction
import {wrap} from './sim.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);};
const nz=(t,s)=>Math.sin(t*12.9+s*3.1)*.5+Math.sin(t*23.7+s*7.7)*.3+Math.sin(t*41.3+s*1.7)*.2;
export const EYE={tsubame:[-.40,1.088],kitsune:[-.38,1.062],okami:[-.38,1.138]};
/* how far the view swings with the tail, how fast, how loosely; how far the car moves across the picture; the driver's head */export const SW={y:.34,w:6.2,z:.40,x:.55,lw:5.4,lz:.52,r:.17,h:.56,hw:6.0};
export const FP={x:.20,y:.025,lp:-.055,f0:61,f1:14};
export class Cams{
 constructor(track){this.FP=FP;this.t=track;this.mode='chase';this.p={x:0,y:0,z:0};this.q={x:0,y:0,z:0};this.fov=58;this.roll=0;this.yaw=null;this.ph=null;this.xt=0;this.vy=0;this.dist=4.6;this.kick=0;this.shake=0;this.time=0;this.dof=[0,10];this.ylag=null;this.look=0;this.body=null;this.gx=0;this.gy=0;this.sw=0;this.sv=0;this.lx=0;this.lv=0;this.dk=0;this.lkv=0;this.ka=0;}
 reset(){this.yaw=null;this.ph=null;this.xt=0;this.vy=0;this.ylag=null;this.look=0;this.sw=this.sv=this.lx=this.lv=this.dk=this.lkv=this.ka=0;}
 /** the tail lets go: a jolt, and the lens is thrown along with the car */
 slide(k){this.dk=Math.max(this.dk,k);this.shake=Math.min(1.2,this.shake+.30*k);}
 hit(k){this.shake=Math.min(1.2,this.shake+k);}
 // keep the lens on the road side of walls and above the tarmac
 safe(p,hint,m=.30,min=.45){const o=this.t.locate(p.x,p.z,hint,this._o||(this._o={}));const R=o.d>0,ty=this.t.typeAt(o.s,R);let L=this.t.lim(o.s,R)-m;if(ty==='rail'||ty==='pipe')L+=p.y>this.t.pos(o.s,o.d,0,this._p||(this._p={})).y+1.05?.9:0;const d=cl(o.d,-this.t.lim(o.s,false)+(R?0:m-(ty==='rail'||ty==='pipe'?.9:0)),R?L:99);if(d!==o.d){const q=this.t.pos(o.s,d,0,{});p.x=q.x;p.z=q.z;o.d=d;}const y=this.t.pos(o.s,o.d,0,this._p||(this._p={})).y+min;if(p.y<y)p.y=y;return p;}
 /** normal driving views. c = sim car, cv = its model */
 drive(c,cv,dt,o={}){this.time+=dt;const T=this.t,sp=c.spd,m=this.mode;this.kick*=Math.exp(-dt*7);this.shake*=Math.exp(-dt*5);this.gx+=(c.ax-this.gx)*Math.min(1,dt*4);this.gy+=(c.ay-this.gy)*Math.min(1,dt*5);const ex=o.ex||0;const X=c.x+c.vx*ex,Z=c.z+c.vz*ex,psi=c.psi+c.r*ex;
  const vk=sm(2,9,sp);let ka=0;for(let i=1;i<=4;i++)ka+=T.at(T.k,c.s+sp*.22*i+3*i);ka/=4;this.dof=[0,10];
  if(m==='chase'||m==='far'){const far=m==='far';const by=c.beta*vk,tr=(c.rw??c.r)*vk;
   // a slide is felt through the picture. The lens hangs on a soft arm: when the tail goes the car turns first, then the whole view is swung round
   // into the bend, a little too far, and comes back. The car itself is carried out to the far side of the picture, and at the end it all swings home
   const nose=-by,sl=Math.sign(nose)*sm(.10,.45,Math.abs(nose));this.dk*=Math.exp(-dt*3.4);
   {const g=SW.y*nose,w=SW.w;if(Math.abs(g)>=Math.abs(this.sw)||g*this.sw<0){this.sv+=((g-this.sw)*w*w-2*SW.z*w*this.sv)*dt;this.sw=cl(this.sw+this.sv*dt,-.42,.42);}else{const o=this.sw;this.sw+=(g-this.sw)*Math.min(1,dt*(this.sv*g>0?3.2:13));this.sv=this.sv*g>0?this.sv*Math.max(0,1-dt*9):(this.sw-o)/Math.max(dt,1e-4);}{/* the view never stays swung out after the car has come straight: the nose may come back to the middle of the picture, not past it */const m=.52*Math.abs(nose)+.008;if(Math.abs(this.sw)>m){this.sw+=(Math.sign(this.sw)*m-this.sw)*Math.min(1,dt*32);if(this.sv*this.sw>0)this.sv=0;}}const a=SW.x*sl;{const bk=Math.abs(a)<Math.abs(this.lx)*.9;this.lv+=((a-this.lx)*SW.lw*SW.lw-2*(bk?1:SW.lz)*SW.lw*this.lv)*dt;}this.lx=cl(this.lx+this.lv*dt,-1.2,1.2);}
   this.ka+=(cl(ka*1.9,-.075,.075)*vk-this.ka)*Math.min(1,dt*3);const ty=psi+by+this.ka;if(this.yaw===null)this.yaw=ty;const e=wrap(ty-this.yaw);const w=9;this.vy+=(e*w*w-2*w*this.vy)*dt;// what the wheel turns is seen with a little delay, the nose first; what a barrier or the self-centring wheel turns, the lens goes along with at once
   const hv=psi+by;if(this.ph===null)this.ph=hv;const dh=wrap(hv-this.ph);this.ph=hv;this.xt=cl((this.xt||0)+dh-(tr-(c.alg||0)*vk)*dt,-.5,.5);const st=this.xt*Math.min(1,dt*15);this.xt-=st;this.yaw+=(this.vy+(tr-(c.alg||0)*vk)*.30)*dt+st;
   const D=(far?6.5:4.25)+cl(this.gx*.060,-.55,.70)+sp*.017+this.kick*.16+this.dk*.30;this.dist+=(D-this.dist)*Math.min(1,dt*6);const H=(far?2.10:1.40)-.12*sm(16,46,sp);const road=T.pos(c.s,c.d,0,this._r||(this._r={})).y;const yy=mix(road,c.y-c.zcg,.35);if(this.ylag===null)this.ylag=yy;const g=T.at(T.g,c.s);this.ylag+=c.fwd*g*dt;this.ylag+=(yy-this.ylag)*Math.min(1,dt*9);
   const cy=Math.cos(this.yaw+this.sw),sy=Math.sin(this.yaw+this.sw);const p=this.p,ox=-sy*this.lx,oz=cy*this.lx;p.x=X-cy*this.dist+ox;p.z=Z-sy*this.dist+oz;p.y=this.ylag+H-g*this.dist*.86;this.safe(p,c.s-this.dist,.28,.62);const A=.012*Math.pow(cl(sp/52,0,1.15),2.2)+this.shake*.05+(c.scr>.1?.018:0),ch=Math.abs(sl)*sm(8,20,sp)*.0085;p.x+=nz(this.time,1)*A;p.y+=nz(this.time,2)*A+Math.sin(this.time*83)*ch;p.z+=nz(this.time,3)*A;
   const la=6.2;this.q.x=X+cy*la+ox;this.q.z=Z+sy*la+oz;this.q.y=this.ylag+.92+g*la*.92;this.fov=(far?56:59)+24*Math.pow(cl(sp/50,0,1.08),1.15)+cl(this.gx*.42,-2.5,4.5)+this.kick*1.3+this.dk*5;this.roll=cl(this.gy*.0040+this.sw*SW.r,-.12,.12)+nz(this.time*.7,5)*A*.5;}
  else{const E=EYE[c.sp.id],b=cv.body,mw=b.matrixWorld;const hood=m==='hood';const bob=nz(this.time*.8,9)*.0016*Math.min(1,sp/25)+this.shake*.02*nz(this.time,4);const lx=hood?cv.geo.cab[0]+.16:E[0]+FP.x-cl(this.gx*.0052,-.045,.055)-this.kick*.012,ly=(hood?cv.geo.cab[1]+.235:E[1]+FP.y)+bob,lz=hood?0:-.36-cl(this.gy*.0050,-.055,.055);const e=mw.elements;const w=(x,y,z,k)=>({x:e[0]*x+e[4]*y+e[8]*z+e[12]*k,y:e[1]*x+e[5]*y+e[9]*z+e[13]*k,z:e[2]*x+e[6]*y+e[10]*z+e[14]*k});const p=w(lx,ly,lz,1);
   this.dk*=Math.exp(-dt*3.4);const want=cl(c.beta*SW.h+cl((c.rw??c.r)*(hood?.05:.10),-.16,.16)+cl(ka*2.2,-.08,.08),hood?-.5:-.58,hood?.5:.58)*vk+(o.lookBack?Math.PI:0);if(o.lookBack||Math.abs(this.look)>1.2){this.look+=(want-this.look)*Math.min(1,dt*7);this.lkv=0;}else{this.lkv+=((want-this.look)*SW.hw*SW.hw-2*.80*SW.hw*this.lkv)*dt;this.look+=this.lkv*dt;}const lp=hood?-.055:FP.lp-cl(this.gx*.0016,-.02,.012);const f=w(Math.cos(this.look),lp,Math.sin(this.look),0);Object.assign(this.p,p);this.q.x=p.x+f.x*10;this.q.y=p.y+f.y*10;this.q.z=p.z+f.z*10;this.fov=(hood?62:FP.f0)+(hood?20:FP.f1)*Math.pow(cl(sp/50,0,1.05),1.15)+cl(this.gx*.25,-1.5,2.5)+this.kick*.8+this.dk*4;this.roll=-c.rol*.55-cl(this.gy*.0022,-.03,.03)-cl(c.beta*.05,-.035,.035);if(!hood)this.dof=[0,6];}
  return this;}
 /** the driver turns his head: yaw to the right, pitch up */
 head(c,cv,yaw,pit,fov,dof){const E=EYE[c.sp.id],e=cv.body.matrixWorld.elements;const w=(x,y,z,k)=>({x:e[0]*x+e[4]*y+e[8]*z+e[12]*k,y:e[1]*x+e[5]*y+e[9]*z+e[13]*k,z:e[2]*x+e[6]*y+e[10]*z+e[14]*k});const n=nz(this.time*.22,3)*.004;const p=w(E[0]+.05*Math.max(0,-Math.sin(pit)),E[1]+n*.5-.03*Math.max(0,-Math.sin(pit)),-.36+.05*Math.sin(yaw),1),k=Math.cos(pit),f=w(Math.cos(yaw+n)*k,Math.sin(pit+n),Math.sin(yaw+n)*k,0);Object.assign(this.p,p);this.q.x=p.x+f.x*10;this.q.y=p.y+f.y*10;this.q.z=p.z+f.z*10;this.fov=fov;this.roll=Math.sin(yaw)*.02;this.dof=dof||[0,6];return this;}
 /** a shot is {t:seconds, f(u,time,ctx)->{p,q,fov,roll,dof}} */
 shot(S,time,C){const r=S.f(cl(time/S.t,0,1),time,C);Object.assign(this.p,r.p);Object.assign(this.q,r.q);this.fov=r.fov||40;this.roll=r.roll||0;this.dof=r.dof||[0,10];return this;}
}
// ---- shot vocabulary ------------------------------------------------------------------------------------------------
const hand=(p,t,k)=>{p.x+=nz(t*.12,1)*k;p.y+=nz(t*.11,2)*k;p.z+=nz(t*.13,3)*k;return p;};
export const local=(c,x,y,z)=>{const a=Math.cos(c.psi),s=Math.sin(c.psi);return{x:c.x+a*x-s*z,y:c.y-c.zcg+y+(c.pit||0)*x,z:c.z+s*x+a*z};};
export const lerp3=(a,b,t)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t)});
const ease=t=>t*t*(3-2*t);
/** fixed lens beside the road, panning and zooming with the car */
export function trackside(track,s,d,h){const p=track.pos(s,d,h,{});return{f:(u,t,C)=>{const c=C.a;const o=C.b;const tgt=local(c,0,.55,0);if(o&&Math.hypot(o.x-c.x,o.z-c.z)<16){const m=local(o,0,.55,0);tgt.x=mix(tgt.x,m.x,.4);tgt.y=mix(tgt.y,m.y,.4);tgt.z=mix(tgt.z,m.z,.4);}const dd=Math.hypot(tgt.x-p.x,tgt.z-p.z);const q=hand(tgt,t*6,.02+dd*.0009);return{p:{...p},q,fov:cl(2*Math.atan(3.9/Math.max(dd,2.6))*57.3,7,64),roll:nz(t*.3,4)*.012,dof:[.010*cl(dd/12,.4,1.2),dd]};}};}
export const SHOTS={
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
 clear(p,s0,s1){const T=this.t,c={};let ok=0;const n=9;for(let i=0;i<n;i++){const s=s0+(s1-s0)*(i+.5)/n;if(s<4||s>T.L-4){ok++;continue;}T.pos(s,0,.42,c);if(Math.hypot(c.x-p.x,c.z-p.z)<3||!this.world.blocked(p,c))ok++;}return ok/n;}
 next(C){const T=this.t,a=C.a;const k=this.rnd();const v=Math.max(a.spd,6);let S;const ahead=a.s+v*(2.2+this.rnd()*1.4);const kv=T.at(T.k,ahead);const hair=Math.abs(kv)>1/40;const near=C.b&&Math.abs(C.b.s-a.s)<14;
  let set=null;if((k<.56||hair)&&ahead<T.finish+40&&a.spd>7){// try a few spots and keep the one with the best sight line
   let bv=.80;const end=ahead+v*.55+5;for(let q=0;q<10&&bv<.985;q++){if(hair&&(q&1))continue;// hairpins: only from the outside, where the whole slide comes at you
    const right=(q&1)===(kv<0?0:1);const s2=ahead+(q>>1)*8;const ty=T.typeAt(s2,right);const edge=T.lim(s2,right);let d=edge-.30,h=.55+this.rnd()*.8;if(ty==='rail'||ty==='pipe'){d=edge+.55;h=1.15+this.rnd()*.8;}else if(ty==='bridge'){d=edge-.35;h=1.0;}else if(ty==='wall'||ty==='rock'||ty==='tunnel'||ty==='block')d=edge-.35;if(hair&&ty!=='wall'&&ty!=='rock')h=Math.max(h,1.75+this.rnd()*.9);d*=right?1:-1;
    for(const up of ty==='tunnel'?[0]:[0,1.1,2.4]){const p=T.pos(s2,d,h+up,{});const v2=this.clear(p,a.s+3,end)-(q>>1)*.03-up*.02;if(v2>bv){bv=v2;set=[s2,d,h+up];}if(v2>.9)break;}}}
  if(set){const ahead=set[0];S=trackside(T,set[0],set[1],set[2]);S.until=c=>c.s>ahead+v*.55+5;S.max=6.5;}
  else if(near&&k<.78){S=SHOTS.pair(this.rnd()<.5?1:-1);S.max=3.4;}
  else{const L=[SHOTS.wheel(1),SHOTS.wheel(-1),SHOTS.nose(),SHOTS.heli(this.rnd()<.5?1:-1),SHOTS.tail(),SHOTS.roof()];S=L[(this.rnd()*L.length)|0];S.max=2.6+this.rnd()*1.6;}
  S.t=S.max;this.sh=S;this.time=0;this.n++;return S;}
 step(C,dt,cam){let cut=false;if(!this.sh||this.time>this.sh.max||(this.sh.until&&this.sh.until(C.a))){this.next(C);cut=true;}this.time+=dt;cam.time+=dt;cam.shot(this.sh,this.time,C);if(!this.sh.until)cam.safe(cam.p,C.a.s,.35,.25);return cut;}
}
