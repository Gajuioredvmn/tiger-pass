import {doorClock,path} from './door-curve.js'
import {threshold,plantMark,footContact} from './door-step.js'
// Optional single-player walk-up. All poses and controls live in the
// parked car's coordinate system, independent of the road's heading.
import {reachPanel} from './door-panel.js'
import {footprint,supportedVelocity,evade,walk,balance,carryTurn,pivotFeet,toeOut} from './stride-support.js'
import {gaitFor,armSwing,clearSwing} from './gait.js'
import {sign} from './hand-signs.js'
import {personalTouch} from './door-manner.js'
import * as T from '../lib/three.module.min.js'
import {parkedHold,wristRest} from './rim-style.js'
import {StrideActing,atRest} from './stride-acting.js'
import {FootWind} from './foot-wind.js'
import {Behavior} from './driver-behavior.js'
import {performArm,withExpression} from './gesture.js'
import {gettingIn,onFoot} from './driver-manner.js'
import {Figure} from './driver-model.js'
import {driverFit} from './seated-driver.js'
import {fitBolster} from './seat-cushion.js'
import {DriverDoor,onDoor} from './car-door.js'
import {DoorCabin} from './door-cabin.js'
import {VCOM} from './glsl.js'
const V=(...a)=>new T.Vector3(...a)
const upAxis=V(0,1,0),reachAxis=V(0,0,1)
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
const toeRoom={
 tsubame:[.193,.168],shihu:[.179,.155],kitsune:[.183,.158],
 mikado:[.200,.168],rusa:[.213,.186],okami:[.187,.162]
}
// Let the near shoulder clear the sloped glass on entry, before
// turning the hips through the opening.
const shoulderRoom={tsubame:.33,shihu:0,kitsune:0,mikado:1,rusa:.61,okami:.25}
// Horizontal clearance at the backrest and vertical clearance at the
// header, in metres. The front of the seat sits higher than its centre.
const railSpace={tsubame:.010,shihu:.006,kitsune:.016,mikado:.017,rusa:.016,okami:.012}
const headroom={tsubame:.017,shihu:.013,kitsune:.024,mikado:.036,rusa:.016,okami:.008}
const crownPassByCar={tsubame:.012,shihu:.026,kitsune:.018,mikado:.017}
// Vertical travel from standing, measured as the shoe clears the sill,
// weight shifts to the cushion and the trailing leg starts to follow.
const sitArc={
 tsubame:[.078,.099,.152,.25,.323],
 shihu:[.077,.094,.127,.185,.224],
 kitsune:[.079,.097,.137,.215,.278],
 mikado:[.095,.125,.182,.302,.412],
 rusa:[.08,.11,.142,.224,.305],
 okami:[.077,.094,.134,.183,.226]
}
const style={
 tsubame:{speed:1.56,stride:.60,swing:.18,slope:.055,ajar:.393,room:.015,latch:[-27,66,48.1,1],lift:[-0.039,0.227,0.488,0.672,0.732,0.64,0.374]},
 shihu:  {speed:1.31,stride:.52,swing:.14,slope:.027,ajar:.356,room:.043,latch:[-36,53,47,4.3],lift:[0.032,0.292,0.526,0.656,0.705,0.634,0.461],retreat:.019},
 kitsune:{speed:1.25,stride:.57,swing:.11,slope:.048,ajar:.373,room:.031,latch:[-27,65,50.8,4.7],lift:[-0.012,0.243,0.488,0.661,0.705,0.596,0.303]},
 mikado: {speed:1.48,stride:.63,swing:.17,slope:.022,ajar:.459,room:.009,latch:[-28,66,47.8,4.8],lift:[0.064,0.352,0.634,0.814,0.852,0.748,0.471],retreat:.017},
 rusa:   {speed:1.41,stride:.62,swing:.15,slope:.029,ajar:.482,room:.010,latch:[-35,63,48.6,4.8],lift:[-0.071,0.162,0.39,0.547,0.651,0.672,0.531]},
 okami:  {speed:1.18,stride:.52,swing:.12,slope:.078,ajar:.425,room:.024,latch:[-37,61,42.6,-1.6],lift:[0.243,0.537,0.808,0.966,0.971,0.804,0.537]}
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
const enterR=[1.565,2.391],enterL=[2.916,3.823]
export const cues=[[.39,'latch'],[backL[1],'step',-1],[backR[1],'step',1],
 [plant[1],'step',-1],[enterR[1],'mat',1],[2.887,'seat'],[4.13,'close']]

// Get straight to the pull, roll the wrist around it, plant the outside
// shoe and sit in one motion. Give the leading knee time to clear the
// sill. The camera can settle as the last hand comes back to the wheel.
function entering(look,reach,plant,knee,load){
 return doorClock([
  0,look, .235,look, .391,.71, .58,.84, .74,reach-.24, .87,reach,
  1.052,plant, 1.19,plant, 1.37,.98, 1.52,1.06, 1.718,knee,
  1.93,load, 2.064,load-.24, 2.24,.76, 2.44,.62, 2.57,.60,
  2.91,.88, 3.32,.91, 3.62,.73, 3.78,1.03, 3.94,1.01,
  4.17,.58, 4.39,.61, 4.595,.52, 4.756,.83, finish,.80
 ])
}
const entryPace={
 tsubame:entering(.58,1.31,1.09,1.18,1.35),
 shihu:entering(.56,1.40,1.20,1.15,1.16),
 kitsune:entering(.49,1.39,1.16,.97,1.06),
 mikado:entering(.89,1.36,1.14,.85,1.22),
 rusa:entering(.47,1.27,1.09,.79,1.11),
 okami:entering(.62,1.40,1.18,1.17,1.17)
}
// Height still carried on the outside foot as the other knee passes
// the opening. Low buckets and long shins need the most travel here.
const transfer={tsubame:.094,shihu:.045,kitsune:.086,mikado:.137,rusa:.096,okami:.087}
export const clock=(time,id)=>entryPace[id].at(time)

// The pole sets the plane in which the two fixed-length arm bones bend.
// Times are authored on the same clock as the footsteps and door, in s.
// Interpolate the plane around the shoulder-to-palm axis when clearing
// a tight jamb. Blending opposite poles directly can flip an elbow.
function elbowGuide(left,wrist,e,{bend,air,yaw,narrow,style,time}){
 const pulse=(a,b,c,d)=>e(a,b)*(1-e(c,d))
 const side=left?-1:1
 const turnOut=left?1-e(.953,1.36):1-e(.782,1.063)
 const opening=1.09*e(.32,.72)*turnOut
 const pole=V(-.84,-.57,side*(.21+.17*bend+16*air)-opening).applyQuaternion(q(0,yaw,0))
 if(!left){
  pole.z+=latchGuide(style.lift,time)*pulse(.16,.372,.746,.960)
  // Leave the exterior handle, tuck the elbow and reach for the rim.
  pole.lerp(V(.28,-.91,.98),e(.739,1.025))
   .lerp(V(.75,-.83,.25),e(1.49,1.976))
   .lerp(V(-.84,-.57,.21),e(2.025,2.55))
  pole.x-=(.82-.766*narrow)*pulse(1.41,1.654,1.887,2.088)
  return pole
 }
 // Between these two reaches, doorElbow transports the bend with the
 // chest. Only the approach and the release use a car-space guide.
 if(time<1.453)pole.lerp(V(-.41,-.26,-.77),e(.805,1.398))
 else pole.copy(V(.22,-.931,.39)).lerp(V(-.84,-.57,-.21),e(4.395,4.745))
 // Slide along the pull before releasing it. The apron and the jacket
 // both need room for the wrist as it turns over for a driving grip.
 const cuff=blend(.021,.039,style.room)
 const slide=cuff*pulse(3.75,4.018,4.172,4.425)
 const close=narrow*pulse(3.48,3.8,4.15,4.5)
 wrist.x+=.085*slide+.06*close
 wrist.y+=.010*slide+.045*close
 wrist.z-=.010*slide
 // Leave room for the tall driver's fingers over the short door.
 wrist.y+=(.015+.10*e(2.026,2.319))*narrow*pulse(1.64,1.944,2.613,2.996)
 return pole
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
 const angle=parkedHold[cv.id][indexSide]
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
  this.acting=new StrideActing(cv.id)
  this.wind=new FootWind(cv.id)
  this.conditions={}
  this.current=null
  this.event=event
  this.door=new DriverDoor(cv)
  cv.boarder=this
  this.pan=actor.h.seat?fitBolster(cv,actor.h.seat):null
  const d=this.door.spec
  this.start=V(d.handle.x-.184,0,-d.width-.422)
  this.end=driverFit(cv,actor)
  this.rim=[rimRest(cv,actor,-1),rimRest(cv,actor,1)]
  // Shorter drivers sit a little closer to the wheel. Keep a small
  // reserve for elbow flexion, even after leaning against the seat.
  this.end.x+=clamp(.561-actor.reach,.029,.105)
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
  this.travelSpeed=0
  this.input=V()
  this.gait=gaitFor(actor.id)
  this.curvature=this.twistRate=this.glance=this.alongEdge=0
  this.direct=false
  this.anticipation=this.pitch=this.beat=this.armDrive=this.armSpeed=0
  this.age=this.phase=this.stride=this.yaw=this.elapsed=this.angle=this.run=this.jog=this.dash=this.lengthen=this.burst=this.build=this.effort=0
  this.sprint=this.kick=this.drive=this.runOut=this.brace=this.coast=0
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
 move(forward,side,run=0,burst=0,sprint=0){
  if(this.enter)return
  this.input.set(forward,0,side).clampLength(0,1)
  this.jog=clamp(Number(run)||0,0,1)
  this.burst=clamp(Number(burst)||0,0,1)
  this.sprint=clamp(Number(sprint)||0,0,1)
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
 street(sky,rain,wet,snow,dark,elevation,thunder=false,horn=false,shelter=0,time=this.age){
  const o=this.conditions
  o.cold=!!snow
  o.rain=!o.cold&&rain>(o.rain?.013:.025)
  o.wetRoad=!o.cold&&wet>.14
  this.wind.sample(this,sky,shelter,time)
  o.wind=this.wind.storm>.165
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
  const count=Math.ceil(dt*120-.000001)
  for(let remaining=count;remaining>0;remaining--){
   const tick=dt/count
   this.advance(tick)
   this.wind.advance(this,tick)
   if(this.enter)continue
   // The return button works from across the street. A hand can only
   // reach the actual door from much closer.
   this.nearDoor=this.pos.distanceTo(this.start)<1.13
   this.acting.advance(this,tick)
   this.behavior.advance(tick,{
    ...this.conditions,near:this.nearDoor,heading:this.yaw,byBoot:this.pos.x<-1.71,
    compact:this.people?.tight>.11||this.acting.squeeze>.12,
    reaching:this.acting.action?.weight>.14,
    catchingBreath:this.acting.runner.hold,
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
  let target=this.portrait>0?V():this.auto?this.goal().clone().sub(p).multiplyScalar(3.75).clampLength(0,1):this.input
  if(this.people)target=this.people.steer(target,dt)
  if(!this.auto&&this.approach)target=this.approach(target)
  const r=target.length()
  // Slide the last half-step up to the lock. A centimetre of travel
  // past the mark must not make the driver turn and face backwards.
  let heading=r>.04?Math.atan2(-target.z,target.x):this.auto||this.portrait>0?0:this.yaw
  if(this.auto)heading*=blend(.08,.47,p.distanceTo(this.start))
  // Follow a wall or a queue along its tangent. The desired direction
  // can be a full quarter turn away from where the feet actually go.
  const guide=this.alongEdge
  const slip=guide?turn(heading,this.alongYaw):0
  heading+=guide*slip*(1-blend(1.21,1.81,Math.abs(slip)))
  const direct=this.direct=!!this.hull&&!this.auto&&!this.go
  const speedIn=v.length()
  const incoming=Math.atan2(-v.z,v.x)
  let twist=turn(this.yaw,heading)
  // At the antipode a thumb moving either side of centre must not
  // reverse a turn which has already started.
  if(direct&&Math.abs(twist)>3.04&&this.twistRate*twist<-.95)twist-=Math.sign(twist)*tau
  const cut=direct?blend(.22,2.4,Math.abs(twist)):0
  const spread=this.steps[1].p.clone().sub(this.steps[0].p)
  // Look towards the stick first. Through a fast cut the pelvis
  // follows the change of travel, limiting twist on the loaded knee.
  const line=direct&&r>.12?turn(incoming,heading):0
  const outside=Math.sign(line)===Math.sign(twist)?Math.max(0,Math.abs(line)-.21):0
  const hip=twist-Math.sign(twist)*Math.min(Math.abs(twist),outside)*blend(1.65,5.6,speedIn)
  const limit=direct?8.15:3.94
  const rate=clamp(hip*(direct?15:10),-limit,limit)
  this.twistRate=lerp(this.twistRate,rate,1-Math.exp(-27*dt))
  const delta=clamp(this.twistRate*dt,Math.min(0,twist),Math.max(0,twist))
  const base=Math.atan2(spread.x,spread.z)
  const open=turn(this.yaw,base)*Math.sign(delta)
  // Let the outside foot come around before the hips. This also
  // keeps a 180 degree turn from rotating a knee past its neighbour.
  const stance=this.steps[1-(this.swing?.i??this.next)]
  const trailing=turn(stance.yaw,this.yaw)*Math.sign(delta)
  const free=1-.92*blend(.521,1.09,trailing)
  this.yaw+=delta*(.21+.79*blend(-1.55,-1.22,open))*(direct?.76+.24*free:free)
  if(direct)pivotFeet(this,dt)
  const straight=direct?1-.78*cut:Math.max(0,Math.cos(turn(this.yaw,heading)))
  // The gaze starts turning before the shoulders. Give a braking
  // step time to straighten the torso, even after the stick returns.
  const look=r>.04?clamp(twist,-1.014,1.014):0
  this.glance=lerp(this.glance,look,1-Math.exp(-26*dt))
  this.anticipation+=(this.glance-this.anticipation)*(1-Math.exp(-16*dt))
  const braking=clamp(r*straight-this.stride,-.84,1)
  this.pitch+=(braking-this.pitch)*(1-Math.exp(-9*dt))
  // Shorten the next step before a pivot or a boundary. Waiting to
  // brake until the hip stops would send the swing foot into the car.
  const facing=direct?1-.85*blend(.55,1.99,Math.abs(twist)):blend(.80,.988,straight)
  // In the interactive room the driver may approach the mirror at any
  // heading. Allow space to complete the stride and swing the outside arm.
  const manual=this.view.inspectionLane&&!this.auto
  const coastDown=r<.13&&!this.auto&&this.portrait===0
  // On release the stick has no bearing, but the runner still does.
  // Check the space ahead of the actual leading foot.
  const room=this.clearance(coastDown&&speedIn>2.24?v.clone().normalize():target,manual)
  const rush=this.auto?(this.runUp?facing*blend(.52,1.31,p.distanceTo(this.start))*blend(.24,1.10,room):0):
    this.jog*facing*blend(.21,.93,room)
  // Push all the way through the jog. Let the first two steps gather
  // momentum before opening up on an empty stretch. A doorway, crowd,
  // automatic approach or change in bearing brings the feet back in.
  const jog=1.72*s.speed+.16
  const roomToRun=blend(1.15,2.86,room)*(1-this.alongEdge)
  const go=this.auto?0:roomToRun*clamp((r-.806)/.194,0,1)*blend(.36,.65,rush)*(direct?1-.5*cut:blend(.838,.995,straight))
  this.dash=clamp(this.dash+dt*(go>this.dash?Math.min(1.02,(go-this.dash)/dt):-Math.min(3.19,(this.dash-go)/dt)),0,1)
  // The last gear needs room to finish a long airborne step and
  // brake. Gather speed progressively even if the thumb skips a band.
  const power=this.auto?0:this.burst*blend(.57,.96,this.dash)*blend(1.77,3.64,room)*facing
  this.build+=clamp(power-this.build,-3.45*dt,1.67*dt)
  const fast=lerp(jog,this.gait.speed,blend(.24,1,this.dash))
  // One more surge on clear ground. The first four stick plateaus are
  // unchanged. Even a hard flick has to pass through the previous gait.
  const kick=power*this.sprint*blend(.73,1,this.build)*blend(3.65,5.7,room)
  this.kick+=clamp(kick-this.kick,-3.3*dt,1.58*dt)
  this.topSpeed=lerp(lerp(fast,this.gait.burst,this.build),this.gait.sprint,this.kick)
  const max=lerp(s.speed,this.topSpeed,rush*straight*straight*blend(.32,1,this.stride))
  const speedFactor=direct?1-.55*cut:lerp(.22+.78*straight,.10+.90*straight**4,this.auto?+this.runUp:this.jog)
  // Keep the feet committed to the ground or flight already in progress.
  // Leave time for the leading heel to come down before someone
  // enters the next stride. Predict the slowdown from the clear
  // distance while the pace controls are still easing back.
  const safe=Math.sqrt(1.76**2+14.3*Math.max(0,room-.89))
  const goal=target.clone().multiplyScalar(Math.min(safe,max*speedFactor*(1-this.wind.drag)))
  // Steer the travel vector directly. A curve needs lateral force,
  // not a fresh acceleration from a walk on every change of bearing.
  const steer=blend(.035,.95,Math.abs(line))*blend(.32,1.85,speedIn)
  const acceleration=goal.sub(v).multiplyScalar(1-Math.exp(-(12-4*rush+steer*5)*dt))
  const drive=v.dot(acceleration)>=0
  // Release from a fast run: finish the flight, take a few shorter
  // steps and balance over the last heel. A new command takes priority.
  const top=this.gait.sprint*(1-this.wind.drag)
  if(!coastDown)this.runOut=this.coast=0
  else if(speedIn>3.14){
   this.runOut=Math.max(this.runOut,blend(3.14,4.95,speedIn))
   // Remember the pace at thumb lift, not the now empty stick.
   // A headwind lowers the speed even during an all-out effort.
   this.coast=Math.max(this.coast,blend(.732,.977,speedIn/top))
  }else if(speedIn<.36){
   this.runOut=Math.max(0,this.runOut-4.8*dt)
   this.coast=0
  }
  const check=this.runOut*blend(1.17,4.8,room)
  const caution=blend(.07,1.4,speedIn-safe)*blend(2.3,5.2,speedIn)
  // On open ground let the stride unwind. Keep the original short
  // stop for a turn, kerb, pedestrian or car approaching the runner.
  const freeRun=this.coast*check*blend(.69,1.65,room-speedIn*speedIn/(2*top/1.82))
  const flight=blend(.52,1,speedIn/top)
  const settle=Math.max(check*blend(.14,1.47,speedIn)*(1-.52*freeRun*flight),.66*caution)
  this.brace=lerp(this.brace,settle,1-Math.exp(-dt*(settle>this.brace?9:5.9)))
  const brake=lerp(8.55+1.91*this.run,6.74+.69*this.gait.load,check)
  const decel=lerp(brake,top*(1.06-.19*flight-.08*blend(.3,.87,1-speedIn/top))/1.82,freeRun)
  v.add(acceleration.clampLength(0,((drive?5.67+1.04*rush:decel)+steer*(7.8+speedIn))*dt))
  const curve=direct?clamp(turn(incoming,Math.atan2(-v.z,v.x))/dt,-3.2,3.2)*blend(1.21,2.47,speedIn):0
  this.curvature=lerp(this.curvature,curve,1-Math.exp(-13*dt))
  // Ease the pelvis towards the planted heel before pivoting on a
  // direction change. Allow a longer reach only while the heel is up.
  const pace=blend(.15,1.04,r*straight)*rush
  this.launch=Math.max(pace*blend(.141,.68,this.stride),this.run)
  const travelVelocity=supportedVelocity(this,v)
  const x=p.x,z=p.z
  p.addScaledVector(travelVelocity,dt)
  this.confine(p,x,z,manual)
  const length=Math.hypot(p.x-x,p.z-z)
  // Traffic can move the body faster than a normal footfall. Take a
  // short recovery step instead of leaving a foot across the lane.
  const dx=p.x-x-dt*travelVelocity.x,dz=p.z-z-dt*travelVelocity.z
  const deflection=Math.hypot(dx,dz)
  const shove=Math.min(length,deflection)
  const extra=shove>dt*.22?clamp(((p.x-x)*dx+(p.z-z)*dz)/(shove*dt),0,2.8):0
  if(extra>.18)evade(this,dx,dz,extra,dt)
  this.stride+=(Math.min(1,length/(dt*s.speed))-this.stride)*(1-Math.exp(-14*dt))
  const allOut=blend(jog-.04,this.gait.speed,Math.max(0,v.length()-shove/dt))
  this.lengthen=lerp(this.lengthen,allOut,1-Math.exp(-14*dt))
  const effort=blend(this.gait.speed,this.gait.burst,v.length()-shove/dt)
  this.effort=lerp(this.effort,effort,1-Math.exp(-15*dt))
  const closing=blend(this.gait.burst,this.gait.sprint,v.length()-shove/dt)
  this.drive=lerp(this.drive,closing,1-Math.exp(-15*dt))
  const coast=blend(1.015,1.73,length/(dt*s.speed))
  this.run+=(Math.max(pace*blend(.116,.734,this.stride),coast)-this.run)*(1-Math.exp(-11*dt))
  // The elbows open out a fraction later than the legs when slowing.
  this.armSpeed+=(this.stride-this.armSpeed)*(1-Math.exp(-18*dt))
  this.armDrive+=(this.run-this.armDrive)*(1-Math.exp(-15*dt))
  this.run=Math.min(this.run,this.stride+.18)
  const parked=this.auto&&this.portrait===0&&p.distanceTo(this.start)<.002&&v.length()<.08&&Math.abs(turn(this.yaw,0))<.04
  if(parked){p.copy(this.start);this.yaw=0;v.setScalar(0)}
  const travel=parked?V():V(p.x-x,0,p.z-z).multiplyScalar(1/dt)
  const speed=travel.length()
  this.travelSpeed=Math.max(0,speed-shove/dt)
  const blocked=blend(.047,.355,shove/dt)*blend(.092,.38,speed)
  const tangent=Math.atan2(-travel.z,travel.x)
  const steady=blend(.06,.32,travel.dot(travelVelocity)/(speed*travelVelocity.length()+.0001))
  const grip=steady*blocked
  if(grip>0)this.alongYaw=guide>.02?this.alongYaw+turn(this.alongYaw,tangent)*(1-Math.exp(-21*dt)):tangent
  this.alongEdge=lerp(guide,grip,1-Math.exp(-(grip>0?19:8.5)*dt))
  // A toe at full extension can limit this substep. Plan the next
  // heel strike from the free-running velocity after toe-off, unless
  // a wall or another person is actively redirecting the stride.
  // Deflection is nonzero even on a complete stop at a wall, where
  // the length of this step (and hence shove) is zero.
  this.plantVelocity=deflection>.028*dt?travel:v
  if(deflection<.004*dt&&this.launch>.51&&this.swing){
   travel.lerp(v,blend(1.56,2.71,v.length())*blend(.51,.91,this.launch))
  }
  walk(this,dt,travel)
  carryTurn(this,dt)
  if(parked&&!this.people?.blocked&&!this.behavior.active&&!this.swing&&!this.landing&&this.steps.every(h=>h.p.distanceTo(h.rest.clone().add(p))<.00083)){
   this.drive=this.kick=this.brace=this.runOut=0
   this.build=this.effort=this.dash=this.lengthen=this.run=this.stride=0
   this.enter=true
  }
 }
 plantFeet(feet,center,hips,chest,look){
  const f=this.figure,j=f.actor.joints,{stride:k,phase,run}=this
  // Fit the pelvis to the planted soles before solving the knees. Ease
  // into the last few cm of travel to avoid snapping to a straight leg,
  // especially when a shorter driver is still partly outside the car.
  // Only reserve the extra bend while lowering into the car.
  // On exit that clock runs backwards, during the upright step away.
  const give=this.leaving?0:.006*blend(.79,1.29,this.elapsed)*(1-blend(1.673,1.97,this.elapsed))
  const reserve=.0035+give+.004*k*Math.sin(tau*phase-.34)**2+.009*run
  const offset=V()
  for(let pass=0;pass<2;pass++)for(const {n,foot} of feet){
   const toShoe=foot.clone().sub(j[n][0].clone().applyMatrix4(f.m[0])).sub(offset)
   const length=toShoe.length(),free=f.actor.lengths[n]+f.actor.lengths[n+1]-length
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
 board(t=this.elapsed){
  const f=this.figure,j=f.actor.joints,d=this.door.spec,s=this.style
  f.U.digits.value.fill(-9)
  const {age,start,end}=this,e=(a,b)=>blend(a,b,t)
  const hub=this.car.parts.steer.position
  const reach=e(.02,.39)
  const pull=e(.41,1.415)
  const back=e(.29,.855),step=e(1.047,1.893)
  const face=e(.92,1.66)*(1-e(1.995,2.81))
  const tuck=e(1.609,2.178)*(1-e(2.27,3.31))
  const roof=clamp((f.actor.centre.y-end.y-.11)*1.57+.42,.67,1.16)
  const id=this.car.id
  const draw=e(enterL[0]+(id==='shihu'?.058:0),enterL[1]+(id==='shihu'?.032:0))
  const inSeat=e(2.02,3.06)
  const recline=1-blend(.305,.370,j[0][0].y+end.y-f.actor.centre.y)
  const seatBend=recline*e(2.37,2.974)
  // Leave room to curl beneath the low roof, then uncurl the pelvis
  // together with the ribs as the legs come across the sill.
  const uncoil=recline*e(2.763,3.58)
  const narrow=blend(-.442,-.332,d.rear)
  const rest=e(3.47,4.18),bend=reach*(1-e(.76,1.19))
  const gather=id==='shihu'?.117:id==='okami'?.08:id==='tsubame'?.146:id==='kitsune'?.09:.065
  const angle=pull*(.995-.248*e(2.439,3.156)-(.995-s.ajar-.248)*e(3.081+gather,3.679+gather))*(1-e(3.643,4.15))
   +.009*e(4.15,4.21)*(1-e(4.21,4.33))
  this.angle=angle
  this.door.set(angle)
  const yaw=-.04*bend-.637*face-.185*e(1.443,1.776)*(1-e(1.913,2.306))
  const torso=e(1.04,1.965)*(1-e(2.406,3.245))
  const settled=e(2.91,3.75)
  const tilt=e(.01,.456)*(1-e(.75,1.28))
  const openShoulder=(id==='rusa'?.78:id==='okami'?.63:id==='shihu'?.7:1)*tilt
  const sitEdge=e(2.27,2.797)*(1-e(3.088,3.837))
  const hip=q(.051*openShoulder-.022*back*(1-step)+.18*roof*tuck,yaw-.32*sitEdge+.328*e(1.796,2.298)*(1-e(2.352,2.722)),-.102*openShoulder+.074*inSeat-.43*roof*tuck-.89*seatBend+.862*uncoil+.032*settled)
  const chest=q(.066*bend+.201*openShoulder+.12*tuck-.083*draw*(1-rest),-1.41*torso+.073*bend,
    -.013-.184*bend-.098*openShoulder-roof*tuck+.119*inSeat+.335*seatBend-.418*uncoil-.033*settled)
  const early=(narrow+.62*(1-blend(.075,.135,hub.x)))*e(2.158,2.412)*(1-e(2.64,3.14))
  chest.premultiply(q(0,0,.29*early))
  chest.premultiply(q(0,-.236*narrow*e(2.88,3.191)*(1-e(3.52,4.007)),0))
  const twist=narrow*e(1.292,1.805)*(1-e(2.168,2.63))
  chest.multiply(q(0,.68*twist,0))
  const dip=e(1.673,2.109)*(1-e(2.269,2.55))
  chest.premultiply(q(0,(.545-.491*narrow)*dip,0))
  hip.premultiply(q(0,0,-.158*dip))
  chest.premultiply(q(0,0,-.006*dip))
  const slip=shoulderRoom[id]*e(1.212,1.563)*(1-e(1.807,2.128))
  hip.premultiply(q(.076*slip,0,.038*slip))
  chest.premultiply(q(.118*slip,0,.111*slip))
  // Roll towards the door on the outside hip, then use the weight
  // transfer back onto the cushion to pull it shut. Keep both arms
  // at their bound lengths even with a short reach and a long door.
  const take=e(2.612,3.135)*(1-e(3.352,3.801))
  const lean=(id==='mikado'||narrow)?.074:(id==='shihu'||id==='kitsune')?.265:.18
  const forward=(id==='shihu'||id==='kitsune')?e(2.779,3.116)*(1-e(3.331,3.682)):0
  chest.premultiply(q(-lean*take,.167*forward,-.134*forward))
  const scan=.14*Math.sin(age*1.6)*(1-reach)
  const head=q(-.03*bend+.13*tuck,scan-.58*bend-.89*face+.32*draw*(1-rest)+.13*rest,
    -.044-.218*bend-.128*openShoulder-.57*tuck)
  // The sight line leads the step. She measures the opening and
  // watches the boot clear the track. He looks down the road first.
  if(id==='kitsune'){
   const glance=e(.494,.928)*(1-e(1.058,1.498))
   const sill=e(2.313,2.808)*(1-e(3.179,3.716))
   head.multiply(q(-.107*glance,.243*glance+.199*sill,-.246*glance-.198*sill))
  }else if(id==='okami'){
   const road=e(.43,.874)*(1-e(1.091,1.497))
   head.multiply(q(0,.498*road,.204*road-.074*face))
  }else if(id==='rusa'){
   head.multiply(q(.057*tuck,0,-.112*tuck))
  }
  // Move through the opening, not in a straight line from the handle
  // to the cushion. The short four-door wants the hips further forward.
  const gate=d.rear+.273
  const crouch=.018+.013*e(.31,.71)
  const center=start.clone()
  center.x=lerp(center.x-.154*back,gate,step)-.087*e(2.06,2.4)+.049*narrow*e(1.962,2.184)*(1-e(2.19,2.38))
   -.049*narrow*e(1.26,1.53)*(1-e(1.63,1.96))
  center.x-=.043*narrow*e(1.521,1.913)*(1-e(2.064,2.279))
  center.x-=.016*tilt
  center.z+=.022*e(.018,.221)*(1-e(.257,.453))
  center.z-=.213*back
  center.z=lerp(center.z,-d.width-.373,step)
  center.z+=.354*e(1.98,2.468)+.102*narrow*e(1.18,1.596)*(1-e(1.64,2.36))
   -(.039+.086*narrow+(id==='mikado'?.057:0))*e(1.221,1.627)*(1-e(1.815,2.111))
   +.024*narrow*e(1.965,2.10)*(1-e(2.16,2.42))
  center.y=this.floor(center.x,center.z)+.0026*Math.sin(age*3.7)-.002-crouch*bend
   -.011*back*(1-step)-.071*step-.119*tuck
  center.x=lerp(center.x,end.x+.004,e(2.44,3.115))
  center.z=lerp(center.z,end.z+.008,e(2.15,3.03))
  f.spine(center,hip,chest,head)
  const rootY=center.y
  const aim=f.actor.centre.clone().applyMatrix4(f.m[4])
  const shift=end.clone().sub(aim)
  const sink=e(2.76,2.981)*(1-e(2.981,3.28))
  // Lower the hips in a single transfer. Using the height of the moving
  // head to drive the root through this whole turn gives an extra squat
  // as the driver tucks, then unbends beneath the door seal.
  const base=end.y-f.actor.centre.y+.006
  const pause=clamp(-.337*base-.059,.055,.135)
  const cushion=base+pause*(1-e(2.11,2.962))-.011*sink
  // The boot crosses first. Fold through the ribs under the header
  // while the standing leg still carries weight. When the leading
  // foot finds the mat, ease the hips onto the front of the cushion.
  const seated=cushion+transfer[id]*(1-e(2.272,2.934))
  const [lift1,mid,over,across,carryIn]=sitArc[id]
  const passage=path(t,.86,-.04,1.047,-.018,1.29,-.041,1.54,-lift1,
   1.791,-mid,1.934,-over,2.16,-across,2.432,-carryIn,2.926,base-.004)
  const supportY=this.floor(center.x,center.z)*(1-e(1.68,2.282))
  center.y=lerp(lerp(center.y,passage+supportY,e(.861,1.137)),seated,e(2.358,2.732))
  const outside=e(1.468,1.79)*(1-e(1.85,2.275))
  center.z-=(.093+.046*recline+(id==='rusa'?.039:0))*outside
  center.z-=(.046-.024*narrow)*e(2.115,2.338)*(1-e(2.362,2.71))
  head.multiply(q(0,0,-(id==='rusa'?.245:.128)*outside-.082*e(1.66,1.918)*(1-e(2,2.183))))
  const mark=e(.93,1.557)*(1-e(1.569,1.913))
  const slide=e(1.566,2.158)*(1-e(2.222,2.565))
  // Roll onto the forward heel before the back heel comes off.
  const supportStep=e(1.176,1.489)*(1-e(1.543,1.891))
  center.x+=(.041-.032*narrow)*supportStep
  center.z+=.018*supportStep+.057*slip
  center.x-=.023*slip
  center.x+=(.103-.028*narrow)*mark-(.111-.07*narrow)*slide
  center.z+=.053*mark
  center.z+=(.054+.015*recline)*e(1.511,1.729)*(1-e(1.894,2.061))
  head.premultiply(q(0,-.167*dip,0))
  head.multiply(q(0,0,-.148*dip))
  const header=e(1.893,2.188)*(1-e(2.34,2.526))
  center.z-=.077*narrow*e(1.809,2.013)*(1-e(2.066,2.325))
  center.y-=.038*narrow*e(1.833,2.041)*(1-e(2.129,2.29))
  center.y-=headroom[id]*header
  center.x+=e(3.02,3.65)*shift.x-railSpace[id]*settled+.014*narrow*e(2.995,3.191)*(1-e(3.538,3.83))
  center.y=lerp(center.y,rootY+shift.y+.016*uncoil+.005*settled,e(3.118,3.575))
  center.z+=rest*(shift.z+.008)-.034*take
  center.z-=(.125+.011*recline-.049*narrow)*sitEdge
  center.x+=narrow*(.013*sitEdge+.034*e(3.038,3.424)*(1-e(3.699,4.146)))
  // The ribs straighten while the driver scoots off the outer edge
  // of the cushion. Recover inside the roof rail, then lift the chin.
  // The early tuck cleared the brow, but the bun and outer locks used
  // to sweep the sloping underside on this second part of the slide.
  const crownPass=crownPassByCar[id]
  if(crownPass){
   const settle=e(2.56,2.937)*(1-e(3.466,3.775))
   const tuck=crownPass*settle
   head.premultiply(q(0,0,-3.4*tuck))
   center.y-=tuck*.69
   center.z+=tuck*.85
  }
  // Let the neck uncurl last under the coupé's lower headliner.
  if(id==='mikado'){
   const duck=.68*e(1.367,1.825)*(1-e(1.932,2.465))+e(2.703,3.024)*(1-e(3.15,3.53))
   center.y-=.016*e(3.118,3.575)
   head.multiply(q(0,0,-.217*duck-.109*e(2.956,3.272)*(1-e(3.416,3.738))))
   chest.premultiply(q(0,0,-.071*e(2.888,3.308)*(1-.63*e(3.431,3.846))))
  }
  if(id==='tsubame'){
   // Take the load on the front of the cushion first.
   chest.premultiply(q(0,0,-.165*e(2.846,3.309)*(1-.34*e(3.4,3.797))))
   head.premultiply(q(0,0,-.071*e(2.891,3.317)*(1-e(3.447,3.802))))
  }
  if(id==='kitsune')chest.premultiply(q(0,0,-.022*e(2.748,3.235)*(1-e(3.493,3.935))))
  f.spine(center,hip,chest,head)
  const under=f.actor.centre.clone().applyMatrix4(f.m[4])
  const excess=under.y+f.actor.crown+.012-this.car.geo.cab[2]
  if(excess>-.023&&under.z>-d.width+.043){
   center.y-=blend(-d.width+.043,-d.width+.085,under.z)*(excess>.023?excess:(excess+.023)**2/.092)
   f.spine(center,hip,chest,head)
  }
  f.features(gettingIn(this.car.id,age,t,this.runUp),0)
  f.U.shelter.value=.95*inSeat
  if(f.U.sitCloth)f.U.sitCloth.value=e(1.38,2.105)
  if(f.U.satchel)f.U.satchel.value=e(1.30,2.716)
  // Outside, give the swinging door space and load the left sole
  // beside the seat. Inside, the mat accepts the right shoe first.
  const support=i=>{
   const left=!i,n=i?11:5,side=i?1:-1,g=this.steps[i]
   if(t<2){
    const foot=g.rest.clone().add(start)
    const slide=e(...(left?backL:backR)),move=left?e(...plant):0
    const mark=plantMark(this,i)
    if(left){
     foot.x=lerp(foot.x-.156*slide,mark.x,move)
     foot.z=lerp(foot.z-.217*slide,mark.z,move)-.077*Math.sin(Math.PI*move)**2
    }else foot.lerp(mark,slide)
    foot.y+=g.footprint(0)+.026*Math.sin(slide*Math.PI)+.065*Math.sin(move*Math.PI)+this.floor(foot.x,foot.z)
    const knee=V(1,0,side*(.10+.16*step)).applyQuaternion(q(0,yaw*(left?.53:.47),0))
    if(left)knee.z+=(.341+.357*narrow)*e(1.297,1.751)
    const shoe=q(0,-.49*slide+.43*move-.082*side,0)
    return {side,n,foot,knee,shoe}
   }
   const inside=left?draw:1,sweep=Math.sin(Math.PI*inside)
   const pedal=left?e(3.46,3.94):e(2.51,3.1)
   const brace=left?e(3.39,3.875):e(2.83,3.45)
   let roll=.19*pedal+.107*sweep+(.72+.09*recline)*brace
   const seat=.204+g.rest.y
   const foot=plantMark(this,i)
   const knee=V(1,1.35,side*(.10+.16*step*(1-pedal))).applyQuaternion(q(0,yaw*(left?.53:.47),0))
   knee.z+=side*(.099+.033*recline)*brace
   let toe=-.082*side
   if(left){
    const arc=1-e(3.5,3.76)
    foot.x=lerp(foot.x,.134,inside)+(hub.x+.015)*pedal+.028*sweep+.087*arc
    foot.z=lerp(foot.z,end.z-.126,inside)
    foot.y=lerp(g.rest.y+this.floor(foot.x,foot.z),seat,inside)+.201*sweep+g.footprint(roll)
    knee.lerp(V(1,.414+.14*recline,-.443-.095*recline),arc)
    toe-=.06*(1-inside)
   }else{
    const mat=1-e(2.694,3.246),reach=e(2.593,3.098)
    foot.x=lerp(.085+.025*narrow,lerp(hub.x+.146-.018*pedal,.179,mat),reach)
    foot.z=lerp(-.403,lerp(end.z+.126,-.343,mat),reach)
    roll=lerp(.050,roll,reach)
    foot.y=seat+g.footprint(roll)
    knee.z+=.251*mat
    const turn=.212*narrow*(1-e(2.851,3.04))
    if(turn)knee.applyAxisAngle(foot.clone().sub(j[n][0].clone().applyMatrix4(f.m[0])).normalize(),turn)
    toe=lerp(-.194,toe,reach)
   }
   // Seat position and shin length determine pedal travel. Allow
   // room for the longest boot tip, at rest and at full ankle roll.
   const ready=left?e(3.374,3.962):e(2.88,3.643)+.695*recline*(1-e(2.88,3.643))
   const root=j[n][0].clone().applyMatrix4(f.m[0])
   const a=f.actor.lengths[n],b=f.actor.lengths[n+1]
   const rise=a*(left?.17:.197)
   const reach=Math.sqrt(Math.max(0,a*a-rise*rise))+
     Math.sqrt(Math.max(.002,b*b-(root.y+rise-foot.y)**2))
   const pedalX=root.x+Math.sqrt(Math.max(.01,reach*reach-(foot.z-root.z)**2))
   const tread=blend(.25,.88,ready)
   const [flat,high]=toeRoom[id]
   const ceiling=hub.x+.45-lerp(flat+.009,high+.008,tread)
   foot.x+=clamp(Math.min(pedalX,ceiling)-foot.x,0,.265)*ready
   return {side,n,foot,knee,shoe:q(0,toe,roll)}
  }
  const feet=[0,1].map(i=>threshold(this,t,i,support))
  for(const leg of feet)footContact(this,leg)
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
   const onRim=left?e(4.01,4.77):(id==='rusa'?e(2.045,2.899):e(2.22,3.20))
   const hold=left?e(1.64,1.995)*(1-e(2.23,2.585))+e(2.827,3.173)*(1-e(3.97,4.24)):e(.235,.382)*(1-e(.733,.927))
   const curl=left?e(4.64,4.90):(id==='rusa'?e(2.783,3.042):e(3.07,3.34))
   f.U.settling.value.setComponent(+!left,blend(.38,1,curl))
   f.U.carpal.value.setComponent(+!left,blend(.38,.986,onRim))
   const gather=left?0:(narrow?.405:.24)*e(.935,1.29)*(1-e(2.38,2.772))
   f.U.handBend.value.setComponent(+!left,.09+.76*hold+.91*curl+gather)
   if(left){
    const grip=e(1.476,2.014)
    const back=e(2.406,3.666)
    const raise=e(.94,1.487)
    const free=e(2.128,2.614)*(1-e(2.656,3.316))
    const point=V(.214-.319*back,this.car.geo.cab[1]-.094+.050*free,
      -.694+.112*rim.size+.063*(1-hold)+.085*free+.010*narrow*(1-back))
    const ledge=e(1.473,1.794)*(1-e(2.031,2.413))
    point.x-=(.069+.035*narrow)*ledge
    const clear=e(2.548,3.041)*(1-e(3.38,3.911))
    point.y+=(id==='rusa'?.021:.079)*clear
    point.x-=(.104-.065*narrow)*clear
    point.x+=.073*e(2.118,2.394)*(1-e(2.694,3.085))
    point.y+=.086*e(1.433,1.696)*(1-e(1.789,2.025))
    point.y-=.056*e(1.821,2.039)*(1-e(2.649,3.071))
    if(id==='mikado')point.x-=.050*e(1.822,2.013)*(1-e(2.046,2.206))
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
    point.x+=.124*narrow*e(1.56,1.846)*(1-e(1.93,2.14))
    point.x+=.044*edge-.049*narrow*e(2.654,2.963)*(1-e(3.284,3.6))
    point.y+=(.022+.077*e(2.045,2.331))*edge+.050*narrow*e(2.56,2.953)*(1-e(3.226,3.42))
    point.z+=.018*narrow*e(1.937,2.109)*(1-e(2.21,2.368))-.021*edge
    // Rest the fingers on the stock armrest or curl around the
    // raised fabric strap. The wrist rolls back as the elbow bends.
    const land=e(2.712,3.168)*(1-e(3.922,4.271))
    const ribbon=this.view.cabin?.p?.race?.visible
    const width=d.front-d.rear,height=d.top-d.bottom
    const cuff=.025+.033*narrow+(id==='mikado'?.031:id==='okami'?.017:0)
    const roll=1-e(3.389,3.78)
    const shelf=ribbon?
     V(d.rear+.51*width-.08+.002*roll+.012*narrow*(3*roll-1),d.bottom+.807*height-cuff+.008*roll,-.623):
     V(d.rear+.46*width-.094+.049*roll,d.bottom+.742*height-cuff+.012*roll,-.58)
    point.lerp(shelf,land)
    wrist.lerp(onDoor(d,point,angle),grip)
    wrist.z+=.028*e(4.269,4.44)*(1-e(4.493,4.621))
    wrist.z-=(id==='tsubame'?.008:.032)*e(4.014,4.125)*(1-e(4.2,4.4))
    hand.slerp(q(0,-angle,0).multiply(rim.hook),grip)
   }else{
    const grip=reach*(1-e(.825,1.264))
    // Fingertip offsets (mm) against the outside latch. As her elbow
    // rolls across the short handle, A-Fen closes the last few mm.
    const [x,y,z,pinch=0]=s.latch
    const point=d.handle.clone().addScaledVector(V(x,y,-z+pinch*e(.48,.718)),.001)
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
    const free=e(.784,.902)*(1-e(.935,1.163))
    wrist.x+=.071*free
    wrist.z-=.059*free+.091*e(.90,.994)*(1-e(1.037,1.212))
    wrist.x+=.079*e(.87,1.08)*(1-e(1.08,1.472))
    if(id==='kitsune')wrist.z-=.016*e(1,1.067)*(1-e(1.094,1.189))
    if(id==='okami')wrist.x-=.043*e(.959,1.064)*(1-e(1.119,1.264))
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
    // Follow the armrest towards nine o'clock after the latch clicks.
    // Clear the leg without raising an empty hand to the windscreen.
    wrist.y+=.047*sweep*(1-lead)-.046*e(4.034,4.259)*(1-e(4.294,4.534))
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
   const pole=elbowGuide(left,wrist,e,{bend,air,yaw,narrow,style:s,time:t})
   if(!left&&id==='okami')pole.z-=.116*e(.35,.603)*(1-e(.752,.877))
   if(left){
    const guide=e(.93,1.34)*(1-e(1.578,1.852))
    const follow=V(-.96,-.52,-.198).applyQuaternion(q(0,-.81*torso,0))
    pole.lerp(follow,guide)
    hand.slerp(q(.016,-.73*torso,.46+.116*torso),guide)
   }
   const freeHand=left?lerp(e(2.174,2.484),.67*e(1.665,1.825)+.33*e(2.181,2.489),narrow)*(1-e(2.71,3.13))+e(3.955,4.195)*(1-e(4.28,4.55)):0
   pole.lerp(V(-.84,-.64,side*(left?Math.min(.277,rim.flare):rim.flare)),left?e(4.389,4.756):e(2.62,3.18))
   if(left)pole.z+=(.26+(this.car.id==='rusa'?.117:id==='mikado'?.142:0))*e(4.297,4.518)*(1-e(4.616,4.77))
   if(left){
    const hold=e(1.608,1.985)*(1-e(2.21,2.53))+e(2.854,3.134)*(1-e(3.913,4.139))
    reachPanel(this,a,wrist,pole,hand,lerp(.382,.328,freeHand),hold,e(1.28-.15*narrow,1.506-.156*narrow)*(1-e(4.233,4.541)),t)
   }else reachPanel(this,a,wrist,pole,hand,.54,0,0,t)
  }
  personalTouch(f,t,chest,false)
  f.skirt()
 }
 pose(){
  this.pan?.(this.elapsed)
  if(this.enter){this.current=null;return this.board()}
  const f=this.figure,j=f.actor.joints
  const {age,phase,armSpeed:k,style:s,armDrive:run}=this
  // A running heel strike follows toe-off by the airborne fraction.
  // Keep the arms and rib cage on the landing clock through a jog.
  const g=this.gait
  const cycle=this.beat-tau*.135*run
  const swing=k*Math.cos(cycle+.042)
  const sway=-k*Math.sin(cycle-.113)
  const lead=this.anticipation*k,accel=(.129*this.pitch-.199*this.brace+.048*this.drive)*k
  const yaw=this.yaw
  const strideQ=q(0,yaw,0)
  const act=this.acting,crowd=this.people
  const air=act.runner
  const rest=1-blend(.057,.66,k)
  const breathe=(.0019+.0021*act.load)*act.breath+rest*(.0065*air.lift-.012*air.bow)
  // Lean into the path the feet actually take. A flick of the
  // stick while standing still should not tip the whole runner.
  const accentuate=act.pulse*k*(1-act.squeeze)
  const leadShoulder=accentuate*run*(1-.68*this.brace)
  const lateral=this.curvature*this.travelSpeed
  const bank=lead*(.033+.081*run)+.108*leadShoulder*Math.tanh(.076*lateral)
  const hips=q(-.051*sway*g.shift-bank*.45,yaw-(.082+.02*run)*swing,-.041*run-accel*.28)
  // The rib cage leads the hand, the chin trails it. Keep those
  // accents on the same continuous beat as the planted shoes.
  const gather=accentuate*Math.sin(2*cycle-.315-1.7*g.lag)
  const reach=(.088+.034*run+.043*this.lengthen+.028*this.effort+.015*this.drive+.032*accentuate)*g.drive*k*Math.cos(cycle-.23+.09*run+.136*leadShoulder)
  const chest=q(.032*sway*g.shift-bank,yaw+reach+.163*lead,
    -.013-s.slope*k-(.073+.069*g.drive)*run-.081*this.lengthen-.078*this.effort-accel-k*lerp(0.007+0.006*run,.016+.007*run,this.lengthen)*Math.sin(2*cycle-.45))
  const portrait=blend(.2,1,this.portrait)
  const pump=(g.pump||0)*run*(.26*this.lengthen+.42*this.effort+.32*this.drive)
  if(pump)chest.multiply(q(.026*sway*pump,.049*pump*Math.cos(cycle-.164),-.029*pump))
  // Let the first expression be readable as the camera arrives.
  // Release it into an idle glance when the player starts orbiting.
  const art=this.art
  const impulse=this.current=this.behavior.sample()
  const pause=atRest(this,impulse?.amount||0)
  const hold=portrait*(1-blend(2.14,3.06,this.viewAge))*(1-blend(.09,.85,Math.abs(this.orbit)))
  const scan=lerp(.14*Math.sin(age*1.6)*(1-k)*(1-.72*portrait)*(1-.88*(pause?.free||0))
   +portrait*(art.yaw-.065*this.orbit),art.yaw,hold)
  const breath=age*(1.39+g.lag)+g.drive*17
  const glance=k*(.54+.46*Math.sin(age*.77+g.lag*31))*(1-.78*run)
  const look=q(art.roll*hold-.014*sway-bank*.51+g.cant*glance,
    yaw+scan+.49*lead+.017*swing+.143*glance*Math.sin(.63*breath),
    lerp(-.044,art.nod,hold)-.011*swing-.03*run-.38*accel+g.nod*k)
  if(pause){
   chest.multiply(q(-.38*pause.tilt,pause.twist,.21*pause.nod))
   look.multiply(q(pause.tilt,pause.turn,pause.nod))
  }
  if(pump)look.multiply(q(.013*sway*pump,.023*swing*pump,-.052*pump))
  const dial=Math.max(act.watch,impulse?.[0]?.dial*impulse?.[0]?.weight||0)
  const loose=(1-this.portrait)*(1-.77*(impulse?.amount||0))
  const press=act.rest*loose*(1-.69*air.recover),winded=act.recovery*loose
  const aside=(crowd?.turn||0)*act.m.turn,answer=(crowd?.nod||0)*act.r.reply
  const see=act.head*loose*(1-.49*run)
  const accent=act.accent,acting=act.pulse*loose
  // Unwind over the stance leg. Keep the chin steadier than the
  // shoulders and direct the gaze down the road on a fast stride.
  const gatherArm=leadShoulder*(.71+.29*this.lengthen+.23*this.drive)
  chest.multiply(q(.021*accentuate*sway*g.shift-.027*gatherArm*swing,
    gatherArm*(.039*swing+.013*act.breath*sway),-.014*g.drive*gather))
  look.multiply(q(-.015*accentuate*sway,.012*accentuate*Math.cos(cycle-.81),
    -.013*g.shift*gather-leadShoulder*(.033+.044*this.effort+.021*this.drive)))
  const twist=accent.twist*act.sweep,settle=act.lean-act.late
  const delay=(act.releaseTurn-this.anticipation)*k
  const nod=accent.nod*act.courtesy
  hips.multiply(q(-.023*press-.018*act.roll,.283*aside-.24*twist,-.023*act.squeeze))
  chest.multiply(q(.032*press+.045*act.roll+acting*.033*delay,
    aside-.083*see-twist+.09*delay,
    loose*(act.breath*(.006+.015*act.load)-.068*winded-.023*act.shoulder)-
    .052*act.squeeze-.039*Math.abs(act.sweep)-.71*nod-.098*acting*settle))
  look.multiply(q(-.022*press+.037*act.sweep-.05*see,.12*aside-.326*see+.213*dial-.097*act.check,
    -.41*dial-.078*act.dip-.047*winded-act.m.nod*answer-.27*nod-
    .045*Math.abs(act.check)+.067*acting*(act.lean-1.37*act.drag)))
  // A shared breath reaches the ribs, chin, and relaxed hands at
  // different times, without stretching the spine or the arm rig.
  const expansion=air.lift,fold=air.bow
  chest.multiply(q(.016*fold*act.m.hip,0,(.116*expansion-.169*fold)*(.32+.68*rest)))
  look.multiply(q(-.019*air.drop*act.m.hip,0,(.143*expansion-.176*fold-.078*air.drop)*(.35+.65*rest)))

  const center=this.pos.clone()
  if(impulse){
   const a=impulse
   center.add(V(.022*a.lean,0,a.offset).applyQuaternion(strideQ))
   hips.multiply(q(a.bank,a.yaw*.22,-a.lean*.148))
   chest.multiply(q(a.tip,a.yaw,-a.lean))
   look.multiply(q(a.tilt,a.headYaw,a.nod))
  }
  center.add(V(-.008*k+.027*run,0,.014*press+(0.025+(.034-0.025)*this.lengthen-.015*run)*g.shift*sway-.017*lead).applyQuaternion(strideQ))
  if(this.supportShift)center.add(this.supportShift)
  const roadY=this.support?this.support(center.x,center.z):this.floor(center.x,center.z)
  center.y=roadY+breathe-.002
  this.wind.torso(this,hips,chest,look,q)
  f.spine(center,hips,chest,look)
  const face=onFoot(this.car.id,age,k,run,this.auto,this.pos.distanceTo(this.start))
  face.gaze=clamp(face.gaze*(1-.65*portrait)-portrait*.19*this.orbit-.41*lead-.12*glance*Math.sin(.63*breath+.4),-1,1)
  if(hold>0)for(const [key,value] of Object.entries({blink:art.blink,brow:.06,gaze:art.gaze,jaw:art.jaw,smile:.05,down:0,attention:0})){
   face[key]=lerp(face[key],value,hold)
  }
  withExpression(face,impulse)
  if(pause){
   face.gaze=clamp(face.gaze*(1-.48*pause.free)+pause.gaze,-1,1)
   face.blink=Math.max(face.blink,pause.lid)
  }
  face.gaze=clamp(face.gaze+loose*(.57*act.eyes-.19*act.head-.43*dial),-1,1)
  face.down=clamp(face.down+.83*dial+.16*act.dip,0,1)
  face.jaw=clamp(face.jaw+(.159-.112*act.breath)*winded*act.r.effort,0,1)
  face.smile=clamp(face.smile+.144*answer-.119*winded,-1,1)
  face.attention=clamp(face.attention+.258*Math.abs(see)+.12*act.squeeze,0,1)
  // A glance precedes the hand. Relax the brow and fingers before the
  // shoulder settles, including when a new movement interrupts the cue.
  const response=act.courtesy*loose
  face.gaze=clamp(face.gaze+.246*act.check,-1,1)
  face.down=clamp(face.down+Math.abs(act.check)*.21,0,1)
  face.brow=clamp(face.brow+accent.brow*response-.093*Math.abs(act.check),-1,1)
  face.smile=clamp(face.smile+(act.r.id==='shihu'?.326:.115)*response*act.r.reply,-1,1)
  face.jaw=clamp(face.jaw+response*.109*act.r.reply,0,1)
  // Keep watching the path in a sprint. A hard acceleration
  // narrows the eyes, then breathing carries on through the run-out.
  const race=loose*(.42*this.lengthen+.32*this.effort+.26*this.drive)
  const exert=act.r.effort*(race+.17*this.brace)
  face.gaze=lerp(face.gaze,-.31*lead+.046*Math.sin(breath),race*.75)
  face.down*=1-.48*race
  face.brow=clamp(face.brow-.29*exert,-1,1)
  face.jaw=clamp(face.jaw+exert*(.295-.134*act.breath),0,.98)
  face.blink+=.087*exert*(1-face.blink)
  const brace=this.wind.press*(1-hold)
  face.blink+=brace*(.29+.079*Math.sin(age*4))*(1-face.blink)
  face.brow=clamp(face.brow-.173*brace,-1,1)
  face.down=clamp(face.down+.165*brace,0,1)
  const spent=Math.max(air.pant,air.recover*rest)
  face.jaw=clamp(lerp(face.jaw,0,.84*spent)+air.open,0,.98)
  face.smile=lerp(face.smile,-.18,.88*spent)
  face.blink+=.78*air.close*(1-face.blink)
  face.down=clamp(face.down+.258*fold-.082*expansion,0,1)
  face.brow=clamp(face.brow+.105*expansion-.13*air.drop,-1,1)
  const pursed=Math.max(.72*run,.78*spent+.23*air.drop)*(1-.89*response)
  f.features(face,clamp(.51*act.air*(1-hold),0,.45),pursed)
  if(f.U.satchel){
   const looseBag=acting*(1-.89*act.carry)*(1-act.squeeze)
   const sway=k*(.019+.021*run)*(.63-.42*Math.cos(cycle-.59)-.16*Math.sin(2*cycle))
   f.U.satchel.value=looseBag*(sway+.017*Math.abs(act.lean-act.late))
  }

  const feet=[]
  // On a sudden reversal the support foot can still face the old
  // heading. Keep the knees on their own side until the foot catches up.
  const stance=this.steps[1].p.clone().sub(this.steps[0].p)
  const square=stance.dot(V(0,0,1).applyQuaternion(strideQ))
  const apart=(this.direct?.38:.53+.4*run)*(1-blend(.028,.155+.02*run,square))
  for(const side of [-1,1]){
   const left=side<0,n=left?5:11
   const gait=this.steps[+!left]
   const foot=gait.p.clone()
   const push=-.48*(gait.push||0)
   const heading=gait.yaw-toeOut(gait)*side
   if(push){
    // Pivot on the ball of the foot before the free swing starts.
    const roll=gait.footprint.travel(push)
    foot.x+=roll*Math.cos(heading)
    foot.z-=roll*Math.sin(heading)
    foot.y=gait.rest.y+gait.footprint(push)
   }
   const ground=this.floor(foot.x,foot.z)
   const base=this.foothold?this.foothold(+!left,foot,heading,ground):ground
   foot.y+=base
   const knee=V(1,0,side*(.066+.009*k-.051*run+apart)).applyQuaternion(strideQ)
   const shoe=q(0,heading,gait.roll+push)
   feet.push({side,left,n,foot,knee,shoe,base})
   const plane=this.ground[left?0:1]
   plane.visible=true
   plane.rotation.y=gait.yaw
   plane.position.copy(V(.064,0,0).applyQuaternion(strideQ).add(foot))
   plane.position.y=ground+.020
   plane.material.uniforms.opacity.value=clamp(.62-3.55*(foot.y-ground-j[n+2][0].y),0,.62)
  }

  balance(this,feet,center,hips,chest,look,roadY)
  // Finish both legs first. The lifting apron and the wrist paths
  // must use this step's knees, on both sides of the body.
  for(const {n,foot,knee,shoe} of feet)f.limb(n,foot,knee,shoe,0,strideQ)
  f.skirt()
  // A pedestrian slipping through a gap turns at the waist. Carry
  // the entire arm swing through that turn before folding it over
  // the ribs. The feet keep travelling along the player's heading.
  const armYaw=yaw+aside
  const armFrame=aside?q(0,armYaw,0):strideQ
  for(const {side,left,n} of feet){
   const a=n+3
   const shoulder=j[a][0].clone().applyMatrix4(f.m[2])
   const hanging=j[a+2][0].clone().sub(j[a][0])
   const motion=armSwing(this,side,cycle,hanging,f.actor.lengths[a],f.actor.lengths[a+1])
   if(pause?.hand===side){
    hanging.applyAxisAngle(reachAxis,pause.flick)
    motion.curl+=pause.grasp
    motion.angle+=.54*pause.flick
   }
   if(rest*(fold+expansion)>.0001){
    hanging.applyAxisAngle(upAxis,side*.165*expansion*rest)
    hanging.applyAxisAngle(reachAxis,rest*(.114*fold-.129*expansion))
   }
   f.U.handBend.value.setComponent(+!left,motion.curl)
   const pole=V(-.84,-.57,motion.pole)
   if(motion.pump){
    // Carry the bend plane through the swing. A fixed low pole lets
    // the elbow flare sideways when a trailing wrist passes the hip.
    const target=V(hanging.y,-hanging.x,side*.079).normalize()
    pole.lerp(target,motion.pump)
   }
   const tuck=clearSwing(this,side,center,shoulder,hanging,pole,f.actor.lengths[a],f.actor.lengths[a+1],armYaw)
   const hand=q(.038*k*side+motion.tilt,armYaw+.32*side*k*run*tuck+motion.roll,motion.angle)
   const wrist=hanging.applyQuaternion(armFrame).add(shoulder)
   f.limb(a,wrist,pole.applyQuaternion(armFrame),hand,motion.limit,armFrame)
   if(impulse)performArm(f,a,chest,impulse)
   act.arm(f,a,chest)
   // Give a hand holding a strap or steadying an apron back to
   // that gesture, including its reach and release frames.
   const slot=+!left
   const gather=motion.gather*(1-(impulse?.[slot]?.weight||0))*(1-(act.hands[slot]?.weight||0))
   sign(f.U,side,gather>.001?'run':null,gather,f.U.handBend.value.getComponent(slot))
   this.guardArm?.(a,shoulder)
  }
 }
 draw(cam,dt=1/60){
  this.pose()
  this.wind.hair(this,dt)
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
  // Hold the three-quarter view until both shoes have crossed the
  // threshold. A straight-on side shot hides them behind the open leaf.
  const doorway=blend(.91,2.676,t)*(1-blend(3.106,4.394,t))
  pos.x-=.735*doorway
  pos.z-=.227*doorway
  target.z-=.261*doorway
  target.y+=.04*doorway+.094*blend(3.091,4.31,t)
  fov+=4*doorway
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
 doorKit(){
  const k=this.view.cabin
  if(!k||k.kit?.id!==this.car.id)return
  // Use the same cut in the dressed cockpit as in the body outside.
  // Each hinge owns its temporary panels and restores them on release.
  const w=this.mail?.door?this.mail:this
  if(w.trim&&w.trim.kit!==k.kit){w.trim.dispose();w.trim=null}
  return w.trim??=new DoorCabin(w.door,k)
 }
 reveal(rig,car,time){
  if(!rig||!this.enter&&this.pos.distanceToSquared(this.start)>13)return
  const trim=this.doorKit()
  if(!trim?.ready)return
  trim.show(rig,car,time)
  return trim
 }
 dispose(){
  if(this.acting.runner.audible)this.acting.runner.play(this,'stop',0)
  this.trim?.dispose()
  this.car.boarder=null
  this.car.walker=null
  this.group.removeFromParent()
  for(const m of this.ground){m.material.dispose();m.geometry.dispose()}
  this.figure.dispose()
  this.pan?.welt.dispose()
  this.door.dispose()
 }
}
