// Foot placement uses the same local frame as the walk cycle. No extra
// animation clock: releasing the stick, turning and changing gait can
// retarget the next landing while a loaded foot stays planted.
import {MathUtils} from '../lib/three.module.min.js'
const {smoothstep,lerp,clamp}=MathUtils
const {min,max,abs,cos,sin,hypot}=Math

// A boot can reach past a hip that has already stopped. Test the
// landing and the sweep against the local distance map. A point deep
// inside a solid has no gradient, so approach it from the clear side.
export function keepShoe(w,at,free){
 const field=w.land.S
 const p=w.world(at.x,at.z,w.shoeMark??={}),n=w.shoeNormal??={}
 const room=.216
 const d=field.sd(p.x,p.z)
 if(d>=room+.02)return
 let x=p.x,z=p.z,dist=d
 if(d<.04){
  const o=w.world(w.pos.x,w.pos.z,w.hipMark??={})
  let a=0,b=1
  for(let i=0;i<5;i++){
   const t=(a+b)/2
   if(field.sd(lerp(o.x,x,t),lerp(o.z,z,t))>=room)a=t
   else b=t
  }
  x=lerp(o.x,x,a);z=lerp(o.z,z,a)
  dist=field.sd(x,z)
 }
 if(!field.out(x,z,n))return
 const k=room-dist
 const correct=k>.02||d<.04?k:(k+.02)**2/.08
 const dx=x+n.x*correct-p.x,dz=z+n.z*correct-p.z
 const c=cos(w.psi),s=sin(w.psi),weight=smoothstep(free,.01,.145)
 at.x+=(c*dx+s*dz)*weight
 at.z+=(c*dz-s*dx)*weight
}

// Keep the weight transfer broader than the toe's path. A ridge
// under one foot shouldn't push the whole body straight up with it.
export function terraceLevel(w,x,z){
 const y=w.floor(x,z)
 const dx=.24*cos(w.yaw),dz=-.24*sin(w.yaw)
 const a=w.floor(x-dx,z-dz),b=w.floor(x+dx,z+dz)
 const c=w.floor(x-2*dx,z-2*dz),d=w.floor(x+2*dx,z+2*dz)
 const m=(a*4+b*4+c+d+y*6)/16
 const low=(min(a,b)+min(c,d))*.5
 const due=max(0,m-low-.029)
 return m-.53*due*smoothstep(w.stride,.014,.55)
}
function raw(w,x,z){
 return w.floor(x,z,true)
}
// Prefer a clean landing on one side of a lip to balancing the very
// tip of the shoe on it. Move the still-airborne target, never the
// planted foot or the character's speed. Sloping pavement is left alone.
export function placeHeel(w,at,shoe){
 const c=cos(w.yaw),s=-sin(w.yaw),f=shoe.footprint
 const test=d=>raw(w,at.x+d*c,at.z+d*s)
 for(let sign=-1;sign<=1;sign+=2){
  const edge=sign<0?f.heel-.014:f.toe+.025
  let lo=-.086,hi=.04
  const before=test(edge+lo*sign),after=test(edge+hi*sign)
  if(after-before<.058)continue
  for(let j=0;j<5;j++){
   const u=(lo+hi)*.5
   if(test(edge+u*sign)>(before+after)*.5)hi=u
   else lo=u
  }
  const shift=sign*max(0,.035-lo)*smoothstep(lo,-.086,-.04)
  at.x-=shift*c;at.z-=shift*s
  break
 }
}
function sole(w,x,z,c,s,shoe){
 const heel=shoe.heel-.014,toe=shoe.toe+.025
 const a=lerp(heel,toe,1/3),b=lerp(heel,toe,2/3)
 return max(raw(w,x+c*heel,z+s*heel),raw(w,x+c*toe,z+s*toe),
            raw(w,x+a*c,z+a*s),raw(w,x+b*c,z+b*s))
}

