// 腳跟著手指走：煞車、油門踩多深腳就踩多深，換檔踩離合器，降檔補一腳油
// What the two feet of a driver do, from what the car is really being asked to do: nothing here plays by itself. No picture in this file, so it can be tested.
const cl=(v,a,b)=>v<a?a:v>b?b:v,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)},mix=(a,b,t)=>a+(b-a)*t,rad=Math.PI/180
/** rf: right foot 0 on the brake, 1 on the throttle; brk, gas, clu: how far the pedals are down; lf: left foot 0 on its rest, 1 on the clutch; roll: the edge of the braking foot over the throttle (heel and toe) */
export const still=()=>({rf:1,brk:0,gas:0,lf:0,clu:0,roll:0,side:1,grip:0,blip:0,sh:0,v:{}})
function to(f,k,goal,w,dt){const v=f.v[k]||0,x=f[k]-goal,q=v+w*x,e=Math.exp(-w*dt);f[k]=goal+(x+q*dt)*e;f.v[k]=(v-w*q*dt)*e;if(Math.abs(f[k]-goal)<1e-4&&Math.abs(f.v[k])<1e-3){f[k]=goal;f.v[k]=0}}
/** f: his own feet, or a second pair for a picture beside the road: that one starts where the pedals are now */
export const like=c=>{const b=c.brk||0,t=c.thr||0,k=b>.03&&(b>=t||b>.25);return{...still(),side:k?0:1,rf:k?0:1,brk:k?b:0,gas:k?0:t,car:c.resetId}}
export function footwork(c,dt,f=c.feet||(c.feet=still())){
 if(f.car!==c.resetId){f.car=c.resetId;Object.assign(f,{side:1,grip:0,blip:0,sh:0})}
 if(!(dt>0))return f
 for(let left=Math.min(dt,.25);left>1e-6;left-=.02)step(f,c,Math.min(left,.02));return f}
function step(f,c,dt){
 const b=c.brk||0,t=c.thr||0,V=c.spd||0,sh=c.shT>0?1:0,down=(c.shDir||0)<0||c.shTo>0&&c.shTo<c.gear||c.shDir===undefined&&b>.1/* a recorded car does not say which way */
 // one right foot for two pedals: whichever is asked for more; it stays where it was when neither is
 if(b>.03&&(b>=t||b>.25))f.side=0;else if(t>.03)f.side=1
 to(f,'rf',f.side,42,dt)
 // a gear: clutch in at once, out without a jerk. A real leg needs longer than the gearbox of this car
 if(sh&&!f.sh||c.hs){f.grip=Math.max(f.grip,.13);if(down&&!f.sh||c.hs&&!f.hs)f.blip=.15}
 f.sh=sh;f.hs=!!c.hs;f.grip-=dt;f.blip-=dt
 // standing, and until the car rolls by itself, the clutch is in
 const wait=1-sm(.5,3.4,Math.abs(V)),press=Math.max(wait,f.grip>0?1:0)
 to(f,'lf',press>.02||f.clu>.05?1:0,press>.02?46:13,dt)
 to(f,'clu',press*sm(.35,.85,f.lf),press>f.clu?52:17,dt)
 const on=sm(.55,.93,f.rf),off=sm(.55,.93,1-f.rf),kick=f.blip>0?1:0
 to(f,'roll',kick*off*sm(.05,.25,b),40,dt)
 const B=b*off,G=Math.max(t*on,kick*on*.62,f.roll*.95)
 to(f,'brk',B,B<f.brk?72:46,dt)
 to(f,'gas',G,G<f.gas?80:46,dt)
}
// ---- where that puts the shoes and the pedals ------------------------------------------------------------------------------------------------
// Pedal box: x to the right, y up from the mat, z back towards the seat, metres. Pivots of the three pedals: height and depth
export const BOX={PV:[0,.42,-.235],C:[.070,.066,-.262,.085,-38,-.128,.0086],B:[.074,.066,-.258,.083,-38,.035,.0086],T:[.052,.128,-.292,.073,-44,.128,.0086],mat:.0126}
export const FEET={b0:48.5,b1:38,br:-2,by:-6,ry:13,rz:22,bx:.046,rx:.030,bz:-.004,t0:41,t1:31,tz:-.010,cx:-.142,lx:-.325,cz:-.008,c0:48.5,c1:35.5}
/** rotation Y X Z then place, as 12 numbers (column by column) */
function put(m,x,y,z,rx,ry,rz){const a=Math.cos(rx*rad),b=Math.sin(rx*rad),c=Math.cos(ry*rad),d=Math.sin(ry*rad),e=Math.cos(rz*rad),f=Math.sin(rz*rad);
 m[0]=c*e+d*b*f;m[1]=a*f;m[2]=-d*e+c*b*f;m[3]=-c*f+d*b*e;m[4]=a*e;m[5]=d*f+c*b*e;m[6]=d*a;m[7]=-b;m[8]=c*a;m[9]=x;m[10]=y;m[11]=z;return m}
