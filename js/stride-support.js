// Ground contacts in the car's local frame, in metres. The clocks of
// the two feet can overlap in flight. Once down, a shoe stays on its
// anchor and rolls on the measured profile of the actual mesh.
import * as T from '../lib/three.module.min.js'
import {timing} from './gait.js'

const V=(...a)=>new T.Vector3(...a)
const q=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'))
const {clamp,lerp}=T.MathUtils
const blend=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
// Timings, angles and clearances are sampled at walk, jog and
// extended stride. Blend by actual progress into each gait, never
// the raw stick, so a flick cannot move a foot that's taking weight.
const curve=(w,walk,jog,sprint)=>lerp(lerp(walk,jog,w.run),sprint,w.lengthen)
const tau=2*Math.PI
const turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))
export const toeOut=shoe=>shoe.splay??.082

// Release the heel on a pivot. Move the ankle around the ball of the
// foot, keeping the contact point in the same spot on the pavement.
export function pivotFeet(w,dt){
 const {swing,landing,yaw,steps}=w
 if(!swing&&!landing&&w.stride<.04&&Math.abs(w.twistRate)>.21){
  // The left shoe just took the driver's weight. A small heading
  // change to clear the mirror isn't an instruction to lift it again.
  // A deliberate side step still needs to open with the outside foot.
  if(!(w.age<w.pushOffUntil&&w.input.x>.72*w.input.length()))w.next=+(w.twistRate<0)
 }
 for(let i=0;i<2;i++){
  if(landing?.i===i||swing?.i===i&&swing.u>swing.off)continue
  const shoe=steps[i],gap=turn(shoe.yaw,yaw)
  const loose=blend(.07,.346,Math.abs(gap))
  if(!loose)continue
  const angle=shoe.yaw+(i?-1:1)*toeOut(shoe)
  const delta=clamp(gap*38,-10,10)*loose*dt
  const radius=.035+.092*blend(.1,1.44,shoe.push||0)
  shoe.p.x+=radius*(Math.cos(angle)-Math.cos(angle+delta))
  shoe.p.z-=radius*(Math.sin(angle)-Math.sin(angle+delta))
  shoe.yaw+=delta
  if(swing?.i===i){swing.at.copy(shoe.p);swing.from=shoe.yaw}
 }
}
const stridePulse=(x,a,b,c,d)=>blend(a,b,x)*(1-blend(c,d,x))

// Measure the sole relative to its own ankle once. A work boot, a
// clog and a sneaker do not pivot at a common length or toe height.
export function footprint(actor,j){
 const {position,bones}=actor.body.attributes
 const at=actor.joints[j][0]
 // Cover both the raised heel of a sprint and a raised toe.
 let heel=0,toe=0
 const middle=68,profile=new Float32Array(middle*2+1)
 for(let i=0;i<position.count;i++)if(bones.getX(i)===j){
  const x=position.getX(i)/16000-at.x,y=position.getY(i)/16000-at.y
  if(y>.012)continue
  if(y+at.y<.031){heel=Math.min(heel,x);toe=Math.max(toe,x)}
  for(let k=0;k<profile.length;k++){
   const a=(k-middle)*.025
   profile[k]=Math.max(profile[k],-x*Math.sin(a)-y*Math.cos(a))
  }
 }
 // For a rolling contact, ankle travel per radian is the height of
 // the ankle above the instantaneous sole contact, along the shoe axis.
 const distance=new Float32Array(profile.length)
 for(let i=1;i<profile.length;i++)distance[i]=distance[i-1]-.0125*(profile[i]+profile[i-1])
 const offset=(a,v,base)=>{
  const t=clamp(a*40+middle,0,v.length-1),i=Math.floor(t)
  return lerp(v[i],v[Math.ceil(t)],t-i)-base
 }
 const height=a=>offset(a,profile,at.y)
 height.heel=heel
 height.toe=toe
 height.travel=a=>offset(a,distance,distance[middle])
 return height
}

// In flight the old support toe has already broken contact, but its
// recovery arc is created on the next tick. Treat it as released in
// both the pelvis solve and the horizontal velocity constraint.
const freeToe=w=>!w.swing&&w.landing&&w.run>.67&&w.velocity.lengthSq()>.023?1-w.landing.i:-1

// The foot still accepting weight limits travel. A free leg never
// limits root motion. Only the forward part of the roll adds reach.
export function supportedVelocity(w,v){
 const p=w.pos
 const travelVelocity=v.clone()
 if(freeToe(w)>=0)return travelVelocity
 for(const [i,shoe] of w.steps.entries()){
  // The planted leg limits reach on a turn. A heel already in the
  // air cannot hold the body back near the middle of recovery.
  if(w.landing?.i===i||w.swing?.i===i&&w.swing.u>w.swing.off)continue
  const offset=shoe.rest.clone().applyQuaternion(q(0,w.yaw,0)).add(p).sub(shoe.p)
  const lift=Math.max(0,-offset.y)
  offset.y=0
  const len=offset.length(),pull=travelVelocity.dot(offset)
  if(pull>0&&len>.25){
   const roll=Math.max(0,shoe.push||0)
   // Only count the component of toe roll that adds reach along
   // the travel direction. In a U-turn the boot can face backwards.
   const facing=(offset.x*Math.cos(shoe.yaw)-offset.z*Math.sin(shoe.yaw))/len
   const drop=clamp(-(shoe.grade||0)-.016,0,.12)
   const heel=drop+lift+(.106+.017*w.run)*roll-(1-facing)*shoe.footprint.travel(-.48*roll)
   // On the downhill step off a high kerb the back foot is still
   // above the hips' ground plane. Let that knee extend horizontally
   // until the toes release. The measured leg reach below still caps it.
   const level=.315+.116*w.stride+.061*w.run+.064*roll+.92*drop
   const d=w.figure.actor.lengths[i?11:5]+w.figure.actor.lengths[i?12:6]
   const dy=drop+.075-.050*blend(.135,.71,Math.abs(turn(w.yaw,shoe.yaw)))+Math.max(0,shoe.footprint(-roll*.48))
   const slide=shoe.footprint.travel(-roll*.48)
   const reach=Math.sqrt(Math.max(.008,dy*(2*d-dy)-slide*slide*(1-facing*facing)))+facing*slide
   const alignment=w.direct?blend(.23,.61,Math.abs(turn(w.yaw,shoe.yaw))):blend(.04,.21,Math.abs(turn(w.yaw,shoe.yaw)))
   const caution=alignment*blend(.132,.39,len)
   const bend=Math.min(level-caution*(.047+.103*w.run),reach-.015*caution)
   const carry=w.lengthen*(1-alignment)*blend(.16,.79,roll)
   const reserve=bend+lerp(.074,.062,w.lengthen)*carry
   const ease=Math.max(blend(reserve-.035-.044*caution,reserve+.009,len),
    blend(.302-.011*w.run+.128*carry+(1.56-.73*w.run)*heel,.383-.016*w.run+.12*carry+(2.06-1.15*w.run)*heel,len))
   travelVelocity.addScaledVector(offset,-ease*pull/(len*len))
  }
 }
 return travelVelocity
}

