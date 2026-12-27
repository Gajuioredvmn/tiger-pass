// Optional single-player walk-up. All poses and controls live in the
// parked car's coordinate system, independent of the road's heading.
import * as T from '../lib/three.module.min.js'
import {wheelStyle,wristRest} from './rim-style.js'
import {Behavior} from './driver-behavior.js'
import {performArm,withExpression} from './gesture.js'
import {gettingIn,gettingOut,onFoot} from './driver-manner.js'
import {Figure} from './driver-model.js'
import {driverFit} from './seated-driver.js'
import {fitBolster} from './seat-cushion.js'
import {DriverDoor,onDoor} from './car-door.js'
import {VCOM} from './glsl.js'
const V=(...a)=>new T.Vector3(...a)
const q=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'))
const {clamp,lerp}=T.MathUtils
const blend=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
const tau=2*Math.PI
const turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))
// The fingers curl below the recessed pull. The elbow rolls out as the
// door rotates, keeping the wrist relaxed and the fingertips on the lip.
// The latch offset is in mm. Lift samples are elbow pole offsets spaced
// 55 ms apart on the same clock as the hinge. Match their tangents.
function latchGuide(y,t){
 const u=clamp((t-.385)/.055,0,6.63),i=Math.min(5,Math.floor(u)),v=u-i
 const a=y[i],b=y[i+1]
 const da=i?(b-y[i-1])*.5:b-a
 const db=i<5?(y[i+2]-a)*.5:b-a
 return lerp(a,b,v*v*(3-2*v))+v*(1-v)*((1-v)*da-v*db)
}
const style={
 tsubame:{speed:1.56,stride:.60,swing:.18,slope:.055,ajar:.393,room:.015,latch:[-9,69,51],lift:[-0.039,0.227,0.488,0.672,0.732,0.64,0.374]},
 shihu:  {speed:1.31,stride:.52,swing:.14,slope:.027,ajar:.356,room:.043,latch:[-9,69,51],lift:[0.032,0.292,0.526,0.656,0.705,0.634,0.461],retreat:.019},
 kitsune:{speed:1.25,stride:.57,swing:.11,slope:.048,ajar:.373,room:.031,latch:[-9,69,51],lift:[-0.012,0.243,0.488,0.661,0.705,0.596,0.303]},
 mikado: {speed:1.48,stride:.63,swing:.17,slope:.022,ajar:.459,room:.009,latch:[-9,73,45],lift:[0.064,0.352,0.634,0.814,0.852,0.748,0.471],retreat:.017},
 rusa:   {speed:1.41,stride:.62,swing:.15,slope:.029,ajar:.482,room:.010,latch:[-9,69,51],lift:[-0.071,0.162,0.39,0.547,0.651,0.672,0.531]},
 okami:  {speed:1.18,stride:.52,swing:.12,slope:.078,ajar:.425,room:.024,latch:[-9,73,45],lift:[0.243,0.537,0.808,0.966,0.971,0.804,0.537]}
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
export const finish=4.96
// Weight moves back to let the door pass, then to the foot by the
// sill. Only after the far foot is on the floor can the near one lift.
const backL=[.21,.52],backR=[.52,.87],plant=[.958,1.565]
const enterR=[1.565,2.805],enterL=[2.83,3.78]
export const cues=[[.39,'latch'],[backL[1],'step',-1],[backR[1],'step',1],
 [plant[1],'step',-1],[enterR[1],'mat',1],[2.93,'seat'],[4.13,'close']]

// Exiting uses the same hard points (sill, roof and cushion), with
// its own timing. Look out, unlatch, plant the outer shoe, push onto
// that leg, bring the trailing foot through and close from outside.
export const exitCues=[[4.135,'latch'],[3.12,'rise'],[enterL[0],'step',-1],[enterR[0],'step',1],
 [plant[0],'step',-1],[backR[0],'step',1],[.406,'close'],[backL[0],'step',-1]]
const exitTimes=[0,0.757,1.42,1.9,2.76,3.47,4.032,4.777,5.525]
const exitPose=[finish,4.14,3.36,2.83,2.325,1.879,1.37,.73,0]
const exitRate={tsubame:.98,shihu:1.045,kitsune:1.015,mikado:1.025,rusa:1.015,okami:1.076}
export const leaveDuration=id=>exitTimes.at(-1)*exitRate[id]
export function exitClock(time,id){
 const u=time/exitRate[id],x=exitTimes,y=exitPose
 if(u<=0)return finish
 if(u>=x.at(-1))return 0
 let i=0
 while(x[i+1]<u)i++
 const dt=x[i+1]-x[i],v=(u-x[i])/dt
 const slope=i=>i===0||i===x.length-1?0:(y[i+1]-y[i-1])/(x[i+1]-x[i-1])
 return lerp(y[i],y[i+1],v*v*(3-2*v))+
  v*(1-v)*dt*((1-v)*slope(i)-v*slope(i+1))
}

// Take more time to transfer the load to the bent leg. Both the
// latch and the footsteps are timed on the same continuous clock.
export function clock(time,id){
 const pace=time-.096*blend(.672,1.107,time)
 const arc=pace-.481*blend(.973,3.003,pace)
 // The tall driver's leading knee turns through a longer arc at the
 // sill. Give it two extra frames and recover them while he settles.
 return arc-(id==='mikado'?.045*blend(2.14,2.423,arc)*(1-blend(2.5,3.5,arc)):0)
}

// The pole sets the plane in which the two fixed-length arm bones bend.
// Times are authored on the same clock as the footsteps and door, in s.
// Interpolate the plane around the shoulder-to-palm axis when clearing
// a tight jamb. Blending opposite poles directly can flip an elbow.
function elbowGuide(left,wrist,shoulder,e,{bend,air,yaw,early,narrow,style,time}){
 const pulse=(a,b,c,d)=>e(a,b)*(1-e(c,d))
 const side=left?-1:1
 const turnOut=left?1-e(.953,1.36):1-e(.782,1.063)
 const opening=1.09*e(.32,.72)*turnOut
 const pole=V(-.84,-.57,side*(.21+.17*bend+16*air)-opening).applyQuaternion(q(0,yaw,0))
 const wide=1-narrow
 if(!left){
  pole.z+=latchGuide(style.lift,time)*pulse(.16,.372,.746,.960)
  // Leave the exterior handle, tuck the elbow and reach for the rim.
  pole.lerp(V(.28,-.91,.98),e(.739,1.025))
   .lerp(V(.75,-.83,.25),e(1.49,1.976))
   .lerp(V(-.84,-.57,.21),e(2.025,2.55))
  pole.x-=(.82-.766*narrow)*pulse(1.41,1.654,1.887,2.088)
  return pole
 }
 // The free arm follows the shoulder past the glass before taking
 // the inside pull. Ducking and reaching back happen in sequence.
 pole.lerp(V(-.41,-.26,-.77),e(.805,1.398))
  .lerp(V(-.59,-.26,.72),e(1.475,1.849))
  .lerp(V(.341,-.72,.836),e(1.809,2.087))
  .lerp(V(.22-.39*early,-.931,.39),e(2.148,2.396))
  .lerp(V(-.84,-.57,-.21),e(4.395,4.745))
 pole.x+=.94*wide*pulse(1.29,1.521,1.701,1.845)
 if(narrow){
  const high=V(.62,-.39,1.06).lerp(V(.94,-.67,-.27),1-e(1.33,1.712))
  pole.lerp(high,narrow*pulse(1.09,1.469,2.03,2.311))
  pole.x+=1.13*narrow*pulse(1.502,1.647,1.736,1.913)
  pole.z+=.273*narrow*pulse(2.622,2.969,3.302,3.565)
  pole.z-=.036*narrow*pulse(3.575,3.771,3.82,3.953)
 }
 pole.x-=(1.332-.89*narrow)*pulse(2.443,2.854,3.215-.287*narrow,3.695-.365*narrow)
 pole.x+=.077*wide*pulse(2.46,2.68,2.688,2.83)
 pole.z-=(.815-.309*narrow)*pulse(3.343,3.871,4.26,4.473)
   +.096*narrow*pulse(3.96,4.114,4.241,4.442)
 pole.x-=(.449-.426*narrow)*pulse(3.59,4.049,4.23,4.477)
 // Slide along the pull before releasing it. The apron and the jacket
 // both need room for the wrist as it turns over for a driving grip.
 const cuff=blend(.021,.039,style.room)
 const slide=cuff*pulse(3.75,4.018,4.172,4.425)
 const close=narrow*pulse(3.48,3.8,4.15,4.5)
 wrist.x+=.085*slide+.06*close
 wrist.y+=.010*slide+.045*close
 wrist.z-=.010*slide
 const twist=.15*cuff*pulse(3.31,3.64,3.74,4.131)
 const pass=1.28*blend(.425,.459,style.ajar)*pulse(1.413,1.705,1.727,2.047)
   +.115*pulse(2.01,2.196,2.264,2.402)
   +.384*pulse(2.43,2.627,2.689,2.862)
 const rotate=angle=>pole.applyAxisAngle(wrist.clone().sub(shoulder).normalize(),angle)
 rotate(-wide*pass+twist-.04*close)
 if(narrow){
  // In the short front door the taller driver briefly supports the
  // hand higher, then lowers it past the knee after the hips settle.
  wrist.y+=(.015+.10*e(2.026,2.319))*narrow*pulse(1.64,1.944,2.613,2.996)
  const roll=.761*e(1.776,1.987)+.382*pulse(1.87,2.018,2.032,2.117)
    +.912*e(2.176,2.447)
  rotate(-roll*narrow*(1-e(2.694,2.975)))
 }
 return pole
}


// Measure the sole relative to its own ankle once. A work boot, a
// clog and a sneaker do not pivot at a common length or toe height.
function footprint(actor,j){
 const {position,bones}=actor.body.attributes
 const at=actor.joints[j][0],profile=new Float32Array(85)
 for(let i=0;i<position.count;i++)if(bones.getX(i)===j){
  const x=position.getX(i)/16000-at.x,y=position.getY(i)/16000-at.y
  if(y>.012)continue
  for(let k=0;k<profile.length;k++){
   const a=(k-40)*.025
   profile[k]=Math.max(profile[k],-x*Math.sin(a)-y*Math.cos(a))
  }
 }
 // For a rolling contact, ankle travel per radian is the height of
 // the ankle above the instantaneous sole contact, along the shoe axis.
 const distance=new Float32Array(profile.length)
 for(let i=1;i<profile.length;i++)distance[i]=distance[i-1]-.0125*(profile[i]+profile[i-1])
 const offset=(a,v,base)=>{
  const t=clamp(a*40+40,0,v.length-1),i=Math.floor(t)
  return lerp(v[i],v[Math.ceil(t)],t-i)-base
 }
 const height=a=>offset(a,profile,at.y)
 height.travel=a=>offset(a,distance,distance[40])
 return height
}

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

// The walk-up has its own continuously skinned fingers. Fit its bind
// pose to the same 172 mm wheel used by the exterior, in car space.
function rimRest(cv,actor,side){
 const [root,tip]=actor.joints[side<0?10:16]
 const along=tip.clone().sub(root),size=along.length()/.096
 along.normalize()
 const index=along.clone().cross(V(0,0,-1)).normalize()
 const palm=index.clone().cross(along).multiplyScalar(side)
 const local=new T.Matrix4().makeBasis(index,along,palm).transpose()
 const column=-22*Math.PI/180
 const up=V(-Math.sin(column),Math.cos(column),0)
 const back=V(-Math.cos(column),-Math.sin(column),0)
 const indexSide=+(side>0)
 const angle=wheelStyle[cv.id][indexSide]
 const out=V(0,0,side*Math.cos(angle)).addScaledVector(up,Math.sin(angle))
 const tangent=V(0,0,-side*Math.sin(angle)).addScaledVector(up,Math.cos(angle))
 const hold=new T.Matrix4().makeBasis(tangent,back.clone().negate(),out.clone().negate())
 const flex=new T.Matrix4().makeRotationFromEuler(new T.Euler(size>1.1?.035:.080,.196,-.045,'ZYX'))
 const hand=new T.Quaternion().setFromRotationMatrix(hold.multiply(flex).multiply(local))
 const at=cv.parts.steer.position.clone().addScaledVector(back,.086*size)
  .addScaledVector(out,.172+(size>1.1?.030:.032))
 const space=new T.Matrix4().makeBasis(index,along,palm).setPosition(root)
 space.elements[15]=size
 const pitch=side<0?.066:1.22+Math.max(0,size-1)*.4
 const c=Math.cos(pitch),s=Math.sin(pitch)
 const hook=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(
   V(1,0,0),V(0,-s,side*c),V(0,-c,-side*s)).multiply(local))
 const rawAt=at.clone(),rawHand=hand.clone()
 // Swing around the actual contact, preserving the shoulder and both bones.
 const [theta,psi,flare]=wristRest[cv.id][indexSide]
 const pivot=cv.parts.steer.position.clone().addScaledVector(out,.172)
 const spin=new T.Quaternion().setFromAxisAngle(tangent,side*psi)
   .multiply(new T.Quaternion().setFromAxisAngle(out,side*theta))
 at.sub(pivot).applyQuaternion(spin).add(pivot)
 hand.premultiply(spin)
 // Map the last two phalanges back to the original tangential tuck.
 const inverse=hand.clone().invert()
 const fix=new T.Matrix4().makeRotationFromQuaternion(inverse.clone().multiply(rawHand))
 const delta=rawAt.clone().sub(at).applyQuaternion(inverse)
 fix.setPosition(root.clone().sub(root.clone().applyMatrix4(fix)).add(delta))
 return {at,hand,out,back,space,hook,size,rawAt,rawHand,flare,fix}
}

