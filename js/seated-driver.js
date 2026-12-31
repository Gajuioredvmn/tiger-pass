// A seat owns one gesture solver, even when the camera rides with
// the other car. Only the final transformation changes between views.
import {topOf} from './wardrobe.js'
import * as T from '../lib/three.module.min.js'
import {Figure,loadActor,dropParcel} from './driver-model.js'
import {expression} from './mirror-driver.js'
import {pickupLean} from './cabin.js'
import {lighter,FROM_AFAR,FROM_BEHIND} from './lighter.js'

const V=(...q)=>new T.Vector3(...q)
const quat=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'))
const {clamp}=T.MathUtils

export function cabinFrame(cv,cab){
 const pivot=cv.parts.steer.position
 const {WC,WT}=cab.h
 const m=new T.Matrix4().makeBasis(V(0,0,1),V(0,1,0),V(-1,0,0))
 m.multiply(new T.Matrix4().makeRotationX((-22-WT)*Math.PI/180))
 const point=V(WC[0],WC[1]+.044,WC[2]).applyMatrix4(m)
 return m.setPosition(pivot.clone().sub(point))
}

// Move the pelvis with the seat and counter-rotate at the base of the
// neck. Use the highest lock of hair to establish headroom, not stature.
export function driverFit(cv,actor){
 const roof=cv.geo.cab[2],wheel=cv.parts.steer.position
 const crown=roof-.016-actor.crown
 return V(wheel.x-.551,crown,wheel.z)
}

function sit(man,rest,cab,o,inverse){
 const p=o.posture||{},m=man.m
 const pickup=o.habit==='rusa'?pickupLean(o.gesture||0,o.exit||0):0
 const f=expression(o,cab)
 const turn=.31*pickup+(p.twist||0)+(p.shoulderTurn||0)
 const roll=p.roll||0,forward=p.forward||0
 const bent=p.pitch||0
 const back=.084-bent-.19*pickup-.78*forward-.10*(p.reach||0)
 // This frame points forward along +X, up along +Y and right along
 // +Z. Positive roll lowers the right shoulder, as it does in the cab.
 const chest=quat(roll,-turn,back)
 const head=quat(-f.roll,.13-f.yaw,-f.nod-.055)
 const hips=quat(roll*.2,-turn*.28,.075)
 const {joints:j,centre}=man.actor
 // One articulated chain for the collar and head. Each target includes
 // the suspension and the glance, plus a little neck compensation.
 man.spine(V(),hips,chest,head)
 const reach=(p.reach||0)
 const aim=rest.clone()
 aim.x+=.084*pickup+.031*reach+clamp(.85*forward+.064*bent+(p.belt||0),-.055,.12)
 aim.y+=Math.min(.009,f.y-.015-.046*pickup-.008*reach+(p.shoulderLift||0))
 aim.z+=.096*pickup+.026*reach+(p.right||0)-.023*(cab.lean||0)
 const move=aim.sub(centre.clone().applyMatrix4(m[4]))
 for(let i=0;i<5;i++){
  const e=m[i].elements
  e[12]+=move.x;e[13]+=move.y;e[14]+=move.z
 }
 man.head.matrix.setPosition(centre.clone().applyMatrix4(m[4]))
 const anchors=[8,14].map(i=>j[i][0].clone().applyMatrix4(m[2]).applyMatrix4(inverse))
 const lips=man.mouth().applyMatrix4(inverse)
 return {lips,pressure:o.pressure,posture:{...p,anchors}}
}

// Pose the garment on the same elbow and shoulder used to draw each
// sleeve. During an object handoff the active joints are on the prop grip.
function shoulders(man,cab,frame){
 const joints=[cab.p.slL,cab.p.slR].map(m=>m.material.uniforms.pickupArm.value)
 for(const item of Object.values(cab.props||{})){
  const u=item.material?.uniforms
  if(item.visible&&u?.pickupArm)joints[+(u.handSide.value>0)]=u.pickupArm.value
 }
 for(let i=0;i<2;i++){
  const e=joints[i].elements
  const point=j=>V().fromArray(e,j).applyMatrix4(frame)
  man.sleeve(i?14:8,point(6),point(3),point(0))
 }
}

// The bento sits across the thighs. Tilt its base along the thigh and
// keep its centre inside the knee even as the driver leans forward.
function lapPose(man,frame,inverse){
 let tray
 for(const joint of [5,11]){
  const hip=man.actor.joints[joint][0].clone().applyMatrix4(man.m[0])
  const rise=V(0,.335,-1).normalize()
  const point=hip.clone().applyMatrix4(inverse).addScaledVector(rise,man.actor.lengths[joint])
  const knee=point.clone().applyMatrix4(frame)
  man.point(joint,hip,knee)
  const ankle=knee.clone().addScaledVector(V(.62,-1,0).normalize(),man.actor.lengths[joint+1])
  man.point(joint+1,knee,ankle)
  man.point(joint+2,ankle,ankle.clone().add(V(1,.04,0)))
  if(joint===11){
   const n=V(0,-rise.z,rise.y)
   const centre=point.addScaledVector(rise,-.084).addScaledVector(n,.144)
   centre.x-=.017
   tray=new T.Matrix4().makeRotationX(Math.asin(rise.y)).setPosition(centre)
  }
 }
 man.skirt()
 return tray
}