export function evade(w,dx,dz,speed,dt){
 const a=w.swing
 const shove=blend(.18,1.65,speed)
 if(a){
  // Bring the leading heel down early, then swing the other leg.
  a.time=lerp(a.time,Math.min(a.time,.204),shove*(1-Math.exp(-21*dt)))
  a.flight=Math.max(a.flight,.214*shove*blend(.31,.78,a.u))
 }
 const heading=q(0,w.yaw,0)
 let gain=0
 for(const h of w.steps){
  const d=h.rest.clone().applyQuaternion(heading).add(w.pos).sub(h.p)
  if(d.x*dx+d.z*dz>0)gain=Math.max(gain,blend(.183,.321,Math.hypot(d.x,d.z)))
 }
 if(!gain)return
 // Beyond the stance envelope, only carry the external displacement.
 // Both shoe paths move together, preserving the width of the stance.
 const drift=V(dx,0,dz).clampLength(0,speed*dt).multiplyScalar(gain)
 for(const h of w.steps)h.p.add(drift)
 for(const s of [w.swing,w.landing])if(s){
  s.at.add(drift);s.to.add(drift);s.support?.p.add(drift);s.mark?.add(drift)
 }
}

// Keep turning about the heel through first contact. Stopping the
// ankle at the instant it hits before starting it again straightens
// the knee abruptly, then snaps it back as the hip advances.
function heelPitch(w,s){
 const h=curve(w,1.26994,1.329,1.765),u=Math.min(s,h)
 return u*u*(3-2*u/h)/(3-2/h)
}

