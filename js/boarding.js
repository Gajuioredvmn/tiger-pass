// Optional single-player walk-up. All poses and controls live in the
// parked car's coordinate system, independent of the road's heading.
import * as T from '../lib/three.module.min.js'
import {Figure} from './driver-model.js'
import {driverFit} from './seated-driver.js'
import {DriverDoor,onDoor} from './car-door.js'
import {VCOM} from './glsl.js'
const V=(...a)=>new T.Vector3(...a)
const q=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'))
const {clamp,lerp}=T.MathUtils
const blend=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
const tau=2*Math.PI
const turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))
const style={
 tsubame:{speed:1.56,stride:.60,swing:.18,slope:.055,ajar:.393},
 shihu:  {speed:1.31,stride:.52,swing:.14,slope:.027,ajar:.356},
 kitsune:{speed:1.25,stride:.57,swing:.11,slope:.048,ajar:.373},
 mikado: {speed:1.48,stride:.63,swing:.17,slope:.022,ajar:.459},
 rusa:   {speed:1.41,stride:.62,swing:.15,slope:.029,ajar:.482},
 okami:  {speed:1.18,stride:.52,swing:.12,slope:.078,ajar:.425}
}
// Camera azimuth, head yaw and facial controls sampled from each
// rig's artwork pose (frame 510). The straw hat stays off in the car.
export const artwork={
 tsubame:{az:-.228,up: .012,yaw: .030,roll: .014,nod:0,   gaze:-.78,blink:0,jaw:0},
 shihu:  {az: .468,up:-.062,yaw:-.138,roll:-.017,nod:.002,gaze: .46,blink:.55,jaw:0},
 kitsune:{az:-.352,up: .006,yaw: .101,roll:-.037,nod:.012,gaze:-.79,blink:0,jaw:0},
 mikado: {az: .247,up:-.067,yaw:-.032,roll: .036,nod:.014,gaze: .77,blink:0,jaw:.7},
 rusa:   {az: .539,up:-.078,yaw:-.056,roll: .015,nod:.016,gaze: .88,blink:0,jaw:0},
 okami:  {az: .605,up:-.013,yaw:-.012,roll:-.023,nod:.036,gaze: .84,blink:0,jaw:0}
}
const finish=4.28
// Weight moves back to let the door pass, then to the foot by the
// sill. Only after the far foot is on the floor can the near one lift.
const backL=[.30,.77],backR=[.77,1.15],plant=[1.15,1.61]
const enterR=[1.61,2.45],enterL=[2.46,3.32]
const cues=[[.39,'latch'],[backL[1],'step',-1],[backR[1],'step',1],
 [plant[1],'step',-1],[enterR[1],'mat',1],[2.49,'seat'],[3.75,'close']]

// A contact patch follows each planted foot, fading as the sole lifts.
function contact(){
 const g=new T.PlaneGeometry(.52,.29)
 const mat=new T.RawShaderMaterial({
  glslVersion:T.GLSL3,transparent:true,depthWrite:false,
  blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
  blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
  uniforms:{opacity:{value:.6}},polygonOffset:true,polygonOffsetUnits:-2,
  vertexShader:VCOM+`in vec3 position;in vec2 uv;out vec2 st;
    void main(){st=uv*2.-1.;place((modelMatrix*vec4(position,1.)).xyz);}`,
  fragmentShader:`precision highp float;in vec2 st;uniform float opacity;out vec4 col;
    void main(){float f=max(0.,1.-dot(st,st));col=vec4(.004,.006,.009,opacity*f*f);}`
 })
 const plane=new T.Mesh(g,mat)
 plane.rotation.order='YXZ';plane.rotation.x=-Math.PI/2
 return plane
}