/** the lowest point of the sole rests on the mat */
function settle(m,sole,lift){let mn=9;for(let i=0;i<sole.length;i+=3)mn=Math.min(mn,m[1]*sole[i]+m[4]*sole[i+1]+m[7]*sole[i+2]);m[10]=BOX.mat-mn+lift}
const Q=new Float64Array(6000)
/** how far a shoe pushes a pedal down (degrees): exactly until nothing of the sole is inside the pad */
function push(m,sole,k){const[w,h,py,pz,tilt,ex,top]=BOX[k],PV=BOX.PV,ct=Math.cos(tilt*rad),st=Math.sin(tilt*rad);let n=0
 for(let i=0;i<sole.length;i+=3){const a=sole[i],b=sole[i+1],c=sole[i+2],x=m[0]*a+m[3]*b+m[6]*c+m[9]-ex;if(Math.abs(x)>w/2+.004)continue;Q[n++]=m[1]*a+m[4]*b+m[7]*c+m[10]-PV[1];Q[n++]=m[2]*a+m[5]*b+m[8]*c+m[11]-PV[2]}
 const gap=f=>{const c=Math.cos(f*rad),s=Math.sin(f*rad);let mn=9;for(let i=0;i<n;i+=2){const y=Q[i]*c+Q[i+1]*s-py,z=-Q[i]*s+Q[i+1]*c-pz,uy=y*ct+z*st,uz=-y*st+z*ct;if(Math.abs(uy)<h/2+.004&&uz>-.05)mn=Math.min(mn,uz-top)}return mn}
 if(gap(0)>=0)return 0;let a=0,b=34;for(let i=0;i<13;i++){const q=(a+b)/2;if(gap(q)>=0)b=q;else a=q}return b}
/** from the middle of the shoe to its right edge, as it stands on the brake, toes a little out */
const wide=(s,k=1)=>{let w=0;for(let i=0;i<s.length;i+=3)if(s[i+2]<-.11)w=Math.max(w,k*(s[i]-s[i+2]*(k>0?.078:.037)));return w}
/** f: footwork. soles: [left, right], points in the shoe (x right, y up, z back from the heel); long: how long each shoe is.
 -> L, R: the shoes (12 numbers each), ped: clutch, brake, throttle in degrees */
export function stand(f,soles,long,o={}){const C=FEET,L=o.L||(o.L=[]),R=o.R||(o.R=[]),l=f.lf,g=f.rf,q=f.roll,arc=Math.sin(Math.PI*g),al=Math.sin(Math.PI*l),near=[.70*(.292-long[0]),.70*(.292-long[1])],// a shorter shoe stands closer, so that its ball meets the pad
  bx=Math.min(C.bx,BOX.T[5]-BOX.T[0]/2-.007-(o.wide??=wide(soles[1]))),tx=Math.max(.126,BOX.B[5]+BOX.B[0]/2+.006+(o.left??=wide(soles[1],-1)))// and a broad one further left, so that braking is not accelerating
 put(R,mix(mix(bx,C.bx+C.rx,q),tx,g),0,mix(C.bz,C.tz,g)-near[1]+.012*arc,mix(C.b0-(C.b0-C.b1)*f.brk+C.br*q,C.t0-(C.t0-C.t1)*f.gas,g)+9*arc,mix(C.by+C.ry*q,-3,g),-C.rz*q*(1-g));settle(R,soles[1],.010*arc)
 put(L,mix(C.lx,C.cx,l),0,mix(-.020,C.cz,l)-near[0]+.012*al,mix(50,C.c0-(C.c0-C.c1)*f.clu,l)+7*al,mix(13,5,l),0);settle(L,soles[0],.012*al+(l<.02?.012:0))
 o.ped=[push(L,soles[0],'C'),push(R,soles[1],'B'),push(R,soles[1],'T')];return o}