// Plant one shoe in road space. Recompute only the airborne destination
// when accelerating or turning. Freeze it just before heel strike.
export function walk(w,dt,v){
 const {steps,pos,style:s,yaw,run,gait:g}=w
 // A planted heel accepts weight progressively. Let the forefoot
 // settle even when the player stops as the heel touches.
 for(const h of steps)if(h.heel>0){
  h.heel=Math.max(0,h.heel-dt/h.lower)
  h.push=-h.contact*heelPitch(w,h.heel)/.48
 }
 const speed=v.length(),fractional=speed/s.speed
 const walk=s.stride/s.speed+.023+.09*(1-blend(.06,.535,fractional))+.198*(1-blend(.168,1.12,fractional))
 const long=w.lengthen
 // Time from heel to opposite heel varies with ground speed, even
 // at a partial stick deflection. The aerial fraction is independent.
 const rate=blend(1.34*s.speed,g.speed,speed)
 const pace=lerp(walk,lerp(.351+.077*(1.56-s.speed),lerp(lerp(g.period,g.split,w.effort),g.interval,w.drive),rate),w.launch)
 const walking=speed>.085
 // A runner finishes on a slightly staggered stance. Keep the planted
 // soles there during the long breath instead of shuffling both feet
 // into parade rest. A door mark or a new step still takes priority.
 const recovering=!w.auto&&w.acting?.runner?.hold
 if(walking||w.auto)w.keepsStance=false
 const aim=(shoe,lead)=>{
  const at=shoe.rest.clone()
  at.z*=1-.27*clamp(fractional,0,1)
  at.applyQuaternion(q(0,yaw,0)).add(pos)
  if(walking){
   const roll=curve(w,.462,.23425,.259)
   const time=Math.min((.59+.52*run+1.16*long+1.1*w.effort)/speed,lead+roll*pace)
   // Land on the arc ahead, instead of throwing a foot along the
   // tangent and then dragging it sideways as the bend continues.
   const arc=clamp(.5*time*w.curvature,-.42,.42)
   const c=Math.cos(arc),s=Math.sin(arc)
   at.x+=(c*v.x+s*v.z)*time
   at.z+=(c*v.z-s*v.x)*time
  }
  if(walking)w.placeHeel?.(at,shoe)
  w.people?.shoe(at,shoe)
  w.keep(at)
  return at
 }
 // A running stride has a short flight. The leading shoe is still
 // descending when the other toes push away. Keep those two curves
 // independent, including deceleration in front of the door.
 if(w.landing){
  shorten(w,w.landing,dt)
  if(rollStep(w,w.landing,dt))w.landing=null
  if(!w.swing&&w.landing&&!walking)return
 }
 if(!w.swing){
  let i=w.next
  if(!walking){
   // A stop can fall halfway through a stride. Bring each foot under
   // its hip in turn, including after an in-place change of heading.
   const offsets=steps.map(h=>aim(h,0).sub(h.p))
   const errors=steps.map((h,k)=>Math.max(offsets[k].length(),.063*Math.abs(turn(h.yaw,yaw))))
   if(recovering||w.keepsStance){
    const c=Math.cos(yaw),s=Math.sin(yaw)
    const dx=offsets.map(p=>s*p.z-c*p.x)
    const balanced=Math.min(...dx)<.044&&Math.max(...dx)>-.036
    if(balanced&&Math.min(...dx)>-.106&&Math.max(...dx)<.153&&
        offsets.every((p,k)=>Math.abs(s*p.x+c*p.z)<.041&&Math.abs(turn(steps[k].yaw,yaw))<.119)){
     w.keepsStance=true
     return
    }
    i=+(errors[1]>errors[0])
   }
   const stop=w.auto?.00083:.012
   if(Math.max(...errors)<stop)return
   if(errors[i]<stop)i=1-i
  }
  const shoe=steps[i],at=shoe.p.clone()
  const lead=speed>.001?steps[1-i].p.clone().sub(pos).dot(v)/speed:0
  const behind=pos.clone().sub(at).dot(v)/Math.max(speed,.001)
  let flight=walking?curve(w,.208,.205,.208)*w.launch:0
  const period=lerp(clamp(.51*pace+lead/s.speed,.25+.10*blend(.12,.36,behind),pace),pace*(.84+.16*blend(.04,.30,lead)),w.launch)
  const cruise=blend(.05,.151,w.stride)*blend(.031,.159,fractional)
  const beat=timing(g,w.age,i?1:-1)
  const single=blend(.38,.825,w.launch)*blend(.57,1.16,fractional)
  let interval=lerp(period,pace,cruise)*lerp(beat,1+.66*(beat-1),single)
  if(walking&&w.launch<=.35&&speed>.34){
   const reach=.388+lead-.102*Math.abs(Math.sin(turn(yaw,steps[1-i].yaw)))
   const early=clamp(reach/speed-.012,.274,interval)
   interval=lerp(interval,early,1-blend(.24,.48,w.launch))
  }
  if(w.launch>.35&&walking){
   // Don't wait until full extension to decide when to push off.
   // Shorten the coming stance if the supporting heel will land
   // behind the usual mark, and keep the flight itself unhurried.
   const anchor=w.landing?.to||steps[1-i].p
   const reach=.483+lerp(.023,-.02,w.lengthen)*long+anchor.clone().sub(pos).dot(v)/speed-.145*blend(.10,.84,Math.abs(turn(steps[1-i].yaw,yaw)))
   // As the runner accelerates, the heel will be behind the pelvis
   // sooner than at the speed of the previous step.
   const gaining=Math.max(0,w.topSpeed-speed)*blend(.51,.944,w.launch)
   const finish=clamp((reach-.018*long)/(speed+.59*gaining)-.006,.236+.024*long,interval)
   interval=lerp(interval,finish,blend(.48,1,w.launch)*(1-single))
   const span=.729-.06602*w.effort+.571*(w.figure.actor.lengths[5]+w.figure.actor.lengths[6]-.768)
   const hang=clamp(1-span/Math.max(.01,speed*interval),lerp(.2,.329,long)*w.launch,.454+.114*blend(g.speed-.04,g.burst,speed)+.071*w.drive)
   if(w.landing){
    // Set the next heel strike from the previous heel rather than
    // the instant the opposite sole happens to leave the ground.
    const until=dt+w.landing.time*(1-w.landing.u)
    const next=until+interval
    const off=until+interval*(1-hang)
    interval=lerp(interval,off,single)
    flight=lerp(flight,1-off/next,single)
   }
  }
  let time=walking?interval/(1-flight):.26
  if(w.direct)time=lerp(time,Math.min(.22+.096*w.run,time),blend(.68,2.46,Math.abs(w.twistRate)))
  w.swing={i,time,u:0,at,from:shoe.yaw,splay:toeOut(shoe),heading:yaw,to:aim(shoe,time),run:w.launch,flight,push:shoe.push||0}
  // An ordinary walk starts with both feet down. A run starts
  // rolling the free foot immediately upon release from the road.
  w.swing.off=walking&&!w.landing?g.off*(1-w.launch)*blend(.07,.53,w.stride)*(1-blend(.341,.486,behind)):0
  shoe.heel=shoe.push=0
 }
 const a=w.swing
 const grounded=steps[1-a.i]
 if(recovering&&a.u<.69&&speed<.62){
  const relax=1-blend(.13,.62,speed)
  a.time-=Math.max(0,a.time-.319)*(1-Math.exp(-10*dt*relax))
 }
 grounded.grade=w.floor(pos.x,pos.z)-w.floor(grounded.p.x,grounded.p.z)
 if(a.flight>0&&w.launch<a.run&&a.u<.605){
  const ease=(a.run-w.launch)*(1-Math.exp(-15*dt))
  a.run-=ease
  a.flight=Math.max(.02,a.flight-.171*ease)
 }
 if(run>a.run){
  a.run+=(run-a.run)*(1-Math.exp(-14*dt))
  a.flight=Math.max(a.flight,.16*a.run)
 }
 const pivot=blend(.16,.77,Math.abs(w.anticipation))
 if(a.u<.68&&pivot>0){
  const step=.25+.12*blend(.14,.79,w.launch)
  a.time-=Math.max(0,a.time-step)*(1-Math.exp(-12.1*dt*pivot))
 }
 const startX=a.to.x,startZ=a.to.z
 const turnIn=blend(.09,.45,Math.abs(turn(a.heading,yaw)))
 const follow=(1-blend(.535+.193*turnIn,.951,a.u+dt/a.time))*(1-Math.exp(-(16+12*turnIn)*dt))
 a.to.lerp(aim(steps[a.i],Math.max(0,(1-a.u)*a.time-dt)),follow)
 if(long>.02&&a.u<.905){
  const onCourse=1-blend(.083,.284,Math.abs(turn(a.heading,w.yaw)))
  const project=blend(.316,.561,a.u)*(1-blend(.819,.902,a.u))*onCourse*long*(1-blend(.17,.74,Math.abs(w.curvature)))
  const landing=steps[a.i].rest.clone().applyQuaternion(q(0,yaw,0)).add(pos)
  const ahead=Math.max(0,(1-a.u)*a.time-dt)+lerp(.217,.236-.046*w.effort,long)/Math.max(.44,speed)
  landing.addScaledVector(v,ahead)
  w.placeHeel?.(landing,steps[a.i])
  w.keep(landing)
  a.to.lerp(landing,(1-Math.exp(-39*dt))*project)
 }
 // A barrier can stop all horizontal travel inside one physics tick.
 // Let the free shin finish swinging as the heel target moves back.
 const retarget=Math.hypot(a.to.x-startX,a.to.z-startZ)
 const budget=dt*6.7
 if(retarget>budget){
  const adjust=blend(.33,.51,a.u)*blend(.19,.63,long)*(1-budget/retarget)
  a.to.x=lerp(a.to.x,startX,adjust)
  a.to.z=lerp(a.to.z,startZ,adjust)
 }
 const lead=w.direct?clamp(.09*w.anticipation+.073*w.curvature,-.175,.175):.42*w.anticipation
 a.heading+=turn(a.heading,yaw+lead*blend(.02,.33,w.stride))*follow
 // At full extension the trailing toes release before the opposite
 // heel touches. Let the support leg set the last fraction of flight.
 if(a.flight>0&&a.u>.48){
  const support=steps[1-a.i],off=support.rest.clone().applyQuaternion(q(0,yaw,0)).add(pos).sub(support.p)
  const reach=blend(.32,.435,Math.hypot(off.x,off.z))
  const slope=blend(.014,.084,support.grade)
  a.flight=Math.max(a.flight,a.run*((.20+.016*reach+curve(w,.034,.073,.089)*blend(.394,.51,Math.hypot(off.x,off.z)))*(1-.8*long)+.107*slope))
 }
 if(a.run<.55&&a.u<.773){
  const stance=steps[1-a.i]
  const an=w.landing?.to||stance.p
  const projected=pos.clone().addScaledVector(v,(1-a.u)*a.time).sub(an)
  const beyond=blend(.389,.518,Math.hypot(projected.x,projected.z))
  a.time-=Math.max(0,a.time-.268)*(1-Math.exp(-8*dt*beyond))*(1-blend(.13,.55,a.run))
 }
 if(a.u<.61&&a.run>.5){
  const support=steps[1-a.i]
  const an=w.landing?.to||support.p
  const projected=w.velocity.length()
  const until=(1-a.flight-a.u)*a.time
  const lag=(pos.x-an.x)*Math.cos(yaw)-(pos.z-an.z)*Math.sin(yaw)
  const extra=blend(.468+.113*long,.672+.06*long,lag+until*projected+Math.max(0,support.grade*2.3)+.096*blend(.14,.65,Math.abs(turn(support.yaw,yaw))))
  a.time-=Math.max(0,a.time-.293-.22*long)*Math.max(blend(.15,.44,Math.abs(w.anticipation)),1-blend(.42,.87,a.run))*(1-Math.exp(-11.3*dt*extra))
 }
 shorten(w,a,dt)
 // A trailing heel can run out of roll even before a jog has
 // lengthened into a run, especially on an uphill acceleration.
 // Let the toes leave instead of pulling the hips down to reach them.
 const loaded=a.flight>0&&a.run>.68&&a.u>.518&&grounded.push>1.72
 if((long>.01||loaded)&&a.u>.384&&!w.landing){
  const pin=steps[1-a.i].p
  const behind=(pos.x-pin.x)*Math.cos(yaw)-(pos.z-pin.z)*Math.sin(yaw)
  const span=w.figure.actor.lengths[5]+w.figure.actor.lengths[6]
  const reach=.505+.047*long+.49*(span-.768)-.84*clamp(grounded.grade,-.016,.071)
  if(behind+1.107*dt*speed>reach)a.flight=Math.max(a.flight,Math.min(.535,1-a.u))
 }
 // In a braking stride, land before releasing the support if that
 // shoe still has room. Otherwise the final step becomes a little hop.
 if(a.flight>0&&w.run<.77){
  const side=w.steps[1-a.i].p
  const preserve=blend(.175,.342,Math.hypot(pos.x-side.x,pos.z-side.z))
  a.flight*=1-(1-Math.exp(-16*dt))*(1-blend(.16,.77,w.run))*(1-preserve)
 }
 const landed=rollStep(w,a,dt)
 const fraction=Math.min(1,a.u/(1-a.flight))
 w.phase=(a.i===1?0:.5)+fraction*.5
 // Preserve the momentum of the shoulders if a toe releases a
 // fraction of a frame earlier on a bend or while braking.
 const ahead=.035*Math.PI/(a.time*(1-a.flight))
 const phi=tau*w.phase+ahead
 if(w.armSpeed<.014){
  w.beat=phi
  w.beatRate=Math.PI/(a.time*(1-a.flight))
 }else{
  const pace=turn(w.beat,phi)*(1-Math.exp(-25*dt))/dt
  const old=w.beatRate??pace
  w.beatRate=old+clamp(pace-old,-88*dt,88*dt)
  w.beat+=dt*w.beatRate
 }
 const stance=steps[1-a.i]
 if(!stance.heel&&!w.landing)stance.push=heelLoad(w,1-a.i,fraction,dt,stance.push||0)
 if(fraction>=1){
  if(!landed&&!a.support)a.support={p:stance.p.clone(),yaw:stance.yaw,splay:toeOut(stance)}
  w.landing=landed?null:a
  w.swing=null
  w.next=1-a.i
 }
}