export class Boarding{
 constructor(view,actor,event=()=>{}){
  this.view=view
  const cv=this.car=view.cars[0]
  this.style=style[cv.id]
  this.art=artwork[cv.id]
  this.event=event
  this.door=new DriverDoor(cv)
  const d=this.door.spec
  this.start=V(d.handle.x-.184,0,-d.width-.422)
  this.end=driverFit(cv,actor)
  this.figure=new Figure(actor,view.sh)
  this.group=new T.Group()
  this.group.matrixAutoUpdate=false
  this.ground=[contact(),contact()]
  this.group.add(this.figure.g,...this.ground)
  view.scene.add(this.group)
  this.pos=V(-3.26,0,-1.65)
  this.velocity=V()
  this.input=V()
  this.age=this.phase=this.stride=this.yaw=this.elapsed=this.angle=0
  this.auto=this.enter=this.done=this.inspecting=false
  this.portrait=this.orbit=this.zoom=this.viewAge=0
  this.steps=[7,13].map(i=>({
   rest:actor.joints[i][0].clone(),p:actor.joints[i][0].clone().add(this.pos),yaw:0,roll:0
  }))
  this.next=1
  this.swing=null
  cv.walker=this.figure.g
  this.figure.skin.layers.enable(1);this.figure.head.layers.enable(1)
 }
 // Project each planted sole onto the actual bank and gradient at the
 // starting line. The suspended car body is not the pavement.
 floor(x,z){
  const road=this.view.track
  if(!road)return 0
  const m=this.car.body.matrixWorld,p=V(x,0,z).applyMatrix4(m)
  const k=road.locate(p.x,p.z,road.start,{})
  const ground=road.pos(k.s,k.d)
  return (ground.y-p.y)/m.elements[5]
 }
 get near(){
  return this.pos.distanceTo(this.start)<.83
 }
 move(forward,side){
  if(this.enter)return
  this.input.set(forward,0,side).clampLength(0,1)
  if(this.input.length()<=.15)this.waitReleased=false
  else if(!this.waitReleased)this.auto=false
 }
 inspect(){
  if(this.done||this.enter||this.auto)return
  this.inspecting=!this.inspecting
  if(this.inspecting&&this.portrait===0)this.orbit=this.zoom=this.viewAge=0
  this.waitReleased=true
 }
 use(){
  if(this.done||this.enter)return
  this.inspecting=false
  this.auto=true
  this.waitReleased=true
 }
 skip(){
  this.done=true
 }
 sound(name,point){
  this.event(name,point.clone().applyMatrix4(this.car.body.matrixWorld))
 }
 step(dt){
  if(this.done)return
  // Resolve a close turn and a target stop consistently at low FPS.
  while(dt>1e-7){
   const tick=Math.min(dt,1/90)
   this.advance(tick);dt-=tick
  }
 }
 advance(dt){
  this.age+=dt
  if(this.enter){
   const last=this.elapsed
   const t=this.elapsed+=dt
   for(const [time,cue,side] of cues){
    if(last>=time||t<time)continue
    const at=side?this.ground[+(side>0)].position.clone().add(V(0,cue==='mat'?.2:0,0)):
     cue==='seat'?this.end.clone().add(V(0,-.57,0)):onDoor(this.door.spec,this.door.spec.handle,this.angle)
    this.sound(cue,at)
   }
   this.done=t>=finish
   return
  }
  const {style:s,velocity:v,pos:p}=this
  this.portrait=clamp(this.portrait+dt*(this.inspecting?1.18:-1.45),0,1)
  if(this.portrait>0)this.viewAge+=dt
  // The portrait shares the same driver and street. Lock the walking
  // stick to the lens until the camera is safely behind us again.
  if(this.inspecting&&!this.waitReleased){
   this.orbit=clamp(this.orbit+this.input.z*dt*1.81,-1.51-this.art.az,1.50-this.art.az)
   this.zoom=clamp(this.zoom+this.input.x*dt*1.51,-1.83,.40)
  }
  const target=this.portrait>0?V():this.auto?this.start.clone().sub(p).multiplyScalar(3.75).clampLength(0,1):this.input
  const r=target.length()
  // Slide the last half-step up to the lock. A centimetre of travel
  // past the mark must not make the driver turn and face backwards.
  let heading=r>.04?Math.atan2(-target.z,target.x):this.auto||this.portrait>0?0:this.yaw
  if(this.auto)heading*=blend(.08,.47,p.distanceTo(this.start))
  this.yaw+=clamp(turn(this.yaw,heading)*(1-Math.exp(-10*dt)),-3.94*dt,3.94*dt)
  v.lerp(target.clone().multiplyScalar(s.speed*(.22+.78*Math.max(0,Math.cos(turn(this.yaw,heading))))),1-Math.exp(-12*dt))
  // Ease the pelvis towards the planted heel before pivoting on a
  // direction change. Allow a longer reach only while the heel is up.
  for(const shoe of this.steps){
   const offset=shoe.rest.clone().applyQuaternion(q(0,this.yaw,0)).add(p).sub(shoe.p)
   const lift=Math.max(0,-offset.y)
   offset.y=0
   const len=offset.length(),pull=v.dot(offset)
   if(pull>0&&len>.25){
    const ease=blend(.25+lift,.377+1.4*lift,len)
    v.addScaledVector(offset,-ease*pull/(len*len))
   }
  }
  const x=p.x,z=p.z
  p.addScaledVector(v,dt)
  // The starting grid is shared with the other parked car. Leave
  // clearance for both mirrors even if both cars wear the wide kit.
  p.x=clamp(p.x,-4.15,2.48)
  p.z=clamp(p.z,-2.61,-1.14-.16*(1-blend(.12,.54,Math.abs(p.x-.52))))
  const length=Math.hypot(p.x-x,p.z-z)
  this.stride+=(Math.min(1,length/(dt*s.speed))-this.stride)*(1-Math.exp(-14*dt))
  const parked=this.auto&&this.portrait===0&&p.distanceTo(this.start)<.013&&v.length()<.08&&Math.abs(turn(this.yaw,0))<.04
  if(parked){p.copy(this.start);this.yaw=0;v.setScalar(0)}
  const travel=parked?V():V(p.x-x,0,p.z-z).multiplyScalar(1/dt)
  this.walk(dt,travel)
  if(parked&&!this.swing&&this.steps.every(h=>h.p.distanceTo(h.rest.clone().add(p))<.012)){
   this.stride=0
   this.enter=true
  }
 }
 // Plant one shoe in road space. Recompute only the airborne destination
 // when accelerating or turning. Freeze it just before heel strike.
 walk(dt,v){
  const {steps,pos,style:s,yaw}=this
  const speed=v.length(),pace=s.stride/s.speed
  const walking=speed>.085
  const aim=(shoe,lead)=>{
   const at=shoe.rest.clone()
   at.z*=1-.27*clamp(speed/s.speed,0,1)
   at.applyQuaternion(q(0,yaw,0)).add(pos)
   if(walking)at.addScaledVector(v,Math.min(.59/speed,lead+.44*pace))
   at.z=Math.min(at.z,-this.door.spec.width-.14)
   return at
  }
  if(!this.swing){
   let i=this.next
   if(!walking){
    // A stop can fall halfway through a stride. Bring each foot under
    // its hip in turn, including after an in-place change of heading.
    const errors=steps.map(h=>Math.max(aim(h,0).distanceTo(h.p),.063*Math.abs(turn(h.yaw,yaw))))
    if(Math.max(...errors)<.012)return
    if(errors[i]<.012)i=1-i
   }
   const shoe=steps[i],at=shoe.p.clone()
   const lead=speed>.001?steps[1-i].p.clone().sub(pos).dot(v)/speed:0
   const behind=pos.clone().sub(at).dot(v)/Math.max(speed,.001)
   const time=walking?clamp(.51*pace+lead/s.speed,.25+.10*blend(.12,.36,behind),pace):.24
   this.swing={i,time,u:0,at,from:shoe.yaw,heading:yaw,to:aim(shoe,time)}
  }
  const a=this.swing,shoe=steps[a.i]
  const u=a.u=Math.min(1,a.u+dt/a.time)
  const follow=(1-blend(.56,.91,u))*(1-Math.exp(-22*dt))
  a.to.lerp(aim(shoe,(1-u)*a.time),follow)
  a.heading+=turn(a.heading,yaw)*follow
  const weight=blend(0,1,u)
  const size=clamp(a.at.distanceTo(a.to)/.95,.30,1.)
  shoe.p.lerpVectors(a.at,a.to,weight)
  // A sharp turn can send the travelling shoe across the other
  // ankle. Arc around it rather than sliding the support foot.
  const facing=q(0,yaw+.38*turn(yaw,steps[1-a.i].yaw),0)
  const along=V(1,0,0).applyQuaternion(facing)
  const across=V(0,0,a.i?1:-1).applyQuaternion(facing)
  const gap=shoe.p.clone().sub(steps[1-a.i].p)
  const arc=(1-blend(.145,.39,Math.abs(gap.dot(along))))*blend(0,.37,u)
  shoe.p.addScaledVector(across,arc*clamp(.152-gap.dot(across),0,.32))
  shoe.p.y+=.104*size*Math.sin(Math.PI*u)
  shoe.yaw=a.from+turn(a.from,a.heading)*weight
  shoe.roll=-.18*Math.sin(tau*u)*size
  this.phase=(a.i===1?0:.5)+u*.5
  if(u>=1){
   if(size>.32||walking)this.sound('step',shoe.p)
   this.swing=null
   this.next=1-a.i
  }
 }
 // Track the door handle until the hinge carries the door through
 // the final part of the swing. The off-side foot crosses the sill
 // first. Do not start drawing in the near foot until the seat takes
 // the driver's weight.
 pose(){
  const f=this.figure,j=f.actor.joints,d=this.door.spec
  const {age,phase,stride:k,style:s}=this
  const t=this.enter?this.elapsed:0,e=(a,b)=>blend(a,b,t)
  const reach=e(.02,.42),pull=e(.4,1.28),back=e(.32,1.02)
  const face=e(1.02,1.83),step=e(1.28,2.04),duck=e(1.36,2.36)
  const inSeat=e(1.77,2.99),draw=e(...enterL),rest=e(3.12,3.91)
  const settle=e(2.4,2.6)*(1-e(2.6,2.84))
  // The short driver takes up more of the swing while sitting down.
  // Set the clearance at the seated reach. Driving the door directly
  // from the moving shoulder used to make it bounce as the hips dipped.
  const angle=pull*lerp(.995,s.ajar,e(1.81,2.84))*(1-e(3.03,3.78))
   +.009*e(3.78,3.84)*(1-e(3.84,3.96))
  const sway=-k*Math.sin(tau*phase),swing=k*Math.cos(tau*phase)
  const bend=reach*(1-.76*face),tuck=duck*(1-e(2.50,3.04))
  const yaw=this.yaw-.12*reach-.80*face+.92*inSeat
  const strideQ=q(0,this.yaw,0)
  const breathe=.0026*Math.sin(age*3.7)
  const hips=q(.027*sway,yaw+.07*swing,.074*inSeat-.09*tuck)
  const chest=q(.024*sway+.14*bend-.22*draw*(1-rest),yaw-.12*swing+.25*reach*(1-step),
   -.013-s.slope*k-.24*bend-.50*tuck+.119*inSeat)
  const portrait=blend(.2,1,this.portrait)
  // Let the first expression be readable as the camera arrives.
  // Release it into an idle glance when the player starts orbiting.
  const art=this.art
  const hold=portrait*(1-blend(2.14,3.06,this.viewAge))*(1-blend(.09,.85,Math.abs(this.orbit)))
  const scan=lerp(.14*Math.sin(age*1.6)*(1-reach)*(1-k)*(1-.72*portrait)
   +portrait*(art.yaw-.065*this.orbit),art.yaw,hold)
  const look=q(art.roll*hold-.03*reach-.03*sway,yaw+scan-.34*reach*(1-inSeat)+.35*draw*(1-rest)+.13*rest,
   lerp(-.044,art.nod,hold)-.24*reach*(1-inSeat)-.14*tuck-.02*swing)
  const crouch=clamp(.6*(j[14][0].y-d.handle.y-.376),.048,.138)
  const center=this.pos.clone()
  center.x-=.12*back-.17*face
  center.z-=.391*back-.405*step
  center.add(V(.024*k,0,.032*sway).applyQuaternion(strideQ))
  center.y=this.floor(center.x,center.z)+breathe-.014-.041*k*Math.pow(Math.cos(tau*phase),2)-crouch*bend-.147*duck
  center.x=lerp(center.x,this.end.x-j[0][0].x,inSeat)
  center.z=lerp(center.z,this.end.z,inSeat)
  f.spine(center,hips,chest,look)
  const head=f.actor.centre.clone().applyMatrix4(f.m[4])
  const shift=this.end.clone().sub(head)
  const load=e(1.71,2.35)
  // Keep the crown under the roof throughout the lateral transfer.
  center.y+=load*(shift.y-.105*tuck-.018*settle)
  center.x+=rest*shift.x
  center.z+=rest*shift.z
  f.spine(center,hips,chest,look)
  const blink=Math.max(1-blend(.009,.088,Math.abs((age+.78)%3.41-1.5)),
   e(2.4,2.48)*(1-e(2.48,2.61)),e(3.7,3.76)*(1-e(3.76,3.88)))
  const easy=this.car.id==='shihu'||this.car.id==='mikado'
  const glance=blend(.3,.6,Math.sin(age*1.12))*.36-.17
  const gaze=.32*reach-.65*rest+portrait*(glance-.19*this.orbit)
  f.features({blink:lerp(blink,art.blink,hold),brow:.16*tuck+.06*hold,gaze:lerp(gaze,art.gaze,hold),
   jaw:art.jaw*hold,smile:lerp(.07+.10*rest+portrait*(easy?.34:-.04),.05,hold),
   down:.52*reach*(1-inSeat),attention:.23*inSeat},.16*k)
  f.U.shelter.value=.95*inSeat

  const knob=V(-.205,this.car.geo.cab[1]-.16,-.698)
  const touch=theta=>onDoor(d,knob,theta).add(V(-.064,.032,.065))
  this.angle=angle
  this.door.set(angle)
  const feet=[]
  for(const side of [-1,1]){
   const left=side<0,n=left?5:11
   const gait=this.steps[+!left]
   const foot=this.enter?gait.rest.clone().add(this.pos):gait.p.clone()
   const slide=left?e(...backL):e(...backR)
   foot.x-=slide*(left?.24:-.047)
   foot.z-=slide*(left?.29:.187)
   foot.y+=.083*Math.sin(slide*Math.PI)
   const move=left?e(...plant):0
   foot.x+=.168*move;foot.z+=.432*move;foot.y+=.076*Math.sin(move*Math.PI)
   const inside=left?draw:e(...enterR)
   const pedal=left?e(2.94,3.48):e(2.25,2.83)
   const floor=.203+j[n+2][0].y
   // Bring the toe ahead before threading the foot past its planted
   // neighbour. Rotating both legs with the pelvis can cross the knees.
   foot.x=lerp(foot.x,this.end.x+.279,inside)+.203*pedal+(left?.044:.107)*Math.sin(inside*Math.PI)
   foot.z=lerp(foot.z,this.end.z+side*.126,inside)
   const base=this.floor(foot.x,foot.z)
   foot.y=lerp(foot.y+base,floor,inside)+.217*Math.sin(Math.PI*inside)
   const raised=left?e(1.98,2.64):e(1.70,2.24)
   const knee=V(1,1.45*raised,side*(.23+.22*step*(1-pedal)+.18*k))
    .applyQuaternion(q(0,lerp(yaw,yaw*(left?.27:.73),face),0))
   const shoe=q(0,(this.enter?0:gait.yaw)-.55*slide*(1-inside)-.082*side,
     .19*pedal+(this.enter?0:gait.roll)+.14*Math.sin(inside*Math.PI))
   feet.push({side,left,n,foot,knee,shoe})
   const plane=this.ground[left?0:1]
   plane.visible=inside<.25
   plane.rotation.y=this.enter?0:gait.yaw
   plane.position.copy(V(.064,0,0).applyQuaternion(strideQ).add(foot))
   plane.position.y=base+.020
   plane.material.uniforms.opacity.value=clamp(.62-3.55*(foot.y-base-j[n+2][0].y),0,.62)
  }

  // Fit the pelvis to the planted soles before solving the knees. Ease
  // into the last few cm of travel to avoid snapping to a straight leg,
  // especially when a shorter driver is still partly outside the car.
  const offset=V()
  for(const {n,foot} of feet){
   const toShoe=foot.clone().sub(j[n][0].clone().applyMatrix4(f.m[0])).sub(offset)
   const length=toShoe.length(),free=f.actor.lengths[n]+f.actor.lengths[n+1]-length
   if(free<.042){
    const shift=free<.006?.024-free:(.042-free)**2/.072
    offset.addScaledVector(toShoe,shift/length)
   }
  }
  if(offset.lengthSq()>0)f.spine(center.add(offset),hips,chest,look)
  for(const {side,left,n,foot,knee,shoe} of feet){
   f.limb(n,foot,knee,shoe)
   const a=n+3
   const shoulder=j[a][0].clone().applyMatrix4(f.m[2])
   const hanging=j[a+2][0].clone().sub(j[a][0])
   hanging.x+=s.swing*swing*side
   hanging.y+=.044*k+.042*Math.abs(swing)+breathe
   hanging.z+=side*(.018*k+.018*back)
   const wrist=hanging.applyQuaternion(q(0,yaw,0)).add(shoulder)
   const hand=q(0,yaw,.17*swing*side)
   const wheel=this.car.parts.steer.position.clone()
   wheel.add(V(-.126,.076,side*.165))
   const onRim=left?e(3.67,4.15):e(1.85,2.69)
   // Fingertips arrive open, close around the actual handle, then let
   // go before the wrist leaves. Both contacts use Blender's half-grip.
   const hold=left?e(1.91,2.23)*(1-e(3.59,3.84)):e(.21,.43)*(1-e(.74,1.02))
   const curl=left?e(3.92,4.18):e(2.42,2.72)
   f.U.handBend.value.setComponent(left?0:1,.09+.06*swing*side+.76*hold+.72*curl)
   if(left){
    const grip=e(1.59,2.18)
    const point=touch(angle)
    wrist.lerp(point,grip)
    hand.slerp(q(0,-.08+angle,.90),grip)
   }else{
    const grip=reach*(1-e(.69,1.24))
    const point=onDoor(d,d.handle,angle)
    point.add(V(-.031,.053,-.054).applyQuaternion(q(0,-angle,0)))
    wrist.lerp(point,grip)
    hand.slerp(q(-.65,-.15-angle,.04),grip)
   }
   wrist.lerp(wheel,onRim)
   if(left){
    const arc=Math.sin(Math.PI*onRim)
    wrist.y+=.048*arc;wrist.z+=.053*arc
   }
   hand.slerp(q(0,0,1.3),onRim)
   f.limb(a,wrist,V(-.62,-.65,side*.44).applyQuaternion(q(0,yaw,0)),hand)
  }
  f.skirt()
 }
 draw(cam){
  this.pose()
  this.group.matrix.copy(this.car.body.matrixWorld)
  this.group.updateMatrixWorld(true)
  const t=this.elapsed
  const approach=blend(-3.35,-.63,this.pos.x),a=blend(.24,2.99,t)
  const drift=blend(1.24,3.77,t),open=blend(.18,1.32,t)*(1-blend(2.22,3.36,t))
  const pos=V(lerp(this.pos.x-2.15,-.57,a),1.32+.14*approach-.31*drift,
    -2.70+.68*approach*(1-blend(.13,1.62,t))-.19*open)
  const target=V(lerp(this.pos.x+.59,-.20,a),.89+.025*approach-.088*drift,
    lerp(this.pos.z+.48,-.50,a)-.27*open)
  let fov=49+2.2*open-18*drift
  if(this.portrait>0){
   // Fly around the driver on the open side of the door. Clear the
   // parked car next door with a small rise at the middle of the arc.
   const u=blend(0,1,this.portrait)
   const head=this.figure.actor.centre.clone().applyMatrix4(this.figure.m[4])
   const dx=pos.x-head.x,dz=pos.z-head.z
   const angle=lerp(Math.atan2(dz,dx),this.art.az+this.orbit,u)
   const radius=lerp(Math.hypot(dx,dz),1.24-this.zoom,u)
   const lift=4*u*(1-u)
   pos.x=head.x+Math.cos(angle)*radius
   pos.z=head.z+Math.sin(angle)*radius
   const wide=blend(0,1.83,-this.zoom)
   const actor=this.figure.actor
   // Raise the lens for the neighbouring car only as the player orbits.
   // Chen's three-quarter artwork already has a strong side angle.
   const high=Math.max(0,.17-actor.centre.y+1.47)*blend(.02,.34,Math.abs(this.orbit))
   const elevation=lerp(this.art.up*1.24,.018,Math.max(wide,blend(.18,.74,Math.abs(this.orbit))))
   pos.y=lerp(pos.y,head.y+elevation+wide*.11+high*blend(.41,1.22,Math.abs(angle)),u)+.49*lift
   // In the wide shot frame both shoes and any flyaway hairs, even
   // on the tallest driver. Keep the portrait centred on the eyes.
   const portrait=.258-actor.crown-.171*this.zoom
   const waist=lerp(portrait,(actor.centre.y-actor.crown)*.44,wide)
   target.lerp(head.add(V(0,-waist,0)),u)
   fov=lerp(fov,29-6*Math.min(0,this.zoom),u)
  }
  cam.p=pos.applyMatrix4(this.group.matrix)
  cam.q=target.applyMatrix4(this.group.matrix)
  cam.fov=fov
  cam.roll=0
  cam.dof=[0,pos.distanceTo(target)]
 }
 dispose(){
  this.car.walker=null
  this.group.removeFromParent()
  for(const m of this.ground){m.material.dispose();m.geometry.dispose()}
  this.figure.dispose()
  this.door.dispose()
 }
}
