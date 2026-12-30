// 倒車。停住以後繼續踩著煞車就往後退，踩油門先煞住再往前。方向跟真的車一樣：往左打，車尾往左走
// Reverse: a plain bicycle on two wheels, slow enough that nothing slides.
import {OUT} from './arc.js'
import {frontAngle} from './steering.js'
const cl=(v,a,b)=>v<a?a:v>b?b:v
/** 踩住多久才退、最快退多快（公尺／秒）、起步多用力、油門煞多用力、放開以後自己慢下來多少 */
export const BACK={wait:.34,top:7.4,go:3.3,stop:7.5,roll:1.5}
/** true while the car goes backwards. Only for whoever drives with his own hands */
export function backs(C,dt,I){
 if(C.rev)return true
 if(C.asst.lim>0&&!I.hold&&!I.launchHold&&(I.own??I.brk)>.35&&I.thr<.08&&C.spd<.8&&C.air<=0)C.rvT=(C.rvT||0)+dt;else C.rvT=0
 if(C.rvT>BACK.wait){C.rev=1;C.rvT=0;C.kd=C.bT=C.bV=C.yk=0;C.gear=1;C.shT=0;C.hs=null;C.ev.push({t:'back',on:1})}
 return !!C.rev
}
export function backing(C,dt,J,u,v,gx,gz){
 const I=J.own===undefined?J:{...J,brk:J.own}
 const p=C.sp,W=C.w,c=Math.cos(C.psi),n=Math.sin(C.psi),slope=gx*c+gz*n;let a
 if(I.thr>.08)a=BACK.stop*I.thr;else if(I.brk>.1)a=-BACK.go*I.brk*cl(1+u/BACK.top,0,1);else a=u<0?BACK.roll:0
 if(I.hb>.3&&u<0)a+=6
 let u1=u+(a+slope*(I.brk>.1&&I.thr<.08?.35:1))*dt;if(a>0&&u<0&&u1>0)u1=0;u1=Math.max(u1,-BACK.top)
 if(I.thr>.08&&u1>-.25||I.brk<.1&&I.thr<.08&&u1>-.12&&Math.abs(slope)<.4){C.rev=0;C.ev.push({t:'back',on:0});u1=Math.max(u1,0)}
 const v1=v*Math.max(0,1-dt*9);C.r+=(u1*Math.tan(frontAngle(C))/p.wb-C.r)*Math.min(1,dt*11);C.vx=u1*c-v1*n;C.vz=u1*n+v1*c
 for(const w of W){w.om=u1/p.Rw;w.spin+=w.om*dt}
 const e=p.eng,T=(e.idle+(e.red*.44-e.idle)*Math.min(1,Math.abs(u1)/BACK.top)+500*(I.thr<.08?I.brk:0))*Math.PI/30;C.we+=(T-C.we)*Math.min(1,dt*7);C.rpm=C.we*30/Math.PI;C.load=.2
 C.rw=C.r;C.rf=C.r;C.fd=0;C.ws=0;C.ax+=((u1-u)/dt-C.ax)*Math.min(1,dt*14);C.ay+=(C.r*u1-C.ay)*Math.min(1,dt*14);OUT.fx=p.m*(u1-u)/dt;OUT.fy=0;OUT.Tb[0]=OUT.Tb[1]=OUT.Tb[2]=OUT.Tb[3]=0
 return OUT
}