// The low point moves from double support to mid-stance. A straight
// cross-fade of the two opposite waves would cancel out in a light jog.
function pelvisLevel(w){
 const k=w.stride,bounce=w.gait.fold,l=w.lengthen
 const phase=tau*(w.beat/Math.PI-curve(w,.153,.09923,.281+.00322*w.effort))
 const height=-curve(w,.0025,.01884,.042-.00344*w.effort),lift=curve(w,.0085,.01385,.011-.00034*w.effort),wave=Math.cos(phase)
 // Leave enough extension to stand tall on the supporting leg at a stroll.
 const upright=.0053*(1-blend(.2,.61,k))*(1-blend(.14,.49,-w.pitch))
 const walk=height+upright-(lift+curve(w,.0025,.003,.005)*bounce*k)*(1+wave)*k
 // Let the recovery knee lift the body a little more at a jog.
 // At speed the quicker cadence already supplies the spring.
 const run=height-.023*l*(1-l)+(lift+.0035*w.run*(1-l))*bounce*wave
 const weight=lerp(w.run,w.armDrive,.5)
 return lerp(walk,run,w.run)-weight*(1-weight)*(.018*Math.sin(phase)-.005)
}

// Two estimates of ankle pitch preserve a small bend at the knee.
// The sole rolls about its own toe, including when facing across a slope.
function heelLoad(w,i,u,dt,prev){
 const g=w.gait,k=w.stride,r=w.run,h=w.steps[i]
 const f=w.figure.actor,n=i?11:5,j=f.joints[n][0]
 const a=f.lengths[n],b=f.lengths[n+1],psi=h.yaw+(i?-1:1)*toeOut(h)
 const cycle=w.beat-tau*.135*r
 const sway=-k*Math.sin(cycle-.113)*g.shift,swing=k*Math.cos(cycle+.042)
 const ca=Math.cos(w.yaw),sa=Math.sin(w.yaw)
 const x=-.008*k+.027*r-j.z*(.082+.02*r)*swing
 const z=j.z+(0.025+(.034-0.025)*w.lengthen-.015*r)*sway-.017*w.anticipation*k
 const dx=w.pos.x+x*ca+z*sa-h.p.x,dz=w.pos.z-x*sa+z*ca-h.p.z
 const lag=dx*Math.cos(psi)-dz*Math.sin(psi)
 const spread=Math.hypot(dx,dz)
 if(spread<.041||u<.276)return Math.max(0,prev-5*dt)
 const y=j.y-h.rest.y+clamp(h.grade||0,-.065,.136)+pelvisLevel(w)*blend(.09,.73,k)+j.z*.051*sway-.38*Math.min(.009,w.recoveryBias||0)
 // A short recovery also needs less bend in the trailing knee.
 // This lets the heel leave a little later on the two shorter jogs.
 const load=curve(w,.123,.206+.13754*blend(.91,.97,g.fold),.414-.065*(1-blend(.91,.965,g.fold)))
 const walk=load+.47*blend(.89,1.276,u)
 const jog=load+curve(w,.351,.17548,.211)*(1-blend(.535,.929,u))+curve(w,.102,.107,.111)*blend(.87,1.05,u)
 const flex=lerp(.113,lerp(walk,jog,r),blend(.114-.088*r,.29-.079*r,spread))
 const lateral=dx*Math.sin(psi)+dz*Math.cos(psi)
 const radius=Math.sqrt(Math.max(.034,a*a+b*b+2*a*b*Math.cos(flex)-lateral*lateral))
 // Start rolling as the centre of mass approaches the forefoot.
 const pressOn=blend(.045,.164,lag)*w.effort
 const forward=.00492*pressOn*Math.max(0,w.velocity.x*Math.cos(psi)-w.velocity.z*Math.sin(psi))
 const pressure=angle=>Math.hypot(y-h.footprint(-angle),lag+forward-h.footprint.travel(-angle))-radius
 const rollEnd=.999+.188*w.lengthen
 let angle=clamp(pressure(0)*6.6+.021+.046*r+.08691*w.effort,0,rollEnd-.019)
 if(angle){
  const bend=angle+6.21*pressure(angle)
  const width=.041+.084*r
  angle=clamp(Math.max(0,bend)+Math.max(0,width-Math.abs(bend))**2/(4*width),0,rollEnd)
 }
 // One more correction near toe-off, where a rolling boot has a
 // shorter lever. Leave a little flex in the loaded knee.
 if(angle>.38){
  const t=angle+.731*pressure(angle)
  angle=lerp(angle,clamp(t,0,rollEnd),w.lengthen*blend(.38,.75,angle))
 }
 const pivot=blend(.035,.165,spread)*blend(-.085,.05,lag)
 const tip=angle/.48*pivot*blend(.29,.54,u)
 const high=prev+dt*(15.5+6.9*r+lerp(7.5,6.223,w.lengthen)*w.lengthen+8.62534*w.effort)
 return clamp(tip,Math.max(0,prev-3.45*dt),high)
}