export class Boarding{
 constructor(view,actor,event=()=>{}){
  this.view=view
  const cv=this.car=view.cars[0]
  this.style=style[cv.id]
  this.art=artwork[cv.id]
  this.behavior=new Behavior(cv.id)
  this.conditions={}
  this.current=null
  this.event=event
  this.door=new DriverDoor(cv)
  this.pan=actor.h.seat?fitBolster(cv,actor.h.seat):null
  const d=this.door.spec
  this.start=V(d.handle.x-.184,0,-d.width-.422)
  this.end=driverFit(cv,actor)
  this.rim=[rimRest(cv,actor,-1),rimRest(cv,actor,1)]
  // Shorter drivers sit a little closer to the wheel. Keep a small
  // reserve for elbow flexion, even after leaning against the seat.
  this.end.x+=clamp(.561-actor.lengths[8]-actor.lengths[9],.029,.105)
  this.figure=new Figure(actor,this.light(view.sh))
  const u=this.figure.U
  u.columnHub.value.copy(cv.parts.steer.position)
  u.leftPalm.value.copy(this.rim[0].space)
  u.rightPalm.value.copy(this.rim[1].space)
  u.leftWrap.value.copy(this.rim[0].fix)
  u.rightWrap.value.copy(this.rim[1].fix)
  // When an arm swings past the hips, clear the pocket and strap
  // without lengthening the bones or changing sleeve thickness.
  for(const [i,r] of this.rim.entries()){
   r.room=this.style.room+(i===1&&cv.id==='tsubame'?.060:0)
  }
  const size=this.rim[0].space.elements[15]
  u.digitBend.value.set(.202,clamp(.153-.84*(size-1),.012,.187),.371,.005)
  this.group=new T.Group()
  this.group.matrixAutoUpdate=false
  this.ground=[contact(),contact()]
  this.group.add(this.figure.g,...this.ground)
  view.scene.add(this.group)
  this.pos=V(-3.26,0,-1.65)
  this.velocity=V()
  this.input=V()
  this.age=this.phase=this.stride=this.yaw=this.elapsed=this.angle=this.run=this.jog=0
  this.auto=this.enter=this.done=this.inspecting=false
  this.portrait=this.orbit=this.zoom=this.viewAge=0
  this.steps=[7,13].map(i=>({
   footprint:footprint(actor,i),rest:actor.joints[i][0].clone(),p:actor.joints[i][0].clone().add(this.pos),yaw:0,roll:0
  }))
  this.next=1
  this.swing=this.landing=null
  cv.walker=this.figure.g
  this.figure.skin.layers.enable(1);this.figure.head.layers.enable(1)
 }
 // A walk through the town (onfoot.js) replaces these: the frame he
 // moves in, the next place to go, how far he may walk, what is solid.
 get space(){return this.car.body.matrixWorld}
 light(sh){return sh}
 goal(){return this.start}
 clearance(target,manual){
  const p=this.pos
  const roomX=target.x>0?2.48-p.x:p.x+4.15
  const roomZ=target.z>0?(manual?-1.5:-1.17)-p.z:p.z+2.61
  return Math.min(roomX/Math.max(.05,Math.abs(target.x)),roomZ/Math.max(.05,Math.abs(target.z)))
 }
 // The starting grid is shared with the other parked car. Leave
 // clearance for both mirrors even if both cars wear the wide kit.
 confine(p,x,z,manual){
  p.x=clamp(p.x,-4.15,2.48)
  p.z=clamp(p.z,-2.61,manual?-1.50:-1.14-.16*(1-blend(.12,.54,Math.abs(p.x-.52))))
 }
 keep(at){at.z=Math.min(at.z,-this.door.spec.width-.14)}
 // Project each planted sole onto the actual bank and gradient at the
 // starting line. The suspended car body is not the pavement.
 floor(x,z){
  const road=this.view.track
  if(!road)return 0
  const m=this.space,p=V(x,0,z).applyMatrix4(m)
  const k=road.locate(p.x,p.z,road.start,{})
  const ground=road.pos(k.s,k.d)
  return (ground.y-p.y)/m.elements[5]
 }
 get near(){
  return this.pos.distanceTo(this.start)<.83
 }
 move(forward,side,run=0){
  if(this.enter)return
  this.input.set(forward,0,side).clampLength(0,1)
  this.jog=clamp(Number(run)||0,0,1)
  if(this.input.length()<=.15)this.waitReleased=false
  else if(!this.waitReleased)this.auto=false
 }
 inspect(){
  if(this.done||this.enter||this.auto)return
  this.inspecting=!this.inspecting
  if(this.inspecting&&this.portrait===0)this.orbit=this.zoom=this.viewAge=0
  this.waitReleased=true
 }
 use(run=false){
  if(this.done||this.enter)return
  const gap=this.pos.distanceTo(this.start)
  this.runUp=gap>3.2||this.conditions.rain&&gap>2.05||
   gap>1.18&&(run||this.jog>.5||this.run>.45)
  this.inspecting=false
  this.auto=true
  this.waitReleased=true
 }
 skip(){
  this.done=true
 }
 // Use the rain and road values under this car, including cover at
 // a tunnel mouth. An automatic forecast can differ from the menu.
 street(sky,rain,wet,snow,dark,elevation,thunder=false,horn=false,shelter=0){
  const o=this.conditions
  o.cold=!!snow
  o.rain=!o.cold&&rain>(o.rain?.013:.025)
  o.wetRoad=!o.cold&&wet>.14
  o.wind=sky.g>.24&&shelter<.58
  o.night=dark>.42
  o.glare=!o.cold&&elevation>.10&&sky.k<.56&&shelter<.22
  o.thunder=thunder
  o.horn=horn
  o.sound=thunder||horn
  // A nearby opponent is visible through the side window. Follow a
  // moving vehicle only while it actually passes the driver's side.
  const other=this.view.cars[1]
  if(other?.g.visible){
   const p=other.body.matrixWorld.elements,a=this.car.body.matrixWorld.elements
   const dx=p[12]-a[12],dy=p[13]-a[13],dz=p[14]-a[14]
   const dist=dx*dx+dy*dy+dz*dz
   o.rival=dist>1&&dist<121
   o.lightSweep=o.rival&&o.night&&this.pos.x>.5
   const x=a[0]*dx+a[1]*dy+a[2]*dz
   // A new scene can still have last frame's garage transforms. Only
   // compare consecutive positions after both cars have been placed.
   o.carPassing=o.rival&&this.previousX!=null&&Math.abs(x-this.previousX)>.04&&Math.abs(x-this.previousX)<2.4
   this.previousX=this.age>.15?x:null
  }else{
   o.rival=o.lightSweep=o.carPassing=false
   this.previousX=null
  }
 }
 sound(name,point,side,force=.62,pace=0){
  const p=point.clone()
  if(name!=='step'&&name!=='mat'){
   this.event(name,p.applyMatrix4(this.space))
   return
  }
  const floor=name==='mat'?'mat':this.conditions.cold?'snow':this.conditions.wetRoad?'wet':'dry'
  if(floor!=='mat')p.y=this.floor(p.x,p.z)+.012
  this.event(name,p.applyMatrix4(this.space),{id:this.car.id,side,force,pace,floor})
 }
 step(dt){
  if(this.done)return
  // Resolve a close turn and a target stop consistently at low FPS.
  while(dt>1e-7){
   const tick=Math.min(dt,1/90)
   this.advance(tick);dt-=tick
   if(!this.enter)this.behavior.advance(tick,{
    ...this.conditions,near:this.near,heading:this.yaw,byBoot:this.pos.x<-1.71,
    inspecting:this.inspecting,framing:this.inspecting&&this.viewAge<3.35&&Math.abs(this.orbit)<.2,
    moving:this.stride>.058||this.velocity.length()>.09||
      !this.inspecting&&this.input.length()>.11,
    running:this.run>.35,automatic:this.auto,
    wantsMove:this.input.length()>.11,speed:this.velocity.length()
   })
  }
 }
 advance(dt){
  this.age+=dt
  if(this.enter){
   const last=this.elapsed
   const time=this.entryTime=(this.entryTime||0)+dt
   const t=this.elapsed=clock(time,this.car.id)
   for(const [time,cue,side] of cues){
    if(last>=time||t<time)continue
    const at=side?this.ground[+(side>0)].position.clone().add(V(0,cue==='mat'?.2:0,0)):
     cue==='seat'?this.end.clone().add(V(0,-.57,0)):onDoor(this.door.spec,this.door.spec.handle,this.angle)
    this.sound(cue,at,side,cue==='mat'?.79:time===plant[1]?.85:.52)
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
  const target=this.portrait>0?V():this.auto?this.goal().clone().sub(p).multiplyScalar(3.75).clampLength(0,1):this.input
  const r=target.length()
  // Slide the last half-step up to the lock. A centimetre of travel
  // past the mark must not make the driver turn and face backwards.
  let heading=r>.04?Math.atan2(-target.z,target.x):this.auto||this.portrait>0?0:this.yaw
  if(this.auto)heading*=blend(.08,.47,p.distanceTo(this.start))
  const twist=turn(this.yaw,heading)
  const spread=this.steps[1].p.clone().sub(this.steps[0].p)
  const delta=clamp(twist*(1-Math.exp(-10*dt)),-3.94*dt,3.94*dt)
  const base=Math.atan2(spread.x,spread.z)
  const open=turn(this.yaw,base)*Math.sign(delta)
  // Let the outside foot come around before the hips. This also
  // keeps a 180 degree turn from rotating a knee past its neighbour.
  this.yaw+=delta*(.21+.79*blend(-1.55,-1.22,open))
  const straight=Math.max(0,Math.cos(turn(this.yaw,heading)))
  // Shorten the next step before a pivot or a boundary. Waiting to
  // brake until the hip stops would send the swing foot into the car.
  const facing=blend(.80,.988,straight)
  // In the interactive room the driver may approach the mirror at any
  // heading. Allow space to complete the stride and swing the outside arm.
  const manual=this.view.inspectionLane&&!this.auto
  const room=this.clearance(target,manual)
  const rush=this.auto?(this.runUp?facing*blend(.52,1.31,p.distanceTo(this.start)):0):
    this.jog*facing*blend(.21,.93,room)
  const sprint=1.72*s.speed+.16
  const max=lerp(s.speed,sprint,rush*straight*straight*blend(.32,1,this.stride))
  const speedFactor=lerp(.22+.78*straight,.10+.90*straight**4,this.auto?+this.runUp:this.jog)
  v.lerp(target.clone().multiplyScalar(max*speedFactor),1-Math.exp(-(12-4*rush)*dt))
  // Ease the pelvis towards the planted heel before pivoting on a
  // direction change. Allow a longer reach only while the heel is up.
  const pace=blend(.15,1.04,r*straight)*rush
  this.launch=Math.max(pace,this.run)
  const travelVelocity=v.clone()
  for(const shoe of this.steps){
   const offset=shoe.rest.clone().applyQuaternion(q(0,this.yaw,0)).add(p).sub(shoe.p)
   const lift=Math.max(0,-offset.y)
   offset.y=0
   const len=offset.length(),pull=travelVelocity.dot(offset)
   if(pull>0&&len>.25){
    const roll=shoe.push||0
    // Only count the component of toe roll that adds reach along
     // the travel direction. In a U-turn the boot can face backwards.
     const facing=(offset.x*Math.cos(shoe.yaw)-offset.z*Math.sin(shoe.yaw))/len
     const heel=lift+.081*roll-(1-facing)*shoe.footprint.travel(-.48*roll)
    const ease=blend(.279+.021*this.run+(1.55-.70*this.run)*heel,.366-.017*this.run+(2.05-1.11*this.run)*heel,len)
    travelVelocity.addScaledVector(offset,-ease*pull/(len*len))
   }
  }
  const x=p.x,z=p.z
  p.addScaledVector(travelVelocity,dt)
  this.confine(p,x,z,manual)
  const length=Math.hypot(p.x-x,p.z-z)
  // Traffic can move the body faster than a normal footfall. Take a
  // short recovery step instead of leaving a foot across the lane.
  const dx=p.x-x-dt*travelVelocity.x,dz=p.z-z-dt*travelVelocity.z
  const shove=Math.min(length,Math.hypot(dx,dz))
  const extra=shove>dt*.22?clamp(((p.x-x)*dx+(p.z-z)*dz)/(shove*dt),0,2.8):0
  if(extra>.18)this.evade(dx,dz,extra,dt)
  this.stride+=(Math.min(1,length/(dt*s.speed))-this.stride)*(1-Math.exp(-14*dt))
  this.run+=(pace-this.run)*(1-Math.exp(-11*dt))
  this.run=Math.min(this.run,this.stride+.18)
  const parked=this.auto&&this.portrait===0&&p.distanceTo(this.start)<.002&&v.length()<.08&&Math.abs(turn(this.yaw,0))<.04
  if(parked){p.copy(this.start);this.yaw=0;v.setScalar(0)}
  const travel=parked?V():V(p.x-x,0,p.z-z).multiplyScalar(1/dt)
  this.walk(dt,travel)
  if(parked&&!this.behavior.active&&!this.swing&&!this.landing&&this.steps.every(h=>h.p.distanceTo(h.rest.clone().add(p))<.00083)){
   this.run=this.stride=0
   this.enter=true
  }
 }
 evade(dx,dz,speed,dt){
  const a=this.swing
  const shove=blend(.18,1.65,speed)
  if(a){
   // Bring the leading heel down early, then swing the other leg.
   a.time=lerp(a.time,Math.min(a.time,.204),shove*(1-Math.exp(-21*dt)))
   a.flight=Math.max(a.flight,.214*shove*blend(.31,.78,a.u))
  }
  const heading=q(0,this.yaw,0)
  let gain=0
  for(const h of this.steps){
   const d=h.rest.clone().applyQuaternion(heading).add(this.pos).sub(h.p)
   if(d.x*dx+d.z*dz>0)gain=Math.max(gain,blend(.183,.321,Math.hypot(d.x,d.z)))
  }
  if(!gain)return
  // Beyond the stance envelope, only carry the external displacement.
  // Both shoe paths move together, preserving the width of the stance.
  const drift=V(dx,0,dz).clampLength(0,speed*dt).multiplyScalar(gain)
  for(const h of this.steps)h.p.add(drift)
  for(const s of [this.swing,this.landing])if(s){
   s.at.add(drift);s.to.add(drift);s.support?.p.add(drift)
  }
 }
 // Plant one shoe in road space. Recompute only the airborne destination
 // when accelerating or turning. Freeze it just before heel strike.
 walk(dt,v){
  const {steps,pos,style:s,yaw,run}=this
  const speed=v.length(),walk=s.stride/s.speed+.020+.149*(1-blend(.09,.94,speed/s.speed))
  const pace=lerp(walk,.332+.064*(1.56-s.speed),this.launch)
  const walking=speed>.085
  const aim=(shoe,lead)=>{
   const at=shoe.rest.clone()
   at.z*=1-.27*clamp(speed/s.speed,0,1)
   at.applyQuaternion(q(0,yaw,0)).add(pos)
   if(walking)at.addScaledVector(v,Math.min((.59+.52*run)/speed,lead+(.478-.229*run)*pace))
   this.keep(at)
   return at
  }
  // A running stride has a short flight. The leading shoe is still
  // descending when the other toes push away. Keep those two curves
  // independent, including deceleration in front of the door.
  if(this.landing){
   this.shorten(this.landing,dt)
   if(this.rollStep(this.landing,dt))this.landing=null
   if(!this.swing&&this.landing&&!walking)return
  }
  if(!this.swing){
   let i=this.next
   if(!walking){
    // A stop can fall halfway through a stride. Bring each foot under
    // its hip in turn, including after an in-place change of heading.
    const errors=steps.map(h=>Math.max(aim(h,0).distanceTo(h.p),.063*Math.abs(turn(h.yaw,yaw))))
    const stop=this.auto?.00083:.012
    if(Math.max(...errors)<stop)return
    if(errors[i]<stop)i=1-i
   }
   const shoe=steps[i],at=shoe.p.clone()
   const lead=speed>.001?steps[1-i].p.clone().sub(pos).dot(v)/speed:0
   const behind=pos.clone().sub(at).dot(v)/Math.max(speed,.001)
   const flight=walking?.257*this.launch:0
   const period=lerp(clamp(.51*pace+lead/s.speed,.25+.10*blend(.12,.36,behind),pace),pace*(.84+.16*blend(.04,.30,lead)),this.launch)
   const cruise=blend(.09,.35,this.stride)*blend(.043,.341,speed/s.speed)
   const beat=1+.013*(i?1:-1)+.018*Math.sin(this.age*3.1+this.style.slope*20)
   const time=walking?lerp(period,pace,cruise)*beat/(1-flight):.26
   this.swing={i,time,u:0,at,from:shoe.yaw,heading:yaw,to:aim(shoe,time),run:this.launch,flight,push:shoe.push||0}
   shoe.push=0
  }
  const a=this.swing
  if(a.flight>0&&this.launch<a.run&&a.u<.605){
   const ease=(a.run-this.launch)*(1-Math.exp(-15*dt))
   a.run-=ease
   a.flight=Math.max(.05,a.flight-.22*ease)
  }
  if(run>a.run){
   a.run+=(run-a.run)*(1-Math.exp(-14*dt))
   a.flight=Math.max(a.flight,.215*a.run)
  }
  const follow=(1-blend(.535,.951,a.u+dt/a.time))*(1-Math.exp(-16*dt))
  a.to.lerp(aim(steps[a.i],Math.max(0,(1-a.u)*a.time-dt)),follow)
  a.heading+=turn(a.heading,yaw)*follow
  // At full extension the trailing toes release before the opposite
  // heel touches. Let the support leg set the last fraction of flight.
  if(a.flight>0&&a.u>.48){
   const support=steps[1-a.i],off=support.rest.clone().applyQuaternion(q(0,yaw,0)).add(pos).sub(support.p)
   const reach=blend(.32,.435,Math.hypot(off.x,off.z))
   a.flight=Math.max(a.flight,.277*a.run+.075*a.run*reach)
  }
  this.shorten(a,dt)
  const landed=this.rollStep(a,dt)
  const fraction=Math.min(1,a.u/(1-a.flight))
  this.phase=(a.i===1?0:.5)+fraction*.5
  const heelRise=.956*blend(.699,1.028,fraction)*blend(.14,.71,this.stride)
  steps[1-a.i].push=lerp(heelRise,1.765*blend(.542,1.012,fraction),Math.max(a.run,run))
  if(fraction>=1){
   this.landing=landed?null:a
   this.swing=null
   this.next=1-a.i
  }
 }
 // The heel is free until contact. On braking, shorten the remaining
 // stride instead of forcing the pelvis down to reach a stale landing.
 shorten(a,dt){
  if(a.u<.34||a.u>.92)return
  const root=this.steps[a.i].rest.clone().applyQuaternion(q(0,this.yaw,0)).add(this.pos)
  const dx=a.to.x-root.x,dz=a.to.z-root.z,d=Math.hypot(dx,dz)
  if(d<.17)return
  const forward=Math.max(0,(dx*this.velocity.x+dz*this.velocity.z)/d)
  const time=Math.max(0,(1-a.u)*a.time-dt)
  const room=lerp(.162,.303-.052*a.run,blend(.03,1.20,forward))+time*forward
  const over=d-room
  if(over<=0)return
  const trim=Math.min(over,dt*1.53,over*dt*31)*blend(.34,.56,a.u)*(1-blend(.86,.942,a.u))/d
  a.to.x-=dx*trim
  a.to.z-=dz*trim
 }
 rollStep(a,dt){
  const {steps,yaw}=this,shoe=steps[a.i]
  const u=a.u=Math.min(1,a.u+dt/a.time+1e-12)
  const weight=blend(0,.978,u)+.015*a.run*Math.sin(Math.PI*Math.min(1,u/.978))**2
  const size=clamp(a.at.distanceTo(a.to)/.95,.30,1.)
  shoe.p.lerpVectors(a.at,a.to,weight)
  // A sharp turn can send the travelling shoe across the other
  // ankle. Arc around it rather than sliding the support foot.
  // The trailing shoe can already be lifting at heel strike. Resolve
  // the passing arc against its last planted position before lift.
  const support=a.support||steps[1-a.i]
  if(!a.support&&u>.68)a.support={p:support.p.clone(),yaw:support.yaw}
  const toeYaw=yaw+blend(.43,.87,u)*turn(yaw,a.heading)
  const facing=q(0,toeYaw+.28*turn(toeYaw,support.yaw),0)
  const along=V(1,0,0).applyQuaternion(facing)
  const across=V(0,0,a.i?1:-1).applyQuaternion(facing)
  const gap=shoe.p.clone().sub(support.p)
  const pass=Math.abs(gap.dot(along))
  const arc=(1-blend(.125,.593,pass))*blend(0,.37,u)
  // A planted boot rolls in its previous direction while the body
  // turns. Give the passing toe space for the heel's sideways motion.
  const pivot=Math.abs(Math.sin(turn(support.yaw,toeYaw)))
  const space=Math.min(.194,Math.abs(shoe.rest.z)*1.89)+.019*a.run+
   .033*pivot*blend(.08,.66,this.stride)
  shoe.p.addScaledVector(across,arc*clamp(space-gap.dot(across),0,.77))
  // Heel comes up first. Roll over the toe, pass the support ankle,
  // then set the heel down with the toe up. The flat planted shoe
  // stays in road space until it is its turn to swing.
  const toe=blend(-.016,.151,u)*(1-blend(.258,.634,u))
  const heel=blend(.555,.813,u)*(1-blend(.884,1,u))
  shoe.roll=((.153-.039*a.run)*heel-(.507+.32*a.run)*toe)*size-.48*a.push*(1-toe)*(1-blend(.178,.35,u))
  shoe.p.y=shoe.rest.y+shoe.footprint(shoe.roll)+(.044+.102*a.run)*size*Math.sin(Math.PI*u)**2+.035*size*blend(.003,.157,u)*(1-blend(.18,.496,u))
  shoe.yaw=a.from+turn(a.from,a.heading)*weight
  const roll=shoe.footprint.travel(shoe.roll),heading=shoe.yaw+(a.i?-.082:.082)
  shoe.p.x+=roll*Math.cos(heading)
  shoe.p.z-=roll*Math.sin(heading)
  if(u>=1&&(size>.32||this.stride>.08))this.sound('step',shoe.p,a.i?1:-1,size,a.run)
  return u>=1
 }
 // During stance the planted sole carries the pelvis. A fixed downward
 // bob made even the fully loaded leg look crouched, especially on boots.
 balance(feet,center,hips,chest,look){
  const b=this.figure,j=b.actor.joints,k=this.stride,r=this.run
  const u=(this.phase*2)%1
  const fast=blend(.1,.82,k)
  // The trailing leg unloads while the new heel is coming down.
  // During flight both feet are free. The limiting leg still enforces
  // a small reserve for a soft landing, never an inverted knee.
  const stridePulse=(x,a,b,c,d)=>blend(a,b,x)*(1-blend(c,d,x))
  let ceiling=Infinity
  for(const foot of feet){
   const i=foot.n
   const a=b.actor.lengths[i],c=b.actor.lengths[i+1]
   const gap=foot.foot.clone().sub(j[i][0].clone().applyMatrix4(b.m[0]))
   const ph=(this.phase+(foot.left?0:.5))%1
   const walkFlex=.073+.154*stridePulse(ph,.003,.092,.10,.26)+.236*stridePulse(ph,.344,.50,.524,.68)
   const runFlex=.17+.386*stridePulse(ph,.102,.295,.32,.481)+.299*stridePulse(ph,.415,.55,.58,.79)
   const flex=lerp(walkFlex,runFlex,r)
   const target=lerp(.112,flex,fast)
   const height=Math.sqrt(Math.max(.018,a*a+c*c+2*a*c*Math.cos(target)-gap.x*gap.x-gap.z*gap.z))
   const which=+!foot.left
   const swing=this.landing?.i===which?this.landing:this.swing?.i===which?this.swing:null
   const airLift=swing?.142*blend(-.015,.115,swing.u)*(1-blend(.56,.990,swing.u)):0
   const h=height+gap.y+airLift*fast
   const smooth=Math.max(0,.016-Math.abs(ceiling-h))
   ceiling=Math.min(ceiling,h)-smooth*smooth/.064
  }
  const crest=-.025+.031*Math.cos(tau*(u+.052))
  const floor=this.floor(center.x,center.z)
  const walk=-.003-.026*(1+Math.cos(tau*(u+.013)))*k*k
  const target=lerp(walk,crest,r)-center.y+floor
  const edge=Math.max(0,.010-Math.abs(ceiling-target))
  const aim=Math.min(ceiling,target)-edge*edge/.040
  center.y+=Math.min(ceiling,lerp(0,aim,fast))
  // A heel lift frees reach. Let the pelvis recover that height over
  // several frames instead of following the ankle straight up. The
  // limit is relative to the pavement and does not constrain a jump.
  const dt=this.age-this.recoveryAge
  if(dt>=0&&dt<.106){
   const speed=.41+.07*fast+.24*r
   const previous=floor+this.recoveryHeight
   const delta=center.y-previous
   // The hips absorb loading through toe-off. Only damp a rise; the
   // support envelope above remains a hard limit on leg extension.
   if(delta>0)center.y=previous+Math.min(speed*dt,delta*(1-Math.exp(-85*dt)))
  }
  this.recoveryHeight=center.y-floor
  this.recoveryAge=this.age
  b.spine(center,hips,chest,look)
  // Once the toe has left the ground the shank folds beneath the
  // thigh. Unfold through the shin, allowing the ankle to descend with
  // the heel. Only free feet follow the arc; a planted sole cannot slide.
  for(const foot of feet){
   const step=foot.left?0:1
   const air=this.swing?.i===step?this.swing:this.landing?.i===step?this.landing:null
   if(!air)continue
   const A=air.u,G=this.steps[step],i=foot.n
   const a=b.actor.lengths[i],c=b.actor.lengths[i+1]
   const gap=foot.foot.clone().sub(j[i][0].clone().applyMatrix4(b.m[0]))
   const pulse=lerp(.078+.915*stridePulse(A,-.25,.365,.374,.968),
     .238+1.373*stridePulse(A,-.117,.443,.473,1.035),r)
   const flex=lerp(.116,pulse,fast)
   const H=Math.sqrt(Math.max(.017,a*a+c*c+2*a*c*Math.cos(flex)-gap.x*gap.x-gap.z*gap.z))
   const minY=this.floor(foot.foot.x,foot.foot.z)+G.rest.y+G.footprint(G.roll)
   const target=Math.max(foot.foot.y-gap.y-H,minY+.017*fast*Math.sin(Math.PI*A)**2)
   const motion=fast*blend(-.028,.092,A)*(1-blend(.89,1,A))
   foot.foot.y=Math.max(foot.foot.y-gap.y-H,lerp(foot.foot.y,target,motion))
  }
 }
 plantFeet(feet,center,hips,chest,look){
  const f=this.figure,j=f.actor.joints,{stride:k,phase,run}=this
  // Fit the pelvis to the planted soles before solving the knees. Ease
  // into the last few cm of travel to avoid snapping to a straight leg,
  // especially when a shorter driver is still partly outside the car.
  const offset=V()
  for(let pass=0;pass<2;pass++)for(const {n,foot} of feet){
   const toShoe=foot.clone().sub(j[n][0].clone().applyMatrix4(f.m[0])).sub(offset)
   const length=toShoe.length(),free=f.actor.lengths[n]+f.actor.lengths[n+1]-length
   const reserve=.0035+(.018*blend(.79,1.29,this.elapsed)*(1-blend(1.673,1.97,this.elapsed)))+.004*k*Math.sin(tau*phase-.34)**2+.009*run
   const limit=pass?.001:reserve+.004
   if(free<limit){
    const shift=pass?limit-free:free<reserve-.004?reserve-free:(limit-free)**2/.016
    if(this.run<.01)offset.addScaledVector(toShoe,shift/length)
    else offset.y-=shift*length/Math.max(.38,-toShoe.y)
   }
  }
  if(offset.lengthSq()>0)f.spine(center.add(offset),hips,chest,look)
 }
 // The front jamb and the trailing edge of the door define two different
 // arcs. Step behind the first arc, then come forwards through the gap.
 // All positions are in vehicle space. Timing is independent of frame rate.
 board(){
  const f=this.figure,j=f.actor.joints,d=this.door.spec,s=this.style
  const {age,elapsed:t,start,end}=this,e=(a,b)=>blend(a,b,t)
  const hub=this.car.parts.steer.position
  const reach=e(.02,.39)
  let pull=e(.41,1.415)
  if(this.leaving&&t>.80){
   // Give the door a push while the inside hand still bears weight.
   // Coast around the trailing hip, then catch it at the outside pull.
   // Match both angle and speed at the handover.
   const u=clamp((t-.80)/1.17,0,1),k=.39/1.005
   const travel=k*k*(3-2*k),speed=6*k*(1-k)*1.17/1.005
   pull=lerp(travel,1,u*u*(3-2*u))+speed*u*(1-u)*(1-u)
  }
  const back=e(.29,.855),step=e(1.10,1.96)
  const face=e(.92,1.66)*(1-e(1.995,2.81))
  const tuck=e(1.63,2.195)*(1-e(2.27,3.31))
  const roof=clamp((f.actor.centre.y-end.y-.11)*1.57+.42,.67,1.16)
  const draw=e(...enterL),inSeat=e(2.02,3.06)
  const recline=1-blend(.305,.370,j[0][0].y+end.y-f.actor.centre.y)
  const seatBend=recline*e(2.37,2.974)
  // Leave room to curl beneath the low roof, then uncurl the pelvis
  // together with the ribs as the legs come across the sill.
  const uncoil=recline*e(2.763,3.58)
  const narrow=blend(-.442,-.332,d.rear)
  const rest=e(3.47,4.18),bend=reach*(1-e(.76,1.19))
  const angle=pull*(.995-.29*e(2.04,2.537)-(.995-s.ajar-.343)*e(2.45,3.29))*(1-e(3.404,4.15))
   +.009*e(4.15,4.21)*(1-e(4.21,4.33))
  this.angle=angle
  this.door.set(angle)
  const yaw=-.04*bend-.79*face
  const torso=e(1.04,1.965)*(1-e(2.406,3.245))
  const settled=e(2.91,3.75)
  const hip=q(-.022*back*(1-step)+.18*roof*tuck,yaw,.074*inSeat-.43*roof*tuck-.89*seatBend+.862*uncoil+.032*settled)
  const chest=q(.126*bend+.12*tuck-.083*draw*(1-rest),-1.41*torso+.07*bend,
    -.013-.215*bend-roof*tuck+.119*inSeat+.335*seatBend-.418*uncoil-.033*settled)
  const early=(narrow+.62*(1-blend(.075,.135,hub.x)))*e(2.158,2.412)*(1-e(2.64,3.14))
  chest.premultiply(q(0,0,.29*early))
  chest.premultiply(q(0,-.236*narrow*e(2.88,3.191)*(1-e(3.52,4.007)),0))
  const twist=narrow*e(1.292,1.805)*(1-e(2.168,2.63))
  chest.multiply(q(0,.85*twist,0))
  const scan=.14*Math.sin(age*1.6)*(1-reach)
  const head=q(-.03*bend+.13*tuck,scan-.58*bend-.89*face+.32*draw*(1-rest)+.13*rest,
    -.044-.256*bend-.57*tuck)
  if(this.leaving){
   // The eyes and chin lead the weight shift. Keep the head down
   // until the shoulders have cleared the roof.
   const check=e(3.39,4.07)*(1-e(4.36,4.91))
   const stand=e(1.04,1.55)*(1-e(1.69,2.12))
   const brace=e(2.39,2.77)*(1-e(3.03,3.54))
   head.premultiply(q(.045*check,.39*check+.22*stand,-.087*brace-.061*stand))
   chest.multiply(q(.051*check+.032*stand,.077*check,-.067*brace))
  }
  // Move through the opening, not in a straight line from the handle
  // to the cushion. The short four-door wants the hips further forward.
  const gate=d.rear+.273,stepX=d.rear+.251-.036*narrow
  const crouch=clamp(.67*(j[14][0].y-d.handle.y-.37),.045,.124)
   +1.36*Math.max(0,.497-f.actor.lengths[8]-f.actor.lengths[9])
  const center=start.clone()
  center.x=lerp(center.x-.154*back,gate,step)-.087*e(2.06,2.4)+.049*narrow*e(1.962,2.184)*(1-e(2.19,2.38))
   -.071*narrow*e(1.26,1.53)*(1-e(1.63,1.96))
  center.x-=.054*narrow*e(1.521,1.913)*(1-e(2.064,2.279))
  center.z-=.258*back
  center.z=lerp(center.z,-d.width-.373,step)
  center.z+=.354*e(1.98,2.468)+.102*narrow*e(1.18,1.596)*(1-e(1.64,2.36))
   +.032*narrow*e(1.965,2.10)*(1-e(2.16,2.42))
  center.y=this.floor(center.x,center.z)+.0026*Math.sin(age*3.7)-.002-crouch*bend
   -.012*back*(1-step)-.103*step-.119*tuck
  center.x=lerp(center.x,end.x+.004,e(2.44,3.115))
  center.z=lerp(center.z,end.z+.008,e(2.15,3.03))
  f.spine(center,hip,chest,head)
  const aim=f.actor.centre.clone().applyMatrix4(f.m[4])
  const shift=end.clone().sub(aim)
  const sink=e(2.79,3.02)*(1-e(3.02,3.28))
  center.y+=e(1.788,2.068)*(shift.y-(.058+.024*narrow*e(1.90,2.09)*(1-e(2.132,2.31))-.035*recline*e(2.274,2.61))*tuck-(.012-.01*recline)*sink)
  const rail={tsubame:.010,shihu:.006,kitsune:.016,mikado:.017,rusa:.016,okami:.012}[this.car.id]
  center.x+=e(3.02,3.65)*shift.x-rail*settled
  center.y+=.016*uncoil+.005*settled+.012*recline*e(2.82,2.996)*(1-e(3.055,3.25))+.012*recline*e(2.785,2.978)*(1-e(3.06,3.27))
  center.z+=rest*(shift.z+.008)
  // Let the neck uncurl last under the coupé's lower headliner.
  if(this.car.id==='mikado'){
   const duck=e(2.703,3.024)*(1-e(3.15,3.53))
   center.y-=.016*e(2.71,3.02)
   head.multiply(q(0,0,-.217*duck))
  }
  f.spine(center,hip,chest,head)
  f.features(this.leaving?gettingOut(this.car.id,age,t):gettingIn(this.car.id,age,t,this.runUp),0)
  f.U.shelter.value=.95*inSeat
  if(f.U.sitCloth)f.U.sitCloth.value=e(1.38,2.105)
  if(f.U.satchel)f.U.satchel.value=e(1.30,2.716)
  const feet=[]
  for(const side of [-1,1]){
   const left=side<0,n=left?5:11
   const gait=this.steps[+!left]
   const foot=gait.rest.clone().add(start)
   const slide=left?e(...backL):e(...backR)
   foot.x-=slide*(left?.156:.148)
   foot.z-=slide*(left?.217:.082)
   if(!left&&s.retreat){
    foot.x-=slide*s.retreat
    foot.z-=slide*s.retreat
   }
   foot.y+=.057*Math.sin(slide*Math.PI)
   const move=left?e(...plant):0
   foot.x=lerp(foot.x,stepX,move)
   foot.z=lerp(foot.z,-d.width-.213,move)
   foot.y+=.097*Math.sin(move*Math.PI)
   const inside=left?draw:e(...enterR)
   const pedal=left?e(3.42,3.94):e(2.51,3.1)
   const sweep=Math.sin(Math.PI*inside)
   const floor=.204+j[n+2][0].y
   foot.x=lerp(foot.x,.108,inside)+(hub.x+.015)*pedal+(left?.028:.34)*sweep+.026*(left?inside:0)
   if(!left){
    const short=1-blend(.697,.752,f.actor.lengths[n]+f.actor.lengths[n+1])
    foot.x=lerp(foot.x,hub.x+.146,blend(.41,.856,inside))-.018*pedal
     -.152*short*blend(.21,.74,inside)*(1-blend(.80,1.16,inside))*(1-pedal)
   }
   foot.z=lerp(foot.z,end.z+side*.126,inside)
   if(!left)foot.z+=(.032+.013*narrow)*e(1.488,1.815)*(1-e(1.9,2.093))
   const base=this.floor(foot.x,foot.z)
   const brace=left?e(3.39,3.875):e(2.83,3.45)
   const roll=.19*pedal+.107*sweep+(.72+.09*recline)*brace
   foot.y=lerp(foot.y+base,floor,inside)+(left?.201:.153)*sweep+gait.footprint(roll)
   if(!left)foot.y+=(.026+.041*narrow)*e(1.583,1.805)*(1-e(1.901,2.085))
   foot.y+=(left?.123:.096)*sweep*(1-blend(.29,.563,inside))
   if(left){
    const sill=e(2.59,2.816)*(1-e(2.88,3.15))
    foot.y+=.079*e(2.805,3.003)*(1-e(3.003,3.32))+.029*sill
   }
   const raised=left?e(2.46,3.05):e(2.016,2.67)
   const knee=V(1,1.35*raised,side*(.10+.16*step*(1-pedal)))
     .applyQuaternion(q(0,yaw*(left?.53:.47),0))
   knee.z+=side*(.099+.033*recline)*brace
   if(left)knee.z-=.252*e(2.49,2.739)*(1-e(2.87,3.13))
   if(!left)knee.lerp(V(1,.233-.207*narrow,.81+.70*narrow),e(2.026,2.315)*(1-e(2.478,2.85)))
   // Pass the leading knee under the door pull, not under the chin.
   // Carry the trailing boot forward as it clears the sill.
   if(left){
    const arc=e(2.84,3.19)*(1-e(3.5,3.76))
    foot.x+=.087*arc*e(3.127,3.366)
    knee.lerp(V(1,.414+.14*recline,-.443-.095*recline),arc)
   }else{
    const entry=e(2.013,2.162)*(1-e(2.22,2.38))*(1-.87*blend(.76,.804,f.actor.lengths[11]+f.actor.lengths[12])*(1-recline))
    knee.lerp(V(1,.163,.315),entry)
    foot.x+=.034*entry
   }
   const toe=-.49*slide*(1-inside)-.082*side
   const shoe=q(0,toe,roll)
   feet.push({side,n,foot,knee,shoe})
   const plane=this.ground[left?0:1]
   plane.visible=inside<.25
   plane.rotation.y=toe
   plane.position.copy(V(.064,0,0).applyQuaternion(q(0,toe,0)).add(foot))
   plane.position.y=base+.020
   plane.material.uniforms.opacity.value=clamp(.62-3.55*(foot.y-base-j[n+2][0].y),0,.62)
  }
  // Seat position and shin length determine the reach to the pedals.
  // Allow the longest boot tip plus 8 mm.
  const toeRoom={tsubame:.193,shihu:.179,kitsune:.183,mikado:.200,rusa:.213,okami:.187}
  const highToe={tsubame:.168,shihu:.155,kitsune:.158,mikado:.168,rusa:.186,okami:.162}
  const stop=hub.x+.45-highToe[this.car.id]-.008
  for(const {side,n,foot} of feet){
   const ready=side<0?e(3.374,3.962):e(2.88,3.643)+.695*recline*e(2.48,2.83)*(1-e(2.88,3.643))
   if(ready<=0)continue
   const start=j[n][0].clone().applyMatrix4(f.m[0])
   const a=f.actor.lengths[n],b=f.actor.lengths[n+1]
   const rise=a*(side<0?.17:.197)
   const reach=Math.sqrt(Math.max(0,a*a-rise*rise))+
     Math.sqrt(Math.max(.002,b*b-(start.y+rise-foot.y)**2))
   const pedalX=start.x+Math.sqrt(Math.max(.01,reach*reach-(foot.z-start.z)**2))
   const tread=blend(.25,.88,ready)
   const ceiling=lerp(hub.x+.45-toeRoom[this.car.id]-.009,stop,tread)
   foot.x+=clamp(Math.min(pedalX,ceiling)-foot.x,0,.265)*ready
  }
  this.plantFeet(feet,center,hip,chest,head)
  for(const {side,n,foot,knee,shoe} of feet){
   f.limb(n,foot,knee,shoe)
   const left=side<0,a=n+3
   const shoulder=j[a][0].clone().applyMatrix4(f.m[2])
   const hanging=j[a+2][0].clone().sub(j[a][0])
   const upper=f.actor.lengths[a],fore=f.actor.lengths[a+1]
   const span=Math.sqrt(upper*upper+fore*fore+2*upper*fore*Math.cos(.31))
   const rim=this.rim[left?0:1]
   const air=rim.room*(1-(left?e(.44,.91):reach))
   hanging.z+=side*air
   const wrist=hanging.setLength(span).applyQuaternion(q(0,yaw,0)).add(shoulder)
   const hand=q(0,yaw,0)
   const onRim=left?e(4.01,4.77):e(2.22,3.20)
   const hold=left?e(1.64,1.995)*(1-e(2.23,2.585))+e(2.823,3.306)*(1-e(3.97,4.24)):e(.235,.382)*(1-e(.733,.927))
   const curl=left?e(4.64,4.90):e(3.07,3.34)
   f.U.settling.value.setComponent(+!left,blend(.38,1,curl))
   f.U.carpal.value.setComponent(+!left,blend(.38,.986,onRim))
   f.U.handBend.value.setComponent(+!left,.09+.76*hold+.91*curl)
   if(left){
    const grip=e(1.476,2.014)
    const back=e(2.25,3.341)
    const raise=e(.94,1.487)
    const free=e(2.128,2.614)*(1-e(2.656,3.316))
    const point=V(.214-.319*back,this.car.geo.cab[1]-.094+.050*free,
      -.674+.142*rim.size+.059*(1-hold)+.085*free+.010*narrow*(1-back))
    wrist.z-=.069*bend
    wrist.x+=.046*e(1.12,1.331)*(1-e(1.483,1.649))
    // Let the free hand swing beside the thigh while the right hand
    // leads. Turn the arm with the ribs, then reach for the inside pull.
    const loose=V(.152+.042*e(1.41,1.73),-.486,-.071)
      .applyQuaternion(q(0,-.69*torso,0))
    const flex=.48+.106*e(1.258,1.589)
    loose.setLength(Math.sqrt(upper*upper+fore*fore+2*upper*fore*Math.cos(flex)))
    wrist.lerp(shoulder.clone().add(loose),raise)
    // Taller driver's wrist goes to the leading edge, outside his shoulder.
    const edge=narrow*e(1.67,2.05)*(1-e(2.267,2.645))
    point.x+=.044*edge-.049*narrow*e(2.654,2.963)*(1-e(3.284,3.6))
    point.y+=(.022+.077*e(2.045,2.331))*edge+.050*narrow*e(2.56,2.953)*(1-e(3.226,3.42))
    point.z+=.018*narrow*e(1.937,2.109)*(1-e(2.21,2.368))-.021*edge
    wrist.lerp(onDoor(d,point,angle),grip)
    wrist.z-=.056*e(4.014,4.125)*(1-e(4.2,4.4))
    hand.slerp(q(0,-angle,0).multiply(rim.hook),grip)
   }else{
    const grip=reach*(1-e(.825,1.264))
    const [x,y,z]=s.latch
     const point=d.handle.clone().addScaledVector(V(x,y,-z),.001)
    const release=e(.726,1.069)
    point.x-=(d.handle.x-d.rear+.239)*release
    point.z-=.037*e(.742,.917)
    point.y+=.104*e(.739,1.064)
    const gather=e(.72,.965)
    wrist.lerp(shoulder.clone().add(V(.251,-.316,.155)),gather)
    const follow=angle-.64*e(.856,1.32)
    wrist.z+=.012*(1-grip)*(1-gather)-.027*e(.861,.961)*(1-e(1.052,1.155))
    wrist.lerp(onDoor(d,point,follow),grip)
    wrist.z-=.025*Math.sin(Math.PI*reach)
    // Turn the hand along the outside of the opening door.
    const free=e(.784,.902)*(1-e(.935,1.118))
    wrist.x+=.071*free
    wrist.z-=.059*free+.052*e(.90,.994)*(1-e(1.046,1.177))
    wrist.x+=.079*e(.87,1.08)*(1-e(1.08,1.472))
    hand.slerp(q(0,-follow,0).multiply(rim.hook),grip)
     const axis=j[16][1].clone().sub(j[16][0]).normalize()
     hand.multiply(new T.Quaternion().setFromAxisAngle(axis,.32*grip))
    const lift=e(1.18,1.83)
    wrist.lerp(shoulder.clone().add(V(.136-.028*narrow,-.165+.103*e(1.88,2.284),.279)),lift)
    hand.slerp(q(0,-.813,1.108),lift)
   }
   wrist.lerp(rim.at,onRim)
   const sweep=Math.sin(Math.PI*onRim)
   if(left){
    const lead=blend(.29,.678,onRim)
    wrist.z+=.050*sweep*(1-lead)
    wrist.y+=.109*sweep*(1-lead)
    // Pass beneath the window ledge, then bring the fingertips in from
    // outside the ring. Larger cuffs need the largest elbow clearance.
    const clear=(this.car.id==='shihu'||this.car.id==='rusa'||this.car.id==='mikado')?1:0
    wrist.addScaledVector(rim.out,(.082+.039*clear)*lead*sweep+(.025+.017*clear)*blend(.58,.78,onRim)*(1-blend(.826,.984,onRim)))
   }else wrist.addScaledVector(rim.out,(.081+.044*narrow)*sweep)
   wrist.addScaledVector(rim.back,(left?.083:.082)*sweep)
   hand.slerp(rim.hand,blend(0,.82,onRim))
   const dir=wrist.clone().sub(shoulder),slack=upper+fore-dir.length()
   if(slack<.038){
    const gap=slack<-.01?.014:slack+(.038-slack)**2/.096
    wrist.lerp(shoulder.clone().addScaledVector(dir,(upper+fore-gap)/dir.length()),1-blend(.68,1,onRim))
   }
   const pole=elbowGuide(left,wrist,shoulder,e,{bend,air,yaw,early,narrow,style:s,time:t})
   if(left){
    const guide=e(.93,1.34)*(1-e(1.578,1.852))
    const follow=V(-.96,-.52,-.198).applyQuaternion(q(0,-.81*torso,0))
    pole.lerp(follow,guide)
    // Transport the free arm through its turn in the plane normal to
    // the reach. Near-opposite poles in this interval can snap the elbow.
    const smooth=e(1.379,1.505)*(1-e(1.817,1.921))
    if(smooth>0){
     const axis=wrist.clone().sub(shoulder).normalize()
     const fwd=V(1,0,0).addScaledVector(axis,-axis.x).normalize()
     const lift=blend(.425,.459,s.ajar)
     const target=lerp(3.753+.97*lift,-.787,narrow)
     const start=2.75-.226*e(1.368,1.621)
     const theta=lerp(start,target,e(1.498-.055*narrow,1.854-.041*narrow))
     pole.addScaledVector(axis,-axis.dot(pole)).normalize()
      .lerp(fwd.applyAxisAngle(axis,-theta),smooth)
    }
    if(narrow){
     const arc=narrow*e(1.634,1.874)*(1-e(2.285,2.506))
     const axis=wrist.clone().sub(shoulder).normalize()
     const away=V(.63,-.85,.439-.335*e(2.124,2.36))
     const angle=(.477+.707*e(1.779,2.031))
     const brace=V(1,0,0).addScaledVector(axis,-axis.x).normalize().applyAxisAngle(axis,angle)
     away.lerp(brace,1-e(2.041,2.149))
     pole.addScaledVector(axis,-axis.dot(pole)).normalize()
      .lerp(away.addScaledVector(axis,-axis.dot(away)).normalize(),arc)
    }
    hand.slerp(q(.016,-.73*torso,.46+.116*torso),guide)
   }
   const freeHand=left?lerp(e(2.174,2.484),.67*e(1.665,1.825)+.33*e(2.181,2.489),narrow)*(1-e(2.71,3.13))+e(3.955,4.195)*(1-e(4.28,4.55)):0
   pole.lerp(V(-.84,-.64,side*(left?Math.min(.277,rim.flare):rim.flare)),left?e(4.389,4.756):e(2.62,3.18))
   if(left)pole.z+=(.26+(this.car.id==='rusa'?.117:0))*e(4.297,4.518)*(1-e(4.616,4.77))
   f.limb(a,wrist,pole,hand,left?lerp(.59,.49,freeHand):.54)
  }
  f.skirt()
 }
 pose(){
  this.pan?.(this.elapsed)
  if(this.enter){this.current=null;return this.board()}
  const f=this.figure,j=f.actor.joints
  const {age,phase,stride:k,style:s,run}=this
  const sway=-k*Math.sin(tau*phase),swing=k*Math.cos(tau*phase)
  const yaw=this.yaw
  const strideQ=q(0,this.yaw,0)
  const breathe=.0026*Math.sin(age*3.7)
  const hips=q(-.041*sway,yaw-(.078+.04*run)*swing,-.044*run)
  const chest=q(.027*sway,yaw+(.080+.068*run)*swing,-.013-s.slope*k-.128*run)
  const portrait=blend(.2,1,this.portrait)
  // Let the first expression be readable as the camera arrives.
  // Release it into an idle glance when the player starts orbiting.
  const art=this.art
  const hold=portrait*(1-blend(2.14,3.06,this.viewAge))*(1-blend(.09,.85,Math.abs(this.orbit)))
  const scan=lerp(.14*Math.sin(age*1.6)*(1-k)*(1-.72*portrait)
   +portrait*(art.yaw-.065*this.orbit),art.yaw,hold)
  const look=q(art.roll*hold-.03*sway,yaw+scan,lerp(-.044,art.nod,hold)-.02*swing-.047*run)
  const impulse=this.current=this.behavior.sample()
  const center=this.pos.clone()
  if(impulse){
   const a=impulse
   center.add(V(.022*a.lean,0,a.offset).applyQuaternion(strideQ))
   hips.multiply(q(a.bank,a.yaw*.22,-a.lean*.148))
   chest.multiply(q(a.tip,a.yaw,-a.lean))
   look.multiply(q(a.tilt,a.headYaw,a.nod))
  }
  center.add(V(.019*k+.001*run,0,(.031-.015*run)*sway).applyQuaternion(strideQ))
  center.y=this.floor(center.x,center.z)+breathe-.002-lerp(.037*k*Math.cos(tau*phase)**2,.074*Math.sin(tau*(phase-.082))**2-.026,run)
  f.spine(center,hips,chest,look)
  const face=onFoot(this.car.id,age,k,run,this.auto,this.pos.distanceTo(this.start))
  face.gaze=face.gaze*(1-.65*portrait)-portrait*.19*this.orbit
  if(hold>0)for(const [key,value] of Object.entries({blink:art.blink,brow:.06,gaze:art.gaze,jaw:art.jaw,smile:.05,down:0,attention:0})){
   face[key]=lerp(face[key],value,hold)
  }
  f.features(withExpression(face,impulse),.16*k)
  const feet=[]
  // On a sudden reversal the support foot can still face the old
  // heading. Keep the knees on their own side until the foot catches up.
  const stance=this.steps[1].p.clone().sub(this.steps[0].p)
  const square=stance.dot(V(0,0,1).applyQuaternion(strideQ))
  const apart=(.53+.4*run)*(1-blend(.028,.155+.02*run,square))
  for(const side of [-1,1]){
   const left=side<0,n=left?5:11
   const gait=this.steps[+!left]
   const foot=gait.p.clone()
   const push=-.48*(gait.push||0)
   if(push){
    // Pivot on the ball of the foot before the free swing starts.
    const roll=gait.footprint.travel(push),heading=gait.yaw-.082*side
    foot.x+=roll*Math.cos(heading)
    foot.z-=roll*Math.sin(heading)
    foot.y+=gait.footprint(push)
   }
   const base=this.floor(foot.x,foot.z)
   foot.y+=base
   const knee=V(1,0,side*(.066+.009*k+apart)).applyQuaternion(strideQ)
   const shoe=q(0,gait.yaw-.082*side,gait.roll+push)
   feet.push({side,left,n,foot,knee,shoe})
   const plane=this.ground[left?0:1]
   plane.visible=true
   plane.rotation.y=gait.yaw
   plane.position.copy(V(.064,0,0).applyQuaternion(strideQ).add(foot))
   plane.position.y=base+.020
   plane.material.uniforms.opacity.value=clamp(.62-3.55*(foot.y-base-j[n+2][0].y),0,.62)
  }

  this.balance(feet,center,hips,chest,look)
  for(const {side,left,n,foot,knee,shoe} of feet){
   f.limb(n,foot,knee,shoe)
   const a=n+3
   const shoulder=j[a][0].clone().applyMatrix4(f.m[2])
   const hanging=j[a+2][0].clone().sub(j[a][0])
   // Upper arms lag the opposite leg. Use the included elbow angle,
   // never a constant wrist lift that folds both arms up as we walk.
   const wave=k*Math.cos(tau*phase-.23)*side
   const flex=.31+k*(.046+.16*wave)
   const upper=f.actor.lengths[a],fore=f.actor.lengths[a+1]
   const span=Math.sqrt(upper*upper+fore*fore+2*upper*fore*Math.cos(flex))
   hanging.x+=1.08*s.swing*wave
   const room=this.rim[left?0:1].room
   hanging.z+=side*(room-.003*k)
   hanging.setLength(span)
   // Tuck the elbows and drive them behind the ribs. The forearm
   // gets its own arc instead of swinging from the shoulder as one.
   const drive=.51*wave-.232
   const carry=drive+1.54+.103*wave
   hanging.lerp(V(upper*Math.sin(drive)+fore*Math.sin(carry),
    -upper*Math.cos(drive)-fore*Math.cos(carry),side*(.084+room-.023*wave)),run)
   const wrist=hanging.applyQuaternion(q(0,yaw,0)).add(shoulder)
   const hand=q(.026*k*side,yaw,lerp(.33*wave+.05*k,carry-.31,run))
   f.U.handBend.value.setComponent(left?0:1,lerp(.09+.06*swing*side,.82+.09*wave,run))
   const pole=V(-.84,-.57,side*lerp(.21+16*room+.33*k,.18+5.6*room,run))
   f.limb(a,wrist,pole.applyQuaternion(strideQ),hand,.34)
   if(impulse)performArm(f,a,chest,impulse)
  }
  f.skirt()
 }
 draw(cam){
  this.pose()
  this.group.matrix.copy(this.space)
  this.group.updateMatrixWorld(true)
  const t=this.elapsed
  const approach=blend(-3.35,-.63,this.pos.x),a=blend(.24,2.99,t)
  const drift=blend(1.24,3.77,t),open=blend(.18,1.32,t)*(1-blend(2.22,3.36,t))
  const pos=V(lerp(this.pos.x-2.15,-.57,a),1.32+.14*approach-.31*drift,
    -2.70+.68*approach*(1-blend(.13,1.62,t))-.19*open)
  const target=V(lerp(this.pos.x+.59,-.20,a),.89+.025*approach-.088*drift,
    lerp(this.pos.z+.48,-.50,a)-.27*open)
  // Follow the weight to the sill. Keep the planted shoe in the
  // picture until it has cleared the door, then settle on the face.
  const low=approach*(1-blend(2.87,3.514,t))
  const crouch=blend(1.49,2.36,t)
  target.y-=low*(.076+.146*crouch+.075*(1-blend(.92,1.42,t)))
  let fov=49+2.2*open+approach*4.6*(1-blend(1.96,3.84,t))-18*blend(2.05,3.88,t)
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
  this.pan?.welt.dispose()
  this.door.dispose()
 }
}
