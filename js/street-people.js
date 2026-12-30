import {contact} from './pedestrian-step.js'
import {laneHeight,streetElevation} from './street-floor.js'
import {roomFor,laneRoom,laneSteps} from './street-motion.js'
// Walkers on long paths normally live entirely on the GPU. Only mirror
// the few paths within walking distance, using stand()'s clock and phase.
// Keep an authored position (including avoidance of cars) and a short
// step aside separate. Otherwise a new frame feeds an offset into itself.
const tau=Math.PI*2
const smooth=t=>t<0?0:t>1?1:t*t*(3-2*t)

// Seconds spent at either end are separate from time spent walking.
// Keep the same stride length, foot phase and walking speed when a
// shopper stops at a counter. This also drives the CPU avoidance path.
export function routePhase(base,da,i,time,out){
 const j=i*8,q=i*16,one=2*base[j+4]/base[j+5]
 const a=da[q+5]*.1,b=da[q+6]*.1,period=2*one+a+b
 const u=time+base[j+6]*period,lap=Math.floor(u/period),t=u-lap*period
 const returning=t>=one+b
 const elapsed=returning?t-one-b:t
 if(out){
  out.lap=lap;out.returning=returning;out.travel=one;out.spent=elapsed
  out.pause=returning?a:b
 }
 if(elapsed>=one)return returning?0:.5
 return (returning?.5:0)+.5*elapsed/one
}

// Finish a patrol with two short steps, not a full-speed reversal.
// Integrating the step weight keeps the centre at the same speed as
// the planted sole. The ends are eased inwards, inside the safe lane.
export function lanePosition(a,count,phase,out){
 const f=phase-Math.floor(phase)
 const z=a*(1-4*Math.abs(f-.5)),r=2*a/Math.max(3,count)
 const remaining=a-Math.abs(z),heading=f<.5?1:-1
 if(remaining>=r){
  if(out){out.yaw=heading>0?0:Math.PI;out.k=1;out.turn=0}
  return z
 }
 const side=Math.sign(z),t=remaining/r
 if(out){
  const u=.5-.5*t*side*heading
  out.yaw=Math.PI*(.5+side*(smooth(u)-.5))
  out.k=smooth(t);out.turn=side*u
 }
 return side*(a-.5*r-r*t*t*t*(1-.5*t))
}

// Keep GPU paths, silhouettes, shadows and local collision on the
// same clock. fTurn encodes the direction and progress of the pivot.
export const streetPath=`
 float a=fW.x,v=fW.y,one=2.*a/v;
 vec2 wait_=floor(255.*fB.gb+.5)*.1;
 float period=2.*one+wait_.x+wait_.y,t_=mod(uTime+period*fW.z,period);
 bool back=t_>=one+wait_.y;
 float part=back?t_-one-wait_.y:t_;
 float f=part>=one?(back?0.:.5):((back?.5:0.)+.5*part/one);
 float z=a*(1.-4.*abs(f-.5)),r=2.*a/max(3.,floor(fB.r*255.+.5));
 float remaining=a-abs(z),heading=f<.5?1.:-1.;
 fU=f*4.*a/.68*PI;
 if(remaining>=r){
  fA_+=heading>0.?0.:PI;fK=1.;
 }else{
  float side=sign(z),t=remaining/r,u=.5-.5*t*side*heading;
  fA_+=PI*(.5+side*(smoothstep(0.,1.,u)-.5));
  fK=smoothstep(0.,1.,t);fTurn=side*u;
  z=side*(a-.5*r-r*t*t*t*(1.-.5*t));
 }
 o+=vec3(sin(fP.w),0.,cos(fP.w))*z;
 ${streetElevation}
`