// The heel is free until contact. On braking, shorten the remaining
// stride instead of forcing the pelvis down to reach a stale landing.
function shorten(w,a,dt){
 if(a.u<.32||a.u>=1)return
 const root=w.steps[a.i].rest.clone().applyQuaternion(q(0,w.yaw,0)).add(w.pos)
 const dx=a.to.x-root.x,dz=a.to.z-root.z,d=Math.hypot(dx,dz)
 if(d<.17)return
 const forward=Math.max(0,(dx*w.velocity.x+dz*w.velocity.z)/d)
 const time=Math.max(0,(1-a.u)*a.time-dt)
 const brake=blend(.02,.67,-w.pitch)
 const room=lerp(.14,.293-.044*a.run+curve(w,.016,.012,-.005)+.052*w.lengthen,blend(.03,1.39,forward))+time*forward*(1-.3*brake)-.046*brake
 const over=d-room
 if(over<=0)return
 const trim=Math.min(over,dt*1.53,over*dt*35)*blend(.33,.57,a.u)*(1-blend(.808,.93,a.u))/d
 a.to.x-=dx*trim
 a.to.z-=dz*trim
}

// Give the moving shoe room to pass a planted boot and to turn
// around it. Clip the last part of the path to the projected hip.
function passSupport(w,a,shoe,free,weight,strike,dt){
 const {steps,yaw}=w,{run:r,u}=a
 shoe.p.lerpVectors(a.at,a.to,weight)
 // A sharp turn can send the travelling shoe across the other
 // ankle. Arc around it rather than sliding the support foot.
 // The trailing shoe can already be lifting at heel strike. Resolve
 // the passing arc against its last planted position before lift.
 const support=a.support||steps[1-a.i]
 // On a pivot the other heel is still rotating under load. Keep its
 // live contact until toe-off, when walk() saves it for the flight.
 if(!w.direct&&!a.support&&u>.68)a.support={p:support.p.clone(),yaw:support.yaw,splay:toeOut(support)}
 const side=a.i?1:-1
 const gapYaw=turn(support.yaw,a.heading)
 const close=blend(.103,.81,side*gapYaw)
 const settle=1-blend(.25,.57,a.to.distanceTo(support.p))
 const land=a.heading-.685*close*settle*gapYaw
 let headingYaw=a.from+turn(a.from,land)*weight
 if(w.direct){
  // The heel target freezes before contact. The ankle is still free
  // to point into a turn, including the airborne part of a sprint.
  const lead=turn(yaw,headingYaw)
  headingYaw=yaw+.17*Math.tanh(lead/.17)
  headingYaw=shoe.yaw+clamp(turn(shoe.yaw,headingYaw),-10*dt,10*dt)
 }
 const toeYaw=yaw+.115*blend(.43,.87,u)*turn(yaw,a.heading)
 const facing=q(0,toeYaw+(.22-.19*blend(.31,.84,u))*turn(toeYaw,support.yaw),0)
 const along=V(1,0,0).applyQuaternion(facing)
 const across=V(0,0,a.i?1:-1).applyQuaternion(facing)
 const gap=shoe.p.clone().sub(support.p)
 const pass=Math.abs(gap.dot(along))
 // On a running turn the heel can travel a metre in one recovery.
 // Start going around the planted ankle well before the legs pass.
 const arc=(1-blend(.088,.579+.459*r,pass))*blend(.035,.35,free)
 // A planted boot rolls in its previous direction while the body
 // turns. Give the passing toe space for the heel's sideways motion.
 const pivot=Math.abs(Math.sin(turn(support.yaw,toeYaw)))
 const space=Math.min(.194,Math.abs(shoe.rest.z)*1.89)-.033*a.run+
  .033*pivot*blend(.08,.66,w.stride)
 // A ninety degree change of heading can point the two toe boxes
 // straight at one another even with both ankles well apart.
 const spill=a=>Math.max(-.024*a,.138*a)
 const bearing=support.yaw+.50*turn(support.yaw,headingYaw)
 const normal=V(side*Math.sin(bearing),0,side*Math.cos(bearing))
 const project=p=>side*Math.sin(bearing-p)
 const room=(w.direct||w.car.id==='rusa'?.147:.132)+
   spill(project(support.yaw+toeOut(support)*side))+spill(-project(headingYaw-toeOut(shoe)*side))
 shoe.p.addScaledVector(across,arc*clamp(space-gap.dot(across),0,.77))
 const clear=at=>{
  const distance=Math.abs((at.x-support.p.x)*normal.z-(at.z-support.p.z)*normal.x)
  return (1-blend(.221,.606,distance))*blend(.025,.308,free)
 }
 const nearField=clear(shoe.p)
 const delta=room-shoe.p.clone().sub(support.p).dot(normal)
 shoe.p.addScaledVector(normal,nearField*clamp(delta,0,.476))
 if(u>.6){
  const future=a.time*(1-u)
  const press=1-.47*blend(.04,.43,-w.pitch)
  const n=a.i?11:5
  const hip=w.figure.actor.joints[n][0]
  const at=hip.clone().applyQuaternion(q(0,yaw,0)).add(w.pos)
  at.addScaledVector(w.velocity,press*future*(1-.726*w.alongEdge))
  const f=w.stride
  const travel=shoe.footprint.travel(strike)
  const heading=a.heading-side*toeOut(shoe)
  const advance=(-.008*f+.027*w.run)-travel
  at.x+=advance*Math.cos(heading);at.z-=advance*Math.sin(heading)
  // Sample once per swing, after the foot has cleared the other ankle.
  // A drop beyond the kerb shortens this step instead of the support leg.
  if(a.grade==null)a.grade=clamp(w.floor(a.to.x,a.to.z)-w.floor(at.x,at.z),-.09,.09)
  const slope=clamp(a.grade*.42,-.018,.009)
  const budget=.005+.037*f*blend(.085,.728,f)+.008*w.lengthen+curve(w,.005,.003,.018)
  const load=.015*w.run+(.013+.032*w.lengthen)*w.run*(1-w.lengthen)
  const lift=Math.max(.004,slope+(budget-load)*(.93-.34*blend(.04,.58,-w.pitch))+shoe.footprint(strike))
  const d=w.figure.actor.lengths[n]+w.figure.actor.lengths[n+1]
  const reach=Math.sqrt((2*d-lift)*lift)+curve(w,.06,.08,.098)*blend(.031,.17,future)
  const err=shoe.p.clone().sub(at);err.y=0
  const length=err.length()
  if(length>reach){
   const target=err.multiplyScalar(reach/length).add(at)
   const dx=target.x-support.p.x,dz=target.z-support.p.z
   const space=.164+.009*pivot
   if(dx*dx+dz*dz<space*space){
    // The unconstrained swing tells us which side of the standing
    // ankle to pass. Move back to its tangent line, never across it.
    const edge=shoe.p.clone().sub(support.p)
    edge.y=0
    edge.normalize()
    target.addScaledVector(edge,space-dx*edge.x-dz*edge.z)
   }
   const extra=room-target.clone().sub(support.p).dot(normal)
   target.addScaledVector(normal,clear(target)*clamp(extra,0,.061))
   const radius=target.clone().sub(at)
   if(radius.length()>reach+.068)target.copy(at).add(radius.setLength(reach+.068))
   // Over a long stride the foot is still behind the knee here.
   // Let it pass the hip before pulling it onto the landing arc.
   const pull=blend(.61+.15*w.lengthen,.925+.016*w.lengthen,u)
   shoe.p.x=lerp(shoe.p.x,target.x,pull)
   shoe.p.z=lerp(shoe.p.z,target.z,pull)
  }
 }
 // Clear the toe box of the old stance on turns and interrupted stops.
 if(u>.55){
  const edge=room-shoe.p.clone().sub(support.p).dot(normal)
  const avoid=blend(.027,.186,Math.abs(gapYaw))*blend(.55,.82,u)*(1-blend(.69,.89,Math.min(w.run,w.stride)))
  // Once past the toe the offset has already started to release.
  // Reapply only what the reach projection actually removed.
  const owed=Math.max(0,edge-Math.max(0,delta)*(1-nearField))
  shoe.p.addScaledVector(normal,Math.min(.143,owed)*clear(shoe.p)*avoid)
 }
 if(w.hull)w.keep(shoe.p,shoe,free)
 if(free>curve(w,.969,.849,.97)){
  // Brake horizontal motion before heel contact. The boot still
  // rolls about its contact patch while the ankle comes down.
  if(a.mark){
   const ease=blend(curve(w,.969,.849,.97),curve(w,.983,1.01,1.016),free)
   shoe.p.x=lerp(shoe.p.x,a.mark.x,ease)
   shoe.p.z=lerp(shoe.p.z,a.mark.z,ease)
  }
  (a.mark??=V()).copy(shoe.p)
 }
 shoe.yaw=headingYaw
 return w.direct?headingYaw:land
}

