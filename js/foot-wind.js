// Foot traffic sees the same squalls, lull in the eye, and reversal
// as the cars and foliage. Quantities here are in the parked car frame.
import * as T from '../lib/three.module.min.js'
import {windDir,openness,gustAt} from './climate.js'
const {clamp,smoothstep:rise}=T.MathUtils
const {sin,cos,abs}=Math
const v=()=>new T.Vector3()

// Travel of the free ends (m), stiffness, how much to lean into a
// head wind / across the road, shoulder to lead with, habitual gesture.
const profiles={
 tsubame:[.040,31,1.07,.97,-.12,'strap'],
 shihu:  [.028,28,.84,.91,.21,'apron'],
 kitsune:[.075,21,1.04,1.19,.16,'fringe'],
 mikado: [.038,26,1.18,1.02,-.17,'glasses'],
 rusa:   [.011,36,.77,.72,-.23,'cuff'],
 okami:  [.014,32,.92,.86,.15,'collar']
}

export class FootWind{
 constructor(id){
  const [length,hz,lean,bank,lead,touch]=profiles[id]
  Object.assign(this,{length,hz,lean,bank,lead,touch})
  this.x=this.z=this.air=this.storm=this.front=this.side=this.press=this.drag=0
  this.wave=this.quick=this.swirl=0
  this.dir={x:0,z:0}
  this.tuft=id==='tsubame'?1:id==='mikado'?.68:id==='kitsune'?-1:0
  this.fringe=id==='rusa'?.29:id==='okami'?.24:id==='shihu'?.54:id==='mikado'?.74:1
  this.cross=this.shake=this.rake=this.draft=this.lastSpeed=0
  // Two short chains of angular springs, one on either side of the
  // head. They move a patch of hair together, not each vertex at random.
  this.wake=new Float64Array(4)
  this.spin=new Float64Array(4)
  this.flare=this.rolling=0
  this.ends=[0,1,2].map(i=>({p:v(),v:v(),rate:hz*[1,.91,.79][i],angle:0,spin:0,load:0,bend:0}))
  // One angular patch per 30 degrees, shared by the parent locks,
  // their forks and the nibs. Velocities live in the parked-car frame.
  this.patches=Array.from({length:12},(_,i)=>{
   const a=i*Math.PI/6,c=cos(a),s=sin(a)
   const side=.65+.35*abs(s)
   const k=hz*(.82+.16*sin(i*3.71)+.08*c)
   return {point:v().set(c*.102-.014,.057,-s*.105),n:v().set(c,.19,-s).normalize(),
    at:v(),velocity:v(),offset:v(),speed:v(),k,limit:Math.min(.036,length*.53)*side,
    bend:clamp(length*13,.20,1)*(.85+.15*side)}
  })
  this.crownReady=false
  this.next=v();this.delta=v();this.gain=v();this.breath=v();this.rotation=new T.Quaternion()
 }
 sample(w,sky,shelter,time){
  const t=w.view.track,kit=t?.kit||w.view.kit||{},g=sky.g||0
  const sea=!!(kit.sea||kit.coast?.length||kit.id==='suhua')
  const open=t?.n&&t.tl&&t.tr&&t.types?
   openness(t)[clamp((w.roadS??w.lo?.s??w.car.s??0)|0,0,t.n-1)]:1
  const outside=(1-clamp(shelter,0,1))*Math.min(1,open)
  const d=this.dir
  if(t?.th_&&(g||sea))windDir(t,sky,time,d)
  else{
   d.x=sky.turn<0?.83:-.83
   d.z=sky.turn<0?-.56:.56
  }
  const p=w.body
  const age=w.age-.16*(p?d.x*p.x+d.z*p.z:0)
  const breeze=.46+.26*sin(.53*age)+.18*sin(1.31*age+1.7)+.10*sin(2.7*age+.4)
  const a=outside*clamp(.38*g+.76*gustAt(time,g),0,1.06)
  this.storm=a
  this.air=a+(1-Math.min(1,g))*outside*(.22+.78*breeze)*(sea?.197:.065)
  const e=w.space.elements
  this.x=(d.x*e[0]+d.z*e[2])/Math.max(.5,Math.hypot(e[0],e[2]))
  this.z=(d.x*e[8]+d.z*e[10])/Math.max(.5,Math.hypot(e[8],e[10]))
 }
 // A gust first catches the loose part behind the ear. Its curl
 // reaches the free tip a fraction later, overshoots and drops back.
 // The lower, heavier layer trails the surface. Integrate at the same
 // substeps as the body, even on a 20 Hz display.
 billow(t,dt,head,side,wind){
  const a=this.wake,b=this.spin
  const gale=rise(wind,.38,.93)*rise(head+.56*abs(side),0,.87)
  if(!gale&&!this.rolling)return
  const phase=7.71*t+1.09*sin(2.14*t)+.48*sin(4.07*t)
  const curl=.84*sin(phase)+.33*sin(12.92*t+.71)
  const eddy=.41*sin(10.49*t+.65)+.24*sin(18.13*t)
  const rate=this.hz+3
  let high=0
  for(let i=0;i<4;i++){
   const hand=(i%2)*2-1,tip=i>=2
   const target=tip?a[i-2]:
    gale*(curl+hand*eddy-.25)*(.97-.18*hand*side)
   const frequency=rate*(tip?.705:1.14)
   b[i]+=dt*frequency*(frequency*(target-a[i])-(tip?1.07:1.45)*b[i])
   a[i]+=dt*b[i]
   high=Math.max(high,abs(a[i]),abs(b[i])/frequency)
  }
  this.rolling=high
  if(!gale&&high<.00005){
   a.fill(0);b.fill(0)
   this.flare=this.rolling=0
  }else this.flare=.5*(a[0]+a[1])
 }
 advance(w,dt){
  const air=w.leaving?rise(w.exitTime,1.81,2.81):
    w.enter?1-rise(w.elapsed,1.61,2.42):1
  const t=w.age,c=cos(w.yaw),s=sin(w.yaw),beat=w.beat
  const {x,z,storm}=this
  // The moving shoulders turn under a steady wind. Windward lean
  // releases smoothly before reaching for the door or passing people.
  const free=w.enter?0:(1-w.portrait)*(1-.76*(w.people?.tight||0))*
    rise(w.pos.distanceToSquared(w.start),.32,2.3)
  const k=1-Math.exp(-dt*6.1)
  const gust=free*storm
  this.press+=(gust-this.press)*k
  this.front+=(gust*(c*x-s*z)-this.front)*k
  this.side+=(gust*(s*x+c*z)-this.side)*k
  this.drag=clamp(.052*this.press-.23*Math.min(0,this.front)+.085*abs(this.side),0,.29)

  // Relative flow while running, lift and rebound on each contact.
  // Integrate the ends in one frame even when the head turns quickly.
  const flow=this.air*air,speed=w.enter?0:w.velocity.length()
  const spring=Math.min(1,speed/6.4),flick=sin(2*beat-.82*w.run)
  const drive=speed*(.055+.021*flick)
  const bank=spring*(.118*sin(beat-.46)+.173*w.anticipation)
  const surge=flow*(1+.115*sin(13*t)+.131*sin(21*t+.7))
  const u=x*surge-c*drive+s*bank,h=z*surge+s*drive+c*bank
  const lift=flow*(.32+.19*sin(16*t)) + spring*(.22+.23*flick)
  // The parting stays put. A headwind gets under loose bangs, a
  // tailwind flattens them. Keep a little flutter in a crosswind.
  const head=flow*(s*z-c*x)
  const rush=clamp(speed*(.132+.041*(1-rise(speed,3.6,8)))+head,0,1.25)
  const lateral=flow*(s*x+c*z)
  this.billow(t,dt,head,lateral,storm*air)
  const blow=this.fringe*(1.15*rise(rush,0,1.27)+.36*abs(lateral))*(1+.115*this.flare)
  const gale=clamp(.63*flow+.51*rush+.52*spring,0,1)
  this.wave+=(this.fringe*gale-this.wave)*(1-Math.exp(-dt*10))
  this.quick=(this.quick+dt*(104+6.71*sin(3.24*t)+5.4*flick))%(2*Math.PI)
  // The slower half-frequency in both shaders also has to wrap.
  this.swirl=(this.swirl+dt*(17+6.8*sin(2.42*t)+6.6*spring))%(4*Math.PI)
  // Hair parts to the windward side, then follows the step. After
  // braking, inertia briefly carries the longer tips past the brow.
  const stop=clamp((this.lastSpeed-speed)/(dt||1),0,9)
  this.lastSpeed=speed
  const spill=flow*(s*x+c*z)+gale*(.64*sin(beat+1)+.32*sin(16*t)+.26*sin(8.49*t))
  this.shake+=dt*24*(24*(this.fringe*spill-this.cross)-1.1*this.shake)
  this.cross+=dt*this.shake
  this.draft+=dt*16*(16*(this.fringe*stop*.084-this.rake)-1.15*this.draft)
  this.rake+=dt*this.draft
  for(let i=0;i<3;i++){
   const end=this.ends[i],{p,v:b,rate}=end
   const swirl=flow*(.149*sin((14+i)*t+i*2.7)+.12*sin(24*t-1.9*i))
   const wiggle=spring*(.25*sin(2*beat-1.18*i)+.12*sin(beat-1.36*i))
   const l=this.length*(i===2?1:.91)
   const ax=(u+z*swirl+.21*s*wiggle)*l
   const ay=(lift+swirl+.43*wiggle)*l
   const az=(h-x*swirl+.21*c*wiggle)*l
   const r=dt*rate
   b.x+=r*(rate*(ax-p.x)-1.26*b.x)
   b.y+=r*(rate*(ay-p.y)-1.26*b.y)
   b.z+=r*(rate*(az-p.z)-1.26*b.z)
   p.addScaledVector(b,dt).clampLength(0,1.21*l)
   const flutter=.33*sin(2*beat-.63*w.run-1.02*i)+.19*sin((16+i)*t+1.83*i)
   // Front, lining and rear locks do not all catch the same gust.
   // Let the outer layer fall back first when turning out of the wind.
   end.load+=(blow-end.load)*(1-Math.exp(-dt*36/(1+1.48*i)))
   const goal=end.load*(1+flutter)+this.fringe*swirl
   const freq=rate+2
   end.spin+=dt*freq*(freq*(goal-end.bend)-1.24*end.spin)
   end.bend+=dt*end.spin
   // Decelerate through full extension without a hard cutoff.
   const high=Math.max(0,end.bend-1.12)
   end.angle=end.bend-high*high/(.49+high)
  }
 }
 torso(w,hips,chest,head,q){
  if(this.press<.001)return
  const {front,side,press,lead}=this
  const brace=press*this.flare
  const power=press*(1-.48*w.lengthen)
  const forward=(.174*Math.min(0,front)+.075*Math.max(0,front)-.055*press)*this.lean*(1-.45*w.lengthen)
  const across=-side*.152*this.bank
  const turn=.151*side+lead*power
  hips.multiply(q(.19*across,.21*turn,.23*forward))
  chest.multiply(q(across,turn+.023*lead*brace,forward-.015*brace))
  head.multiply(q(across*.42,-.093*side+.37*lead*power,-.146*press+.036*front-.025*brace))
 }
 #inertia(matrix,U,dt){
  if(!(dt>0))return
  const ok=this.crownReady&&dt<=.103
  const steps=Math.min(16,Math.ceil(144*dt)),h=dt/steps
  const {next,delta,gain,breath,rotation}=this
  const viscosity=1-Math.exp(-23*dt),clusters=U.tuft.value
  rotation.setFromRotationMatrix(matrix).invert()
  for(let i=0;i<12;i++){
   const {point,at,n,velocity,offset,speed,bend,limit,k}=this.patches[i]
   const out=clusters[i]
   next.copy(point).applyMatrix4(matrix)
   if(!ok||next.distanceToSquared(at)>.36){
    velocity.set(0,0,0);offset.set(0,0,0);speed.set(0,0,0)
    at.copy(next);out.set(0,0,0)
    continue
   }
   // Filter before differencing so a small correction at the ankle
   // cannot throw a tuft forward or amplify noise at short timesteps.
   delta.subVectors(next,at).multiplyScalar(1/dt).clampLength(0,12)
   delta.sub(velocity).multiplyScalar(viscosity)
   velocity.add(delta);at.copy(next)
   speed.addScaledVector(delta.clampLength(0,51*dt),-.20*bend)
   breath.copy(this.ends[i===0?0:i<=3||i>9?1:2].p)
   gain.copy(breath).multiplyScalar(k*k*.115).addScaledVector(velocity,-.31*bend)
   const drag=Math.exp(-1.32*k*h)
   for(let j=0;j<steps;j++){
    speed.addScaledVector(gain,h).addScaledVector(offset,-h*k*k).multiplyScalar(drag)
    offset.addScaledVector(speed,h)
   }
   // Keep the tangential part of the displacement, with a soft stop
   // at the surface. A trailing tuft must not sink through an ear.
   out.copy(offset).applyQuaternion(rotation)
   out.addScaledVector(n,-Math.min(0,out.dot(n))).clampLength(0,limit)
  }
  this.crownReady=true
 }
 hair(w,dt){
  const {head,U}=w.figure,e=head.matrix.elements
  this.#inertia(head.matrix,U,dt)
  // The high-frequency accent takes 3–4 frames at 60 Hz. Suppress
  // the fast part on slower displays so it cannot play backwards.
  U.billow.value.fromArray(this.wake)
  U.sweep.value.set(clamp(this.cross,-1,1),this.rake,.15*this.wave+.63*this.ends[0].angle+.25*this.ends[1].angle,this.tuft)
  U.ripple.value.set(this.wave,this.swirl,this.quick,1-rise(dt,.017,.0295))
  for(let i=0;i<3;i++){
   const {x,y,z}=this.ends[i].p
   const m=i===0?U.locksL:i===1?U.locksR:U.locksBack
   m.value.set(e[0]*x+e[1]*y+e[2]*z,e[4]*x+e[5]*y+e[6]*z,e[8]*x+e[9]*y+e[10]*z)
   U.forelock.value.setComponent(i,this.ends[i].angle)
  }
 }
}