export class StreetPeople{
 constructor(groups,base,pa,da,off,moved,U,shown,cast,actors){
  Object.assign(this,{groups,base,pa,da,off,moved,U,shown,cast,actors})
  this.x=Infinity;this.z=0
  this.cache=[];this.drawn=[]
  this.fitPaths()
 }
 // Moving figures have no conversation partner. Their corresponding
 // byte is the number of footsteps to the end of the pavement.
 fitPaths(){
  const {base:b,da,groups}=this
  for(const {a,m,kind} of groups){
   if(kind>=4)continue
   for(let i=a;i<a+m;i++){
    const j=i*8
    if(b[j+4]>.1){
     da[i*16+4]=laneSteps(this.actors[this.cast[i]].n,b[j+7],b[j+5],b[j+4])
     da[i*16+5]=da[i*16+6]=0
    }
   }
  }
  this.cache.length=0;this.x=Infinity
  this.U.uDat.value.needsUpdate=true
 }
 visit(x,y,z,take,keep,radius=5.5){
  if(!this.shown())return
  const {base:b,da,off,moved,cache}=this
  const time=this.U.uTime?.value||0
  if((x-this.x)**2+(z-this.z)**2>4||Math.abs(time-this.scan)>.68){
   this.x=x;this.z=z;this.scan=time;cache.length=0
   for(const {a,m,kind} of this.groups)for(let i=a;i<a+m;i++){
    const j=i*8,reach=b[j+4]+9
    if((b[j]-x)**2+(b[j+2]-z)**2>reach*reach&&!moved.has(i)&&!keep?.(i))continue
    // Seated people and people on a job stay by their table or stall.
    const job=da[i*16+3]>>3
    const fixed=kind>=4||job===1||job===2||job===8
    const name=this.actors?.[this.cast?.[i]]?.n,scale=b[j+7]
    const step=b[j+4]>.1?2*b[j+4]/da[i*16+4]:0
    const radius=kind>=4?(kind===6?.67:.59)*scale:step?scale*laneRoom(name):roomFor(name,scale)
    const counter=job===1&&(name==='fishwife'||name==='fishman')
    cache.push({i,step,radius,fixed,chair:kind===4||kind===5,counter})
   }
  }
  for(const p of cache){
   const i=p.i,j=i*8
   if(off[i]||Math.abs(b[j+1]-y)>1.37)continue
   const m=moved.get(i),a=b[j+4],v=b[j+5]
   let X=b[j]+(m?.x||0),Y=b[j+1],Z=b[j+2]+(m?.z||0),yaw=b[j+3],k=0,u=0,turn=0
   if(a>.1&&v>0){
    const f=routePhase(b,da,i,time)
    const d=lanePosition(a,da[i*16+4],f,p)
    X+=Math.sin(yaw)*d;Z+=Math.cos(yaw)*d
    Y+=laneHeight(this.laneY,i,d/a)
    yaw+=p.yaw;k=p.k;turn=p.turn
    u=f*4*a/p.step*Math.PI
   }
   if((X-x)**2+(Z-z)**2>radius*radius&&!keep?.(i))continue
   // A shopkeeper backing away from a vehicle is no longer fixed.
   take(i,X,Y,Z,yaw,k,u,p.radius,p.fixed&&!m,v*k,a<=.1,p.step,b[j+7],p.chair,turn,p.counter&&!m)
  }
 }
 // Put back *this frame's* traffic displacement, even if the last
 // sidestep ended with a vehicle driving between two pedestrians.
 restore(){
  const {base,pa,drawn,moved}=this
  if(!drawn.length)return
  for(const i of drawn){
   const j=i*8,m=moved.get(i)
   pa[j]=base[j]+(m?.x||0);pa[j+2]=base[j+2]+(m?.z||0)
   const u=(m?.h||0)/.34
   pa[j+1]=base[j+1]+1.36*u*(1-u)
   for(let p=j+3;p<=j+6;p++)pa[p]=base[p]
  }
  drawn.length=0
  this.U.uPos.value.needsUpdate=true
 }
 paint(p){
  const i=p.key,j=i*8,a=this.pa
  // 0 < amplitude <= .1 selects a CPU step instead of a whole
  // back-and-forth path. Use the same position for body and shadow.
  a[j]=p.x-(p.contactX||0);a[j+1]+=p.floorDelta||0;a[j+2]=p.z-(p.contactZ||0);a[j+3]=p.facing
  if(this.laneY&&this.base[j+4]>.1&&Number.isFinite(p.y))a[j+1]+=p.y-this.base[j+1]
  a[j+4]=contact(p)
  const feet=p.stationary&&p.stepping
  a[j+5]=feet?p.ankleL:p.motionCode
  // Keep the turning step during a hand-off from the instance path.
  a[j+6]=feet?p.ankleR:p.phase%tau+8*Math.round(1024*p.turn)
  this.drawn.push(i)
  this.U.uPos.value.needsUpdate=true
 }
}