function rollStep(w,a,dt){
 const shoe=w.steps[a.i]
 const end=a.u+dt/a.time
 const u=a.u=Math.min(1,end+1e-12)
 const g=w.gait,r=a.run
 const free=Math.max(0,(u-a.off)/(1-a.off))
 const x=clamp((free-curve(w,.007,.009,.004))/(curve(w,.9974,1.011,.993)-curve(w,.007,.009,.004)),0,1)
 const t=Math.min(1,free/.347)
 const launch=(2.559+2.07259*w.effort)*w.lengthen*Math.max(0,a.push-.5)*.61
 const carry=launch*free*a.time*(1-t)**2/Math.max(.5,a.at.distanceTo(a.to))
 const pull=4*x*(1-x)
 const delay=curve(w,.0008,-.03995,0)+curve(w,-.0461,-.01308,0)*(x-.5)
 const trail=(delay+(.0885+w.effort*(-.026-.01429*(x-.5))+.1081*(x-.5)-.1723*((x-.5)**2-.025))*w.lengthen)*pull**3
 // The heel follows the thigh on a relaxed stride. Let the lower
 // leg pass late and skim forward below the knee, instead of
 // throwing a high front kick and driving the whole shoe down.
 const delayKnee=w.direct?curve(w,.05,.036,.008):curve(w,.026,.019,0)
 const draw=delayKnee*stridePulse(free,.06,.538,.563,.991)
 const sweep=carry-trail-draw+x*x*(3-2*x+curve(w,.3973,1.63662,.508)*(2*x-1)*(1-x)**2+w.effort*.09397*(1-x)**2)-.012*r*Math.sin(Math.PI*free)**2*blend(0,.44,free)
 // Ease the shin through the front of the arc. The correction peaks
 // at 3/4 swing and has zero velocity at both ends of the step.
 const weight=sweep-1.65*w.effort*free**6*(1-free)**2
 const size=clamp(a.at.distanceTo(a.to)/.95,.30,1.)
 w.predictStep?.(a,dt)
 // Toe-out belongs to an individual step. Straighten the toes while
 // airborne and keep the new angle through the whole support phase.
 shoe.splay=lerp(a.splay??.082,.082-.063*blend(.08,.83,r),blend(.05,.68,free))
 const direction=a.heading+(a.i?-1:1)*toeOut(shoe)
 const length=Math.max(0,(a.to.x-a.at.x)*Math.cos(direction)-(a.to.z-a.at.z)*Math.sin(direction))
 const travel=blend(.029,.415,length)
 const strike=a.strike=curve(w,.795,.79246,1.123)*lerp(g.heel,.207-.065*w.lengthen+.02*w.effort,r)*(.32+.68*size)*travel*(1-.84*(a.sillWeight||0))
 if(u<=a.off){
  shoe.push=a.raised=heelLoad(w,a.i,1+u,dt,a.raised??a.push)
  return false
 }
 shoe.push=0
 // Let the shin unfold over the lip on a descent. This leaves
 // time for the heel to lower without a late kick or a longer beat.
 const unfold=(a.sillDrop||0)*(.66-.145*r)*(1-weight)*blend(.283,.746,free)
 const land=passSupport(w,a,shoe,free,weight+unfold,strike,dt)
 if(u>=1){
  // Keep the world anchor and the rolling angle separate. Moving
  // this anchor through heel-strike makes the boot skate at rest.
  shoe.p.y=shoe.rest.y+shoe.footprint(0);shoe.yaw=land;shoe.roll=0
  shoe.contact=strike
  shoe.lower=curve(w,.139,.055,.035)
  shoe.heel=strike?Math.min(1,Math.max(0,1-(end-1)*a.time/shoe.lower)):0
  shoe.push=-strike*heelPitch(w,shoe.heel)/.48
  if(size>.32||w.stride>.08){
   const side=a.i?1:-1
   const force=clamp((.27+.31*w.stride+.214*r+.07*size)*g.load*
     (1+g.side*side+.043*Math.sin(w.age*2.49+g.lag)),.3,.96)
   w.sound('step',shoe.p,side,force,r*(.64+.36*w.lengthen))
  }
  return true
 }
 // Heel comes up first. Roll over the toe, pass the support ankle,
 // then set the heel down with the toe up. The flat planted shoe
 // stays in road space until it is its turn to swing.
 if(a.start==null){
  const prev=a.raised??a.push
  if(a.off){
   const top=heelLoad(w,a.i,1+u,dt,prev)
   const late=clamp((u-a.off)*a.time/dt,0,1)
   a.start=lerp(top,prev,late)*.48
   a.turn=(top-prev)*.48/dt
  }else{
   a.start=prev*.48
   a.turn=6.73*r+3.915*w.lengthen-1.38308*w.effort
  }
 }
 const goal=Math.max(a.start,curve(w,.922,1.12497,1.3597+.09602*w.effort)*size*travel)
 const width=curve(w,.331,.15719,.431)
 const arch=clamp(free/width,0,1)
 const slope=Math.min(2.98*Math.max(0,goal-a.start),a.turn*width*(1-a.off)*a.time)
 const toe=lerp(a.start,goal,blend(0,1,arch))+arch*(1-arch)**2*slope
 const unroll=blend(curve(w,.179,.221,.42),curve(w,.811,.87237,.84),free)
 shoe.roll=-toe*(1-unroll)+strike*blend(curve(w,.613,.60563,.737),curve(w,.941,.97687,.9095),free)*heelPitch(w,1+(1-u)*a.time/curve(w,.139,.055,.035))
 const lift=blend(0,.126,free)*(1-blend(.176,.516,free))
 const hi=curve(w,.0139,.011,.0229)*Math.sin(Math.PI*free)**1.35+(.012+.023*r)*lift+curve(w,.0021,.01433,.014)*(1-blend(.904,1,free))*blend(.66,.86,free)
 shoe.p.y=shoe.rest.y+shoe.footprint(shoe.roll)+Math.max(.00077,hi*size)
 const roll=shoe.footprint.travel(shoe.roll)*(1-.02044*w.effort*stridePulse(free,.21,.51,.76,.96)),heading=shoe.yaw+(a.i?-1:1)*toeOut(shoe)
 shoe.p.x+=roll*Math.cos(heading)
 shoe.p.z-=roll*Math.sin(heading)
 return false
}

