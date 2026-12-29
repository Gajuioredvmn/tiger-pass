// Mountain driving. Elevation is measured from 9 (left) or 3 (right)
// towards 12. While closed, a palm advances by precisely the arc of
// leather passing under it. Only a free hand uses an animation clock.
import {streetly} from './mood.js'

const pi=Math.PI
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const mix=(a,b,t)=>a+(b-a)*t
const ease=x=>{const t=clamp(x,0,1);return t*t*(3-2*t)}
const key=side=>side<0?'left':'right'
const hand=(side,height,angle)=>({side,phi:height-side*angle,feed:0,lift:0,release:0})
function project(h,r,upper){
 const a=h.angle=h.side<0?pi-h.phi:h.phi
 const l=h.lift
 h.over=h.side===upper
 const radius=r+(h.over?.026-.010*l:.012)*l
 h.x=radius*Math.cos(a)
 h.y=radius*Math.sin(a)-(h.over?0:.214)*l
 h.z=(h.over?.143:.147)*l
}
const crossArc=pi+1.098
const pushEnd=2.61
const maxHeight=3.015
const minHeight=-.93
function lift(q,h,up){
 const other=q[key(-h.side)]
 q.next=null
 q.moving=h
 q.over=up?h.side:-h.side
 q.start=h.phi
 q.guide=other.phi
 q.clock=q.u=q.v=0
 q.brake=q.cross=false
}
function guide(h,phi,dt){
 const change=phi-h.phi
 if(Math.abs(change)<1e-9)return
 h.feed=Math.max(h.feed,ease(Math.abs(change)/(dt*.75)))
 h.phi=phi
}
// Cross through the air. The guide is on a marker, so it measures
// the actual arc passed under the raised hand. Complete the movement
// even if the driver pauses part way; never leave a hand in the air.
function move(q,h,other,dt,loose,d){
 const upper=h.side===q.over
 const high=other.phi
 const gap=pi-high
 const travel=upper?high-q.guide:q.guide-high
 const room=upper?pushEnd-q.guide:q.guide+.77
 const passed=clamp(travel/Math.max(1.03,room),0,1)
 const v=-d*other.side/dt
 q.clock+=dt/(upper?.224:.305)
 const p=clamp(Math.max(q.clock,passed),0,1)
 // Do not make a heroic crossover on a small correction. The
 // releasing hand can still settle on its own side of the wheel.
 if(upper&&q.u<.46){
  const lead=high+clamp(v*.135,-.50,1.95)
  q.cross=!loose&&lead>(q.cross?1.63:1.95)
 }
 const through=q.cross
 const landing=through?clamp(crossArc-high,1.22,2.79):Math.max(minHeight,Math.min(upper?.035:.22,gap-1.10))
 const from=clamp(q.start+(upper?-1:1)*clamp(travel,-.3,.38),minHeight,maxHeight)
 const aim=mix(from,landing,ease(p))
 const cap=upper?18.85:14.4
 // While the palm is in flight, pausing a turn or making a
 // correction can change which side to reach for. Bleed the
 // airborne hand's velocity through zero before reversing it.
 const required=clamp((aim-h.phi)/dt,-cap,cap)
 const change=dt*(upper?346:236)
 if(q.v*required<0&&q.u<.48)q.brake=true
 q.v=q.brake?clamp(required,q.v-change,q.v+change):required
 if(q.v===required||q.u>.91)q.brake=false
 const angle=h.phi=clamp(h.phi+q.v*dt,minHeight,maxHeight)
 const end=Math.max(.51,1-Math.max(.41*Math.abs(angle-landing),.63*(.93-Math.abs(gap-angle))))
 const u=q.u=clamp(Math.min(p,end),q.u-dt*3.6,q.u+dt*(upper?7.9:4.45))
 h.lift=ease(u/(upper?.334:.34))*ease((1-u)/.355)
 h.release=ease(u/.26)*ease((1-u)/.26)
 q.stage=(upper?0:1)+u
 if(u<.999999)return
 q.moving=null
 q.landed=true
 h.release=h.lift=0
 q.cool=.060
 q.lastStroke=q.last
 if(through){
  // Hold through the display boundary. A 20 Hz frame can contain
  // both the landing and part of the other wrist departure otherwise.
  q.next=other
  q.wait=.042
  q.stage=1
 }else q.stage=0
}
function advance(q,angle,dt,loose,busy,home,style){
 const delta=angle-q.last
 const speed=delta/dt
 if(loose)q.recover=.33
 else q.recover=Math.max(0,(q.recover||0)-dt)
 const dir=Math.sign(delta)||Math.sign(angle)||1
 q.last=angle
 q.cool=Math.max(0,q.cool-dt)
 const outside=q[key(-dir)],inside=q[key(dir)]
 if(!q.moving){
  if(q.next){
   q.wait-=dt
   // Even if one low-rate picture contains several substeps, show
   // the catch before peeling the support hand off the leather.
   const atLimit=q.next.phi>3.056&&q.next.side*speed<0||q.next.phi<1.53&&q.next.side*speed>0
   if(atLimit||!q.landed&&(q.wait<=0||Math.abs(speed)>3.5||loose)){
    lift(q,q.next,false)
   }
  }else if(!q.landed&&!loose&&!busy&&(!q.recover||Math.abs(angle)>1.21)){
   // A hard flick needs clearance sooner than the same angle on
   // a long sweeping road. The hand on the outside is the support.
   const rate=Math.abs(speed)
   const trigger=clamp(1.78-.107*rate,.51,1.78)
   if((!q.cool||outside.phi>1.95)&&outside.phi>trigger&&inside.phi<.58&&rate>.25&&
      (Math.abs(angle)>.25||outside.phi>1.9)){
    lift(q,inside,true)
   }else if(!home&&!q.cool&&Math.abs(angle-q.lastStroke)>.33&&rate<.25&&Math.max(q.left.phi,q.right.phi)>2.06){
    const high=q.left.phi>q.right.phi?q.left:q.right
    lift(q,q[key(-high.side)],true)
   }
  }
 }
 const m=q.moving
 const between=q.next||m&&(q.cross&&q.u>.42||q.over!==m.side&&q.u<.28)
 for(const h of q.hands){
  if(h===m)continue
  const old=h.phi
  h.phi-=h.side*delta
  // Both hands can guide the rim freely in an actual slide. If there
  // is still an arm crossing, finish the pass before changing sides.
  const slide=loose&&!between
  const target=slide?old+clamp(((h.side===q.over?.08:.14)-old)*(1-Math.exp(-15*dt)),-6*dt,6*dt):h.phi
  const protect=m&&q.cross&&q.u>.465
  const limit=protect?Math.min(old,1.42):minHeight
  guide(h,clamp(target,limit,q.next===h?3.07:maxHeight),dt)
 }
 if(m){
  const h=q[key(-m.side)]
  if(q.cross&&h.phi<1.42&&q.u>.48&&Math.abs(speed)<.01)
   guide(h,Math.min(1.42,h.phi+dt*4.1),dt)
  move(q,m,h,dt,loose,delta)
 }else if(!q.next&&!loose&&!q.landed&&home&&!busy){
  // Restore the customary heights one palm at a time after the catch.
  const a=style.left.angle+angle-q.left.phi,b=style.right.angle-angle-q.right.phi
  if(!q.restSide){
   if(q.left.phi<minHeight+.022)q.restSide=-1
   else if(q.right.phi<minHeight+.022)q.restSide=1
   else q.restSide=a<-1e-8||a>1e-8&&b>=-1e-8?-1:1
  }
  const h=q[key(q.restSide)]
  const change=h===q.left?a:b
  if(Math.abs(change)>1e-8)guide(h,h.phi+clamp(change,-dt*4.1,dt*4.1),dt)
 }
}
// Select a technique at neutral. Do not swap poses at a speed or map
// boundary while on lock. The same code drives the exterior seat.
export function passGrip(cab,o,style,prev,dt,busy){
 const car=o.car,road=car?.tr
 if(cab.cutHands)cab.passHold=null
 if(!cab.onRack||!road?.kit||!style||o.boarding||cab.sitDown){
  cab.passHold=null
  return null
 }
 let q=cab.passHold
 const s=road.up&&road.mir?road.mir(car.s):car.s
 const want=!cab.shuffling&&car.spd>7&&streetly(road.kit,s)<.5
 const angle=cab.st
 const centre=Math.abs(prev)<.22
 if(!q&&centre&&want&&!busy&&!cab.slipContact){
  const left=hand(-1,style.left.angle,prev),right=hand(1,style.right.angle,prev)
  q=cab.passHold={left,right,hands:[left,right],last:prev,lastStroke:prev,cool:0,stage:0,wait:0,over:0}
 }
 if(!q)return null
 const loose=cab.column.pose.loose
 const home=centre&&!loose&&Math.abs(cab.stVelocity)<.55&&cab.grab<.11&&cab.glide<.12
 for(const h of q.hands){h.feed=0;h.before=h.phi;h.wasUp=h.release>.001}
 q.landed=false
 q.restSide=0
 const span=Math.min(dt,.1)
 const n=Math.max(1,Math.ceil(span*240))
 for(let i=1;i<=n;i++){
  if(span>0)advance(q,mix(prev,angle,i/n),span/n,loose,busy,home,style)
 }
 if(q.stage)cab.phase=q.over*q.stage
 for(const h of q.hands){
  if(h.release<.001&&!h.wasUp&&Math.abs(h.phi-h.before+h.side*(angle-prev))>1e-8)h.feed=Math.max(h.feed,.51)
  project(h,cab.h.RR,q.over)
 }
 if(home&&!q.stage&&(!want||busy)&&q.hands.every(h=>Math.abs(style[key(h.side)].angle-h.side*angle-h.phi)<.001)){
  cab.passHold=null
  return null
 }
 return q
}