// The heel target is still moving during the early part of a step.
// Look a little beyond it to start lifting the knee before the toe
// reaches a step. Re-evaluate the final contact as the foot unfolds.
function plan(w,a,shoe){
 const dx=a.to.x-a.at.x,dz=a.to.z-a.at.z
 const n=clamp(Math.ceil(hypot(dx,dz)/.081),4,36)
 const c=cos(a.heading),s=-sin(a.heading)
 const start=sole(w,a.at.x,a.at.z,cos(a.from),-sin(a.from),shoe)
 let peak=start,first=0,last=0,rise=0,prev=start
 for(let i=1;i<=n;i++){
  const t=i/n,x=a.at.x+t*dx,z=a.at.z+t*dz
  const h=sole(w,x,z,c,s,shoe)
  rise=max(rise,abs(h-prev))
  if(h>peak+.006){first=t;peak=h}
  if(h>=peak-.014)last=t
  prev=h
 }
 const end=prev
 for(let i=1;i<=2;i++){
  const reach=shoe.toe+i*.078
  const horizon=1-smoothstep(a.u,.25,.7)
  const h=lerp(end,raw(w,a.to.x+c*reach,a.to.z+s*reach),horizon)
  if(h>peak){first=last=1;peak=h}
  rise=max(rise,abs(h-prev));prev=h
 }
 return {x:a.to.x,z:a.to.z,start,end,peak,first,last,edge:smoothstep(rise,.015,.041)}
}
export function predictStep(w,a,dt){
 const shoe=w.steps[a.i].footprint
 let p=a.sill
 const phase=a.u>.68?2:a.u>.32?1:0
 if(!p||hypot(a.to.x-p.x,a.to.z-p.z)>(p.edge?.025:.068)||phase!==p.check){
  p=a.sill=plan(w,a,shoe)
  p.check=phase
 }
 // Don't cancel a lift in mid-air if a late steering change places
 // the heel back on the near side of the threshold.
 const high=1-Math.exp(-dt*17)
 const mix=(old,v)=>old==null?v:lerp(old,v,high)
 a.first=mix(a.first,p.first)
 a.last=mix(a.last,p.last)
 a.crest=mix(a.crest,p.peak)
 a.early??=p.edge*(1-smoothstep(p.first,.10,.37))*smoothstep(p.peak-p.start,.024,.088)
 const drop=p.peak-p.end
 const low=1-Math.exp(-dt*24)
 a.sillWeight=lerp(a.sillWeight||0,p.edge,low)
 const ridge=smoothstep(drop,.054,.124)*smoothstep(p.last,.43,.91)
 a.sillDrop=lerp(a.sillDrop||0,p.edge*max(ridge,smoothstep(drop,.12,.27)*smoothstep(p.start-p.end,.01,.135)),low)
}
export function stepLevel(w,i,foot,heading,base){
 const gait=w.steps[i],height=contact(w,i,foot,heading,base)
 // A narrow sill can leave the heel later than the toe. Release the
 // last few centimetres through the ankle instead of losing an entire
 // riser in one frame. Never filter an upward contact through the floor.
 const dt=w.age-gait.supportTime
 let y=height
 if(dt>=0&&dt<.09){
  const d=gait.supportY-height,speed=1.39+.49*w.run
  if(d>speed*dt)y=gait.supportY-speed*dt
 }
 gait.supportY=y;gait.supportTime=w.age
 return y
}
function contact(w,i,foot,heading,base){
 const a=w.swing?.i===i?w.swing:w.landing?.i===i?w.landing:null
 const c=cos(heading),s=-sin(heading),gait=w.steps[i],shoe=gait.footprint
 // The ball of the foot tucks under the ankle on the upswing.
 // Sampling a horizontal shoe there would lift the ankle sharply
 // while its real toe is still a hand's breadth from the step.
 const roll=gait.roll-.48*(gait.push||0),ahead=cos(roll),lift=sin(roll)
 const soleY=shoe(roll)+gait.rest.y*(1-ahead)
 let level=-Infinity,low=Infinity,high=-Infinity
 for(let j=-1;j<=4;j++){
  const x=lerp(shoe.heel,shoe.toe,clamp(j/3,0,1)),at=ahead*x+gait.rest.y*lift+(j<0?-.014:j>3?.025:0)
  const y=raw(w,foot.x+c*at,foot.z+s*at)
  low=min(low,y)
  high=max(high,y)
  level=max(level,y-x*lift-soleY)
 }
 // The shoe has a rounded edge; allow for its outer corner on
 // an oblique step. This term vanishes on a normal road camber.
 // At heel strike the rectangular probe can project below the
 // rounded shoe. It must never invent a new ledge on flat ground.
 level=min(high,level)
 level+=.007*smoothstep(level-low,.006,.036)
 const pivot=shoe.travel(roll)
 const seat=sole(w,foot.x-c*pivot,foot.z-s*pivot,c,s,shoe)
 const t=a?max(0,(a.u-a.off)/(1-a.off)):0
 const fixed=1-smoothstep(t,0,.22)+smoothstep(t,.815,1)
 level=max(level,lerp(level,seat,fixed))
 const rough=smoothstep(abs(level-base),.002,.012)
 const support=lerp(base,level,rough)
 if(!a?.sill)return support
 const p=a.sill
 const early=a.early
 if(a.u<=a.off&&!early)return support
 const u=lerp(t,a.u,early)
 if(!p.edge&&a.arc===undefined)return support
 const end=sole(w,a.to.x,a.to.z,cos(a.heading),-sin(a.heading),shoe)
 p.end=end
 // Leaving a high heel behind on a drop must not raise the foot
 // to that old height again once it has rolled off the edge.
 const start=a.departure??=support
 const up=smoothstep(u,0,.208+.319*a.first-.084*early)
 const down=smoothstep(t,.33+.30*a.last-.071*a.sillDrop,1)
 const top=lerp(start,a.crest+.045,smoothstep(a.first,0,.052))
 const arc=lerp(lerp(start,top,up),end,down)
 const dt=w.age-(a.sampleTime??w.age)
 a.sampleTime=w.age
 const lead=1-Math.exp(-dt*(26+34*early))*(1-smoothstep(t,.52,.88))
 const baseArc=lerp(base,arc,a.sillWeight)
 if(dt>0||a.arc===undefined)a.arc=dt>0?lerp(a.arc,baseArc,lead):baseArc
 const follow=smoothstep(u,0,.238-.144*early)*(1-smoothstep(t,.83,1))
 return support+max(0,a.arc-support)*follow
}