function roundHigher(a,b,margin){
 const delta=Math.max(0,margin-Math.abs(a-b))
 return Math.max(a,b)+delta*delta/Math.max(.002,4*margin)
}

// During stance the planted sole carries the pelvis. A fixed downward
// bob made even the fully loaded leg look crouched, especially on boots.
export function balance(w,feet,center,hips,chest,look,floor){
 const b=w.figure,j=b.actor.joints,k=w.stride,r=w.run
 const landing=w.plantVelocity||w.velocity
 const fast=blend(.09,.73,k)
 const release=freeToe(w)
 // The trailing leg unloads while the new heel is coming down.
 // During flight both feet are free. The limiting leg still enforces
 // a small reserve for a soft landing, never an inverted knee.
 let ceiling=Infinity,limit=Infinity,forecast=Infinity
 for(const foot of feet){
  const i=foot.n
  const a=b.actor.lengths[i],c=b.actor.lengths[i+1]
  const gap=foot.foot.clone().sub(j[i][0].clone().applyMatrix4(b.m[0]))
  const ph=(w.phase+(foot.left?0:.5))%1
  const walkFlex=.082+.14*stridePulse(ph,.01,.086,.122,.269)+.134*stridePulse(ph,.423,.545,.575,.687)
  const runFlex=.135+.245*stridePulse(ph,.129,.256,.296,.475)+.127*stridePulse(ph,.46,.543,.572,.723)
  const flex=lerp(walkFlex,runFlex,r)
  const target=lerp(.100,flex,fast*(.69-.15*r))
  const height=Math.sqrt(Math.max(.018,a*a+c*c+2*a*c*Math.cos(target)-gap.x*gap.x-gap.z*gap.z))
  const which=+!foot.left
  const swing=w.landing?.i===which?w.landing:w.swing?.i===which?w.swing:null
  let h=height+gap.y
  // Between push-off and recovery the trailing foot has already
  // left the road. It mustn't pull the hips down for one last tick.
  if(which===release)continue
  if(!swing||swing.u<=swing.off){
   const supported=Math.sqrt(Math.max(.018,a*a+c*c+2*a*c*.99735-gap.x*gap.x-gap.z*gap.z))
   limit=Math.min(limit,supported+gap.y)
   // Near toe-off, a planted shoe may still face the previous
   // direction of travel. Estimate the remaining roll and shift
   // weight early when the new heading exhausts its reach.
   const toe=w.steps[which]
   if(toe.push>.85&&w.swing&&w.swing.flight>0&&r>.51){
    const twist=blend(.23,1.04,Math.abs(turn(w.yaw,toe.yaw)))
    const until=(1-w.swing.flight-w.swing.u)*w.swing.time
    const lead=clamp(until+.018,0,.068)
    const heading=toe.yaw+(foot.left?1:-1)*toeOut(toe)
    const peak=-.999-.188*w.lengthen
    const roll=toe.footprint.travel(peak)-toe.footprint.travel(-.48*toe.push)
    const dx=gap.x+roll*Math.cos(heading)-landing.x*lead
    const dz=gap.z-roll*Math.sin(heading)-landing.z*lead
    const leg=Math.sqrt(Math.max(.016,a*a+c*c+2*a*c*.99735-dx*dx-dz*dz))
    const extra=foot.base+toe.rest.y+toe.footprint(peak)-foot.foot.y
    const loss=supported-leg-extra-.002-3.9*lead*lead
    if(loss>0)forecast=Math.min(forecast,supported+gap.y-loss*twist)
   }
  }
  else{
   const remaining=swing.time*(1-swing.u)
   if(remaining>.14)continue
   const shoe=w.steps[which]
   const strike=swing.strike||0,pivot=shoe.footprint.travel(strike)
   const angle=swing.heading+(foot.left?1:-1)*toeOut(shoe)
   // On a pivot the predicted heel can be on the other side of the
   // support shoe. Follow the actual passing arc sooner so that the
   // hip has time to accept the load before the heel comes down.
   const turnIn=Math.abs(turn(swing.heading,swing.from))
   const pivoting=blend(.216,1.07,turnIn)*(1-blend(.42,.89,r))
   // At walking speed the shin is still unfolding late in the step.
   // Don't treat the toe as the planted heel before it comes forward.
   const settled=blend(.59-.19*pivoting,.928-.065*r-.211*pivoting,swing.u)
   const roll=shoe.footprint.travel(shoe.roll)
   const dx=gap.x+lerp(swing.to.x-foot.foot.x+pivot*Math.cos(angle),(pivot-roll)*Math.cos(angle),settled)-landing.x*remaining
   const dz=gap.z+lerp(swing.to.z-foot.foot.z-pivot*Math.sin(angle),(roll-pivot)*Math.sin(angle),settled)-landing.z*remaining
   const allowed=Math.sqrt(Math.max(.016,a*a+c*c+2*a*c*Math.cos(.165)-dx*dx-dz*dz))
   const arrivalY=swing.sill?.edge?lerp(foot.base,swing.sill.end,swing.sill.edge):foot.base
   const ground=lerp(floor+(swing.grade||0),arrivalY,settled)+shoe.rest.y+shoe.footprint(strike)
   const approach=gap.y+ground-foot.foot.y+allowed+.001+.045*blend(.067,.14,remaining)
   // Settle the hips early when even the destination heel is
   // near full extension. A turn can make the current free foot
   // look deceptively close until the last two frames.
   const hx=gap.x+swing.to.x-foot.foot.x+pivot*Math.cos(angle)-landing.x*remaining
   const hz=gap.z+swing.to.z-foot.foot.z+pivot*Math.sin(angle)-landing.z*remaining
   const over=hx*hx+hz*hz-dx*dx-dz*dz
   const brake=clamp((over-0.014)*.63,0,0.023)*blend(0,0.04,remaining)*0.67
   const arrival=blend(.37,.701,swing.u)*(1-blend(.062,.14,remaining))
   h=lerp(.016,Math.max(-.114,approach),arrival)
   // Preload an approaching heel before its ankle changes from a
   // target to a constraint. Keep time for the foot to roll flat.
   const away=(swing.to.x-foot.foot.x)*dx+(swing.to.z-foot.foot.z)*dz
   const drift=pivoting*arrival*blend(0,.043,remaining)*clamp(away*.85,0,.023)
   forecast=Math.min(forecast,h+.001+remaining*(.076+3.13*remaining)-drift-brake*arrival)
  }
  const smooth=Math.max(0,.016-Math.abs(ceiling-h))
  ceiling=Math.min(ceiling,h)-smooth*smooth/.064
 }
 // Ease the transfer through the hips when the support foot changes,
 // including a partial stride at a stop. Filter relative to the floor
 // and never rise above the reach of the loaded leg.
 const target=pelvisLevel(w)-center.y+floor
 const dt=w.age-w.recoveryAge
 const slowTarget=target*blend(.016,.26,k)
 const edge=Math.max(0,.011-Math.abs(ceiling-slowTarget))
 const sink=Math.max(0,slowTarget-ceiling)+edge*edge/.044
 const bias=dt>=0&&dt<.106?lerp(w.recoveryBias,sink,1-Math.exp(-24*dt)):sink
 const ideal=slowTarget-bias
 const step=dt>=0&&dt<.106?(.241+.207*r+.021*k)*dt+floor+w.recoveryHeight-center.y:1
 let correction=Math.min(limit,ideal,step)
 const last=w.recoveryHeight
 if(dt>0&&dt<.106){
  const before=w.recoilSpeed||0
  const next=(center.y+correction-floor-last)/dt
  const rate=3+6*r
  const change=clamp(next-before,-rate*dt,rate*dt)
  const ease=.89-blend(.47,.93,k)*.11
  correction=Math.min(limit,lerp(correction,floor+last+dt*(before+change)-center.y,ease))
  // A pivot can redirect the free foot while the hip is moving.
  // Apply the predicted load gradually without delaying contact.
  const reserve=last+floor-center.y+dt*Math.max(-.439-.044*r,before-(13+7*blend(.007,.025,last+floor-center.y-forecast))*dt)
  correction=Math.min(correction,Math.max(forecast,reserve))
  // When a wall stops a running foot in flight, the heel itself is
  // drawn back under the body. Don't dive after the old target.
  const arrested=blend(.48,2.47,landing.distanceTo(w.velocity))*blend(.6,.95,r)
  correction+=arrested*Math.max(0,Math.min(limit,last+floor-center.y-.45*dt)-correction)
  const applied=(center.y+correction-floor-last)/dt
  w.recoilSpeed=Math.max(applied,-.384-.088*r)
 }else if(dt)w.recoilSpeed=0
 center.y+=correction
 w.recoveryBias=bias
 w.recoveryHeight=center.y-floor
 w.recoveryAge=w.age
 b.spine(center,hips,chest,look)
 // Once the toe has left the ground the shank folds beneath the
 // thigh. Unfold through the shin, allowing the ankle to descend with
 // the heel. Only free feet follow the arc; a planted sole cannot slide.
 for(const foot of feet){
  const step=foot.left?0:1
  const air=w.swing?.i===step?w.swing:w.landing?.i===step?w.landing:null
  if(step===release){
   const i=foot.n,a=b.actor.lengths[i],c=b.actor.lengths[i+1]
   const gap=foot.foot.clone().sub(j[i][0].clone().applyMatrix4(b.m[0]))
   const h=Math.sqrt(Math.max(.017,a*a+c*c+2*a*c*Math.cos(.162)-gap.x*gap.x-gap.z*gap.z))
   foot.foot.y+=Math.max(0,-h-gap.y)
   continue
  }
  if(!air||air.u<=air.off)continue
  const A=air.u,G=w.steps[step],i=foot.n
  const a=b.actor.lengths[i],c=b.actor.lengths[i+1]
  const gap=foot.foot.clone().sub(j[i][0].clone().applyMatrix4(b.m[0]))
  const rest=curve(w,.124,.15994,.1502+.1267*w.effort),apex=curve(w,.493,.47286,.5915-.039*w.effort),extend=curve(w,.951,.98281,.966-.03528*w.effort)
  // Accentuate the passing pose: the knee leads and the heel folds
  // up as the hands pass the hips. Ease out early enough that the
  // shin can unfold into contact without kicking the pavement.
  const walk=(1.057-rest)*stridePulse(A,.022,.429,apex,extend)
  const trail=(curve(w,.217,.33835,.4647+.02187*w.effort)-rest)*(1-blend(.008,.27,A))
  const peak=curve(w,1.567,1.564,1.943+.141*w.effort)
  const recover=(peak-rest)*w.gait.fold*stridePulse(A,curve(w,-.112,-.0199,.0566-.00473*w.effort),curve(w,.504,.428,.547-.024*w.effort),apex,extend)
  // Start accepting the load just before the heel touches down.
  const pulse=rest+lerp(walk,trail+recover,r)+.072*w.effort*blend(.89,1,A)
  const flex=lerp(.105,pulse,fast*blend(air.off-.202,air.off+.112,A))
  const H=Math.sqrt(Math.max(.017,a*a+c*c+2*a*c*Math.cos(flex)-gap.x*gap.x-gap.z*gap.z))
  const minY=foot.base+G.rest.y+G.footprint(G.roll)
  // Keep enough clearance to roll the boot through, then gradually
  // hand the height back to the unfolding knee. Blend the two limits
  // near their intersection, where a hard maximum jerks the ankle.
  const arc=minY+curve(w,.0119,.02483,.0114)*fast*Math.sin(Math.PI*A)**1.39
  const stop=foot.foot.y-gap.y-H
  const early=curve(w,.015,.008,.002)*fast*stridePulse(A,.388,.668,.894,.98)
  const target=roundHigher(stop,arc,early)
  const motion=fast*blend(air.off,air.off+.091,A)*(1-blend(curve(w,.7665,.896,.771+.119*w.effort),1,A))
  const path=lerp(foot.foot.y,target,motion)
  const edge=curve(w,.008,.0084,.018)*fast*blend(.72,curve(w,.956,1,.787),A)
  foot.foot.y=roundHigher(stop,path,edge)
 }
}