export class RoadSeat{
 constructor(cv,cab,actor,sh){
  this.cv=cv
  this.figure=new Figure(actor,sh,true)
  this.group=this.figure.g
  this.group.visible=false
  cv.body.add(this.group)
  this.fit=driverFit(cv,actor)
  this.frame=cabinFrame(cv,cab)
  this.world=new T.Matrix4()
  this.inverse=this.frame.clone().invert()
  this.links=new Map()
  this.pane=cab.g.children[0]
 }
 prepare(cab,o){
  if(this.figure.U.mailAway)this.figure.U.mailAway.value=+(!!o.car.mailStowed||topOf('tsubame')>0)
  const refs=sit(this.figure,this.fit,cab,o,this.inverse)
  // Match the visible exterior knob (local to its actual gate pivot).
  const selector=V(-.006,.215,.002).applyEuler(new T.Euler(.12*o.b,0,.30*o.a))
    .add(this.cv.parts.shift.position).applyMatrix4(this.inverse)
  // The interior preview hides the hands. Do not inherit that preview
  // flag on the first exterior shot or when a replay changes seats.
  for(const k of ['handL','handR','slL','slR'])cab.p[k].visible=true
  const lap=this.cv.id==='shihu'?lapPose(this.figure,this.frame,this.inverse):null
  cab.pose({...o,...refs,selector,lap,eye:null})
  shoulders(this.figure,cab,this.frame)
  const f=expression(o,cab)
  this.figure.features(f,f.draft)
 }
 // Reuse the actual hands, their finger uniforms, arm joints and
 // utensils. Neither animation time nor wheel angle is integrated here.
 attach(cab,rig,s,far){
  const cv=this.cv,man=this.figure,fine=far===2?FROM_BEHIND:far?FROM_AFAR:null
  this.full??=[man.skin.geometry,man.head.geometry]
  man.skin.geometry=fine?lighter(this.full[0],fine[0]):this.full[0]
  man.head.geometry=fine?lighter(this.full[1],fine[1]):this.full[1]
  cab.place(this.world.multiplyMatrices(cv.body.matrixWorld,this.frame))
  const u=cab.U
  // The other driver's hands may be drawn into our rear-view target.
  // Never bind that target for sampling during the same pass.
  u.uMir.value=null
  u.uEnv.value=rig.cube.texture;u.uMip.value=rig.mips
  u.uTrk.value.copy(cv.u.uTrk.value)
  u.uTrk2.value.copy(cv.u.uTrk2.value)
  u.uK.value.set(1,1,u.uNight.value*.9,(s.brake||0)*u.uNight.value)
  // Dashboard needles have their own mesh, even with the dashboard
  // hidden. Include only the arm rig and objects carried by the driver.
  const skip=new Set([...Object.values(cab.p),cab.live?.m])
  const arms=new Map(fine?[[cab.p.handL,fine[2]],[cab.p.handR,fine[2]],[cab.p.slL,fine[3]],[cab.p.slR,fine[3]]]:[])
  for(const k of ['handL','handR','slL','slR'])skip.delete(cab.p[k])
  // Only pick up the cup while it is in the palm. Its parked position
  // belongs to the high-detail cockpit, outside the window silhouette.
  for(const [src,q] of this.links)q.visible=false
  const group=cab.cupRaised&&cab.packet?.visible?
   [...cab.g.children,...cab.packet.held]:cab.g.children
  for(const src of group){
   if(!src.isMesh||!src.visible||src===this.pane||skip.has(src))continue
   if(src===cab.beverage?.rack||src===cab.beverage?.top&&!cab.beverage.mesh.visible)continue
   if(src===cab.packet||src.material.uniforms?.hiddenHand?.value>.5)continue
   let copy=this.links.get(src)
   if(!copy){
    copy=new T.Mesh(src.geometry,src.material)
    copy.frustumCulled=copy.matrixAutoUpdate=copy.matrixWorldAutoUpdate=false
    copy.renderOrder=src.renderOrder
    copy.layers.enable(3)
    this.group.add(copy)
    this.links.set(src,copy)
   }
   copy.geometry=arms.has(src)?lighter(src.geometry,arms.get(src)):src.geometry
   copy.matrixWorld.copy(src.matrix)
   copy.visible=true
  }
  this.group.traverse(m=>m.layers.enable(3))
  this.group.updateMatrixWorld(true)
  this.group.visible=true
 }
 hide(){
  this.group.visible=false
 }
 dispose(){
  dropParcel(this.cv)
  // These proxies borrow the cockpit's materials. The seat may be
  // replaced while the same cabin is still being used by the next car.
  for(const copy of this.links.values())copy.removeFromParent()
  this.links.clear()
  this.figure.dispose()
 }
}

// Solve both seats even if the driver is too far away for skinning.
// Loading a new kit in the background must not apply it to a prior car.
export function prepareSeat(cv,cab,o,sh,inside){
 if(cv?.mailBag&&!cv.boarding&&!o?.car?.mailStowed)dropParcel(cv)
 if(!cv||!cab||!o)return
 // Story cases use their own cast, even when the same car was just
 // driven by one of the six rivals in a duel.
 const known=o.habit===cv.id
 if(known){
  const actor=loadActor(cv.id)
  // Somebody changed his clothes: the man at the wheel wears them too.
  if(cv.roadSeat&&actor?.face&&cv.roadSeat.figure.actor!==actor&&!cv.boarding){cv.roadSeat.dispose();cv.roadSeat=null}
  if(!cv.roadSeat&&actor?.face)cv.roadSeat=new RoadSeat(cv,cab,actor,sh)
 }
 if(inside)return
 if(known&&cv.roadSeat)cv.roadSeat.prepare(cab,o)
 else cab.pose({...o,eye:null})
 cv.u.uWindow.value=cab.U.uWindow.value
}

/** far: 1 some way off, 2 seen through the rear window from behind the car */
export function showSeat(cv,cab,show,rig,s,far){
 const seat=cv.roadSeat
 const posed=!!(seat&&show)
 if(cv.parts.driver)cv.parts.driver.visible=!posed&&!cv.boarding
 if(posed)seat.attach(cab,rig,s,far)
 else seat?.hide()
}
