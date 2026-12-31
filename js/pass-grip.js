// Mountain driving. Elevation is measured from 9 (left) or 3 (right)
// towards 12. While closed, a palm advances by precisely the arc of
// leather passing under it. Only a free hand uses an animation clock.
import {arcSample} from './steering.js'
import {gripProfile} from './grip-clearance.js'
import {streetly} from './mood.js'

const pi=Math.PI
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const mix=(a,b,t)=>a+(b-a)*t
const ease=x=>{const t=clamp(x,0,1);return t*t*(3-2*t)}
const key=side=>side<0?'left':'right'
const hand=(side,height,angle)=>({side,phi:height-side*angle,feed:0,lift:0,release:0})
function project(h,r,upper,lead,fit){
 const a=h.angle=h.side<0?pi-h.phi:h.phi
 const l=h.lift
 h.over=h.side===upper
 // Allow the palm to clear its partner's fingers without
 // swinging the upper arm away from the wheel.
 const radius=r+(h.over?.008-.029*l:.012)*l
 h.x=radius*Math.cos(a)
 const clear=h.over?ease((lead-1.62)/.89)*l:0
 h.y=radius*Math.sin(a)-(h.over?0:h.fromGrip?.189:.241)*l+.044*clear
 h.z=(h.over?.154:h.fromGrip?.132:.123)*l+.053*clear
 if(!h.over){
  const room=l*ease((lead-2.26)/.70)*ease((2.64-h.phi)/.82)
  h.x-=h.side*(h.fromGrip?.072:.061)*room
  // Lower the free palm as it passes inside the
  // arc of the opposite cuff. Both offsets vanish at contact.
  const roll=l*ease((lead-1.26)/.54)*ease((h.phi-.52)/1.25)
  h.x-=h.side*.017*roll
  h.y-=.018*roll
  // When the palm rolls free, carry the knuckles UNDER the opposite
  // cuff before coming back up. Bank progressively into that arc.
  if(!h.scoop){
   // The supporting arm can stay low when the returning hand
   // travels below the rim before uncurling the fingers.
   const under=ease((lead-1.32)/.84)*l*ease((h.phi+.74)/1.32)
   h.y-=under*(h.fromGrip?0.019:.014)
   h.x-=h.side*under*0.020*ease((lead-2.37)/.61)*ease((1.43-h.phi)/.64)
  }
  if(h.fromGrip){
   const sweep=l*ease((lead-1.16)/.48)*ease((h.phi-.76)/1.11)
   // At the top of the roll the outside knuckles pass closest
   // to the planted sleeve. Start down while the forearm turns.
   const pocket=ease((2.53-h.phi)/.46)*ease((lead-1.52)/.52)
   // Once the lead hand drops past twelve on a quick reversal,
   // pass below its descending sleeve before lifting to meet the rim.
   const underCuff=ease((2.06-lead)/.38)*ease((h.phi-1.56)/.52)
   h.y-=(.065+.034*pocket+.022*underCuff+0.027*ease((2.16-lead)/.30))*sweep
   h.x+=h.side*.005*sweep
   const clearance=fit?clamp(fit.cuff+fit.width*.5+fit.pad-.064,.022,.037):.027
   h.y-=clearance*room*ease((h.reverse-.08)/.36)
  }
 }
 if(h.scoop){
  h.x=h.side*(Math.cos(h.phi)*(r-.034*l)-.055*l)
  h.y=Math.sin(a)*(r-.028*l)-.194*l
  h.z=.084*l
  // The forearm enters the opening while the fingers are free.
  // The last part is radial so the pads settle behind the rim.
  h.x+=h.side*.030*h.hook
  h.y+=.017*h.hook
 }
}
// The two palms meet across the top with space for the cuffs. Use a
// material marker while pulling and a timed arc only for an unhooked hand.
const crossArc=pi+1.01
// Both thumbs are still extended just after the lower palm catches.
// Reserve that arc before landing. A fixed centre distance for the
// two grips misses the broad knuckle line on the smaller wheels.
function openArc(q){
 const f=q.fit
 return f?clamp((2*f.width+2*f.lip+2*f.pad)/q.radius,1.276,1.346):1.28
}
const maxHeight=3.145
const minHeight=-1.13
function lift(q,h,up){
 q.next=null
 h.scoop=false
 h.fromGrip=h.reverse||0
 q.moving=h
 q.over=up?h.side:-h.side
 q.start=h.phi
 q.guide=q[key(-h.side)].phi
 q.u=q.clock=q.v=0
 q.cross=up
 q.duration=up?.253:h.fromGrip?0.294:.307
}
// During a big sweep, load the returning palm from the inside
// only after the top hand has landed. A change of grip is a
// rotation of the forearm in the air, never on a closed grip.
function scoop(q,h){
 lift(q,h,false)
 h.scoop=true
 q.duration=.251
}
function guide(h,phi,dt){
 const change=phi-h.phi
 if(Math.abs(change)<1e-9)return
 h.feed=Math.max(h.feed,ease(Math.abs(change)/(dt*.75)))
 h.phi=phi
}
// The driver may pause or back off in the middle of a reach. Turn the
// airborne hand towards the near pad in that case, without replaying
// the release or lifting the guide. One lift always has one landing.
function move(q,h,other,dt,loose,d){
 const upper=h.side===q.over
 if(h.scoop){
  const t=q.u=Math.min(1,q.u+dt/q.duration)
  h.release=ease(t/.21)*ease((1-t)/.22)
  h.lift=ease(t/.30)*ease((1-t)/.33)
  h.reverse=stroke(clamp((t-.085)/.82,0,1))
  h.hook=ease((t-.62)/.23)*ease(h.lift/.28)
  const goal=clamp(q.last*q.over-.883,Math.max(1.835,4.146-other.phi),2.46)
  h.phi=mix(q.start,goal,ease(t))
  q.stage=1+.045*h.lift
  if(t>=1){
   h.lift=h.release=0
   h.scoop=false
   q.moving=null
   q.landed=true
   q.next=h
   q.wait=.067
   q.holdAngle=q.last
   q.stage=0
  }
  return
 }
 const high=other.phi, gap=pi-high
 const travel=upper?high-q.guide:q.guide-high
 const into=d*q.over/dt
 const p=q.clock=Math.min(1,q.clock+dt/q.duration)
 if(upper&&p<.595&&q.cross){
  if(loose||into<-.65&&high<2.05||p>.43&&high+clamp(into*.087,-.96,.56)<1.87)q.cross=false
 }
 const through=q.cross
 const extra=h.fromGrip?.24*ease((high-1.47)/.74):0
 const landing=through?clamp(crossArc-high,1.89,2.35):clamp(Math.min(upper?.24:.39,gap-openArc(q)-extra),minHeight,maxHeight)
 const from=clamp(q.start+(upper?-1:1)*clamp(travel,h.fromGrip?-.68:-.26,.28),minHeight,maxHeight)
 const aim=mix(from,landing,ease(p))
 // Move the airborne palm on a continuous arc. Follow a changing
 // landing but do not chase it once a new piece of rim is in reach.
 const cap=upper?15.65:13.2
 const acc=upper?207:172
 const maxDelta=acc*dt
 const speed=Math.min(cap,Math.sqrt(2*acc*Math.abs(landing-h.phi)))
 const requested=clamp((aim-h.phi)/dt,-speed,speed)
 const vel=q.v=clamp(requested,q.v-maxDelta,q.v+maxDelta)
 const proposed=clamp(h.phi+vel*dt,minHeight,maxHeight)
 const closing=ease((q.u-.61)/.31)
 const clearance=.30+(through?.64:openArc(q)-.30+extra)*closing
 const safe=through?Math.max(proposed,gap+clearance):Math.min(proposed,gap-clearance)
 const goal=mix(proposed,safe,closing)
 const angle=h.phi=clamp(goal,Math.max(minHeight,h.phi-cap*dt),Math.min(maxHeight,h.phi+cap*dt))
 // Once there is room to close the fingers choose the actual landing,
 // even if this is not the pad first aimed at. The other hand supplies
 // the next anchor. Never chase the old marker through the spokes.
 const space=through?angle-gap:gap-angle
 const finish=.61+.39*ease((space-.38)/.48)
 const u=q.u=Math.max(q.u,Math.min(p,finish,q.u+dt*4.12))
 if(h.fromGrip)h.reverse=h.fromGrip*(1-stroke(clamp((u-.11)/.78,0,1)))
 h.lift=ease(u/(upper?.39:.345))*ease((1-u)/.404)
 h.release=ease(u/.25)*ease((1-u)/.25)
 q.stage=(upper?0:1)+u
 if(u<.999999)return
 q.moving=null
 q.landed=true
 h.release=h.lift=0
 q.cool=.154
 q.settle=upper?null:other
 q.setSpeed=0
 q.setAge=0
 q.lastStroke=q.last
 if(through){
  q.next=other
  q.wait=.065
  q.stage=1
 }else q.stage=0
}
// An exchange along the rim starts and finishes with both hands
// moving at rim speed. The free hand slides back along the leather.
// This integral of a trapezoid with rounded edges has unit area.
function stroke(t){
 const w=.265
 const u=clamp(Math.min(t,1-t)/w,0,1)
 const a=(t<.5?1:-1)
 const area=u<1?w*u*u*u*(1-u*.5):Math.min(t,1-t)-.5*w
 return (t<.5?0:1)+a*area/(1-w)
}
function feed(q,inside,outside,angle,delta){
 const dir=inside.side
 const step=Math.abs(delta)
 if(q.feedDir!==dir){
  q.feedDir=dir
  q.feedSide=0
 }
 if(!q.feedSide){
  const a=inside.phi,b=outside.phi
  const rollOut=b>(delta*angle<0?.82:1.62)&&(a>-.55||b>2.18&&a>-.90)
  const rollIn=a<-.45&&b<2.17
  if(!rollOut&&!rollIn)return 0
  const side=rollOut?-dir:dir
  if(q.used&&side!==q.used)return 0
  const range=rollOut?a+.85:1.82-b
  const arc=q.arc=clamp(range,.32,1.22)
  const gain=rollOut?b+arc-.18:Math.min(pi-openArc(q)-a-b,.36+arc-a)
  q.travel=0
  // At a high rim speed there is too little time for a full push.
  // Shorten the return stroke so the wrist does not jerk backwards.
  const pace=ease((arc/Math.max(.001,q.speed)-.035)/.090)
  q.gain=Math.min(Math.max(0,gain),mix(.73,rollOut?1.78:1.66,pace)*arc)
  q.feedSide=side
 }
 const side=q.feedSide
 q.used=side
 const d=q.travel
 q.travel=Math.min(q.arc,q.travel+step)
 const travel=q.gain*(stroke(q.travel/q.arc)-stroke(d/q.arc))
 if(q.travel>=q.arc)q.feedSide=0
 return side*dir*travel
}
function advance(q,angle,dt,loose,busy,home,style,elapsed){
 const delta=angle-q.last
 const speed=delta/dt
 q.speed=Math.abs(speed)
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
   if(!q.landed&&q.wait<=1e-6){
    const returning=angle*q.over<2.46||speed*q.over<-.35||Math.abs(angle-q.holdAngle)>.17
    if(q.next.reverse){
     // Keep the backhand on the leather as long as this corner lasts.
     if(returning||loose||busy)lift(q,q.next,false)
    }else{
     // Return a projecting filter along the outside of the rim.
     // When it is at the lips either palm is free to roll inside.
     const free=q.next.side>0||!q.carryingLeft
     if(free&&q.next.phi>2.42&&angle*q.over>2.6&&!loose&&!busy&&speed*q.over>-.85&&speed*q.over<4.7)
      scoop(q,q.next)
     else lift(q,q.next,false)
    }
   }
  }else if(!q.landed&&!loose&&!busy&&!q.recover&&!q.cool){
   // Small bends and minute corrections never need a flying hand.
   // On the way back through centre, feed the leather instead of
   // immediately recrossing. Require new travel before another pass.
   const rate=q.speed
   const trigger=clamp(1.67-.096*rate,.38,1.67)
   const caught=inside.phi<-.72&&outside.phi>2.45&&rate<6.1
   if(!caught&&(!q.used||q.used===dir)&&delta*angle>0&&Math.abs(angle)<4.95&&Math.abs(angle)>.55&&outside.phi>trigger&&inside.phi<.58&&
      rate>.23&&(angle-q.lastStroke)*dir>.59){
    lift(q,inside,true)
   }
  }
 }
 const m=q.moving
 // On a controlled pull keep the supporting hand planted. Lead the
 // landing higher as the turn speeds up or reverses during a reach.
 const urgency=ease((q.speed-1.15)/1.08)
 const landing=mix(1.46,2.01,urgency)
 // Open the hook once on a quick return, letting the rim run through
 // a relaxed grip. Do not alternate extremely short push/pull strokes
 // while it self centres. On the next pull retain the new contact.
 const unwind=delta*angle<0&&q.speed>8.8
 if(!q.next&&!loose&&!busy&&unwind&&Math.abs(angle)>.42&&
    (Math.abs(angle)>1.18||outside.phi>.78||inside.phi<-.39))q.unwind=dir
 if(dir!==q.unwind||loose||home||Math.abs(speed)<2.1||dir*angle>.04||q.next||m&&q.cross)q.unwind=0
 const thread=!!q.unwind&&(!m||q.u>.38&&!m.scoop)
 q.relax=thread
 q.unwindAge=thread?(q.unwindAge||0)+dt:0
 if(m)q.used=m.side
 // Unwind on a hook rather than throwing the leading arm back
 // over the rim. Alternate the feeding palm only as it runs out of
 // reach. A small change of direction leaves the marker alone.
 let carry=0
 if(m||q.next||loose||q.landed||home||thread)q.feedSide=0
 else if((!q.settle||Math.abs(speed)>.68)&&Math.abs(delta)>1e-10)carry=feed(q,inside,outside,angle,delta)
 const between=q.next||m&&(q.cross&&q.u>.42||q.over!==m.side&&q.u<.28)
 for(const h of q.hands){
  if(h===m)continue
  const old=h.phi
  h.phi-=h.side*delta
  // Both hands can guide the rim freely in an actual slide. If there
  // is still an arm crossing, finish the pass before changing sides.
  const slide=loose&&!between
  const drifting=loose&&!!(m?.fromGrip||m?.scoop||q.next?.reverse)
  let target=slide?old+clamp(((h.side===q.over?.08:.14)-old)*(1-Math.exp(-15*dt)),-6*dt,6*dt):h.phi+(h.side===q.used?carry:0)
  if(drifting){
   const pad=h.side===q.over?1.35:2.81
   target=old+clamp((pad-old)*10,-3.6,3.6)*dt
  }
  if(thread&&(!m||h===outside)){
   // The heel on the turning side trails a little below centre. Roll
   // out the supporting wrist ready to take the next pull.
   const lead=h===outside
   const near=lead?-.16:-.55
   const max=Math.min(11,Math.sqrt(200*Math.abs(near-old)))
   // Hold the lower hand until it has covered a comfortable arc.
   // Once near the driver's thigh, let the leather slip in its hook.
   const roll=lead?clamp((near-old)*21*dt,-max*dt,max*dt):
    -Math.min(Math.abs(delta),Math.sqrt(2*130*Math.max(0,old-near))*dt)
   const time=q.unwindAge
   target=mix(target,old+roll,ease((time+(lead?.005:0))/.038))
  }
  if(!m&&!q.next&&!slide&&!thread&&target>old){
   const safe=pi-openArc(q)-q[key(-h.side)].phi
   if(h===outside&&h===q.hands[0])target=Math.min(target,safe+Math.abs(delta))
   else if(h===outside)target=Math.min(target,safe)
  }
  const protect=m&&(q.cross&&q.u>.395||q.over!==m.side&&q.u<.25)
  // Once committed to a crossing, keep the supporting palm high
  // enough for the other hand to land just beyond the crown. A
  // reversal can otherwise pull the landing right down to 9 or 3
  // while the elbow is still pointing up over the opposite cuff.
  const limit=protect?Math.min(old,q.cross?landing:.93):minHeight
  // While uncrossing, use a loose hook on a fast return. The upper
  // hand can continue along the rim after the other arm has cleared
  // the spokes. Do not leave it parked at full reach at centre.
  if(m&&!m.scoop&&m.side!==q.over&&q.u>.30&&(!q.recover||q.u<.72)&&!loose&&old>1.77&&q.over*angle<1.35){
   const over=ease((old-1.77)/.67)
   const phase=ease((q.u-.30)/.22)
   const relax=over*phase*ease((1.35-q.over*angle)/.48)*ease((-q.over*speed-1.1)/2.8)
   const drift=clamp((1.34-old)*10,-7.4,0)*dt
   if(target>old+drift)target=mix(target,old+drift,relax)
  }
  // Never drag the supporting wrist back under a closing palm.
  // Release a little leather while it still has clearance to land.
  if(m?.fromGrip&&q.u>.31&&target>2.34&&q.speed>4.3){
   const drift=ease((target-2.33)/.64)*ease((q.u-.31)/.20)
   target=mix(target,Math.min(target,old-4.2*dt),drift)
  }
  if(m&&!m.scoop&&q.over!==m.side&&q.u>.405&&old>2.61&&Math.abs(angle)<.20&&q.speed<1.3){
   const relax=ease((q.u-.405)/.35)*ease((old-2.61)/.44)
   target=mix(target,old-3.6*dt,relax)
  }
  if(m&&q.cross&&q.u>.63&&target<old){
   const room=m.phi+old-pi
   const margin=ease((q.u-.63)/.18)
   const spread=ease((room-.80)/.21)
   const closing=Math.max(0,q.v*dt)
   target=mix(target,Math.max(target,old-closing),margin*(1-spread))
  }
  // On a snap reversal the rim can move a quarter turn in the
  // two-hand overlap. Let it unwind through the upper hook instead
  // of carrying its elbow across the road until the lower hand clears.
  const gate=q.next||m&&!q.cross&&m.side!==q.over&&(m.scoop||q.u<.62)
  if(gate&&h.side===q.over&&target>old&&speed*q.over<0){
   const sliding=ease((old-1.855)/.27)*urgency
   target=mix(target,old,sliding)
  }
  // A changing return can begin while the lower wrist is still rolling
  // to its reverse grip. Let the rim pass through the high hook from
  // the very start of the roll, even on a partially held return.
  if(gate&&h.side===q.over&&target>old&&target>2.15)
   target=mix(target,Math.max(old,2.15),urgency)
  const pending=q.next===h
  // A countersteer during the two-hand catch must never force the
  // palms together. The incoming hand holds its new marker and
  // the outgoing one yields the excess until the arms can uncross.
  guide(h,clamp(target,pending?Math.min(old,h.reverse?1.012:1.47):limit,maxHeight),dt)
 }
 // A turn may stop between two lock positions. Never leave the
 // supporting arm across the instrument cluster after the crossing.
 if(!q.settle&&!m&&!q.next&&!home&&!busy&&!loose&&!q.landed&&Math.abs(speed)<.57){
  const high=q.left.phi>q.right.phi?q.left:q.right
  if(high.phi>1.56){
   q.settle=high
   q.setSpeed=q.setAge=0
  }
 }
 if(q.settle&&!q.landed){
  const palm=q.settle
  const add=palm.phi-.65
  q.setAge+=dt
  if(!m&&!q.next&&!loose&&!home&&Math.abs(speed)<.68&&(!q.used||q.used===palm.side)&&add>.001){
   if(q.setAge>.045){
    q.setSpeed=Math.min(4.9,q.setSpeed+dt*48,Math.sqrt(2*48*add))
    guide(palm,palm.phi-Math.min(add,dt*q.setSpeed),dt)
    q.used=palm.side
   }
  }else q.settle=null
 }
 if(q.next){
  const caught=q[key(-q.next.side)]
  const spacing=pi+.97-caught.phi
  if(q.next.phi<spacing)guide(q.next,Math.min(maxHeight,spacing),dt)
  if(caught.phi+q.next.phi<pi+.97)guide(caught,pi+.97-q.next.phi,dt)
 }
 if(m){
  const h=q[key(-m.side)]
  // The supporting palm comes up with the leather on the pull.
  // Feed it only if a reversal would strand the forearm below the
  // handoff. Adding pitch here while the rim is already rising
  // makes both hands slip at once.
  if(q.cross&&h.phi<landing&&q.u>mix(.46,.405,urgency)&&delta*h.side>=0)
   guide(h,Math.min(landing,h.phi+dt*mix(4.4,5.1,urgency)),dt)
  // An airborne arm follows elapsed time, including on 90 Hz displays
  // that alternate two and three physics ticks. The planted palm still
  // sees every individual angle and its physical angular velocity.
  move(q,m,h,elapsed,loose,delta)
 }else if(!q.next&&!loose&&!q.landed&&home&&!busy){
  q.lastStroke=angle
  // Restore the customary heights one palm at a time after the catch.
  const a=style.left.angle+angle-q.left.phi,b=style.right.angle-angle-q.right.phi
  if(!q.restSide){
   if(q.left.phi<minHeight+.022&&q.right.phi<1.94)q.restSide=-1
   else if(q.right.phi<minHeight+.022&&q.left.phi<1.94)q.restSide=1
   else{
    // Lower a high wrist before lifting the low one. Ignore minute
    // changes in the relaxed hand height when choosing a side.
    const left=a<-.01||(a>.01&&b>=-.01)||(Math.abs(b)<.01&&Math.abs(a)>=Math.abs(b))
    q.restSide=left?-1:1
   }
  }
  const h=q[key(q.restSide)]
  const change=h===q.left?a:b
  if(Math.abs(change)>1e-8)guide(h,h.phi+clamp(change,-dt*3.31,dt*3.31),dt)
 }
}
// Select a technique at neutral. Do not swap poses at a speed or map
// boundary while on lock. The same code drives the exterior seat.
export function passGrip(cab,o,style,prev,dt,busy,carryingLeft=false){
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
  q=cab.passHold={left,right,radius:cab.h.RR,hands:[left,right],last:prev,lastStroke:prev,cool:0,stage:0,wait:0,over:0,fit:gripProfile(cab)}
 }
 if(!q)return null
 q.carryingLeft=carryingLeft
 const loose=cab.column.pose.loose
 const home=centre&&!loose&&Math.abs(cab.stVelocity)<.55&&cab.grab<.11&&cab.glide<.12
 for(const h of q.hands){h.feed=0;h.before=h.phi;h.wasUp=h.release>.001}
 q.used=q.moving?.side||0
 q.landed=false
 q.restSide=0
 const span=Math.min(dt,.1)
 const steps=cab.column.steps,n=steps||Math.ceil(span*240)
 for(let i=0;i<n;i++){
  const at=steps?arcSample(cab.column,i):mix(prev,angle,(i+1)/n)
  advance(q,at,steps?1/240:span/n,loose,busy,home,style,span/n)
 }
 if(q.next?.reverse)cab.phase=q.over
 else if(q.stage)cab.phase=q.over*q.stage
 for(const h of q.hands){
  if(h.release<.001&&!h.wasUp&&Math.abs(h.phi-h.before+h.side*(angle-prev))>1e-8)h.feed=Math.max(h.feed,.51)
  project(h,cab.h.RR,q.over,q[key(-h.side)].phi,q.fit)
 }
 if(home&&!q.stage&&!q.next&&(!want||busy)&&q.hands.every(h=>Math.abs(style[key(h.side)].angle-h.side*angle-h.phi)<.001)){
  // The mountain grip has already walked each wrist back to neutral.
  // The city technique did not drive those wrists during the slide.
  // Never apply its residual catch offset when a gear change, prop
  // or route boundary gives it the wheel again.
  const pose=cab.column.pose
  if(pose.sliding){
   pose.sliding=cab.slipContact=false
   pose.leftBias=pose.rightBias=pose.leftFeed=pose.rightFeed=0
  }
  cab.passHold=null
  return null
 }
 return q
}