// The planted ankle can still face the old direction while the
// walker changes course. Keep the weight over the two shoes for
// the transfer. Use the physics clock, including between draws.
export function carryTurn(w,dt){
 const left=w.steps[0],right=w.steps[1]
 const offset=w.supportShift??=V(),rate=w.supportRate??=V()
 const pivot=Math.max(Math.abs(turn(left.yaw,w.yaw)),Math.abs(turn(right.yaw,w.yaw)),
   w.direct?.098*Math.abs(w.twistRate):0)
 if(pivot<.16&&offset.lengthSq()+rate.lengthSq()<1e-9)return
 const c=Math.cos(w.yaw),s=Math.sin(w.yaw)
 const x=.5*(left.p.x+right.p.x)-w.pos.x,z=.5*(left.p.z+right.p.z)-w.pos.z
 const side=x*s+z*c,along=x*c-z*s
 const weight=blend(.16,.72,pivot)*blend(.017,.078,Math.abs(side))*blend(.07,.33,w.stride)
    *(1-.68*(w.people?.tight||0))
 const target=V(s*side+c*along*.46,0,c*side-s*along*.46).clampLength(0,.063).multiplyScalar(weight)
 const spring=25
 const d=offset.clone().sub(target),fall=Math.exp(-spring*dt)
 const v=rate.addScaledVector(d,spring)
 offset.copy(target).addScaledVector(d,fall).addScaledVector(v,fall*dt)
 rate.multiplyScalar(1-spring*dt).addScaledVector(d,-spring).multiplyScalar(fall)
}
